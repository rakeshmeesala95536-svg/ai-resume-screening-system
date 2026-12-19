from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ResumeResponse(BaseModel):
    """Response schema for a stored resume record."""

    id: UUID
    candidate_id: UUID
    original_filename: str
    saved_filename: str
    file_path: str
    extracted_text: str | None = None
    education: dict[str, Any] | None = None
    experience: dict[str, Any] | None = None

    model_config = ConfigDict(from_attributes=True)
