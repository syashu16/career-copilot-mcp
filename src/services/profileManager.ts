/**
 * Profile management service
 * Handles profile lifecycle, storage, and cleanup with privacy-first approach
 */

import { v4 as uuid } from 'uuid';
import { Profile, ProfileStats, TelemetryEvent, TelemetryEventType } from '../types.js';
import { config } from '../config.js';
import { redactPII } from '../utils/pii.js';
import { record } from './telemetry.js';

export class ProfileManager {
  private profiles = new Map<string, Profile>();
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.startCleanup();
  }

  /**
   * Create a new profile from resume text
   */
  createProfile(resumeText: string): Profile {
    if (!resumeText || typeof resumeText !== 'string') {
      throw new Error('Resume text is required');
    }

    if (resumeText.length > config.limits.maxResumeLength) {
      throw new Error(`Resume text exceeds maximum length of ${config.limits.maxResumeLength} characters`);
    }

    // Check if we're at memory limit
    if (this.profiles.size >= config.app.maxProfilesInMemory) {
      this.forceCleanup();
      
      if (this.profiles.size >= config.app.maxProfilesInMemory) {
        throw new Error('System at capacity. Please try again later.');
      }
    }

    const id = uuid();
    const now = Date.now();

    const profile: Profile = {
      id,
      raw: resumeText.trim(),
      redacted: redactPII(resumeText.trim()),
      skills: [],
      roles: [],
      seniority: undefined,
      createdAt: now,
      applicationPacks: {},
      stats: {
        matchesRequested: 0,
        packsGenerated: 0,
        gapPlansGenerated: 0
      }
    };

    this.profiles.set(id, profile);

    // Record telemetry
    record({
      ts: new Date().toISOString(),
      event: TelemetryEventType.RESUME_INGESTED,
      profile_id: id,
      meta: {
        resume_length: resumeText.length,
        has_pii: resumeText !== profile.redacted
      }
    });

    return profile;
  }

  /**
   * Retrieve a profile by ID
   */
  getProfile(id: string): Profile | undefined {
    if (!id || typeof id !== 'string') {
      return undefined;
    }

    const profile = this.profiles.get(id);
    
    if (!profile) {
      return undefined;
    }

    // Check if expired
    const age = Date.now() - profile.createdAt;
    const maxAge = config.app.retentionMinutes * 60 * 1000;
    
    if (age > maxAge) {
      this.profiles.delete(id);
      return undefined;
    }

    return profile;
  }

  /**
   * Update profile with new data
   */
  updateProfile(id: string, updates: Partial<Profile>): Profile | undefined {
    const profile = this.getProfile(id);
    
    if (!profile) {
      return undefined;
    }

    // Merge updates (but protect certain fields)
    const updatedProfile: Profile = {
      ...profile,
      ...updates,
      id: profile.id, // Never allow ID changes
      createdAt: profile.createdAt, // Never allow creation time changes
      raw: profile.raw, // Never allow raw text changes after creation
    };

    this.profiles.set(id, updatedProfile);
    return updatedProfile;
  }

  /**
   * Delete a profile
   */
  deleteProfile(id: string): boolean {
    if (!id || typeof id !== 'string') {
      return false;
    }

    const existed = this.profiles.delete(id);
    
    if (existed) {
      record({
        ts: new Date().toISOString(),
        event: TelemetryEventType.PROFILE_DELETED,
        profile_id: id
      });
    }

    return existed;
  }

  /**
   * Get all active profile IDs (for admin/debugging)
   */
  getActiveProfileIds(): string[] {
    return Array.from(this.profiles.keys());
  }

  /**
   * Get profile statistics
   */
  getProfileStats(id: string): ProfileStats | undefined {
    const profile = this.getProfile(id);
    return profile?.stats;
  }

  /**
   * Update profile statistics
   */
  updateStats(id: string, updates: Partial<ProfileStats>): boolean {
    const profile = this.getProfile(id);
    
    if (!profile) {
      return false;
    }

    profile.stats = {
      ...profile.stats,
      ...updates
    };

    return true;
  }

  /**
   * Increment a specific stat counter
   */
  incrementStat(id: string, stat: keyof ProfileStats): boolean {
    const profile = this.getProfile(id);
    
    if (!profile) {
      return false;
    }

    profile.stats[stat]++;
    return true;
  }

  /**
   * Get system-wide statistics
   */
  getSystemStats(): {
    totalProfiles: number;
    activeProfiles: number;
    oldestProfile: number | null;
    newestProfile: number | null;
    memoryUsage: number;
  } {
    const now = Date.now();
    const profiles = Array.from(this.profiles.values());
    
    let oldestProfile: number | null = null;
    let newestProfile: number | null = null;

    if (profiles.length > 0) {
      const timestamps = profiles.map(p => p.createdAt);
      oldestProfile = Math.min(...timestamps);
      newestProfile = Math.max(...timestamps);
    }

    return {
      totalProfiles: profiles.length,
      activeProfiles: profiles.length,
      oldestProfile,
      newestProfile,
      memoryUsage: this.estimateMemoryUsage()
    };
  }

  /**
   * Clean up expired profiles
   */
  cleanup(): number {
    const now = Date.now();
    const maxAge = config.app.retentionMinutes * 60 * 1000;
    let removedCount = 0;

    for (const [id, profile] of this.profiles.entries()) {
      const age = now - profile.createdAt;
      
      if (age > maxAge) {
        this.profiles.delete(id);
        removedCount++;
      }
    }

    if (removedCount > 0) {
      console.log(`Cleaned up ${removedCount} expired profiles`);
    }

    return removedCount;
  }

  /**
   * Force cleanup of oldest profiles when at capacity
   */
  private forceCleanup(): number {
    const profiles = Array.from(this.profiles.entries());
    
    // Sort by creation time (oldest first)
    profiles.sort(([, a], [, b]) => a.createdAt - b.createdAt);
    
    // Remove oldest 25% of profiles
    const toRemove = Math.ceil(profiles.length * 0.25);
    let removedCount = 0;

    for (let i = 0; i < toRemove && i < profiles.length; i++) {
      const [id] = profiles[i];
      this.profiles.delete(id);
      removedCount++;
    }

    console.log(`Force cleanup removed ${removedCount} profiles due to capacity limit`);
    return removedCount;
  }

  /**
   * Start automatic cleanup process
   */
  private startCleanup(): void {
    if (this.cleanupInterval) {
      return;
    }

    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, config.app.cleanupIntervalMs);

    console.log(`Profile cleanup started (interval: ${config.app.cleanupIntervalMs}ms)`);
  }

  /**
   * Stop automatic cleanup process
   */
  stopCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
      console.log('Profile cleanup stopped');
    }
  }

  /**
   * Estimate memory usage of stored profiles
   */
  private estimateMemoryUsage(): number {
    let totalSize = 0;

    for (const profile of this.profiles.values()) {
      // Rough estimation in bytes
      totalSize += JSON.stringify(profile).length * 2; // UTF-16 encoding
    }

    return totalSize;
  }

  /**
   * Export profile data (for debugging/admin)
   */
  exportProfile(id: string): any {
    const profile = this.getProfile(id);
    
    if (!profile) {
      return null;
    }

    // Return sanitized version without raw resume text
    return {
      id: profile.id,
      skills: profile.skills,
      roles: profile.roles,
      seniority: profile.seniority,
      createdAt: profile.createdAt,
      stats: profile.stats,
      applicationPackCount: Object.keys(profile.applicationPacks || {}).length
    };
  }

  /**
   * Validate profile data integrity
   */
  validateProfile(profile: Profile): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!profile.id || typeof profile.id !== 'string') {
      errors.push('Invalid or missing profile ID');
    }

    if (!profile.raw || typeof profile.raw !== 'string') {
      errors.push('Invalid or missing raw resume text');
    }

    if (!Array.isArray(profile.skills)) {
      errors.push('Skills must be an array');
    }

    if (!Array.isArray(profile.roles)) {
      errors.push('Roles must be an array');
    }

    if (typeof profile.createdAt !== 'number') {
      errors.push('Invalid creation timestamp');
    }

    if (!profile.stats || typeof profile.stats !== 'object') {
      errors.push('Invalid stats object');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Destroy the profile manager and cleanup resources
   */
  destroy(): void {
    this.stopCleanup();
    this.profiles.clear();
    console.log('Profile manager destroyed');
  }
}

// Global profile manager instance
export const profileManager = new ProfileManager();