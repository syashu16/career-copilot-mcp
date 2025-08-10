/**
 * Skill gap analysis and learning recommendation service
 * Identifies missing skills and provides actionable micro-learning plans
 */

import { Profile, JobMatchScore, GapPlan, GapPlanItem, TelemetryEventType } from '../types.js';
import { generate, extractJSON, isLLMAvailable } from '../utils/llm.js';
import { record } from './telemetry.js';

// Skill importance weights for different roles
const SKILL_IMPORTANCE = {
  'python': { weight: 0.9, roles: ['Data Scientist', 'Backend Engineer', 'ML Engineer'] },
  'javascript': { weight: 0.9, roles: ['Frontend Engineer', 'Full Stack Engineer'] },
  'react': { weight: 0.8, roles: ['Frontend Engineer', 'Full Stack Engineer'] },
  'aws': { weight: 0.8, roles: ['DevOps Engineer', 'Backend Engineer', 'Full Stack Engineer'] },
  'docker': { weight: 0.7, roles: ['DevOps Engineer', 'Backend Engineer'] },
  'kubernetes': { weight: 0.7, roles: ['DevOps Engineer', 'SRE'] },
  'sql': { weight: 0.8, roles: ['Data Engineer', 'Backend Engineer', 'Data Scientist'] },
  'machine learning': { weight: 0.9, roles: ['ML Engineer', 'Data Scientist'] },
  'tensorflow': { weight: 0.8, roles: ['ML Engineer', 'Data Scientist'] },
  'node': { weight: 0.8, roles: ['Backend Engineer', 'Full Stack Engineer'] }
};

// Micro-learning templates for common skills
const LEARNING_TEMPLATES = {
  'python': {
    why_it_matters: 'Python is essential for backend development, data science, and automation, with high demand across tech roles.',
    micro_learning_prompt: 'Complete a 30-minute Python basics tutorial on Python.org, focusing on syntax, variables, and functions. Practice with 3 simple exercises.'
  },
  'javascript': {
    why_it_matters: 'JavaScript powers modern web development and is fundamental for frontend, backend, and full-stack roles.',
    micro_learning_prompt: 'Work through JavaScript fundamentals on MDN Web Docs for 30 minutes, covering variables, functions, and DOM manipulation.'
  },
  'react': {
    why_it_matters: 'React is the most popular frontend framework, essential for modern UI development and highly sought after by employers.',
    micro_learning_prompt: 'Follow the official React tutorial for 30 minutes, building a simple tic-tac-toe game to understand components and state.'
  },
  'aws': {
    why_it_matters: 'AWS dominates cloud computing with 32% market share, making cloud skills essential for scalable application development.',
    micro_learning_prompt: 'Explore AWS Free Tier and complete the "Getting Started with AWS" tutorial, focusing on EC2 and S3 basics.'
  },
  'docker': {
    why_it_matters: 'Docker enables consistent deployment environments and is fundamental to modern DevOps and microservices architecture.',
    micro_learning_prompt: 'Follow Docker\'s "Get Started" guide for 30 minutes, creating and running your first container with a simple application.'
  },
  'kubernetes': {
    why_it_matters: 'Kubernetes orchestrates containerized applications at scale, essential for cloud-native development and DevOps roles.',
    micro_learning_prompt: 'Complete the Kubernetes basics tutorial on kubernetes.io, focusing on pods, services, and deployments concepts.'
  },
  'sql': {
    why_it_matters: 'SQL is fundamental for data manipulation and analysis, required in most technical roles that work with databases.',
    micro_learning_prompt: 'Practice SQL basics on SQLBolt or W3Schools for 30 minutes, covering SELECT, INSERT, UPDATE, and JOIN operations.'
  },
  'machine learning': {
    why_it_matters: 'ML skills are increasingly valuable across industries, with AI/ML engineers commanding high salaries and growth opportunities.',
    micro_learning_prompt: 'Watch Andrew Ng\'s ML course introduction and complete the first hands-on exercise using scikit-learn for 30 minutes.'
  },
  'tensorflow': {
    why_it_matters: 'TensorFlow is Google\'s leading ML framework, essential for deep learning and AI model development.',
    micro_learning_prompt: 'Complete TensorFlow\'s "Hello World" tutorial, building a simple neural network to classify handwritten digits.'
  },
  'node': {
    why_it_matters: 'Node.js enables JavaScript on the server, essential for full-stack development and building scalable backend services.',
    micro_learning_prompt: 'Follow Node.js getting started guide for 30 minutes, creating a simple HTTP server and understanding npm basics.'
  }
};

