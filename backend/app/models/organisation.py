"""Organisation models: departments, courses, branches."""

import uuid
from typing import List, Optional

from sqlalchemy import Boolean, ForeignKey, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDMixin


class Department(Base, TimestampMixin, UUIDMixin):
    """Academic or administrative department."""

    __tablename__ = "departments"

    name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    code: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    head_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("staff.id", ondelete="SET NULL"), nullable=True
    )
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    courses: Mapped[List["Course"]] = relationship(
        "Course", back_populates="department", lazy="selectin"
    )
    branches: Mapped[List["Branch"]] = relationship(
        "Branch", back_populates="department", lazy="selectin"
    )
    subjects: Mapped[List["Subject"]] = relationship(
        "Subject", back_populates="department", lazy="selectin"
    )
    head: Mapped[Optional["Staff"]] = relationship(
        "Staff", foreign_keys=[head_id], lazy="selectin"
    )


class Course(Base, TimestampMixin, UUIDMixin):
    """Academic course (e.g., B.Tech, B.Sc, M.Com)."""

    __tablename__ = "courses"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    code: Mapped[str] = mapped_column(String(20), nullable=False)
    department_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("departments.id", ondelete="CASCADE"), nullable=False
    )
    duration_years: Mapped[int] = mapped_column(default=4, nullable=False)
    total_semesters: Mapped[int] = mapped_column(default=8, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    department: Mapped["Department"] = relationship(
        "Department", back_populates="courses", lazy="selectin"
    )
    branches: Mapped[List["Branch"]] = relationship(
        "Branch", back_populates="course", lazy="selectin"
    )

    __table_args__ = (
        # Unique course code within a department
        {},
    )


class Branch(Base, TimestampMixin, UUIDMixin):
    """Branch / specialization within a course (e.g., Computer Science)."""

    __tablename__ = "branches"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    code: Mapped[str] = mapped_column(String(20), nullable=False)
    course_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    course: Mapped["Course"] = relationship(
        "Course", back_populates="branches", lazy="selectin"
    )
    semesters: Mapped[List["Semester"]] = relationship(
        "Semester", back_populates="branch", lazy="selectin"
    )
