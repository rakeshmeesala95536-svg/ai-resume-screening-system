
from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, ConfigDict


class JobDescriptionCreate(BaseModel):
    job_title: str = Field(min_length=2, max_length=150)
    company_name: str | None = Field(default=None, max_length=150)
    description: str = Field(min_length=20)
    min_experience_years: float | None = Field(default=None, ge=0)


class JobDescriptionResponse(BaseModel):
    id: UUID
    job_title: str
    company_name: str | None
    description: str
    required_skills: list[str]
    min_experience_years: float | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
