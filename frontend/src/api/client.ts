import type {
  Candidate,
  CandidateCreatePayload,
  CandidateMatchesResponse,
  JobDescription,
  JobDescriptionCreatePayload,
  JobRankingResponse,
  ResumeRecord,
  ResumeUploadResponse,
  TokenResponse,
  User,
} from "../types/api";

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

const TOKEN_STORAGE_KEY = "ai_resume_screening_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === "string") {
      return data.detail;
    }
    if (Array.isArray(data?.detail)) {
      return data.detail
        .map((item: { msg?: string; loc?: unknown[] }) => {
          const field = Array.isArray(item.loc)
            ? item.loc[item.loc.length - 1]
            : "";
          return field ? `${String(field)}: ${item.msg}` : item.msg || "Invalid input";
        })
        .join("; ");
    }
    return `Request failed with status ${response.status}`;
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const message = await parseErrorMessage(response);
    throw new ApiError(message, response.status);
  }

  return response.json() as Promise<T>;
}

export const apiClient = {
  // Authentication
  register(payload: {
    full_name: string;
    email: string;
    password: string;
  }): Promise<User> {
    return request<User>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<TokenResponse> {
    return request<TokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getCurrentUser(): Promise<User> {
    return request<User>("/auth/me");
  },

  // Candidates
  listCandidates(): Promise<Candidate[]> {
    return request<Candidate[]>("/candidates");
  },

  createCandidate(payload: CandidateCreatePayload): Promise<Candidate> {
    return request<Candidate>("/candidates", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  // Resumes
  listResumes(): Promise<ResumeRecord[]> {
    return request<ResumeRecord[]>("/resumes/");
  },

  uploadResume(
    candidateId: string,
    file: File
  ): Promise<ResumeUploadResponse> {
    const formData = new FormData();
    formData.append("file", file);
    return request<ResumeUploadResponse>(
      `/resumes/upload?candidate_id=${encodeURIComponent(candidateId)}`,
      {
        method: "POST",
        body: formData,
      }
    );
  },

  // Job Descriptions
  listJobs(): Promise<JobDescription[]> {
    return request<JobDescription[]>("/job-descriptions/");
  },

  createJob(payload: JobDescriptionCreatePayload): Promise<JobDescription> {
    return request<JobDescription>("/job-descriptions/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  // Matching & Ranking
  matchJobCandidates(
    jobId: string,
    options?: {
      candidate_ids?: string[];
      skill_weight?: number;
      experience_weight?: number;
      min_score?: number;
    }
  ): Promise<JobRankingResponse> {
    return request<JobRankingResponse>(`/matching/jobs/${jobId}`, {
      method: "POST",
      body: JSON.stringify(options ?? {}),
    });
  },

  getRankedCandidates(
    jobId: string,
    params?: {
      skill_weight?: number;
      experience_weight?: number;
      min_score?: number;
    }
  ): Promise<JobRankingResponse> {
    const search = new URLSearchParams();
    if (params?.skill_weight !== undefined) {
      search.set("skill_weight", String(params.skill_weight));
    }
    if (params?.experience_weight !== undefined) {
      search.set("experience_weight", String(params.experience_weight));
    }
    if (params?.min_score !== undefined) {
      search.set("min_score", String(params.min_score));
    }
    const qs = search.toString();
    return request<JobRankingResponse>(
      `/matching/jobs/${jobId}/ranked${qs ? `?${qs}` : ""}`
    );
  },

  getCandidateMatches(
    candidateId: string
  ): Promise<CandidateMatchesResponse> {
    return request<CandidateMatchesResponse>(
      `/matching/candidates/${candidateId}`
    );
  },
};
