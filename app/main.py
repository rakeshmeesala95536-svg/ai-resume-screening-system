
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.auth import router as auth_router
from app.api.resumes import router as resumes_router
from app.api.job_descriptions import router as job_descriptions_router

from app.database.session import Base, engine, get_db
from app.models import Candidate, User, JobDescription  # noqa: F401
from app.schemas.candidate import CandidateCreate, CandidateResponse


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Create database tables on application startup."""
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="AI Resume Screening System",
    description="An API for resume screening and candidate ranking",
    version="1.0.0",
    lifespan=lifespan,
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
