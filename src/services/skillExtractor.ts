/**
 * Skill extraction engine
 * Analyzes resume text to identify skills, roles, and seniority using heuristics + optional LLM
 */

import { Profile, Skill, SkillExtractionResult, SkillCategory, SeniorityLevel, TelemetryEventType } from '../types.js';
import { generate, extractJSON, isLLMAvailable } from '../utils/llm.js';
import { extractWords, normalizeText } from '../utils/strings.js';
import { config } from '../config.js';
import { record } from './telemetry.js';

// Comprehensive skill patterns with categories
const SKILL_PATTERNS = [
  // Programming Languages
  { 
    pattern: /\b(python|javascript|typescript|java|c\+\+|c#|go|rust|php|ruby|swift|kotlin|scala|r|matlab|perl|shell|bash|powershell)\b/gi,
    category: SkillCategory.PROGRAMMING,
    weight: 0.9
  },
  
  // Frontend Technologies
  {
    pattern: /\b(react|vue\.?js|angular|svelte|ember|backbone|jquery|html5?|css3?|sass|scss|less|tailwind|bootstrap|material-ui|chakra)\b/gi,
    category: SkillCategory.FRONTEND,
    weight: 0.8
  },
  
  // Backend Technologies
  {
    pattern: /\b(node\.?js|express|fastapi|django|flask|spring|laravel|rails|asp\.net|gin|fiber|actix)\b/gi,
    category: SkillCategory.BACKEND,
    weight: 0.8
  },
  
  // Infrastructure & DevOps
  {
    pattern: /\b(aws|azure|gcp|google cloud|docker|kubernetes|k8s|terraform|ansible|jenkins|gitlab|github actions|circleci|nginx|apache|linux|ubuntu|centos)\b/gi,
    category: SkillCategory.INFRASTRUCTURE,
    weight: 0.8
  },
  
  // Databases
  {
    pattern: /\b(postgresql|postgres|mysql|mongodb|redis|elasticsearch|cassandra|dynamodb|sqlite|oracle|sql server|neo4j)\b/gi,
    category: SkillCategory.DATA,
    weight: 0.7
  },
  
  // Machine Learning & AI
  {
    pattern: /\b(machine learning|ml|artificial intelligence|ai|deep learning|neural networks|tensorflow|pytorch|scikit-learn|pandas|numpy|jupyter|nlp|computer vision|opencv)\b/gi,
    category: SkillCategory.ML_AI,
    weight: 0.9
  },
  
  // Design & UX
  {
    pattern: /\b(figma|sketch|adobe xd|photoshop|illustrator|ui\/ux|user experience|user interface|wireframing|prototyping)\b/gi,
    category: SkillCategory.DESIGN,
    weight: 0.7
  },
  
  // Management & Leadership
  {
    pattern: /\b(project management|team lead|scrum master|agile|kanban|jira|confluence|leadership|mentoring|stakeholder management)\b/gi,
    category: SkillCategory.MANAGEMENT,
    weight: 0.6
  },
  
  // Communication & Soft Skills
  {
    pattern: /\b(communication|presentation|documentation|technical writing|public speaking|collaboration|problem solving)\b/gi,
    category: SkillCategory.COMMUNICATION,
    weight: 0.5
  }
];

// Role inference patterns
const ROLE_PATTERNS = [
  {
    pattern: /\b(frontend|front-end|ui|user interface)\b/gi,
    roles: ['Frontend Engineer', 'UI Developer']
  },
  {
    pattern: /\b(backend|back-end|server|api)\b/gi,
    roles: ['Backend Engineer', 'API Developer']
  },
  {
    pattern: /\b(full[- ]?stack|fullstack)\b/gi,
    roles: ['Full Stack Engineer']
  },
  {
    pattern: /\b(data scientist|data science|machine learning engineer|ml engineer)\b/gi,
    roles: ['Data Scientist', 'ML Engineer']
  },
  {
    pattern: /\b(data engineer|data engineering|etl|data pipeline)\b/gi,
    roles: ['Data Engineer']
  },
  {
    pattern: /\b(devops|site reliability|sre|infrastructure)\b/gi,
    roles: ['DevOps Engineer', 'SRE']
  },
  {
    pattern: /\b(mobile|ios|android|react native|flutter)\b/gi,
    roles: ['Mobile Developer']
  },
  {
    pattern: /\b(product manager|pm|product owner)\b/gi,
    roles: ['Product Manager']
  },
  {
    pattern: /\b(designer|ux|ui\/ux|user experience)\b/gi,
    roles: ['UX Designer', 'Product Designer']
  },
  {
    pattern: /\b(security|cybersecurity|infosec)\b/gi,
    roles: ['Security Engineer']
  }
];

// Seniority detection patterns
const SENIORITY_PATTERNS = [
  {
    pattern: /\b(intern|internship|student|entry[- ]?level|junior|jr\.?)\b/gi,
    level: SeniorityLevel.JUNIOR
  },
  {
    pattern: /\b(senior|sr\.?|lead|staff|principal|architect)\b/gi,
    level: SeniorityLevel.SENIOR
  },
  {
    pattern: /\b(manager|director|vp|vice president|head of|chief)\b/gi,
    level: SeniorityLevel.LEAD
  }
];

// Skill synonyms and normalizations
const SKILL_SYNONYMS: Record<string, string> = {
  'js': 'javascript',
  'ts': 'typescript',
  'py': 'python',
  'k8s': 'kubernetes',
  'postgres': 'postgresql',
  'mongo': 'mongodb',
  'tf': 'tensorflow',
  'sklearn': 'scikit-learn',
  'cv': 'computer vision',
  'nlp': 'natural language processing',
  'ml': 'machine learning',
  'ai': 'artificial intelligence'
};

export class SkillExtractor {
  /**
   * Extract skills from a profile using heuristics + optional LLM enhancement
   */
  async extractSkills(profile: Profile): Promise<SkillExtractionResult> {
    const startTime = Date.now();
    
    try {
      // Start with heuristic extraction
      const heuristicResult = this.extractSkillsHeuristic(profile);
      
      // Enhance with LLM if available
      let finalResult = heuristicResult;
      if (isLLMAvailable() && config.model.provider !== 'local') {
        try {
          const llmResult = await this.extractSkillsLLM(profile);
          finalResult = this.mergeExtractionResults(heuristicResult, llmResult);
        } catch (error) {
          console.warn('LLM skill extraction failed, using heuristic result:', error);
        }
      }
      
      // Post-process and validate
      finalResult = this.postProcessResult(finalResult);
      
      // Record telemetry
      const processingTime = Date.now() - startTime;
      record({
        ts: new Date().toISOString(),
        event: TelemetryEventType.SKILLS_EXTRACTED,
        profile_id: profile.id,
        meta: {
          skills_count: finalResult.skills.length,
          roles_count: finalResult.inferred_roles.length,
          seniority: finalResult.seniority_level,
          processing_time_ms: processingTime,
          used_llm: isLLMAvailable() && config.model.provider !== 'local',
          skills: finalResult.skills.map(s => s.name) // For analytics
        }
      });
      
      return finalResult;
    } catch (error) {
      console.error('Skill extraction failed:', error);
      
      // Return minimal fallback result
      return {
        skills: [],
        inferred_roles: ['Software Engineer'],
        seniority_level: SeniorityLevel.MID
      };
    }
  }

  /**
   * Heuristic skill extraction using pattern matching
   */
  private extractSkillsHeuristic(profile: Profile): SkillExtractionResult {
    const text = profile.redacted || profile.raw;
    const normalizedText = normalizeText(text);
    
    const skills: Skill[] = [];
    const rolesSet = new Set<string>();
    let detectedSeniority = SeniorityLevel.MID;
    
    // Extract skills using patterns
    for (const { pattern, category, weight } of SKILL_PATTERNS) {
      const matches = normalizedText.match(pattern);
      if (matches) {
        for (const match of matches) {
          const skillName = this.normalizeSkillName(match.toLowerCase());
          
          // Avoid duplicates
          if (!skills.some(s => s.name.toLowerCase() === skillName)) {
            // Find evidence snippet
            const evidenceMatch = text.match(new RegExp(`.{0,50}\\b${match}\\b.{0,50}`, 'i'));
            const evidence = evidenceMatch ? evidenceMatch[0].trim() : '';
            
            skills.push({
              name: skillName,
              category,
              weight,
              evidence_snippet: evidence
            });
          }
        }
      }
    }
    
    // Infer roles
    for (const { pattern, roles } of ROLE_PATTERNS) {
      if (pattern.test(normalizedText)) {
        roles.forEach(role => rolesSet.add(role));
      }
    }
    
    // Detect seniority
    for (const { pattern, level } of SENIORITY_PATTERNS) {
      if (pattern.test(normalizedText)) {
        detectedSeniority = level;
        break; // Use first match
      }
    }
    
    // Fallback role inference based on skills
    if (rolesSet.size === 0) {
      rolesSet.add(this.inferRoleFromSkills(skills));
    }
    
    return {
      skills: skills.slice(0, config.limits.maxSkillsPerProfile),
      inferred_roles: Array.from(rolesSet),
      seniority_level: detectedSeniority
    };
  }

  /**
   * LLM-enhanced skill extraction
   */
  private async extractSkillsLLM(profile: Profile): Promise<SkillExtractionResult> {
    const text = (profile.redacted || profile.raw).slice(0, 6000); // Limit for LLM
    
    const prompt = `Extract technical skills, inferred roles, and seniority level from this resume.

Resume text:
${text}

Return JSON with this exact structure:
{
  "skills": [{"name": "skill_name", "category": "category", "weight": 0.8}],
  "inferred_roles": ["role1", "role2"],
  "seniority_level": "Junior|Mid|Senior|Lead"
}

Focus on:
- Technical skills (programming languages, frameworks, tools)
- Relevant soft skills
- Categorize skills appropriately
- Infer 1-3 most likely roles
- Determine seniority from experience level and job titles

JSON only:`;

    const response = await generate(prompt, { maxTokens: 800, temperature: 0.3 });
    
    const fallback: SkillExtractionResult = {
      skills: [],
      inferred_roles: ['Software Engineer'],
      seniority_level: SeniorityLevel.MID
    };
    
    return extractJSON(response, fallback);
  }

  /**
   * Merge heuristic and LLM results
   */
  private mergeExtractionResults(
    heuristic: SkillExtractionResult, 
    llm: SkillExtractionResult
  ): SkillExtractionResult {
    const mergedSkills = new Map<string, Skill>();
    
    // Add heuristic skills (higher confidence)
    for (const skill of heuristic.skills) {
      mergedSkills.set(skill.name.toLowerCase(), skill);
    }
    
    // Add LLM skills if not already present
    for (const skill of llm.skills) {
      const key = skill.name.toLowerCase();
      if (!mergedSkills.has(key)) {
        mergedSkills.set(key, {
          ...skill,
          weight: (skill.weight || 0.5) * 0.8 // Slightly lower confidence for LLM-only skills
        });
      }
    }
    
    // Merge roles
    const allRoles = new Set([...heuristic.inferred_roles, ...llm.inferred_roles]);
    
    // Use LLM seniority if it seems more specific
    const seniority = llm.seniority_level !== SeniorityLevel.MID 
      ? llm.seniority_level 
      : heuristic.seniority_level;
    
    return {
      skills: Array.from(mergedSkills.values()).slice(0, config.limits.maxSkillsPerProfile),
      inferred_roles: Array.from(allRoles).slice(0, 5),
      seniority_level: seniority
    };
  }

  /**
   * Post-process extraction results
   */
  private postProcessResult(result: SkillExtractionResult): SkillExtractionResult {
    // Normalize and deduplicate skills
    const skillMap = new Map<string, Skill>();
    
    for (const skill of result.skills) {
      const normalizedName = this.normalizeSkillName(skill.name);
      const key = normalizedName.toLowerCase();
      
      if (!skillMap.has(key)) {
        skillMap.set(key, {
          ...skill,
          name: normalizedName
        });
      }
    }
    
    // Sort skills by weight (descending)
    const sortedSkills = Array.from(skillMap.values())
      .sort((a, b) => (b.weight || 0) - (a.weight || 0));
    
    // Ensure we have at least one role
    const roles = result.inferred_roles.length > 0 
      ? result.inferred_roles 
      : ['Software Engineer'];
    
    return {
      skills: sortedSkills,
      inferred_roles: roles,
      seniority_level: result.seniority_level
    };
  }

  /**
   * Normalize skill names using synonyms
   */
  private normalizeSkillName(skillName: string): string {
    const normalized = skillName.toLowerCase().trim();
    return SKILL_SYNONYMS[normalized] || normalized;
  }

  /**
   * Infer primary role from skill set
   */
  private inferRoleFromSkills(skills: Skill[]): string {
    const skillNames = skills.map(s => s.name.toLowerCase());
    
    // Count skills by category
    const categoryCounts = new Map<SkillCategory, number>();
    
    for (const skill of skills) {
      if (skill.category) {
        const current = categoryCounts.get(skill.category) || 0;
        categoryCounts.set(skill.category, current + 1);
      }
    }
    
    // Determine primary role based on dominant category
    const dominantCategory = Array.from(categoryCounts.entries())
      .sort(([, a], [, b]) => b - a)[0]?.[0];
    
    switch (dominantCategory) {
      case SkillCategory.FRONTEND:
        return 'Frontend Engineer';
      case SkillCategory.BACKEND:
        return 'Backend Engineer';
      case SkillCategory.ML_AI:
        return 'ML Engineer';
      case SkillCategory.DATA:
        return 'Data Engineer';
      case SkillCategory.INFRASTRUCTURE:
        return 'DevOps Engineer';
      case SkillCategory.DESIGN:
        return 'Product Designer';
      case SkillCategory.MANAGEMENT:
        return 'Engineering Manager';
      default:
        // Check for full-stack indicators
        const hasFrontend = skillNames.some(s => /react|vue|angular|frontend/i.test(s));
        const hasBackend = skillNames.some(s => /node|python|java|backend|api/i.test(s));
        
        if (hasFrontend && hasBackend) {
          return 'Full Stack Engineer';
        }
        
        return 'Software Engineer';
    }
  }

  /**
   * Get skill extraction statistics
   */
  getExtractionStats(): {
    totalPatterns: number;
    categoryCounts: Record<string, number>;
    synonymsCount: number;
  } {
    const categoryCounts: Record<string, number> = {};
    
    for (const { category } of SKILL_PATTERNS) {
      categoryCounts[category] = (categoryCounts[category] || 0) + 1;
    }
    
    return {
      totalPatterns: SKILL_PATTERNS.length,
      categoryCounts,
      synonymsCount: Object.keys(SKILL_SYNONYMS).length
    };
  }

  /**
   * Validate extracted skills
   */
  validateSkills(skills: Skill[]): { valid: boolean; issues: string[] } {
    const issues: string[] = [];
    
    if (skills.length === 0) {
      issues.push('No skills extracted');
    }
    
    if (skills.length > config.limits.maxSkillsPerProfile) {
      issues.push(`Too many skills: ${skills.length} > ${config.limits.maxSkillsPerProfile}`);
    }
    
    for (const skill of skills) {
      if (!skill.name || skill.name.trim().length === 0) {
        issues.push('Empty skill name found');
      }
      
      if (skill.weight && (skill.weight < 0 || skill.weight > 1)) {
        issues.push(`Invalid skill weight: ${skill.weight}`);
      }
    }
    
    return {
      valid: issues.length === 0,
      issues
    };
  }
}

// Global skill extractor instance
export const skillExtractor = new SkillExtractor();