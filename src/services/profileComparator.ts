/**
 * Profile comparison service
 * Enables social comparison features and competitive analysis
 */

import { Profile, ProfileComparison, TelemetryEventType } from '../types.js';
import { readinessScorer } from './readinessScorer.js';
import { record } from './telemetry.js';

export class ProfileComparator {
  /**
   * Compare two profiles comprehensively
   */
  compareProfiles(profileA: Profile, profileB: Profile): ProfileComparison & {
    readiness_comparison: {
      scoreA: number;
      scoreB: number;
      difference: number;
      winner: 'A' | 'B' | 'tie';
    };
    detailed_analysis: {
      skill_advantages_A: string[];
      skill_advantages_B: string[];
      experience_comparison: string;
      activity_comparison: string;
      recommendations_A: string[];
      recommendations_B: string[];
    };
  } {
    try {
      // Basic skill overlap analysis
      const basicComparison = this.calculateSkillOverlap(profileA, profileB);
      
      // Readiness score comparison
      const readinessComparison = readinessScorer.compareReadiness(profileA, profileB);
      
      // Detailed competitive analysis
      const detailedAnalysis = this.performDetailedAnalysis(profileA, profileB);
      
      // Record telemetry
      record({
        ts: new Date().toISOString(),
        event: TelemetryEventType.COMPARE_PROFILES,
        meta: {
          profile_a_id: profileA.id,
          profile_b_id: profileB.id,
          skill_overlap_percent: basicComparison.overlap_percent,
          readiness_difference: Math.abs(readinessComparison.difference),
          winner: readinessComparison.difference > 0 ? 'A' : 
                  readinessComparison.difference < 0 ? 'B' : 'tie'
        }
      });

      return {
        ...basicComparison,
        readiness_comparison: {
          scoreA: readinessComparison.scoreA,
          scoreB: readinessComparison.scoreB,
          difference: readinessComparison.difference,
          winner: readinessComparison.difference > 0 ? 'A' : 
                  readinessComparison.difference < 0 ? 'B' : 'tie'
        },
        detailed_analysis: detailedAnalysis
      };
    } catch (error) {
      console.error('Profile comparison failed:', error);
      return this.generateFallbackComparison(profileA, profileB);
    }
  }

  /**
   * Calculate basic skill overlap between profiles
   */
  private calculateSkillOverlap(profileA: Profile, profileB: Profile): ProfileComparison {
    const skillsA = new Set(profileA.skills.map(s => s.name.toLowerCase()));
    const skillsB = new Set(profileB.skills.map(s => s.name.toLowerCase()));
    
    // Find overlapping skills
    const sharedSkills = [...skillsA].filter(skill => skillsB.has(skill));
    
    // Find unique skills for each profile
    const uniqueA = [...skillsA].filter(skill => !skillsB.has(skill));
    const uniqueB = [...skillsB].filter(skill => !skillsA.has(skill));
    
    // Calculate overlap percentage using Jaccard similarity
    const totalUniqueSkills = new Set([...skillsA, ...skillsB]).size;
    const overlapPercent = totalUniqueSkills > 0 
      ? Math.round((sharedSkills.length / totalUniqueSkills) * 1000) / 10
      : 0;

    return {
      overlap_percent: overlapPercent,
      shared_skills: sharedSkills,
      a_unique: uniqueA.slice(0, 10), // Limit for display
      b_unique: uniqueB.slice(0, 10)
    };
  }

