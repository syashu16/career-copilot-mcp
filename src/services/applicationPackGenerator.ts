/**
 * Application pack generation service
 * Creates tailored application materials using LLM with structured fallbacks
 */

import { Profile, JobMatchScore, ApplicationPack, TelemetryEventType } from '../types.js';
import { generate, extractJSON, isLLMAvailable } from '../utils/llm.js';
import { truncate, wordCount } from '../utils/strings.js';
import { record } from './telemetry.js';

// Template prompts for different application components
const PROMPTS = {
  summary: `Create a professional 3-sentence summary for this candidate applying to the target job.

CANDIDATE PROFILE:
Skills: {skills}
Roles: {roles}
Seniority: {seniority}

TARGET JOB:
Title: {jobTitle}
Company: {company}
Description: {jobDescription}

Write a compelling summary that:
1. Highlights relevant experience and skills
2. Shows alignment with the job requirements
3. Demonstrates value proposition

Return only the 3-sentence summary, no additional text.`,

  pitch: `Create a conversational 30-second elevator pitch for this candidate.

CANDIDATE PROFILE:
Skills: {skills}
Roles: {roles}
Seniority: {seniority}

TARGET JOB:
Title: {jobTitle}
Company: {company}

Write a natural, spoken-style pitch that:
1. Introduces the candidate professionally
2. Highlights key relevant skills
3. Expresses genuine interest in the role
4. Can be delivered in 30 seconds (approximately 75-90 words)

Return only the pitch text, no additional formatting.`,

  coldEmail: `Write a professional cold outreach email to a hiring manager.

CANDIDATE PROFILE:
Skills: {skills}
Roles: {roles}
Seniority: {seniority}

TARGET JOB:
Title: {jobTitle}
Company: {company}
Description: {jobDescription}

Write an email that:
1. Has a compelling subject line
2. Briefly introduces the candidate
3. Shows specific interest in the company/role
4. Highlights relevant qualifications
5. Includes a clear call-to-action
6. Is professional but personable
7. Is 150-170 words maximum

Format as:
Subject: [subject line]

[email body]`,

  bulletRewrites: `Rewrite resume bullet points to better align with this target job.

CANDIDATE PROFILE:
Skills: {skills}
Experience Context: {experienceContext}

TARGET JOB:
Title: {jobTitle}
Company: {company}
Key Requirements: {keyRequirements}

Rewrite up to 3 bullet points that:
1. Use action verbs and quantified results
2. Align with job requirements
3. Demonstrate relevant impact
4. Follow the format: "Action verb + what you did + quantified result/impact"

Return as JSON array:
["• Bullet point 1", "• Bullet point 2", "• Bullet point 3"]`
};

// Fallback templates when LLM is unavailable
const FALLBACK_TEMPLATES = {
  summary: (profile: Profile, job: JobMatchScore): string => {
    const primarySkills = profile.skills.slice(0, 3).map(s => s.name).join(', ');
    const seniority = profile.seniority || 'experienced';
    
    return `${seniority} professional with expertise in ${primarySkills} and a proven track record of delivering high-quality solutions. Passionate about ${job.title.toLowerCase()} opportunities and experienced in building scalable, maintainable systems. Excited to contribute technical skills and collaborative approach to drive innovation at ${job.company}.`;
  },

  pitch: (profile: Profile, job: JobMatchScore): string => {
    const topSkill = profile.skills[0]?.name || 'software development';
    const seniority = profile.seniority || 'experienced';
    
    return `Hi, I'm a ${seniority} ${profile.roles[0] || 'software engineer'} with strong expertise in ${topSkill} and related technologies. I'm passionate about building impactful solutions and have experience working with cross-functional teams to deliver results. I'm particularly interested in the ${job.title} role at ${job.company} because it aligns perfectly with my background and career goals. I'd love to discuss how my skills can contribute to your team's success.`;
  },

  coldEmail: (profile: Profile, job: JobMatchScore): string => {
    const primarySkills = profile.skills.slice(0, 2).map(s => s.name).join(' and ');
    
    return `Subject: ${profile.seniority || 'Experienced'} ${profile.roles[0] || 'Engineer'} interested in ${job.title} role

Dear Hiring Manager,

I hope this email finds you well. I'm reaching out regarding the ${job.title} position at ${job.company}. With my background in ${primarySkills} and experience in ${profile.roles[0] || 'software development'}, I believe I would be a strong addition to your team.

I'm particularly drawn to ${job.company} because of your commitment to innovation and technical excellence. My experience aligns well with your requirements, and I'm excited about the opportunity to contribute to your continued success.

I would welcome the chance to discuss how my skills and enthusiasm can benefit your team. Thank you for your time and consideration.

Best regards,
[Your name]`;
  },

  bulletRewrites: (profile: Profile, job: JobMatchScore): string[] => {
    const skills = profile.skills.slice(0, 3);
    
    return [
      `• Developed and maintained scalable applications using ${skills[0]?.name || 'modern technologies'}, resulting in improved system performance and user experience`,
      `• Collaborated with cross-functional teams to deliver high-quality solutions, contributing to successful project completion and stakeholder satisfaction`,
      `• Implemented best practices and code optimization techniques, leading to reduced technical debt and enhanced maintainability`
    ];
  }
};

