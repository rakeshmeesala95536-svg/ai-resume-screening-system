from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class CandidateCreate(BaseModel):
    """Request schema for creating a candidate."""

    full_name: str = Field(min_length=2, max_length=100)
    email: str
    skills: list[str] = Field(min_length=1)
    experience_years: int = Field(ge=0)


class CandidateResponse(CandidateCreate):
    """Response schema for a candidate record."""

    id: UUID

    model_config = ConfigDict(from_attributes=True)