  /**
   * Perform detailed competitive analysis
   */
  private performDetailedAnalysis(profileA: Profile, profileB: Profile): {
    skill_advantages_A: string[];
    skill_advantages_B: string[];
    experience_comparison: string;
    activity_comparison: string;
    recommendations_A: string[];
    recommendations_B: string[];
  } {
    // Analyze skill advantages
    const skillAdvantagesA = this.identifySkillAdvantages(profileA, profileB);
    const skillAdvantagesB = this.identifySkillAdvantages(profileB, profileA);
    
    // Compare experience levels
    const experienceComparison = this.compareExperience(profileA, profileB);
    
    // Compare platform activity
    const activityComparison = this.compareActivity(profileA, profileB);
    
    // Generate recommendations
    const recommendationsA = this.generateCompetitiveRecommendations(profileA, profileB);
    const recommendationsB = this.generateCompetitiveRecommendations(profileB, profileA);

    return {
      skill_advantages_A: skillAdvantagesA,
      skill_advantages_B: skillAdvantagesB,
      experience_comparison: experienceComparison,
      activity_comparison: activityComparison,
      recommendations_A: recommendationsA,
      recommendations_B: recommendationsB
    };
  }

  /**
   * Identify skill advantages of one profile over another
   */
  private identifySkillAdvantages(profileA: Profile, profileB: Profile): string[] {
    const skillsA = profileA.skills.map(s => s.name.toLowerCase());
    const skillsB = profileB.skills.map(s => s.name.toLowerCase());
    
    const advantages: string[] = [];
    
    // High-value skills that A has but B doesn't
    const highValueSkills = [
      'machine learning', 'ai', 'kubernetes', 'aws', 'system design',
      'microservices', 'typescript', 'go', 'rust', 'graphql'
    ];
    
    for (const skill of highValueSkills) {
      const aHasSkill = skillsA.some(s => s.includes(skill));
      const bHasSkill = skillsB.some(s => s.includes(skill));
      
      if (aHasSkill && !bHasSkill) {
        advantages.push(skill);
      }
    }
    
    // More skills in important categories
    const categories = ['Programming', 'Frontend', 'Backend', 'Infrastructure', 'Data'];
    for (const category of categories) {
      const aSkillsInCategory = profileA.skills.filter(s => s.category === category).length;
      const bSkillsInCategory = profileB.skills.filter(s => s.category === category).length;
      
      if (aSkillsInCategory > bSkillsInCategory + 1) {
        advantages.push(`${category} breadth`);
      }
    }
    
    return advantages.slice(0, 5);
  }

  /**
   * Compare experience levels between profiles
   */
  private compareExperience(profileA: Profile, profileB: Profile): string {
    const seniorityA = profileA.seniority || 'Mid';
    const seniorityB = profileB.seniority || 'Mid';
    
    const seniorityLevels = ['Intern', 'Junior', 'Mid', 'Senior', 'Lead', 'Staff', 'Principal'];
    const levelA = seniorityLevels.indexOf(seniorityA);
    const levelB = seniorityLevels.indexOf(seniorityB);
    
    if (levelA > levelB) {
      return `Profile A has higher seniority (${seniorityA} vs ${seniorityB})`;
    } else if (levelB > levelA) {
      return `Profile B has higher seniority (${seniorityB} vs ${seniorityA})`;
    } else {
      return `Both profiles have similar experience level (${seniorityA})`;
    }
  }

  /**
   * Compare platform activity levels
   */
  private compareActivity(profileA: Profile, profileB: Profile): string {
    const activityA = profileA.stats.matchesRequested + profileA.stats.packsGenerated + profileA.stats.gapPlansGenerated;
    const activityB = profileB.stats.matchesRequested + profileB.stats.packsGenerated + profileB.stats.gapPlansGenerated;
    
    const difference = Math.abs(activityA - activityB);
    
    if (difference <= 1) {
      return 'Similar platform engagement levels';
    } else if (activityA > activityB) {
      return `Profile A is more active (${activityA} vs ${activityB} total actions)`;
    } else {
      return `Profile B is more active (${activityB} vs ${activityA} total actions)`;
    }
  }

