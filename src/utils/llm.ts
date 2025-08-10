/**
 * LLM abstraction layer with multiple provider support and fallback
 * Supports OpenAI, Groq, Together, and local heuristic fallback
 */

import { GenerationOptions } from '../types.js';
import { config } from '../config.js';
import { llmCache } from './cache.js';

/**
 * Generate text using configured LLM provider
 */
export async function generate(prompt: string, options: GenerationOptions = {}): Promise<string> {
  const cacheKey = `llm:${config.model.provider}:${JSON.stringify({ prompt: prompt.slice(0, 100), options })}`;
  
  // Check cache first
  const cached = llmCache.get<string>(cacheKey);
  if (cached) {
    return cached;
  }

  let result: string;

  try {
    switch (config.model.provider) {
      case 'openai':
        result = await generateOpenAI(prompt, options);
        break;
      case 'groq':
        result = await generateGroq(prompt, options);
        break;
      case 'together':
        result = await generateTogether(prompt, options);
        break;
      case 'local':
      default:
        result = generateHeuristic(prompt, options);
        break;
    }

    // Cache successful results
    llmCache.set(cacheKey, result);
    return result;
  } catch (error) {
    console.warn(`LLM generation failed with ${config.model.provider}, falling back to heuristic:`, error);
    result = generateHeuristic(prompt, options);
    llmCache.set(cacheKey, result);
    return result;
  }
}

/**
 * OpenAI API integration
 */
