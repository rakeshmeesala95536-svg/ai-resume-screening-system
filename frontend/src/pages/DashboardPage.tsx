import React from "react";
import {
  ArrowRight,
  Award,
  Briefcase,
  FileText,
  Target,
  Upload,
  Users,
} from "lucide-react";
import type { Candidate, JobDescription, ResumeRecord } from "../types/api";
import type { AppRoute } from "../components/Layout";

interface DashboardPageProps {
  candidates: Candidate[];
  jobs: JobDescription[];
  resumes: ResumeRecord[];
  loading: boolean;
  onNavigate: (route: AppRoute) => void;
  onScreenJob: (jobId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  candidates,
  jobs,
  resumes,
  loading,
  onNavigate,
  onScreenJob,
}) => {
  const uniqueSkills = new Set(
    candidates.flatMap((c) => c.skills.map((s) => s.trim()).filter(Boolean))
  );

  const avgExperience =
    candidates.length > 0
      ? (
          candidates.reduce((sum, c) => sum + (c.experience_years || 0), 0) /
          candidates.length
        ).toFixed(1)
      : "0.0";

  // Count most frequently required skills across job descriptions
  const jobSkillCounts = new Map<string, number>();
  for (const job of jobs) {
    for (const skill of job.required_skills) {
      jobSkillCounts.set(skill, (jobSkillCounts.get(skill) ?? 0) + 1);
    }
  }
  const topJobSkills = Array.from(jobSkillCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Recruiting Overview</h1>
          <p className="page-subtitle">
            Monitor candidate pipelines, parsed resumes, active job requisitions, and match readiness.
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate("resumes")}
          >
            <Upload size={16} />
            Upload Resume
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate("screening")}
          >
            <Target size={16} />
            Screen Candidates
          </button>
        </div>
      </header>

      <section className="stats-grid">
        <div className="stat-card">
          <div>
            <div className="stat-label">Total Candidates</div>
            <div className="stat-value">{loading ? "—" : candidates.length}</div>
            <div className="hint" style={{ marginTop: 4 }}>
              Avg {avgExperience} yrs profile exp
            </div>
          </div>
          <div className="stat-icon">
            <Users size={20} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-label">Job Descriptions</div>
            <div className="stat-value">{loading ? "—" : jobs.length}</div>
            <div className="hint" style={{ marginTop: 4 }}>
              {topJobSkills.length} top required skills
            </div>
          </div>
          <div className="stat-icon">
            <Briefcase size={20} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-label">Parsed Resumes</div>
            <div className="stat-value">{loading ? "—" : resumes.length}</div>
            <div className="hint" style={{ marginTop: 4 }}>
              PDF & DOCX extracted
            </div>
          </div>
          <div className="stat-icon">
            <FileText size={20} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-label">Unique Candidate Skills</div>
            <div className="stat-value">{loading ? "—" : uniqueSkills.size}</div>
            <div className="hint" style={{ marginTop: 4 }}>
              Across active talent pool
            </div>
          </div>
          <div className="stat-icon">
            <Award size={20} />
          </div>
        </div>
      </section>

      <div className="two-col-grid">
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Active Job Descriptions</h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate("jobs")}
            >
              Manage Jobs
            </button>
          </div>

          {jobs.length === 0 ? (
            <div className="empty-state" style={{ padding: "24px 12px" }}>
              <p>No job descriptions yet. Create one to start ranking candidates.</p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onNavigate("jobs")}
              >
                Create Job Description
              </button>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {jobs.slice(0, 5).map((job) => (
                <div
                  key={job.id}
                  style={{
                    border: "1px solid var(--border-color)",
                    borderRadius: "var(--radius-sm)",
                    padding: 14,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{job.job_title}</div>
                    <div className="hint" style={{ marginBottom: 6 }}>
                      {job.company_name || "No company"} •{" "}
                      {job.min_experience_years !== null
                        ? `${job.min_experience_years} yrs min exp`
                        : "Experience flexible"}{" "}
                      • {job.required_skills.length} skills
                    </div>
                    <div className="pill-row">
                      {job.required_skills.slice(0, 5).map((skill) => (
                        <span key={skill} className="pill pill-brand">
                          {skill}
                        </span>
                      ))}
                      {job.required_skills.length > 5 ? (
                        <span className="pill pill-neutral">
                          +{job.required_skills.length - 5} more
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onScreenJob(job.id)}
                    style={{ flexShrink: 0 }}
                  >
                    Screen
                    <ArrowRight size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Candidates & Skill Demand</h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate("candidates")}
            >
              All Candidates
            </button>
          </div>

          {candidates.length === 0 ? (
            <div className="empty-state" style={{ padding: "24px 12px" }}>
              <p>No candidates registered yet.</p>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 10, marginBottom: 20 }}>
              {candidates.slice(0, 4).map((cand) => (
                <div
                  key={cand.id}
                  style={{
                    border: "1px solid var(--border-color)",
                    borderRadius: "var(--radius-sm)",
                    padding: "10px 14px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{cand.full_name}</div>
                    <div className="hint">{cand.email}</div>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <span className="pill pill-neutral">
                      {cand.experience_years} yrs • {cand.skills.length} skills
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {topJobSkills.length > 0 ? (
            <div style={{ borderTop: "1px solid var(--border-color)", paddingTop: 14 }}>
              <div style={{ fontSize: "0.86rem", fontWeight: 600, marginBottom: 10 }}>
                Most Requested Skills Across Jobs
              </div>
              <div className="pill-row">
                {topJobSkills.map(([skill, count]) => (
                  <span key={skill} className="pill pill-brand">
                    {skill} ({count})
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
};
