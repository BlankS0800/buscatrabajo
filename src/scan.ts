import { config } from './config/env.js';
import { runScanPipeline } from './scanPipeline.js';
import { scrapeAllSources } from './scrapers/index.js';

runScanPipeline({
  mode: 'job',
  title: 'Iniciando escaneo de empleos remotos...',
  scrape: scrapeAllSources,
  minMonthlyUsd: config.minMonthlyUsd,
  minLocalRelevance: config.minLocalRelevance,
}).catch((err) => {
  console.error('\n❌ Error fatal en scan:', err instanceof Error ? err.message : err);
  process.exit(1);
});
