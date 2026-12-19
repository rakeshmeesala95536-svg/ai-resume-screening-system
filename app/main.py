
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
import uuid

from app.api.auth import router as auth_router
from app.api.resumes import router as resumes_router
from app.api.job_descriptions import router as job_descriptions_router
from app.api.matching import router as matching_router
from app.core.config import settings

from app.database.session import get_db
from app.models import Candidate, User, JobDescription  # noqa: F401
from app.schemas.candidate import CandidateCreate, CandidateResponse


app = FastAPI(
    title="AI Resume Screening System",
    description="An API for resume screening and candidate ranking",
    version="1.0.0",
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register API routers
app.include_router(auth_router)

app.include_router(
    resumes_router,
    prefix="/resumes",
    tags=["Resumes"],
)

app.include_router(
    job_descriptions_router,
    prefix="/job-descriptions",
    tags=["Job Descriptions"],
)

app.include_router(
    matching_router,
    prefix="/matching",
    tags=["Matching & Ranking"],
)


@app.get("/")
def home():
    return {"message": "Welcome to AI Resume Screening System"}


@app.post(
    "/candidates",
    response_model=CandidateResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_candidate(
    candidate: CandidateCreate,
    db: Session = Depends(get_db),
):
    db_candidate = Candidate(**candidate.model_dump())

    try:
        db.add(db_candidate)
        db.commit()
        db.refresh(db_candidate)
        return db_candidate

    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save candidate to the database.",
        ) from exc


@app.get("/candidates", response_model=list[CandidateResponse])
def get_candidates(db: Session = Depends(get_db)):
    try:
        return db.scalars(select(Candidate)).all()

    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve candidates from the database.",
        ) from exc


@app.get("/candidates/{candidate_id}", response_model=CandidateResponse)
def get_candidate(
    candidate_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    """Retrieve a single candidate profile by ID."""
    try:
        candidate = db.get(Candidate, candidate_id)
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve candidate from the database.",
        ) from exc

    if candidate is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Candidate not found.",
        )

    return candidate
