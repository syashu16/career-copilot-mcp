/**
 * Live Demo Script for Career Copilot MCP
 * Demonstrates all 6 MVP endpoints with sample data
 */

const SAMPLE_RESUME = `
John Smith - Senior Software Engineer
Email: john.smith@email.com
Phone: (555) 123-4567

EXPERIENCE
Senior Software Engineer at TechCorp (2020-Present)
• Led development of microservices architecture using Python, Django, and PostgreSQL
• Built responsive web applications with React, TypeScript, and Redux
• Deployed applications to AWS using Docker, Kubernetes, and Terraform
• Mentored 5+ junior developers and conducted code reviews
• Improved system performance by 40% through database optimization

Software Engineer at StartupInc (2018-2020)
• Developed RESTful APIs using Node.js and Express.js
• Implemented real-time chat features with WebSocket connections
• Worked with MySQL and Redis for data storage and caching
• Collaborated with cross-functional teams in agile environment
• Built automated testing pipeline with Jest and Cypress

SKILLS
Programming Languages: Python, JavaScript, TypeScript, Java, Go
Frontend: React, Vue.js, HTML5, CSS3, Sass, Bootstrap
Backend: Django, Flask, Node.js, Express.js, Spring Boot
Databases: PostgreSQL, MySQL, MongoDB, Redis, Elasticsearch
Cloud & DevOps: AWS, Docker, Kubernetes, Terraform, Jenkins
Tools: Git, Jira, VS Code, Postman

EDUCATION
B.S. Computer Science - University of California, Berkeley (2018)
GPA: 3.8/4.0
Relevant Coursework: Data Structures, Algorithms, Database Systems, Web Development
`;

console.log('🚀 Career Copilot MCP - Live Demo');
console.log('================================\n');

async function demoStep(title, func) {
  console.log(`📋 ${title}`);
  console.log('-'.repeat(50));
  try {
    await func();
    console.log('✅ Success!\n');
  } catch (error) {
    console.log(`❌ Error: ${error.message}\n`);
  }
}