  /**
   * Generate competitive recommendations
   */
  private generateCompetitiveRecommendations(profileA: Profile, profileB: Profile): string[] {
    const recommendations: string[] = [];
    const skillsA = profileA.skills.map(s => s.name.toLowerCase());
    const skillsB = profileB.skills.map(s => s.name.toLowerCase());
    
    // Recommend skills that B has but A doesn't
    const skillGaps = skillsB.filter(skill => !skillsA.includes(skill));
    const importantGaps = skillGaps.filter(skill => 
      ['python', 'javascript', 'react', 'aws', 'docker', 'kubernetes'].includes(skill)
    );
    
    for (const gap of importantGaps.slice(0, 2)) {
      recommendations.push(`Consider learning ${gap} to match competitive profiles`);
    }
    
    // Activity recommendations
    if (profileB.stats.packsGenerated > profileA.stats.packsGenerated) {
      recommendations.push('Generate more application packs to improve readiness score');
    }
    
    if (profileB.stats.matchesRequested > profileA.stats.matchesRequested) {
      recommendations.push('Explore more job matches to understand market opportunities');
    }
    
    // Seniority recommendations
    const seniorityA = profileA.seniority || 'Mid';
    const seniorityB = profileB.seniority || 'Mid';
    
    if (seniorityB === 'Senior' && seniorityA !== 'Senior') {
      recommendations.push('Focus on senior-level skills like system design and leadership');
    }
    
    return recommendations.slice(0, 3);
  }

  /**
   * Generate fallback comparison for errors
   */
  private generateFallbackComparison(profileA: Profile, profileB: Profile): ProfileComparison & any {
    const skillsA = profileA.skills.map(s => s.name.toLowerCase());
    const skillsB = profileB.skills.map(s => s.name.toLowerCase());
    
    return {
      overlap_percent: 50,
      shared_skills: skillsA.filter(s => skillsB.includes(s)).slice(0, 5),
      a_unique: skillsA.slice(0, 5),
      b_unique: skillsB.slice(0, 5),
      readiness_comparison: {
        scoreA: 65,
        scoreB: 65,
        difference: 0,
        winner: 'tie' as const
      },
      detailed_analysis: {
        skill_advantages_A: [],
        skill_advantages_B: [],
        experience_comparison: 'Unable to compare experience levels',
        activity_comparison: 'Unable to compare activity levels',
        recommendations_A: ['Continue developing your skills'],
        recommendations_B: ['Continue developing your skills']
      }
    };
  }

