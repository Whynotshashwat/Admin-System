"""Examination models: exams, marks, results."""

import uuid
from datetime import date
from typing import List, Optional

from sqlalchemy import Boolean, Date, ForeignKey, Integer, Numeric, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDMixin


class Exam(Base, TimestampMixin, UUIDMixin):
    """An examination (internal, university, supplementary, revaluation)."""

    __tablename__ = "exams"

    name: Mapped[str] = mapped_column(String(150), nullable=False)
    exam_type: Mapped[str] = mapped_column(String(30), nullable=False)  # internal, university, supplementary, revaluation
    semester_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("semesters.id", ondelete="CASCADE"), nullable=False
    )
    academic_year: Mapped[str] = mapped_column(String(20), nullable=False)
    start_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    end_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    is_published: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    published_at: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    published_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    semester = relationship("Semester", foreign_keys=[semester_id], lazy="selectin")
    exam_subjects: Mapped[List["ExamSubject"]] = relationship(
        "ExamSubject", back_populates="exam", lazy="selectin", cascade="all, delete-orphan"
    )
    results: Mapped[List["Result"]] = relationship(
        "Result", back_populates="exam", lazy="selectin"
    )


class ExamSubject(Base, TimestampMixin, UUIDMixin):
    """A subject within an exam, with its own max/pass marks."""

    __tablename__ = "exam_subjects"

    exam_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False
    )
    subject_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False
    )
    exam_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    duration_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    max_marks: Mapped[int] = mapped_column(Integer, default=100, nullable=False)
    pass_marks: Mapped[int] = mapped_column(Integer, default=40, nullable=False)

    exam: Mapped["Exam"] = relationship("Exam", back_populates="exam_subjects", lazy="selectin")
    subject = relationship("Subject", foreign_keys=[subject_id], lazy="selectin")
    marks: Mapped[List["Marks"]] = relationship(
        "Marks", back_populates="exam_subject", lazy="selectin", cascade="all, delete-orphan"
    )


class Marks(Base, TimestampMixin, UUIDMixin):
    """Marks obtained by a student in an exam-subject."""

    __tablename__ = "marks"

    student_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    exam_subject_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_subjects.id", ondelete="CASCADE"), nullable=False
    )
    marks_obtained: Mapped[float] = mapped_column(Numeric(6, 2), nullable=False)
    internal_marks: Mapped[Optional[float]] = mapped_column(Numeric(6, 2), nullable=True)
    grade: Mapped[Optional[str]] = mapped_column(String(5), nullable=True)
    grade_points: Mapped[Optional[float]] = mapped_column(Numeric(3, 2), nullable=True)
    entered_by: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("staff.id", ondelete="RESTRICT"), nullable=False
    )
    entered_at: Mapped[date] = mapped_column(Date, nullable=False)
    updated_at: Mapped[date] = mapped_column(Date, nullable=False)

    student = relationship("Student", foreign_keys=[student_id], lazy="selectin")
    exam_subject: Mapped["ExamSubject"] = relationship(
        "ExamSubject", back_populates="marks", lazy="selectin"
    )

    __table_args__ = (
        # One marks record per student per exam-subject
        {},
    )


class Result(Base, TimestampMixin, UUIDMixin):
    """Aggregated result (SGPA/CGPA) for a student in an exam."""

    __tablename__ = "results"

    student_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    exam_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False
    )
    sgpa: Mapped[Optional[float]] = mapped_column(Numeric(4, 2), nullable=True)
    cgpa: Mapped[Optional[float]] = mapped_column(Numeric(4, 2), nullable=True)
    overall_grade: Mapped[Optional[str]] = mapped_column(String(5), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)  # pending, passed, failed, withheld
    rank: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    published_at: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    student = relationship("Student", foreign_keys=[student_id], lazy="selectin")
    exam: Mapped["Exam"] = relationship("Exam", back_populates="results", lazy="selectin")

    __table_args__ = (
        # One result per student per exam
        {},
    )
