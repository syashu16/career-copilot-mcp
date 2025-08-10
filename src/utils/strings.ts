/**
 * String manipulation and formatting utilities
 */

/**
 * Truncate string to specified length with ellipsis
 */
export function truncate(str: string, maxLength: number, suffix: string = "…"): string {
  if (!str || typeof str !== 'string') {
    return str;
  }

  if (str.length <= maxLength) {
    return str;
  }

  return str.slice(0, maxLength - suffix.length) + suffix;
}

/**
 * Capitalize first letter of each word
 */
export function titleCase(str: string): string {
  if (!str || typeof str !== 'string') {
    return str;
  }

  return str.replace(/\w\S*/g, (txt) => 
    txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
  );
}

/**
 * Convert string to kebab-case
 */
export function kebabCase(str: string): string {
  if (!str || typeof str !== 'string') {
    return str;
  }

  return str
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase();
}

/**
 * Convert string to camelCase
 */
export function camelCase(str: string): string {
  if (!str || typeof str !== 'string') {
    return str;
  }

  return str
    .replace(/(?:^\w|[A-Z]|\b\w)/g, (word, index) => 
      index === 0 ? word.toLowerCase() : word.toUpperCase()
    )
    .replace(/\s+/g, '');
}

/**
 * Clean and normalize text for processing
 */
export function normalizeText(text: string): string {
  if (!text || typeof text !== 'string') {
    return text;
  }

  return text
    .replace(/\s+/g, ' ') // Normalize whitespace
    .replace(/[^\w\s.-]/g, '') // Remove special characters except periods and hyphens
    .trim();
}

/**
 * Extract words from text (useful for skill extraction)
 */
export function extractWords(text: string, minLength: number = 2, maxLength: number = 50): string[] {
  if (!text || typeof text !== 'string') {
    return [];
  }

  return text
    .split(/[^A-Za-z0-9+#.-]/)
    .map(word => word.trim())
    .filter(word => word.length >= minLength && word.length <= maxLength)
    .map(word => word.toLowerCase());
}

/**
 * Calculate similarity between two strings (simple Jaccard similarity)
 */
export function stringSimilarity(str1: string, str2: string): number {
  if (!str1 || !str2) {
    return 0;
  }

  const words1 = new Set(extractWords(str1.toLowerCase()));
  const words2 = new Set(extractWords(str2.toLowerCase()));

  const intersection = new Set([...words1].filter(x => words2.has(x)));
  const union = new Set([...words1, ...words2]);

  return union.size === 0 ? 0 : intersection.size / union.size;
}

/**
 * Format number with appropriate precision
 */
export function formatNumber(num: number, decimals: number = 1): string {
  if (typeof num !== 'number' || isNaN(num)) {
    return '0';
  }

  return Number(num.toFixed(decimals)).toString();
}

/**
 * Format percentage
 */
export function formatPercentage(value: number, decimals: number = 1): string {
  return formatNumber(value * 100, decimals) + '%';
}

/**
 * Format salary range
 */
export function formatSalary(min?: number, max?: number): string {
  if (!min && !max) {
    return 'Not specified';
  }

  const formatAmount = (amount: number) => {
    if (amount >= 1000000) {
      return `$${(amount / 1000000).toFixed(1)}M`;
    } else if (amount >= 1000) {
      return `$${(amount / 1000).toFixed(0)}K`;
    } else {
      return `$${amount}`;
    }
  };

  if (min && max && min !== max) {
    return `${formatAmount(min)} - ${formatAmount(max)}`;
  } else {
    return formatAmount(min || max || 0);
  }
}

/**
 * Pluralize word based on count
 */
export function pluralize(word: string, count: number, suffix: string = 's'): string {
  return count === 1 ? word : word + suffix;
}

/**
 * Generate a random ID string
 */
export function generateId(prefix: string = '', length: number = 8): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = prefix;
  
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  
  return result;
}

/**
 * Escape HTML characters
 */
export function escapeHtml(text: string): string {
  if (!text || typeof text !== 'string') {
    return text;
  }

  const htmlEscapes: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };

  return text.replace(/[&<>"']/g, (match) => htmlEscapes[match] || match);
}

/**
 * Create a slug from text (URL-friendly)
 */
export function createSlug(text: string): string {
  if (!text || typeof text !== 'string') {
    return '';
  }

  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '') // Remove special characters
    .replace(/[\s_-]+/g, '-') // Replace spaces and underscores with hyphens
    .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens
}

/**
 * Highlight keywords in text (for search results)
 */
export function highlightKeywords(text: string, keywords: string[], highlightClass: string = 'highlight'): string {
  if (!text || !keywords.length) {
    return text;
  }

  let highlighted = text;
  
  for (const keyword of keywords) {
    const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
    highlighted = highlighted.replace(regex, `<span class="${highlightClass}">$&</span>`);
  }

  return highlighted;
}

/**
 * Count words in text
 */
export function wordCount(text: string): number {
  if (!text || typeof text !== 'string') {
    return 0;
  }

  return text.trim().split(/\s+/).filter(word => word.length > 0).length;
}

/**
 * Estimate reading time in minutes
 */
export function estimateReadingTime(text: string, wordsPerMinute: number = 200): number {
  const words = wordCount(text);
  return Math.ceil(words / wordsPerMinute);
}