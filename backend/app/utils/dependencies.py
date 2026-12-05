"""FastAPI dependencies: DB session, current user, authorization checks."""

import uuid
from typing import Optional

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_token
from app.models import User, Role, RolePermission, Permission
from app.utils.exceptions import ForbiddenError, UnauthorizedError

# Bearer token scheme
security = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: Session = Depends(get_db),
) -> User:
    """Extract and validate the current authenticated user from the JWT."""
    if credentials is None:
        raise UnauthorizedError("Not authenticated")

    token = credentials.credentials
    payload = decode_token(token)
    if payload is None:
        raise UnauthorizedError("Invalid or expired token")

    if payload.get("type") != "access":
        raise UnauthorizedError("Invalid token type")

    user_id_str = payload.get("sub")
    if not user_id_str:
        raise UnauthorizedError("Token missing subject")

    try:
        user_id = uuid.UUID(user_id_str)
    except (ValueError, AttributeError):
        raise UnauthorizedError("Invalid user identifier in token")

    stmt = select(User).where(User.id == user_id)
    result = db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user:
        raise UnauthorizedError("User not found")

    if not user.is_active:
        raise ForbiddenError("User account is inactive")

    return user


def _check_permission(
    db: Session,
    role_id,
    module: str,
    action: str,
    required_scope: str = "all",
) -> bool:
    """Return True if the role has module:action permission at the required scope."""
    stmt = (
        select(RolePermission)
        .join(Permission, RolePermission.permission_id == Permission.id)
        .where(
            RolePermission.role_id == role_id,
            RolePermission.granted == True,  # noqa: E712
            Permission.module == module,
            Permission.action == action,
        )
    )
    result = db.execute(stmt)
    rp = result.scalar_one_or_none()
    if not rp:
        return False

    scope_hierarchy = {"own": 0, "department": 1, "all": 2}
    granted_level = scope_hierarchy.get(rp.scope, 0)
    required_level = scope_hierarchy.get(required_scope, 0)
    return granted_level >= required_level


def require_permission(module: str, action: str, scope: str = "all"):
    """Dependency factory requiring module:action permission on the current user's role."""

    def _dep(
        current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db),
    ) -> User:
        role = current_user.role
        if not role:
            raise ForbiddenError("User has no assigned role")

        # Privacy wall: system admin cannot access examination marks or fee amounts
        if role.name == "system_admin" and module in ("examinations", "accounts"):
            raise ForbiddenError(
                "System administrators cannot access examination marks or fee amounts"
            )

        # Board / Principal: full access across all modules
        if role.name in ("board", "principal"):
            return current_user

        has_perm = _check_permission(db, role.id, module, action, scope)
        if not has_perm:
            raise ForbiddenError(
                f"Insufficient permissions: {module}:{action} (scope={scope})"
            )
        return current_user

    return _dep
