"""HR models: payroll, leave types, leave applications."""

import uuid
from datetime import date
from typing import List, Optional

from sqlalchemy import Boolean, Date, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDMixin


class Payroll(Base, TimestampMixin, UUIDMixin):
    """Monthly payroll for a staff member."""

    __tablename__ = "payroll"

    staff_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("staff.id", ondelete="CASCADE"), nullable=False
    )
    month: Mapped[int] = mapped_column(Integer, nullable=False)  # 1-12
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    basic: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    da: Mapped[float] = mapped_column(Numeric(10, 2), default=0, nullable=False)
    hra: Mapped[float] = mapped_column(Numeric(10, 2), default=0, nullable=False)
    pf: Mapped[float] = mapped_column(Numeric(10, 2), default=0, nullable=False)
    esi: Mapped[float] = mapped_column(Numeric(10, 2), default=0, nullable=False)
    tds: Mapped[float] = mapped_column(Numeric(10, 2), default=0, nullable=False)
    other_deductions: Mapped[float] = mapped_column(Numeric(10, 2), default=0, nullable=False)
    net_pay: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="draft", nullable=False)  # draft, approved, paid
    approved_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    approved_at: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    paid_at: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    __table_args__ = (
        # One payroll per staff per month/year
        {},
    )


class LeaveType(Base, TimestampMixin, UUIDMixin):
    """Type of leave (casual, earned, medical, duty, etc.)."""

    __tablename__ = "leave_types"

    name: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    max_days_per_year: Mapped[int] = mapped_column(default=12, nullable=False)
    is_applicable_to_students: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_applicable_to_staff: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class LeaveApplication(Base, TimestampMixin, UUIDMixin):
    """Leave application by a student or staff member."""

    __tablename__ = "leave_applications"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    leave_type_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("leave_types.id", ondelete="RESTRICT"), nullable=False
    )
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    total_days: Mapped[float] = mapped_column(nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)  # pending, approved, rejected, cancelled
    applied_at: Mapped[date] = mapped_column(Date, nullable=False)
    approved_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    approved_at: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    rejection_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
