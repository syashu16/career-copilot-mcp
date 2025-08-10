/**
 * Career Copilot MCP Server
 * Main Express server implementing all MCP tool endpoints
 */

import express from 'express';
import { config, validateConfig } from './config.js';
import { 
  profileManager, 
  skillExtractor, 
  jobMatcher, 
  applicationPackGenerator,
  readinessScorer,
  sharecardGenerator,
  platformStatsService
} from './services/index.js';
import {
  IngestResumeRequest,
  ExtractSkillGraphRequest,
  MatchJobsRequest,
  ApplicationPackRequest,
  ReadinessScoreRequest,
  DeleteProfileRequest,
  ErrorResponse
} from './types.js';

// Validate configuration on startup
const configErrors = validateConfig();
if (configErrors.length > 0) {
  console.error('Configuration errors:', configErrors);
  process.exit(1);
}

const app = express();

// Middleware
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// CORS headers for web access
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
});

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// Error handling middleware
const handleError = (error: any, req: express.Request, res: express.Response): void => {
  console.error('API Error:', error);
  
  const errorResponse: ErrorResponse = {
    error: error.message || 'Internal server error',
    code: error.code || 'INTERNAL_ERROR',
    details: error.details || undefined
  };
  
  const statusCode = error.statusCode || 500;
  res.status(statusCode).json(errorResponse);
};

