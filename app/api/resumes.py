
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.candidate import Candidate
from app.models.resume import Resume
from app.schemas.resume import ResumeResponse
from app.services.resume_parser import extract_resume_text
from app.services.skill_extractor import extract_skills
from app.services.resume_analyzer import (
    extract_education,
    extract_experience,
)

router = APIRouter()

# Maximum allowed file size: 5 MB
MAX_FILE_SIZE = 5 * 1024 * 1024

# Directory where uploaded resumes are stored
UPLOAD_DIR = Path("uploads/resumes")


@router.post("/upload")
async def upload_resume(
    candidate_id: uuid.UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    # 1. Validate file extension
    allowed_extensions = {".pdf", ".docx"}
    file_extension = Path(file.filename or "").suffix.lower()

    if file_extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail="Only PDF and DOCX files are allowed",
        )

    # 2. Check whether candidate exists
    candidate = db.get(Candidate, candidate_id)

    if candidate is None:
        raise HTTPException(
            status_code=404,
            detail="Candidate not found",
        )

    # 3. Read uploaded file
    contents = await file.read()

    if not contents:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty",
        )

    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail="File size must not exceed 5 MB",
        )

    # 4. Generate a unique filename
    unique_filename = f"{uuid.uuid4()}{file_extension}"

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    file_path = UPLOAD_DIR / unique_filename

    try:
        # 5. Save resume to disk
        file_path.write_bytes(contents)

        # 6. Extract text from resume
        extracted_text = extract_resume_text(str(file_path))

        # 7. Extract technical skills
        extracted_skills = extract_skills(extracted_text)

        # 8. Update candidate skills without duplicates
        candidate.skills = list(
            dict.fromkeys((candidate.skills or []) + extracted_skills)
        )

        # 9. Extract education details
        education = extract_education(extracted_text)

        # 10. Extract work experience
        experience = extract_experience(extracted_text)

        # 11. Create resume database record
        db_resume = Resume(
            original_filename=file.filename or "unknown",
            saved_filename=unique_filename,
            file_path=str(file_path),
            extracted_text=extracted_text,
            education=education,
            experience=experience,
            candidate_id=candidate_id,
        )

        # 12. Save everything to PostgreSQL
        db.add(db_resume)
        db.commit()
        db.refresh(db_resume)

        # 13. Return structured analysis
        return {
            "message": "Resume uploaded and processed successfully",
            "resume_id": str(db_resume.id),
            "candidate_id": str(db_resume.candidate_id),
            "original_filename": db_resume.original_filename,
            "saved_filename": db_resume.saved_filename,
            "extracted_text": db_resume.extracted_text,
            "extracted_skills": extracted_skills,
            "education": db_resume.education,
            "experience": db_resume.experience,
        }

    except (OSError, ValueError):
        db.rollback()
        file_path.unlink(missing_ok=True)

        raise HTTPException(
            status_code=400,
            detail="Could not process the uploaded resume",
        )

    except SQLAlchemyError:
        db.rollback()
        file_path.unlink(missing_ok=True)

        raise HTTPException(
            status_code=500,
            detail="Failed to save resume information to database",
        )

    finally:
        await file.close()


@router.get("/", response_model=list[ResumeResponse])
def list_resumes(db: Session = Depends(get_db)):
    """Retrieve all uploaded resumes."""
    try:
        return db.scalars(select(Resume)).all()
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve resumes from database.",
        ) from exc


@router.get("/candidate/{candidate_id}", response_model=list[ResumeResponse])
def list_candidate_resumes(
    candidate_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    """Retrieve all resumes belonging to a specific candidate."""
    try:
        candidate = db.get(Candidate, candidate_id)
        if candidate is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Candidate not found.",
            )
        return db.scalars(
            select(Resume).where(Resume.candidate_id == candidate_id)
        ).all()
    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve candidate resumes.",
        ) from exc


@router.get("/{resume_id}", response_model=ResumeResponse)
def get_resume(
    resume_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    """Retrieve a single uploaded resume by ID."""
    try:
        resume = db.get(Resume, resume_id)
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve resume from database.",
        ) from exc

    if resume is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found.",
        )

    return resume
