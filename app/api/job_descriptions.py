
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.job_description import JobDescription
from app.schemas.job_description import (
    JobDescriptionCreate,
    JobDescriptionResponse,
)
from app.services.skill_extractor import extract_skills


router = APIRouter()


@router.post(
    "/",
    response_model=JobDescriptionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_job_description(
    job: JobDescriptionCreate,
    db: Session = Depends(get_db),
):
    # 1. Extract technical skills from the job description
    extracted_skills = extract_skills(job.description)

    # 2. Create a database object
    db_job = JobDescription(
        job_title=job.job_title,
        company_name=job.company_name,
        description=job.description,
        required_skills=extracted_skills,
        min_experience_years=job.min_experience_years,
    )

    # 3. Save the job description to PostgreSQL
    try:
        db.add(db_job)
        db.commit()
        db.refresh(db_job)

        return db_job

    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save job description.",
        ) from exc


@router.get(
    "/",
    response_model=list[JobDescriptionResponse],
)
def get_job_descriptions(
    db: Session = Depends(get_db),
):
    try:
        return db.scalars(
            select(JobDescription).order_by(JobDescription.created_at.desc())
        ).all()

    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve job descriptions.",
        ) from exc


@router.get(
    "/{job_id}",
    response_model=JobDescriptionResponse,
)
def get_job_description(
    job_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    """Retrieve a single job description by ID."""
    try:
        job = db.get(JobDescription, job_id)
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve job description.",
        ) from exc

    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job description not found.",
        )

    return job
