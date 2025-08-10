
# Design Document

## Overview

The Career Copilot MCP is a Node.js/TypeScript-based Model Context Protocol server that provides career intelligence tools through a RESTful API. The system uses a free-tier technology stack including local embeddings, heuristic skill extraction with optional LLM enhancement, and ephemeral in-memory storage to minimize costs while maximizing functionality.

The architecture prioritizes rapid development, easy deployment, and viral sharing capabilities while maintaining privacy through ephemeral data handling and PII redaction.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    Client[MCP Client/Puch] --> API[Express API Server]
    API --> Memory[(In-Memory Store)]
    API --> Adzuna[Adzuna Jobs API]
    API --> Embed[Local Embeddings]
    API --> LLM[LLM Provider/Fallback]
    API --> Share[Sharecard Generator]
    API --> Tel[Telemetry Logger]
    
    Memory --> Cleanup[Auto Cleanup Process]
    Share --> HTML[Static HTML Pages]
    Tel --> Log[(JSONL File)]
```

### Technology Stack

- **Runtime**: Node.js 18+ with TypeScript
- **Framework**: Express.js for HTTP API
- **Embeddings**: @xenova/transformers (MiniLM-L6-v2) for local semantic processing
- **LLM**: Configurable provider system (local heuristics, OpenAI, Groq, Together, Ollama)
- **Job Data**: Adzuna API with mock fallback
- **Storage**: In-memory Map with TTL-based cleanup
- **Telemetry**: Append-only JSONL file logging
- **Deployment**: Platform-agnostic (Render, Railway, Fly.io, Vercel)

### Data Flow

1. **Ingestion**: Resume text → PII redaction → Profile creation → Skill extraction
2. **Matching**: Profile skills → Job API query → Embedding-based scoring → Ranked results
3. **Enhancement**: Job selection → Application pack generation → Gap analysis
4. **Sharing**: Readiness calculation → HTML scorecard → Public URL
5. **Cleanup**: TTL-based profile expiration → Memory management

## Components and Interfaces

### Core Components

#### Profile Manager
- **Purpose**: Handles profile lifecycle, storage, and cleanup
- **Key Methods**:
  - `createProfile(text: string): Profile`
  - `getProfile(id: string): Profile | undefined`
  - `deleteProfile(id: string): boolean`
  - `cleanupExpired(): void`

#### Skill Extractor
- **Purpose**: Analyzes resume text to identify skills, roles, and seniority
- **Strategy**: Heuristic keyword matching with optional LLM refinement
- **Key Methods**:
  - `extractSkills(profile: Profile): SkillGraph`
  - `categorizeSkills(skills: string[]): CategorizedSkills`
  - `inferRoles(skillText: string): string[]`

#### Job Matcher
- **Purpose**: Retrieves and scores job opportunities
- **Scoring Algorithm**:
  ```
  score = 0.35*semantic + 0.25*skillCoverage + 0.15*seniority + 0.15*compensation + 0.10*recency
  ```
- **Key Methods**:
  - `searchJobs(query: string, limit: number): RawJob[]`
  - `scoreJobs(profile: Profile, jobs: RawJob[]): JobMatchScore[]`

#### Application Pack Generator
- **Purpose**: Creates tailored application materials
- **Key Methods**:
  - `generateSummary(profile: Profile, job: JobMatch): string`
  - `createPitch(profile: Profile, job: JobMatch): string`
  - `writeColdEmail(profile: Profile, job: JobMatch): string`
  - `rewriteBullets(profile: Profile, job: JobMatch): string[]`

#### Readiness Calculator
- **Purpose**: Computes career readiness metrics and generates scorecards
- **Formula**: `base = skillCount/25 * 0.5 + rolesCount/4 * 0.2 + packsCount/5 * 0.3`
- **Key Methods**:
  - `computeReadiness(profile: Profile): ReadinessScore`
  - `generateScorecard(profile: Profile): string`

### API Endpoints

#### MCP Tool Endpoints
- `POST /tool/ingest_resume` - Profile creation
- `POST /tool/extract_skill_graph` - Skill analysis
- `POST /tool/match_jobs` - Job matching and scoring
- `POST /tool/application_pack` - Application material generation
- `POST /tool/job_gap_plan` - Skill gap analysis
- `POST /tool/readiness_scorecard` - Readiness scoring
- `POST /tool/compare_profiles` - Profile comparison
- `POST /tool/delete_profile` - Data deletion

#### Public Endpoints
- `GET /sharecard/:id` - Public scorecard display
- `GET /stats` - Aggregate usage statistics
- `GET /` - Service information and endpoint listing

### Interface Definitions

```typescript
interface Profile {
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

interface JobMatchScore {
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

interface ApplicationPack {
  summary: string;
  pitch_30s: string;
  cold_email: string;
  bullet_rewrites: string[];
}
```

## Data Models

### Profile Data Model
- **Storage**: In-memory Map with profile ID as key
- **Lifecycle**: Auto-expiration after configurable retention period (default 120 minutes)
- **Privacy**: PII redaction before embedding, no persistent storage
- **Structure**: Hierarchical with skills, roles, generated content, and usage statistics

### Job Data Model
- **Source**: Adzuna API with caching layer
- **Caching**: 5-minute TTL for job search results
- **Normalization**: Standardized fields across different job sources
- **Scoring**: Real-time computation with cached embeddings

### Telemetry Data Model
- **Format**: JSONL (JSON Lines) for easy parsing and aggregation
- **Fields**: Timestamp, event type, profile ID, job ID, metadata
- **Storage**: Append-only file with rotation capability
- **Privacy**: No PII in telemetry logs

## Error Handling

### Error Categories

#### Input Validation Errors
- **Missing resume text**: Return 400 with clear error message
- **Invalid profile ID**: Return 404 with profile not found
- **Malformed requests**: Return 400 with validation details

#### External Service Errors
- **Adzuna API failures**: Fallback to mock job data
- **LLM provider errors**: Graceful degradation to heuristic methods
- **Embedding failures**: Retry with simplified text or skip semantic scoring

#### System Errors
- **Memory pressure**: Aggressive cleanup of expired profiles
- **Rate limiting**: Implement request throttling for external APIs
- **Timeout handling**: Set reasonable timeouts for all external calls

### Error Response Format
```json
{
  "error": "Profile not found",
  "code": "PROFILE_NOT_FOUND",
  "details": "Profile ID abc123 does not exist or has expired"
}
```

### Fallback Strategies
- **No LLM available**: Use template-based generation with placeholders
- **No embeddings**: Fall back to keyword-based matching
- **No job API**: Provide mock data for testing and demonstration
- **Memory constraints**: Implement LRU eviction for profiles

## Testing Strategy

### Unit Testing
- **Skill Extraction**: Test heuristic algorithms with sample resumes
- **Job Scoring**: Verify scoring formula with known inputs
- **PII Redaction**: Ensure sensitive data is properly masked
- **Profile Lifecycle**: Test creation, retrieval, and expiration

### Integration Testing
- **API Endpoints**: Test all MCP tool endpoints with realistic data
- **External Services**: Mock Adzuna API responses for consistent testing
- **Error Scenarios**: Test fallback behavior when services are unavailable
- **Concurrent Access**: Verify thread safety of in-memory storage

### End-to-End Testing
- **Complete Workflow**: Resume ingestion → skill extraction → job matching → application pack
- **Sharecard Generation**: Test public URL creation and HTML rendering
- **Profile Comparison**: Test multi-profile scenarios
- **Telemetry Logging**: Verify event tracking throughout user journey

### Performance Testing
- **Embedding Speed**: Measure local embedding generation time
- **Memory Usage**: Monitor profile storage and cleanup efficiency
- **API Response Times**: Ensure sub-second response for most operations
- **Concurrent Users**: Test system behavior under multiple simultaneous requests

### Testing Tools
- **Framework**: Jest for unit and integration tests
- **Mocking**: Mock external APIs and LLM providers
- **Load Testing**: Artillery or similar for performance validation
- **Coverage**: Aim for >80% code coverage on core business logic

## Deployment Considerations

### Environment Configuration
- **Required**: PORT, ADZUNA_APP_ID, ADZUNA_APP_KEY
- **Optional**: LLM provider keys, PUBLIC_BASE_URL for sharing
- **Defaults**: Local processing, mock data fallbacks

### Platform Compatibility
- **Render**: Direct Express deployment with build/start scripts
- **Railway/Fly.io**: Docker-compatible with health checks
- **Vercel**: Requires serverless function adaptation
- **Local Development**: Simple npm run dev with hot reload

### Scaling Considerations
- **Horizontal**: Stateless design enables multiple instances
- **Vertical**: Memory usage scales with concurrent profiles
- **Caching**: External Redis for shared job cache in multi-instance setup
- **Database**: Optional migration to persistent storage for production

### Monitoring and Observability
- **Health Checks**: Simple /health endpoint for uptime monitoring
- **Metrics**: Profile count, request rates, error rates
- **Logging**: Structured logging with request correlation IDs
- **Alerts**: Memory usage, API error rates, response time degradation