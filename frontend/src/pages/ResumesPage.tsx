import React, { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  GraduationCap,
  UploadCloud,
} from "lucide-react";
import { apiClient, ApiError } from "../api/client";
import type {
  Candidate,
  ResumeRecord,
  ResumeUploadResponse,
} from "../types/api";

interface ResumesPageProps {
  candidates: Candidate[];
  resumes: ResumeRecord[];
  initialCandidateId: string | null;
  onResumeUploaded: () => Promise<void>;
}

const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export const ResumesPage: React.FC<ResumesPageProps> = ({
  candidates,
  resumes,
  initialCandidateId,
  onResumeUploaded,
}) => {
  const [candidateId, setCandidateId] = useState<string>(
    initialCandidateId || candidates[0]?.id || ""
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<ResumeUploadResponse | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveCandidateId =
    candidateId && candidates.some((c) => c.id === candidateId)
      ? candidateId
      : candidates[0]?.id || "";

  const validateAndSelectFile = (file: File | undefined) => {
    setError(null);
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith(".pdf") && !lowerName.endsWith(".docx")) {
      setError("Only .pdf and .docx resume files are allowed.");
      return;
    }
    if (file.size === 0) {
      setError("Uploaded file is empty.");
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError("File size must not exceed 5 MB.");
      return;
    }
    setSelectedFile(file);
  };

  const handleUpload = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!effectiveCandidateId) {
      setError("Create or select a candidate before uploading a resume.");
      return;
    }
    if (!selectedFile) {
      setError("Please select a PDF or DOCX resume file.");
      return;
    }

    setUploading(true);
    try {
      const result = await apiClient.uploadResume(
        effectiveCandidateId,
        selectedFile
      );
      setUploadResult(result);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      await onResumeUploaded();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to upload resume."
      );
    } finally {
      setUploading(false);
    }
  };

  const candidateLookup = new Map(candidates.map((c) => [c.id, c]));

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Resume Upload & Extraction</h1>
          <p className="page-subtitle">
            Upload PDF or DOCX resumes to automatically extract technical skills, education, and employment history.
          </p>
        </div>
      </header>

      <div className="split-grid">
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Upload Resume</h2>
          </div>

          {error ? (
            <div className="alert alert-error" style={{ marginBottom: 14 }}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          ) : null}

          <form className="form-stack" onSubmit={handleUpload}>
            <div className="field">
              <label htmlFor="resume-candidate">Candidate</label>
              <select
                id="resume-candidate"
                className="select"
                value={effectiveCandidateId}
                onChange={(e) => setCandidateId(e.target.value)}
                disabled={candidates.length === 0}
              >
                {candidates.length === 0 ? (
                  <option value="">No candidates available</option>
                ) : (
                  candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name} ({c.email})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="field">
              <label>Resume File (.pdf or .docx, max 5 MB)</label>
              <div
                className={`dropzone ${dragging ? "dragging" : ""}`}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  validateAndSelectFile(e.dataTransfer.files[0]);
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx"
                  style={{ display: "none" }}
                  onChange={(e) => validateAndSelectFile(e.target.files?.[0])}
                />
                <UploadCloud
                  size={28}
                  color="#4f46e5"
                  style={{ marginBottom: 8 }}
                />
                <div style={{ fontWeight: 600, fontSize: "0.92rem" }}>
                  {selectedFile
                    ? selectedFile.name
                    : "Click to choose or drag and drop"}
                </div>
                <div className="hint" style={{ marginTop: 4 }}>
                  {selectedFile
                    ? `${(selectedFile.size / 1024).toFixed(1)} KB ready for upload`
                    : "Supports selectable PDFs, scanned PDFs (OCR), and DOCX"}
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={uploading || !selectedFile || !effectiveCandidateId}
            >
              <UploadCloud size={16} />
              {uploading ? "Extracting & Saving..." : "Upload & Analyze Resume"}
            </button>
          </form>
        </section>

        <div style={{ display: "grid", gap: 20 }}>
          {uploadResult ? (
            <section className="card">
              <div className="card-header">
                <h2 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <CheckCircle2 size={18} color="#059669" />
                  Latest Extraction: {uploadResult.original_filename}
                </h2>
              </div>

              <div className="two-col-grid" style={{ marginBottom: 16 }}>
                <div
                  style={{
                    padding: 14,
                    background: "var(--bg-subtle)",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border-color)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      fontWeight: 600,
                      fontSize: "0.86rem",
                      marginBottom: 8,
                    }}
                  >
                    <GraduationCap size={16} color="#4f46e5" />
                    Education Details
                  </div>
                  <div className="hint">
                    Degree: <strong>{uploadResult.education?.degree || "—"}</strong>
                  </div>
                  <div className="hint">
                    Institution: <strong>{uploadResult.education?.college || "—"}</strong>
                  </div>
                  <div className="hint">
                    Graduation Year:{" "}
                    <strong>{uploadResult.education?.graduation_year ?? "—"}</strong>
                  </div>
                  <div className="hint">
                    CGPA / GPA: <strong>{uploadResult.education?.cgpa ?? "—"}</strong>
                  </div>
                </div>

                <div
                  style={{
                    padding: 14,
                    background: "var(--bg-subtle)",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border-color)",
                  }}
                >
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: "0.86rem",
                      marginBottom: 8,
                    }}
                  >
                    Experience Extracted
                  </div>
                  <div style={{ fontSize: "1.4rem", fontWeight: 700, marginBottom: 4 }}>
                    {uploadResult.experience?.experience_years ?? 0} yrs
                  </div>
                  <div className="hint">
                    {uploadResult.experience?.employment_dates?.length
                      ? uploadResult.experience.employment_dates.join(" • ")
                      : "No Month-Year date ranges found"}
                  </div>
                </div>
              </div>

              <div style={{ marginBottom: 14 }}>
                <div style={{ fontWeight: 600, fontSize: "0.85rem", marginBottom: 8 }}>
                  Extracted Skills Merged to Candidate ({uploadResult.extracted_skills.length})
                </div>
                {uploadResult.extracted_skills.length > 0 ? (
                  <div className="pill-row">
                    {uploadResult.extracted_skills.map((skill) => (
                      <span key={skill} className="pill pill-matched">
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="hint">No canonical skills matched in resume text.</span>
                )}
              </div>

              {uploadResult.extracted_text ? (
                <details>
                  <summary style={{ cursor: "pointer", fontSize: "0.85rem", fontWeight: 600 }}>
                    Preview Extracted Raw Text
                  </summary>
                  <pre
                    style={{
                      marginTop: 8,
                      padding: 12,
                      background: "#0f172a",
                      color: "#e2e8f0",
                      borderRadius: "var(--radius-sm)",
                      fontSize: "0.78rem",
                      maxHeight: 220,
                      overflow: "auto",
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {uploadResult.extracted_text}
                  </pre>
                </details>
              ) : null}
            </section>
          ) : null}

          <section className="card">
            <div className="card-header">
              <h2 className="card-title">
                Uploaded Resumes ({resumes.length})
              </h2>
            </div>

            {resumes.length === 0 ? (
              <div className="empty-state">
                <FileText size={28} />
                <h3>No resumes uploaded yet</h3>
                <p>Select a candidate on the left and upload a PDF or DOCX resume.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>File</th>
                      <th>Candidate</th>
                      <th>Education</th>
                      <th>Experience</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumes.map((res) => {
                      const cand = candidateLookup.get(res.candidate_id);
                      return (
                        <tr key={res.id}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{res.original_filename}</div>
                            <div className="hint">{res.saved_filename}</div>
                          </td>
                          <td>{cand ? cand.full_name : res.candidate_id}</td>
                          <td>
                            {res.education?.degree ? (
                              <>
                                <div>{res.education.degree}</div>
                                <div className="hint">
                                  {res.education.college || ""}
                                  {res.education.cgpa
                                    ? ` • CGPA ${res.education.cgpa}`
                                    : ""}
                                </div>
                              </>
                            ) : (
                              <span className="hint">Not detected</span>
                            )}
                          </td>
                          <td>
                            <span className="pill pill-neutral">
                              {res.experience?.experience_years ?? 0} yrs
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
