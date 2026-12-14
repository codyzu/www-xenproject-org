/* eslint-disable @typescript-eslint/naming-convention -- Astro endpoints export GET. */
import type {APIRoute} from 'astro';

// The Ghost blog is served under /blog from outside this artifact. Crawlers only
// read robots.txt at the site root, so Ghost's own /blog/robots.txt is ignored:
// its rules and sitemap are repeated here with the /blog prefix. These paths
// are Ghost's admin, draft previews, email-only posts, link redirects, and
// webmention endpoint, none of which belong in search or AI results.
const ghostPath = '/blog/';
const ghostDisallowedPaths = ['ghost/', 'p/', 'email/', 'r/', 'webmentions/receive/'];

// Search engines and AI crawlers are welcome on every public page. Pages that
// must stay out of results carry a robots noindex meta tag instead, which only
// works when crawlers are allowed to fetch them.
export const GET: APIRoute = ({site}) => {
  const siteUrl = site ?? new URL('https://beta.xenproject.org');
  const body = [
    'User-agent: *',
    'Allow: /',
    ...ghostDisallowedPaths.map((path) => `Disallow: ${ghostPath}${path}`),
    '',
    `Sitemap: ${new URL('/sitemap-index.xml', siteUrl).toString()}`,
    `Sitemap: ${new URL(`${ghostPath}sitemap.xml`, siteUrl).toString()}`,
    '',
  ].join('\n');

  return new Response(body, {headers: {'Content-Type': 'text/plain; charset=utf-8'}});
};
