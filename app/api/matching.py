import uuid
from collections import defaultdict

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.candidate import Candidate
from app.models.job_description import JobDescription
from app.models.resume import Resume
from app.schemas.matching import (
    CandidateMatchesResponse,
    CandidateMatchResult,
    JobRankingResponse,
    MatchEvaluationRequest,
)
from app.services.matcher import (
    DEFAULT_EXPERIENCE_WEIGHT,
    DEFAULT_SKILL_WEIGHT,
    evaluate_candidate_job_match,
    match_candidate_to_jobs,
    rank_candidates_for_job,
)

router = APIRouter()


def _validate_weights(skill_weight: float, experience_weight: float) -> None:
    if skill_weight + experience_weight <= 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Combined skill_weight and experience_weight must be greater than 0.",
        )


def _group_resumes_by_candidate(
    db: Session,
    candidate_ids: list[uuid.UUID],
) -> dict[uuid.UUID, list[Resume]]:
    grouped: dict[uuid.UUID, list[Resume]] = defaultdict(list)
    if not candidate_ids:
        return grouped
    resumes = db.scalars(
        select(Resume).where(Resume.candidate_id.in_(candidate_ids))
    ).all()
    for resume in resumes:
        grouped[resume.candidate_id].append(resume)
    return grouped


@router.post(
    "/jobs/{job_id}",
    response_model=JobRankingResponse,
)
def match_candidates_to_job(
    job_id: uuid.UUID,
    request: MatchEvaluationRequest | None = None,
    db: Session = Depends(get_db),
):
    """Match all or selected candidates against a job description and return rankings."""
    params = request or MatchEvaluationRequest()

    try:
        job = db.get(JobDescription, job_id)
        if job is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Job description not found.",
            )

        if params.candidate_ids is not None:
            unique_ids = list(dict.fromkeys(params.candidate_ids))
            candidates = list(
                db.scalars(
                    select(Candidate).where(Candidate.id.in_(unique_ids))
                ).all()
            )
            found_ids = {c.id for c in candidates}
            missing_ids = [str(cid) for cid in unique_ids if cid not in found_ids]
            if missing_ids:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Candidate(s) not found: {', '.join(missing_ids)}",
                )
        else:
            candidates = list(db.scalars(select(Candidate)).all())

        resumes_by_candidate = _group_resumes_by_candidate(
            db, [candidate.id for candidate in candidates]
        )
    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to evaluate candidate matches.",
        ) from exc

    return rank_candidates_for_job(
        job=job,
        candidates=candidates,
        resumes_by_candidate=resumes_by_candidate,
        skill_weight=params.skill_weight,
        experience_weight=params.experience_weight,
        min_score=params.min_score,
        limit=params.limit,
    )


@router.get(
    "/jobs/{job_id}/ranked",
    response_model=JobRankingResponse,
)
def get_ranked_candidates_for_job(
    job_id: uuid.UUID,
    min_score: float | None = Query(default=None, ge=0.0, le=100.0),
    limit: int | None = Query(default=None, ge=1, le=500),
    skill_weight: float = Query(default=DEFAULT_SKILL_WEIGHT, ge=0.0, le=1.0),
    experience_weight: float = Query(
        default=DEFAULT_EXPERIENCE_WEIGHT, ge=0.0, le=1.0
    ),
    db: Session = Depends(get_db),
):
    """Retrieve ranked candidates for a specific job description."""
    _validate_weights(skill_weight, experience_weight)

    try:
        job = db.get(JobDescription, job_id)
        if job is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Job description not found.",
            )

        candidates = list(db.scalars(select(Candidate)).all())
        resumes_by_candidate = _group_resumes_by_candidate(
            db, [candidate.id for candidate in candidates]
        )
    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve ranked candidates.",
        ) from exc

    return rank_candidates_for_job(
        job=job,
        candidates=candidates,
        resumes_by_candidate=resumes_by_candidate,
        skill_weight=skill_weight,
        experience_weight=experience_weight,
        min_score=min_score,
        limit=limit,
    )


@router.get(
    "/candidates/{candidate_id}",
    response_model=CandidateMatchesResponse,
)
def get_candidate_matching_results(
    candidate_id: uuid.UUID,
    skill_weight: float = Query(default=DEFAULT_SKILL_WEIGHT, ge=0.0, le=1.0),
    experience_weight: float = Query(
        default=DEFAULT_EXPERIENCE_WEIGHT, ge=0.0, le=1.0
    ),
    db: Session = Depends(get_db),
):
    """Retrieve matching results for a single candidate across all jobs."""
    _validate_weights(skill_weight, experience_weight)

    try:
        candidate = db.get(Candidate, candidate_id)
        if candidate is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Candidate not found.",
            )

        resumes = list(
            db.scalars(
                select(Resume).where(Resume.candidate_id == candidate_id)
            ).all()
        )
        jobs = list(
            db.scalars(
                select(JobDescription).order_by(JobDescription.created_at.desc())
            ).all()
        )
    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve candidate matching results.",
        ) from exc

    return match_candidate_to_jobs(
        candidate=candidate,
        resumes=resumes,
        jobs=jobs,
        skill_weight=skill_weight,
        experience_weight=experience_weight,
    )


@router.get(
    "/jobs/{job_id}/candidates/{candidate_id}",
    response_model=CandidateMatchResult,
)
def get_candidate_match_for_job(
    job_id: uuid.UUID,
    candidate_id: uuid.UUID,
    skill_weight: float = Query(default=DEFAULT_SKILL_WEIGHT, ge=0.0, le=1.0),
    experience_weight: float = Query(
        default=DEFAULT_EXPERIENCE_WEIGHT, ge=0.0, le=1.0
    ),
    db: Session = Depends(get_db),
):
    """Retrieve an individual candidate's matching result for a specific job."""
    _validate_weights(skill_weight, experience_weight)

    try:
        job = db.get(JobDescription, job_id)
        if job is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Job description not found.",
            )

        candidate = db.get(Candidate, candidate_id)
        if candidate is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Candidate not found.",
            )

        resumes = list(
            db.scalars(
                select(Resume).where(Resume.candidate_id == candidate_id)
            ).all()
        )
    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to evaluate candidate match.",
        ) from exc

    return evaluate_candidate_job_match(
        candidate=candidate,
        resumes=resumes,
        job=job,
        skill_weight=skill_weight,
        experience_weight=experience_weight,
    )
