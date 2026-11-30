import Parser from 'rss-parser';
import type { RawJob } from './types.js';

export const POLITE_USER_AGENT =
  'EmpleoRadar/1.0 (Personal Job Search Assistant; Ethical RSS/API Reader)';

export const rssParser = new Parser({
  timeout: 15000,
  headers: {
    'User-Agent': POLITE_USER_AGENT,
    Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
  },
});

export function stripHtml(input: string): string {
  if (!input) return '';
  return input
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: {
      'User-Agent': POLITE_USER_AGENT,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} al consultar ${url}`);
  }

  return (await response.json()) as T;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsKeyword(haystack: string, keyword: string): boolean {
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(keyword)}($|[^a-z0-9])`, 'i');
  return pattern.test(haystack);
}

const SENIOR_TITLE_REGEX =
  /\b(senior|sr\.?|staff|principal|tech lead|team lead|engineering manager|architect|head of|director|vp|vice president|chief)\b/i;

const EXPERIENCE_3PLUS_REGEX =
  /\b(?:(?:[3-9]|1\d)\s*\+\s*(?:years?|yrs?|años?|anos?)|(?:at least|minimum(?: of)?|min\.?|más de|mas de)\s+(?:[3-9]|1\d)\s+(?:years?|yrs?|años?|anos?)|(?:[3-9]|1\d)\s*[-–]\s*(?:[4-9]|1\d)\s+(?:years?|yrs?|años?|anos?))\b/i;

const NON_DEV_TITLE_REGEX =
  /\b(customer support|technical support|sales|account executive|marketing|recruiter|human resources|data entry|interpreter|translator|copywriter|virtual assistant|scrum master|product manager|project manager|finance|accountant|legal|nurse|teacher|tutor|data annotator|video editor|graphic designer)\b/i;

const DEV_TITLE_ALLOW_REGEX =
  /\b(developer|engineer|programador|desarrollador|full-?stack|backend|frontend|software|web|mobile|react|node|laravel|kotlin|typescript)\b/i;

const RESTRICTED_LOCATION_REGEX =
  /\b(us[\s-]?only|usa[\s-]?only|u\.s\.[\s-]?only|w2[\s-]?only|must reside in the us|us work authorization|authorized to work in the (?:us|united states)|eu citizens only|eu work permit|security clearance|uk[\s-]?only|canada[\s-]?only|only open to (?:us|uk|eu) residents)\b/i;

const BOILERPLATE_LINE_REGEX =
  /\b(equal opportunity employer|eeo|without regard to race|sexual orientation|gender identity|veteran status|disability status|reasonable accommodation|privacy policy|cookie policy|terms of service|how to apply|click apply|all qualified applicants)\b/i;

const PRIORITY_LINE_REGEX =
  /\b(require|must have|experience|skills|stack|tech|responsibilit|requisit|conocimiento|salario|salary|compensation|react|typescript|javascript|node|nestjs|laravel|postgres|kotlin|next\.?js|docker|python|php|sql|api|remote|remoto)\b/i;

export function isSalaryBelowMinimum(salaryText: string, minMonthlyUsd: number): boolean {
  if (!salaryText) return false;
  const text = salaryText.toLowerCase();
  if (!/(\$|usd)/.test(text)) return false;

  const nums = Array.from(text.matchAll(/\d[\d,]*(?:\.\d+)?/g))
    .map((m) => Number.parseFloat(m[0].replace(/,/g, '')))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (nums.length === 0) return false;

  const maxAmount = Math.max(...nums);
  if (/(\/\s*yr|\/\s*year|per year|annual|yearly|a\.?n\.?n\.?u\.?a\.?l)/i.test(text)) {
    return maxAmount < minMonthlyUsd * 12;
  }
  if (/(\/\s*mo|\/\s*month|per month|monthly|mes)/i.test(text)) {
    return maxAmount < minMonthlyUsd;
  }
  return false;
}

export function condenseJobDescription(raw: string, maxChars = 1800): string {
  if (!raw) return '';
  const lines = raw
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2 && !BOILERPLATE_LINE_REGEX.test(l));

  const joined = lines.join('\n');
  if (joined.length <= maxChars) return joined;

  // Prioriza líneas técnicas/requisitos y conserva el inicio como contexto
  const priority: string[] = [];
  const normal: string[] = [];
  for (const line of lines) {
    if (PRIORITY_LINE_REGEX.test(line)) {
      priority.push(line);
    } else {
      normal.push(line);
    }
  }

  const ordered = [...priority, ...normal];
  let out = '';
  for (const line of ordered) {
    if (out.length + line.length + 1 > maxChars) break;
    out += (out ? '\n' : '') + line;
  }
  return out || joined.slice(0, maxChars);
}

const CORE_STACK_KEYWORDS = new Set([
  'react',
  'typescript',
  'next.js',
  'nextjs',
  'node.js',
  'nodejs',
  'nestjs',
  'laravel',
  'postgresql',
  'kotlin',
]);

