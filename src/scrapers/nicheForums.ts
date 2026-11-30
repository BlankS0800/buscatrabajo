import type { RawJob } from './types.js';
import { fetchJson, rssParser, stripHtml } from './utils.js';

interface LobstersItem {
  short_id?: string;
  url?: string;
  comments_url?: string;
  title?: string;
  description?: string;
  created_at?: string;
  tags?: string[];
}

export async function scrapeWordPressJobs(): Promise<RawJob[]> {
  const feed = await rssParser.parseURL('https://jobs.wordpress.net/feed/');
  const jobs: RawJob[] = [];

  for (const item of feed.items ?? []) {
    const url = item.link?.trim();
    const title = item.title?.trim();
    if (!url || !title) continue;

    jobs.push({
      externalId: item.guid || url,
      source: 'wordpress_jobs',
      jobType: 'small_project',
      url,
      title,
      company: 'WordPress Jobs',
      location: 'Remote',
      salaryText: '',
      tags: ['wordpress', 'website'],
      description: stripHtml(item.content || item.contentSnippet || ''),
      publishedAt: item.isoDate || item.pubDate || new Date().toISOString(),
    });
  }

  return jobs;
}

export async function scrapeLaraJobs(): Promise<RawJob[]> {
  const feed = await rssParser.parseURL('https://larajobs.com/feed');
  const jobs: RawJob[] = [];

  for (const item of feed.items ?? []) {
    const url = item.link?.trim();
    const title = item.title?.trim();
    if (!url || !title) continue;

    jobs.push({
      externalId: item.guid || url,
      source: 'larajobs',
      jobType: 'small_project',
      url,
      title,
      company: 'LaraJobs',
      location: 'Remote',
      salaryText: '',
      tags: ['laravel', 'php'],
      description: stripHtml(item.content || item.contentSnippet || ''),
      publishedAt: item.isoDate || item.pubDate || new Date().toISOString(),
    });
  }

  return jobs;
}

export async function scrapeLobstersJobs(): Promise<RawJob[]> {
  const items = await fetchJson<LobstersItem[]>('https://lobste.rs/t/job.json');
  if (!Array.isArray(items)) return [];

  return items
    .filter((item) => item.title && (item.url || item.comments_url))
    .map((item) => ({
      externalId: item.short_id || item.comments_url || item.url || '',
      source: 'lobsters',
      jobType: 'small_project',
      url: (item.url || item.comments_url || '').trim(),
      title: (item.title || '').trim(),
      company: 'Lobste.rs',
      location: 'Remote / Forum',
      salaryText: '',
      tags: Array.isArray(item.tags) ? item.tags.map(String) : ['job'],
      description: stripHtml(item.description || item.title || ''),
      publishedAt: item.created_at || new Date().toISOString(),
    }));
}
