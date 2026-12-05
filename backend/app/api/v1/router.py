"""API v1 router — aggregates all versioned route modules."""

from fastapi import APIRouter

from app.api.auth import router as auth_router

api_router = APIRouter()

# Authentication (mounted at /api/v1/auth)
api_router.include_router(auth_router)

# Future modules (uncomment as implemented):
# from app.api.v1 import users, roles, students, staff, academics, examinations, accounts, library
# api_router.include_router(users.router, prefix="/users", tags=["Users"])
# api_router.include_router(roles.router, prefix="/roles", tags=["Roles"])
# api_router.include_router(students.router, prefix="/students", tags=["Students"])
# api_router.include_router(staff.router, prefix="/staff", tags=["Staff"])
# api_router.include_router(academics.router, prefix="/academics", tags=["Academics"])
# api_router.include_router(examinations.router, prefix="/examinations", tags=["Examinations"])
# api_router.include_router(accounts.router, prefix="/accounts", tags=["Accounts"])
# api_router.include_router(library.router, prefix="/library", tags=["Library"])

__all__ = ["api_router"]
