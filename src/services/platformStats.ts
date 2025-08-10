/**
 * Platform statistics and social features service
 * Provides real-time metrics and leaderboard functionality
 */

import { PlatformStats, TelemetryEvent } from '../types.js';
import { getRecentStats, readEvents, getHourlyStats, getTopSkills, getEngagementMetrics } from './telemetry.js';
import { profileManager } from './profileManager.js';

export class PlatformStatsService {
  /**
   * Get comprehensive platform statistics
   */
  getPlatformStats(): PlatformStats & {
    hourly_activity: Array<{ hour: string; count: number }>;
    top_skills: Array<{ skill: string; count: number }>;
    engagement_metrics: {
      average_actions_per_profile: number;
      profiles_with_multiple_actions: number;
      most_active_profile: { profileId: string; actionCount: number } | null;
    };
    system_health: {
      active_profiles: number;
      memory_usage_mb: number;
      uptime_hours: number;
    };
  } {
    try {
      // Get basic stats from telemetry
      const basicStats = getRecentStats();
      
      // Get detailed analytics
      const hourlyActivity = getHourlyStats();
      const topSkills = getTopSkills(10);
      const engagement = getEngagementMetrics();
      
      // Get system health metrics
      const systemStats = profileManager.getSystemStats();
      const memoryUsageMB = Math.round(systemStats.memoryUsage / (1024 * 1024) * 100) / 100;
      const uptimeHours = process.uptime() / 3600;

      return {
        ...basicStats,
        hourly_activity: hourlyActivity,
        top_skills: topSkills,
        engagement_metrics: engagement,
        system_health: {
          active_profiles: systemStats.activeProfiles,
          memory_usage_mb: memoryUsageMB,
          uptime_hours: Math.round(uptimeHours * 100) / 100
        }
      };
    } catch (error) {
      console.error('Failed to get platform stats:', error);
      return this.getFallbackStats();
    }
  }

  /**
   * Get leaderboard data for competitive features
   */
  getLeaderboard(): {
    top_readiness_scores: Array<{
      profile_id: string;
      readiness_score: number;
      skills_count: number;
      rank: number;
    }>;
    most_active_profiles: Array<{
      profile_id: string;
      total_actions: number;
      rank: number;
    }>;
    skill_leaders: Array<{
      skill: string;
      profile_count: number;
      percentage: number;
    }>;
  } {
    try {
      const events = readEvents();
      
      // Extract readiness scores
      const readinessEvents = events.filter(e => e.event === 'readiness_score');
      const readinessScores = new Map<string, { score: number; skills: number }>();
      
      for (const event of readinessEvents) {
        if (event.profile_id && event.meta?.readiness_score) {
          const existing = readinessScores.get(event.profile_id);
          if (!existing || event.meta.readiness_score > existing.score) {
            readinessScores.set(event.profile_id, {
              score: event.meta.readiness_score,
              skills: event.meta.skills_count || 0
            });
          }
        }
      }
      
      // Create readiness leaderboard
      const topReadiness = Array.from(readinessScores.entries())
        .sort(([, a], [, b]) => b.score - a.score)
        .slice(0, 10)
        .map(([profileId, data], index) => ({
          profile_id: profileId.slice(0, 8) + '...', // Anonymize
          readiness_score: data.score,
          skills_count: data.skills,
          rank: index + 1
        }));

      // Calculate activity leaderboard
      const activityCounts = new Map<string, number>();
      for (const event of events) {
        if (event.profile_id) {
          activityCounts.set(event.profile_id, (activityCounts.get(event.profile_id) || 0) + 1);
        }
      }
      
      const mostActive = Array.from(activityCounts.entries())
        .sort(([, a], [, b]) => b - a)
        .slice(0, 10)
        .map(([profileId, count], index) => ({
          profile_id: profileId.slice(0, 8) + '...', // Anonymize
          total_actions: count,
          rank: index + 1
        }));

      // Get skill popularity
      const skillLeaders = getTopSkills(15).map((skill, index) => ({
        skill: skill.skill,
        profile_count: skill.count,
        percentage: Math.round((skill.count / readinessScores.size) * 100)
      }));

      return {
        top_readiness_scores: topReadiness,
        most_active_profiles: mostActive,
        skill_leaders: skillLeaders
      };
    } catch (error) {
      console.error('Failed to get leaderboard:', error);
      return {
        top_readiness_scores: [],
        most_active_profiles: [],
        skill_leaders: []
      };
    }
  }

