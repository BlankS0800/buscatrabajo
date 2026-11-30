import type { RawJob } from './types.js';
import { fetchJson, stripHtml } from './utils.js';

interface HimalayasResponse {
  jobs?: Array<{
    title?: string;
    excerpt?: string;
    companyName?: string;
    employmentType?: string;
    minSalary?: number | null;
    maxSalary?: number | null;
    salaryPeriod?: string;
    seniority?: string[];
    currency?: string;
    locationRestrictions?: string[];
    categories?: string[];
    description?: string;
    pubDate?: number;
    applicationLink?: string;
    guid?: string;
  }>;
}

function formatHimalayasSalary(
  min?: number | null,
  max?: number | null,
  currency = 'USD',
  period = 'yr'
): string {
  if (min && max && min > 0 && max > 0) {
    return `${currency} ${min.toLocaleString('en-US')} - ${max.toLocaleString('en-US')}/${period}`;
  }
  if (min && min > 0) {
    return `Desde ${currency} ${min.toLocaleString('en-US')}/${period}`;
  }
  return '';
}

export async function scrapeHimalayas(): Promise<RawJob[]> {
  const data = await fetchJson<HimalayasResponse>('https://himalayas.app/jobs/api?limit=50');
  if (!Array.isArray(data.jobs)) return [];

  const jobs: RawJob[] = [];
  for (const item of data.jobs) {
    const url = (item.applicationLink || item.guid || '').trim();
    const title = (item.title || '').trim();
    if (!url || !title) continue;

    jobs.push({
      externalId: item.guid || url,
      source: 'himalayas',
      url,
      title,
      company: (item.companyName || 'Himalayas').trim(),
      location: item.locationRestrictions?.length
        ? item.locationRestrictions.join(', ')
        : 'Remote',
      salaryText: formatHimalayasSalary(
        item.minSalary,
        item.maxSalary,
        item.currency || 'USD',
        item.salaryPeriod || 'yr'
      ),
      tags: [...(item.categories ?? []), ...(item.seniority ?? []), item.employmentType ?? '']
        .map((t) => String(t).trim())
        .filter(Boolean),
      description: stripHtml(item.description || item.excerpt || ''),
      publishedAt: item.pubDate
        ? new Date(item.pubDate * 1000).toISOString()
        : new Date().toISOString(),
    });
  }

  return jobs;
}
