from collections.abc import Sequence

from app.models.candidate import Candidate
from app.models.job_description import JobDescription
from app.models.resume import Resume
from app.schemas.matching import (
    CandidateMatchesResponse,
    CandidateMatchResult,
    CandidateSummary,
    ExperienceComparison,
    JobRankingResponse,
    JobSummary,
)
from app.services.skill_extractor import SKILL_ALIASES

DEFAULT_SKILL_WEIGHT = 0.7
DEFAULT_EXPERIENCE_WEIGHT = 0.3

# Build reverse lookup from any known skill alias or canonical name to canonical form.
_ALIAS_TO_CANONICAL: dict[str, str] = {}
for _canonical, _aliases in SKILL_ALIASES.items():
    _ALIAS_TO_CANONICAL[_canonical.lower()] = _canonical
    for _alias in _aliases:
        _ALIAS_TO_CANONICAL[_alias.lower()] = _canonical


def canonicalize_skill(skill: str) -> tuple[str, str] | None:
    """Return (normalized_key, display_name) for a skill string, or None if blank."""
    cleaned = skill.strip()
    if not cleaned:
        return None
    lowered = cleaned.lower()
    canonical = _ALIAS_TO_CANONICAL.get(lowered)
    if canonical is not None:
        return canonical.lower(), canonical
    return lowered, cleaned


def normalize_skill_list(skills: Sequence[str] | None) -> list[tuple[str, str]]:
    """Deduplicate skills while preserving order using canonicalized keys."""
    if not skills:
        return []
    seen: set[str] = set()
    normalized: list[tuple[str, str]] = []
    for raw in skills:
        if not isinstance(raw, str):
            continue
        parsed = canonicalize_skill(raw)
        if parsed is None:
            continue
        key, display = parsed
        if key not in seen:
            seen.add(key)
            normalized.append((key, display))
    return normalized


def resolve_candidate_experience(
    candidate: Candidate,
    resumes: Sequence[Resume],
) -> tuple[float, float | None]:
    """Determine effective candidate experience from profile and parsed resumes."""
    profile_years = float(max(0, candidate.experience_years or 0))
    resume_years_values: list[float] = []

    for resume in resumes:
        if isinstance(resume.experience, dict):
            val = resume.experience.get("experience_years")
            if isinstance(val, (int, float)) and val >= 0:
                resume_years_values.append(float(val))

    resume_years = (
        round(max(resume_years_values), 1) if resume_years_values else None
    )
    effective_years = round(
        max(profile_years, resume_years if resume_years is not None else 0.0),
        1,
    )
    return effective_years, resume_years


def normalize_weights(
    skill_weight: float = DEFAULT_SKILL_WEIGHT,
    experience_weight: float = DEFAULT_EXPERIENCE_WEIGHT,
) -> tuple[float, float]:
    """Validate and normalize skill and experience weights so they sum to 1.0."""
    if skill_weight < 0 or experience_weight < 0:
        raise ValueError("Scoring weights must be non-negative.")
    total = skill_weight + experience_weight
    if total <= 0:
        raise ValueError("Combined scoring weights must be greater than zero.")
    return round(skill_weight / total, 4), round(experience_weight / total, 4)


def compare_experience(
    candidate_experience_years: float,
    profile_experience_years: int,
    resume_experience_years: float | None,
    required_experience_years: float | None,
) -> tuple[float | None, ExperienceComparison]:
    """Compare candidate experience against job requirement and score 0-100."""
    if required_experience_years is None:
        return None, ExperienceComparison(
            candidate_experience_years=candidate_experience_years,
            profile_experience_years=profile_experience_years,
            resume_experience_years=resume_experience_years,
            required_experience_years=None,
            meets_requirement=None,
            gap_years=None,
            status="not_specified",
            summary=(
                f"Candidate has {candidate_experience_years:.1f} yrs experience; "
                "job does not specify a minimum experience requirement."
            ),
        )

    required = float(max(0.0, required_experience_years))
    if required == 0.0:
        return 100.0, ExperienceComparison(
            candidate_experience_years=candidate_experience_years,
            profile_experience_years=profile_experience_years,
            resume_experience_years=resume_experience_years,
            required_experience_years=required,
            meets_requirement=True,
            gap_years=0.0,
            status="meets_requirement",
            summary=(
                f"Candidate has {candidate_experience_years:.1f} yrs experience "
                "(0.0 yrs minimum required)."
            ),
        )

    ratio = min(candidate_experience_years / required, 1.0)
    raw_score = ratio * 100.0
    gap = round(max(0.0, required - candidate_experience_years), 1)

    if candidate_experience_years >= required:
        status = "meets_requirement"
        meets = True
        summary = (
            f"Meets requirement ({candidate_experience_years:.1f} yrs vs "
            f"{required:.1f} yrs required)."
        )
    elif candidate_experience_years > 0:
        status = "partial_match"
        meets = False
        summary = (
            f"Partial experience match ({candidate_experience_years:.1f} yrs vs "
            f"{required:.1f} yrs required; {gap:.1f} yr gap)."
        )
    else:
        status = "below_requirement"
        meets = False
        summary = (
            f"Below requirement (0.0 yrs vs {required:.1f} yrs required; "
            f"{gap:.1f} yr gap)."
        )

    return raw_score, ExperienceComparison(
        candidate_experience_years=candidate_experience_years,
        profile_experience_years=profile_experience_years,
        resume_experience_years=resume_experience_years,
        required_experience_years=required,
        meets_requirement=meets,
        gap_years=gap,
        status=status,
        summary=summary,
    )