  /**
   * Find similar profiles (placeholder for future implementation)
   */
  findSimilarProfiles(profile: Profile, allProfiles: Profile[]): Array<{
    profile: Profile;
    similarity: number;
    shared_skills: string[];
  }> {
    const targetSkills = new Set(profile.skills.map(s => s.name.toLowerCase()));
    const similarities: Array<{
      profile: Profile;
      similarity: number;
      shared_skills: string[];
    }> = [];

    for (const otherProfile of allProfiles) {
      if (otherProfile.id === profile.id) continue;
      
      const otherSkills = new Set(otherProfile.skills.map(s => s.name.toLowerCase()));
      const sharedSkills = [...targetSkills].filter(skill => otherSkills.has(skill));
      const totalSkills = new Set([...targetSkills, ...otherSkills]).size;
      
      const similarity = totalSkills > 0 ? sharedSkills.length / totalSkills : 0;
      
      if (similarity > 0.2) { // Only include profiles with >20% similarity
        similarities.push({
          profile: otherProfile,
          similarity: Math.round(similarity * 100) / 100,
          shared_skills: sharedSkills
        });
      }
    }

    return similarities
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 5);
  }

  /**
   * Generate competitive insights for a profile
   */
  generateCompetitiveInsights(profile: Profile, marketData?: {
    averageSkillCount: number;
    topSkills: string[];
    averageReadinessScore: number;
  }): {
    market_position: string;
    competitive_advantages: string[];
    improvement_priorities: string[];
    benchmarking: {
      skill_count_vs_market: string;
      readiness_vs_market: string;
    };
  } {
    const skillCount = profile.skills.length;
    const readiness = readinessScorer.calculateReadiness(profile);
    
    // Use default market data if not provided
    const market = marketData || {
      averageSkillCount: 12,
      topSkills: ['javascript', 'python', 'react', 'aws', 'docker'],
      averageReadinessScore: 65
    };

    // Determine market position
    let marketPosition = 'Average';
    if (readiness.readiness_score >= 80) {
      marketPosition = 'Top 20%';
    } else if (readiness.readiness_score >= 70) {
      marketPosition = 'Above Average';
    } else if (readiness.readiness_score < 50) {
      marketPosition = 'Below Average';
    }

    // Identify competitive advantages
    const advantages: string[] = [];
    const profileSkills = profile.skills.map(s => s.name.toLowerCase());
    
    // Check for high-demand skills
    const hasTopSkills = market.topSkills.filter(skill => 
      profileSkills.some(ps => ps.includes(skill))
    );
    
    if (hasTopSkills.length >= 3) {
      advantages.push('Strong foundation in high-demand technologies');
    }
    
    if (skillCount > market.averageSkillCount) {
      advantages.push('Above-average skill breadth');
    }
    
    if (profile.seniority && ['Senior', 'Lead', 'Staff'].includes(profile.seniority)) {
      advantages.push('Senior-level experience');
    }

    // Improvement priorities
    const priorities: string[] = [];
    
    if (skillCount < market.averageSkillCount) {
      priorities.push('Expand technical skill set');
    }
    
    const missingTopSkills = market.topSkills.filter(skill => 
      !profileSkills.some(ps => ps.includes(skill))
    );
    
    if (missingTopSkills.length > 0) {
      priorities.push(`Learn in-demand skills: ${missingTopSkills.slice(0, 2).join(', ')}`);
    }
    
    if (readiness.readiness_score < market.averageReadinessScore) {
      priorities.push('Improve overall career readiness score');
    }

    return {
      market_position: marketPosition,
      competitive_advantages: advantages,
      improvement_priorities: priorities,
      benchmarking: {
        skill_count_vs_market: skillCount >= market.averageSkillCount 
          ? `${skillCount} skills (above market average of ${market.averageSkillCount})`
          : `${skillCount} skills (below market average of ${market.averageSkillCount})`,
        readiness_vs_market: readiness.readiness_score >= market.averageReadinessScore
          ? `${readiness.readiness_score}% (above market average of ${market.averageReadinessScore}%)`
          : `${readiness.readiness_score}% (below market average of ${market.averageReadinessScore}%)`
      }
    };
  }

  /**
   * Validate comparison results
   */
  validateComparison(comparison: any): { valid: boolean; issues: string[] } {
    const issues: string[] = [];

    if (typeof comparison.overlap_percent !== 'number' || 
        comparison.overlap_percent < 0 || comparison.overlap_percent > 100) {
      issues.push('Invalid overlap percentage');
    }

    if (!Array.isArray(comparison.shared_skills)) {
      issues.push('Shared skills must be an array');
    }

    if (!Array.isArray(comparison.a_unique) || !Array.isArray(comparison.b_unique)) {
      issues.push('Unique skills must be arrays');
    }

    return {
      valid: issues.length === 0,
      issues
    };
  }

  /**
   * Get comparison statistics
   */
  getComparisonStats(): {
    supportedFeatures: string[];
    maxRecommendations: number;
    maxSkillsDisplayed: number;
  } {
    return {
      supportedFeatures: [
        'Skill overlap analysis',
        'Readiness score comparison',
        'Competitive advantages',
        'Improvement recommendations',
        'Experience level comparison',
        'Activity level comparison'
      ],
      maxRecommendations: 3,
      maxSkillsDisplayed: 10
    };
  }
}

// Global profile comparator instance
export const profileComparator = new ProfileComparator();