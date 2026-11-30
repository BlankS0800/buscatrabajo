import type { RawJob } from './types.js';
import { rssParser, stripHtml } from './utils.js';

const WWR_FEEDS = [
  'https://weworkremotely.com/categories/remote-full-stack-programming-jobs.rss',
  'https://weworkremotely.com/categories/remote-back-end-programming-jobs.rss',
  'https://weworkremotely.com/categories/remote-front-end-programming-jobs.rss',
];

function splitCompanyAndTitle(rawTitle: string): { company: string; title: string } {
  const idx = rawTitle.indexOf(':');
  if (idx > 0 && idx < 60) {
    return {
      company: rawTitle.slice(0, idx).trim(),
      title: rawTitle.slice(idx + 1).trim(),
    };
  }
  return { company: 'WeWorkRemotely', title: rawTitle.trim() };
}

export async function scrapeWeWorkRemotely(): Promise<RawJob[]> {
  const results = await Promise.allSettled(WWR_FEEDS.map((url) => rssParser.parseURL(url)));
  const jobs: RawJob[] = [];
  const seenUrls = new Set<string>();

  for (const res of results) {
    if (res.status !== 'fulfilled') continue;

    for (const item of res.value.items ?? []) {
      const link = item.link?.trim();
      const rawTitle = item.title?.trim();
      if (!link || !rawTitle || seenUrls.has(link)) continue;
      seenUrls.add(link);

      const { company, title } = splitCompanyAndTitle(rawTitle);
      const categories = Array.isArray(item.categories)
        ? item.categories.map((c) => String(c).trim()).filter(Boolean)
        : [];

      jobs.push({
        externalId: item.guid || link,
        source: 'weworkremotely',
        url: link,
        title,
        company,
        location: 'Remote',
        salaryText: '',
        tags: categories,
        description: stripHtml(item.content || item.contentSnippet || ''),
        publishedAt: item.isoDate || item.pubDate || new Date().toISOString(),
      });
    }
  }

  return jobs;
}