export class ApplicationPackGenerator {
  /**
   * Generate complete application pack for a job
   */
  async generateApplicationPack(profile: Profile, job: JobMatchScore): Promise<ApplicationPack> {
    const startTime = Date.now();
    
    try {
      // Generate each component
      const [summary, pitch, coldEmail, bulletRewrites] = await Promise.all([
        this.generateSummary(profile, job),
        this.generatePitch(profile, job),
        this.generateColdEmail(profile, job),
        this.generateBulletRewrites(profile, job)
      ]);

      const pack: ApplicationPack = {
        summary,
        pitch_30s: pitch,
        cold_email: coldEmail,
        bullet_rewrites: bulletRewrites
      };

      // Record telemetry
      const processingTime = Date.now() - startTime;
      record({
        ts: new Date().toISOString(),
        event: TelemetryEventType.APPLICATION_PACK,
        profile_id: profile.id,
        job_id: job.job_id,
        meta: {
          processing_time_ms: processingTime,
          used_llm: isLLMAvailable(),
          summary_length: summary.length,
          pitch_word_count: wordCount(pitch),
          email_length: coldEmail.length,
          bullet_count: bulletRewrites.length
        }
      });

      return pack;
    } catch (error) {
      console.error('Application pack generation failed:', error);
      
      // Return fallback pack
      return this.generateFallbackPack(profile, job);
    }
  }

  /**
   * Generate professional summary
   */
  private async generateSummary(profile: Profile, job: JobMatchScore): Promise<string> {
    if (!isLLMAvailable()) {
      return FALLBACK_TEMPLATES.summary(profile, job);
    }

    try {
      const prompt = this.fillTemplate(PROMPTS.summary, profile, job);
      const response = await generate(prompt, { maxTokens: 200, temperature: 0.7 });
      
      // Clean and validate response
      const summary = response.trim();
      
      if (summary.length < 50 || summary.length > 500) {
        throw new Error('Summary length out of bounds');
      }

      return summary;
    } catch (error) {
      console.warn('LLM summary generation failed, using fallback:', error);
      return FALLBACK_TEMPLATES.summary(profile, job);
    }
  }

  /**
   * Generate 30-second pitch
   */
  private async generatePitch(profile: Profile, job: JobMatchScore): Promise<string> {
    if (!isLLMAvailable()) {
      return FALLBACK_TEMPLATES.pitch(profile, job);
    }

    try {
      const prompt = this.fillTemplate(PROMPTS.pitch, profile, job);
      const response = await generate(prompt, { maxTokens: 150, temperature: 0.8 });
      
      const pitch = response.trim();
      const words = wordCount(pitch);
      
      // Validate word count (30 seconds ≈ 75-90 words)
      if (words < 50 || words > 120) {
        throw new Error(`Pitch word count out of range: ${words}`);
      }

      return pitch;
    } catch (error) {
      console.warn('LLM pitch generation failed, using fallback:', error);
      return FALLBACK_TEMPLATES.pitch(profile, job);
    }
  }

  /**
   * Generate cold email
   */
  private async generateColdEmail(profile: Profile, job: JobMatchScore): Promise<string> {
    if (!isLLMAvailable()) {
      return FALLBACK_TEMPLATES.coldEmail(profile, job);
    }

    try {
      const prompt = this.fillTemplate(PROMPTS.coldEmail, profile, job);
      const response = await generate(prompt, { maxTokens: 300, temperature: 0.7 });
      
      const email = response.trim();
      
      // Validate email structure
      if (!email.includes('Subject:') || email.length < 100 || email.length > 800) {
        throw new Error('Invalid email format or length');
      }

      return email;
    } catch (error) {
      console.warn('LLM email generation failed, using fallback:', error);
      return FALLBACK_TEMPLATES.coldEmail(profile, job);
    }
  }

  /**
   * Generate bullet point rewrites
   */
  private async generateBulletRewrites(profile: Profile, job: JobMatchScore): Promise<string[]> {
    if (!isLLMAvailable()) {
      return FALLBACK_TEMPLATES.bulletRewrites(profile, job);
    }

    try {
      const experienceContext = this.extractExperienceContext(profile);
      const keyRequirements = this.extractKeyRequirements(job);
      
      const prompt = this.fillTemplate(PROMPTS.bulletRewrites, profile, job, {
        experienceContext,
        keyRequirements
      });
      
      const response = await generate(prompt, { maxTokens: 250, temperature: 0.7 });
      
      // Try to extract JSON array
      const bullets = extractJSON(response, []);
      
      if (Array.isArray(bullets) && bullets.length > 0) {
        return bullets.slice(0, 3).map(bullet => 
          typeof bullet === 'string' ? bullet : bullet.toString()
        );
      }

      throw new Error('Invalid bullet format');
    } catch (error) {
      console.warn('LLM bullet generation failed, using fallback:', error);
      return FALLBACK_TEMPLATES.bulletRewrites(profile, job);
    }
  }

