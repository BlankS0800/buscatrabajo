import express from 'express';
import { config } from '../config/env.js';
import { JobDatabase } from '../db/sqlite.js';
import { runScanPipeline } from '../scanPipeline.js';
import { scrapeFreelanceSources } from '../scrapers/freelanceIndex.js';
import { scrapeAllSources } from '../scrapers/index.js';
import { scrapeSmallProjects } from '../scrapers/smallProjectsIndex.js';
import type { JobStatus } from '../scrapers/types.js';
import { renderDashboardHtml } from './dashboardHtml.js';
import { exportApprovedToMarkdown } from './markdownExporter.js';

let scanInProgress = false;

export function startDashboardServer(): void {
  const db = new JobDatabase(config.sqliteDbPath);
  const app = express();
  app.use(express.json());

  app.get('/', (_req, res) => {
    res.type('html').send(renderDashboardHtml(config.minMonthlyUsd));
  });

  app.get('/api/jobs', (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : 'approved';
    const source = typeof req.query.source === 'string' ? req.query.source : 'all';
    const jobType = typeof req.query.jobType === 'string' ? req.query.jobType : 'all';
    const jobs = db.getJobs({ status, source, jobType });
    res.json(jobs);
  });

  app.get('/api/stats', (req, res) => {
    const jobType = typeof req.query.jobType === 'string' ? req.query.jobType : 'all';
    res.json(db.getStats(jobType));
  });

  app.patch('/api/jobs/:id/status', (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const status = req.body?.status as JobStatus | undefined;
    const allowed: JobStatus[] = ['approved', 'applied', 'rejected', 'pending'];
    if (!Number.isFinite(id) || !status || !allowed.includes(status)) {
      res.status(400).json({ error: 'Parámetros inválidos' });
      return;
    }
    const updated = db.updateStatus(id, status);
    res.json({ updated });
  });

  app.post('/api/export-markdown', (_req, res) => {
    const jobs = db.getJobs({ status: 'all' });
    const file = exportApprovedToMarkdown(jobs, config.outputDir);
    res.json({ file });
  });

  app.post('/api/scan', async (req, res) => {
    if (scanInProgress) {
      res.status(409).json({ error: 'Ya hay un escaneo en progreso.' });
      return;
    }
    const mode = String(req.body?.mode || 'small_project');
    scanInProgress = true;
    try {
      if (mode === 'job' || mode === 'all') {
        await runScanPipeline({
          mode: 'job',
          title: 'Escaneo web: Empleos remotos',
          scrape: scrapeAllSources,
          minMonthlyUsd: config.minMonthlyUsd,
          minLocalRelevance: config.minLocalRelevance,
        });
      }
      if (mode === 'freelance' || mode === 'all') {
        await runScanPipeline({
          mode: 'freelance',
          title: 'Escaneo web: Freelance / Proyectos',
          scrape: scrapeFreelanceSources,
          minMonthlyUsd: 0,
          minLocalRelevance: 2,
          exportPrefix: 'freelance',
        });
      }
      if (mode === 'small_project' || mode === 'all') {
        await runScanPipeline({
          mode: 'small_project',
          relevanceMode: 'freelance',
          title: 'Escaneo web: Proyectos Pequeños',
          scrape: scrapeSmallProjects,
          minMonthlyUsd: 0,
          minLocalRelevance: 2,
          exportPrefix: 'small-projects',
          skipAi: true,
        });
      }
      res.json({ ok: true, mode });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: message });
    } finally {
      scanInProgress = false;
    }
  });

  app.listen(config.port, () => {
    console.log(`\n🚀 EmpleoRadar UI disponible en: http://localhost:${config.port}`);
    console.log('   Presiona Ctrl+C para detener el servidor.\n');
  });
}
