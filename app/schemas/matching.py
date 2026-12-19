from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator


class MatchEvaluationRequest(BaseModel):
    """Optional parameters for matching candidates against a job description."""

    candidate_ids: list[UUID] | None = None
    skill_weight: float = Field(default=0.7, ge=0.0, le=1.0)
    experience_weight: float = Field(default=0.3, ge=0.0, le=1.0)
    min_score: float | None = Field(default=None, ge=0.0, le=100.0)
    limit: int | None = Field(default=None, ge=1, le=500)

    @model_validator(mode="after")
    def validate_weights(self) -> "MatchEvaluationRequest":
        if self.skill_weight + self.experience_weight <= 0:
            raise ValueError("Combined skill and experience weights must be greater than 0.")
        return self


class ExperienceComparison(BaseModel):
    """Detailed comparison between candidate experience and job requirement."""

    candidate_experience_years: float
    profile_experience_years: int
    resume_experience_years: float | None = None
    required_experience_years: float | None = None
    meets_requirement: bool | None = None
    gap_years: float | None = None
    status: Literal[
        "meets_requirement",
        "partial_match",
        "below_requirement",
        "not_specified",
    ]
    summary: str


class CandidateMatchResult(BaseModel):
    """Explainable matching result for one candidate against one job description."""

    rank: int | None = None
    candidate_id: UUID
    full_name: str
    email: str
    job_id: UUID
    job_title: str
    company_name: str | None = None
    match_score: float
    skill_score: float
    experience_score: float | None = None
    applied_skill_weight: float
    applied_experience_weight: float
    matched_skills: list[str]
    missing_skills: list[str]
    extra_skills: list[str]
    required_skills_count: int
    matched_skills_count: int
    resume_count: int
    experience_comparison: ExperienceComparison
    explanation: str


class JobSummary(BaseModel):
    """Summary of the evaluated job description."""

    id: UUID
    job_title: str
    company_name: str | None = None
    required_skills: list[str]
    min_experience_years: float | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class JobRankingResponse(BaseModel):
    """Ranked candidate matching results for a single job description."""

    job: JobSummary
    configured_skill_weight: float
    configured_experience_weight: float
    total_candidates: int
    returned_candidates: int
    average_score: float
    ranked_candidates: list[CandidateMatchResult]


class CandidateSummary(BaseModel):
    """Summary of the evaluated candidate."""

    id: UUID
    full_name: str
    email: str
    skills: list[str]
    experience_years: int
    effective_experience_years: float
    resume_count: int


class CandidateMatchesResponse(BaseModel):
    """Matching results for a single candidate across all job descriptions."""

    candidate: CandidateSummary
    configured_skill_weight: float
    configured_experience_weight: float
    total_jobs: int
    matches: list[CandidateMatchResult]
