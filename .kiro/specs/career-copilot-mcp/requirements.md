# Requirements Document

## Introduction

The Career Copilot MCP is a Model Context Protocol server that transforms resumes into actionable career acceleration tools. It provides real-time job matching, skill gap analysis, application pack generation, and shareable readiness scorecards to create a viral, ego-rewarding experience that showcases MCP capabilities while delivering immediate value beyond existing job platforms.

## Requirements

### Requirement 1

**User Story:** As a job seeker, I want to upload my resume and have it automatically analyzed for skills and career trajectory, so that I can understand my professional profile in a structured way.

#### Acceptance Criteria

1. WHEN a user provides resume text, file URL, or LinkedIn URL THEN the system SHALL ingest and store the profile with a unique profile_id
2. WHEN the system processes a resume THEN it SHALL extract a skill graph containing skills with categories, weights, and evidence snippets
3. WHEN skill extraction is complete THEN the system SHALL infer potential roles and seniority level based on the resume content
4. WHEN processing personal information THEN the system SHALL redact PII (emails, phone numbers, addresses) before embedding
5. WHEN a profile is created THEN it SHALL automatically expire after a configurable retention period for privacy

### Requirement 2

**User Story:** As a job seeker, I want to receive real-time job matches with transparent scoring, so that I can understand why certain roles are recommended and focus my efforts effectively.

#### Acceptance Criteria

1. WHEN a user requests job matches THEN the system SHALL query the Adzuna API with relevant skill keywords
2. WHEN jobs are retrieved THEN the system SHALL score each job using semantic similarity, skill coverage, seniority alignment, compensation fit, and recency
3. WHEN scoring jobs THEN the system SHALL provide a transparent breakdown showing how each component contributes to the final score
4. WHEN displaying matches THEN the system SHALL identify gap skills that the candidate is missing for each role
5. WHEN no external API credentials are available THEN the system SHALL provide mock job data to enable testing

### Requirement 3

**User Story:** As a job seeker, I want to generate tailored application materials for specific jobs, so that I can save time and improve my application quality.

#### Acceptance Criteria

1. WHEN a user selects a specific job match THEN the system SHALL generate a tailored professional summary in 3 sentences
2. WHEN creating application materials THEN the system SHALL produce a 30-second conversational pitch
3. WHEN generating outreach content THEN the system SHALL create a 150-word cold email template for hiring managers
4. WHEN improving resume content THEN the system SHALL rewrite up to 3 resume bullets with metrics and job-specific alignment
5. WHEN application pack generation fails THEN the system SHALL provide fallback templates to ensure functionality

### Requirement 4

**User Story:** As a job seeker, I want to receive a personalized skill gap analysis with actionable learning recommendations, so that I can systematically improve my candidacy for target roles.

#### Acceptance Criteria

1. WHEN a user requests a gap plan for a specific job THEN the system SHALL identify the top 3 missing or weak skills
2. WHEN identifying skill gaps THEN the system SHALL explain why each skill matters for the target role
3. WHEN providing learning recommendations THEN the system SHALL generate micro-learning prompts achievable in under 30 minutes
4. WHEN estimating improvement time THEN the system SHALL provide realistic timeframes for closing each skill gap
5. WHEN no significant gaps exist THEN the system SHALL acknowledge the strong match and suggest advanced skills for career growth

### Requirement 5

**User Story:** As a job seeker, I want to generate and share a career readiness scorecard, so that I can showcase my profile and encourage others to try the tool.

#### Acceptance Criteria

1. WHEN a user requests a readiness scorecard THEN the system SHALL compute a composite score based on skill breadth, role clarity, and application activity
2. WHEN generating the scorecard THEN the system SHALL provide a benchmark percentile showing relative standing
3. WHEN displaying readiness metrics THEN the system SHALL highlight top strengths and improvement areas
4. WHEN creating shareable content THEN the system SHALL generate a public URL with an attractive HTML scorecard
5. WHEN someone views a shared scorecard THEN they SHALL see a clear call-to-action to try the tool themselves

### Requirement 6

**User Story:** As a developer or team member, I want to integrate Career Copilot tools into my own workflows, so that I can leverage career intelligence in other applications.

#### Acceptance Criteria

1. WHEN other MCP clients connect THEN the system SHALL expose all tools through standard MCP protocol endpoints
2. WHEN tools are called programmatically THEN the system SHALL return structured JSON responses suitable for automation
3. WHEN integrating with other systems THEN the system SHALL provide clear API documentation and usage examples
4. WHEN handling concurrent requests THEN the system SHALL maintain performance and data isolation between profiles
5. WHEN tools are used by external systems THEN the system SHALL log telemetry for usage tracking and leaderboard functionality

### Requirement 7

**User Story:** As a competitive user, I want to compare my profile with friends and see usage statistics, so that I can engage socially and track improvement over time.

#### Acceptance Criteria

1. WHEN comparing two profiles THEN the system SHALL calculate skill overlap percentage and unique differentiators
2. WHEN displaying comparison results THEN the system SHALL highlight complementary skills and competitive advantages
3. WHEN users access public stats THEN the system SHALL show aggregate metrics like total resumes processed and active profiles
4. WHEN tracking usage THEN the system SHALL record key events (resume ingested, jobs matched, packs generated) for leaderboard data
5. WHEN displaying statistics THEN the system SHALL update metrics in real-time to show platform momentum

### Requirement 8

**User Story:** As a privacy-conscious user, I want control over my data retention and visibility, so that I can use the service with confidence.

#### Acceptance Criteria

1. WHEN profiles are created THEN the system SHALL automatically delete them after the configured retention period
2. WHEN users request data deletion THEN the system SHALL provide a delete_profile tool for immediate removal
3. WHEN processing resumes THEN the system SHALL clearly communicate ephemeral storage and no permanent retention
4. WHEN embedding text THEN the system SHALL use local processing when possible to minimize external data sharing
5. WHEN sharing scorecards THEN the system SHALL include privacy notices about data handling and retention policies