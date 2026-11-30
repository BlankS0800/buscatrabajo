import { runScanPipeline } from './scanPipeline.js';
import { scrapeSmallProjects } from './scrapers/smallProjectsIndex.js';

runScanPipeline({
  mode: 'small_project',
  relevanceMode: 'freelance',
  title: 'Buscando proyectos pequeños y bounties (evaluación local, 0 tokens Gemini)...',
  scrape: scrapeSmallProjects,
  minMonthlyUsd: 0,
  minLocalRelevance: 2,
  exportPrefix: 'small-projects',
  skipAi: true,
}).catch((err) => {
  console.error('\n❌ Error fatal en small:', err instanceof Error ? err.message : err);
  process.exit(1);
});
