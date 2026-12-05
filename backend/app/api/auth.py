"""Authentication routes: login, refresh token, logout, register, me.

All database operations are synchronous; FastAPI runs sync route handlers in a
threadpool.
"""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import SessionLocal, get_db
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_password_hash,
    verify_password,
)
from app.models import RefreshToken, Role, User
from app.schemas.auth import (
    LoginRequest,
    LoginResponse,
    LogoutResponse,
    RefreshRequest,
    RefreshResponse,
    Token,
    UserCreate,
    UserOut,
)
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _get_db() -> Session:
    return next(SessionLocal())


@router.post("/login", response_model=LoginResponse)
def login(
    credentials: LoginRequest,
    db: Session = Depends(get_db),
):
    """Authenticate a user and return access + refresh tokens."""
    stmt = select(User).where(User.email == credentials.email)
    result = db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user or not verify_password(credentials.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive",
        )

    stmt_role = select(Role).where(Role.id == user.role_id)
    result_role = db.execute(stmt_role)
    role = result_role.scalar_one_or_none()
    if not role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User has no assigned role",
        )

    access_token = create_access_token(subject=str(user.id))
    refresh_token = create_refresh_token(subject=str(user.id))

    import hashlib

    token_hash = hashlib.sha256(refresh_token.encode()).hexdigest()

    expires_at = None
    payload = decode_token(refresh_token)
    if payload and payload.get("exp"):
        expires_at = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)

    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=expires_at,
        )
    )
    db.commit()

    user.last_login_at = datetime.now(timezone.utc)
    db.commit()

    access_payload = decode_token(access_token)
    access_expires_in = int(
        (access_payload.get("exp", 0) - access_payload.get("iat", 0))
    ) if access_payload else 900

    return LoginResponse(
        user=UserOut.model_validate(user),
        token=Token(
            access_token=access_token,
            refresh_token=refresh_token,
            token_type="bearer",
            expires_in=access_expires_in,
        ),
    )


@router.post("/refresh", response_model=RefreshResponse)
def refresh_token_endpoint(
    request: RefreshRequest,
    db: Session = Depends(get_db),
):
    """Issue a new access token using a valid refresh token."""
    import hashlib

    token_hash = hashlib.sha256(request.refresh_token.encode()).hexdigest()

    stmt = select(RefreshToken).where(
        RefreshToken.token_hash == token_hash,
        RefreshToken.revoked_at.is_(None),
    )
    result = db.execute(stmt)
    stored = result.scalar_one_or_none()

    if not stored:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or revoked refresh token",
        )

    if stored.expires_at and stored.expires_at < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token expired",
        )

    payload = decode_token(request.refresh_token)
    if not payload or payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    user_id = payload.get("sub")
    new_access_token = create_access_token(subject=user_id)
    new_refresh_token = create_refresh_token(subject=user_id)

    stored.revoked_at = datetime.now(timezone.utc)
    new_hash = hashlib.sha256(new_refresh_token.encode()).hexdigest()
    payload_new = decode_token(new_refresh_token)
    new_expires_at = None
    if payload_new and payload_new.get("exp"):
        new_expires_at = datetime.fromtimestamp(payload_new["exp"], tz=timezone.utc)

    db.add(
        RefreshToken(
            user_id=UUID(user_id),
            token_hash=new_hash,
            expires_at=new_expires_at,
        )
    )
    db.commit()

    return RefreshResponse(
        access_token=new_access_token,
        refresh_token=new_refresh_token,
        token_type="bearer",
    )


@router.post("/logout", response_model=LogoutResponse)
def logout(
    request: RefreshRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Revoke the refresh token (logout)."""
    import hashlib

    token_hash = hashlib.sha256(request.refresh_token.encode()).hexdigest()

    stmt = select(RefreshToken).where(
        RefreshToken.token_hash == token_hash,
        RefreshToken.user_id == current_user.id,
    )
    result = db.execute(stmt)
    stored = result.scalar_one_or_none()
    if stored:
        stored.revoked_at = datetime.now(timezone.utc)
        db.commit()

    return LogoutResponse(message="Logged out successfully")


@router.post(
    "/register",
    response_model=UserOut,
    status_code=status.HTTP_201_CREATED,
)
def register(
    user_data: UserCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Register a new user. Restricted to board/principal/system_admin."""
    stmt_role = select(Role).where(Role.id == current_user.role_id)
    result_role = db.execute(stmt_role)
    role = result_role.scalar_one_or_none()
    if not role or role.name not in ("board", "principal", "system_admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to register users",
        )

    stmt = select(User).where(User.email == user_data.email)
    result = db.execute(stmt)
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered",
        )

    stmt_r = select(Role).where(Role.id == user_data.role_id)
    result_r = db.execute(stmt_r)
    if not result_r.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid role",
        )

    new_user = User(
        email=user_data.email,
        password_hash=get_password_hash(user_data.password),
        first_name=user_data.first_name,
        last_name=user_data.last_name,
        phone=user_data.phone,
        role_id=user_data.role_id,
        is_active=user_data.is_active,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    """Return the currently authenticated user's profile."""
    return current_user
