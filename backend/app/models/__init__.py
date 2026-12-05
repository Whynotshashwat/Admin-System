"""Import all domain models so SQLAlchemy's Base.metadata registers every table."""

from app.models.auth import AuditLog, Permission, RefreshToken, Role, RolePermission, User  # noqa: F401
from app.models.academics import Class, ClassSubject, Semester, Subject, TimetableEntry  # noqa: F401
from app.models.attendance import StaffAttendance, StudentAttendance  # noqa: F401
from app.models.communication import Notice  # noqa: F401
from app.models.examination import Exam, ExamSubject, Marks, Result  # noqa: F401
from app.models.finance import Fee, FeePayment, FeeStructure, Scholarship, StudentScholarship  # noqa: F401
from app.models.hr import LeaveApplication, LeaveType, Payroll  # noqa: F401
from app.models.library import LibraryBook, LibraryMember, LibraryTransaction  # noqa: F401
from app.models.organisation import Branch, Course, Department  # noqa: F401
from app.models.people import Student, Staff  # noqa: F401
from app.models.support import (  # noqa: F401
    Asset,
    HostelAllotment,
    HostelRoom,
    PlacementApplication,
    PlacementCompany,
    PlacementDrive,
    TransportRoute,
    TransportStudent,
)

__all__ = [
    "AuditLog",
    "Branch",
    "Class",
    "ClassSubject",
    "Course",
    "Department",
    "Exam",
    "ExamSubject",
    "Fee",
    "FeePayment",
    "FeeStructure",
    "HostelAllotment",
    "HostelRoom",
    "LeaveApplication",
    "LeaveType",
    "LibraryBook",
    "LibraryMember",
    "LibraryTransaction",
    "Marks",
    "Notice",
    "Payroll",
    "Permission",
    "PlacementApplication",
    "PlacementCompany",
    "PlacementDrive",
    "RefreshToken",
    "Result",
    "Role",
    "RolePermission",
    "Scholarship",
    "Semester",
    "Staff",
    "StaffAttendance",
    "Student",
    "StudentAttendance",
    "StudentScholarship",
    "Subject",
    "TimetableEntry",
    "TransportRoute",
    "TransportStudent",
    "User",
    "Asset",
]
