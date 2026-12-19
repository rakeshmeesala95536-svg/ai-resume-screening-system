import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Plus,
  Search,
  Upload,
  UserPlus,
} from "lucide-react";
import { apiClient, ApiError } from "../api/client";
import type {
  Candidate,
  CandidateMatchesResponse,
  ResumeRecord,
} from "../types/api";
import { MatchCard } from "../components/MatchCard";

interface CandidatesPageProps {
  candidates: Candidate[];
  resumes: ResumeRecord[];
  selectedCandidateId: string | null;
  onSelectCandidate: (candidateId: string | null) => void;
  onCandidateCreated: () => Promise<void>;
  onGoToUpload: (candidateId: string) => void;
}

export const CandidatesPage: React.FC<CandidatesPageProps> = ({
  candidates,
  resumes,
  selectedCandidateId,
  onSelectCandidate,
  onCandidateCreated,
  onGoToUpload,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [skillsInput, setSkillsInput] = useState("");
  const [experienceYears, setExperienceYears] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [candidateMatches, setCandidateMatches] =
    useState<CandidateMatchesResponse | null>(null);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedCandidateId) {
      setCandidateMatches(null);
      return;
    }

    let cancelled = false;
    setLoadingMatches(true);
    setMatchError(null);

    apiClient
      .getCandidateMatches(selectedCandidateId)
      .then((data) => {
        if (!cancelled) {
          setCandidateMatches(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setMatchError(
            err instanceof ApiError
              ? err.message
              : "Failed to load candidate match results."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingMatches(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCandidateId]);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const parsedSkills = skillsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (parsedSkills.length === 0) {
      setError("Please enter at least one skill (comma-separated).");
      return;
    }

    const expNumber = Number.parseInt(experienceYears, 10);
    if (Number.isNaN(expNumber) || expNumber < 0) {
      setError("Experience years must be 0 or greater.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiClient.createCandidate({
        full_name: fullName.trim(),
        email: email.trim(),
        skills: parsedSkills,
        experience_years: expNumber,
      });
      setFullName("");
      setEmail("");
      setSkillsInput("");
      setExperienceYears("1");
      setSuccess(`Candidate "${created.full_name}" added successfully.`);
      await onCandidateCreated();
      onSelectCandidate(created.id);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to create candidate."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCandidates = candidates.filter((c) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      c.full_name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.skills.some((s) => s.toLowerCase().includes(q))
    );
  });

  const selectedCandidate = candidates.find((c) => c.id === selectedCandidateId) ?? null;
  const selectedResumes = resumes.filter(
    (r) => r.candidate_id === selectedCandidateId
  );

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Candidate Management</h1>
          <p className="page-subtitle">
            Create candidate profiles, inspect parsed resume history, and view per-candidate job matching scores.
          </p>
        </div>
      </header>

      <div className="split-grid">
        <section className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <UserPlus size={18} />
              Add Candidate
            </h2>
          </div>

          {error ? (
            <div className="alert alert-error" style={{ marginBottom: 14 }}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          ) : null}

          {success ? (
            <div className="alert alert-success" style={{ marginBottom: 14 }}>
              <CheckCircle2 size={16} />
              <span>{success}</span>
            </div>
          ) : null}

          <form className="form-stack" onSubmit={handleCreate}>
            <div className="field">
              <label htmlFor="cand-name">Full Name</label>
              <input
                id="cand-name"
                className="input"
                type="text"
                required
                minLength={2}
                maxLength={100}
                placeholder="e.g. Priya Sharma"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="cand-email">Email</label>
              <input
                id="cand-email"
                className="input"
                type="email"
                required
                placeholder="priya@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="cand-skills">Initial Skills (comma-separated)</label>
              <input
                id="cand-skills"
                className="input"
                type="text"
                required
                placeholder="Python, FastAPI, SQL, Docker"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
              />
              <span className="hint">
                Additional skills will automatically merge when a resume is uploaded.
              </span>
            </div>

            <div className="field">
              <label htmlFor="cand-exp">Experience (Years)</label>
              <input
                id="cand-exp"
                className="input"
                type="number"
                min={0}
                step={1}
                required
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              <Plus size={16} />
              {submitting ? "Saving..." : "Create Candidate"}
            </button>
          </form>
        </section>

        <div style={{ display: "grid", gap: 20 }}>
          <section className="card">
            <div className="card-header" style={{ flexWrap: "wrap" }}>
              <h2 className="card-title">
                Candidate Directory ({filteredCandidates.length})
              </h2>
              <div style={{ position: "relative", minWidth: 240 }}>
                <input
                  type="search"
                  className="input"
                  placeholder="Search name, email, or skill..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{ paddingLeft: 34 }}
                />
                <Search
                  size={15}
                  style={{
                    position: "absolute",
                    left: 11,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "#64748b",
                  }}
                />
              </div>
            </div>

            {filteredCandidates.length === 0 ? (
              <div className="empty-state">
                <p>No matching candidates found.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Candidate</th>
                      <th>Skills</th>
                      <th>Experience</th>
                      <th>Resumes</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCandidates.map((cand) => {
                      const count = resumes.filter(
                        (r) => r.candidate_id === cand.id
                      ).length;
                      const isSelected = cand.id === selectedCandidateId;
                      return (
                        <tr
                          key={cand.id}
                          style={{
                            backgroundColor: isSelected
                              ? "var(--brand-soft)"
                              : undefined,
                          }}
                        >
                          <td>
                            <div style={{ fontWeight: 600 }}>{cand.full_name}</div>
                            <div className="hint">{cand.email}</div>
                          </td>
                          <td>
                            <div className="pill-row">
                              {cand.skills.slice(0, 4).map((skill) => (
                                <span key={skill} className="pill pill-brand">
                                  {skill}
                                </span>
                              ))}
                              {cand.skills.length > 4 ? (
                                <span className="pill pill-neutral">
                                  +{cand.skills.length - 4}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td>{cand.experience_years} yrs</td>
                          <td>
                            <span className="pill pill-neutral">
                              <FileText size={12} />
                              {count}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: 6 }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => onSelectCandidate(cand.id)}
                              >
                                Match Profile
                              </button>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => onGoToUpload(cand.id)}
                              >
                                <Upload size={13} />
                                Upload
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {selectedCandidate ? (
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">
                    {selectedCandidate.full_name} — Individual Screening Results
                  </h2>
                  <div className="hint">
                    {selectedCandidate.email} • {selectedResumes.length} uploaded
                    resume(s)
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onSelectCandidate(null)}
                >
                  Close
                </button>
              </div>

              {selectedResumes.length > 0 ? (
                <div style={{ marginBottom: 18 }}>
                  <div style={{ fontSize: "0.86rem", fontWeight: 600, marginBottom: 8 }}>
                    Parsed Resume Details
                  </div>
                  <div style={{ display: "grid", gap: 8 }}>
                    {selectedResumes.map((res) => (
                      <div
                        key={res.id}
                        style={{
                          padding: 12,
                          borderRadius: "var(--radius-sm)",
                          background: "var(--bg-subtle)",
                          border: "1px solid var(--border-color)",
                          fontSize: "0.85rem",
                        }}
                      >
                        <div style={{ fontWeight: 600 }}>{res.original_filename}</div>
                        <div className="hint" style={{ marginTop: 4 }}>
                          Education:{" "}
                          {res.education?.degree || "Not extracted"}
                          {res.education?.college ? ` • ${res.education.college}` : ""}
                          {res.education?.cgpa ? ` • CGPA ${res.education.cgpa}` : ""}
                        </div>
                        <div className="hint">
                          Extracted Experience:{" "}
                          {res.experience?.experience_years ?? 0} yrs
                          {res.experience?.employment_dates?.length
                            ? ` (${res.experience.employment_dates.join(", ")})`
                            : ""}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {loadingMatches ? (
                <div className="hint">Evaluating job matches...</div>
              ) : matchError ? (
                <div className="alert alert-error">{matchError}</div>
              ) : candidateMatches && candidateMatches.matches.length > 0 ? (
                <div style={{ display: "grid", gap: 14 }}>
                  {candidateMatches.matches.map((match) => (
                    <MatchCard
                      key={match.job_id}
                      result={match}
                      titleMode="job"
                    />
                  ))}
                </div>
              ) : (
                <div className="hint">
                  No job descriptions available to evaluate yet.
                </div>
              )}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
};