def evaluate_candidate_job_match(
    candidate: Candidate,
    resumes: Sequence[Resume],
    job: JobDescription,
    skill_weight: float = DEFAULT_SKILL_WEIGHT,
    experience_weight: float = DEFAULT_EXPERIENCE_WEIGHT,
) -> CandidateMatchResult:
    """Compute an explainable match score and breakdown for a candidate and job."""
    norm_skill_w, norm_exp_w = normalize_weights(skill_weight, experience_weight)

    candidate_skills = normalize_skill_list(candidate.skills)
    job_skills = normalize_skill_list(job.required_skills)

    candidate_skill_map = dict(candidate_skills)
    job_skill_keys = {key for key, _ in job_skills}

    matched_skills = [
        display for key, display in job_skills if key in candidate_skill_map
    ]
    missing_skills = [
        display for key, display in job_skills if key not in candidate_skill_map
    ]
    extra_skills = [
        display for key, display in candidate_skills if key not in job_skill_keys
    ]

    required_count = len(job_skills)
    matched_count = len(matched_skills)

    if required_count > 0:
        raw_skill_score = (matched_count / required_count) * 100.0
    else:
        raw_skill_score = 0.0

    effective_exp, resume_exp = resolve_candidate_experience(candidate, resumes)
    raw_exp_score, exp_comparison = compare_experience(
        candidate_experience_years=effective_exp,
        profile_experience_years=candidate.experience_years or 0,
        resume_experience_years=resume_exp,
        required_experience_years=job.min_experience_years,
    )

    if required_count == 0 and raw_exp_score is None:
        applied_skill_w = 0.0
        applied_exp_w = 0.0
        raw_overall = 0.0
        explanation = (
            "Match score is 0.0% because the job description specifies neither "
            "required skills nor a minimum experience requirement."
        )
    elif raw_exp_score is None:
        # When experience is unspecified, rely solely on skill alignment.
        applied_skill_w = 1.0
        applied_exp_w = 0.0
        raw_overall = raw_skill_score
        explanation = (
            f"Overall match {raw_overall:.1f}% is based 100% on skills "
            f"({matched_count}/{required_count} required skills matched = "
            f"{raw_skill_score:.1f}%) because no minimum experience was specified."
        )
    elif required_count == 0:
        # When no required skills are specified, rely solely on experience alignment.
        applied_skill_w = 0.0
        applied_exp_w = 1.0
        raw_overall = raw_exp_score
        explanation = (
            f"Overall match {raw_overall:.1f}% is based 100% on experience "
            f"({effective_exp:.1f} vs {exp_comparison.required_experience_years:.1f} yrs "
            f"= {raw_exp_score:.1f}%) because no required skills were specified."
        )
    else:
        applied_skill_w = norm_skill_w
        applied_exp_w = norm_exp_w
        raw_overall = applied_skill_w * raw_skill_score + applied_exp_w * raw_exp_score
        explanation = (
            f"Overall match {raw_overall:.1f}% = ({applied_skill_w * 100:.0f}% "
            f"times {raw_skill_score:.1f}% skills [{matched_count}/{required_count} "
            f"matched]) + ({applied_exp_w * 100:.0f}% times {raw_exp_score:.1f}% "
            f"experience [{effective_exp:.1f} vs "
            f"{exp_comparison.required_experience_years:.1f} yrs])."
        )

    return CandidateMatchResult(
        rank=None,
        candidate_id=candidate.id,
        full_name=candidate.full_name,
        email=candidate.email,
        job_id=job.id,
        job_title=job.job_title,
        company_name=job.company_name,
        match_score=round(raw_overall, 1),
        skill_score=round(raw_skill_score, 1),
        experience_score=(
            round(raw_exp_score, 1) if raw_exp_score is not None else None
        ),
        applied_skill_weight=round(applied_skill_w, 4),
        applied_experience_weight=round(applied_exp_w, 4),
        matched_skills=matched_skills,
        missing_skills=missing_skills,
        extra_skills=extra_skills,
        required_skills_count=required_count,
        matched_skills_count=matched_count,
        resume_count=len(resumes),
        experience_comparison=exp_comparison,
        explanation=explanation,
    )