// Time estimates for different skill categories (in hours)
const TIME_ESTIMATES = {
  'Programming Language': { beginner: 40, intermediate: 20, advanced: 10 },
  'Framework': { beginner: 20, intermediate: 10, advanced: 5 },
  'Tool': { beginner: 10, intermediate: 5, advanced: 2 },
  'Concept': { beginner: 15, intermediate: 8, advanced: 3 }
};

export class GapAnalyzer {
  /**
   * Analyze skill gaps and generate learning plan
   */
  async analyzeGaps(profile: Profile, job: JobMatchScore): Promise<GapPlan> {
    const startTime = Date.now();
    
    try {
      // Get gap skills from job matching
      const gapSkills = job.gap_skills || [];
      
      if (gapSkills.length === 0) {
        return this.generateNoGapPlan(profile, job);
      }

      // Prioritize gaps by importance
      const prioritizedGaps = this.prioritizeGaps(gapSkills, profile, job);
      
      // Generate learning recommendations
      const gapItems = await this.generateGapItems(prioritizedGaps, profile, job);
      
      // Record telemetry
      const processingTime = Date.now() - startTime;
      record({
        ts: new Date().toISOString(),
        event: TelemetryEventType.GAP_PLAN,
        profile_id: profile.id,
        job_id: job.job_id,
        meta: {
          gap_skills_count: gapSkills.length,
          prioritized_gaps: prioritizedGaps.length,
          processing_time_ms: processingTime,
          used_llm: isLLMAvailable(),
          gap_skills: gapSkills
        }
      });

      return { items: gapItems };
    } catch (error) {
      console.error('Gap analysis failed:', error);
      
      // Return fallback plan
      return this.generateFallbackPlan(job.gap_skills || []);
    }
  }

  /**
   * Prioritize gap skills by importance and relevance
   */
  private prioritizeGaps(gapSkills: string[], profile: Profile, job: JobMatchScore): string[] {
    const skillScores = gapSkills.map(skill => {
      const skillLower = skill.toLowerCase();
      let score = 0.5; // Base score
      
      // Check skill importance
      const importance = SKILL_IMPORTANCE[skillLower];
      if (importance) {
        score += importance.weight * 0.3;
        
        // Bonus if skill is relevant to profile roles
        const roleMatch = profile.roles.some(role => 
          importance.roles.some(importantRole => 
            role.toLowerCase().includes(importantRole.toLowerCase())
          )
        );
        if (roleMatch) {
          score += 0.2;
        }
      }
      
      // Check if skill appears in job title (higher priority)
      if (job.title.toLowerCase().includes(skillLower)) {
        score += 0.3;
      }
      
      // Check frequency in job description
      const descriptionLower = job.description.toLowerCase();
      const mentions = (descriptionLower.match(new RegExp(skillLower, 'g')) || []).length;
      score += Math.min(mentions * 0.1, 0.2);
      
      return { skill, score };
    });
    
    // Sort by score and return top 3
    return skillScores
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(item => item.skill);
  }

  /**
   * Generate gap plan items
   */
  private async generateGapItems(gapSkills: string[], profile: Profile, job: JobMatchScore): Promise<GapPlanItem[]> {
    const items: GapPlanItem[] = [];
    
    for (const skill of gapSkills) {
      const item = await this.generateGapItem(skill, profile, job);
      items.push(item);
    }
    
    return items;
  }

  /**
   * Generate a single gap plan item
   */
  private async generateGapItem(skill: string, profile: Profile, job: JobMatchScore): Promise<GapPlanItem> {
    const skillLower = skill.toLowerCase();
    
    // Check if we have a template
    const template = LEARNING_TEMPLATES[skillLower];
    
    if (template && !isLLMAvailable()) {
      return {
        name: skill,
        why_it_matters: template.why_it_matters,
        micro_learning_prompt: template.micro_learning_prompt,
        estimated_time_minutes: 30
      };
    }
    
    // Use LLM for custom generation
    if (isLLMAvailable()) {
      try {
        const llmItem = await this.generateLLMGapItem(skill, profile, job);
        return llmItem;
      } catch (error) {
        console.warn(`LLM gap item generation failed for ${skill}, using template:`, error);
      }
    }
    
    // Fallback to template or generic
    if (template) {
      return {
        name: skill,
        why_it_matters: template.why_it_matters,
        micro_learning_prompt: template.micro_learning_prompt,
        estimated_time_minutes: 30
      };
    }
    
    // Generic fallback
    return this.generateGenericGapItem(skill, job);
  }