// Async route wrapper
const asyncHandler = (fn: Function) => (req: express.Request, res: express.Response, next: express.NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// =============================================================================
// MCP TOOL ENDPOINTS
// =============================================================================

/**
 * POST /tool/ingest_resume
 * Create a new profile from resume text
 */
app.post('/tool/ingest_resume', asyncHandler(async (req: express.Request, res: express.Response) => {
  const { text, file_url, linkedin_url }: IngestResumeRequest = req.body;
  
  // Validate input
  if (!text && !file_url && !linkedin_url) {
    return res.status(400).json({
      error: 'Resume text, file URL, or LinkedIn URL is required',
      code: 'MISSING_RESUME_DATA'
    });
  }
  
  // For now, only support direct text input
  if (!text) {
    return res.status(400).json({
      error: 'Only direct text input is currently supported',
      code: 'UNSUPPORTED_INPUT_TYPE'
    });
  }
  
  try {
    const profile = profileManager.createProfile(text);
    
    res.json({
      profile_id: profile.id,
      message: 'Resume ingested successfully'
    });
  } catch (error: any) {
    handleError(error, req, res);
  }
}));

/**
 * POST /tool/extract_skill_graph
 * Extract skills, roles, and seniority from profile
 */
app.post('/tool/extract_skill_graph', asyncHandler(async (req: express.Request, res: express.Response) => {
  const { profile_id }: ExtractSkillGraphRequest = req.body;
  
  if (!profile_id) {
    return res.status(400).json({
      error: 'Profile ID is required',
      code: 'MISSING_PROFILE_ID'
    });
  }
  
  try {
    const profile = profileManager.getProfile(profile_id);
    if (!profile) {
      return res.status(404).json({
        error: 'Profile not found or expired',
        code: 'PROFILE_NOT_FOUND'
      });
    }
    
    const extractionResult = await skillExtractor.extractSkills(profile);
    
    // Update profile with extracted data
    profileManager.updateProfile(profile_id, {
      skills: extractionResult.skills,
      roles: extractionResult.inferred_roles,
      seniority: extractionResult.seniority_level
    });
    
    res.json(extractionResult);
  } catch (error: any) {
    handleError(error, req, res);
  }
}));

/**
 * POST /tool/match_jobs
 * Find and score job matches for a profile
 */
app.post('/tool/match_jobs', asyncHandler(async (req: express.Request, res: express.Response) => {
  const { profile_id, location, remote_preference, limit, query }: MatchJobsRequest = req.body;
  
  if (!profile_id) {
    return res.status(400).json({
      error: 'Profile ID is required',
      code: 'MISSING_PROFILE_ID'
    });
  }
  
  try {
    const profile = profileManager.getProfile(profile_id);
    if (!profile) {
      return res.status(404).json({
        error: 'Profile not found or expired',
        code: 'PROFILE_NOT_FOUND'
      });
    }
    
    const jobs = await jobMatcher.matchJobs(profile, {
      limit: limit || 10,
      location,
      query
    });
    
    // Update profile stats
    profileManager.incrementStat(profile_id, 'matchesRequested');
    
    res.json({ jobs });
  } catch (error: any) {
    handleError(error, req, res);
  }
}));

/**
 * POST /tool/application_pack
 * Generate tailored application materials
 */
app.post('/tool/application_pack', asyncHandler(async (req: express.Request, res: express.Response) => {
  const { profile_id, job }: ApplicationPackRequest = req.body;
  
  if (!profile_id || !job) {
    return res.status(400).json({
      error: 'Profile ID and job object are required',
      code: 'MISSING_REQUIRED_DATA'
    });
  }
  
  try {
    const profile = profileManager.getProfile(profile_id);
    if (!profile) {
      return res.status(404).json({
        error: 'Profile not found or expired',
        code: 'PROFILE_NOT_FOUND'
      });
    }
    
    const applicationPack = await applicationPackGenerator.generateApplicationPack(profile, job);
    
    // Store application pack in profile
    if (!profile.applicationPacks) {
      profile.applicationPacks = {};
    }
    profile.applicationPacks[job.job_id] = applicationPack;
    
    // Update profile stats
    profileManager.incrementStat(profile_id, 'packsGenerated');
    
    res.json({ application_pack: applicationPack });
  } catch (error: any) {
    handleError(error, req, res);
  }
}));

/**
 * POST /tool/readiness_scorecard
 * Calculate readiness score and generate sharecard
 */
app.post('/tool/readiness_scorecard', asyncHandler(async (req: express.Request, res: express.Response) => {
  const { profile_id }: ReadinessScoreRequest = req.body;
  
  if (!profile_id) {
    return res.status(400).json({
      error: 'Profile ID is required',
      code: 'MISSING_PROFILE_ID'
    });
  }
  
  try {
    const profile = profileManager.getProfile(profile_id);
    if (!profile) {
      return res.status(404).json({
        error: 'Profile not found or expired',
        code: 'PROFILE_NOT_FOUND'
      });
    }
    
    const readinessScore = readinessScorer.calculateReadiness(profile);
    const shareUrl = `${config.app.publicBaseUrl}/sharecard/${profile_id}`;
    
    res.json({
      ...readinessScore,
      share_url: shareUrl
    });
  } catch (error: any) {
    handleError(error, req, res);
  }
}));

/**
 * POST /tool/delete_profile
 * Delete a profile and all associated data
 */
app.post('/tool/delete_profile', asyncHandler(async (req: express.Request, res: express.Response) => {
  const { profile_id }: DeleteProfileRequest = req.body;
  
  if (!profile_id) {
    return res.status(400).json({
      error: 'Profile ID is required',
      code: 'MISSING_PROFILE_ID'
    });
  }
  
  try {
    const deleted = profileManager.deleteProfile(profile_id);
    
    res.json({ deleted });
  } catch (error: any) {
    handleError(error, req, res);
  }
}));

// =============================================================================
// PUBLIC ENDPOINTS
// =============================================================================

/**
 * GET /sharecard/:id
 * Serve public sharecard HTML
 */
app.get('/sharecard/:id', asyncHandler(async (req: express.Request, res: express.Response) => {
  const profileId = req.params.id;
  
  try {
    const profile = profileManager.getProfile(profileId);
    if (!profile) {
      return res.status(404).send(`
        <!DOCTYPE html>
        <html>
        <head><title>Scorecard Not Found</title></head>
        <body style="font-family: system-ui; text-align: center; padding: 50px;">
          <h1>Scorecard Not Found</h1>
          <p>This scorecard has expired or doesn't exist.</p>
          <p><a href="${config.app.publicBaseUrl}">Try Career Copilot MCP</a></p>
        </body>
        </html>
      `);
    }
    
    const readinessScore = readinessScorer.calculateReadiness(profile);
    const shareUrl = `${config.app.publicBaseUrl}/sharecard/${profileId}`;
    const html = sharecardGenerator.generateSharecard(profile, readinessScore, shareUrl);
    
    // Record sharecard view
    sharecardGenerator.recordSharecardView(profileId, shareUrl, req.get('User-Agent'));
    
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300'); // 5 minute cache
    res.send(html);
  } catch (error: any) {
    console.error('Sharecard generation error:', error);
    res.status(500).send(`
      <!DOCTYPE html>
      <html>
      <head><title>Error</title></head>
      <body style="font-family: system-ui; text-align: center; padding: 50px;">
        <h1>Something went wrong</h1>
        <p>Unable to generate scorecard. Please try again later.</p>
      </body>
      </html>
    `);
  }
}));

/**
 * GET /stats
 * Public platform statistics
 */
app.get('/stats', asyncHandler(async (req: express.Request, res: express.Response) => {
  try {
    const stats = platformStatsService.getPlatformStats();
    
    res.setHeader('Cache-Control', 'public, max-age=60'); // 1 minute cache
    res.json(stats);
  } catch (error: any) {
    handleError(error, req, res);
  }
}));

/**
 * GET /leaderboard
 * Public leaderboard data
 */
app.get('/leaderboard', asyncHandler(async (req: express.Request, res: express.Response) => {
  try {
    const leaderboard = platformStatsService.getLeaderboard();
    
    res.setHeader('Cache-Control', 'public, max-age=300'); // 5 minute cache
    res.json(leaderboard);
  } catch (error: any) {
    handleError(error, req, res);
  }
}));

/**
 * GET /health
 * Health check endpoint
 */
app.get('/health', asyncHandler(async (req: express.Request, res: express.Response) => {
  try {
    const health = platformStatsService.getHealthStatus();
    
    const statusCode = health.status === 'critical' ? 503 : 
                      health.status === 'warning' ? 200 : 200;
    
    res.status(statusCode).json(health);
  } catch (error: any) {
    res.status(503).json({
      status: 'critical',
      checks: [{ name: 'Health Check', status: 'fail', message: 'Health check failed' }]
    });
  }
}));

/**
 * GET /
 * Service information and API documentation
 */
app.get('/', (req: express.Request, res: express.Response) => {
  const info = {
    service: 'Career Copilot MCP',
    version: '0.1.0',
    description: 'Transform resumes into actionable career acceleration tools',
    features: [
      'Smart resume analysis',
      'Intelligent job matching with transparent scoring',
      'Application pack generation',
      'Career readiness scoring',
      'Shareable scorecards with viral loop'
    ],
    endpoints: {
      tools: [
        'POST /tool/ingest_resume',
        'POST /tool/extract_skill_graph',
        'POST /tool/match_jobs',
        'POST /tool/application_pack',
        'POST /tool/readiness_scorecard',
        'POST /tool/delete_profile'
      ],
      public: [
        'GET /sharecard/:id',
        'GET /stats',
        'GET /leaderboard',
        'GET /health'
      ]
    },
    usage: {
      mcp_integration: '/mcp use career-copilot',
      example_flow: [
        '1. POST /tool/ingest_resume with resume text',
        '2. POST /tool/extract_skill_graph with profile_id',
        '3. POST /tool/match_jobs with profile_id',
        '4. POST /tool/application_pack with profile_id and job',
        '5. POST /tool/readiness_scorecard with profile_id'
      ]
    },
    privacy: {
      data_retention: `${config.app.retentionMinutes} minutes`,
      pii_handling: 'Automatically redacted',
      storage: 'Ephemeral in-memory only'
    },
    built_for: '#BuildWithPuch hackathon'
  };
  
  res.json(info);
});

// =============================================================================
// ERROR HANDLING & STARTUP
// =============================================================================

// 404 handler
app.use((req: express.Request, res: express.Response) => {
  res.status(404).json({
    error: 'Endpoint not found',
    code: 'NOT_FOUND',
    details: `${req.method} ${req.path} is not a valid endpoint`
  });
});

// Global error handler
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  handleError(error, req, res);
});

// Graceful shutdown handling
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  profileManager.destroy();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  profileManager.destroy();
  process.exit(0);
});

// Start server
const server = app.listen(config.port, () => {
  console.log(`🚀 Career Copilot MCP Server running on port ${config.port}`);
  console.log(`📊 Public URL: ${config.app.publicBaseUrl}`);
  console.log(`🔧 Environment: ${config.nodeEnv}`);
  console.log(`💾 Profile retention: ${config.app.retentionMinutes} minutes`);
  console.log(`🎯 Ready for MCP integration!`);
  
  if (config.features.enableMockJobs) {
    console.log('⚠️  Using mock job data (no Adzuna credentials)');
  }
});

export default app;