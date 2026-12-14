/* eslint-disable @typescript-eslint/naming-convention -- Astro endpoints export GET. */
import type {APIRoute} from 'astro';

// The Ghost blog is served under /blog from outside this artifact. Crawlers only
// read robots.txt at the site root, so Ghost's own /blog/robots.txt is ignored:
// its rules and sitemap are repeated here with the /blog prefix. These paths
// are Ghost's admin, draft previews, email-only posts, link redirects, and
// webmention endpoint, none of which belong in search or AI results.
const ghostPath = '/blog/';
const ghostDisallowedPaths = ['ghost/', 'p/', 'email/', 'r/', 'webmentions/receive/'];

// Search, AI search and AI training crawlers are all welcome: being in search
// results and in future training data are both goals of the project (issue #5).
// The `*` group already covers every crawler; naming the main ones records the
// decision explicitly. They share one group so every bot gets the same rules,
// because a bot that matches a named group ignores the `*` group.
//
// Tokens were checked against each provider's documentation on 14 December
// 2026. Control tokens (Google-Extended, Applebot-Extended) are not crawlers:
// they say whether content fetched by the main crawler may be used for AI.
// Type tokens by hand: some provider pages use non-breaking hyphens.
const namedCrawlers = [
  // OpenAI: https://developers.openai.com/api/docs/bots
  'OAI-SearchBot', // ChatGPT search
  'GPTBot', // Training
  'ChatGPT-User', // Fetches a user asked for
  // Anthropic: https://support.claude.com/en/articles/8896518
  'Claude-SearchBot', // Search
  'ClaudeBot', // Training
  'Claude-User', // Fetches a user asked for
  // Google: https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers
  'Googlebot', // Search; also covers Googlebot-Image, -Video and -News
  'Google-Extended', // Control token: Gemini training and grounding
  // Microsoft: https://www.bing.com/webmasters/help/which-crawlers-does-bing-use-8c184ec0
  'Bingbot', // Bing search, which also feeds Copilot and ChatGPT search
  // Apple: https://support.apple.com/en-us/119829
  'Applebot', // Search
  'Applebot-Extended', // Control token: training
  // Perplexity: https://docs.perplexity.ai/docs/resources/perplexity-crawlers
  'PerplexityBot', // Search
  'Perplexity-User', // Fetches a user asked for
  // Common Crawl, a source for many training sets: https://commoncrawl.org/ccbot
  'CCBot',
];

// Pages that must stay out of results carry a robots noindex meta tag instead,
// which only works when crawlers are allowed to fetch them.
export const GET: APIRoute = ({site}) => {
  const siteUrl = site ?? new URL('https://beta.xenproject.org');
  const body = [
    ...['*', ...namedCrawlers].map((crawler) => `User-agent: ${crawler}`),
    'Allow: /',
    ...ghostDisallowedPaths.map((path) => `Disallow: ${ghostPath}${path}`),
    '',
    `Sitemap: ${new URL('/sitemap-index.xml', siteUrl).toString()}`,
    `Sitemap: ${new URL(`${ghostPath}sitemap.xml`, siteUrl).toString()}`,
    '',
  ].join('\n');

  return new Response(body, {headers: {'Content-Type': 'text/plain; charset=utf-8'}});
};
