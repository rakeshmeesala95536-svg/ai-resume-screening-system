import React, { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Plus,
} from "lucide-react";
import { apiClient, ApiError } from "../api/client";
import type { JobDescription } from "../types/api";

interface JobsPageProps {
  jobs: JobDescription[];
  onJobCreated: () => Promise<void>;
  onScreenJob: (jobId: string) => void;
}

export const JobsPage: React.FC<JobsPageProps> = ({
  jobs,
  onJobCreated,
  onScreenJob,
}) => {
  const [jobTitle, setJobTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [minExperienceYears, setMinExperienceYears] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdJob, setCreatedJob] = useState<JobDescription | null>(null);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setCreatedJob(null);

    if (description.trim().length < 20) {
      setError("Job description must be at least 20 characters.");
      return;
    }

    const parsedExp =
      minExperienceYears.trim() === ""
        ? null
        : Number.parseFloat(minExperienceYears);
    if (parsedExp !== null && (Number.isNaN(parsedExp) || parsedExp < 0)) {
      setError("Minimum experience must be 0 or greater.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiClient.createJob({
        job_title: jobTitle.trim(),
        company_name: companyName.trim() || null,
        description: description.trim(),
        min_experience_years: parsedExp,
      });
      setCreatedJob(created);
      setJobTitle("");
      setCompanyName("");
      setMinExperienceYears("");
      setDescription("");
      await onJobCreated();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to create job description."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Job Descriptions</h1>
          <p className="page-subtitle">
            Publish role descriptions to automatically extract required technical skills and launch candidate screening.
          </p>
        </div>
      </header>

      <div className="split-grid">
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Create Job Description</h2>
          </div>

          {error ? (
            <div className="alert alert-error" style={{ marginBottom: 14 }}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          ) : null}

          {createdJob ? (
            <div className="alert alert-success" style={{ marginBottom: 14 }}>
              <CheckCircle2 size={16} />
              <span>
                Created "{createdJob.job_title}" and extracted{" "}
                {createdJob.required_skills.length} skill(s).
              </span>
            </div>
          ) : null}

          <form className="form-stack" onSubmit={handleCreate}>
            <div className="field">
              <label htmlFor="job-title">Job Title</label>
              <input
                id="job-title"
                className="input"
                type="text"
                required
                minLength={2}
                maxLength={150}
                placeholder="e.g. Python Backend Engineer"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="job-company">Company Name (optional)</label>
              <input
                id="job-company"
                className="input"
                type="text"
                maxLength={150}
                placeholder="e.g. Tech Solutions"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="job-exp">Minimum Experience Years (optional)</label>
              <input
                id="job-exp"
                className="input"
                type="number"
                min={0}
                step={0.5}
                placeholder="Leave blank if flexible"
                value={minExperienceYears}
                onChange={(e) => setMinExperienceYears(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="job-desc">Job Description</label>
              <textarea
                id="job-desc"
                className="textarea"
                required
                minLength={20}
                placeholder="Describe responsibilities and technical stack (e.g., Python, FastAPI, PostgreSQL, Docker, REST APIs, Git)..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <span className="hint">
                Required skills are automatically extracted from this description.
              </span>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              <Plus size={16} />
              {submitting ? "Saving & Extracting..." : "Create Job Description"}
            </button>
          </form>
        </section>

        <section style={{ display: "grid", gap: 16 }}>
          {jobs.length === 0 ? (
            <div className="card empty-state">
              <Briefcase size={28} />
              <h3>No job descriptions yet</h3>
              <p>Create your first job description on the left to extract requirements.</p>
            </div>
          ) : (
            jobs.map((job) => (
              <article key={job.id} className="card">
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 12,
                    marginBottom: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <h3 style={{ margin: "0 0 3px", fontSize: "1.1rem" }}>
                      {job.job_title}
                    </h3>
                    <div className="hint">
                      {job.company_name || "Company not specified"} •{" "}
                      {job.min_experience_years !== null
                        ? `${job.min_experience_years} yrs min experience`
                        : "Experience not required"}{" "}
                      • Posted {new Date(job.created_at).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onScreenJob(job.id)}
                  >
                    Screen Candidates
                    <ArrowRight size={14} />
                  </button>
                </div>

                <p
                  style={{
                    margin: "0 0 12px",
                    fontSize: "0.9rem",
                    color: "var(--text-secondary)",
                    whiteSpace: "pre-line",
                  }}
                >
                  {job.description}
                </p>

                <div>
                  <div
                    style={{
                      fontSize: "0.8rem",
                      fontWeight: 600,
                      color: "var(--text-primary)",
                      marginBottom: 6,
                    }}
                  >
                    Extracted Required Skills ({job.required_skills.length})
                  </div>
                  {job.required_skills.length > 0 ? (
                    <div className="pill-row">
                      {job.required_skills.map((skill) => (
                        <span key={skill} className="pill pill-brand">
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="hint">
                      No canonical skills extracted from this description.
                    </span>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      </div>
    </div>
  );
};
