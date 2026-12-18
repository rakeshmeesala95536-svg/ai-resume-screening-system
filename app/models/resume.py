
import uuid
from uuid import UUID

from sqlalchemy import ForeignKey, String, Text, Uuid, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


class Resume(Base):
    """SQLAlchemy model for storing uploaded resumes."""

    __tablename__ = "resumes"

    id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    original_filename: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    saved_filename: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    file_path: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    extracted_text: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    education: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True,
    )

    experience: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True,
    )

    candidate_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("candidates.id"),
        nullable=False,
    )

    candidate = relationship("Candidate")
