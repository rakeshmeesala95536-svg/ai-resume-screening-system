import React, { useCallback, useEffect, useState } from "react";
import { apiClient, getStoredToken, setStoredToken } from "./api/client";
import { Layout, type AppRoute } from "./components/Layout";
import { AuthPage } from "./pages/AuthPage";
import { CandidatesPage } from "./pages/CandidatesPage";
import { DashboardPage } from "./pages/DashboardPage";
import { JobsPage } from "./pages/JobsPage";
import { ResumesPage } from "./pages/ResumesPage";
import { ScreeningPage } from "./pages/ScreeningPage";
import type {
  Candidate,
  JobDescription,
  ResumeRecord,
  User,
} from "./types/api";

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [route, setRoute] = useState<AppRoute>("dashboard");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [jobs, setJobs] = useState<JobDescription[]>([]);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(
    null
  );
  const [uploadCandidateId, setUploadCandidateId] = useState<string | null>(
    null
  );

  const refreshData = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [candList, jobList, resumeList] = await Promise.all([
        apiClient.listCandidates(),
        apiClient.listJobs(),
        apiClient.listResumes(),
      ]);
      setCandidates(candList);
      setJobs(jobList);
      setResumes(resumeList);
    } catch (err) {
      setDataError(
        err instanceof Error
          ? err.message
          : "Failed to load application data from FastAPI."
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }

    apiClient
      .getCurrentUser()
      .then((currentUser) => {
        setUser(currentUser);
      })
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => {
        setAuthChecking(false);
      });
  }, []);

  useEffect(() => {
    if (user) {
      void refreshData();
    }
  }, [user, refreshData]);

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setCandidates([]);
    setJobs([]);
    setResumes([]);
    setRoute("dashboard");
  };

  if (authChecking) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          color: "var(--text-secondary)",
        }}
      >
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <AuthPage onAuthenticated={(authedUser) => setUser(authedUser)} />;
  }

  return (
    <Layout
      user={user}
      activeRoute={route}
      onNavigate={setRoute}
      onLogout={handleLogout}
    >
      {dataError ? (
        <div className="alert alert-error" style={{ marginBottom: 18 }}>
          <span>{dataError}</span>
        </div>
      ) : null}

      {route === "dashboard" ? (
        <DashboardPage
          candidates={candidates}
          jobs={jobs}
          resumes={resumes}
          loading={loadingData}
          onNavigate={setRoute}
          onScreenJob={(jobId) => {
            setSelectedJobId(jobId);
            setRoute("screening");
          }}
        />
      ) : null}

      {route === "screening" ? (
        <ScreeningPage
          jobs={jobs}
          selectedJobId={selectedJobId}
          onSelectJob={setSelectedJobId}
          onInspectCandidate={(candId) => {
            setSelectedCandidateId(candId);
            setRoute("candidates");
          }}
        />
      ) : null}

      {route === "candidates" ? (
        <CandidatesPage
          candidates={candidates}
          resumes={resumes}
          selectedCandidateId={selectedCandidateId}
          onSelectCandidate={setSelectedCandidateId}
          onCandidateCreated={refreshData}
          onGoToUpload={(candId) => {
            setUploadCandidateId(candId);
            setRoute("resumes");
          }}
        />
      ) : null}

      {route === "resumes" ? (
        <ResumesPage
          candidates={candidates}
          resumes={resumes}
          initialCandidateId={uploadCandidateId}
          onResumeUploaded={refreshData}
        />
      ) : null}

      {route === "jobs" ? (
        <JobsPage
          jobs={jobs}
          onJobCreated={refreshData}
          onScreenJob={(jobId) => {
            setSelectedJobId(jobId);
            setRoute("screening");
          }}
        />
      ) : null}
    </Layout>
  );
};