  /**
   * Fill template with profile and job data
   */
  private fillTemplate(
    template: string, 
    profile: Profile, 
    job: JobMatchScore, 
    extra: Record<string, string> = {}
  ): string {
    const replacements = {
      skills: profile.skills.slice(0, 5).map(s => s.name).join(', '),
      roles: profile.roles.join(', '),
      seniority: profile.seniority || 'experienced',
      jobTitle: job.title,
      company: job.company,
      jobDescription: truncate(job.description, 300),
      ...extra
    };

    let filled = template;
    for (const [key, value] of Object.entries(replacements)) {
      filled = filled.replace(new RegExp(`{${key}}`, 'g'), value);
    }

    return filled;
  }

  /**
   * Extract experience context from profile
   */
  private extractExperienceContext(profile: Profile): string {
    const topSkills = profile.skills.slice(0, 3).map(s => s.name);
    const primaryRole = profile.roles[0] || 'software engineer';
    
    return `${profile.seniority || 'Experienced'} ${primaryRole} with expertise in ${topSkills.join(', ')}`;
  }

  /**
   * Extract key requirements from job
   */
  private extractKeyRequirements(job: JobMatchScore): string {
    // Extract requirements from job description
    const description = job.description.toLowerCase();
    const requirements: string[] = [];
    
    // Look for common requirement patterns
    const patterns = [
      /experience with ([a-z\s,]+)/g,
      /knowledge of ([a-z\s,]+)/g,
      /proficiency in ([a-z\s,]+)/g,
      /strong ([a-z\s]+) skills/g
    ];

    for (const pattern of patterns) {
      const matches = description.match(pattern);
      if (matches) {
        requirements.push(...matches.slice(0, 2));
      }
    }

    return requirements.length > 0 
      ? requirements.join(', ') 
      : `${job.title} experience and relevant technical skills`;
  }

  /**
   * Generate fallback application pack
   */
  private generateFallbackPack(profile: Profile, job: JobMatchScore): ApplicationPack {
    return {
      summary: FALLBACK_TEMPLATES.summary(profile, job),
      pitch_30s: FALLBACK_TEMPLATES.pitch(profile, job),
      cold_email: FALLBACK_TEMPLATES.coldEmail(profile, job),
      bullet_rewrites: FALLBACK_TEMPLATES.bulletRewrites(profile, job)
    };
  }

  /**
   * Validate application pack quality
   */
  validateApplicationPack(pack: ApplicationPack): { valid: boolean; issues: string[] } {
    const issues: string[] = [];

    // Validate summary
    if (!pack.summary || pack.summary.length < 50) {
      issues.push('Summary too short');
    }
    if (pack.summary && pack.summary.length > 500) {
      issues.push('Summary too long');
    }

    // Validate pitch
    const pitchWords = wordCount(pack.pitch_30s);
    if (pitchWords < 30) {
      issues.push('Pitch too short for 30 seconds');
    }
    if (pitchWords > 120) {
      issues.push('Pitch too long for 30 seconds');
    }

    // Validate email
    if (!pack.cold_email || !pack.cold_email.includes('Subject:')) {
      issues.push('Email missing subject line');
    }
    if (pack.cold_email && pack.cold_email.length > 800) {
      issues.push('Email too long');
    }

    // Validate bullets
    if (!Array.isArray(pack.bullet_rewrites) || pack.bullet_rewrites.length === 0) {
      issues.push('Missing bullet rewrites');
    }

    return {
      valid: issues.length === 0,
      issues
    };
  }

  /**
   * Get generation statistics
   */
  getGenerationStats(): {
    llmAvailable: boolean;
    templateCount: number;
    fallbackTemplateCount: number;
  } {
    return {
      llmAvailable: isLLMAvailable(),
      templateCount: Object.keys(PROMPTS).length,
      fallbackTemplateCount: Object.keys(FALLBACK_TEMPLATES).length
    };
  }

  /**
   * Preview application pack (shortened versions for quick review)
   */
  previewApplicationPack(pack: ApplicationPack): {
    summary_preview: string;
    pitch_word_count: number;
    email_subject: string;
    bullet_count: number;
  } {
    const emailLines = pack.cold_email.split('\n');
    const subjectLine = emailLines.find(line => line.startsWith('Subject:')) || 'Subject: Not found';

    return {
      summary_preview: truncate(pack.summary, 100),
      pitch_word_count: wordCount(pack.pitch_30s),
      email_subject: subjectLine,
      bullet_count: pack.bullet_rewrites.length
    };
  }
}

// Global application pack generator instance
export const applicationPackGenerator = new ApplicationPackGenerator();