/**
 * Career readiness scoring service
 * Calculates composite readiness scores and generates shareable scorecards
 */

import { Profile, ReadinessScore, TelemetryEventType } from '../types.js';
import { config } from '../config.js';
import { record } from './telemetry.js';

// Scoring weights for readiness calculation
const READINESS_WEIGHTS = {
  skillBreadth: 0.35,      // Number and diversity of skills
  skillDepth: 0.25,        // Quality and evidence of skills
  roleClarity: 0.20,       // Clear career direction
  activityLevel: 0.20      // Engagement with platform features
} as const;

// Skill categories for diversity calculation
const SKILL_CATEGORIES = [
  'Programming', 'Frontend', 'Backend', 'Infrastructure', 
  'Data', 'ML/AI', 'Design', 'Management', 'Communication'
];

// High-value skills that boost readiness score
const HIGH_VALUE_SKILLS = [
  'machine learning', 'ai', 'kubernetes', 'aws', 'system design',
  'microservices', 'typescript', 'go', 'rust', 'graphql'
];

export class ReadinessScorer {
  /**
   * Calculate comprehensive readiness score for a profile
   */
  calculateReadiness(profile: Profile): ReadinessScore {
    try {
      // Calculate individual components
      const skillBreadth = this.calculateSkillBreadth(profile);
      const skillDepth = this.calculateSkillDepth(profile);
      const roleClarity = this.calculateRoleClarity(profile);
      const activityLevel = this.calculateActivityLevel(profile);

      // Calculate weighted composite score
      const compositeScore = (
        READINESS_WEIGHTS.skillBreadth * skillBreadth +
        READINESS_WEIGHTS.skillDepth * skillDepth +
        READINESS_WEIGHTS.roleClarity * roleClarity +
        READINESS_WEIGHTS.activityLevel * activityLevel
      );

      // Convert to 0-100 scale and round
      const readinessScore = Math.round(compositeScore * 100 * 10) / 10;

      // Calculate benchmark percentile (simulated based on score distribution)
      const benchmarkPercentile = this.calculateBenchmarkPercentile(readinessScore);

      // Identify top strengths and gaps
      const topStrengths = this.identifyTopStrengths(profile);
      const topGaps = this.identifyTopGaps(profile);

      // Record telemetry
      record({
        ts: new Date().toISOString(),
        event: TelemetryEventType.READINESS_SCORE,
        profile_id: profile.id,
        meta: {
          readiness_score: readinessScore,
          skill_breadth: Math.round(skillBreadth * 100),
          skill_depth: Math.round(skillDepth * 100),
          role_clarity: Math.round(roleClarity * 100),
          activity_level: Math.round(activityLevel * 100),
          benchmark_percentile: benchmarkPercentile,
          skills_count: profile.skills.length,
          roles_count: profile.roles.length
        }
      });

      return {
        readiness_score: readinessScore,
        benchmark_percentile: benchmarkPercentile,
        top_strengths: topStrengths,
        top_gaps: topGaps
      };
    } catch (error) {
      console.error('Readiness calculation failed:', error);
      
      // Return fallback score
      return {
        readiness_score: 50.0,
        benchmark_percentile: 50,
        top_strengths: profile.skills.slice(0, 3).map(s => s.name),
        top_gaps: ['System Design', 'Leadership', 'Communication']
      };
    }
  }

  /**
   * Calculate skill breadth score (quantity and diversity)
   */
  private calculateSkillBreadth(profile: Profile): number {
    const skillCount = profile.skills.length;
    
    // Base score from skill count (diminishing returns)
    let breadthScore = Math.min(skillCount / 25, 1.0) * 0.7;

    // Bonus for skill diversity across categories
    const categoriesRepresented = new Set(
      profile.skills
        .filter(s => s.category)
        .map(s => s.category)
    ).size;
    
    const diversityBonus = Math.min(categoriesRepresented / SKILL_CATEGORIES.length, 1.0) * 0.3;
    breadthScore += diversityBonus;

    return Math.min(breadthScore, 1.0);
  }