async function makeRequest(endpoint, data) {
  const response = await fetch(`http://localhost:3000${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data)
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || `HTTP ${response.status}`);
  }
  
  return await response.json();
}

async function runDemo() {
  let profileId = null;
  let jobs = null;
  
  // Step 1: Ingest Resume
  await demoStep('Step 1: Ingest Resume', async () => {
    const result = await makeRequest('/tool/ingest_resume', {
      text: SAMPLE_RESUME
    });
    
    profileId = result.profile_id;
    console.log(`   Profile created: ${profileId.slice(0, 8)}...`);
    console.log(`   Resume length: ${SAMPLE_RESUME.length} characters`);
  });
  
  if (!profileId) return;
  
  // Step 2: Extract Skills
  await demoStep('Step 2: Extract Skills & Roles', async () => {
    const result = await makeRequest('/tool/extract_skill_graph', {
      profile_id: profileId
    });
    
    console.log(`   Skills found: ${result.skills.length}`);
    console.log(`   Top skills: ${result.skills.slice(0, 5).map(s => s.name).join(', ')}`);
    console.log(`   Inferred roles: ${result.inferred_roles.join(', ')}`);
    console.log(`   Seniority level: ${result.seniority_level}`);
  });
  
  // Step 3: Match Jobs
  await demoStep('Step 3: Find Job Matches (with transparent scoring)', async () => {
    const result = await makeRequest('/tool/match_jobs', {
      profile_id: profileId,
      limit: 5
    });
    
    jobs = result.jobs;
    console.log(`   Jobs found: ${jobs.length}`);
    
    jobs.forEach((job, index) => {
      console.log(`   ${index + 1}. ${job.title} at ${job.company}`);
      console.log(`      📊 Match Score: ${job.match_score}%`);
      console.log(`      📍 Location: ${job.location}`);
      console.log(`      🔍 Scoring Breakdown:`);
      console.log(`         - Semantic: ${(job.breakdown.semantic * 100).toFixed(1)}%`);
      console.log(`         - Skill Coverage: ${(job.breakdown.skillCoverage * 100).toFixed(1)}%`);
      console.log(`         - Seniority Match: ${(job.breakdown.seniority * 100).toFixed(1)}%`);
      console.log(`      🎯 Gap Skills: ${job.gap_skills.join(', ') || 'None'}`);
      console.log('');
    });
  });
  
  if (!jobs || jobs.length === 0) return;
  
  // Step 4: Generate Application Pack
  await demoStep('Step 4: Generate Application Pack', async () => {
    const result = await makeRequest('/tool/application_pack', {
      profile_id: profileId,
      job: jobs[0]  // Use the top matched job
    });
    
    const pack = result.application_pack;
    console.log(`   📝 Professional Summary (${pack.summary.length} chars):`);
    console.log(`      "${pack.summary.substring(0, 100)}..."`);
    console.log('');
    
    console.log(`   🎤 30-Second Pitch (~${pack.pitch_30s.split(' ').length} words):`);
    console.log(`      "${pack.pitch_30s.substring(0, 100)}..."`);
    console.log('');
    
    console.log(`   📧 Cold Email Template (${pack.cold_email.length} chars):`);
    const emailLines = pack.cold_email.split('\n');
    const subject = emailLines.find(line => line.startsWith('Subject:')) || 'Subject: Not found';
    console.log(`      ${subject}`);
    console.log('');
    
    console.log(`   • Resume Bullet Points (${pack.bullet_rewrites.length} optimized bullets):`);
    pack.bullet_rewrites.forEach((bullet, index) => {
      console.log(`      ${index + 1}. ${bullet.substring(0, 80)}...`);
    });
  });
  
  // Step 5: Generate Readiness Scorecard
  await demoStep('Step 5: Generate Career Readiness Scorecard', async () => {
    const result = await makeRequest('/tool/readiness_scorecard', {
      profile_id: profileId
    });
    
    console.log(`   🎯 Career Readiness Score: ${result.readiness_score}%`);
    console.log(`   📊 Benchmark Percentile: ${result.benchmark_percentile}th`);
    console.log(`   💪 Top Strengths:`);
    result.top_strengths.forEach((strength, index) => {
      console.log(`      ${index + 1}. ${strength}`);
    });
    
    if (result.top_gaps && result.top_gaps.length > 0) {
      console.log(`   📈 Growth Areas:`);
      result.top_gaps.forEach((gap, index) => {
        console.log(`      ${index + 1}. ${gap}`);
      });
    }
    
    console.log(`   🔗 Shareable URL: ${result.share_url}`);
    console.log('   🎉 This scorecard can be shared on social media for viral growth!');
  });
  
  // Step 6: Test Sharecard View
  await demoStep('Step 6: Test Sharecard View', async () => {
    const response = await fetch(`http://localhost:3000/sharecard/${profileId}`);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    const html = await response.text();
    console.log(`   📄 Sharecard HTML generated: ${html.length} characters`);
    console.log(`   🎨 Includes Open Graph tags: ${html.includes('og:title')}`);
    console.log(`   📱 Mobile responsive: ${html.includes('viewport')}`);
    console.log(`   🐦 Twitter Card ready: ${html.includes('twitter:card')}`);
    console.log('   🚀 Ready for viral sharing!');
  });
  
  // Step 7: Cleanup - Delete Profile
  await demoStep('Step 7: Privacy Cleanup - Delete Profile', async () => {
    const result = await makeRequest('/tool/delete_profile', {
      profile_id: profileId
    });
    
    console.log(`   🗑️  Profile deleted: ${result.deleted}`);
    console.log('   🔒 All data removed for privacy compliance');
  });
  
  console.log('🎉 DEMO COMPLETE!');
  console.log('================');
  console.log('');
  console.log('✨ Key Features Demonstrated:');
  console.log('   • Resume analysis with skill extraction');
  console.log('   • Transparent job scoring (shows exact formula)');
  console.log('   • Instant application pack generation');
  console.log('   • Career readiness scoring with percentiles');
  console.log('   • Viral sharecard creation with social optimization');
  console.log('   • Privacy-first data handling with deletion');
  console.log('');
  console.log('🔗 MCP Integration:');
  console.log('   Command: /mcp use career-copilot');
  console.log('   URL: http://localhost:3000');
  console.log('');
  console.log('🏆 Perfect for #BuildWithPuch hackathon!');
}

// Add fetch polyfill for Node.js if needed
if (typeof fetch === 'undefined') {
  global.fetch = require('node-fetch');
}

runDemo().catch(console.error);
