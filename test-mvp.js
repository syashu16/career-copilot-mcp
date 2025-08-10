/**
 * Comprehensive API test script for Career Copilot MCP (Lean Edition)
 * Tests all 6 MVP endpoints in sequence to validate functionality
 */

const BASE_URL = 'http://localhost:3000';

// Sample resume text for testing
const SAMPLE_RESUME = `
John Smith
Senior Software Engineer
john.smith@email.com
(555) 123-4567
123 Main St, San Francisco, CA

EXPERIENCE
Senior Software Engineer - TechCorp (2020-Present)
• Led development of microservices architecture using Python, Django, and PostgreSQL
• Built responsive web applications with React, TypeScript, and Redux
• Deployed applications to AWS using Docker, Kubernetes, and Terraform
• Mentored junior developers and conducted code reviews
• Improved system performance by 40% through optimization

Software Engineer - StartupInc (2018-2020)
• Developed RESTful APIs using Node.js and Express
• Implemented real-time features with WebSocket connections
• Worked with MySQL and Redis for data storage and caching
• Collaborated with cross-functional teams in agile environment

SKILLS
Programming: Python, JavaScript, TypeScript, Java
Frameworks: React, Django, Flask, Express, Spring Boot
Databases: PostgreSQL, MySQL, MongoDB, Redis
Cloud: AWS, Docker, Kubernetes, Terraform
Tools: Git, Jenkins, Jira, VS Code

EDUCATION
B.S. Computer Science - University of California, Berkeley (2018)
`;

// Test utilities
function logSection(title) {
  console.log(`\n${'='.repeat(50)}`);
  console.log(`${title}`);
  console.log(`${'='.repeat(50)}`);
}

function logStep(step) {
  console.log(`\n📋 ${step}`);
}

function logSuccess(message) {
  console.log(`✅ ${message}`);
}

function logError(message, error) {
  console.log(`❌ ${message}`);
  if (error) {
    console.log(`   Error: ${error.message || error}`);
  }
}