  /**
   * Calculate skill depth score (quality and evidence)
   */
  private calculateSkillDepth(profile: Profile): number {
    if (profile.skills.length === 0) return 0;

    let depthScore = 0;
    let totalWeight = 0;

    for (const skill of profile.skills) {
      let skillScore = 0.5; // Base score

      // Bonus for evidence snippets
      if (skill.evidence_snippet && skill.evidence_snippet.length > 10) {
        skillScore += 0.2;
      }

      // Bonus for high-value skills
      const isHighValue = HIGH_VALUE_SKILLS.some(hvs => 
        skill.name.toLowerCase().includes(hvs)
      );
      if (isHighValue) {
        skillScore += 0.3;
      }

      // Weight by skill importance
      const weight = skill.weight || 0.5;
      depthScore += skillScore * weight;
      totalWeight += weight;
    }

    return totalWeight > 0 ? Math.min(depthScore / totalWeight, 1.0) : 0.5;
  }

  /**
   * Calculate role clarity score
   */
  private calculateRoleClarity(profile: Profile): number {
    const roleCount = profile.roles.length;
    
    if (roleCount === 0) return 0.2;
    if (roleCount === 1) return 1.0; // Perfect clarity
    if (roleCount <= 3) return 0.8;  // Good clarity
    return 0.6; // Too many roles might indicate lack of focus
  }

  /**
   * Calculate activity level score
   */
  private calculateActivityLevel(profile: Profile): number {
    const stats = profile.stats;
    
    // Weight different activities
    const matchesScore = Math.min(stats.matchesRequested / 5, 1.0) * 0.4;
    const packsScore = Math.min(stats.packsGenerated / 3, 1.0) * 0.4;
    const gapsScore = Math.min(stats.gapPlansGenerated / 2, 1.0) * 0.2;

    return matchesScore + packsScore + gapsScore;
  }

  /**
   * Calculate benchmark percentile based on score distribution
   */
  private calculateBenchmarkPercentile(score: number): number {
    // Simulated percentile based on normal distribution
    // Assumes mean of 65 and standard deviation of 15
    const mean = 65;
    const stdDev = 15;
    
    // Simple approximation of cumulative distribution function
    const z = (score - mean) / stdDev;
    let percentile = 50;
    
    if (z >= 0) {
      percentile = 50 + (z / 3) * 40; // Rough approximation
    } else {
      percentile = 50 + (z / 3) * 40;
    }
    
    return Math.max(1, Math.min(99, Math.round(percentile)));
  }

  /**
   * Identify top strengths from profile
   */
  private identifyTopStrengths(profile: Profile): string[] {
    const strengths: string[] = [];
    
    // Add top weighted skills
    const topSkills = profile.skills
      .sort((a, b) => (b.weight || 0) - (a.weight || 0))
      .slice(0, 3)
      .map(s => s.name);
    
    strengths.push(...topSkills);
    
    // Add role-based strengths
    if (profile.roles.length > 0) {
      strengths.push(`${profile.roles[0]} Experience`);
    }
    
    // Add seniority as strength if senior+
    if (profile.seniority && ['Senior', 'Lead', 'Staff', 'Principal'].includes(profile.seniority)) {
      strengths.push(`${profile.seniority} Level Experience`);
    }
    
    return strengths.slice(0, 5);
  }

  /**
   * Identify top improvement areas
   */
  private identifyTopGaps(profile: Profile): string[] {
    const gaps: string[] = [];
    const currentSkills = profile.skills.map(s => s.name.toLowerCase());
    
    // Common gaps based on role
    const primaryRole = profile.roles[0]?.toLowerCase() || '';
    
    if (primaryRole.includes('engineer') || primaryRole.includes('developer')) {
      if (!currentSkills.some(s => s.includes('system design'))) {
        gaps.push('System Design');
      }
      if (!currentSkills.some(s => s.includes('testing') || s.includes('test'))) {
        gaps.push('Testing & QA');
      }
    }
    
    // Leadership gaps for senior roles
    if (profile.seniority && ['Senior', 'Lead'].includes(profile.seniority)) {
      if (!currentSkills.some(s => s.includes('leadership') || s.includes('management'))) {
        gaps.push('Technical Leadership');
      }
    }
    
    // Communication skills
    if (!currentSkills.some(s => s.includes('communication') || s.includes('presentation'))) {
      gaps.push('Communication Skills');
    }
    
    // Cloud skills
    if (!currentSkills.some(s => s.includes('aws') || s.includes('azure') || s.includes('gcp'))) {
      gaps.push('Cloud Technologies');
    }
    
    return gaps.slice(0, 3);
  }

