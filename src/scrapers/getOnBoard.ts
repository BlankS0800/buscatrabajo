import type { RawJob } from './types.js';
import { fetchJson, stripHtml } from './utils.js';

interface GetOnBoardResponse {
  data?: Array<{
    id: string;
    attributes?: {
      title?: string;
      description?: string;
      functions?: string;
      benefits?: string;
      desirable?: string;
      remote?: boolean;
      countries?: string[];
      min_salary?: number | null;
      max_salary?: number | null;
      published_at?: number;
      company?: {
        data?: {
          attributes?: {
            name?: string;
          };
        };
      };
    };
    links?: {
      public_url?: string;
    };
  }>;
}

const GETONBOARD_CATEGORIES = ['programming', 'mobile-developer', 'machine-learning-ai'];

function formatGetOnBoardSalary(min?: number | null, max?: number | null): string {
  if (min && max) return `$${min.toLocaleString('en-US')} - $${max.toLocaleString('en-US')} USD/mo`;
  if (min) return `Desde $${min.toLocaleString('en-US')} USD/mo`;
  if (max) return `Hasta $${max.toLocaleString('en-US')} USD/mo`;
  return '';
}

export async function scrapeGetOnBoard(): Promise<RawJob[]> {
  const results = await Promise.allSettled(
    GETONBOARD_CATEGORIES.map((cat) =>
      fetchJson<GetOnBoardResponse>(
        `https://www.getonbrd.com/api/v0/categories/${cat}/jobs?per_page=100&page=1&expand=%5B%22company%22%5D`
      )
    )
  );

  const jobs: RawJob[] = [];
  const seenUrls = new Set<string>();

  results.forEach((res, idx) => {
    if (res.status !== 'fulfilled' || !Array.isArray(res.value.data)) return;
    const category = GETONBOARD_CATEGORIES[idx];

    for (const item of res.value.data) {
      const attrs = item.attributes;
      const url = item.links?.public_url?.trim();
      const title = attrs?.title?.trim();
      if (!url || !title || seenUrls.has(url)) continue;
      if (attrs?.remote === false) continue;

      seenUrls.add(url);
      const company = attrs?.company?.data?.attributes?.name?.trim() || 'Get on Board';
      const fullDesc = [attrs?.description, attrs?.functions, attrs?.desirable, attrs?.benefits]
        .filter(Boolean)
        .join('\n\n');

      const publishedAt = attrs?.published_at
        ? new Date(attrs.published_at * 1000).toISOString()
        : new Date().toISOString();

      jobs.push({
        externalId: item.id,
        source: 'getonboard',
        url,
        title,
        company,
        location: attrs?.countries?.length ? `Remote (${attrs.countries.join(', ')})` : 'LATAM / Remote',
        salaryText: formatGetOnBoardSalary(attrs?.min_salary, attrs?.max_salary),
        tags: [category, 'latam'],
        description: stripHtml(fullDesc),
        publishedAt,
      });
    }
  });

  return jobs;
}