async function makeRequest(method, endpoint, data = null) {
  const url = `${BASE_URL}${endpoint}`;
  const options = {
    method,
    headers: {
      'Content-Type': 'application/json',
    }
  };

  if (data) {
    options.body = JSON.stringify(data);
  }

  try {
    const response = await fetch(url, options);
    const result = await response.json();
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${result.error || 'Unknown error'}`);
    }
    
    return result;
  } catch (error) {
    throw new Error(`Request failed: ${error.message}`);
  }
}

async function testHealthCheck() {
  logStep('Testing health check endpoint...');
  try {
    const result = await makeRequest('GET', '/health');
    logSuccess(`Health check passed: ${result.status}`);
    return true;
  } catch (error) {
    logError('Health check failed', error);
    return false;
  }
}

async function testIngestResume() {
  logStep('Testing resume ingestion...');
  try {
    const result = await makeRequest('POST', '/tool/ingest_resume', {
      text: SAMPLE_RESUME
    });
    
    if (!result.profile_id) {
      throw new Error('No profile_id returned');
    }
    
    logSuccess(`Resume ingested successfully. Profile ID: ${result.profile_id.slice(0, 8)}...`);
    return result.profile_id;
  } catch (error) {
    logError('Resume ingestion failed', error);
    return null;
  }
}

async function testExtractSkills(profileId) {
  logStep('Testing skill extraction...');
  try {
    const result = await makeRequest('POST', '/tool/extract_skill_graph', {
      profile_id: profileId
    });
    
    if (!result.skills || !Array.isArray(result.skills)) {
      throw new Error('No skills array returned');
    }
    
    if (!result.inferred_roles || !Array.isArray(result.inferred_roles)) {
      throw new Error('No inferred_roles array returned');
    }
    
    if (!result.seniority_level) {
      throw new Error('No seniority_level returned');
    }
    
    logSuccess(`Skills extracted: ${result.skills.length} skills, ${result.inferred_roles.length} roles, seniority: ${result.seniority_level}`);
    console.log(`   Skills: ${result.skills.slice(0, 5).map(s => s.name).join(', ')}...`);
    console.log(`   Roles: ${result.inferred_roles.join(', ')}`);
    
    return result;
  } catch (error) {
    logError('Skill extraction failed', error);
    return null;
  }
}

async function testMatchJobs(profileId) {
  logStep('Testing job matching...');
  try {
    const result = await makeRequest('POST', '/tool/match_jobs', {
      profile_id: profileId,
      limit: 5
    });
    
    if (!result.jobs || !Array.isArray(result.jobs)) {
      throw new Error('No jobs array returned');
    }
    
    if (result.jobs.length === 0) {
      throw new Error('No jobs returned');
    }
    
    // Validate job structure
    const firstJob = result.jobs[0];
    const requiredFields = ['job_id', 'title', 'company', 'location', 'match_score', 'breakdown', 'gap_skills'];
    
    for (const field of requiredFields) {
      if (!(field in firstJob)) {
        throw new Error(`Missing required field: ${field}`);
      }
    }
    
    logSuccess(`Job matching successful: ${result.jobs.length} jobs found`);
    result.jobs.forEach((job, index) => {
      console.log(`   ${index + 1}. ${job.title} at ${job.company} (${job.match_score}% match)`);
    });
    
    return result.jobs;
  } catch (error) {
    logError('Job matching failed', error);
    return null;
  }
}

async function testApplicationPack(profileId, job) {
  logStep('Testing application pack generation...');
  try {
    const result = await makeRequest('POST', '/tool/application_pack', {
      profile_id: profileId,
      job: job
    });
    
    if (!result.application_pack) {
      throw new Error('No application_pack returned');
    }
    
    const pack = result.application_pack;
    const requiredFields = ['summary', 'pitch_30s', 'cold_email', 'bullet_rewrites'];
    
    for (const field of requiredFields) {
      if (!(field in pack)) {
        throw new Error(`Missing required field: ${field}`);
      }
    }
    
    if (!Array.isArray(pack.bullet_rewrites)) {
      throw new Error('bullet_rewrites must be an array');
    }
    
    logSuccess('Application pack generated successfully');
    console.log(`   Summary length: ${pack.summary.length} chars`);
    console.log(`   Pitch word count: ~${pack.pitch_30s.split(' ').length} words`);
    console.log(`   Email length: ${pack.cold_email.length} chars`);
    console.log(`   Bullet points: ${pack.bullet_rewrites.length}`);
    
    return pack;
  } catch (error) {
    logError('Application pack generation failed', error);
    return null;
  }
}

async function testReadinessScorecard(profileId) {
  logStep('Testing readiness scorecard...');
  try {
    const result = await makeRequest('POST', '/tool/readiness_scorecard', {
      profile_id: profileId
    });
    
    const requiredFields = ['readiness_score', 'benchmark_percentile', 'top_strengths', 'share_url'];
    
    for (const field of requiredFields) {
      if (!(field in result)) {
        throw new Error(`Missing required field: ${field}`);
      }
    }
    
    if (!Array.isArray(result.top_strengths)) {
      throw new Error('top_strengths must be an array');
    }
    
    if (typeof result.readiness_score !== 'number' || result.readiness_score < 0 || result.readiness_score > 100) {
      throw new Error('Invalid readiness_score');
    }
    
    if (typeof result.benchmark_percentile !== 'number' || result.benchmark_percentile < 1 || result.benchmark_percentile > 99) {
      throw new Error('Invalid benchmark_percentile');
    }
    
    logSuccess(`Readiness scorecard generated: ${result.readiness_score}% (${result.benchmark_percentile}th percentile)`);
    console.log(`   Top strengths: ${result.top_strengths.slice(0, 3).join(', ')}`);
    console.log(`   Share URL: ${result.share_url}`);
    
    return result;
  } catch (error) {
    logError('Readiness scorecard failed', error);
    return null;
  }
}

async function testSharecardView(shareUrl) {
  logStep('Testing sharecard view...');
  try {
    // Extract profile ID from share URL
    const profileId = shareUrl.split('/').pop();
    const response = await fetch(`${BASE_URL}/sharecard/${profileId}`);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const html = await response.text();
    
    if (!html.includes('<!DOCTYPE html>')) {
      throw new Error('Invalid HTML response');
    }
    
    if (!html.includes('Career Copilot')) {
      throw new Error('Missing branding in HTML');
    }
    
    logSuccess('Sharecard view successful');
    console.log(`   HTML length: ${html.length} chars`);
    console.log(`   Contains Open Graph tags: ${html.includes('og:title')}`);
    
    return true;
  } catch (error) {
    logError('Sharecard view failed', error);
    return false;
  }
}

async function testDeleteProfile(profileId) {
  logStep('Testing profile deletion...');
  try {
    const result = await makeRequest('POST', '/tool/delete_profile', {
      profile_id: profileId
    });
    
    if (typeof result.deleted !== 'boolean') {
      throw new Error('Invalid deleted response');
    }
    
    if (!result.deleted) {
      throw new Error('Profile was not deleted');
    }
    
    logSuccess('Profile deleted successfully');
    return true;
  } catch (error) {
    logError('Profile deletion failed', error);
    return false;
  }
}

async function testErrorHandling() {
  logStep('Testing error handling...');
  let errorTestsPassed = 0;
  
  // Test empty resume
  try {
    await makeRequest('POST', '/tool/ingest_resume', { text: '' });
    logError('Empty resume should have failed');
  } catch (error) {
    logSuccess('Empty resume correctly rejected');
    errorTestsPassed++;
  }
  
  // Test invalid profile ID
  try {
    await makeRequest('POST', '/tool/extract_skill_graph', { profile_id: 'invalid' });
    logError('Invalid profile ID should have failed');
  } catch (error) {
    logSuccess('Invalid profile ID correctly rejected');
    errorTestsPassed++;
  }
  
  // Test missing fields
  try {
    await makeRequest('POST', '/tool/match_jobs', {});
    logError('Missing profile_id should have failed');
  } catch (error) {
    logSuccess('Missing required field correctly rejected');
    errorTestsPassed++;
  }
  
  console.log(`\n   Error handling tests: ${errorTestsPassed}/3 passed`);
  return errorTestsPassed === 3;
}

async function runFullTest() {
  logSection('Career Copilot MCP - MVP API Test Suite');
  
  console.log('Testing all 6 MVP endpoints in sequence...\n');
  console.log('Base URL:', BASE_URL);
  console.log('Test Resume Length:', SAMPLE_RESUME.length, 'characters');
  
  let profileId = null;
  let jobs = null;
  let sharecard = null;
  
  const results = {
    healthCheck: false,
    ingestResume: false,
    extractSkills: false,
    matchJobs: false,
    applicationPack: false,
    readinessScorecard: false,
    sharecardView: false,
    deleteProfile: false,
    errorHandling: false
  };
  
  try {
    // 1. Health Check
    results.healthCheck = await testHealthCheck();
    if (!results.healthCheck) return results;
    
    // 2. Ingest Resume
    profileId = await testIngestResume();
    results.ingestResume = profileId !== null;
    if (!profileId) return results;
    
    // 3. Extract Skills
    const skillResult = await testExtractSkills(profileId);
    results.extractSkills = skillResult !== null;
    if (!skillResult) return results;
    
    // 4. Match Jobs
    jobs = await testMatchJobs(profileId);
    results.matchJobs = jobs !== null && jobs.length > 0;
    if (!jobs || jobs.length === 0) return results;
    
    // 5. Application Pack
    const pack = await testApplicationPack(profileId, jobs[0]);
    results.applicationPack = pack !== null;
    
    // 6. Readiness Scorecard
    sharecard = await testReadinessScorecard(profileId);
    results.readinessScorecard = sharecard !== null;
    
    // 7. Test Sharecard View
    if (sharecard && sharecard.share_url) {
      results.sharecardView = await testSharecardView(sharecard.share_url);
    }
    
    // 8. Error Handling
    results.errorHandling = await testErrorHandling();
    
    // 9. Cleanup - Delete Profile
    if (profileId) {
      results.deleteProfile = await testDeleteProfile(profileId);
    }
    
  } catch (error) {
    logError('Unexpected test error', error);
  }
  
  // Test Summary
  logSection('Test Results Summary');
  
  const tests = [
    ['Health Check', results.healthCheck],
    ['Ingest Resume', results.ingestResume],
    ['Extract Skills', results.extractSkills],
    ['Match Jobs', results.matchJobs],
    ['Application Pack', results.applicationPack],
    ['Readiness Scorecard', results.readinessScorecard],
    ['Sharecard View', results.sharecardView],
    ['Delete Profile', results.deleteProfile],
    ['Error Handling', results.errorHandling]
  ];
  
  const passed = tests.filter(([, result]) => result).length;
  const total = tests.length;
  
  tests.forEach(([name, result]) => {
    console.log(`${result ? '✅' : '❌'} ${name}`);
  });
  
  console.log(`\n📊 Overall: ${passed}/${total} tests passed (${Math.round(passed/total*100)}%)`);
  
  if (passed === total) {
    console.log('\n🎉 All MVP endpoints working correctly!');
    console.log('✨ Career Copilot MCP is ready for deployment and hackathon submission.');
  } else {
    console.log('\n⚠️  Some tests failed. Check the errors above and fix issues before deployment.');
  }
  
  return results;
}

// Run the test if this file is executed directly
if (typeof window === 'undefined' && require.main === module) {
  // Add fetch polyfill for Node.js
  global.fetch = require('node-fetch');
  
  runFullTest().then((results) => {
    const passed = Object.values(results).filter(Boolean).length;
    const total = Object.keys(results).length;
    process.exit(passed === total ? 0 : 1);
  }).catch((error) => {
    console.error('Test suite failed:', error);
    process.exit(1);
  });
}

module.exports = { runFullTest };
