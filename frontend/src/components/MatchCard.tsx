import React from "react";
import { CheckCircle2, Clock, FileCheck, Info, XCircle } from "lucide-react";
import type { CandidateMatchResult } from "../types/api";
import { ScoreBar, ScoreGauge } from "./ScoreGauge";

interface MatchCardProps {
  result: CandidateMatchResult;
  titleMode?: "candidate" | "job";
  onInspectCandidate?: (candidateId: string) => void;
}

export const MatchCard: React.FC<MatchCardProps> = ({
  result,
  titleMode = "candidate",
  onInspectCandidate,
}) => {
  const rankClass =
    result.rank === 1
      ? "top-1"
      : result.rank === 2
        ? "top-2"
        : result.rank === 3
          ? "top-3"
          : "";

  const exp = result.experience_comparison;
  const expPillClass =
    exp.status === "meets_requirement"
      ? "pill-matched"
      : exp.status === "partial_match"
        ? "pill-warning"
        : exp.status === "below_requirement"
          ? "pill-missing"
          : "pill-neutral";

  return (
    <article className="match-card">
      <div className="match-card-top">
        <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
          {result.rank !== null ? (
            <div className={`rank-badge ${rankClass}`} title={`Rank #${result.rank}`}>
              #{result.rank}
            </div>
          ) : null}
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <h3 style={{ margin: 0, fontSize: "1.06rem", fontWeight: 700 }}>
                {titleMode === "candidate" ? result.full_name : result.job_title}
              </h3>
              <span className={`pill ${expPillClass}`}>
                <Clock size={12} />
                {exp.candidate_experience_years.toFixed(1)} yrs exp
              </span>
              {result.resume_count > 0 ? (
                <span className="pill pill-neutral">
                  <FileCheck size={12} />
                  {result.resume_count} resume{result.resume_count > 1 ? "s" : ""}
                </span>
              ) : null}
            </div>
            <div className="hint" style={{ marginTop: 2 }}>
              {titleMode === "candidate"
                ? result.email
                : result.company_name || "Company not specified"}
            </div>
          </div>
        </div>

        <div className="score-gauge-wrap">
          {onInspectCandidate ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onInspectCandidate(result.candidate_id)}
            >
              View Profile
            </button>
          ) : null}
          <ScoreGauge score={result.match_score} />
        </div>
      </div>

      <div className="breakdown-grid">
        <ScoreBar
          label="Skills Alignment"
          score={result.skill_score}
          weight={result.applied_skill_weight}
          subtitle={`${result.matched_skills_count} of ${result.required_skills_count} required skills matched`}
        />
        <ScoreBar
          label="Experience Alignment"
          score={result.experience_score}
          weight={result.applied_experience_weight}
          subtitle={exp.summary}
        />
      </div>

      <div className="two-col-grid" style={{ gap: 14 }}>
        <div>
          <div
            style={{
              fontSize: "0.8rem",
              fontWeight: 600,
              color: "#065f46",
              marginBottom: 6,
            }}
          >
            Matched Skills ({result.matched_skills.length})
          </div>
          {result.matched_skills.length > 0 ? (
            <div className="pill-row">
              {result.matched_skills.map((skill) => (
                <span key={skill} className="pill pill-matched">
                  <CheckCircle2 size={12} />
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <span className="hint">No required skills matched</span>
          )}
        </div>

        <div>
          <div
            style={{
              fontSize: "0.8rem",
              fontWeight: 600,
              color: "#991b1b",
              marginBottom: 6,
            }}
          >
            Missing Skills ({result.missing_skills.length})
          </div>
          {result.missing_skills.length > 0 ? (
            <div className="pill-row">
              {result.missing_skills.map((skill) => (
                <span key={skill} className="pill pill-missing">
                  <XCircle size={12} />
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <span className="hint">
              {result.required_skills_count > 0
                ? "No missing required skills"
                : "Job did not extract required skills"}
            </span>
          )}
        </div>
      </div>

      {result.extra_skills.length > 0 ? (
        <div>
          <span className="hint" style={{ fontWeight: 600, marginRight: 8 }}>
            Additional Candidate Skills:
          </span>
          <span className="hint">{result.extra_skills.join(", ")}</span>
        </div>
      ) : null}

      <div className="alert alert-info" style={{ padding: "9px 12px", fontSize: "0.82rem" }}>
        <Info size={15} style={{ flexShrink: 0 }} />
        <span>{result.explanation}</span>
      </div>
    </article>
  );
};
