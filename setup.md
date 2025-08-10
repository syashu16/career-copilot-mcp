# Career Copilot MCP - Setup & Run Instructions

## Prerequisites

1. **Install Node.js** (version 18 or higher)
   - Download from: https://nodejs.org/
   - Verify installation: `node --version`

2. **Install npm** (comes with Node.js)
   - Verify installation: `npm --version`

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional)
```bash
# Copy environment template
cp .env.example .env

# Edit .env file with your credentials (optional):
# - ADZUNA_APP_ID and ADZUNA_APP_KEY for real job data
# - OPENAI_API_KEY for enhanced LLM features
# - PUBLIC_BASE_URL for deployment
```

### 3. Run Development Server
```bash
npm run dev
```

### 4. Run Production Server
```bash
# Build TypeScript
npm run build

# Start production server
npm start
```

## Server Endpoints

Once running on http://localhost:3000:

### MCP Tool Endpoints
- `POST /tool/ingest_resume` - Upload resume
- `POST /tool/extract_skill_graph` - Extract skills
- `POST /tool/match_jobs` - Find job matches
- `POST /tool/application_pack` - Generate application materials
- `POST /tool/job_gap_plan` - Get skill development plan
- `POST /tool/readiness_scorecard` - Calculate readiness score
- `POST /tool/compare_profiles` - Compare two profiles
- `POST /tool/delete_profile` - Delete profile data

### Public Endpoints
- `GET /` - API documentation
- `GET /sharecard/:id` - View shareable scorecard
- `GET /stats` - Platform statistics
- `GET /leaderboard` - Anonymous rankings
- `GET /health` - System health check

## Testing the API

### 1. Basic Test Flow
```bash
# 1. Ingest a resume
curl -X POST http://localhost:3000/tool/ingest_resume \
  -H "Content-Type: application/json" \
  -d '{"text":"Experienced software engineer with Python, React, and AWS experience. Led teams of 5+ developers."}'

# 2. Extract skills (use profile_id from step 1)
curl -X POST http://localhost:3000/tool/extract_skill_graph \
  -H "Content-Type: application/json" \
  -d '{"profile_id":"YOUR_PROFILE_ID"}'

# 3. Match jobs
curl -X POST http://localhost:3000/tool/match_jobs \
  -H "Content-Type: application/json" \
  -d '{"profile_id":"YOUR_PROFILE_ID", "limit":5}'

# 4. Generate readiness scorecard
curl -X POST http://localhost:3000/tool/readiness_scorecard \
  -H "Content-Type: application/json" \
  -d '{"profile_id":"YOUR_PROFILE_ID"}'
```

### 2. View Public Endpoints
- Visit http://localhost:3000 for API documentation
- Visit http://localhost:3000/stats for platform statistics
- Visit http://localhost:3000/health for system health

## MCP Integration

To use with Puch AI or other MCP clients:

```bash
/mcp use career-copilot http://localhost:3000
```

Then call tools directly:
```bash
/tool ingest_resume text="Your resume text here"
/tool extract_skill_graph profile_id="abc123"
/tool match_jobs profile_id="abc123" limit=10
```

## Deployment Options

### Render (Recommended)
1. Connect GitHub repository
2. Set build command: `npm install && npm run build`
3. Set start command: `npm start`
4. Add environment variables in dashboard

### Railway
1. Connect GitHub repository
2. Railway auto-detects Node.js
3. Add environment variables
4. Deploy automatically

### Fly.io
1. Install flyctl CLI
2. Run `fly launch` in project directory
3. Configure fly.toml
4. Deploy with `fly deploy`

### Vercel
1. Connect GitHub repository
2. Vercel auto-detects Next.js/Node.js
3. May need serverless function adaptation
4. Add environment variables

## Environment Variables

### Required for Full Functionality
```env
PORT=3000
PUBLIC_BASE_URL=https://your-domain.com
```

### Optional Enhancements
```env
# Adzuna API (for real job data)
ADZUNA_APP_ID=your_app_id
ADZUNA_APP_KEY=your_app_key

# LLM Providers (for enhanced generation)
OPENAI_API_KEY=your_openai_key
GROQ_API_KEY=your_groq_key
TOGETHER_API_KEY=your_together_key

# Configuration
MODEL_PROVIDER=local  # or openai, groq, together
EMBEDDING_PROVIDER=local
RETENTION_MINUTES=120
```

## Troubleshooting

### Common Issues

1. **Port already in use**
   ```bash
   # Change port in .env or use different port
   PORT=3001 npm run dev
   ```

2. **Memory issues with embeddings**
   ```bash
   # Increase Node.js memory limit
   node --max-old-space-size=4096 dist/server.js
   ```

3. **TypeScript compilation errors**
   ```bash
   # Clean build
   rm -rf dist/
   npm run build
   ```

4. **Missing dependencies**
   ```bash
   # Reinstall dependencies
   rm -rf node_modules package-lock.json
   npm install
   ```

### Performance Tips

1. **Use external LLM provider** for better generation quality
2. **Add Adzuna credentials** for real job data
3. **Deploy with sufficient memory** (512MB+ recommended)
4. **Enable caching** in production environment

## Features Overview

✅ **Complete MCP Server** with 8 tool endpoints
✅ **Smart Resume Analysis** with skill extraction
✅ **Intelligent Job Matching** with transparent scoring
✅ **Application Pack Generation** (summary, pitch, email, bullets)
✅ **Skill Gap Analysis** with micro-learning recommendations
✅ **Career Readiness Scoring** with benchmarking
✅ **Viral Shareable Scorecards** with social optimization
✅ **Profile Comparison** and competitive analysis
✅ **Real-time Analytics** and leaderboards
✅ **Privacy-First Design** with ephemeral storage

## Support

For issues or questions:
1. Check the logs for error messages
2. Verify environment configuration
3. Test with simple curl commands
4. Check system health at `/health` endpoint

---

**Ready to transform careers with AI! 🚀**