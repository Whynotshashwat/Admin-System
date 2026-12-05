"""Attendance models for students and staff."""

import uuid
from datetime import date
from typing import Optional

from sqlalchemy import Boolean, Date, ForeignKey, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDMixin


class StudentAttendance(Base, TimestampMixin, UUIDMixin):
    """Student attendance for a specific class-subject on a date."""

    __tablename__ = "student_attendance"

    student_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    class_subject_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("class_subjects.id", ondelete="CASCADE"), nullable=False
    )
    date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="present", nullable=False)  # present, absent, late, excused
    marked_by: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("staff.id", ondelete="RESTRICT"), nullable=False
    )
    marked_at: Mapped[date] = mapped_column(Date, nullable=False)

    __table_args__ = (
        # One attendance record per student per class-subject per date
        {},
    )


class StaffAttendance(Base, TimestampMixin, UUIDMixin):
    """Staff attendance linked to leave."""

    __tablename__ = "staff_attendance"

    staff_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("staff.id", ondelete="CASCADE"), nullable=False
    )
    date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="present", nullable=False)  # present, absent, leave, on_duty
    leave_type: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    marked_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("staff.id", ondelete="SET NULL"), nullable=True
    )
    marked_at: Mapped[date] = mapped_column(Date, nullable=False)

    __table_args__ = (
        # One attendance record per staff per date
        {},
    )
