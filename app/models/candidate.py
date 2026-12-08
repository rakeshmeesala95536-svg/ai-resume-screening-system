from uuid import UUID, uuid4

from sqlalchemy import Integer, String, Uuid
from sqlalchemy.dialects.postgresql import JSON
from sqlalchemy.orm import Mapped, mapped_column

from app.database.session import Base


class Candidate(Base):
    """SQLAlchemy model for storing candidate profiles."""

    __tablename__ = "candidates"

    id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid4,
    )
    full_name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    skills: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    experience_years: Mapped[int] = mapped_column(Integer, nullable=False)
