import { scrapeFreelancer } from './freelancer.js';
import { scrapeGitHubBounties } from './githubBounties.js';
import { scrapeHnFreelance } from './hnFreelance.js';
import {
  scrapeLaraJobs,
  scrapeLobstersJobs,
  scrapeWordPressJobs,
} from './nicheForums.js';
import type { JobSource, RawJob } from './types.js';

interface SourceRunner {
  name: JobSource;
  run: () => Promise<RawJob[]>;
}

// Proyectos pequeños y frescos (sin mandar a Gemini):
// - Freelancer.com filtrado a las últimas 24h para llegar entre los primeros postulantes
// - GitHub Bounties (incl. Algora "💎 Bounty")
// - Foros y nichos de poca competencia (WordPress Jobs, LaraJobs, Lobste.rs, HN Freelance)
const SMALL_PROJECT_SOURCES: SourceRunner[] = [
  { name: 'freelancer', run: () => scrapeFreelancer(24) },
  { name: 'github_bounties', run: scrapeGitHubBounties },
  { name: 'wordpress_jobs', run: scrapeWordPressJobs },
  { name: 'larajobs', run: scrapeLaraJobs },
  { name: 'lobsters', run: scrapeLobstersJobs },
  { name: 'hn_freelance', run: scrapeHnFreelance },
];

export async function scrapeSmallProjects(): Promise<RawJob[]> {
  const results = await Promise.allSettled(SMALL_PROJECT_SOURCES.map((s) => s.run()));
  const projects: RawJob[] = [];
  const seenUrls = new Set<string>();

  results.forEach((result, idx) => {
    const sourceName = SMALL_PROJECT_SOURCES[idx].name;
    if (result.status === 'fulfilled') {
      let added = 0;
      for (const item of result.value) {
        if (seenUrls.has(item.url)) continue;
        seenUrls.add(item.url);
        projects.push({ ...item, jobType: 'small_project' });
        added++;
      }
      console.log(`  ✓ [${sourceName}] ${added} proyectos pequeños/recientes obtenidos`);
    } else {
      const msg = result.reason instanceof Error ? result.reason.message : String(result.reason);
      console.warn(`  ⚠ [${sourceName}] Error al consultar fuente: ${msg}`);
    }
  });

  return projects;
}
