/**
 * Telemetry service for usage tracking and analytics
 * Logs events to JSONL file for leaderboard and virality metrics
 */

import fs from 'fs';
import path from 'path';
import { TelemetryEvent, PlatformStats } from '../types.js';
import { config } from '../config.js';

const DATA_DIR = 'data';
const TELEMETRY_FILE = path.join(DATA_DIR, 'telemetry.log');

/**
 * Ensure data directory exists
 */
function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

/**
 * Record a telemetry event
 */
export function record(event: TelemetryEvent): void {
  if (!config.features.enableTelemetry) {
    return;
  }

  try {
    ensureDataDir();
    
    const line = JSON.stringify(event) + '\n';
    
    // Append to file asynchronously
    fs.appendFile(TELEMETRY_FILE, line, (err) => {
      if (err) {
        console.error('Failed to write telemetry event:', err);
      }
    });
  } catch (error) {
    console.error('Telemetry recording error:', error);
  }
}

/**
 * Read all telemetry events
 */
export function readEvents(): TelemetryEvent[] {
  if (!fs.existsSync(TELEMETRY_FILE)) {
    return [];
  }

  try {
    const content = fs.readFileSync(TELEMETRY_FILE, 'utf-8');
    const lines = content.trim().split('\n').filter(line => line.trim());
    
    return lines.map(line => {
      try {
        return JSON.parse(line) as TelemetryEvent;
      } catch (error) {
        console.warn('Failed to parse telemetry line:', line);
        return null;
      }
    }).filter((event): event is TelemetryEvent => event !== null);
  } catch (error) {
    console.error('Failed to read telemetry file:', error);
    return [];
  }
}

/**
 * Get recent platform statistics
 */
export function getRecentStats(): PlatformStats {
  const events = readEvents();
  const now = new Date().toISOString();
  
  // Count events by type
  const eventCounts = events.reduce((acc, event) => {
    acc[event.event] = (acc[event.event] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Count unique profiles
  const uniqueProfiles = new Set(
    events
      .filter(e => e.profile_id)
      .map(e => e.profile_id!)
  ).size;

  return {
    events: events.length,
    active_profiles: uniqueProfiles,
    timestamp: now,
    total_resumes_processed: eventCounts['resume_ingested'] || 0,
    total_jobs_matched: eventCounts['jobs_matched'] || 0,
    total_packs_generated: eventCounts['application_pack'] || 0
  };
}

/**
 * Get events for a specific profile
 */
export function getProfileEvents(profileId: string): TelemetryEvent[] {
  const events = readEvents();
  return events.filter(event => event.profile_id === profileId);
}

/**
 * Get events within a time range
 */
export function getEventsInRange(startTime: Date, endTime: Date): TelemetryEvent[] {
  const events = readEvents();
  
  return events.filter(event => {
    const eventTime = new Date(event.ts);
    return eventTime >= startTime && eventTime <= endTime;
  });
}

/**
 * Get hourly event counts for the last 24 hours
 */
export function getHourlyStats(): Array<{ hour: string; count: number }> {
  const now = new Date();
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  
  const events = getEventsInRange(twentyFourHoursAgo, now);
  
  // Group by hour
  const hourlyData = new Map<string, number>();
  
  for (const event of events) {
    const eventTime = new Date(event.ts);
    const hourKey = eventTime.toISOString().slice(0, 13) + ':00:00.000Z';
    hourlyData.set(hourKey, (hourlyData.get(hourKey) || 0) + 1);
  }
  
  // Fill in missing hours with 0
  const result: Array<{ hour: string; count: number }> = [];
  
  for (let i = 23; i >= 0; i--) {
    const hour = new Date(now.getTime() - i * 60 * 60 * 1000);
    const hourKey = hour.toISOString().slice(0, 13) + ':00:00.000Z';
    
    result.push({
      hour: hourKey,
      count: hourlyData.get(hourKey) || 0
    });
  }
  
  return result;
}

/**
 * Get top skills mentioned in resumes (from telemetry metadata)
 */
export function getTopSkills(limit: number = 10): Array<{ skill: string; count: number }> {
  const events = readEvents();
  const skillCounts = new Map<string, number>();
  
  for (const event of events) {
    if (event.event === 'skills_extracted' && event.meta?.skills) {
      for (const skill of event.meta.skills) {
        const skillName = typeof skill === 'string' ? skill : skill.name;
        if (skillName) {
          skillCounts.set(skillName.toLowerCase(), (skillCounts.get(skillName.toLowerCase()) || 0) + 1);
        }
      }
    }
  }
  
  return Array.from(skillCounts.entries())
    .map(([skill, count]) => ({ skill, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/**
 * Get user engagement metrics
 */
export function getEngagementMetrics(): {
  averageActionsPerProfile: number;
  profilesWithMultipleActions: number;
  mostActiveProfile: { profileId: string; actionCount: number } | null;
} {
  const events = readEvents();
  const profileActions = new Map<string, number>();
  
  for (const event of events) {
    if (event.profile_id) {
      profileActions.set(event.profile_id, (profileActions.get(event.profile_id) || 0) + 1);
    }
  }
  
  const actionCounts = Array.from(profileActions.values());
  const averageActionsPerProfile = actionCounts.length > 0 
    ? actionCounts.reduce((sum, count) => sum + count, 0) / actionCounts.length 
    : 0;
  
  const profilesWithMultipleActions = actionCounts.filter(count => count > 1).length;
  
  let mostActiveProfile: { profileId: string; actionCount: number } | null = null;
  let maxActions = 0;
  
  for (const [profileId, actionCount] of profileActions.entries()) {
    if (actionCount > maxActions) {
      maxActions = actionCount;
      mostActiveProfile = { profileId, actionCount };
    }
  }
  
  return {
    averageActionsPerProfile: Math.round(averageActionsPerProfile * 100) / 100,
    profilesWithMultipleActions,
    mostActiveProfile
  };
}

/**
 * Clear old telemetry data (for maintenance)
 */
export function clearOldEvents(olderThanDays: number = 30): number {
  if (!fs.existsSync(TELEMETRY_FILE)) {
    return 0;
  }
  
  const cutoffDate = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);
  const events = readEvents();
  
  const recentEvents = events.filter(event => {
    const eventTime = new Date(event.ts);
    return eventTime >= cutoffDate;
  });
  
  const removedCount = events.length - recentEvents.length;
  
  if (removedCount > 0) {
    // Rewrite file with only recent events
    const content = recentEvents.map(event => JSON.stringify(event)).join('\n') + '\n';
    fs.writeFileSync(TELEMETRY_FILE, content);
    console.log(`Removed ${removedCount} old telemetry events`);
  }
  
  return removedCount;
}

/**
 * Export telemetry data for analysis
 */
export function exportTelemetryData(): {
  events: TelemetryEvent[];
  stats: PlatformStats;
  engagement: ReturnType<typeof getEngagementMetrics>;
  topSkills: ReturnType<typeof getTopSkills>;
  hourlyStats: ReturnType<typeof getHourlyStats>;
} {
  return {
    events: readEvents(),
    stats: getRecentStats(),
    engagement: getEngagementMetrics(),
    topSkills: getTopSkills(),
    hourlyStats: getHourlyStats()
  };
}

/**
 * Record a custom event with metadata
 */
export function recordCustomEvent(
  eventType: string, 
  profileId?: string, 
  metadata?: Record<string, any>
): void {
  record({
    ts: new Date().toISOString(),
    event: eventType,
    profile_id: profileId,
    meta: metadata
  });
}