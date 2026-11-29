import secrets
import uuid
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.api.deps import get_current_user, get_db
from app.config import settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password
)
from app.models.user import PasswordResetToken, RefreshToken, User, UserRole
from app.schemas.auth import (
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LogoutRequest,
    RefreshTokenRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserLoginRequest,
    UserRegisterRequest
)
from app.schemas.user import UserResponse

router = APIRouter()


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(request: UserRegisterRequest, db: Session = Depends(get_db)):
    """Register a new user account."""
    # Check if email is already taken
    existing_user = db.query(User).filter(User.email == request.email.lower()).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email address already exists"
        )
    
    # If this is the first user in the database, promote to Administrator
    user_count = db.query(User).count()
    assigned_role = UserRole.ADMINISTRATOR if user_count == 0 else UserRole.USER

    new_user = User(
        email=request.email.lower(),
        hashed_password=hash_password(request.password),
        full_name=request.full_name,
        role=assigned_role,
        default_currency=request.default_currency or "INR",
        is_active=True,
        is_verified=True
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


@router.post("/login", response_model=TokenResponse)
def login(request: UserLoginRequest, db: Session = Depends(get_db)):
    """Authenticate user with email and password, returning access and refresh tokens."""
    user = db.query(User).filter(User.email == request.email.lower()).first()
    if not user or not verify_password(request.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated. Please contact support."
        )
    
    # Generate tokens
    access_token = create_access_token(subject=user.id, role=user.role.value)
    refresh_token_str, jti, expire = create_refresh_token(subject=user.id)
    
    # Store refresh token record for rotation
    refresh_record = RefreshToken(
        user_id=user.id,
        token_jti=jti,
        expires_at=expire,
        is_revoked=False
    )
    db.add(refresh_record)
    db.commit()

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token_str,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh_token(request: RefreshTokenRequest, db: Session = Depends(get_db)):
    """Rotate refresh token: revoke existing refresh token and issue a fresh pair."""
    payload = decode_token(request.refresh_token)
    if not payload or payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token"
        )
    
    jti = payload.get("jti")
    user_id_str = payload.get("sub")
    if not jti or not user_id_str:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Malformed refresh token"
        )
    
    token_record = db.query(RefreshToken).filter(RefreshToken.token_jti == jti).first()
    if not token_record or token_record.is_revoked:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has been revoked or is invalid"
        )
    
    # Check expiration
    if token_record.expires_at < datetime.now(timezone.utc):
        token_record.is_revoked = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has expired"
        )
    
    user = db.query(User).filter(User.id == uuid.UUID(user_id_str)).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account no longer active"
        )
    
    # ROTATION: Revoke the used refresh token
    token_record.is_revoked = True
    
    # Generate new access token and new refresh token
    new_access_token = create_access_token(subject=user.id, role=user.role.value)
    new_refresh_token_str, new_jti, new_expire = create_refresh_token(subject=user.id)
    
    new_record = RefreshToken(
        user_id=user.id,
        token_jti=new_jti,
        expires_at=new_expire,
        is_revoked=False
    )
    db.add(new_record)
    db.commit()

    return TokenResponse(
        access_token=new_access_token,
        refresh_token=new_refresh_token_str,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    )


@router.post("/logout")
def logout(request: LogoutRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Log out user and revoke active refresh token session."""
    if request.refresh_token:
        payload = decode_token(request.refresh_token)
        if payload and payload.get("jti"):
            jti = payload.get("jti")
            db.query(RefreshToken).filter(RefreshToken.token_jti == jti).update({"is_revoked": True})
            db.commit()
    return {"message": "Successfully logged out"}


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(request: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """Generate a password reset token for the specified email."""
    user = db.query(User).filter(User.email == request.email.lower()).first()
    # Always return success message to prevent user enumeration
    if not user:
        return ForgotPasswordResponse(message="If an account exists with this email, a reset token has been generated.")
    
    # Generate 32-byte secure random token
    raw_token = secrets.token_urlsafe(32)
    expires = datetime.now(timezone.utc) + timedelta(hours=settings.PASSWORD_RESET_TOKEN_EXPIRE_HOURS)
    
    reset_entry = PasswordResetToken(
        user_id=user.id,
        token=raw_token,
        expires_at=expires,
        is_used=False
    )
    db.add(reset_entry)
    db.commit()

    # In production, this would be sent via email (SMTP / SendGrid / Neon Auth email).
    # For dev and testing, we return the token in the response payload.
    return ForgotPasswordResponse(
        message="If an account exists with this email, a reset token has been generated.",
        reset_token=raw_token
    )


@router.post("/reset-password")
def reset_password(request: ResetPasswordRequest, db: Session = Depends(get_db)):
    """Reset password using a valid reset token."""
    reset_record = db.query(PasswordResetToken).filter(
        PasswordResetToken.token == request.token,
        PasswordResetToken.is_used == False
    ).first()

    if not reset_record:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or already used password reset token"
        )
    
    if reset_record.expires_at < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password reset token has expired"
        )
    
    user = db.query(User).filter(User.id == reset_record.user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    
    # Update password
    user.hashed_password = hash_password(request.new_password)
    reset_record.is_used = True
    
    # Revoke all existing refresh tokens for security
    db.query(RefreshToken).filter(RefreshToken.user_id == user.id).update({"is_revoked": True})
    
    db.commit()
    return {"message": "Password has been successfully reset. Please log in with your new password."}