  /**
   * Generate improvement recommendations
   */
  generateImprovementPlan(profile: Profile, currentScore: ReadinessScore): {
    quickWins: string[];
    longTermGoals: string[];
    nextActions: string[];
  } {
    const quickWins: string[] = [];
    const longTermGoals: string[] = [];
    const nextActions: string[] = [];
    
    // Quick wins (can improve score in short term)
    if (profile.stats.matchesRequested < 3) {
      quickWins.push('Explore more job matches to understand market opportunities');
      nextActions.push('Search for 5 relevant job opportunities');
    }
    
    if (profile.stats.packsGenerated === 0) {
      quickWins.push('Generate application materials for practice');
      nextActions.push('Create an application pack for an interesting role');
    }
    
    if (profile.skills.length < 10) {
      quickWins.push('Add more skills to your profile');
      nextActions.push('Review your resume and identify 3-5 additional skills');
    }
    
    // Long-term goals
    for (const gap of currentScore.top_gaps) {
      longTermGoals.push(`Develop expertise in ${gap}`);
    }
    
    if (currentScore.readiness_score < 70) {
      longTermGoals.push('Achieve 70+ readiness score through skill development');
    }
    
    return { quickWins, longTermGoals, nextActions };
  }

  /**
   * Compare readiness scores between profiles
   */
  compareReadiness(profileA: Profile, profileB: Profile): {
    scoreA: number;
    scoreB: number;
    difference: number;
    strongerAreas: string[];
    improvementAreas: string[];
  } {
    const readinessA = this.calculateReadiness(profileA);
    const readinessB = this.calculateReadiness(profileB);
    
    const difference = readinessA.readiness_score - readinessB.readiness_score;
    
    // Identify areas where profile A is stronger
    const strongerAreas: string[] = [];
    const improvementAreas: string[] = [];
    
    if (profileA.skills.length > profileB.skills.length) {
      strongerAreas.push('Skill Breadth');
    } else if (profileA.skills.length < profileB.skills.length) {
      improvementAreas.push('Skill Breadth');
    }
    
    if (profileA.stats.packsGenerated > profileB.stats.packsGenerated) {
      strongerAreas.push('Platform Engagement');
    } else if (profileA.stats.packsGenerated < profileB.stats.packsGenerated) {
      improvementAreas.push('Platform Engagement');
    }
    
    return {
      scoreA: readinessA.readiness_score,
      scoreB: readinessB.readiness_score,
      difference: Math.round(difference * 10) / 10,
      strongerAreas,
      improvementAreas
    };
  }

  /**
   * Get scoring methodology explanation
   */
  getScoringMethodology(): {
    weights: typeof READINESS_WEIGHTS;
    components: Array<{
      name: string;
      description: string;
      weight: number;
    }>;
  } {
    return {
      weights: READINESS_WEIGHTS,
      components: [
        {
          name: 'Skill Breadth',
          description: 'Number and diversity of technical skills across different categories',
          weight: READINESS_WEIGHTS.skillBreadth
        },
        {
          name: 'Skill Depth',
          description: 'Quality of skills based on evidence and market value',
          weight: READINESS_WEIGHTS.skillDepth
        },
        {
          name: 'Role Clarity',
          description: 'Clear career direction and focused role targeting',
          weight: READINESS_WEIGHTS.roleClarity
        },
        {
          name: 'Activity Level',
          description: 'Engagement with career development activities',
          weight: READINESS_WEIGHTS.activityLevel
        }
      ]
    };
  }

  /**
   * Validate readiness score calculation
   */
  validateReadinessScore(score: ReadinessScore): { valid: boolean; issues: string[] } {
    const issues: string[] = [];
    
    if (score.readiness_score < 0 || score.readiness_score > 100) {
      issues.push('Readiness score out of valid range (0-100)');
    }
    
    if (score.benchmark_percentile < 1 || score.benchmark_percentile > 99) {
      issues.push('Benchmark percentile out of valid range (1-99)');
    }
    
    if (!Array.isArray(score.top_strengths) || score.top_strengths.length === 0) {
      issues.push('Missing top strengths');
    }
    
    if (!Array.isArray(score.top_gaps)) {
      issues.push('Invalid top gaps format');
    }
    
    return {
      valid: issues.length === 0,
      issues
    };
  }

  /**
   * Get readiness score statistics
   */
  getReadinessStats(): {
    weightSum: number;
    highValueSkillsCount: number;
    skillCategoriesCount: number;
  } {
    const weightSum = Object.values(READINESS_WEIGHTS).reduce((sum, weight) => sum + weight, 0);
    
    return {
      weightSum,
      highValueSkillsCount: HIGH_VALUE_SKILLS.length,
      skillCategoriesCount: SKILL_CATEGORIES.length
    };
  }
}

// Global readiness scorer instance
export const readinessScorer = new ReadinessScorer();