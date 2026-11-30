import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import type { JobCategory, JobEvaluation, JobStatus, RawJob, StoredJob } from '../scrapers/types.js';

interface DbJobRow {
  id: number;
  external_id: string;
  source: StoredJob['source'];
  job_type: JobCategory;
  url: string;
  title: string;
  company: string;
  location: string;
  salary_text: string;
  tags: string;
  description: string;
  published_at: string;
  status: JobStatus;
  match_score: number | null;
  idioma_oferta: 'es' | 'en' | null;
  razon_match: string | null;
  propuesta_personalizada: string | null;
  ajustes_cv: string | null;
  error_message: string | null;
  created_at: string;
  evaluated_at: string | null;
}

function safeJsonParseArray(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function buildJobSignature(company: string, title: string): string {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const c = norm(company);
  const t = norm(title);
  return c && t ? `${c}::${t}` : '';
}

function mapRow(row: DbJobRow): StoredJob {
  return {
    ...row,
    tags: safeJsonParseArray(row.tags),
    ajustes_cv: safeJsonParseArray(row.ajustes_cv),
  };
}

export class JobDatabase {
  private db: Database.Database;

  constructor(dbPath: string) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS jobs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        external_id TEXT NOT NULL,
        source TEXT NOT NULL,
        url TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        company TEXT NOT NULL,
        location TEXT DEFAULT '',
        salary_text TEXT DEFAULT '',
        tags TEXT DEFAULT '[]',
        description TEXT NOT NULL,
        published_at TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        match_score INTEGER,
        idioma_oferta TEXT,
        razon_match TEXT,
        propuesta_personalizada TEXT,
        ajustes_cv TEXT DEFAULT '[]',
        error_message TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        evaluated_at TEXT,
        UNIQUE(source, external_id)
      );

      CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
      CREATE INDEX IF NOT EXISTS idx_jobs_score ON jobs(match_score DESC);
      CREATE INDEX IF NOT EXISTS idx_jobs_created ON jobs(created_at DESC);

      CREATE TABLE IF NOT EXISTS seen_urls (
        url TEXT PRIMARY KEY,
        source TEXT NOT NULL,
        external_id TEXT NOT NULL,
        signature TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_seen_source_ext ON seen_urls(source, external_id);
    `);

    // Migración segura para bases existentes sin columna signature o job_type
    const jobCols = this.db.prepare('PRAGMA table_info(jobs)').all() as Array<{ name: string }>;
    if (!jobCols.some((c) => c.name === 'signature')) {
      this.db.exec("ALTER TABLE jobs ADD COLUMN signature TEXT DEFAULT ''");
    }
    if (!jobCols.some((c) => c.name === 'job_type')) {
      this.db.exec("ALTER TABLE jobs ADD COLUMN job_type TEXT NOT NULL DEFAULT 'job'");
      this.db.exec("UPDATE jobs SET job_type = 'freelance' WHERE source = 'freelancer'");
    }
    const seenCols = this.db.prepare('PRAGMA table_info(seen_urls)').all() as Array<{ name: string }>;
    if (!seenCols.some((c) => c.name === 'signature')) {
      this.db.exec("ALTER TABLE seen_urls ADD COLUMN signature TEXT DEFAULT ''");
    }
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_jobs_signature ON jobs(signature)');
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_jobs_type ON jobs(job_type)');
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_seen_signature ON seen_urls(signature)');
  }

  exists(url: string, source: string, externalId: string, signature = ''): boolean {
    const inJobs = this.db
      .prepare(
        "SELECT 1 FROM jobs WHERE (url = ? OR (source = ? AND external_id = ?) OR (signature != '' AND signature = ?)) AND status != 'error' LIMIT 1"
      )
      .get(url, source, externalId, signature);
    if (inJobs) return true;

    const inSeen = this.db
      .prepare(
        "SELECT 1 FROM seen_urls WHERE url = ? OR (source = ? AND external_id = ?) OR (signature != '' AND signature = ?) LIMIT 1"
      )
      .get(url, source, externalId, signature);
    return Boolean(inSeen);
  }

  markSeen(job: RawJob): void {
    const sig = buildJobSignature(job.company, job.title);
    this.db
      .prepare('INSERT OR IGNORE INTO seen_urls (url, source, external_id, signature) VALUES (?, ?, ?, ?)')
      .run(job.url, job.source, job.externalId, sig);
  }

  deleteAndRemember(id: number, job: RawJob): void {
    this.markSeen(job);
    this.db.prepare('DELETE FROM jobs WHERE id = ?').run(id);
  }

  insertRawJob(job: RawJob, initialStatus: JobStatus = 'pending', rejectReason?: string): number | null {
    const sig = buildJobSignature(job.company, job.title);
    const jobType: JobCategory =
      job.jobType ?? (job.source === 'freelancer' || job.source === 'hn_freelance' ? 'freelance' : 'job');
    const existing = this.db
      .prepare('SELECT id, status FROM jobs WHERE url = ? OR (source = ? AND external_id = ?) LIMIT 1')
      .get(job.url, job.source, job.externalId) as { id: number; status: JobStatus } | undefined;

    if (existing) {
      if (existing.status === 'error') {
        this.db
          .prepare('UPDATE jobs SET status = ?, razon_match = ?, error_message = NULL, signature = ?, job_type = ? WHERE id = ?')
          .run(initialStatus, rejectReason ?? null, sig, jobType, existing.id);
        return existing.id;
      }
      return null;
    }

    const stmt = this.db.prepare(`
      INSERT INTO jobs (
        external_id, source, job_type, url, title, company, location, salary_text,
        tags, description, published_at, status, razon_match, signature
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      job.externalId,
      job.source,
      jobType,
      job.url,
      job.title,
      job.company,
      job.location,
      job.salaryText,
      JSON.stringify(job.tags),
      job.description,
      job.publishedAt,
      initialStatus,
      rejectReason ?? null,
      sig
    );

    return Number(result.lastInsertRowid);
  }

  saveEvaluation(id: number, evaluation: JobEvaluation, approved: boolean): void {
    const status: JobStatus = approved ? 'approved' : 'rejected';
    const stmt = this.db.prepare(`
      UPDATE jobs
      SET status = ?,
          match_score = ?,
          idioma_oferta = ?,
          razon_match = ?,
          propuesta_personalizada = ?,
          ajustes_cv = ?,
          error_message = NULL,
          evaluated_at = datetime('now')
      WHERE id = ?
    `);

    stmt.run(
      status,
      evaluation.match_score,
      evaluation.idioma_oferta,
      evaluation.razon_match,
      evaluation.propuesta_personalizada,
      JSON.stringify(evaluation.ajustes_cv),
      id
    );
  }

  markError(id: number, errorMessage: string): void {
    const stmt = this.db.prepare(`
      UPDATE jobs
      SET status = 'error',
          error_message = ?,
          evaluated_at = datetime('now')
      WHERE id = ?
    `);
    stmt.run(errorMessage, id);
  }

  updateStatus(id: number, status: JobStatus): boolean {
    const stmt = this.db.prepare('UPDATE jobs SET status = ? WHERE id = ?');
    const res = stmt.run(status, id);
    return res.changes > 0;
  }

  getJobs(filter?: { status?: string; minScore?: number; source?: string; jobType?: string }): StoredJob[] {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.status && filter.status !== 'all') {
      conditions.push('status = ?');
      params.push(filter.status);
    }
    if (filter?.minScore !== undefined && Number.isFinite(filter.minScore)) {
      conditions.push('match_score >= ?');
      params.push(filter.minScore);
    }
    if (filter?.source && filter.source !== 'all') {
      conditions.push('source = ?');
      params.push(filter.source);
    }
    if (filter?.jobType && filter.jobType !== 'all') {
      conditions.push('job_type = ?');
      params.push(filter.jobType);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT * FROM jobs
      ${whereClause}
      ORDER BY COALESCE(match_score, 0) DESC, created_at DESC
    `;
    const rows = this.db.prepare(sql).all(...params) as DbJobRow[];
    return rows.map(mapRow);
  }

  getStats(jobType?: string): {
    total: number;
    approved: number;
    applied: number;
    rejected: number;
    pending: number;
    avgScore: number;
  } {
    const whereClause = jobType && jobType !== 'all' ? 'WHERE job_type = ?' : '';
    const params = jobType && jobType !== 'all' ? [jobType] : [];
    const row = this.db
      .prepare(
        `
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
        SUM(CASE WHEN status = 'applied' THEN 1 ELSE 0 END) AS applied,
        SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
        COALESCE(AVG(CASE WHEN match_score IS NOT NULL THEN match_score END), 0) AS avgScore
      FROM jobs
      ${whereClause}
    `
      )
      .get(...params) as {
        total: number;
        approved: number | null;
        applied: number | null;
        rejected: number | null;
        pending: number | null;
        avgScore: number;
      };

    return {
      total: row.total,
      approved: row.approved ?? 0,
      applied: row.applied ?? 0,
      rejected: row.rejected ?? 0,
      pending: row.pending ?? 0,
      avgScore: Number(row.avgScore.toFixed(1)),
    };
  }

  close(): void {
    this.db.close();
  }
}
