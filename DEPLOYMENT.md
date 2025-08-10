# Deployment Guide - Career Copilot MCP

This guide covers deployment options for the Career Copilot MCP server across different platforms.

## 🚀 Quick Deploy Options

### 1. Render (Recommended - Free Tier Available)

**Why Render?**
- Free tier with 512MB RAM (sufficient for our needs)
- Automatic deployments from GitHub
- Built-in health checks and monitoring
- Easy environment variable management

**Steps:**
1. Fork the repository to your GitHub account
2. Go to [render.com](https://render.com) and sign in with GitHub
3. Click "New +" → "Web Service"
4. Connect your forked repository
5. Configure the service:
   ```
   Name: career-copilot-mcp
   Environment: Node
   Build Command: npm install && npm run build
   Start Command: npm start
   ```
6. Set environment variables (optional):
   ```
   PUBLIC_BASE_URL=https://your-app-name.onrender.com
   ADZUNA_APP_ID=your-adzuna-id (optional)
   ADZUNA_APP_KEY=your-adzuna-key (optional)
   OPENAI_API_KEY=your-openai-key (optional)
   ```
7. Deploy!

**Free Tier Limitations:**
- Spins down after 15 min of inactivity (cold starts)
- 750 hours/month free
- Perfect for hackathon and demo purposes

### 2. Railway (Easy Deploy)

**Steps:**
1. Install Railway CLI: `npm install -g @railway/cli`
2. Login: `railway login`
3. In your project directory: `railway init`
4. Set environment variables: `railway variables set PUBLIC_BASE_URL=https://your-app.railway.app`
5. Deploy: `railway up`

### 3. Docker (Self-Hosted)

**Build and run locally:**
```bash
# Build image
docker build -t career-copilot-mcp .

# Run container
docker run -d \
  --name career-copilot \
  -p 3000:3000 \
  -e PUBLIC_BASE_URL=http://localhost:3000 \
  career-copilot-mcp
```

**Using docker-compose:**
```bash
# Start service
docker-compose up -d

# View logs
docker-compose logs -f

# Stop service
docker-compose down
```

### 4. Fly.io (Global Edge Deployment)

**Steps:**
1. Install flyctl: https://fly.io/docs/hands-on/install-flyctl/
2. Login: `fly auth login`
3. Create app: `fly launch` (follow prompts)
4. Set secrets: `fly secrets set OPENAI_API_KEY=your-key`
5. Deploy: `fly deploy`

### 5. Vercel (Serverless)

**Note:** Requires adaptation for serverless functions.

1. Install Vercel CLI: `npm i -g vercel`
2. Login: `vercel login`  
3. Deploy: `vercel`

### 6. Google Cloud Run

**Steps:**
1. Build and push to Google Container Registry:
   ```bash
   gcloud builds submit --tag gcr.io/YOUR-PROJECT-ID/career-copilot-mcp
   ```
2. Deploy to Cloud Run:
   ```bash
   gcloud run deploy career-copilot-mcp \
     --image gcr.io/YOUR-PROJECT-ID/career-copilot-mcp \
     --platform managed \
     --region us-central1 \
     --allow-unauthenticated \
     --memory 1Gi
   ```

### 7. AWS App Runner

**Steps:**
1. Push code to GitHub
2. Go to AWS App Runner console
3. Create service from source code
4. Connect to your GitHub repo
5. Configure:
   - Runtime: Node.js 18
   - Build command: `npm install && npm run build`
   - Start command: `npm start`
   - Port: 3000

## 🛠️ Environment Variables

### Required
```env
PORT=3000
NODE_ENV=production
PUBLIC_BASE_URL=https://your-domain.com
```

### Optional (Enhances Functionality)
```env
# Job Search API
ADZUNA_APP_ID=your-app-id
ADZUNA_APP_KEY=your-app-key

# LLM Providers (pick one or more)
OPENAI_API_KEY=your-openai-key
GROQ_API_KEY=your-groq-key

# Configuration
RETENTION_MINUTES=120
```

## 📊 Resource Requirements

### Minimum (Mock Mode)
- **CPU:** 0.5 vCPU
- **RAM:** 256MB
- **Storage:** 100MB

### Recommended (Full Features)
- **CPU:** 1 vCPU
- **RAM:** 512MB - 1GB
- **Storage:** 500MB (for model caching)

### Scaling Considerations
- Embedding model takes ~200MB RAM when loaded
- Each profile uses ~5KB RAM
- Default retention: 120 minutes (adjustable)
- Automatic cleanup prevents memory leaks

## 🔍 Post-Deployment Testing

After deployment, test your endpoints:

```bash
# Replace YOUR-URL with your deployed URL
export API_URL="https://your-app.onrender.com"

# Health check
curl $API_URL/health

# Test API documentation
curl $API_URL/

# Run full test suite (if you have the test file)
node test-mvp.js
```

## 📈 Monitoring & Analytics

### Built-in Endpoints
- `GET /health` - Health status
- `GET /stats` - Platform statistics  
- `GET /leaderboard` - Usage leaderboard

### Recommended Monitoring
- **Uptime:** Use UptimeRobot or similar
- **Performance:** Monitor response times
- **Usage:** Track API calls via `/stats`
- **Errors:** Check logs for error patterns

## 🔧 Troubleshooting

### Common Issues

1. **Cold Start Delays**
   - First request may take 10-30s (embedding model loading)
   - Subsequent requests are fast (~100ms)
   - Consider using paid tier for always-on

2. **Memory Issues**
   - Default embedding model uses ~200MB
   - Increase RAM allocation if needed
   - Monitor memory usage via health endpoint

3. **Mock vs Real Data**
   - Without API keys, system uses mock data
   - Still fully functional for testing/demo
   - Add keys for production use

4. **CORS Issues**
   - Server includes CORS headers
   - If issues persist, check reverse proxy settings

### Debug Commands
```bash
# Check logs (Docker)
docker logs career-copilot

# Check logs (Railway)
railway logs

# Check logs (Render)
# View in dashboard or use CLI

# Local debug
DEBUG=* npm run dev
```

## 🎯 Hackathon Submission

### For Puch AI Hackathon

1. **Deploy your server** using any method above
2. **Test all endpoints** using the test script
3. **Submit to Puch:**
   ```bash
   /hackathon submission add career-copilot https://github.com/your-username/career-copilot-mcp
   ```
4. **Share the MCP server:**
   ```bash
   /mcp use career-copilot https://your-deployed-url.com
   ```

### Demo Script
For hackathon judging, use this flow:
1. Show homepage: `https://your-url.com`
2. Test API: "Let me paste a resume and show the full workflow"
3. Show sharecard: Generate and share a readiness scorecard
4. Highlight viral loop: "Anyone can use this MCP server"

## 🚀 Going Live Checklist

- [ ] Choose deployment platform
- [ ] Set environment variables
- [ ] Deploy application
- [ ] Test all 6 MVP endpoints
- [ ] Verify sharecard URLs work
- [ ] Submit to Puch AI hackathon
- [ ] Share MCP server URL
- [ ] Monitor usage and metrics

---

**Your Career Copilot MCP server is ready to help developers accelerate their careers! 🚀**
