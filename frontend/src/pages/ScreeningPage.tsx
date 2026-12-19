import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Play,
  SlidersHorizontal,
  Target,
  TrendingUp,
} from "lucide-react";
import { apiClient, ApiError } from "../api/client";
import type { JobDescription, JobRankingResponse } from "../types/api";
import { MatchCard } from "../components/MatchCard";
import { getScoreColor } from "../components/ScoreGauge";

interface ScreeningPageProps {
  jobs: JobDescription[];
  selectedJobId: string | null;
  onSelectJob: (jobId: string) => void;
  onInspectCandidate: (candidateId: string) => void;
}

export const ScreeningPage: React.FC<ScreeningPageProps> = ({
  jobs,
  selectedJobId,
  onSelectJob,
  onInspectCandidate,
}) => {
  const effectiveJobId =
    selectedJobId && jobs.some((j) => j.id === selectedJobId)
      ? selectedJobId
      : jobs[0]?.id || "";

  const [skillPercent, setSkillPercent] = useState(70);
  const [minScore, setMinScore] = useState(0);
  const [ranking, setRanking] = useState<JobRankingResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const skillWeight = Number((skillPercent / 100).toFixed(2));
  const experienceWeight = Number(((100 - skillPercent) / 100).toFixed(2));

  const loadRanking = useCallback(
    async (mode: "get" | "post") => {
      if (!effectiveJobId) {
        setRanking(null);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const data =
          mode === "post"
            ? await apiClient.matchJobCandidates(effectiveJobId, {
                skill_weight: skillWeight,
                experience_weight: experienceWeight,
                min_score: minScore > 0 ? minScore : undefined,
              })
            : await apiClient.getRankedCandidates(effectiveJobId, {
                skill_weight: skillWeight,
                experience_weight: experienceWeight,
                min_score: minScore > 0 ? minScore : undefined,
              });
        setRanking(data);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to run candidate screening."
        );
      } finally {
        setLoading(false);
      }
    },
    [effectiveJobId, skillWeight, experienceWeight, minScore]
  );

  useEffect(() => {
    void loadRanking("get");
  }, [loadRanking]);

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Candidate Screening & Ranking</h1>
          <p className="page-subtitle">
            Evaluate every candidate against job requirements with explainable skill and experience breakdowns.
          </p>
        </div>
        {effectiveJobId ? (
          <button
            type="button"
            className="btn btn-primary"
            disabled={loading}
            onClick={() => void loadRanking("post")}
          >
            <Play size={15} />
            {loading ? "Screening..." : "Run Fresh Match"}
          </button>
        ) : null}
      </header>

      {jobs.length === 0 ? (
        <div className="card empty-state">
          <Target size={30} />
          <h3>No Job Descriptions Available</h3>
          <p>Create a job description first to screen and rank candidates.</p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 20 }}>
          <section className="card">
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 16,
                alignItems: "end",
              }}
            >
              <div className="field">
                <label htmlFor="screen-job-select">Target Job Description</label>
                <select
                  id="screen-job-select"
                  className="select"
                  value={effectiveJobId}
                  onChange={(e) => onSelectJob(e.target.value)}
                >
                  {jobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.job_title}
                      {job.company_name ? ` — ${job.company_name}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="weight-slider" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <SlidersHorizontal size={14} />
                  Formula Weights: {skillPercent}% Skills / {100 - skillPercent}% Exp
                </label>
                <input
                  id="weight-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={skillPercent}
                  onChange={(e) => setSkillPercent(Number(e.target.value))}
                />
                <span className="hint">
                  Default transparent baseline is 70% skills, 30% experience.
                </span>
              </div>

              <div className="field">
                <label htmlFor="min-score-filter">
                  Minimum Match Filter: {minScore}%
                </label>
                <input
                  id="min-score-filter"
                  type="range"
                  min={0}
                  max={90}
                  step={10}
                  value={minScore}
                  onChange={(e) => setMinScore(Number(e.target.value))}
                />
                <span className="hint">Show candidates scoring at least {minScore}%.</span>
              </div>
            </div>
          </section>

          {error ? (
            <div className="alert alert-error">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          ) : null}

          {ranking ? (
            <>
              <section className="card">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 16,
                    flexWrap: "wrap",
                    marginBottom: 14,
                  }}
                >
                  <div>
                    <h2 style={{ margin: "0 0 4px", fontSize: "1.15rem" }}>
                      {ranking.job.job_title}
                      {ranking.job.company_name
                        ? ` • ${ranking.job.company_name}`
                        : ""}
                    </h2>
                    <div className="hint">
                      Min experience:{" "}
                      {ranking.job.min_experience_years !== null
                        ? `${ranking.job.min_experience_years} yrs`
                        : "Not specified"}{" "}
                      • Showing {ranking.returned_candidates} of{" "}
                      {ranking.total_candidates} candidates • Pool Average:{" "}
                      <strong>{ranking.average_score.toFixed(1)}%</strong>
                    </div>
                  </div>
                  <div className="pill-row">
                    {ranking.job.required_skills.length > 0 ? (
                      ranking.job.required_skills.map((skill) => (
                        <span key={skill} className="pill pill-brand">
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="pill pill-warning">
                        No required skills extracted
                      </span>
                    )}
                  </div>
                </div>

                {ranking.ranked_candidates.length > 0 ? (
                  <div
                    style={{
                      borderTop: "1px solid var(--border-color)",
                      paddingTop: 14,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: "0.84rem",
                        fontWeight: 600,
                        marginBottom: 10,
                      }}
                    >
                      <TrendingUp size={15} color="#4f46e5" />
                      Match Score Comparison
                    </div>
                    <div style={{ display: "grid", gap: 8 }}>
                      {ranking.ranked_candidates.slice(0, 8).map((cand) => (
                        <div
                          key={cand.candidate_id}
                          style={{
                            display: "grid",
                            gridTemplateColumns: "180px 1fr 56px",
                            alignItems: "center",
                            gap: 12,
                            fontSize: "0.84rem",
                          }}
                        >
                          <span
                            style={{
                              fontWeight: 600,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            #{cand.rank} {cand.full_name}
                          </span>
                          <div className="progress-track">
                            <div
                              className="progress-fill"
                              style={{
                                width: `${cand.match_score}%`,
                                backgroundColor: getScoreColor(cand.match_score),
                              }}
                            />
                          </div>
                          <span
                            style={{
                              textAlign: "right",
                              fontWeight: 700,
                              color: getScoreColor(cand.match_score),
                            }}
                          >
                            {cand.match_score.toFixed(1)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>

              {ranking.ranked_candidates.length === 0 ? (
                <div className="card empty-state">
                  <h3>No candidates meet the current filter</h3>
                  <p>Lower the minimum match score filter or add candidates to evaluate.</p>
                </div>
              ) : (
                <section style={{ display: "grid", gap: 16 }}>
                  {ranking.ranked_candidates.map((result) => (
                    <MatchCard
                      key={result.candidate_id}
                      result={result}
                      titleMode="candidate"
                      onInspectCandidate={onInspectCandidate}
                    />
                  ))}
                </section>
              )}
            </>
          ) : null}
        </div>
      )}
    </div>
  );
};
