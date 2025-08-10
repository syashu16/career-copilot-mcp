/**
 * Job matching and scoring service
 * Implements intelligent job scoring algorithm with semantic similarity
 */

import { Profile, JobMatchScore, RawJob, TelemetryEventType } from '../types.js';
import { embed, cosine } from '../utils/embed.js';
import { adzunaService } from './adzuna.js';
import { record } from './telemetry.js';
import { config } from '../config.js';

// Scoring weights (must sum to 1.0)
const SCORING_WEIGHTS = {
    semantic: 0.35,      // Semantic similarity between profile and job
    skillCoverage: 0.25, // How many required skills the candidate has
    seniority: 0.15,     // Seniority level match
    compensation: 0.15,  // Salary alignment
    recency: 0.10        // How recent the job posting is
} as const;

// Known technical skills for job analysis
const TECHNICAL_SKILLS = [
    'python', 'javascript', 'typescript', 'java', 'go', 'rust', 'c++', 'c#',
    'react', 'vue', 'angular', 'node', 'express', 'django', 'flask', 'spring',
    'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'terraform',
    'postgresql', 'mysql', 'mongodb', 'redis', 'elasticsearch',
    'machine learning', 'ml', 'ai', 'data science', 'tensorflow', 'pytorch'
];

export class JobMatcher {
    /**
     * Find and score job matches for a profile
     */
    async matchJobs(
        profile: Profile,
        options: {
            limit?: number;
            location?: string;
            query?: string;
        } = {}
    ): Promise<JobMatchScore[]> {
        const startTime = Date.now();

        try {
            // Validate profile has skills
            if (!profile.skills || profile.skills.length === 0) {
                throw new Error('Profile must have skills extracted first');
            }

            // Build search query from profile skills
            const searchQuery = options.query || this.buildSearchQuery(profile);
            const limit = Math.min(options.limit || 10, config.limits.maxJobsPerQuery);

            // Fetch jobs from Adzuna
            const rawJobs = await adzunaService.searchJobs(searchQuery, limit * 2, options.location);

            if (rawJobs.length === 0) {
                return [];
            }

            // Score and rank jobs
            const scoredJobs = await this.scoreJobs(profile, rawJobs);

            // Sort by score and limit results
            const topJobs = scoredJobs
                .sort((a, b) => b.match_score - a.match_score)
                .slice(0, limit);

            // Record telemetry
            const processingTime = Date.now() - startTime;
            record({
                ts: new Date().toISOString(),
                event: TelemetryEventType.JOBS_MATCHED,
                profile_id: profile.id,
                meta: {
                    jobs_found: rawJobs.length,
                    jobs_returned: topJobs.length,
                    search_query: searchQuery,
                    processing_time_ms: processingTime,
                    average_score: topJobs.length > 0
                        ? Math.round(topJobs.reduce((sum, job) => sum + job.match_score, 0) / topJobs.length)
                        : 0
                }
            });

            return topJobs;
        } catch (error) {
            console.error('Job matching failed:', error);

            // Record error
            record({
                ts: new Date().toISOString(),
                event: 'job_matching_error',
                profile_id: profile.id,
                meta: {
                    error: error instanceof Error ? error.message : 'Unknown error'
                }
            });

            return [];
        }
    }

