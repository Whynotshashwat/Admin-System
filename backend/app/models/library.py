"""Library models: books, members, transactions."""

import uuid
from datetime import date
from typing import List, Optional

from sqlalchemy import Boolean, Date, ForeignKey, Numeric, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDMixin


class LibraryBook(Base, TimestampMixin, UUIDMixin):
    """Library book catalog entry."""

    __tablename__ = "library_books"

    title: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    author: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    isbn: Mapped[Optional[str]] = mapped_column(String(30), nullable=True, index=True)
    publisher: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    accession_no: Mapped[Optional[str]] = mapped_column(String(50), unique=True, nullable=True, index=True)
    total_copies: Mapped[int] = mapped_column(default=1, nullable=False)
    available_copies: Mapped[int] = mapped_column(default=1, nullable=False)
    location: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    transactions: Mapped[List["LibraryTransaction"]] = relationship(
        "LibraryTransaction", back_populates="book", lazy="selectin"
    )


class LibraryMember(Base, TimestampMixin, UUIDMixin):
    """Library membership for a student or staff member."""

    __tablename__ = "library_members"

    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    member_type: Mapped[str] = mapped_column(String(20), default="student", nullable=False)  # student, staff
    membership_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    membership_date: Mapped[date] = mapped_column(Date, nullable=False)
    expiry_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    transactions: Mapped[List["LibraryTransaction"]] = relationship(
        "LibraryTransaction", back_populates="member", lazy="selectin"
    )


class LibraryTransaction(Base, TimestampMixin, UUIDMixin):
    """Book issue / return / renewal record."""

    __tablename__ = "library_transactions"

    book_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("library_books.id", ondelete="CASCADE"), nullable=False
    )
    member_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("library_members.id", ondelete="CASCADE"), nullable=False
    )
    issue_date: Mapped[date] = mapped_column(Date, nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    return_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    fine_amount: Mapped[float] = mapped_column(Numeric(8, 2), default=0, nullable=False)
    fine_paid: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="issued", nullable=False)  # issued, returned, overdue, lost
    issued_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("staff.id", ondelete="SET NULL"), nullable=True
    )

    book: Mapped["LibraryBook"] = relationship("LibraryBook", back_populates="transactions", lazy="selectin")
    member: Mapped["LibraryMember"] = relationship(
        "LibraryMember", back_populates="transactions", lazy="selectin"
    )
