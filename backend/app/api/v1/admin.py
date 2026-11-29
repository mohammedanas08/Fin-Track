from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.api.deps import require_role, get_db
from app.models.user import User, UserRole
from app.schemas.user import UserResponse

router = APIRouter()

# Enforce Administrator role for all endpoints in this router
admin_required = require_role([UserRole.ADMINISTRATOR])


@router.get("/users", response_model=List[UserResponse])
def list_users(
    skip: int = 0,
    limit: int = 50,
    current_admin: User = Depends(admin_required),
    db: Session = Depends(get_db)
):
    """
    Administrator endpoint: List system user accounts for management.
    Note: Administrators DO NOT have access to user private financial transactions.
    """
    users = db.query(User).offset(skip).limit(limit).all()
    return users


@router.put("/users/{user_id}/status")
def toggle_user_status(
    user_id: str,
    active: bool,
    current_admin: User = Depends(admin_required),
    db: Session = Depends(get_db)
):
    """Administrator endpoint: Activate or suspend a user account."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    
    if user.id == current_admin.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot alter the status of your own administrator account"
        )
    
    user.is_active = active
    db.commit()
    return {"message": f"User status successfully updated to {'active' if active else 'suspended'}"}


@router.get("/health")
def system_health(
    current_admin: User = Depends(admin_required),
    db: Session = Depends(get_db)
):
    """
    Administrator endpoint: System health and operational telemetry.
    Checks Neon database connectivity and counts aggregate system statistics.
    """
    # Check Neon Postgres connection
    db_status = "unhealthy"
    try:
        db.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception as e:
        db_status = f"error: {str(e)}"

    total_users = db.query(User).count()
    active_users = db.query(User).filter(User.is_active == True).count()
    admin_users = db.query(User).filter(User.role == UserRole.ADMINISTRATOR).count()

    return {
        "status": "healthy" if db_status == "connected" else "degraded",
        "database": {
            "engine": "Neon PostgreSQL (Serverless)",
            "status": db_status
        },
        "telemetry": {
            "total_users": total_users,
            "active_users": active_users,
            "admin_count": admin_users
        }
    }
