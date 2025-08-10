# Simple PowerShell API Test Script for Career Copilot MCP

Write-Host "🚀 Testing Career Copilot MCP Server" -ForegroundColor Green
Write-Host "====================================" -ForegroundColor Green

# Test 1: Health Check
Write-Host "`n1. Health Check:" -ForegroundColor Yellow
try {
    $healthResponse = Invoke-RestMethod -Uri "http://localhost:3000/health" -Method GET
    Write-Host "✅ Server is healthy!" -ForegroundColor Green
    $healthResponse | ConvertTo-Json -Depth 3
} catch {
    Write-Host "❌ Health check failed: $($_.Exception.Message)" -ForegroundColor Red
}

# Test 2: Ingest Resume
Write-Host "`n2. Ingesting Resume:" -ForegroundColor Yellow
$resumeData = @{
    name = "John Smith"
    email = "john.smith@email.com"
    phone = "555-0123"
    location = "San Francisco, CA"
    summary = "Experienced software engineer with expertise in full-stack development"
    experience = @(
        @{
            company = "TechCorp"
            title = "Senior Software Engineer"
            duration = "3 years"
            description = "Led development of web applications using React, Node.js, and PostgreSQL"
        }
    )
    skills = @("JavaScript", "React", "Node.js", "PostgreSQL", "AWS", "Docker")
    education = @(
        @{
            degree = "Computer Science"
            school = "University of California"
            year = "2018"
        }
    )
} | ConvertTo-Json -Depth 3

try {
    $ingestResponse = Invoke-RestMethod -Uri "http://localhost:3000/ingest_resume" -Method POST -Body $resumeData -ContentType "application/json"
    Write-Host "✅ Resume ingested successfully!" -ForegroundColor Green
    $profileId = $ingestResponse.profileId
    Write-Host "Profile ID: $profileId" -ForegroundColor Cyan
} catch {
    Write-Host "❌ Resume ingestion failed: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host "`n🎉 Demo Complete!" -ForegroundColor Green
Write-Host "Server is running at: http://localhost:3000" -ForegroundColor Cyan
Write-Host "Visit the homepage to see the Career Copilot interface!" -ForegroundColor Cyan