    /**
     * Score jobs against a profile
     */
    private async scoreJobs(profile: Profile, jobs: RawJob[]): Promise<JobMatchScore[]> {
        // Prepare texts for embedding
        const profileSkillText = profile.skills.map(s => s.name).join(' ');
        const jobTexts = jobs.map(job => `${job.title} ${job.description}`);
        const allTexts = [profileSkillText, ...jobTexts];

        // Generate embeddings for semantic similarity
        const embeddings = await embed(allTexts);
        const profileEmbedding = embeddings[0];
        const jobEmbeddings = embeddings.slice(1);

        // Score each job
        const scoredJobs: JobMatchScore[] = [];

        for (let i = 0; i < jobs.length; i++) {
            const job = jobs[i];
            const jobEmbedding = jobEmbeddings[i];

            // Calculate individual score components
            const semantic = this.calculateSemanticScore(profileEmbedding, jobEmbedding);
            const skillCoverage = this.calculateSkillCoverageScore(profile, job);
            const seniority = this.calculateSeniorityScore(profile, job);
            const compensation = this.calculateCompensationScore(profile, job);
            const recency = this.calculateRecencyScore(job);

            // Calculate final weighted score
            const finalScore = (
                SCORING_WEIGHTS.semantic * semantic +
                SCORING_WEIGHTS.skillCoverage * skillCoverage +
                SCORING_WEIGHTS.seniority * seniority +
                SCORING_WEIGHTS.compensation * compensation +
                SCORING_WEIGHTS.recency * recency
            ) * 100; // Convert to percentage

            // Identify gap skills
            const gapSkills = this.identifyGapSkills(profile, job);

            scoredJobs.push({
                job_id: job.id,
                title: job.title,
                company: job.company,
                location: job.location,
                salary_min: job.salary_min,
                salary_max: job.salary_max,
                url: job.redirect_url,
                description: this.truncateDescription(job.description),
                match_score: Math.round(finalScore * 10) / 10, // Round to 1 decimal
                breakdown: {
                    semantic: Math.round(semantic * 1000) / 1000,
                    skillCoverage: Math.round(skillCoverage * 1000) / 1000,
                    seniority: Math.round(seniority * 1000) / 1000,
                    compensation: Math.round(compensation * 1000) / 1000,
                    recency: Math.round(recency * 1000) / 1000
                },
                gap_skills: gapSkills
            });
        }

        return scoredJobs;
    }

    /**
     * Calculate semantic similarity score
     */
    private calculateSemanticScore(profileEmbedding: number[], jobEmbedding: number[]): number {
        const similarity = cosine(profileEmbedding, jobEmbedding);
        return Math.max(0, Math.min(1, similarity)); // Clamp to [0, 1]
    }

    /**
     * Calculate skill coverage score
     */
    private calculateSkillCoverageScore(profile: Profile, job: RawJob): number {
        const jobSkills = this.extractJobSkills(job);

        if (jobSkills.length === 0) {
            return 0.5; // Neutral score if no skills detected
        }

        const profileSkillNames = profile.skills.map(s => s.name.toLowerCase());
        const matchingSkills = jobSkills.filter(skill =>
            profileSkillNames.some(profileSkill =>
                profileSkill.includes(skill) || skill.includes(profileSkill)
            )
        );

        return matchingSkills.length / jobSkills.length;
    }

    /**
     * Calculate seniority alignment score
     */
    private calculateSeniorityScore(profile: Profile, job: RawJob): number {
        const jobTitle = job.title.toLowerCase();
        const profileSeniority = (profile.seniority || 'mid').toLowerCase();

        // Extract seniority indicators from job title
        const isJuniorJob = /\b(junior|jr|entry|intern|graduate)\b/i.test(jobTitle);
        const isSeniorJob = /\b(senior|sr|lead|staff|principal|architect)\b/i.test(jobTitle);
        const isManagerJob = /\b(manager|director|head|vp|chief)\b/i.test(jobTitle);

        // Score based on alignment
        if (profileSeniority.includes('junior')) {
            if (isJuniorJob) return 1.0;
            if (isSeniorJob || isManagerJob) return 0.3;
            return 0.7; // Mid-level positions
        }

        if (profileSeniority.includes('senior') || profileSeniority.includes('lead')) {
            if (isSeniorJob) return 1.0;
            if (isJuniorJob) return 0.4;
            if (isManagerJob) return 0.8;
            return 0.7;
        }

        // Default for mid-level
        if (isJuniorJob || isSeniorJob) return 0.6;
        return 0.8; // Good fit for mid-level
    }

    /**
     * Calculate compensation alignment score
     */
    private calculateCompensationScore(profile: Profile, job: RawJob): number {
        if (!job.salary_min && !job.salary_max) {
            return 0.5; // Neutral if no salary info
        }

        // Estimate expected salary based on seniority and skills
        const expectedSalary = this.estimateExpectedSalary(profile);
        const jobSalaryMid = this.getJobSalaryMidpoint(job);

        if (!jobSalaryMid) {
            return 0.5;
        }

        // Calculate alignment (closer to expected = higher score)
        const difference = Math.abs(jobSalaryMid - expectedSalary);
        const maxAcceptableDifference = expectedSalary * 0.3; // 30% tolerance

        if (difference <= maxAcceptableDifference) {
            return 1.0 - (difference / maxAcceptableDifference) * 0.3; // 0.7 to 1.0
        } else {
            return Math.max(0.2, 0.7 - (difference / expectedSalary)); // Diminishing returns
        }
    }

