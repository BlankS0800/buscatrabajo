import 'dotenv/config';
import path from 'node:path';

function parseList(raw: string | undefined, fallback: string[]): string[] {
  if (!raw || !raw.trim()) return fallback;
  const items = raw
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  if (items.includes('c')) {
    console.warn(
      '⚠ Aviso: Se detectó "c" en EXCLUDED_KEYWORDS (probablemente por un "#" sin comillas en "c#" dentro de .env). ' +
      'Se omitirá "c" para evitar descartar todas las vacantes. Envuelve EXCLUDED_KEYWORDS="..." entre comillas dobles en tu .env.'
    );
    return items.filter((item) => item !== 'c');
  }

  return items;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(raw ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const DEFAULT_SEARCH_KEYWORDS = [
  'react',
  'typescript',
  'javascript',
  'next.js',
  'nextjs',
  'node.js',
  'nodejs',
  'nestjs',
  'express',
  'laravel',
  'php',
  'python',
  'postgresql',
  'sql',
  'supabase',
  'kotlin',
  'android',
  'docker',
  'tailwind',
  'full-stack',
  'fullstack',
  'full stack',
  'backend',
  'frontend',
  'software engineer',
  'web developer',
  'software developer',
  'desarrollador',
  'programador',
  'ingeniero de software',
  'desarrollo web',
  'desarrollador full stack',
  'desarrollador backend',
  'desarrollador frontend',
  'api',
  'ai',
];

const DEFAULT_EXCLUDED_KEYWORDS = [
  'c++',
  'c#',
  '.net',
  'asp.net',
  'senior',
  'staff engineer',
  'principal engineer',
  'tech lead',
  '3+ years',
  '4+ years',
  '5+ years',
  '6+ years',
  '7+ years',
  '8+ years',
  '10+ years',
  'rust',
  'golang',
  'ruby on rails',
  'salesforce',
  'sap',
  'cobol',
  'mainframe',
  'ios swift',
  'flutter',
];

export const config = {
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() ?? '',
  geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash',
  geminiTriageModel: process.env.GEMINI_TRIAGE_MODEL?.trim() || 'gemini-3.5-flash-lite',
  minMatchScore: parsePositiveInt(process.env.MIN_MATCH_SCORE, 6),
  minMonthlyUsd: parsePositiveInt(process.env.MIN_MONTHLY_USD, 500),
  minLocalRelevance: parsePositiveInt(process.env.MIN_LOCAL_RELEVANCE, 4),
  maxJobsPerScan: parsePositiveInt(process.env.MAX_JOBS_PER_SCAN, 200),
  port: parsePositiveInt(process.env.PORT, 3000),
  searchKeywords: parseList(process.env.SEARCH_KEYWORDS, DEFAULT_SEARCH_KEYWORDS),
  excludedKeywords: parseList(process.env.EXCLUDED_KEYWORDS, DEFAULT_EXCLUDED_KEYWORDS),
  sqliteDbPath: path.resolve(process.cwd(), process.env.SQLITE_DB_PATH || './data/jobs.db'),
  outputDir: path.resolve(process.cwd(), process.env.OUTPUT_DIR || './output'),
  cvPath: path.resolve(process.cwd(), process.env.CV_PATH || './cv_maestro.md'),
} as const;

export function requireGeminiApiKey(): string {
  if (!config.geminiApiKey || config.geminiApiKey === 'tu_api_key_de_gemini_aqui') {
    throw new Error(
      'Falta GEMINI_API_KEY en el archivo .env. Copia .env.example a .env y configura tu clave de Google AI Studio.'
    );
  }
  return config.geminiApiKey;
}
