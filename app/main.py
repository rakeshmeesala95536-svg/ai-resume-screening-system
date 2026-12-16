from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, status
from sqlalchemy import select
from app.api.resumes import router as resumes_router
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.auth import router as auth_router
from app.database.session import Base, engine, get_db
from app.models import Candidate, User  # noqa: F401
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

app.include_router(auth_router)
app.include_router(auth_router)

app.include_router(
    resumes_router,
    prefix="/resumes",
    tags=["Resumes"],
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
