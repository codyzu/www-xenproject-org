/* eslint-disable @typescript-eslint/naming-convention -- JSON-LD keys such as @type and @id are fixed by schema.org. */
import {standaloneContentRoutes} from '../../scripts/astro/content-routes.ts';
import {navigationItems} from './navigation.ts';
import {navigationV2Items} from './navigation-v2.ts';
import {siteMetadata} from './site.ts';

// Schema.org JSON-LD shared by every indexable page. Search engines and AI
// answer engines use it to tell which entity a page describes, which matters
// for a name like "Xen" that is easily confused with unrelated products.

export type StructuredDataNode = Record<string, unknown> & {'@type': string | string[]};

type PageStructuredDataOptions = {
  site: URL;
  path: string;
  canonicalUrl: string;
  title: string;
  description: string;
  image: string;
  extraNodes?: StructuredDataNode[];
};

const linuxFoundation = {
  '@type': 'Organization',
  name: 'The Linux Foundation',
  url: 'https://www.linuxfoundation.org/',
} as const;

// Google wants a square raster logo of at least 112x112 pixels for the
// Organization, so this uses the touch icon instead of the SVG wordmark.
const organizationLogo = {path: '/apple-touch-icon.png', width: 180, height: 180} as const;

export const organizationId = (site: URL) => new URL('/#organization', site).toString();
export const websiteId = (site: URL) => new URL('/#website', site).toString();

const organizationNode = (site: URL): StructuredDataNode => ({
  '@type': 'Organization',
  '@id': organizationId(site),
  name: siteMetadata.title,
  url: new URL('/', site).toString(),
  logo: {
    '@type': 'ImageObject',
    url: new URL(organizationLogo.path, site).toString(),
    width: organizationLogo.width,
    height: organizationLogo.height,
  },
  description: siteMetadata.description,
  parentOrganization: linuxFoundation,
  sameAs: ['https://gitlab.com/xen-project', 'https://wiki.xenproject.org/'],
});

const websiteNode = (site: URL): StructuredDataNode => ({
  '@type': 'WebSite',
  '@id': websiteId(site),
  name: siteMetadata.title,
  url: new URL('/', site).toString(),
  description: siteMetadata.description,
  inLanguage: 'en-US',
  publisher: {'@id': organizationId(site)},
});

// Breadcrumb names come from the shared navigation data, so the trail uses
// the same labels visitors see in the menus.
const navigationLinks = [
  ...navigationV2Items.flatMap((item) => [item, ...(item.groups ?? []).flatMap((group) => group.links)]),
  ...navigationItems.flatMap((item) => [item, ...(item.children ?? [])]),
];
const navigationNames = new Map<string, string>();
for (const link of navigationLinks) {
  if (link.href.startsWith('/') && !navigationNames.has(link.href)) {
    navigationNames.set(link.href, link.name);
  }
}

// Only real pages can appear in a trail: some section paths, such as
// /projects/, are redirects rather than pages.
const pageRoutes = new Set<string>(standaloneContentRoutes);

const ancestorPaths = (path: string) => {
  const segments = path.split('/').filter(Boolean);
  return segments.slice(0, -1).map((_, index) => `/${segments.slice(0, index + 1).join('/')}/`);
};

const breadcrumbNode = ({
  site,
  path,
  canonicalUrl,
  title,
}: PageStructuredDataOptions): StructuredDataNode | undefined => {
  if (path === '/') {
    return undefined;
  }

  const ancestors = ancestorPaths(path)
    .filter((ancestor) => pageRoutes.has(ancestor) && navigationNames.has(ancestor))
    .map((ancestor) => ({name: navigationNames.get(ancestor)!, url: new URL(ancestor, site).toString()}));
  const trail = [{name: 'Home', url: new URL('/', site).toString()}, ...ancestors, {name: title, url: canonicalUrl}];

  return {
    '@type': 'BreadcrumbList',
    '@id': `${canonicalUrl}#breadcrumb`,
    itemListElement: trail.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: crumb.url,
    })),
  };
};

export const pageStructuredData = (options: PageStructuredDataOptions) => {
  const {site, canonicalUrl, title, description, image, extraNodes = []} = options;
  const breadcrumb = breadcrumbNode(options);
  const mainEntity = extraNodes.find((node) => typeof node['@id'] === 'string');
  const webPage: StructuredDataNode = {
    '@type': 'WebPage',
    '@id': `${canonicalUrl}#webpage`,
    url: canonicalUrl,
    name: title,
    description,
    inLanguage: 'en-US',
    isPartOf: {'@id': websiteId(site)},
    publisher: {'@id': organizationId(site)},
    primaryImageOfPage: {'@type': 'ImageObject', url: image},
    ...(breadcrumb ? {breadcrumb: {'@id': breadcrumb['@id']}} : {}),
    ...(mainEntity ? {mainEntity: {'@id': mainEntity['@id']}} : {}),
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [organizationNode(site), websiteNode(site), webPage, ...(breadcrumb ? [breadcrumb] : []), ...extraNodes],
  };
};

// JSON.stringify does not escape "<", so a value containing "</script>" could
// end the script element early. Escaping it keeps the JSON valid and inert.
export const serializeStructuredData = (data: unknown) => JSON.stringify(data).replaceAll('<', String.raw`<`);
