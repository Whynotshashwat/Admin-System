"""Support service models: transport, hostel, placement, assets."""

import uuid
from datetime import date
from typing import List, Optional

from sqlalchemy import Boolean, Date, ForeignKey, Numeric, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDMixin


class TransportRoute(Base, TimestampMixin, UUIDMixin):
    """College transport route."""

    __tablename__ = "transport_routes"

    route_name: Mapped[str] = mapped_column(String(100), nullable=False)
    vehicle_no: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    driver_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    conductor_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class TransportStudent(Base, TimestampMixin, UUIDMixin):
    """Student registered on a transport route."""

    __tablename__ = "transport_students"

    student_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    route_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("transport_routes.id", ondelete="CASCADE"), nullable=False
    )
    stop_name: Mapped[str] = mapped_column(String(100), nullable=False)
    transport_fee: Mapped[float] = mapped_column(Numeric(10, 2), default=0, nullable=False)
    academic_year: Mapped[str] = mapped_column(String(20), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class HostelRoom(Base, TimestampMixin, UUIDMixin):
    """Hostel room."""

    __tablename__ = "hostel_rooms"

    hostel_name: Mapped[str] = mapped_column(String(100), nullable=False)
    block: Mapped[str] = mapped_column(String(20), nullable=False)
    room_no: Mapped[str] = mapped_column(String(20), nullable=False)
    capacity: Mapped[int] = mapped_column(default=2, nullable=False)
    gender: Mapped[str] = mapped_column(String(10), nullable=False)  # male, female
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    __table_args__ = (
        # Unique room within a hostel block
        {},
    )


class HostelAllotment(Base, TimestampMixin, UUIDMixin):
    """Student allotted to a hostel room."""

    __tablename__ = "hostel_allotments"

    student_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    room_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("hostel_rooms.id", ondelete="CASCADE"), nullable=False
    )
    from_date: Mapped[date] = mapped_column(Date, nullable=False)
    to_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    hostel_fee: Mapped[float] = mapped_column(Numeric(10, 2), default=0, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="active", nullable=False)  # active, vacated


class PlacementCompany(Base, TimestampMixin, UUIDMixin):
    """Company visiting for placements."""

    __tablename__ = "placement_companies"

    name: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    industry: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    website: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    contact_person: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    contact_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    contact_phone: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class PlacementDrive(Base, TimestampMixin, UUIDMixin):
    """Placement drive event."""

    __tablename__ = "placement_drives"

    company_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("placement_companies.id", ondelete="CASCADE"), nullable=False
    )
    drive_date: Mapped[date] = mapped_column(Date, nullable=False)
    job_role: Mapped[str] = mapped_column(String(200), nullable=False)
    package_lpa: Mapped[Optional[float]] = mapped_column(Numeric(6, 2), nullable=True)
    eligibility_criteria: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="scheduled", nullable=False)  # scheduled, ongoing, completed, cancelled


class PlacementApplication(Base, TimestampMixin, UUIDMixin):
    """Student application to a placement drive."""

    __tablename__ = "placement_applications"

    student_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    drive_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("placement_drives.id", ondelete="CASCADE"), nullable=False
    )
    resume_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    applied_at: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="applied", nullable=False)  # applied, shortlisted, interviewed, selected, rejected

    __table_args__ = (
        # One application per student per drive
        {},
    )


class Asset(Base, TimestampMixin, UUIDMixin):
    """College asset / inventory item."""

    __tablename__ = "assets"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    department_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True
    )
    purchase_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    cost: Mapped[Optional[float]] = mapped_column(Numeric(12, 2), nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="active", nullable=False)  # active, under_repair, retired, lost
    location: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    serial_no: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    warranty_expiry: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