async function generateOpenAI(prompt: string, options: GenerationOptions): Promise<string> {
  if (!config.model.openaiApiKey) {
    throw new Error('OpenAI API key not configured');
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${config.model.openaiApiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: options.model || 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: options.maxTokens || 600,
      temperature: options.temperature || 0.7
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

/**
 * Groq API integration
 */
async function generateGroq(prompt: string, options: GenerationOptions): Promise<string> {
  if (!config.model.groqApiKey) {
    throw new Error('Groq API key not configured');
  }

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${config.model.groqApiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: options.model || 'mixtral-8x7b-32768',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: options.maxTokens || 600,
      temperature: options.temperature || 0.7
    })
  });

  if (!response.ok) {
    throw new Error(`Groq API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

/**
 * Together API integration
 */
async function generateTogether(prompt: string, options: GenerationOptions): Promise<string> {
  if (!config.model.togetherApiKey) {
    throw new Error('Together API key not configured');
  }

  const response = await fetch('https://api.together.xyz/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${config.model.togetherApiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: options.model || 'meta-llama/Llama-2-7b-chat-hf',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: options.maxTokens || 600,
      temperature: options.temperature || 0.7
    })
  });

  if (!response.ok) {
    throw new Error(`Together API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

/**
 * Heuristic fallback generation (template-based)
 * Not real LLM generation, but provides structured output for testing
 */
function generateHeuristic(prompt: string, _options: GenerationOptions): string {
  const lowerPrompt = prompt.toLowerCase();

  // Skill extraction heuristic
  if (lowerPrompt.includes('extract') && lowerPrompt.includes('skills')) {
    return generateSkillExtractionFallback(prompt);
  }

  // Application pack heuristic
  if (lowerPrompt.includes('application pack') || lowerPrompt.includes('summary')) {
    return generateApplicationPackFallback(prompt);
  }

  // Gap plan heuristic
  if (lowerPrompt.includes('gap') && lowerPrompt.includes('skills')) {
    return generateGapPlanFallback(prompt);
  }

  // Generic fallback
  return generateGenericFallback(prompt);
}

/**
 * Skill extraction fallback
 */
function generateSkillExtractionFallback(prompt: string): string {
  // Extract potential skills from the prompt using simple patterns
  const skillPatterns = [
    /\b(python|javascript|typescript|java|go|rust|c\+\+|c#)\b/gi,
    /\b(react|vue|angular|svelte|node\.?js)\b/gi,
    /\b(aws|azure|gcp|docker|kubernetes|terraform)\b/gi,
    /\b(sql|postgresql|mysql|mongodb|redis)\b/gi,
    /\b(machine learning|ml|ai|data science|nlp)\b/gi
  ];

  const skills: string[] = [];
  const roles: string[] = [];

  for (const pattern of skillPatterns) {
    const matches = prompt.match(pattern);
    if (matches) {
      skills.push(...matches.map(m => m.toLowerCase()));
    }
  }

  // Infer roles based on skills
  if (skills.some(s => /react|vue|angular|frontend/i.test(s))) {
    roles.push('Frontend Engineer');
  }
  if (skills.some(s => /node|python|java|backend/i.test(s))) {
    roles.push('Backend Engineer');
  }
  if (skills.some(s => /ml|data|ai/i.test(s))) {
    roles.push('Data Scientist');
  }

  const seniority = /senior|lead|principal/i.test(prompt) ? 'Senior' : 
                   /junior|intern/i.test(prompt) ? 'Junior' : 'Mid';

  return JSON.stringify({
    skills: [...new Set(skills)].slice(0, 20).map(name => ({ name, category: 'Technical' })),
    roles: roles.length ? roles : ['Software Engineer'],
    seniority
  });
}

/**
 * Application pack fallback
 */
function generateApplicationPackFallback(prompt: string): string {
  return JSON.stringify({
    summary: "Experienced professional with strong technical background and proven track record of delivering high-quality solutions. Passionate about innovation and continuous learning with excellent problem-solving abilities.",
    pitch_30s: "Hi, I'm a skilled professional with expertise in modern technologies and a passion for building impactful solutions. I bring strong technical skills combined with excellent communication and teamwork abilities to drive projects forward.",
    cold_email: "Dear Hiring Manager,\n\nI'm excited about the opportunity to contribute to your team. With my background in technology and proven ability to deliver results, I believe I would be a valuable addition to your organization. I'd love to discuss how my skills align with your needs.\n\nBest regards",
    bullet_rewrites: [
      "• Delivered high-impact solutions that improved system performance and user experience",
      "• Collaborated with cross-functional teams to implement scalable architecture and best practices",
      "• Led technical initiatives that resulted in measurable improvements to product quality"
    ]
  });
}

/**
 * Gap plan fallback
 */
function generateGapPlanFallback(prompt: string): string {
  // Extract mentioned skills from prompt
  const mentionedSkills = prompt.match(/\b(python|javascript|react|aws|docker|kubernetes|sql)\b/gi) || [];
  
  const items = mentionedSkills.slice(0, 3).map(skill => ({
    name: skill,
    why_it_matters: `${skill} is a key technology in modern development and highly valued by employers.`,
    micro_learning_prompt: `Complete a 30-minute tutorial on ${skill} basics and practice with a simple example project.`
  }));

  return JSON.stringify({ items });
}

/**
 * Generic fallback
 */
function generateGenericFallback(prompt: string): string {
  const lines = prompt.split('\n').filter(l => l.trim());
  const sample = lines.slice(-5);
  
  return [
    "Generated response (heuristic fallback):",
    "",
    ...sample.map(line => `• ${line.slice(0, 100)}`)
  ].join('\n');
}

/**
 * Safe JSON extraction from LLM response
 */
export function extractJSON(text: string, fallback: any = {}): any {
  if (!text) {
    return fallback;
  }

  // Try to find JSON in the response
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]);
    return { ...fallback, ...parsed };
  } catch (error) {
    console.warn('Failed to parse JSON from LLM response:', error);
    return fallback;
  }
}

/**
 * Check if LLM provider is available
 */
export function isLLMAvailable(): boolean {
  switch (config.model.provider) {
    case 'openai':
      return !!config.model.openaiApiKey;
    case 'groq':
      return !!config.model.groqApiKey;
    case 'together':
      return !!config.model.togetherApiKey;
    case 'local':
    default:
      return true; // Heuristic fallback is always available
  }
}

/**
 * Get current provider info
 */
export function getProviderInfo(): { provider: string; available: boolean; hasApiKey: boolean } {
  const provider = config.model.provider;
  const available = isLLMAvailable();
  
  let hasApiKey = false;
  switch (provider) {
    case 'openai':
      hasApiKey = !!config.model.openaiApiKey;
      break;
    case 'groq':
      hasApiKey = !!config.model.groqApiKey;
      break;
    case 'together':
      hasApiKey = !!config.model.togetherApiKey;
      break;
    case 'local':
      hasApiKey = true;
      break;
  }

  return { provider, available, hasApiKey };
}