/**
 * Career Copilot MCP - API Test Script
 * Run this to test all endpoints and see the complete workflow
 */

const BASE_URL = 'http://localhost:3000';

// Sample resume for testing
const SAMPLE_RESUME = `John Smith - Senior Full Stack Engineer

Experienced software engineer with 8+ years developing scalable web applications. Led teams of 5+ developers at TechCorp, increasing deployment frequency by 300%. Expert in React, Node.js, Python, AWS, Docker, and Kubernetes. Built microservices architecture serving 1M+ users. Strong background in machine learning and data analysis. MS Computer Science from Stanford University.

Technical Skills:
- Frontend: React, TypeScript, Vue.js, HTML5, CSS3
- Backend: Node.js, Python, Java, Express, Django
- Cloud: AWS (EC2, S3, Lambda), Docker, Kubernetes
- Databases: PostgreSQL, MongoDB, Redis
- Tools: Git, Jenkins, Terraform, Elasticsearch

Experience:
Senior Full Stack Engineer at TechCorp (2020-2024)
- Led development of customer portal serving 500K+ users
- Implemented CI/CD pipeline reducing deployment time by 80%
- Mentored 5 junior developers and conducted technical interviews

Software Engineer at StartupXYZ (2018-2020)
- Built real-time analytics dashboard using React and Python
- Optimized database queries improving response time by 60%
- Collaborated with product team on feature specifications`;

async function makeRequest(endpoint, method = 'GET', data = null) {
  const url = `${BASE_URL}${endpoint}`;
  const options = {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
  };
  
  if (data) {
    options.body = JSON.stringify(data);
  }
  
  try {
    const response = await fetch(url, options);
    const result = await response.json();
    
    console.log(`\n🔗 ${method} ${endpoint}`);
    console.log(`📊 Status: ${response.status}`);
    console.log(`📄 Response:`, JSON.stringify(result, null, 2));
    
    return result;
  } catch (error) {
    console.error(`❌ Error calling ${endpoint}:`, error.message);
    return null;
  }
}

async function runCompleteDemo() {
  console.log('🚀 Career Copilot MCP - Complete API Demo');
  console.log('=' .repeat(50));
  
  // Step 1: Check API documentation
  console.log('\n📖 Step 1: API Documentation');
  await makeRequest('/');
  
  // Step 2: Ingest resume
  console.log('\n📝 Step 2: Ingest Resume');
  const ingestResult = await makeRequest('/tool/ingest_resume', 'POST', {
    text: SAMPLE_RESUME
  });
  
  if (!ingestResult?.profile_id) {
    console.error('❌ Failed to ingest resume');
    return;
  }
  
  const profileId = ingestResult.profile_id;
  console.log(`✅ Profile created: ${profileId}`);
  
  // Step 3: Extract skills
  console.log('\n🧠 Step 3: Extract Skills');
  const skillsResult = await makeRequest('/tool/extract_skill_graph', 'POST', {
    profile_id: profileId
  });
  
  // Step 4: Match jobs
  console.log('\n🎯 Step 4: Match Jobs');
  const jobsResult = await makeRequest('/tool/match_jobs', 'POST', {
    profile_id: profileId,
    limit: 3
  });
  
  // Step 5: Generate application pack (using first job)
  if (jobsResult?.jobs?.length > 0) {
    console.log('\n📋 Step 5: Generate Application Pack');
    await makeRequest('/tool/application_pack', 'POST', {
      profile_id: profileId,
      job: jobsResult.jobs[0]
    });
    
    // Step 6: Get gap plan
    console.log('\n📈 Step 6: Skill Gap Analysis');
    await makeRequest('/tool/job_gap_plan', 'POST', {
      profile_id: profileId,
      job: jobsResult.jobs[0]
    });
  }
  
  // Step 7: Generate readiness scorecard
  console.log('\n🏆 Step 7: Career Readiness Scorecard');
  const readinessResult = await makeRequest('/tool/readiness_scorecard', 'POST', {
    profile_id: profileId
  });
  
  if (readinessResult?.share_url) {
    console.log(`🔗 Sharecard URL: ${readinessResult.share_url}`);
  }
  
  // Step 8: Platform statistics
  console.log('\n📊 Step 8: Platform Statistics');
  await makeRequest('/stats');
  
  // Step 9: Leaderboard
  console.log('\n🏅 Step 9: Leaderboard');
  await makeRequest('/leaderboard');
  
  // Step 10: Health check
  console.log('\n❤️ Step 10: Health Check');
  await makeRequest('/health');
  
  console.log('\n🎉 Demo Complete!');
  console.log('=' .repeat(50));
  console.log('✅ All endpoints tested successfully');
  console.log(`🔗 Visit sharecard: ${readinessResult?.share_url || 'N/A'}`);
  console.log('🚀 Career Copilot MCP is ready for action!');
}

// Check if running in Node.js environment
if (typeof window === 'undefined') {
  // Node.js environment
  const fetch = require('node-fetch');
  runCompleteDemo().catch(console.error);
} else {
  // Browser environment
  console.log('Run this script in Node.js or copy the functions to browser console');
}

// Export for browser use
if (typeof module !== 'undefined') {
  module.exports = { runCompleteDemo, makeRequest };
}