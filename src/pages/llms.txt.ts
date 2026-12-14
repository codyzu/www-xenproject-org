/* eslint-disable @typescript-eslint/naming-convention, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call -- Astro endpoints export GET, and astro:content is untyped for lint. */
import type {APIRoute} from 'astro';
import {getCollection} from 'astro:content';
import {latestDownloadsFor, type DownloadGroup} from '../data/downloads.ts';
import {navigationV2Sections} from '../data/navigation-v2.ts';
import {normalizeRoute, redirects} from '../data/redirects.ts';
import {siteMetadata} from '../data/site.ts';

// An llms.txt summary (https://llmstxt.org/) built from the same navigation
// data as the site header, so it stays in step with the menus.
export const GET: APIRoute = async ({site}) => {
  const siteUrl = site ?? new URL('https://beta.xenproject.org');
  // Menu links such as /projects/ are redirects; list the page they lead to.
  const redirectTargets = new Map(
    redirects.map((redirect) => [
      normalizeRoute(redirect.source),
      redirect.target.startsWith('/') ? normalizeRoute(redirect.target) : redirect.target,
    ]),
  );
  const absolute = (href: string) =>
    new URL(href.startsWith('/') ? (redirectTargets.get(normalizeRoute(href)) ?? href) : href, siteUrl).toString();

  const downloadEntries = await getCollection('downloads');
  const downloads = latestDownloadsFor(downloadEntries.map((entry) => entry.data as DownloadGroup));
  const latestSeries = downloads.find((group) => group.key === 'xen')?.versions[0];
  const latestXen =
    latestSeries && 'subversions' in latestSeries ? latestSeries.subversions[0]?.name : latestSeries?.name;

  const seen = new Set<string>();
  const sections = navigationV2Sections.map((section) => {
    const links = [section, ...(section.groups ?? []).flatMap((group) => group.links)]
      .map((link) => ({name: link.name, url: absolute(link.href)}))
      .filter((link) => !seen.has(link.url) && seen.add(link.url))
      .map((link) => `- [${link.name}](${link.url})`);
    return [`## ${section.name}`, '', ...(section.description ? [section.description, ''] : []), ...links].join('\n');
  });

  const body = [
    `# ${siteMetadata.title}`,
    '',
    `> ${siteMetadata.description}`,
    '',
    [
      'Xen is a type-1 hypervisor: it runs directly on the hardware and isolates virtual machines from each other.',
      'It is developed in the open as a Linux Foundation project and licensed under GPLv2.',
      'XenServer is a separate commercial product built on Xen; XCP-ng is a community virtualization platform built on Xen.',
      latestXen ? `The latest Xen release is ${latestXen}.` : undefined,
    ]
      .filter(Boolean)
      .join(' '),
    '',
    ...sections.flatMap((section) => [section, '']),
    '## Optional',
    '',
    `- [Sitemap](${absolute('/sitemap-index.xml')})`,
    `- [RSS feed](${absolute('/index.xml')}): research papers and events`,
    `- [Blog RSS feed](${absolute('/blog/rss/')}): latest blog posts and release announcements`,
    `- [Blog sitemap](${absolute('/blog/sitemap.xml')}): every published blog post`,
    '- [Source code](https://gitlab.com/xen-project): Xen Project repositories on GitLab',
    '',
  ].join('\n');

  return new Response(body, {headers: {'Content-Type': 'text/plain; charset=utf-8'}});
};