  /**
   * Get trending skills and technologies
   */
  getTrendingSkills(timeWindowHours: number = 24): {
    trending_up: Array<{ skill: string; growth_rate: number; current_mentions: number }>;
    trending_down: Array<{ skill: string; decline_rate: number; current_mentions: number }>;
    stable_leaders: Array<{ skill: string; mentions: number; stability_score: number }>;
  } {
    try {
      const now = new Date();
      const windowStart = new Date(now.getTime() - timeWindowHours * 60 * 60 * 1000);
      const previousWindowStart = new Date(windowStart.getTime() - timeWindowHours * 60 * 60 * 1000);

      const events = readEvents();
      
      // Get skill mentions in current window
      const currentSkills = this.extractSkillMentions(
        events.filter(e => new Date(e.ts) >= windowStart)
      );
      
      // Get skill mentions in previous window
      const previousSkills = this.extractSkillMentions(
        events.filter(e => new Date(e.ts) >= previousWindowStart && new Date(e.ts) < windowStart)
      );

      const trendingUp: Array<{ skill: string; growth_rate: number; current_mentions: number }> = [];
      const trendingDown: Array<{ skill: string; decline_rate: number; current_mentions: number }> = [];
      const stableLeaders: Array<{ skill: string; mentions: number; stability_score: number }> = [];

      // Calculate trends
      for (const [skill, currentCount] of currentSkills.entries()) {
        const previousCount = previousSkills.get(skill) || 0;
        
        if (currentCount >= 3) { // Only consider skills with meaningful data
          if (previousCount === 0) {
            // New skill
            trendingUp.push({
              skill,
              growth_rate: 100,
              current_mentions: currentCount
            });
          } else {
            const growthRate = ((currentCount - previousCount) / previousCount) * 100;
            
            if (growthRate > 20) {
              trendingUp.push({
                skill,
                growth_rate: Math.round(growthRate),
                current_mentions: currentCount
              });
            } else if (growthRate < -20) {
              trendingDown.push({
                skill,
                decline_rate: Math.round(Math.abs(growthRate)),
                current_mentions: currentCount
              });
            } else if (currentCount >= 5) {
              // Stable and popular
              const stabilityScore = 100 - Math.abs(growthRate);
              stableLeaders.push({
                skill,
                mentions: currentCount,
                stability_score: Math.round(stabilityScore)
              });
            }
          }
        }
      }

      return {
        trending_up: trendingUp.sort((a, b) => b.growth_rate - a.growth_rate).slice(0, 5),
        trending_down: trendingDown.sort((a, b) => b.decline_rate - a.decline_rate).slice(0, 5),
        stable_leaders: stableLeaders.sort((a, b) => b.mentions - a.mentions).slice(0, 10)
      };
    } catch (error) {
      console.error('Failed to get trending skills:', error);
      return {
        trending_up: [],
        trending_down: [],
        stable_leaders: []
      };
    }
  }

  /**
   * Extract skill mentions from telemetry events
   */
  private extractSkillMentions(events: TelemetryEvent[]): Map<string, number> {
    const skillCounts = new Map<string, number>();
    
    for (const event of events) {
      if (event.event === 'skills_extracted' && event.meta?.skills) {
        for (const skill of event.meta.skills) {
          const skillName = typeof skill === 'string' ? skill : skill.name;
          if (skillName) {
            const normalized = skillName.toLowerCase();
            skillCounts.set(normalized, (skillCounts.get(normalized) || 0) + 1);
          }
        }
      }
    }
    
    return skillCounts;
  }