const SECONDARY_DEV_KEYWORDS = new Set([
  'full-stack',
  'fullstack',
  'full stack',
  'desarrollador',
  'programador',
  'software engineer',
  'web developer',
  'software developer',
  'ingeniero de software',
  'desarrollo web',
  'desarrollador full stack',
  'desarrollador backend',
  'desarrollador frontend',
  'javascript',
  'express',
  'php',
  'python',
  'sql',
  'supabase',
  'android',
  'docker',
  'tailwind',
  'backend',
  'frontend',
]);

const FREELANCE_PRODUCT_KEYWORDS = new Set([
  'website',
  'landing page',
  'web app',
  'web application',
  'mobile app',
  'android app',
  'business website',
  'small business',
  'ecommerce',
  'online store',
  'booking',
  'inventory',
  'dashboard',
  'admin panel',
  'cms',
  'crm',
  'portfolio',
  'wordpress',
  'shopify',
  'pagina web',
  'página web',
  'sitio web',
  'tienda online',
  'sistema',
  'aplicacion',
  'aplicación',
  'tesis',
  'proyecto',
  'mvp',
  'crud',
  'bounty',
]);

const MIN_LOCAL_RELEVANCE_SCORE = 3;

export function calculateLocalRelevance(
  job: RawJob,
  searchKeywords: string[],
  mode: 'job' | 'freelance' = 'job'
): number {
  const titleAndTags = `${job.title} ${job.tags.join(' ')}`.toLowerCase();
  const description = job.description.toLowerCase();
  const matched = new Set<string>();
  let score = 0;

  const allKeywords = new Set([
    ...CORE_STACK_KEYWORDS,
    ...SECONDARY_DEV_KEYWORDS,
    ...(mode === 'freelance' ? FREELANCE_PRODUCT_KEYWORDS : []),
    ...searchKeywords,
  ]);
  for (const kw of allKeywords) {
    if (matched.has(kw)) continue;
    const inTitleOrTags = containsKeyword(titleAndTags, kw);
    const inDescription = !inTitleOrTags && containsKeyword(description, kw);
    if (!inTitleOrTags && !inDescription) continue;

    matched.add(kw);
    if (CORE_STACK_KEYWORDS.has(kw)) {
      score += inTitleOrTags ? 3 : 2;
    } else if (SECONDARY_DEV_KEYWORDS.has(kw)) {
      score += inTitleOrTags ? 2 : 1;
    } else if (mode === 'freelance' && FREELANCE_PRODUCT_KEYWORDS.has(kw)) {
      score += inTitleOrTags ? 2 : 1;
    } else {
      score += 1;
    }
  }

  return score;
}

export function matchesSearchCriteria(
  job: RawJob,
  searchKeywords: string[],
  excludedKeywords: string[],
  minLocalRelevance = 4,
  minMonthlyUsd = 500,
  mode: 'job' | 'freelance' = 'job'
): { matches: boolean; reason?: string } {
  if (SENIOR_TITLE_REGEX.test(job.title)) {
    return {
      matches: false,
      reason: `Descartada por nivel senior/liderazgo en título: "${job.title}"`,
    };
  }

  if (NON_DEV_TITLE_REGEX.test(job.title) && !DEV_TITLE_ALLOW_REGEX.test(job.title)) {
    return {
      matches: false,
      reason: `Descartada por rol no relacionado a desarrollo: "${job.title}"`,
    };
  }

  if (isSalaryBelowMinimum(job.salaryText, minMonthlyUsd)) {
    return {
      matches: false,
      reason: `Descartada por salario inferior a $${minMonthlyUsd} USD/mes (${job.salaryText}).`,
    };
  }

  const locationAndDesc = `${job.location} ${job.description}`.toLowerCase();
  if (RESTRICTED_LOCATION_REGEX.test(locationAndDesc)) {
    return {
      matches: false,
      reason: 'Descartada por restricción geográfica/visa incompatible (ej. US/EU only).',
    };
  }

  const haystack = `${job.title} ${job.tags.join(' ')} ${job.description}`.toLowerCase();

  if (EXPERIENCE_3PLUS_REGEX.test(haystack)) {
    return {
      matches: false,
      reason: 'Descartada por exigir +3 años de experiencia.',
    };
  }

  for (const excluded of excludedKeywords) {
    if (containsKeyword(haystack, excluded)) {
      return {
        matches: false,
        reason: `Descartada por palabra clave excluida: "${excluded}"`,
      };
    }
  }

  const relevanceScore = calculateLocalRelevance(job, searchKeywords, mode);
  if (relevanceScore < minLocalRelevance) {
    return {
      matches: false,
      reason: `Baja relevancia local (${relevanceScore} pts < ${minLocalRelevance}): no coincide suficiente con tu stack.`,
    };
  }

  return { matches: true };
}
