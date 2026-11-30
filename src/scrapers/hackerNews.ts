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

export async function scrapeHackerNews(): Promise<RawJob[]> {
  // Busca el hilo mensual oficial más reciente publicado por la cuenta whoishiring
  const storySearch = await fetchJson<HnStorySearchResponse>(
    'https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&hitsPerPage=5'
  );

  const hiringStory = storySearch.hits?.find((h) =>
    /who is hiring/i.test(h.title || '')
  );
  if (!hiringStory) return [];

  const comments = await fetchJson<HnCommentSearchResponse>(
    `https://hn.algolia.com/api/v1/search_by_date?tags=comment,story_${hiringStory.objectID}&hitsPerPage=100`
  );

  const jobs: RawJob[] = [];
  for (const hit of comments.hits ?? []) {
    if (!hit.comment_text) continue;
    const text = stripHtml(hit.comment_text);
    if (text.length < 40) continue;

    if (!/\bremote\b/i.test(text)) continue;

    const firstLine = text.split('\n')[0]?.trim() || 'HN Who is Hiring';
    const parts = firstLine.split('|').map((p) => p.trim()).filter(Boolean);
    const company = parts[0]?.slice(0, 60) || hit.author || 'HN Company';
    const title = parts[1]?.slice(0, 100) || firstLine.slice(0, 100);

    jobs.push({
      externalId: hit.objectID,
      source: 'hackernews',
      url: `https://news.ycombinator.com/item?id=${hit.objectID}`,
      title,
      company,
      location: 'Remote (HN)',
      salaryText: '',
      tags: ['hackernews', 'remote'],
      description: text,
      publishedAt: hit.created_at || new Date().toISOString(),
    });
  }

  return jobs;
}