    /**
     * Calculate job recency score
     */
    private calculateRecencyScore(job: RawJob): number {
        const jobDate = new Date(job.created);
        const now = new Date();
        const ageHours = (now.getTime() - jobDate.getTime()) / (1000 * 60 * 60);

        // Exponential decay with 72-hour half-life
        const tau = 72;
        return Math.exp(-ageHours / tau);
    }

    /**
     * Build search query from profile skills
     */
    private buildSearchQuery(profile: Profile): string {
        // Use top 5 skills, prioritizing higher weights
        const topSkills = profile.skills
            .sort((a, b) => (b.weight || 0) - (a.weight || 0))
            .slice(0, 5)
            .map(s => s.name);

        return topSkills.join(' ');
    }

    /**
     * Extract technical skills from job description
     */
    private extractJobSkills(job: RawJob): string[] {
        const text = `${job.title} ${job.description}`.toLowerCase();
        const foundSkills: string[] = [];

        for (const skill of TECHNICAL_SKILLS) {
            if (text.includes(skill.toLowerCase())) {
                foundSkills.push(skill);
            }
        }

        return [...new Set(foundSkills)]; // Remove duplicates
    }

    /**
     * Identify skills the candidate is missing for the job
     */
    private identifyGapSkills(profile: Profile, job: RawJob): string[] {
        const jobSkills = this.extractJobSkills(job);
        const profileSkillNames = profile.skills.map(s => s.name.toLowerCase());

        const gapSkills = jobSkills.filter(jobSkill =>
            !profileSkillNames.some(profileSkill =>
                profileSkill.includes(jobSkill) || jobSkill.includes(profileSkill)
            )
        );

        return gapSkills.slice(0, 5); // Limit to top 5 gaps
    }

    /**
     * Estimate expected salary based on profile
     */
    private estimateExpectedSalary(profile: Profile): number {
        let baseSalary = 80000; // Default base

        // Adjust for seniority
        const seniority = (profile.seniority || 'mid').toLowerCase();
        if (seniority.includes('junior')) {
            baseSalary = 70000;
        } else if (seniority.includes('senior') || seniority.includes('lead')) {
            baseSalary = 120000;
        }

        // Adjust for high-value skills
        const highValueSkills = ['machine learning', 'ai', 'aws', 'kubernetes', 'go', 'rust'];
        const hasHighValueSkills = profile.skills.some(skill =>
            highValueSkills.some(hvs => skill.name.toLowerCase().includes(hvs))
        );

        if (hasHighValueSkills) {
            baseSalary *= 1.2;
        }

        return baseSalary;
    }

    /**
     * Get job salary midpoint
     */
    private getJobSalaryMidpoint(job: RawJob): number | null {
        if (job.salary_min && job.salary_max) {
            return (job.salary_min + job.salary_max) / 2;
        } else if (job.salary_min) {
            return job.salary_min * 1.15; // Assume max is 15% higher
        } else if (job.salary_max) {
            return job.salary_max * 0.85; // Assume min is 15% lower
        }
        return null;
    }

    /**
     * Truncate job description for response
     */
    private truncateDescription(description: string): string {
        if (description.length <= 400) {
            return description;
        }
        return description.slice(0, 397) + '...';
    }

    /**
     * Get matching statistics
     */
    getMatchingStats(): {
        scoringWeights: typeof SCORING_WEIGHTS;
        technicalSkillsCount: number;
    } {
        return {
            scoringWeights: SCORING_WEIGHTS,
            technicalSkillsCount: TECHNICAL_SKILLS.length
        };
    }

    /**
     * Validate job matching parameters
     */
    validateMatchingParams(profile: Profile, options: any): { valid: boolean; errors: string[] } {
        const errors: string[] = [];

        if (!profile.skills || profile.skills.length === 0) {
            errors.push('Profile must have extracted skills');
        }

        if (options.limit && (options.limit < 1 || options.limit > config.limits.maxJobsPerQuery)) {
            errors.push(`Limit must be between 1 and ${config.limits.maxJobsPerQuery}`);
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }
}

// Global job matcher instance
export const jobMatcher = new JobMatcher();