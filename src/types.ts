/**
 * Core TypeScript interfaces and types for Career Copilot MCP
 */

export interface Skill {
  name: string;
  category?: string;
  weight?: number;
  evidence_snippet?: string;
}

export interface ProfileStats {
  matchesRequested: number;
  packsGenerated: number;
  gapPlansGenerated: number;
}

export interface Profile {
  id: string;
  raw: string;
  redacted?: string;
  skills: Skill[];
  roles: string[];
  seniority?: string;
  createdAt: number;
  applicationPacks?: Record<string, ApplicationPack>;
  stats: ProfileStats;
}

export interface ScoreBreakdown {
  semantic: number;
  skillCoverage: number;
  seniority: number;
  compensation: number;
  recency: number;
}

export interface JobMatchScore {
  job_id: string;
  title: string;
  company: string;
  location: string;
  salary_min?: number;
  salary_max?: number;
  url: string;
  description: string;
  match_score: number;
  breakdown: ScoreBreakdown;
  gap_skills: string[];
}

export interface ApplicationPack {
  summary: string;
  pitch_30s: string;
  cold_email: string;
  bullet_rewrites: string[];
}

export interface ReadinessScore {
  readiness_score: number;
  benchmark_percentile: number;
  top_strengths: string[];
  top_gaps: string[];
}

export interface GapPlanItem {
  name: string;
  why_it_matters: string;
  micro_learning_prompt: string;
  estimated_time_minutes?: number;
}

export interface GapPlan {
  items: GapPlanItem[];
}

export interface ProfileComparison {
  overlap_percent: number;
  a_unique: string[];
  b_unique: string[];
  shared_skills: string[];
}

export interface TelemetryEvent {
  ts: string;
  event: string;
  profile_id?: string;
  job_id?: string;
  meta?: Record<string, any>;
}

export interface PlatformStats {
  events: number;
  active_profiles: number;
  timestamp: string;
  total_resumes_processed?: number;
  total_jobs_matched?: number;
  total_packs_generated?: number;
}

// Raw job data from external APIs (like Adzuna)
export interface RawJob {
  id: string;
  title: string;
  company: string;
  location: string;
  salary_min?: number;
  salary_max?: number;
  description: string;
  created: string;
  redirect_url: string;
}

// Skill extraction result
export interface SkillExtractionResult {
  skills: Skill[];
  inferred_roles: string[];
  seniority_level: string;
}

// API request/response types
export interface IngestResumeRequest {
  text?: string;
  file_url?: string;
  linkedin_url?: string;
}

export interface IngestResumeResponse {
  profile_id: string;
  message: string;
}

export interface ExtractSkillGraphRequest {
  profile_id: string;
}

export interface MatchJobsRequest {
  profile_id: string;
  location?: string;
  remote_preference?: boolean;
  limit?: number;
  query?: string;
}

export interface MatchJobsResponse {
  jobs: JobMatchScore[];
}

export interface ApplicationPackRequest {
  profile_id: string;
  job: JobMatchScore;
}

export interface ApplicationPackResponse {
  application_pack: ApplicationPack;
}

export interface JobGapPlanRequest {
  profile_id: string;
  job: JobMatchScore;
}

export interface ReadinessScoreRequest {
  profile_id: string;
}

export interface ReadinessScoreResponse extends ReadinessScore {
  share_url: string;
}

export interface CompareProfilesRequest {
  profile_id_a: string;
  profile_id_b: string;
}

export interface DeleteProfileRequest {
  profile_id: string;
}

export interface DeleteProfileResponse {
  deleted: boolean;
}

// Error response type
export interface ErrorResponse {
  error: string;
  code?: string;
  details?: string;
}

// LLM generation options
export interface GenerationOptions {
  temperature?: number;
  maxTokens?: number;
  model?: string;
}

// Cache entry type
export interface CacheEntry<T> {
  value: T;
  timestamp: number;
  ttl: number;
}

// Skill categories for classification
export enum SkillCategory {
  PROGRAMMING = "Programming",
  FRONTEND = "Frontend",
  BACKEND = "Backend",
  INFRASTRUCTURE = "Infrastructure",
  DATA = "Data",
  ML_AI = "ML/AI",
  DESIGN = "Design",
  MANAGEMENT = "Management",
  COMMUNICATION = "Communication",
  OTHER = "Other"
}

// Seniority levels
export enum SeniorityLevel {
  INTERN = "Intern",
  JUNIOR = "Junior",
  MID = "Mid",
  SENIOR = "Senior",
  STAFF = "Staff",
  PRINCIPAL = "Principal",
  LEAD = "Lead"
}

// Job match quality levels
export enum MatchQuality {
  EXCELLENT = "excellent", // 80-100%
  GOOD = "good",          // 60-79%
  FAIR = "fair",          // 40-59%
  POOR = "poor"           // 0-39%
}

// Event types for telemetry
export enum TelemetryEventType {
  RESUME_INGESTED = "resume_ingested",
  SKILLS_EXTRACTED = "skills_extracted",
  JOBS_MATCHED = "jobs_matched",
  APPLICATION_PACK = "application_pack",
  GAP_PLAN = "gap_plan",
  READINESS_SCORE = "readiness_score",
  COMPARE_PROFILES = "compare_profiles",
  PROFILE_DELETED = "profile_deleted",
  SHARECARD_VIEWED = "sharecard_viewed"
}

// Type guards for runtime type checking
export function isProfile(obj: any): obj is Profile {
  return obj && 
    typeof obj.id === 'string' &&
    typeof obj.raw === 'string' &&
    Array.isArray(obj.skills) &&
    Array.isArray(obj.roles) &&
    typeof obj.createdAt === 'number' &&
    obj.stats &&
    typeof obj.stats.matchesRequested === 'number';
}

export function isJobMatchScore(obj: any): obj is JobMatchScore {
  return obj &&
    typeof obj.job_id === 'string' &&
    typeof obj.title === 'string' &&
    typeof obj.company === 'string' &&
    typeof obj.match_score === 'number' &&
    obj.breakdown &&
    Array.isArray(obj.gap_skills);
}

export function isSkill(obj: any): obj is Skill {
  return obj && typeof obj.name === 'string';
}