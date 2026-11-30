import { scrapeGetOnBoard } from './getOnBoard.js';
import { scrapeHackerNews } from './hackerNews.js';
import { scrapeHimalayas } from './himalayas.js';
import { scrapeJobicy } from './jobicy.js';
import { scrapeRemoteOk } from './remoteOk.js';
import { scrapeRemotive } from './remotive.js';
import type { JobSource, RawJob } from './types.js';
import { scrapeWeWorkRemotely } from './weWorkRemotely.js';

interface SourceRunner {
  name: JobSource;
  run: () => Promise<RawJob[]>;
}

const SOURCES: SourceRunner[] = [
  { name: 'remoteok', run: scrapeRemoteOk },
  { name: 'remotive', run: scrapeRemotive },
  { name: 'weworkremotely', run: scrapeWeWorkRemotely },
  { name: 'getonboard', run: scrapeGetOnBoard },
  { name: 'jobicy', run: scrapeJobicy },
  { name: 'himalayas', run: scrapeHimalayas },
  { name: 'hackernews', run: scrapeHackerNews },
];

export async function scrapeAllSources(): Promise<RawJob[]> {
  const results = await Promise.allSettled(SOURCES.map((s) => s.run()));
  const allJobs: RawJob[] = [];
  const seenUrls = new Set<string>();

  results.forEach((result, idx) => {
    const sourceName = SOURCES[idx].name;
    if (result.status === 'fulfilled') {
      console.log(`  ✓ [${sourceName}] ${result.value.length} vacantes obtenidas`);
      for (const job of result.value) {
        if (!seenUrls.has(job.url)) {
          seenUrls.add(job.url);
          allJobs.push(job);
        }
      }
    } else {
      const msg = result.reason instanceof Error ? result.reason.message : String(result.reason);
      console.warn(`  ⚠ [${sourceName}] Error al consultar fuente: ${msg}`);
    }
  });

  return allJobs;
}
