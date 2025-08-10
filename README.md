# Career Copilot MCP

A Model Context Protocol server that transforms resumes into actionable career acceleration tools. Built for the Puch AI hackathon with a focus on viral sharing and MCP ecosystem integration.

## Features

- 🔍 **Smart Resume Analysis** - Extract skills, roles, and seniority from resume text
- 🎯 **Intelligent Job Matching** - Real-time job matching with transparent scoring
- 📝 **Application Pack Generation** - Tailored summaries, pitches, and cold emails
- 📊 **Career Readiness Scorecard** - Shareable career intelligence with viral potential
- 🎓 **Skill Gap Analysis** - Actionable micro-learning recommendations
- 🔒 **Privacy-First** - Ephemeral storage with automatic data expiration
- 🚀 **MCP Integration** - Reusable tools for other developers

## Quick Start

1. **Clone and Install**
   ```bash
   git clone <your-repo-url>
   cd career-copilot-mcp
   npm install
   ```

2. **Configure Environment**
   ```bash
   cp .env.example .env
   # Edit .env with your Adzuna API credentials (optional - will use mock data without)
   ```

3. **Start Development Server**
   ```bash
   npm run dev
   ```

4. **Visit** http://localhost:3000

## API Usage

### Basic Workflow

1. **Ingest Resume**
   ```bash
   curl -X POST http://localhost:3000/tool/ingest_resume \
     -H "Content-Type: application/json" \
     -d '{"text":"Your resume text here..."}'
   ```

2. **Extract Skills**
   ```bash
   curl -X POST http://localhost:3000/tool/extract_skill_graph \
     -H "Content-Type: application/json" \
     -d '{"profile_id":"<returned_id>"}'
   ```

3. **Match Jobs**
   ```bash
   curl -X POST http://localhost:3000/tool/match_jobs \
     -H "Content-Type: application/json" \
     -d '{"profile_id":"<id>", "limit":10}'
   ```

4. **Generate Application Pack**
   ```bash
   curl -X POST http://localhost:3000/tool/application_pack \
     -H "Content-Type: application/json" \
     -d '{"profile_id":"<id>", "job":<job_object>}'
   ```

## MCP Integration

This server exposes tools that can be used by other MCP clients:

```bash
/mcp use career-copilot
```

Available tools:
- `ingest_resume` - Process resume text
- `extract_skill_graph` - Analyze skills and roles
- `match_jobs` - Find and score job opportunities
- `application_pack` - Generate tailored application materials
- `job_gap_plan` - Identify skill gaps and learning paths
- `readiness_scorecard` - Create shareable career readiness score
- `compare_profiles` - Compare two career profiles
- `delete_profile` - Remove profile data

## Technology Stack

- **Runtime**: Node.js 18+ with TypeScript
- **Framework**: Express.js
- **Embeddings**: @xenova/transformers (local processing)
- **LLM**: Configurable providers (OpenAI, Groq, Together) with heuristic fallback
- **Job Data**: Adzuna API with mock fallback
- **Storage**: In-memory with TTL-based cleanup

## Development

```bash
# Development with hot reload
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run tests
npm test

# Lint code
npm run lint
```

## Deployment

### Render (Recommended)
1. Connect your GitHub repo
2. Set build command: `npm install && npm run build`
3. Set start command: `npm start`
4. Add environment variables

### Railway / Fly.io
Similar process with automatic deployment from Git.

### Environment Variables

Required for full functionality:
- `ADZUNA_APP_ID` - Adzuna API app ID
- `ADZUNA_APP_KEY` - Adzuna API key

Optional:
- `OPENAI_API_KEY` - For enhanced LLM generation
- `PUBLIC_BASE_URL` - For sharecard links
- `PORT` - Server port (default: 3000)

## Privacy & Data Handling

- **Ephemeral Storage**: Profiles auto-expire after 2 hours
- **PII Redaction**: Emails, phones, addresses automatically masked
- **No Persistence**: No database required, all data in memory
- **Manual Deletion**: Users can delete profiles anytime

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Hackathon Context

Built for the Puch AI hackathon to showcase:
- MCP server capabilities
- Viral sharing mechanisms
- Real-time career intelligence
- Privacy-first design
- Developer ecosystem integration

---

**Try it now**: Upload your resume and get your career readiness score!