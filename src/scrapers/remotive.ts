import type { RawJob } from './types.js';
import { fetchJson, stripHtml } from './utils.js';

interface RemotiveResponse {
  jobs?: Array<{
    id: number;
    url: string;
    title: string;
    company_name: string;
    category: string;
    tags?: string[];
    job_type?: string;
    publication_date: string;
    candidate_required_location?: string;
    salary?: string;
    description: string;
  }>;
}

const REMOTIVE_URLS = [
  'https://remotive.com/api/remote-jobs?category=software-dev&limit=200',
  'https://remotive.com/api/remote-jobs?search=spanish&limit=50',
  'https://remotive.com/api/remote-jobs?search=latam&limit=50',
];

export async function scrapeRemotive(): Promise<RawJob[]> {
  const results = await Promise.allSettled(
    REMOTIVE_URLS.map((url) => fetchJson<RemotiveResponse>(url))
  );

  const jobs: RawJob[] = [];
  const seenUrls = new Set<string>();

  for (const res of results) {
    if (res.status !== 'fulfilled' || !Array.isArray(res.value.jobs)) continue;

    for (const item of res.value.jobs) {
      if (!item.url || seenUrls.has(item.url)) continue;
      seenUrls.add(item.url);

      jobs.push({
        externalId: String(item.id),
        source: 'remotive',
        url: item.url,
        title: item.title.trim(),
        company: (item.company_name || 'Empresa confidencial').trim(),
        location: (item.candidate_required_location || 'Remote').trim(),
        salaryText: (item.salary || '').trim(),
        tags: Array.isArray(item.tags) ? item.tags.map((t) => String(t).trim()).filter(Boolean) : [],
        description: stripHtml(item.description || ''),
        publishedAt: item.publication_date || new Date().toISOString(),
      });
    }
  }

  return jobs;
}
