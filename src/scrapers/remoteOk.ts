import type { RawJob } from './types.js';
import { fetchJson, stripHtml } from './utils.js';

interface RemoteOkItem {
  id?: string | number;
  slug?: string;
  company?: string;
  position?: string;
  tags?: string[];
  location?: string;
  description?: string;
  url?: string;
  apply_url?: string;
  date?: string;
  salary_min?: number;
  salary_max?: number;
}

function formatSalary(min?: number, max?: number): string {
  if (min && max && min > 0 && max > 0) {
    return `$${min.toLocaleString('en-US')} - $${max.toLocaleString('en-US')} USD/yr`;
  }
  if (min && min > 0) {
    return `Desde $${min.toLocaleString('en-US')} USD/yr`;
  }
  return '';
}

export async function scrapeRemoteOk(): Promise<RawJob[]> {
  const data = await fetchJson<RemoteOkItem[]>('https://remoteok.com/api');
  if (!Array.isArray(data)) return [];

  const jobs: RawJob[] = [];
  for (const item of data) {
    if (!item.id || !item.position || !item.url) continue;

    const url = item.url.startsWith('http') ? item.url : `https://remoteok.com${item.url}`;
    jobs.push({
      externalId: String(item.id),
      source: 'remoteok',
      url,
      title: item.position.trim(),
      company: (item.company || 'Empresa confidencial').trim(),
      location: (item.location || 'Remote').trim(),
      salaryText: formatSalary(item.salary_min, item.salary_max),
      tags: Array.isArray(item.tags) ? item.tags.map((t) => String(t).trim()).filter(Boolean) : [],
      description: stripHtml(item.description || ''),
      publishedAt: item.date || new Date().toISOString(),
    });
  }

  return jobs;
}
