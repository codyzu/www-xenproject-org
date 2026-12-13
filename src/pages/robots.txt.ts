/* eslint-disable @typescript-eslint/naming-convention -- Astro endpoints export GET. */
import type {APIRoute} from 'astro';

// Search engines and AI crawlers are welcome on every public page. Pages that
// must stay out of results carry a robots noindex meta tag instead, which only
// works when crawlers are allowed to fetch them.
export const GET: APIRoute = ({site}) => {
  const siteUrl = site ?? new URL('https://beta.xenproject.org');
  const body = [
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${new URL('/sitemap-index.xml', siteUrl).toString()}`,
    '',
  ].join('\n');

  return new Response(body, {headers: {'Content-Type': 'text/plain; charset=utf-8'}});
};
