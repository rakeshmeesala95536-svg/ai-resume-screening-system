export interface User {
  id: string;
  full_name: string;
  email: string;
  is_active: boolean;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface Candidate {
  id: string;
  full_name: string;
  email: string;
  skills: string[];
  experience_years: number;
}

export interface CandidateCreatePayload {
  full_name: string;
  email: string;
  skills: string[];
  experience_years: number;
}

export interface ResumeEducation {
  degree: string | null;
  college: string | null;
  graduation_year: number | null;
  cgpa: number | null;
}

export interface ResumeExperience {
  experience_years: number;
  employment_dates: string[];
}

export interface ResumeRecord {
  id: string;
  candidate_id: string;
  original_filename: string;
  saved_filename: string;
  file_path: string;
  extracted_text: string | null;
  education: ResumeEducation | null;
  experience: ResumeExperience | null;
}

export interface ResumeUploadResponse {
  message: string;
  resume_id: string;
  candidate_id: string;
  original_filename: string;
  saved_filename: string;
  extracted_text: string | null;
  extracted_skills: string[];
  education: ResumeEducation | null;
  experience: ResumeExperience | null;
}

export interface JobDescription {
  id: string;
  job_title: string;
  company_name: string | null;
  description: string;
  required_skills: string[];
  min_experience_years: number | null;
  created_at: string;
}

export interface JobDescriptionCreatePayload {
  job_title: string;
  company_name?: string | null;
  description: string;
  min_experience_years?: number | null;
}

export type ExperienceStatus =
  | "meets_requirement"
  | "partial_match"
  | "below_requirement"
  | "not_specified";

export interface ExperienceComparison {
  candidate_experience_years: number;
  profile_experience_years: number;
  resume_experience_years: number | null;
  required_experience_years: number | null;
  meets_requirement: boolean | null;
  gap_years: number | null;
  status: ExperienceStatus;
  summary: string;
}

export interface CandidateMatchResult {
  rank: number | null;
  candidate_id: string;
  full_name: string;
  email: string;
  job_id: string;
  job_title: string;
  company_name: string | null;
  match_score: number;
  skill_score: number;
  experience_score: number | null;
  applied_skill_weight: number;
  applied_experience_weight: number;
  matched_skills: string[];
  missing_skills: string[];
  extra_skills: string[];
  required_skills_count: number;
  matched_skills_count: number;
  resume_count: number;
  experience_comparison: ExperienceComparison;
  explanation: string;
}

export interface JobSummary {
  id: string;
  job_title: string;
  company_name: string | null;
  required_skills: string[];
  min_experience_years: number | null;
  created_at: string;
}

export interface JobRankingResponse {
  job: JobSummary;
  configured_skill_weight: number;
  configured_experience_weight: number;
  total_candidates: number;
  returned_candidates: number;
  average_score: number;
  ranked_candidates: CandidateMatchResult[];
}

export interface CandidateSummary {
  id: string;
  full_name: string;
  email: string;
  skills: string[];
  experience_years: number;
  effective_experience_years: number;
  resume_count: number;
}

export interface CandidateMatchesResponse {
  candidate: CandidateSummary;
  configured_skill_weight: number;
  configured_experience_weight: number;
  total_jobs: number;
  matches: CandidateMatchResult[];
}