  /**
   * Generate gap item using LLM
   */
  private async generateLLMGapItem(skill: string, profile: Profile, job: JobMatchScore): Promise<GapPlanItem> {
    const prompt = `Create a learning recommendation for this missing skill.

CANDIDATE PROFILE:
Current Skills: ${profile.skills.map(s => s.name).join(', ')}
Target Roles: ${profile.roles.join(', ')}
Seniority: ${profile.seniority || 'Mid'}

TARGET JOB:
Title: ${job.title}
Company: ${job.company}

MISSING SKILL: ${skill}

Generate a learning plan with:
1. why_it_matters: One sentence explaining why this skill is important for the role/career (focus on practical value)
2. micro_learning_prompt: A specific 30-minute learning activity they can do right now (be actionable and specific)

Return JSON:
{
  "why_it_matters": "explanation here",
  "micro_learning_prompt": "specific 30-minute action here"
}`;

    const response = await generate(prompt, { maxTokens: 300, temperature: 0.7 });
    const parsed = extractJSON(response, {});
    
    if (parsed.why_it_matters && parsed.micro_learning_prompt) {
      return {
        name: skill,
        why_it_matters: parsed.why_it_matters,
        micro_learning_prompt: parsed.micro_learning_prompt,
        estimated_time_minutes: 30
      };
    }
    
    throw new Error('Invalid LLM response format');
  }

  /**
   * Generate generic gap item
   */
  private generateGenericGapItem(skill: string, job: JobMatchScore): GapPlanItem {
    return {
      name: skill,
      why_it_matters: `${skill} is a key requirement for the ${job.title} role and will strengthen your technical profile.`,
      micro_learning_prompt: `Spend 30 minutes researching ${skill} fundamentals through official documentation, tutorials, or online courses. Focus on understanding core concepts and practical applications.`,
      estimated_time_minutes: 30
    };
  }

  /**
   * Generate plan when no gaps exist
   */
  private generateNoGapPlan(profile: Profile, job: JobMatchScore): GapPlan {
    // Suggest advanced skills for growth
    const advancedSkills = this.suggestAdvancedSkills(profile, job);
    
    const items: GapPlanItem[] = advancedSkills.map(skill => ({
      name: skill,
      why_it_matters: `${skill} represents an advanced skill that can differentiate you and accelerate career growth.`,
      micro_learning_prompt: `Explore ${skill} advanced concepts for 30 minutes to expand your expertise and stay ahead of industry trends.`,
      estimated_time_minutes: 30
    }));

    return { items };
  }

  /**
   * Suggest advanced skills for career growth
   */
  private suggestAdvancedSkills(profile: Profile, job: JobMatchScore): string[] {
    const currentSkills = profile.skills.map(s => s.name.toLowerCase());
    const primaryRole = profile.roles[0]?.toLowerCase() || '';
    
    const suggestions: string[] = [];
    
    // Role-based advanced skill suggestions
    if (primaryRole.includes('frontend') || primaryRole.includes('full stack')) {
      if (!currentSkills.includes('typescript')) suggestions.push('TypeScript');
      if (!currentSkills.includes('graphql')) suggestions.push('GraphQL');
      if (!currentSkills.includes('webpack')) suggestions.push('Webpack');
    }
    
    if (primaryRole.includes('backend') || primaryRole.includes('full stack')) {
      if (!currentSkills.includes('microservices')) suggestions.push('Microservices');
      if (!currentSkills.includes('redis')) suggestions.push('Redis');
      if (!currentSkills.includes('elasticsearch')) suggestions.push('Elasticsearch');
    }
    
    if (primaryRole.includes('data') || primaryRole.includes('ml')) {
      if (!currentSkills.includes('spark')) suggestions.push('Apache Spark');
      if (!currentSkills.includes('airflow')) suggestions.push('Apache Airflow');
      if (!currentSkills.includes('mlops')) suggestions.push('MLOps');
    }
    
    // General advanced skills
    if (!currentSkills.includes('system design')) suggestions.push('System Design');
    if (!currentSkills.includes('security')) suggestions.push('Security Best Practices');
    
    return suggestions.slice(0, 3);
  }

