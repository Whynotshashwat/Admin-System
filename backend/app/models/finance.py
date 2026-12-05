"""Finance models: fee structures, fees, payments, scholarships."""

import uuid
from datetime import date
from typing import List, Optional

from sqlalchemy import Boolean, Date, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDMixin


class FeeStructure(Base, TimestampMixin, UUIDMixin):
    """Defined fee components per course/branch/semester/year."""

    __tablename__ = "fee_structures"

    course_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    branch_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("branches.id", ondelete="SET NULL"), nullable=True
    )
    semester_number: Mapped[int] = mapped_column(nullable=False)
    academic_year: Mapped[str] = mapped_column(String(20), nullable=False)
    fee_type: Mapped[str] = mapped_column(String(50), nullable=False)  # tuition, exam, library, hostel, transport, caution, development
    amount: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    is_mandatory: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class Fee(Base, TimestampMixin, UUIDMixin):
    """Fee record for a student (generated from fee structure)."""

    __tablename__ = "fees"

    student_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    fee_structure_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fee_structures.id", ondelete="SET NULL"), nullable=True
    )
    fee_type: Mapped[str] = mapped_column(String(50), nullable=False)
    amount: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    paid_amount: Mapped[float] = mapped_column(Numeric(10, 2), default=0, nullable=False)
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)  # pending, partial, paid, overdue, waived
    academic_year: Mapped[str] = mapped_column(String(20), nullable=False)
    semester_number: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    student = relationship("Student", foreign_keys=[student_id], lazy="selectin")
    payments: Mapped[List["FeePayment"]] = relationship(
        "FeePayment", back_populates="fee", lazy="selectin", cascade="all, delete-orphan"
    )


class FeePayment(Base, TimestampMixin, UUIDMixin):
    """Individual payment against a fee."""

    __tablename__ = "fee_payments"

    fee_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fees.id", ondelete="CASCADE"), nullable=False
    )
    amount: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    payment_date: Mapped[date] = mapped_column(Date, nullable=False)
    payment_mode: Mapped[str] = mapped_column(String(30), nullable=False)  # cash, online, card, upi, cheque
    transaction_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    receipt_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    received_by: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("staff.id", ondelete="RESTRICT"), nullable=False
    )

    fee: Mapped["Fee"] = relationship("Fee", back_populates="payments", lazy="selectin")


class Scholarship(Base, TimestampMixin, UUIDMixin):
    """Scholarship scheme (government/private/institutional)."""

    __tablename__ = "scholarships"

    name: Mapped[str] = mapped_column(String(150), nullable=False)
    provider: Mapped[str] = mapped_column(String(150), nullable=False)  # government, private, institutional
    amount: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    eligibility_criteria: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    academic_year: Mapped[str] = mapped_column(String(20), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class StudentScholarship(Base, TimestampMixin, UUIDMixin):
    """Scholarship awarded to a student."""

    __tablename__ = "student_scholarships"

    student_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    scholarship_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("scholarships.id", ondelete="CASCADE"), nullable=False
    )
    amount_awarded: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    awarded_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="approved", nullable=False)  # applied, approved, disbursed, rejected
