import type { RawJob } from './types.js';
import { fetchJson, stripHtml } from './utils.js';

interface JobicyResponse {
  jobs?: Array<{
    id: number;
    url: string;
    jobTitle: string;
    companyName?: string;
    jobIndustry?: string[];
    jobType?: string[];
    jobGeo?: string;
    jobLevel?: string;
    jobExcerpt?: string;
    jobDescription?: string;
    pubDate?: string;
    salaryMin?: number;
    salaryMax?: number;
    salaryCurrency?: string;
    salaryPeriod?: string;
  }>;
}

function formatJobicySalary(
  min?: number,
  max?: number,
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

export async function scrapeJobicy(): Promise<RawJob[]> {
  const data = await fetchJson<JobicyResponse>(
    'https://jobicy.com/api/v2/remote-jobs?count=50&industry=dev'
  );
  if (!Array.isArray(data.jobs)) return [];

  return data.jobs
    .filter((item) => item.url && item.jobTitle)
    .map((item) => ({
      externalId: String(item.id),
      source: 'jobicy',
      url: item.url.trim(),
      title: item.jobTitle.trim(),
      company: (item.companyName || 'Jobicy').trim(),
      location: (item.jobGeo || 'Remote').trim(),
      salaryText: formatJobicySalary(
        item.salaryMin,
        item.salaryMax,
        item.salaryCurrency || 'USD',
        item.salaryPeriod || 'yr'
      ),
      tags: [...(item.jobIndustry ?? []), ...(item.jobType ?? []), item.jobLevel ?? '']
        .map((t) => String(t).trim())
        .filter(Boolean),
      description: stripHtml(item.jobDescription || item.jobExcerpt || ''),
      publishedAt: item.pubDate || new Date().toISOString(),
    }));
}
