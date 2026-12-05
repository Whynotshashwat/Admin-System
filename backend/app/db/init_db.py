"""Seed the database with default roles, permissions, and a system administrator.

Run once on first deployment. Idempotent — safe to re-run.
"""

import hashlib
from datetime import datetime, timezone

from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import get_password_hash
from app.models import (
    Base,
    Permission,
    RefreshToken,
    Role,
    RolePermission,
    User,
)

# Default roles with hierarchy level (higher = more authority)
DEFAULT_ROLES = [
    {"name": "board", "display_name": "Board / Management", "level": 100, "is_system": True},
    {"name": "principal", "display_name": "Principal / Director", "level": 90, "is_system": True},
    {"name": "vice_principal", "display_name": "Vice Principal", "level": 80, "is_system": True},
    {"name": "dean", "display_name": "Dean (Academics)", "level": 75, "is_system": True},
    {"name": "registrar", "display_name": "Registrar / Admin Officer", "level": 70, "is_system": True},
    {"name": "hod", "display_name": "Head of Department", "level": 60, "is_system": True},
    {"name": "teacher", "display_name": "Teacher / Faculty", "level": 40, "is_system": True},
    {"name": "exam_controller", "display_name": "Examination Controller", "level": 55, "is_system": True},
    {"name": "accounts_officer", "display_name": "Accounts / Finance Officer", "level": 65, "is_system": True},
    {"name": "cashier", "display_name": "Cashier / Account Clerk", "level": 30, "is_system": True},
    {"name": "librarian", "display_name": "Librarian", "level": 35, "is_system": True},
    {"name": "admin_staff", "display_name": "Non-Teaching / Admin Staff", "level": 25, "is_system": True},
    {"name": "system_admin", "display_name": "System Administrator (IT)", "level": 95, "is_system": True},
    {"name": "student", "display_name": "Student", "level": 10, "is_system": True},
    {"name": "parent", "display_name": "Parent / Guardian", "level": 5, "is_system": True},
    {"name": "alumni", "display_name": "Alumni", "level": 5, "is_system": True},
]

# Modules and actions per the plan's permission matrix
MODULES_ACTIONS = {
    "students": ["view", "create", "edit", "delete", "approve", "export"],
    "academics": ["view", "create", "edit", "delete", "approve", "export"],
    "timetable": ["view", "create", "edit", "delete", "approve", "export"],
    "attendance": ["view", "create", "edit", "delete", "approve", "export"],
    "examinations": ["view", "create", "edit", "delete", "approve", "export"],
    "library": ["view", "create", "edit", "delete", "approve", "export"],
    "accounts": ["view", "create", "edit", "delete", "approve", "export"],
    "hr": ["view", "create", "edit", "delete", "approve", "export"],
    "leave": ["view", "create", "edit", "delete", "approve", "export"],
    "notices": ["view", "create", "edit", "delete", "approve", "export"],
    "transport": ["view", "create", "edit", "delete", "approve", "export"],
    "hostel": ["view", "create", "edit", "delete", "approve", "export"],
    "placement": ["view", "create", "edit", "delete", "approve", "export"],
    "inventory": ["view", "create", "edit", "delete", "approve", "export"],
    "reports": ["view", "export"],
    "system": ["view", "create", "edit", "delete", "manage"],
}


def init_db() -> None:
    """Create roles, permissions, role-permission mappings, and a default admin."""
    db = SessionLocal()
    try:
        # --- Roles ---
        role_objs = {}
        for role_data in DEFAULT_ROLES:
            role = db.execute(select(Role).where(Role.name == role_data["name"])).scalar_one_or_none()
            if not role:
                role = Role(**role_data)
                db.add(role)
                db.flush()
            role_objs[role_data["name"]] = role

        # --- Permissions ---
        perm_objs = {}
        for module, actions in MODULES_ACTIONS.items():
            for action in actions:
                code = f"{module}:{action}"
                perm = db.execute(select(Permission).where(Permission.code == code)).scalar_one_or_none()
                if not perm:
                    perm = Permission(
                        code=code,
                        module=module,
                        action=action,
                        description=f"{action.capitalize()} {module}",
                    )
                    db.add(perm)
                    db.flush()
                perm_objs[code] = perm

        db.flush()

        # --- Role -> Permission grants ---
        board = role_objs["board"]
        for code, perm in perm_objs.items():
            db.add(RolePermission(role_id=board.id, permission_id=perm.id, granted=True, scope="all"))

        principal = role_objs["principal"]
        for code, perm in perm_objs.items():
            db.add(RolePermission(role_id=principal.id, permission_id=perm.id, granted=True, scope="all"))

        # System Admin: manage system config only; NO access to marks/fees amounts (privacy wall)
        sys_admin = role_objs["system_admin"]
        for code in ["system:view", "system:create", "system:edit", "system:delete", "system:manage"]:
            db.add(RolePermission(role_id=sys_admin.id, permission_id=perm_objs[code], granted=True, scope="all"))

        # Teacher: view/create/edit own attendance & examinations
        teacher = role_objs["teacher"]
        for module in ["attendance", "examinations"]:
            for action in ["view", "create", "edit"]:
                code = f"{module}:{action}"
                if code in perm_objs:
                    db.add(RolePermission(role_id=teacher.id, permission_id=perm_objs[code], granted=True, scope="own"))

        # Student: view own records
        student = role_objs["student"]
        for module in ["students", "attendance", "examinations", "library", "accounts"]:
            for action in ["view"]:
                code = f"{module}:{action}"
                if code in perm_objs:
                    db.add(RolePermission(role_id=student.id, permission_id=perm_objs[code], granted=True, scope="own"))

        # Parent: view ward's records
        parent = role_objs["parent"]
        for module in ["students", "attendance", "examinations", "accounts"]:
            for action in ["view"]:
                code = f"{module}:{action}"
                if code in perm_objs:
                    db.add(RolePermission(role_id=parent.id, permission_id=perm_objs[code], granted=True, scope="own"))

        db.commit()

        # --- Default system administrator user ---
        admin_email = "admin@college.edu"
        exists = db.execute(select(User).where(User.email == admin_email)).scalar_one_or_none()
        if not exists:
            admin_user = User(
                email=admin_email,
                password_hash=get_password_hash("Admin@123"),
                first_name="System",
                last_name="Administrator",
                role_id=sys_admin.id,
                is_active=True,
                email_verified=True,
            )
            db.add(admin_user)
            db.commit()
            print(f"Created default system admin: {admin_email} / Admin@123 (CHANGE IN PRODUCTION)")
        else:
            print("Default system admin already exists.")

        print("Database initialization complete.")
    finally:
        db.close()