def rank_candidates_for_job(
    job: JobDescription,
    candidates: Sequence[Candidate],
    resumes_by_candidate: dict,
    skill_weight: float = DEFAULT_SKILL_WEIGHT,
    experience_weight: float = DEFAULT_EXPERIENCE_WEIGHT,
    min_score: float | None = None,
    limit: int | None = None,
) -> JobRankingResponse:
    """Evaluate and deterministically rank candidates for a job description."""
    norm_skill_w, norm_exp_w = normalize_weights(skill_weight, experience_weight)

    results = [
        evaluate_candidate_job_match(
            candidate=candidate,
            resumes=resumes_by_candidate.get(candidate.id, []),
            job=job,
            skill_weight=norm_skill_w,
            experience_weight=norm_exp_w,
        )
        for candidate in candidates
    ]

    results.sort(
        key=lambda item: (
            -item.match_score,
            -item.skill_score,
            -(item.experience_score if item.experience_score is not None else 0.0),
            -item.experience_comparison.candidate_experience_years,
            item.full_name.lower(),
            str(item.candidate_id),
        )
    )

    for index, item in enumerate(results, start=1):
        item.rank = index

    total_candidates = len(results)
    avg_score = (
        round(sum(r.match_score for r in results) / total_candidates, 1)
        if total_candidates > 0
        else 0.0
    )

    filtered = results
    if min_score is not None:
        filtered = [item for item in filtered if item.match_score >= min_score]
    if limit is not None:
        filtered = filtered[:limit]

    return JobRankingResponse(
        job=JobSummary.model_validate(job),
        configured_skill_weight=norm_skill_w,
        configured_experience_weight=norm_exp_w,
        total_candidates=total_candidates,
        returned_candidates=len(filtered),
        average_score=avg_score,
        ranked_candidates=filtered,
    )


def match_candidate_to_jobs(
    candidate: Candidate,
    resumes: Sequence[Resume],
    jobs: Sequence[JobDescription],
    skill_weight: float = DEFAULT_SKILL_WEIGHT,
    experience_weight: float = DEFAULT_EXPERIENCE_WEIGHT,
) -> CandidateMatchesResponse:
    """Evaluate one candidate against all job descriptions, ranked highest first."""
    norm_skill_w, norm_exp_w = normalize_weights(skill_weight, experience_weight)
    effective_exp, _ = resolve_candidate_experience(candidate, resumes)

    matches = [
        evaluate_candidate_job_match(
            candidate=candidate,
            resumes=resumes,
            job=job,
            skill_weight=norm_skill_w,
            experience_weight=norm_exp_w,
        )
        for job in jobs
    ]

    matches.sort(
        key=lambda item: (
            -item.match_score,
            -item.skill_score,
            -(item.experience_score if item.experience_score is not None else 0.0),
            item.job_title.lower(),
            str(item.job_id),
        )
    )

    for index, item in enumerate(matches, start=1):
        item.rank = index

    return CandidateMatchesResponse(
        candidate=CandidateSummary(
            id=candidate.id,
            full_name=candidate.full_name,
            email=candidate.email,
            skills=candidate.skills or [],
            experience_years=candidate.experience_years or 0,
            effective_experience_years=effective_exp,
            resume_count=len(resumes),
        ),
        configured_skill_weight=norm_skill_w,
        configured_experience_weight=norm_exp_w,
        total_jobs=len(matches),
        matches=matches,
    )
