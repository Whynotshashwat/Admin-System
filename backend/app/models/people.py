"""People models: students and staff."""

import uuid
from datetime import date
from typing import List, Optional

from sqlalchemy import Boolean, Date, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDMixin


class Student(Base, TimestampMixin, UUIDMixin):
    """Student record — the single source of truth for a learner."""

    __tablename__ = "students"

    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    enrollment_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    roll_no: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    admission_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    date_of_birth: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    gender: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    blood_group: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    city: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    state: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    pincode: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    country: Mapped[str] = mapped_column(String(50), default="India", nullable=False)
    father_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    mother_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    parent_phone: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    parent_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    branch_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("branches.id", ondelete="SET NULL"), nullable=True
    )
    semester_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("semesters.id", ondelete="SET NULL"), nullable=True
    )
    class_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("classes.id", ondelete="SET NULL"), nullable=True
    )
    admission_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="active", nullable=False)  # active, inactive, graduated, withdrawn, suspended

    user: Mapped[Optional["User"]] = relationship(
        "User", foreign_keys=[user_id], lazy="selectin"
    )
    branch: Mapped[Optional["Branch"]] = relationship(
        "Branch", foreign_keys=[branch_id], lazy="selectin"
    )
    semester: Mapped[Optional["Semester"]] = relationship(
        "Semester", foreign_keys=[semester_id], lazy="selectin"
    )
    class_obj: Mapped[Optional["Class"]] = relationship(
        "Class", foreign_keys=[class_id], lazy="selectin"
    )


class Staff(Base, TimestampMixin, UUIDMixin):
    """Staff record — teaching or non-teaching employee."""

    __tablename__ = "staff"

    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    employee_id: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    department_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True
    )
    designation: Mapped[str] = mapped_column(String(100), nullable=False)
    staff_type: Mapped[str] = mapped_column(String(20), default="teaching", nullable=False)  # teaching, non-teaching
    qualification: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    experience_years: Mapped[int] = mapped_column(default=0, nullable=False)
    date_of_joining: Mapped[date] = mapped_column(Date, nullable=False)
    date_of_birth: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    gender: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    phone: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    emergency_contact: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    salary_scale: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    user: Mapped[Optional["User"]] = relationship(
        "User", foreign_keys=[user_id], lazy="selectin"
    )
    department: Mapped[Optional["Department"]] = relationship(
        "Department", foreign_keys=[department_id], lazy="selectin"
    )
    class_subjects: Mapped[List["ClassSubject"]] = relationship(
        "ClassSubject", foreign_keys="ClassSubject.teacher_id", lazy="selectin"
    )
    timetable_entries: Mapped[List["TimetableEntry"]] = relationship(
        "TimetableEntry", foreign_keys="TimetableEntry.teacher_id", lazy="selectin"
    )

    @property
    def full_name(self) -> str:
        user = self.user
        if user:
            return user.full_name
        return self.designation
