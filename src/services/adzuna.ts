/**
 * Adzuna API integration service
 * Handles job search with caching and mock fallback
 */

import fetch from 'node-fetch';
import { RawJob } from '../types.js';
import { config, hasAdzunaCredentials } from '../config.js';
import { jobCache } from '../utils/cache.js';

export class AdzunaService {
  private baseUrl: string;
  private appId: string;
  private appKey: string;

  constructor() {
    this.baseUrl = config.adzuna.baseUrl;
    this.appId = config.adzuna.appId;
    this.appKey = config.adzuna.appKey;
  }

  /**
   * Search for jobs using Adzuna API or mock data
   */
  async searchJobs(query: string, limit: number = 20, location?: string): Promise<RawJob[]> {
    const cacheKey = `adzuna:${query}:${location || 'us'}:${limit}`;
    
    // Check cache first
    const cached = jobCache.get<RawJob[]>(cacheKey);
    if (cached) {
      return cached.slice(0, limit);
    }

    let jobs: RawJob[];

    if (hasAdzunaCredentials()) {
      try {
        jobs = await this.searchAdzunaAPI(query, limit, location);
      } catch (error) {
        console.warn('Adzuna API failed, falling back to mock data:', error);
        jobs = this.generateMockJobs(query, limit);
      }
    } else {
      console.log('No Adzuna credentials, using mock data');
      jobs = this.generateMockJobs(query, limit);
    }

    // Cache results
    jobCache.set(cacheKey, jobs);
    
    return jobs;
  }

  /**
   * Search using actual Adzuna API
   */
  private async searchAdzunaAPI(query: string, limit: number, location?: string): Promise<RawJob[]> {
    const country = location || config.adzuna.country;
    const url = `${this.baseUrl}/${country}/search/1`;
    
    const params = new URLSearchParams({
      app_id: this.appId,
      app_key: this.appKey,
      results_per_page: Math.min(limit, 50).toString(),
      what: query,
      content_type: 'application/json'
    });

    const response = await fetch(`${url}?${params}`, {
      method: 'GET',
      headers: {
        'User-Agent': 'Career-Copilot-MCP/1.0'
      },
      timeout: config.limits.requestTimeoutMs
    });

    if (!response.ok) {
      throw new Error(`Adzuna API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json() as any;
    
    if (!data.results || !Array.isArray(data.results)) {
      throw new Error('Invalid Adzuna API response format');
    }

    return data.results.map((job: any) => this.normalizeAdzunaJob(job));
  }

  /**
   * Normalize Adzuna job data to our format
   */
  private normalizeAdzunaJob(job: any): RawJob {
    return {
      id: job.id?.toString() || `adzuna-${Date.now()}-${Math.random()}`,
      title: job.title || 'Untitled Position',
      company: job.company?.display_name || 'Unknown Company',
      location: job.location?.display_name || 'Location not specified',
      salary_min: job.salary_min ? Math.round(job.salary_min) : undefined,
      salary_max: job.salary_max ? Math.round(job.salary_max) : undefined,
      description: job.description || '',
      created: job.created || new Date().toISOString(),
      redirect_url: job.redirect_url || '#'
    };
  }

  /**
   * Generate mock job data for testing/fallback
   */
  private generateMockJobs(query: string, limit: number): RawJob[] {
    const companies = [
      'TechCorp', 'InnovateLabs', 'DataDyne', 'CloudFirst', 'DevStudio',
      'ScaleUp Inc', 'NextGen Solutions', 'AgileWorks', 'CodeCraft', 'ByteForge'
    ];

    const locations = [
      'San Francisco, CA', 'New York, NY', 'Seattle, WA', 'Austin, TX', 'Remote',
      'Boston, MA', 'Denver, CO', 'Chicago, IL', 'Los Angeles, CA', 'Portland, OR'
    ];

    const jobTitles = this.generateJobTitles(query);
    const jobs: RawJob[] = [];

    for (let i = 0; i < Math.min(limit, 20); i++) {
      const company = companies[i % companies.length];
      const location = locations[i % locations.length];
      const title = jobTitles[i % jobTitles.length];
      
      const baseSalary = 80000 + (i * 5000);
      const salaryVariation = Math.random() * 40000;
      
      jobs.push({
        id: `mock-${Date.now()}-${i}`,
        title,
        company,
        location,
        salary_min: Math.round(baseSalary + salaryVariation),
        salary_max: Math.round(baseSalary + salaryVariation + 20000 + Math.random() * 30000),
        description: this.generateJobDescription(title, query, company),
        created: new Date(Date.now() - (i * 3600 * 1000)).toISOString(),
        redirect_url: `https://example.com/jobs/mock-${i}`
      });
    }

