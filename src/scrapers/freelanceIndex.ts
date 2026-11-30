import { scrapeFreelancer } from './freelancer.js';
import { scrapeGetOnBoard } from './getOnBoard.js';
import { scrapeGitHubBounties } from './githubBounties.js';
import { scrapeHimalayas } from './himalayas.js';
import { scrapeHnFreelance } from './hnFreelance.js';
import { scrapeJobicy } from './jobicy.js';
import { scrapeRemoteOk } from './remoteOk.js';
import { scrapeRemotive } from './remotive.js';
import type { JobSource, RawJob } from './types.js';

interface SourceRunner {
  name: JobSource;
  directFreelance: boolean;
  run: () => Promise<RawJob[]>;
}

const FREELANCE_SIGNAL_REGEX =
  /\b(freelance|freelancer|contract|contractor|part-?time|project-?based|por proyecto|temporal|mvp|landing page|short-?term)\b/i;

const FREELANCE_SOURCES: SourceRunner[] = [
  { name: 'freelancer', directFreelance: true, run: scrapeFreelancer },
  { name: 'hn_freelance', directFreelance: true, run: scrapeHnFreelance },
  { name: 'github_bounties', directFreelance: true, run: scrapeGitHubBounties },
  { name: 'remoteok', directFreelance: false, run: scrapeRemoteOk },
  { name: 'remotive', directFreelance: false, run: scrapeRemotive },
  { name: 'getonboard', directFreelance: false, run: scrapeGetOnBoard },
  { name: 'jobicy', directFreelance: false, run: scrapeJobicy },
  { name: 'himalayas', directFreelance: false, run: scrapeHimalayas },
];

export async function scrapeFreelanceSources(): Promise<RawJob[]> {
  const results = await Promise.allSettled(FREELANCE_SOURCES.map((s) => s.run()));
  const projects: RawJob[] = [];
  const seenUrls = new Set<string>();

  results.forEach((result, idx) => {
    const { name, directFreelance } = FREELANCE_SOURCES[idx];
    if (result.status === 'fulfilled') {
      let added = 0;
      for (const item of result.value) {
        if (seenUrls.has(item.url)) continue;

        if (!directFreelance) {
          const hay = `${item.title} ${item.tags.join(' ')} ${item.description}`;
          if (!FREELANCE_SIGNAL_REGEX.test(hay)) continue;
        }

        seenUrls.add(item.url);
        projects.push({ ...item, jobType: 'freelance' });
        added++;
      }
      console.log(`  ✓ [${name}] ${added} proyectos freelance/contrato obtenidos`);
    } else {
      const msg = result.reason instanceof Error ? result.reason.message : String(result.reason);
      console.warn(`  ⚠ [${name}] Error al consultar fuente: ${msg}`);
    }
  });

  return projects;
}
