# Career Copilot MCP (Lean Edition)

> **Paste resume → get scored job matches + instant application pack + shareable readiness score. Built as an MCP server so any Puch AI user can integrate it in seconds.**

Convert a user's resume into real-time, scored job matches plus an instant application pack and a shareable readiness scorecard—exposed as an MCP server other Puch AI users can call.

## 🎯 Core Value

1. **Immediate utility**: paste resume → get quantified matches + ready-to-send application assets
2. **Viral loop**: shareable readiness scorecard link encourages others to try the MCP server  
3. **Platform extensibility**: other teams can call the same endpoints in their workflows (tool reuse = traction)
4. **Transparent scoring** (shows reasoning, not a black box)

## 🚀 MVP Features (6 Core Endpoints)

### 1. `POST /tool/ingest_resume`
**Input**: `{ text }`  
**Output**: `{ profile_id }`

### 2. `POST /tool/extract_skill_graph`
**Input**: `{ profile_id }`  
**Output**: `{ skills[], inferred_roles[], seniority }`

### 3. `POST /tool/match_jobs`
**Input**: `{ profile_id, limit? }`  
**Output**: `{ jobs: [{ job_id, title, company, location, match_score, breakdown, gap_skills[] }] }`

### 4. `POST /tool/application_pack`
**Input**: `{ profile_id, job }`  
**Output**: `{ application_pack: { summary, pitch_30s, cold_email, bullet_rewrites[] } }`

### 5. `POST /tool/readiness_scorecard`
**Input**: `{ profile_id }`  
**Output**: `{ readiness_score, benchmark_percentile, top_strengths[], share_url }`

### 6. `POST /tool/delete_profile`
**Input**: `{ profile_id }`  
**Output**: `{ deleted: boolean }`

## 📊 Transparent Scoring Formula

```
final_score = 0.35 semantic + 0.25 skillCoverage + 0.15 seniority + 0.15 compensation + 0.10 recency
```

- **SEMANTIC**: cosine(embedding(profileSkillText), embedding(jobTitle+description))
- **SKILL COVERAGE**: fraction of inferred core job skills present in extracted skills
- **SENIORITY**: simple title vs profile seniority match heuristic
- **COMPENSATION**: normalized mid-salary into [0,1] (fallback 0.5 when unknown)
- **RECENCY**: exp(-ageHours / 72)

## 🏗️ Tech Stack

- **Runtime**: Node.js + TypeScript + Express
- **Embeddings**: @xenova/transformers (MiniLM) local (no paid API)
- **LLM**: fallback heuristic OR plug in OpenAI/Groq later
- **Storage**: In-memory Map for profiles (ephemeral; auto-expire after 120 minutes)
- **Deployment**: Render / Railway free tier ready

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation & Running
```bash
# Install dependencies
npm install

# Set environment variables (optional)
export ADZUNA_APP_ID="your-adzuna-id"
export ADZUNA_APP_KEY="your-adzuna-key"
export OPENAI_API_KEY="your-openai-key"  # Optional
export PUBLIC_BASE_URL="http://localhost:3000"

# Start development server
npm run dev

# Or build and run production
npm run build
npm start
```

### Docker (Alternative)
```bash
docker build -t career-copilot-mcp .
docker run -p 3000:3000 career-copilot-mcp
```

## 📝 Example Usage

### 1. Ingest Resume
```bash
curl -X POST http://localhost:3000/tool/ingest_resume \
  -H "Content-Type: application/json" \
  -d '{"text": "Senior Software Engineer with 5 years experience in Python, React, AWS..."}'
```

### 2. Extract Skills
```bash
curl -X POST http://localhost:3000/tool/extract_skill_graph \
  -H "Content-Type: application/json" \
  -d '{"profile_id": "uuid-from-step-1"}'
```

### 3. Match Jobs
```bash
curl -X POST http://localhost:3000/tool/match_jobs \
  -H "Content-Type: application/json" \
  -d '{"profile_id": "uuid-from-step-1", "limit": 5}'
```

### 4. Generate Application Pack
```bash
curl -X POST http://localhost:3000/tool/application_pack \
  -H "Content-Type: application/json" \
  -d '{"profile_id": "uuid-from-step-1", "job": {...job-object-from-matches...}}'
```

### 5. Get Readiness Scorecard
```bash
curl -X POST http://localhost:3000/tool/readiness_scorecard \
  -H "Content-Type: application/json" \
  -d '{"profile_id": "uuid-from-step-1"}'
```

## 🔗 Integration with Puch AI

### Add to Puch
```bash
/mcp use career-copilot
```

### Share Your Server
Once deployed, share your MCP server URL with others:
```
https://puch.ai/mcp/career-copilot
```

## 🌍 Deployment

### Render (Recommended)
1. Fork this repository
2. Connect to Render
3. Set environment variables
4. Deploy!

### Railway
```bash
npm install -g @railway/cli
railway login
railway init
railway up
```

### Environment Variables
```bash
PORT=3000                    # Server port
PUBLIC_BASE_URL=https://your-domain.com
RETENTION_MINUTES=120        # Profile retention (default: 2 hours)

# Optional: Job API (uses mock data if not provided)
ADZUNA_APP_ID=your-app-id
ADZUNA_APP_KEY=your-app-key

# Optional: LLM for enhanced generation (uses heuristics if not provided)
OPENAI_API_KEY=your-key
GROQ_API_KEY=your-key
```

## 🔒 Privacy & Security

- **Ephemeral storage**: All data expires after 2 hours
- **PII redaction**: Email, phone, address automatically removed before embedding
- **No third-party logging**: Data stays in memory only
- **Delete endpoint**: Users can remove their data anytime

## 📈 Success Metrics

- Unique profiles ingested
- Jobs matched per profile (avg)
- Application packs generated  
- Shared readiness URLs accessed

## 🧪 Testing

```bash
# Run tests
npm test

# Test API manually
node test-api.js
```

## 🎭 Mock Mode

Without API keys, the system runs in mock mode with:
- Heuristic skill extraction (no LLM required)
- Mock job data (no Adzuna required)
- Template-based application packs
- Full readiness scoring

## 🏆 Built for #BuildWithPuch Hackathon

This project was built for the Puch AI hackathon focusing on:
- **Real utility**: Solving actual job seeker pain points
- **Viral growth**: Shareable scorecard creates viral loop
- **Platform integration**: Easy for other teams to use via MCP
- **Judging criteria**: Traction through user adoption

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

## 🆘 Support

- **Issues**: [GitHub Issues](https://github.com/your-username/career-copilot-mcp/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-username/career-copilot-mcp/discussions)
- **Hackathon**: Built for Puch AI Hackathon 2025

---

**Made with ❤️ for the developer community. Paste your resume and discover your next career opportunity!**
