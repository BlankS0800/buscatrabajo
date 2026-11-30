import type { RawJob } from './types.js';
import { rssParser, stripHtml } from './utils.js';

const FREELANCER_FEEDS = [
  'https://www.freelancer.com/rss.xml',
  'https://www.freelancer.com/rss.xml?keyword=spanish',
  'https://www.freelancer.com/rss.xml?keyword=pagina%20web',
  'https://www.freelancer.com/rss.xml?keyword=sitio%20web',
  'https://www.freelancer.com/rss.xml?keyword=sistema',
  'https://www.freelancer.com/rss.xml?keyword=tienda',
  'https://www.freelancer.com/rss.xml?keyword=business%20website',
  'https://www.freelancer.com/rss.xml?keyword=landing%20page',
  'https://www.freelancer.com/rss.xml?keyword=small%20business',
  'https://www.freelancer.com/rss.xml?keyword=booking',
  'https://www.freelancer.com/rss.xml?keyword=inventory',
  'https://www.freelancer.com/rss.xml?keyword=dashboard',
  'https://www.freelancer.com/rss.xml?keyword=admin%20panel',
  'https://www.freelancer.com/rss.xml?keyword=mobile%20app',
  'https://www.freelancer.com/rss.xml?keyword=android%20app',
  'https://www.freelancer.com/rss.xml?keyword=portfolio',
  'https://www.freelancer.com/rss.xml?keyword=wordpress',
  'https://www.freelancer.com/rss.xml?keyword=shopify',
  'https://www.freelancer.com/rss.xml?keyword=website',
  'https://www.freelancer.com/rss.xml?keyword=web%20application',
  'https://www.freelancer.com/rss.xml?keyword=fullstack',
  'https://www.freelancer.com/rss.xml?keyword=react',
  'https://www.freelancer.com/rss.xml?keyword=nextjs',
  'https://www.freelancer.com/rss.xml?keyword=nodejs',
  'https://www.freelancer.com/rss.xml?keyword=typescript',
  'https://www.freelancer.com/rss.xml?keyword=laravel',
  'https://www.freelancer.com/rss.xml?keyword=kotlin',
  'https://www.freelancer.com/rss.xml?keyword=ecommerce',
  'https://www.freelancer.com/rss.xml?keyword=api',
];

function extractCategoryText(cat: unknown): string {
  if (typeof cat === 'string') return cat.trim();
  if (cat && typeof cat === 'object' && '_' in cat) {
    return String((cat as { _: unknown })._ ?? '').trim();
  }
  return '';
}

export async function scrapeFreelancer(maxAgeHours?: number): Promise<RawJob[]> {
  const results = await Promise.allSettled(
    FREELANCER_FEEDS.map((url) => rssParser.parseURL(url))
  );
  const jobs: RawJob[] = [];
  const seenUrls = new Set<string>();
  const cutoffMs = maxAgeHours ? Date.now() - maxAgeHours * 3600 * 1000 : null;

  for (const res of results) {
    if (res.status !== 'fulfilled') continue;

    for (const item of res.value.items ?? []) {
      const url = typeof item.link === 'string' ? item.link.trim() : '';
      const title = typeof item.title === 'string' ? item.title.trim() : '';
      if (!url || !title || seenUrls.has(url)) continue;

      const publishedIso = item.isoDate || item.pubDate || new Date().toISOString();
      if (cutoffMs !== null) {
        const pubTime = Date.parse(publishedIso);
        if (Number.isFinite(pubTime) && pubTime < cutoffMs) {
          continue;
        }
      }

      seenUrls.add(url);

      const categories = Array.isArray(item.categories)
        ? item.categories.map(extractCategoryText).filter(Boolean)
        : [];

      const guid = typeof item.guid === 'string' && item.guid.trim() ? item.guid.trim() : url;

      jobs.push({
        externalId: guid,
        source: 'freelancer',
        jobType: 'freelance',
        url,
        title,
        company: 'Freelancer Project',
        location: 'Remote / Freelance',
        salaryText: '',
        tags: ['freelance', ...categories],
        description: stripHtml(item.content || item.contentSnippet || ''),
        publishedAt: publishedIso,
      });
    }
  }

  return jobs;
}