  /**
   * Generate fallback plan
   */
  private generateFallbackPlan(gapSkills: string[]): GapPlan {
    const items = gapSkills.slice(0, 3).map(skill => 
      this.generateGenericGapItem(skill, {
        title: 'Target Role',
        company: 'Target Company'
      } as JobMatchScore)
    );

    return { items };
  }

  /**
   * Estimate learning time for a skill
   */
  estimateLearningTime(skill: string, currentLevel: 'beginner' | 'intermediate' | 'advanced' = 'beginner'): number {
    const skillLower = skill.toLowerCase();
    
    // Categorize skill type
    let category = 'Tool';
    
    if (['python', 'javascript', 'java', 'go', 'rust'].some(lang => skillLower.includes(lang))) {
      category = 'Programming Language';
    } else if (['react', 'angular', 'vue', 'django', 'spring'].some(fw => skillLower.includes(fw))) {
      category = 'Framework';
    } else if (['machine learning', 'system design', 'algorithms'].some(concept => skillLower.includes(concept))) {
      category = 'Concept';
    }
    
    const estimates = TIME_ESTIMATES[category as keyof typeof TIME_ESTIMATES];
    return estimates[currentLevel];
  }

  /**
   * Get gap analysis statistics
   */
  getGapAnalysisStats(): {
    templateCount: number;
    skillImportanceCount: number;
    timeEstimateCategories: number;
  } {
    return {
      templateCount: Object.keys(LEARNING_TEMPLATES).length,
      skillImportanceCount: Object.keys(SKILL_IMPORTANCE).length,
      timeEstimateCategories: Object.keys(TIME_ESTIMATES).length
    };
  }

  /**
   * Validate gap plan quality
   */
  validateGapPlan(plan: GapPlan): { valid: boolean; issues: string[] } {
    const issues: string[] = [];
    
    if (!plan.items || plan.items.length === 0) {
      issues.push('Gap plan has no items');
    }
    
    for (const item of plan.items) {
      if (!item.name || item.name.trim().length === 0) {
        issues.push('Gap item missing name');
      }
      
      if (!item.why_it_matters || item.why_it_matters.length < 20) {
        issues.push('Gap item explanation too short');
      }
      
      if (!item.micro_learning_prompt || item.micro_learning_prompt.length < 30) {
        issues.push('Learning prompt too short');
      }
      
      if (item.estimated_time_minutes && (item.estimated_time_minutes < 5 || item.estimated_time_minutes > 120)) {
        issues.push('Invalid time estimate');
      }
    }
    
    return {
      valid: issues.length === 0,
      issues
    };
  }

  /**
   * Get personalized skill recommendations based on career trajectory
   */
  getCareerGrowthRecommendations(profile: Profile): GapPlanItem[] {
    const currentSkills = profile.skills.map(s => s.name.toLowerCase());
    const primaryRole = profile.roles[0]?.toLowerCase() || '';
    const seniority = profile.seniority?.toLowerCase() || 'mid';
    
    const recommendations: GapPlanItem[] = [];
    
    // Leadership skills for senior+ roles
    if (seniority.includes('senior') || seniority.includes('lead')) {
      if (!currentSkills.some(s => s.includes('leadership') || s.includes('management'))) {
        recommendations.push({
          name: 'Technical Leadership',
          why_it_matters: 'Technical leadership skills are essential for senior roles and career advancement into management positions.',
          micro_learning_prompt: 'Read "The Manager\'s Path" first chapter and reflect on leadership experiences in your current role for 30 minutes.',
          estimated_time_minutes: 30
        });
      }
    }
    
    // System design for all senior engineers
    if (!currentSkills.includes('system design') && !primaryRole.includes('junior')) {
      recommendations.push({
        name: 'System Design',
        why_it_matters: 'System design skills are crucial for senior engineering roles and technical interviews at top companies.',
        micro_learning_prompt: 'Study a system design case study (e.g., designing a URL shortener) and practice explaining the architecture.',
        estimated_time_minutes: 30
      });
    }
    
    return recommendations.slice(0, 2);
  }
}

// Global gap analyzer instance
export const gapAnalyzer = new GapAnalyzer();