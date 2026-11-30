import type { RawJob } from './types.js';
import { fetchJson, stripHtml } from './utils.js';

interface GitHubIssuesSearchResponse {
  items?: Array<{
    id: number;
    html_url: string;
    title: string;
    body?: string | null;
    created_at?: string;
    repository_url?: string;
    labels?: Array<{ name?: string }>;
  }>;
}

const GITHUB_BOUNTY_QUERIES = [
  'https://api.github.com/search/issues?q=label:bounty+state:open+is:issue&sort=created&order=desc&per_page=30',
  'https://api.github.com/search/issues?q=%22%F0%9F%92%8E+Bounty%22+state:open+is:issue&sort=created&order=desc&per_page=30',
];

export async function scrapeGitHubBounties(): Promise<RawJob[]> {
  const results = await Promise.allSettled(
    GITHUB_BOUNTY_QUERIES.map((url) => fetchJson<GitHubIssuesSearchResponse>(url))
  );

  const jobs: RawJob[] = [];
  const seenUrls = new Set<string>();

  for (const res of results) {
    if (res.status !== 'fulfilled' || !Array.isArray(res.value.items)) continue;

    for (const item of res.value.items) {
      if (!item.html_url || !item.title || seenUrls.has(item.html_url)) continue;
      seenUrls.add(item.html_url);

      const repoName = item.repository_url
        ? item.repository_url.split('/').slice(-2).join('/')
        : 'GitHub Open Source';
      const labels = (item.labels ?? [])
        .map((l) => l.name?.trim() ?? '')
        .filter(Boolean);

      jobs.push({
        externalId: String(item.id),
        source: 'github_bounties',
        jobType: 'small_project',
        url: item.html_url,
        title: item.title.trim(),
        company: repoName,
        location: 'Remote / GitHub Bounty',
        salaryText: '',
        tags: ['freelance', 'bounty', ...labels],
        description: stripHtml(item.body || item.title),
        publishedAt: item.created_at || new Date().toISOString(),
      });
    }
  }

  return jobs;
}