  /**
   * Get real-time activity feed
   */
  getActivityFeed(limit: number = 20): Array<{
    timestamp: string;
    event_type: string;
    description: string;
    profile_id?: string;
  }> {
    try {
      const events = readEvents()
        .sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime())
        .slice(0, limit);

      return events.map(event => ({
        timestamp: event.ts,
        event_type: event.event,
        description: this.formatEventDescription(event),
        profile_id: event.profile_id ? event.profile_id.slice(0, 8) + '...' : undefined
      }));
    } catch (error) {
      console.error('Failed to get activity feed:', error);
      return [];
    }
  }

  /**
   * Format event description for activity feed
   */
  private formatEventDescription(event: TelemetryEvent): string {
    switch (event.event) {
      case 'resume_ingested':
        return 'New profile created';
      case 'skills_extracted':
        const skillCount = event.meta?.skills_count || 0;
        return `Extracted ${skillCount} skills from resume`;
      case 'jobs_matched':
        const jobCount = event.meta?.jobs_returned || 0;
        return `Found ${jobCount} job matches`;
      case 'application_pack':
        return 'Generated application materials';
      case 'gap_plan':
        return 'Created skill development plan';
      case 'readiness_score':
        const score = event.meta?.readiness_score || 0;
        return `Achieved ${score}% readiness score`;
      case 'compare_profiles':
        return 'Compared with another profile';
      case 'sharecard_viewed':
        return 'Sharecard viewed by visitor';
      default:
        return `${event.event} event occurred`;
    }
  }

  /**
   * Get platform growth metrics
   */
  getGrowthMetrics(): {
    daily_new_profiles: number;
    weekly_growth_rate: number;
    retention_rate: number;
    feature_adoption: {
      job_matching: number;
      application_packs: number;
      gap_analysis: number;
      profile_comparison: number;
    };
  } {
    try {
      const events = readEvents();
      const now = new Date();
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

      // Daily new profiles
      const dailyNewProfiles = events.filter(e => 
        e.event === 'resume_ingested' && new Date(e.ts) >= oneDayAgo
      ).length;

      // Weekly growth rate
      const thisWeekProfiles = events.filter(e => 
        e.event === 'resume_ingested' && new Date(e.ts) >= oneWeekAgo
      ).length;
      const lastWeekProfiles = events.filter(e => 
        e.event === 'resume_ingested' && 
        new Date(e.ts) >= twoWeeksAgo && 
        new Date(e.ts) < oneWeekAgo
      ).length;
      
      const weeklyGrowthRate = lastWeekProfiles > 0 
        ? Math.round(((thisWeekProfiles - lastWeekProfiles) / lastWeekProfiles) * 100)
        : 0;

      // Feature adoption rates
      const totalProfiles = new Set(events.filter(e => e.profile_id).map(e => e.profile_id)).size;
      
      const featureAdoption = {
        job_matching: this.calculateAdoptionRate(events, 'jobs_matched', totalProfiles),
        application_packs: this.calculateAdoptionRate(events, 'application_pack', totalProfiles),
        gap_analysis: this.calculateAdoptionRate(events, 'gap_plan', totalProfiles),
        profile_comparison: this.calculateAdoptionRate(events, 'compare_profiles', totalProfiles)
      };

      // Simple retention rate (profiles that performed multiple actions)
      const profileActionCounts = new Map<string, number>();
      for (const event of events) {
        if (event.profile_id) {
          profileActionCounts.set(event.profile_id, (profileActionCounts.get(event.profile_id) || 0) + 1);
        }
      }
      
      const retainedProfiles = Array.from(profileActionCounts.values()).filter(count => count > 1).length;
      const retentionRate = totalProfiles > 0 ? Math.round((retainedProfiles / totalProfiles) * 100) : 0;

      return {
        daily_new_profiles: dailyNewProfiles,
        weekly_growth_rate: weeklyGrowthRate,
        retention_rate: retentionRate,
        feature_adoption: featureAdoption
      };
    } catch (error) {
      console.error('Failed to get growth metrics:', error);
      return {
        daily_new_profiles: 0,
        weekly_growth_rate: 0,
        retention_rate: 0,
        feature_adoption: {
          job_matching: 0,
          application_packs: 0,
          gap_analysis: 0,
          profile_comparison: 0
        }
      };
    }
  }

  /**
   * Calculate feature adoption rate
   */
  private calculateAdoptionRate(events: TelemetryEvent[], eventType: string, totalProfiles: number): number {
    if (totalProfiles === 0) return 0;
    
    const uniqueUsers = new Set(
      events
        .filter(e => e.event === eventType && e.profile_id)
        .map(e => e.profile_id!)
    ).size;
    
    return Math.round((uniqueUsers / totalProfiles) * 100);
  }

  /**
   * Get fallback stats for error scenarios
   */
  private getFallbackStats(): PlatformStats & any {
    return {
      events: 0,
      active_profiles: 0,
      timestamp: new Date().toISOString(),
      total_resumes_processed: 0,
      total_jobs_matched: 0,
      total_packs_generated: 0,
      hourly_activity: [],
      top_skills: [],
      engagement_metrics: {
        average_actions_per_profile: 0,
        profiles_with_multiple_actions: 0,
        most_active_profile: null
      },
      system_health: {
        active_profiles: 0,
        memory_usage_mb: 0,
        uptime_hours: 0
      }
    };
  }

  /**
   * Get platform health status
   */
  getHealthStatus(): {
    status: 'healthy' | 'warning' | 'critical';
    checks: Array<{
      name: string;
      status: 'pass' | 'warn' | 'fail';
      message: string;
    }>;
  } {
    const checks: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message: string }> = [];
    
    // Check memory usage
    const systemStats = profileManager.getSystemStats();
    const memoryMB = systemStats.memoryUsage / (1024 * 1024);
    
    if (memoryMB < 100) {
      checks.push({ name: 'Memory Usage', status: 'pass', message: `${Math.round(memoryMB)}MB used` });
    } else if (memoryMB < 500) {
      checks.push({ name: 'Memory Usage', status: 'warn', message: `${Math.round(memoryMB)}MB used` });
    } else {
      checks.push({ name: 'Memory Usage', status: 'fail', message: `${Math.round(memoryMB)}MB used` });
    }
    
    // Check active profiles
    if (systemStats.activeProfiles < 800) {
      checks.push({ name: 'Profile Count', status: 'pass', message: `${systemStats.activeProfiles} active profiles` });
    } else if (systemStats.activeProfiles < 950) {
      checks.push({ name: 'Profile Count', status: 'warn', message: `${systemStats.activeProfiles} active profiles` });
    } else {
      checks.push({ name: 'Profile Count', status: 'fail', message: `${systemStats.activeProfiles} active profiles` });
    }
    
    // Check uptime
    const uptimeHours = process.uptime() / 3600;
    checks.push({ 
      name: 'Uptime', 
      status: 'pass', 
      message: `${Math.round(uptimeHours * 100) / 100} hours` 
    });
    
    // Determine overall status
    const hasFailures = checks.some(c => c.status === 'fail');
    const hasWarnings = checks.some(c => c.status === 'warn');
    
    let status: 'healthy' | 'warning' | 'critical' = 'healthy';
    if (hasFailures) {
      status = 'critical';
    } else if (hasWarnings) {
      status = 'warning';
    }
    
    return { status, checks };
  }
}

// Global platform stats service instance
export const platformStatsService = new PlatformStatsService();