import { config } from './config/env.js';
import { runScanPipeline } from './scanPipeline.js';
import { scrapeFreelanceSources } from './scrapers/freelanceIndex.js';

runScanPipeline({
  mode: 'freelance',
  title: 'Iniciando escaneo de proyectos ocasionales y freelance...',
  scrape: scrapeFreelanceSources,
  minMonthlyUsd: 0, // Sin mínimo fijo para proyectos por hito/entrega
  minLocalRelevance: 2, // Permite proyectos pequeños de negocio/estudiantes aunque no nombren frameworks
  exportPrefix: 'freelance',
}).catch((err) => {
  console.error('\n❌ Error fatal en freelance:', err instanceof Error ? err.message : err);
  process.exit(1);
});
