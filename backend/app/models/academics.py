"""Academic models: semesters, subjects, classes, timetable."""

import uuid
from typing import List, Optional

from sqlalchemy import Boolean, Date, ForeignKey, Integer, String, Text, Time, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDMixin


class Semester(Base, TimestampMixin, UUIDMixin):
    """Semester within a branch (e.g., Semester 3 of CSE 2023-24)."""

    __tablename__ = "semesters"

    name: Mapped[str] = mapped_column(String(50), nullable=False)
    number: Mapped[int] = mapped_column(Integer, nullable=False)
    branch_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("branches.id", ondelete="CASCADE"), nullable=False
    )
    academic_year: Mapped[str] = mapped_column(String(20), nullable=False)
    start_date: Mapped[Optional] = mapped_column(Date, nullable=True)
    end_date: Mapped[Optional] = mapped_column(Date, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    branch: Mapped["Branch"] = relationship("Branch", back_populates="semesters", lazy="selectin")
    subjects: Mapped[List["Subject"]] = relationship(
        "Subject", back_populates="semester", lazy="selectin"
    )
    classes: Mapped[List["Class"]] = relationship(
        "Class", back_populates="semester", lazy="selectin"
    )


class Subject(Base, TimestampMixin, UUIDMixin):
    """Subject / paper taught in a semester."""

    __tablename__ = "subjects"

    name: Mapped[str] = mapped_column(String(150), nullable=False)
    code: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    credits: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    hours_per_week: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    semester_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("semesters.id", ondelete="CASCADE"), nullable=False
    )
    department_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("departments.id", ondelete="CASCADE"), nullable=False
    )
    subject_type: Mapped[str] = mapped_column(String(20), default="core", nullable=False)  # core, elective, practical
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    semester: Mapped["Semester"] = relationship("Semester", back_populates="subjects", lazy="selectin")
    department: Mapped["Department"] = relationship("Department", back_populates="subjects", lazy="selectin")
    class_subjects: Mapped[List["ClassSubject"]] = relationship(
        "ClassSubject", back_populates="subject", lazy="selectin"
    )
    timetable_entries: Mapped[List["TimetableEntry"]] = relationship(
        "TimetableEntry", back_populates="subject", lazy="selectin"
    )


class Class(Base, TimestampMixin, UUIDMixin):
    """Class / section (e.g., CSE-A, CSE-B) within a semester."""

    __tablename__ = "classes"

    name: Mapped[str] = mapped_column(String(20), nullable=False)  # e.g., "A", "B"
    semester_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("semesters.id", ondelete="CASCADE"), nullable=False
    )
    academic_year: Mapped[str] = mapped_column(String(20), nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, default=60, nullable=False)
    class_teacher_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("staff.id", ondelete="SET NULL"), nullable=True
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    semester: Mapped["Semester"] = relationship("Semester", back_populates="classes", lazy="selectin")
    class_teacher: Mapped[Optional["Staff"]] = relationship(
        "Staff", foreign_keys=[class_teacher_id], lazy="selectin"
    )
    class_subjects: Mapped[List["ClassSubject"]] = relationship(
        "ClassSubject", back_populates="class_obj", lazy="selectin"
    )
    timetable_entries: Mapped[List["TimetableEntry"]] = relationship(
        "TimetableEntry", back_populates="class_obj", lazy="selectin"
    )


class ClassSubject(Base, TimestampMixin, UUIDMixin):
    """Assignment of a subject to a class with a responsible teacher."""

    __tablename__ = "class_subjects"

    class_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("classes.id", ondelete="CASCADE"), nullable=False
    )
    subject_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False
    )
    teacher_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("staff.id", ondelete="RESTRICT"), nullable=False
    )
    academic_year: Mapped[str] = mapped_column(String(20), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    class_obj: Mapped["Class"] = relationship("Class", back_populates="class_subjects", lazy="selectin")
    subject: Mapped["Subject"] = relationship("Subject", back_populates="class_subjects", lazy="selectin")
    teacher: Mapped["Staff"] = relationship("Staff", foreign_keys=[teacher_id], lazy="selectin")

    __table_args__ = (
        # One subject per class per academic year
        {},
    )


class TimetableEntry(Base, TimestampMixin, UUIDMixin):
    """Single timetable slot."""

    __tablename__ = "timetable_entries"

    class_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("classes.id", ondelete="CASCADE"), nullable=False
    )
    subject_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False
    )
    teacher_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("staff.id", ondelete="RESTRICT"), nullable=False
    )
    day_of_week: Mapped[int] = mapped_column(nullable=False)  # 1=Monday ... 7=Sunday
    period_number: Mapped[int] = mapped_column(nullable=False)
    start_time = mapped_column(Time, nullable=False)
    end_time = mapped_column(Time, nullable=False)
    room: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    academic_year: Mapped[str] = mapped_column(String(20), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    class_obj: Mapped["Class"] = relationship("Class", back_populates="timetable_entries", lazy="selectin")
    subject: Mapped["Subject"] = relationship("Subject", back_populates="timetable_entries", lazy="selectin")
    teacher: Mapped["Staff"] = relationship("Staff", foreign_keys=[teacher_id], lazy="selectin")
