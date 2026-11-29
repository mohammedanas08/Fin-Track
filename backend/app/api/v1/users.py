from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.api.deps import get_current_user, get_db
from app.core.security import hash_password, verify_password
from app.models.user import RefreshToken, User
from app.schemas.user import PasswordChangeRequest, UserResponse, UserUpdateRequest

router = APIRouter()


@router.get("/me", response_model=UserResponse)
def get_current_user_profile(current_user: User = Depends(get_current_user)):
    """Fetch current logged-in user profile details."""
    return current_user


@router.put("/me", response_model=UserResponse)
def update_profile(
    request: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update profile fields (full name, preferred default currency)."""
    if request.full_name is not None and len(request.full_name.strip()) > 0:
        current_user.full_name = request.full_name.strip()
    
    if request.default_currency is not None and len(request.default_currency.strip()) > 0:
        current_user.default_currency = request.default_currency.strip().upper()
    
    db.commit()
    db.refresh(current_user)
    return current_user


@router.put("/me/password")
def change_password(
    request: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Change current user password."""
    if not verify_password(request.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password entered is incorrect"
        )
    
    if len(request.new_password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be at least 8 characters long"
        )
    
    current_user.hashed_password = hash_password(request.new_password)
    
    # Invalidate all active refresh tokens except current session
    db.query(RefreshToken).filter(RefreshToken.user_id == current_user.id).update({"is_revoked": True})
    db.commit()
    
    return {"message": "Password changed successfully"}
