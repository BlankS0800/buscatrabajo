import type { RawJob } from './types.js';
import { fetchJson, stripHtml } from './utils.js';

interface HnStorySearchResponse {
  hits?: Array<{
    objectID: string;
    title?: string;
    created_at?: string;
  }>;
}

interface HnCommentSearchResponse {
  hits?: Array<{
    objectID: string;
    author?: string;
    comment_text?: string;
    created_at?: string;
  }>;
}

export async function scrapeHnFreelance(): Promise<RawJob[]> {
  // Busca el hilo mensual oficial "Ask HN: Freelancer? Seeking freelancer?"
  const storySearch = await fetchJson<HnStorySearchResponse>(
    'https://hn.algolia.com/api/v1/search_by_date?query=%22Seeking%20freelancer%22&tags=story,author_whoishiring&hitsPerPage=3'
  );

  const thread = storySearch.hits?.find((h) => /seeking freelancer/i.test(h.title || ''));
  if (!thread) return [];

  const comments = await fetchJson<HnCommentSearchResponse>(
    `https://hn.algolia.com/api/v1/search_by_date?tags=comment,story_${thread.objectID}&hitsPerPage=100`
  );

  const jobs: RawJob[] = [];
  for (const hit of comments.hits ?? []) {
    if (!hit.comment_text) continue;
    const text = stripHtml(hit.comment_text);
    if (text.length < 40) continue;

    // Solo queremos clientes buscando freelancer ("SEEKING FREELANCER"), no devs ofreciéndose ("SEEKING WORK")
    if (!/seeking\s+freelancer/i.test(text)) continue;

    const firstLine = text.split('\n')[0]?.trim() || 'HN Freelance Project';
    const parts = firstLine.split('|').map((p) => p.trim()).filter(Boolean);
    const company = parts[0]?.replace(/seeking\s+freelancer[:\-]?/i, '').trim().slice(0, 60) || hit.author || 'HN Client';
    const title = parts[1]?.slice(0, 100) || firstLine.slice(0, 100);

    jobs.push({
      externalId: hit.objectID,
      source: 'hn_freelance',
      jobType: 'freelance',
      url: `https://news.ycombinator.com/item?id=${hit.objectID}`,
      title,
      company,
      location: 'Remote / Freelance (HN)',
      salaryText: '',
      tags: ['freelance', 'contract', 'hackernews'],
      description: text,
      publishedAt: hit.created_at || new Date().toISOString(),
    });
  }

  return jobs;
}
