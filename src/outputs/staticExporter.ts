import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config/env.js';
import { JobDatabase } from '../db/sqlite.js';
import { renderDashboardHtml } from './dashboardHtml.js';

export function exportStaticDashboard(docsDir = path.resolve(process.cwd(), 'docs')): {
  htmlPath: string;
  jsonPath: string;
  count: number;
} {
  const dataDir = path.join(docsDir, 'data');
  fs.mkdirSync(dataDir, { recursive: true });

  const db = new JobDatabase(config.sqliteDbPath);
  const jobs = db.getJobs({ status: 'all' });
  db.close();

  const htmlPath = path.join(docsDir, 'index.html');
  const jsonPath = path.join(dataDir, 'jobs.json');

  fs.writeFileSync(htmlPath, renderDashboardHtml(config.minMonthlyUsd), 'utf-8');
  fs.writeFileSync(jsonPath, JSON.stringify(jobs, null, 2), 'utf-8');

  return { htmlPath, jsonPath, count: jobs.length };
}
