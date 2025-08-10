/**
 * Centralized configuration management for Career Copilot MCP
 * Handles environment variables with sensible defaults
 */

export const config = {
  // Server configuration
  port: parseInt(process.env.PORT || "3000", 10),
  nodeEnv: process.env.NODE_ENV || "development",
  
  // Adzuna API configuration
  adzuna: {
    appId: process.env.ADZUNA_APP_ID || "",
    appKey: process.env.ADZUNA_APP_KEY || "",
    country: "us", // Default to US jobs
    baseUrl: "https://api.adzuna.com/v1/api/jobs"
  },
  
  // Model provider configuration
  model: {
    provider: (process.env.MODEL_PROVIDER || "local").toLowerCase(),
    embeddingProvider: (process.env.EMBEDDING_PROVIDER || "local").toLowerCase(),
    openaiApiKey: process.env.OPENAI_API_KEY || "",
    groqApiKey: process.env.GROQ_API_KEY || "",
    togetherApiKey: process.env.TOGETHER_API_KEY || ""
  },
  
  // Application configuration
  app: {
    publicBaseUrl: process.env.PUBLIC_BASE_URL || "http://localhost:3000",
    retentionMinutes: parseInt(process.env.RETENTION_MINUTES || "120", 10),
    maxProfilesInMemory: 1000, // Prevent memory exhaustion
    jobCacheTtlMs: 5 * 60 * 1000, // 5 minutes
    cleanupIntervalMs: 60 * 1000 // 1 minute
  },
  
  // Rate limiting and performance
  limits: {
    maxResumeLength: 50000, // characters
    maxJobsPerQuery: 50,
    maxSkillsPerProfile: 100,
    requestTimeoutMs: 30000 // 30 seconds
  },
  
  // Feature flags
  features: {
    enableMockJobs: !process.env.ADZUNA_APP_ID || !process.env.ADZUNA_APP_KEY,
    enableTelemetry: true,
    enableProfileComparison: true,
    enableSharecards: true
  }
};

// Validation function to check required configuration
export function validateConfig(): string[] {
  const errors: string[] = [];
  
  if (config.port < 1 || config.port > 65535) {
    errors.push("PORT must be between 1 and 65535");
  }
  
  if (config.app.retentionMinutes < 1) {
    errors.push("RETENTION_MINUTES must be at least 1");
  }
  
  if (!config.app.publicBaseUrl.startsWith("http")) {
    errors.push("PUBLIC_BASE_URL must start with http:// or https://");
  }
  
  return errors;
}

// Helper to check if we have external LLM provider configured
export function hasLLMProvider(): boolean {
  return !!(
    config.model.openaiApiKey ||
    config.model.groqApiKey ||
    config.model.togetherApiKey
  );
}

// Helper to check if we have Adzuna credentials
export function hasAdzunaCredentials(): boolean {
  return !!(config.adzuna.appId && config.adzuna.appKey);
}