# Implementation Plan

- [x] 1. Set up project structure and core configuration



  - Create package.json with TypeScript, Express, and required dependencies
  - Set up tsconfig.json for ES2022 modules with proper Node.js configuration
  - Create .env.example with all required environment variables
  - Implement config.ts module for centralized environment variable management
  - _Requirements: 6.3, 8.4_




- [ ] 2. Implement core data types and utilities
  - Define TypeScript interfaces for Profile, Skill, JobMatchScore, and other core types
  - Create PII redaction utility with regex patterns for email, phone, and address detection



  - Implement simple cache utility with TTL support for job data caching
  - Create string manipulation utilities for text truncation and formatting
  - _Requirements: 1.4, 8.3_




- [ ] 3. Build profile management system
  - Implement in-memory profile storage using Map with profile ID keys
  - Create profile lifecycle methods: create, retrieve, delete with proper error handling
  - Implement automatic cleanup process with configurable retention period
  - Add profile statistics tracking for usage metrics

  - _Requirements: 1.1, 1.5, 8.1, 8.2_

- [ ] 4. Create skill extraction engine
  - Implement heuristic skill extraction using keyword matching and categorization
  - Create role inference logic based on skill combinations and resume content
  - Add seniority level detection using common job title patterns
  - Implement LLM provider abstraction with fallback to heuristic methods
  - Build skill categorization system with predefined technology categories
  - _Requirements: 1.2, 1.3, 6.2_

- [x] 5. Implement job matching and scoring system


  - Create Adzuna API integration with proper error handling and mock fallback
  - Implement local embedding system using @xenova/transformers
  - Build job scoring algorithm with semantic similarity, skill coverage, seniority, compensation, and recency components
  - Create transparent scoring breakdown for each job match
  - Implement gap skill identification by comparing profile skills to job requirements
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_


- [x] 6. Build application pack generation system


  - Create LLM prompt templates for tailored summary, pitch, cold email, and bullet rewrites
  - Implement application pack generator with structured JSON output parsing
  - Add fallback template system when LLM generation fails
  - Create safe JSON extraction utility to handle malformed LLM responses
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

- [x] 7. Implement skill gap analysis and learning recommendations


  - Create gap plan generator that identifies top 3 missing skills for target jobs
  - Implement skill importance explanation system
  - Build micro-learning prompt generator for 30-minute actionable tasks
  - Add realistic time estimation for closing skill gaps
  - Handle cases where no significant gaps exist with advanced skill suggestions
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

- [x] 8. Create readiness scoring and sharecard system



  - Implement composite readiness score calculation using skill breadth, role clarity, and activity
  - Create benchmark percentile calculation for relative positioning
  - Build HTML scorecard template with responsive design and social sharing optimization
  - Implement public sharecard URL generation with clear call-to-action
  - Add privacy notices and data handling information to shared scorecards
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_




- [ ] 9. Build profile comparison and social features
  - Implement profile comparison algorithm calculating skill overlap and unique differentiators
  - Create public statistics endpoint showing aggregate platform metrics



  - Build telemetry logging system with JSONL format for usage tracking
  - Implement real-time statistics updates for platform momentum display
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

- [ ] 10. Implement MCP API endpoints
  - Create Express server with JSON middleware and proper error handling
  - Implement /tool/ingest_resume endpoint with input validation and profile creation
  - Build /tool/extract_skill_graph endpoint with skill extraction integration
  - Create /tool/match_jobs endpoint with job matching and scoring
  - Implement /tool/application_pack endpoint with material generation
  - Build /tool/job_gap_plan endpoint with gap analysis
  - Create /tool/readiness_scorecard endpoint with scoring and sharing
  - Implement /tool/compare_profiles endpoint for profile comparison
  - Build /tool/delete_profile endpoint for data deletion
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

- [ ] 11. Create public endpoints and service information
  - Implement /sharecard/:id endpoint serving HTML scorecards with proper caching headers
  - Create /stats endpoint with aggregate usage metrics and real-time updates
  - Build root endpoint (/) with service information and API documentation
  - Add proper HTTP status codes and error responses for all endpoints
  - _Requirements: 5.4, 7.3, 6.3_

- [ ] 12. Add comprehensive error handling and validation
  - Implement input validation for all API endpoints with clear error messages
  - Create graceful fallback handling for external service failures
  - Add timeout handling and retry logic for external API calls
  - Implement proper HTTP status codes and structured error responses
  - Build system error handling for memory pressure and rate limiting
  - _Requirements: 2.5, 3.5, 6.4_

- [ ] 13. Implement telemetry and monitoring
  - Create telemetry event recording system with structured logging
  - Implement usage statistics aggregation for leaderboard functionality
  - Build health check endpoint for deployment monitoring
  - Add request correlation IDs for debugging and tracing
  - Create performance monitoring for response times and memory usage
  - _Requirements: 6.5, 7.4, 7.5_

- [ ] 14. Create deployment configuration and documentation
  - Write comprehensive README with setup instructions and API documentation
  - Create deployment configurations for Render, Railway, and Fly.io
  - Implement proper build and start scripts in package.json
  - Add environment variable documentation and security best practices
  - Create usage examples and cURL commands for testing
  - _Requirements: 6.3, 8.5_

- [ ] 15. Add testing and quality assurance
  - Write unit tests for skill extraction, job scoring, and PII redaction
  - Create integration tests for all API endpoints with mock data
  - Implement end-to-end tests for complete user workflows
  - Add performance tests for embedding generation and concurrent access
  - Create test data fixtures and mock external service responses
  - _Requirements: 1.4, 2.3, 6.4_