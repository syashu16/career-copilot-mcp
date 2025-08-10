/**
 * Sharecard generation service
 * Creates shareable HTML scorecards with social media optimization
 */

import { Profile, ReadinessScore, TelemetryEventType } from '../types.js';
import { config } from '../config.js';
import { escapeHtml, formatPercentage } from '../utils/strings.js';
import { record } from './telemetry.js';

// HTML template for sharecard
const SHARECARD_TEMPLATE = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Career Readiness Scorecard - {{READINESS}}% Ready</title>
    
    <!-- Open Graph / Facebook -->
    <meta property="og:type" content="website">
    <meta property="og:url" content="{{SHARE_URL}}">
    <meta property="og:title" content="Career Readiness Score: {{READINESS}}%">
    <meta property="og:description" content="{{PERCENTILE}}th percentile • Top skills: {{STRENGTHS}} • Built with Career Copilot MCP">
    <meta property="og:image" content="{{SHARE_URL}}/og-image">
    
    <!-- Twitter -->
    <meta property="twitter:card" content="summary_large_image">
    <meta property="twitter:url" content="{{SHARE_URL}}">
    <meta property="twitter:title" content="Career Readiness Score: {{READINESS}}%">
    <meta property="twitter:description" content="{{PERCENTILE}}th percentile • Top skills: {{STRENGTHS}}">
    <meta property="twitter:image" content="{{SHARE_URL}}/og-image">
    
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            color: #333;
        }
        
        .scorecard {
            background: white;
            border-radius: 20px;
            box-shadow: 0 20px 40px rgba(0,0,0,0.1);
            padding: 40px;
            max-width: 600px;
            width: 100%;
            text-align: center;
            position: relative;
            overflow: hidden;
        }
        
        .scorecard::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 6px;
            background: linear-gradient(90deg, #4CAF50, #2196F3, #FF9800);
        }
        
        .badge {
            display: inline-block;
            background: #2563eb;
            color: white;
            padding: 8px 16px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 20px;
        }
        
        .title {
            font-size: 28px;
            font-weight: 700;
            color: #1a1a1a;
            margin-bottom: 10px;
        }
        
        .score-container {
            margin: 30px 0;
        }
        
        .score {
            font-size: 72px;
            font-weight: 800;
            background: linear-gradient(135deg, #667eea, #764ba2);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            line-height: 1;
            margin-bottom: 10px;
        }
        
        .percentile {
            font-size: 18px;
            color: #666;
            font-weight: 500;
        }
        
        .strengths-section {
            margin: 30px 0;
            padding: 25px;
            background: #f8fafc;
            border-radius: 12px;
            border-left: 4px solid #10b981;
        }
        
        .section-title {
            font-size: 16px;
            font-weight: 600;
            color: #374151;
            margin-bottom: 12px;
            text-align: left;
        }
        
        .strengths-list {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            justify-content: flex-start;
        }
        
        .strength-tag {
            background: #10b981;
            color: white;
            padding: 6px 12px;
            border-radius: 16px;
            font-size: 14px;
            font-weight: 500;
        }
        
        .gaps-section {
            margin: 20px 0;
            padding: 25px;
            background: #fef3f2;
            border-radius: 12px;
            border-left: 4px solid #f59e0b;
        }
        
        .gaps-list {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            justify-content: flex-start;
        }
        
        .gap-tag {
            background: #f59e0b;
            color: white;
            padding: 6px 12px;
            border-radius: 16px;
            font-size: 14px;
            font-weight: 500;
        }
        
        .cta-section {
            margin: 30px 0 20px;
            padding: 20px;
            background: linear-gradient(135deg, #667eea, #764ba2);
            border-radius: 12px;
            color: white;
        }
        
        .cta-text {
            font-size: 16px;
            margin-bottom: 15px;
        }
        
        .cta-code {
            background: rgba(255,255,255,0.2);
            padding: 10px 15px;
            border-radius: 8px;
            font-family: 'Monaco', 'Menlo', monospace;
            font-size: 14px;
            display: inline-block;
        }
        
        .footer {
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #e5e7eb;
            font-size: 12px;
            color: #9ca3af;
            line-height: 1.5;
        }
        
        .profile-id {
            font-family: 'Monaco', 'Menlo', monospace;
            background: #f3f4f6;
            padding: 4px 8px;
            border-radius: 4px;
            margin: 0 4px;
        }
        
        .timestamp {
            margin-top: 10px;
        }
        
        @media (max-width: 640px) {
            .scorecard {
                padding: 30px 20px;
                margin: 10px;
            }
            
            .score {
                font-size: 56px;
            }
            
            .title {
                font-size: 24px;
            }
            
            .strengths-list,
            .gaps-list {
                justify-content: center;
            }
        }
        
        .score-breakdown {
            margin: 20px 0;
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
            gap: 15px;
        }
        
        .breakdown-item {
            text-align: center;
            padding: 15px;
            background: #f8fafc;
            border-radius: 8px;
        }
        
        .breakdown-label {
            font-size: 12px;
            color: #6b7280;
            text-transform: uppercase;
            font-weight: 600;
            margin-bottom: 5px;
        }
        
        .breakdown-value {
            font-size: 20px;
            font-weight: 700;
            color: #1f2937;
        }
    </style>
</head>
<body>
    <div class="scorecard">
        <div class="badge">Career Copilot</div>
        
        <h1 class="title">Career Readiness Scorecard</h1>
        
        <div class="score-container">
            <div class="score">{{READINESS}}</div>
            <div class="percentile">{{PERCENTILE}}th percentile</div>
        </div>
        
        {{BREAKDOWN_SECTION}}
        
        <div class="strengths-section">
            <div class="section-title">🚀 Top Strengths</div>
            <div class="strengths-list">
                {{STRENGTH_TAGS}}
            </div>
        </div>
        
        {{GAPS_SECTION}}
        
        <div class="cta-section">
            <div class="cta-text">Get your own career readiness score:</div>
            <div class="cta-code">/mcp use career-copilot</div>
        </div>
        
        <div class="footer">
            <div>
                Profile <span class="profile-id">{{PROFILE_ID}}</span> • 
                Ephemeral (auto-expires) • 
                Privacy-first design
            </div>
            <div class="timestamp">Generated {{TIMESTAMP}} • Built for #BuildWithPuch</div>
        </div>
    </div>
</body>
</html>`;

export class SharecardGenerator {
  /**
   * Generate HTML sharecard for a profile's readiness score
   */
  generateSharecard(
    profile: Profile, 
    readinessScore: ReadinessScore,
    shareUrl: string
  ): string {
    try {
      // Record sharecard generation
      record({
        ts: new Date().toISOString(),
        event: 'sharecard_generated',
        profile_id: profile.id,
        meta: {
          readiness_score: readinessScore.readiness_score,
          share_url: shareUrl
        }
      });

      // Build HTML from template
      let html = SHARECARD_TEMPLATE;

      // Replace basic variables
      html = html.replace(/{{READINESS}}/g, readinessScore.readiness_score.toString());
      html = html.replace(/{{PERCENTILE}}/g, readinessScore.benchmark_percentile.toString());
      html = html.replace(/{{PROFILE_ID}}/g, profile.id.slice(0, 8));
      html = html.replace(/{{SHARE_URL}}/g, shareUrl);
      html = html.replace(/{{TIMESTAMP}}/g, new Date().toLocaleDateString());

      // Build strengths section
      const strengthTags = readinessScore.top_strengths
        .map(strength => `<span class="strength-tag">${escapeHtml(strength)}</span>`)
        .join('');
      html = html.replace(/{{STRENGTH_TAGS}}/g, strengthTags);
      html = html.replace(/{{STRENGTHS}}/g, readinessScore.top_strengths.slice(0, 3).join(', '));

      // Build gaps section (only if gaps exist)
      let gapsSection = '';
      if (readinessScore.top_gaps.length > 0) {
        const gapTags = readinessScore.top_gaps
          .map(gap => `<span class="gap-tag">${escapeHtml(gap)}</span>`)
          .join('');
        
        gapsSection = `
          <div class="gaps-section">
            <div class="section-title">📈 Growth Areas</div>
            <div class="gaps-list">
              ${gapTags}
            </div>
          </div>
        `;
      }
      html = html.replace(/{{GAPS_SECTION}}/g, gapsSection);

      // Build breakdown section
      const breakdownSection = this.buildBreakdownSection(profile, readinessScore);
      html = html.replace(/{{BREAKDOWN_SECTION}}/g, breakdownSection);

      return html;
    } catch (error) {
      console.error('Sharecard generation failed:', error);
      return this.generateFallbackSharecard(profile, readinessScore, shareUrl);
    }
  }

  /**
   * Build score breakdown section
   */
  private buildBreakdownSection(profile: Profile, readinessScore: ReadinessScore): string {
    // Calculate component scores (simplified for display)
    const skillCount = Math.min(profile.skills.length, 25);
    const skillBreadth = Math.round((skillCount / 25) * 100);
    
    const roleClarity = profile.roles.length === 1 ? 100 : 
                       profile.roles.length <= 3 ? 80 : 60;
    
    const activityScore = Math.round(
      (Math.min(profile.stats.matchesRequested / 5, 1) * 40 +
       Math.min(profile.stats.packsGenerated / 3, 1) * 40 +
       Math.min(profile.stats.gapPlansGenerated / 2, 1) * 20)
    );

    return `
      <div class="score-breakdown">
        <div class="breakdown-item">
          <div class="breakdown-label">Skills</div>
          <div class="breakdown-value">${skillBreadth}%</div>
        </div>
        <div class="breakdown-item">
          <div class="breakdown-label">Focus</div>
          <div class="breakdown-value">${roleClarity}%</div>
        </div>
        <div class="breakdown-item">
          <div class="breakdown-label">Activity</div>
          <div class="breakdown-value">${activityScore}%</div>
        </div>
      </div>
    `;
  }

  /**
   * Generate fallback sharecard for errors
   */
  private generateFallbackSharecard(
    profile: Profile, 
    readinessScore: ReadinessScore, 
    shareUrl: string
  ): string {
    return `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Career Readiness Scorecard</title>
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <style>
        body { 
            font-family: system-ui, sans-serif; 
            background: #f3f4f6; 
            padding: 20px; 
            margin: 0;
        }
        .card { 
            max-width: 500px; 
            margin: 0 auto; 
            background: white; 
            padding: 30px; 
            border-radius: 12px; 
            box-shadow: 0 4px 12px rgba(0,0,0,0.1);
            text-align: center;
        }
        .score { 
            font-size: 48px; 
            font-weight: bold; 
            color: #2563eb; 
            margin: 20px 0;
        }
        .badge { 
            background: #2563eb; 
            color: white; 
            padding: 6px 12px; 
            border-radius: 20px; 
            font-size: 12px; 
            display: inline-block;
            margin-bottom: 20px;
        }
    </style>
</head>
<body>
    <div class="card">
        <div class="badge">Career Copilot</div>
        <h1>Career Readiness Score</h1>
        <div class="score">${readinessScore.readiness_score}</div>
        <p><strong>${readinessScore.benchmark_percentile}th percentile</strong></p>
        <p>Top Skills: ${readinessScore.top_strengths.slice(0, 3).join(', ')}</p>
        <p style="margin-top: 30px; font-size: 14px; color: #666;">
            Get yours: <code>/mcp use career-copilot</code>
        </p>
    </div>
</body>
</html>`;
  }

  /**
   * Generate Open Graph image URL (placeholder for now)
   */
  generateOGImageUrl(profile: Profile, readinessScore: ReadinessScore): string {
    // In a real implementation, this would generate a dynamic image
    // For now, return a placeholder that could be implemented later
    const baseUrl = config.app.publicBaseUrl;
    const params = new URLSearchParams({
      score: readinessScore.readiness_score.toString(),
      percentile: readinessScore.benchmark_percentile.toString(),
      skills: readinessScore.top_strengths.slice(0, 2).join(',')
    });
    
    return `${baseUrl}/og-image?${params}`;
  }

  /**
   * Generate social media sharing text
   */
  generateSharingText(readinessScore: ReadinessScore): {
    twitter: string;
    linkedin: string;
    generic: string;
  } {
    const score = readinessScore.readiness_score;
    const percentile = readinessScore.benchmark_percentile;
    const topSkills = readinessScore.top_strengths.slice(0, 3).join(', ');

    return {
      twitter: `🚀 Just got my Career Readiness Score: ${score}% (${percentile}th percentile)!\n\nTop skills: ${topSkills}\n\nBuilt with Career Copilot MCP #BuildWithPuch`,
      
      linkedin: `Excited to share my Career Readiness Score: ${score}% (${percentile}th percentile)!\n\nThis comprehensive analysis highlighted my strengths in ${topSkills} and identified key growth areas.\n\nBuilt using Career Copilot MCP - a great example of how AI can provide actionable career insights.\n\n#CareerDevelopment #TechSkills #BuildWithPuch`,
      
      generic: `My Career Readiness Score: ${score}% (${percentile}th percentile). Top skills: ${topSkills}. Get yours with Career Copilot MCP!`
    };
  }

  /**
   * Record sharecard view
   */
  recordSharecardView(profileId: string, shareUrl: string, userAgent?: string): void {
    record({
      ts: new Date().toISOString(),
      event: TelemetryEventType.SHARECARD_VIEWED,
      profile_id: profileId,
      meta: {
        share_url: shareUrl,
        user_agent: userAgent,
        referrer: 'direct' // Could be enhanced to track referrer
      }
    });
  }

  /**
   * Validate sharecard HTML
   */
  validateSharecard(html: string): { valid: boolean; issues: string[] } {
    const issues: string[] = [];

    if (!html || html.length < 100) {
      issues.push('HTML too short');
    }

    if (!html.includes('<!DOCTYPE html>')) {
      issues.push('Missing DOCTYPE declaration');
    }

    if (!html.includes('og:title')) {
      issues.push('Missing Open Graph title');
    }

    if (!html.includes('twitter:card')) {
      issues.push('Missing Twitter card meta');
    }

    if (!html.includes('Career Copilot')) {
      issues.push('Missing branding');
    }

    return {
      valid: issues.length === 0,
      issues
    };
  }

  /**
   * Get sharecard generation statistics
   */
  getSharecardStats(): {
    templateSize: number;
    hasOGSupport: boolean;
    hasTwitterSupport: boolean;
  } {
    return {
      templateSize: SHARECARD_TEMPLATE.length,
      hasOGSupport: SHARECARD_TEMPLATE.includes('og:'),
      hasTwitterSupport: SHARECARD_TEMPLATE.includes('twitter:')
    };
  }
}

// Global sharecard generator instance
export const sharecardGenerator = new SharecardGenerator();