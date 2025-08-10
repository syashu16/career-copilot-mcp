/**
 * PII (Personally Identifiable Information) redaction utilities
 * Removes sensitive information before processing or embedding
 */

// Regex patterns for common PII
const EMAIL_PATTERN = /\b[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_PATTERN = /\+?\d[\d\s().-]{7,}\d/g;
const ADDRESS_PATTERN = /\b\d{1,5}\s+\w+\s+(Street|St|Ave|Avenue|Rd|Road|Blvd|Boulevard|Lane|Ln|Drive|Dr|Court|Ct|Place|Pl|Way|Circle|Cir)\b/gi;
const SSN_PATTERN = /\b\d{3}-?\d{2}-?\d{4}\b/g;
const CREDIT_CARD_PATTERN = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const ZIP_CODE_PATTERN = /\b\d{5}(-\d{4})?\b/g;

// Common PII replacement tokens
const REPLACEMENTS = {
  email: '[EMAIL]',
  phone: '[PHONE]',
  address: '[ADDRESS]',
  ssn: '[SSN]',
  creditCard: '[CREDIT_CARD]',
  zipCode: '[ZIP_CODE]'
} as const;

/**
 * Redacts PII from text while preserving structure and readability
 */
export function redactPII(text: string): string {
  if (!text || typeof text !== 'string') {
    return text;
  }

  let redacted = text;

  // Redact emails
  redacted = redacted.replace(EMAIL_PATTERN, REPLACEMENTS.email);

  // Redact phone numbers
  redacted = redacted.replace(PHONE_PATTERN, REPLACEMENTS.phone);

  // Redact addresses
  redacted = redacted.replace(ADDRESS_PATTERN, REPLACEMENTS.address);

  // Redact SSNs
  redacted = redacted.replace(SSN_PATTERN, REPLACEMENTS.ssn);

  // Redact credit card numbers
  redacted = redacted.replace(CREDIT_CARD_PATTERN, REPLACEMENTS.creditCard);

  // Redact ZIP codes (but preserve general location info)
  redacted = redacted.replace(ZIP_CODE_PATTERN, REPLACEMENTS.zipCode);

  return redacted;
}

/**
 * Checks if text contains potential PII
 */
export function containsPII(text: string): boolean {
  if (!text || typeof text !== 'string') {
    return false;
  }

  return (
    EMAIL_PATTERN.test(text) ||
    PHONE_PATTERN.test(text) ||
    ADDRESS_PATTERN.test(text) ||
    SSN_PATTERN.test(text) ||
    CREDIT_CARD_PATTERN.test(text)
  );
}

/**
 * Extracts PII types found in text (for logging/debugging)
 */
export function detectPIITypes(text: string): string[] {
  if (!text || typeof text !== 'string') {
    return [];
  }

  const types: string[] = [];

  if (EMAIL_PATTERN.test(text)) types.push('email');
  if (PHONE_PATTERN.test(text)) types.push('phone');
  if (ADDRESS_PATTERN.test(text)) types.push('address');
  if (SSN_PATTERN.test(text)) types.push('ssn');
  if (CREDIT_CARD_PATTERN.test(text)) types.push('creditCard');

  return types;
}

/**
 * Sanitizes text for safe embedding while preserving semantic meaning
 * More aggressive than redactPII - removes all potential identifiers
 */
export function sanitizeForEmbedding(text: string): string {
  if (!text || typeof text !== 'string') {
    return text;
  }

  let sanitized = redactPII(text);

  // Remove specific company names that might be identifying
  // (Keep generic terms like "company", "organization")
  sanitized = sanitized.replace(/\b[A-Z][a-z]+\s+(Inc|LLC|Corp|Corporation|Ltd|Limited)\b/g, '[COMPANY]');

  // Remove specific university names but keep degree types
  sanitized = sanitized.replace(/\bUniversity of [A-Z][a-z\s]+/g, '[UNIVERSITY]');
  sanitized = sanitized.replace(/\b[A-Z][a-z\s]+ University\b/g, '[UNIVERSITY]');

  // Remove specific dates that might be identifying (keep relative terms)
  sanitized = sanitized.replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}\b/g, '[DATE]');
  sanitized = sanitized.replace(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g, '[DATE]');

  return sanitized;
}

/**
 * Validates that text is safe for processing (no sensitive data leaked)
 */
export function validateSafeText(text: string): { safe: boolean; issues: string[] } {
  const issues: string[] = [];

  if (containsPII(text)) {
    const piiTypes = detectPIITypes(text);
    issues.push(`Contains PII: ${piiTypes.join(', ')}`);
  }

  // Check for other potentially sensitive patterns
  if (/\bpassword\b/i.test(text)) {
    issues.push('Contains password reference');
  }

  if (/\bapi[_\s]?key\b/i.test(text)) {
    issues.push('Contains API key reference');
  }

  if (/\btoken\b/i.test(text)) {
    issues.push('Contains token reference');
  }

  return {
    safe: issues.length === 0,
    issues
  };
}