    return jobs;
  }

  /**
   * Generate relevant job titles based on query
   */
  private generateJobTitles(query: string): string[] {
    const queryLower = query.toLowerCase();
    const baseTitles: string[] = [];

    // Programming language specific titles
    if (queryLower.includes('python')) {
      baseTitles.push('Python Developer', 'Senior Python Engineer', 'Python Backend Developer');
    }
    if (queryLower.includes('javascript') || queryLower.includes('react')) {
      baseTitles.push('Frontend Developer', 'React Developer', 'JavaScript Engineer');
    }
    if (queryLower.includes('java')) {
      baseTitles.push('Java Developer', 'Senior Java Engineer', 'Java Backend Developer');
    }
    if (queryLower.includes('data') || queryLower.includes('ml')) {
      baseTitles.push('Data Scientist', 'ML Engineer', 'Data Engineer');
    }
    if (queryLower.includes('devops') || queryLower.includes('aws')) {
      baseTitles.push('DevOps Engineer', 'Cloud Engineer', 'Site Reliability Engineer');
    }

    // Generic titles if no specific matches
    if (baseTitles.length === 0) {
      baseTitles.push(
        'Software Engineer',
        'Full Stack Developer',
        'Senior Software Engineer',
        'Backend Developer',
        'Frontend Developer'
      );
    }

    // Add seniority variations
    const allTitles = [...baseTitles];
    baseTitles.forEach(title => {
      if (!title.includes('Senior') && !title.includes('Lead')) {
        allTitles.push(`Senior ${title}`);
        allTitles.push(`Lead ${title}`);
      }
    });

    return allTitles;
  }

  /**
   * Generate realistic job description
   */
  private generateJobDescription(title: string, query: string, company: string): string {
    const skills = query.split(' ').filter(s => s.length > 2);
    const primarySkills = skills.slice(0, 5);
    
    const responsibilities = [
      'Design and develop scalable software solutions',
      'Collaborate with cross-functional teams to deliver high-quality products',
      'Write clean, maintainable, and well-documented code',
      'Participate in code reviews and technical discussions',
      'Contribute to architectural decisions and technical strategy'
    ];

    const requirements = [
      `Strong experience with ${primarySkills.join(', ')}`,
      'Excellent problem-solving and analytical skills',
      'Experience with agile development methodologies',
      'Strong communication and teamwork abilities',
      'Bachelor\'s degree in Computer Science or related field'
    ];

    return `${company} is seeking a talented ${title} to join our growing team.

Responsibilities:
${responsibilities.map(r => `• ${r}`).join('\n')}

Requirements:
${requirements.map(r => `• ${r}`).join('\n')}

We offer competitive compensation, comprehensive benefits, and opportunities for professional growth in a collaborative environment.`;
  }

  /**
   * Get job categories from Adzuna (if available)
   */
  async getCategories(): Promise<Array<{ id: string; name: string }>> {
    if (!hasAdzunaCredentials()) {
      return this.getMockCategories();
    }

    try {
      const url = `${this.baseUrl}/${config.adzuna.country}/categories`;
      const params = new URLSearchParams({
        app_id: this.appId,
        app_key: this.appKey
      });

      const response = await fetch(`${url}?${params}`);
      
      if (!response.ok) {
        throw new Error(`Categories API error: ${response.status}`);
      }

      const data = await response.json() as any;
      
      if (data.results) {
        return Object.entries(data.results).map(([id, name]) => ({
          id,
          name: name as string
        }));
      }

      return this.getMockCategories();
    } catch (error) {
      console.warn('Failed to fetch categories:', error);
      return this.getMockCategories();
    }
  }

  /**
   * Mock job categories
   */
  private getMockCategories(): Array<{ id: string; name: string }> {
    return [
      { id: 'it-jobs', name: 'IT Jobs' },
      { id: 'engineering-jobs', name: 'Engineering Jobs' },
      { id: 'graduate-jobs', name: 'Graduate Jobs' },
      { id: 'part-time-jobs', name: 'Part Time Jobs' },
      { id: 'contract-jobs', name: 'Contract Jobs' }
    ];
  }

  /**
   * Get service statistics
   */
  getStats(): {
    hasCredentials: boolean;
    cacheSize: number;
    provider: string;
  } {
    return {
      hasCredentials: hasAdzunaCredentials(),
      cacheSize: jobCache.getStats().size,
      provider: hasAdzunaCredentials() ? 'adzuna' : 'mock'
    };
  }

  /**
   * Clear job cache
   */
  clearCache(): void {
    jobCache.clear();
  }
}

// Global Adzuna service instance
export const adzunaService = new AdzunaService();