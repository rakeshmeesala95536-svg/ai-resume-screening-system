import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Lock, Mail, Sparkles, User as UserIcon } from "lucide-react";
import { apiClient, ApiError, setStoredToken } from "../api/client";
import type { User } from "../types/api";

interface AuthPageProps {
  onAuthenticated: (user: User) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      if (mode === "register") {
        await apiClient.register({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
        });
        setNotice("Account created! Signing you in...");
      }

      const tokenResp = await apiClient.login({
        email: email.trim(),
        password,
      });
      setStoredToken(tokenResp.access_token);
      const currentUser = await apiClient.getCurrentUser();
      onAuthenticated(currentUser);
    } catch (err) {
      setStoredToken(null);
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Unable to reach the backend server. Ensure FastAPI is running.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <section className="auth-hero">
        <div className="auth-brand">
          <div className="auth-brand-icon">
            <Sparkles size={20} />
          </div>
          <span>TalentMatch AI</span>
        </div>

        <div className="auth-hero-body">
          <h1>Explainable Resume Screening & Candidate Ranking</h1>
          <p>
            Parse PDF and DOCX resumes, extract verified technical skills and
            experience timelines, and rank applicants against job requirements
            with transparent scoring.
          </p>

          <div className="auth-feature-list">
            <div className="auth-feature-item">
              <CheckCircle2 size={18} color="#34d399" style={{ marginTop: 2, flexShrink: 0 }} />
              <div>
                <strong>Automated PDF & DOCX Parsing</strong>
                <span>Extracts text, canonical skill aliases, education, and non-overlapping tenure.</span>
              </div>
            </div>
            <div className="auth-feature-item">
              <CheckCircle2 size={18} color="#34d399" style={{ marginTop: 2, flexShrink: 0 }} />
              <div>
                <strong>Transparent 70/30 Match Scoring</strong>
                <span>Clear skill coverage and experience gap breakdowns with zero black-box guesses.</span>
              </div>
            </div>
            <div className="auth-feature-item">
              <CheckCircle2 size={18} color="#34d399" style={{ marginTop: 2, flexShrink: 0 }} />
              <div>
                <strong>Instant Candidate Ranking</strong>
                <span>Compare every candidate per role and inspect matched vs. missing skills.</span>
              </div>
            </div>
          </div>
        </div>

        <div style={{ fontSize: "0.82rem", color: "#94a3b8" }}>
          FastAPI + PostgreSQL + SQLAlchemy + React
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div style={{ marginBottom: 20 }}>
            <h2 style={{ margin: "0 0 6px", fontSize: "1.4rem" }}>
              {mode === "login" ? "Sign in to your account" : "Create recruiter account"}
            </h2>
            <p className="page-subtitle" style={{ fontSize: "0.88rem" }}>
              {mode === "login"
                ? "Enter your credentials to access the screening dashboard."
                : "Register a new account with Argon2-secured authentication."}
            </p>
          </div>

          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab ${mode === "login" ? "active" : ""}`}
              onClick={() => {
                setMode("login");
                setError(null);
                setNotice(null);
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`auth-tab ${mode === "register" ? "active" : ""}`}
              onClick={() => {
                setMode("register");
                setError(null);
                setNotice(null);
              }}
            >
              Register
            </button>
          </div>

          {error ? (
            <div className="alert alert-error" style={{ marginBottom: 16 }}>
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          ) : null}

          {notice ? (
            <div className="alert alert-success" style={{ marginBottom: 16 }}>
              <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
              <span>{notice}</span>
            </div>
          ) : null}

          <form className="form-stack" onSubmit={handleSubmit}>
            {mode === "register" ? (
              <div className="field">
                <label htmlFor="auth-fullname">Full Name</label>
                <div style={{ position: "relative" }}>
                  <input
                    id="auth-fullname"
                    className="input"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    placeholder="e.g. Rakesh Meesala"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    style={{ paddingLeft: 36 }}
                  />
                  <UserIcon
                    size={16}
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
            ) : null}

            <div className="field">
              <label htmlFor="auth-email">Email Address</label>
              <div style={{ position: "relative" }}>
                <input
                  id="auth-email"
                  className="input"
                  type="email"
                  required
                  placeholder="recruiter@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{ paddingLeft: 36 }}
                />
                <Mail
                  size={16}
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

            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <div style={{ position: "relative" }}>
                <input
                  id="auth-password"
                  className="input"
                  type="password"
                  required
                  minLength={mode === "register" ? 8 : 1}
                  maxLength={128}
                  placeholder={mode === "register" ? "At least 8 characters" : "Enter password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ paddingLeft: 36 }}
                />
                <Lock
                  size={16}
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

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{ marginTop: 6, width: "100%", padding: "11px 16px" }}
            >
              {loading
                ? mode === "login"
                  ? "Signing in..."
                  : "Creating account..."
                : mode === "login"
                  ? "Sign In"
                  : "Create Account"}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};
