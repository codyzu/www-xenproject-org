import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {load} from 'cheerio';
import {contentRoutes, ownedRedirectRoutes, standaloneContentRoutes} from './content-routes.ts';

const outputArgument = process.argv.find((argument) => !argument.startsWith('--') && argument !== process.argv[0] && argument !== process.argv[1]);
const standalone = process.argv.includes('--standalone');
const artifactDirectory = path.resolve(outputArgument ?? 'dist');
const publicSourceDirectory = path.resolve('public');
const expectedSite = new URL(process.env.SITE_URL ?? 'https://beta.xenproject.org');
const ghostContentRequired = process.env.GHOST_CONTENT_REQUIRED === '1';
const internalHosts = new Set([expectedSite.host]);
const delegatedInternalPaths = [
  // The project blog is deployed outside this static-site artifact.
  /^\/blog(?:\/|$)/,
  // Historical WordPress uploads are hosted independently from this artifact.
  /^\/wp-content\/uploads(?:\/|$)/,
];
const ignoredProtocols = new Set(['mailto:', 'tel:', 'javascript:', 'data:']);
const htmlAttributes = [
  ['a', 'href', 'link'],
  ['area', 'href', 'link'],
  ['img', 'src', 'asset'],
  ['script', 'src', 'asset'],
  ['link', 'href', 'asset'],
  ['source', 'src', 'asset'],
  ['video', 'src', 'asset'],
  ['audio', 'src', 'asset'],
  ['iframe', 'src', 'asset'],
];

const errors = [];

const addError = (filePath, message) => {
  errors.push(`${path.relative(process.cwd(), filePath)}: ${message}`);
};

const isHtmlFile = filePath => filePath.endsWith('.html');

const walk = directory => {
  const entries = fs.readdirSync(directory, {withFileTypes: true});
  const files = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...walk(entryPath));
    } else if (entry.isFile()) {
      files.push(entryPath);
    }
  }

  return files;
};

const stripHashAndSearch = value => value.split('#')[0].split('?')[0];

const normalizeUrl = (rawValue, filePath) => {
  const value = rawValue.trim();

  if (!value || value.startsWith('#')) {
    return;
  }

  let url;

  try {
    url = value.startsWith('/')
      ? new URL(value, expectedSite)
      : new URL(value, new URL(routePathForFile(filePath), expectedSite));
  } catch {
    addError(filePath, `invalid URL "${value}"`);
    return;
  }

  if (ignoredProtocols.has(url.protocol)) {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return;
  }

  if (!internalHosts.has(url.host)) {
    return;
  }

  return stripHashAndSearch(url.pathname);
};

const routePathForFile = filePath => {
  const relative = path.relative(artifactDirectory, filePath);

  if (relative === 'index.html') {
    return '/';
  }

  if (relative.endsWith('/index.html')) {
    return `/${relative.slice(0, -'index.html'.length)}`;
  }

  return `/${relative}`;
};

const localPathCandidates = pathname => {
  const decodedPathname = decodeURIComponent(pathname);
  const normalizedPathname = decodedPathname.replace(/^\/+/, '');
  const directPath = path.join(artifactDirectory, normalizedPathname);

  if (path.extname(normalizedPathname)) {
    return [directPath];
  }

  return [
    directPath,
    path.join(directPath, 'index.html'),
    `${directPath}.html`,
  ];
};

const localPathExists = pathname =>
  localPathCandidates(pathname).some(candidate => fs.existsSync(candidate));

const staticSourceFileToUrlPath = filePath =>
  `/${path.relative(publicSourceDirectory, filePath).split(path.sep).join('/')}`;

const isDotfilePath = filePath =>
  path.relative(publicSourceDirectory, filePath).split(path.sep).some(part => part.startsWith('.'));

const assertLegacyUrlContract = () => {
  for (const route of [...contentRoutes, ...ownedRedirectRoutes]) {
    if (!localPathExists(route)) {
      errors.push(`${route}: missing legacy route or redirect output`);
    }
  }

  if (!fs.existsSync(publicSourceDirectory)) {
    errors.push('public/: missing public source directory for legacy public URL contract');
    return;
  }

  for (const staticFile of walk(publicSourceDirectory).filter(filePath => !isDotfilePath(filePath))) {
    const urlPath = staticSourceFileToUrlPath(staticFile);

    if (!localPathExists(urlPath)) {
      errors.push(`${urlPath}: missing legacy static asset output`);
    }
  }
};

const assertLocalTargetExists = (filePath, rawValue, kind) => {
  const pathname = normalizeUrl(rawValue, filePath);

  if (!pathname) {
    return;
  }

  if (delegatedInternalPaths.some(pattern => pattern.test(pathname))) {
    return;
  }

  if (!localPathExists(pathname)) {
    addError(filePath, `missing internal ${kind} target "${rawValue}"`);
  }
};

const assertCanonical = (filePath, $) => {
  if (path.basename(filePath) === 'headerfooter.html') {
    return;
  }

  const canonical = $('link[rel="canonical"]').attr('href');
  const refresh = $('meta[http-equiv="refresh" i]').attr('content');

  if (refresh) {
    return;
  }

  if (!canonical) {
    addError(filePath, 'missing canonical URL');
    return;
  }

  try {
    const canonicalUrl = new URL(canonical);

    if (canonicalUrl.protocol !== 'https:') {
      addError(filePath, `canonical URL must use https: "${canonical}"`);
    }

    if (canonicalUrl.origin !== expectedSite.origin) {
      addError(filePath, `canonical URL must use configured site origin "${expectedSite.origin}": "${canonical}"`);
    }
  } catch {
    addError(filePath, `invalid canonical URL "${canonical}"`);
  }
};

const assertStructuredData = (filePath, $) => {
  if (path.basename(filePath) === 'headerfooter.html' || $('meta[http-equiv="refresh" i]').length > 0) {
    return;
  }

  const scripts = $('script[type="application/ld+json"]').toArray();
  const robots = $('meta[name="robots"]').attr('content') ?? '';

  if (/noindex/i.test(robots)) {
    if (scripts.length > 0) {
      addError(filePath, 'noindex pages must not render JSON-LD structured data');
    }

    return;
  }

  if (scripts.length !== 1) {
    addError(filePath, `expected exactly one JSON-LD script, found ${scripts.length}`);
    return;
  }

  let data;
  try {
    data = JSON.parse($(scripts[0]).text());
  } catch {
    addError(filePath, 'JSON-LD structured data is not valid JSON');
    return;
  }

  const graph = Array.isArray(data?.['@graph']) ? data['@graph'] : [];
  const nodeOfType = type => graph.find(node => node['@type'] === type);
  const canonical = $('link[rel="canonical"]').attr('href');

  if (data?.['@context'] !== 'https://schema.org') {
    addError(filePath, 'JSON-LD must use the https://schema.org context');
  }

  for (const type of ['Organization', 'WebSite', 'WebPage']) {
    if (!nodeOfType(type)) {
      addError(filePath, `JSON-LD is missing the ${type} node`);
    }
  }

  const logo = nodeOfType('Organization')?.logo;
  if (nodeOfType('Organization') && (logo?.['@type'] !== 'ImageObject' || !/\.(?:png|jpe?g|webp)$/i.test(logo.url ?? '') || !(logo.width >= 112 && logo.height >= 112))) {
    addError(filePath, 'JSON-LD Organization logo must be a raster ImageObject of at least 112x112 pixels');
  } else if (logo && !localPathCandidates(new URL(logo.url).pathname).some(candidate => fs.existsSync(candidate))) {
    addError(filePath, `JSON-LD Organization logo points to a missing file: "${logo.url}"`);
  }

  if (nodeOfType('WebPage') && nodeOfType('WebPage').url !== canonical) {
    addError(filePath, 'JSON-LD WebPage url must match the canonical URL');
  }

  for (const node of graph) {
    for (const key of ['@id', 'url']) {
      if (typeof node[key] === 'string' && new URL(node[key]).origin !== expectedSite.origin) {
        addError(filePath, `JSON-LD ${node['@type']} ${key} must use configured site origin "${expectedSite.origin}"`);
      }
    }
  }

  const breadcrumb = nodeOfType('BreadcrumbList');
  for (const crumb of breadcrumb?.itemListElement ?? []) {
    const crumbUrl = new URL(crumb.item);
    if (crumbUrl.origin === expectedSite.origin && !localPathCandidates(crumbUrl.pathname).some(candidate => fs.existsSync(candidate))) {
      addError(filePath, `JSON-LD breadcrumb points to a missing page: "${crumb.item}"`);
    }
  }
};

const assertRedirect = (filePath, $) => {
  const refresh = $('meta[http-equiv="refresh" i]').attr('content');
  const script = $('script')
    .toArray()
    .map(element => $(element).text())
    .join('\n');

  if (!refresh && !/location\s*=/.test(script)) {
    return;
  }

  const refreshTarget = refresh?.match(/url=(?<target>.+)$/i)?.groups?.target.trim();
  const linkTarget = $('a[href]').first().attr('href');
  const target = refreshTarget ?? linkTarget;

  if (!target) {
    addError(filePath, 'redirect page is missing a target URL');
    return;
  }

  assertLocalTargetExists(filePath, target, 'redirect');
};

const assertSitemap = () => {
  const sitemapIndexPath = path.join(artifactDirectory, 'sitemap-index.xml');
  if (!fs.existsSync(sitemapIndexPath)) {
    errors.push('sitemap-index.xml: missing sitemap index output');
    return;
  }

  const sitemapIndexXml = fs.readFileSync(sitemapIndexPath, 'utf8');
  const $index = load(sitemapIndexXml, {xmlMode: true});
  const sitemapLocations = $index('sitemap > loc').toArray().map(element => $index(element).text());
  const locations = [];

  if (sitemapLocations.length === 0) {
    errors.push('sitemap-index.xml: missing sitemap entries');
  }

  for (const sitemapLocation of sitemapLocations) {
    let sitemapUrl;

    try {
      sitemapUrl = new URL(sitemapLocation);
    } catch {
      errors.push(`sitemap-index.xml: invalid sitemap URL "${sitemapLocation}"`);
      continue;
    }

    if (sitemapUrl.origin !== expectedSite.origin) {
      errors.push(`sitemap-index.xml: sitemap URLs must use configured site origin "${expectedSite.origin}"`);
      continue;
    }

    const sitemapPath = path.join(artifactDirectory, decodeURIComponent(sitemapUrl.pathname).replace(/^\/+/, ''));
    if (!fs.existsSync(sitemapPath)) {
      errors.push(`${path.relative(process.cwd(), sitemapPath)}: missing sitemap file listed by sitemap-index.xml`);
      continue;
    }

    const sitemapXml = fs.readFileSync(sitemapPath, 'utf8');
    const $sitemap = load(sitemapXml, {xmlMode: true});
    locations.push(...$sitemap('url > loc').toArray().map(element => $sitemap(element).text()));
  }

  if (!locations.includes(new URL('/', expectedSite).toString())) {
    errors.push('sitemap: missing homepage URL');
  }

  for (const location of locations) {
    let url;

    try {
      url = new URL(location);
    } catch {
      errors.push(`sitemap: invalid page URL "${location}"`);
      continue;
    }

    if (url.origin !== expectedSite.origin) {
      errors.push(`sitemap: URLs must use configured site origin "${expectedSite.origin}"`);
    }

    if (url.pathname.startsWith('/internal/')) {
      errors.push('sitemap: internal routes must not be listed');
    }

    if (url.pathname === '/all/' || url.pathname === '/headerfooter/') {
      errors.push(`sitemap: hidden route must not be listed: "${url.pathname}"`);
    }

    if (ownedRedirectRoutes.includes(url.pathname)) {
      errors.push(`sitemap: redirect source must not be listed: "${url.pathname}"`);
    }
  }
};

if (!fs.existsSync(artifactDirectory)) {
  throw new Error(`${path.relative(process.cwd(), artifactDirectory)}/ does not exist. Build the target artifact first.`);
}

const homepagePath = path.join(artifactDirectory, 'index.html');
if (fs.existsSync(homepagePath)) {
  const verification = load(fs.readFileSync(homepagePath, 'utf8'))('meta[name="google-site-verification"]');
  if (verification.length !== 1 || !verification.attr('content')) {
    errors.push(`${path.relative(process.cwd(), homepagePath)}: homepage must keep exactly one google-site-verification meta tag for Search Console`);
  }
}

if (!fs.existsSync(path.join(artifactDirectory, '404.html'))) {
  errors.push(`${path.relative(process.cwd(), path.join(artifactDirectory, '404.html'))}: missing generated 404 page`);
}

const htmlFiles = walk(artifactDirectory).filter(isHtmlFile);
const browserFiles = walk(artifactDirectory).filter(filePath => /\.(?:html|js)$/.test(filePath));

for (const filePath of browserFiles) {
  const source = fs.readFileSync(filePath, 'utf8');
  if (source.includes('PUBLIC_GHOST_CONTENT_API_KEY')) {
    addError(filePath, 'must not contain the retired public Ghost Content API variable');
  }

  if (source.includes('data-ghost-content-api-key')) {
    addError(filePath, 'must not render a Ghost Content API key into browser markup');
  }

  if (source.includes('/ghost/api/content/posts/')) {
    addError(filePath, 'must not fetch Ghost posts in the browser');
  }
}

if (ghostContentRequired) {
  const homepagePath = path.join(artifactDirectory, 'index.html');
  const homepage = fs.existsSync(homepagePath) ? load(fs.readFileSync(homepagePath, 'utf8')) : undefined;

  if (!homepage || homepage('#latest article').length === 0) {
    errors.push('index.html: required cached Ghost latest-news content is missing');
  }
}

assertLegacyUrlContract();

if (standalone) {
  const routeFile = route => route === '/' ? 'index.html' : `${route.replace(/^\//, '')}index.html`;
  const expectedHtml = new Set([
    ...standaloneContentRoutes.map(routeFile),
    ...ownedRedirectRoutes.map(routeFile),
    '404.html',
    'all/index.html',
    'headerfooter.html',
    'internal/design-system/index.html',
  ]);
  const actualHtml = new Set(htmlFiles.map(filePath => path.relative(artifactDirectory, filePath)));

  for (const expected of expectedHtml) {
    if (!actualHtml.has(expected)) {
      errors.push(`${expected}: missing expected standalone output`);
    }
  }

  for (const actual of actualHtml) {
    if (!expectedHtml.has(actual)) {
      errors.push(`${actual}: unexpected standalone HTML output`);
    }
  }

  for (const retired of ['categories/index.html', 'tags/index.html']) {
    if (actualHtml.has(retired)) {
      errors.push(`${retired}: retired taxonomy output must not be generated`);
    }
  }

  const headerFooterPath = path.join(artifactDirectory, 'headerfooter.html');
  if (fs.existsSync(headerFooterPath)) {
    const fragment = fs.readFileSync(headerFooterPath, 'utf8');
    const $fragment = load(fragment, null, false);
    for (const id of ['block-assets', 'block-header', 'block-footer']) {
      if ($fragment(`#${id}`).length !== 1) {
        errors.push(`headerfooter.html: expected exactly one #${id}`);
      }
    }

    if (/<(?:html|body)(?:\s|>)/i.test(fragment)) {
      errors.push('headerfooter.html: fragment must not contain html or body wrappers');
    }

    if ($fragment('link[href^="/_astro/LegacyLayout."][href$=".css"]').length !== 1) {
      errors.push('headerfooter.html: missing cache-busted Astro stylesheet link');
    }

    if ($fragment('script[src^="/_astro/blog-shell."][src$=".js"]').length !== 1) {
      errors.push('headerfooter.html: missing cache-busted blog shell script link');
    }
  }

  const rssPath = path.join(artifactDirectory, 'index.xml');
  if (!fs.existsSync(rssPath)) {
    errors.push('index.xml: missing RSS output');
  } else {
    const rssXml = fs.readFileSync(rssPath, 'utf8');
    const $rss = load(rssXml, {xmlMode: true});
    const items = $rss('channel > item').toArray();
    const links = items.map(item => $rss(item).find('link').text());
    const dates = items.map(item => Date.parse($rss(item).find('pubDate').text()));

    if ($rss('channel > title').first().text() !== 'Xen Project' || $rss('channel > language').text() !== 'en-us') {
      errors.push('index.xml: RSS channel metadata does not match the site contract');
    }

    if (!links.some(link => link.includes('/research/')) || !links.some(link => link.includes('/resources/past-events/'))) {
      errors.push('index.xml: RSS must contain at least one research item and one event item');
    }

    if (dates.some(Number.isNaN) || dates.some((date, index) => index > 0 && date > dates[index - 1])) {
      errors.push('index.xml: RSS items must have valid dates in descending order');
    }

    if (links.some(link => !link.startsWith('https://'))) {
      errors.push('index.xml: RSS item links must be absolute HTTPS URLs');
    }

    if (links.some(link => new URL(link).origin !== expectedSite.origin)) {
      errors.push(`index.xml: RSS item links must use configured site origin "${expectedSite.origin}"`);
    }
  }

  const robotsPath = path.join(artifactDirectory, 'robots.txt');
  if (!fs.existsSync(robotsPath)) {
    errors.push('robots.txt: missing robots output');
  } else {
    const robotsTxt = fs.readFileSync(robotsPath, 'utf8');
    if (!/^User-agent: \*$/m.test(robotsTxt) || /^Disallow: \/$/m.test(robotsTxt)) {
      errors.push('robots.txt: must allow all crawlers');
    }

    // A look-alike character, such as a non-breaking hyphen pasted from a
    // provider's page, would silently stop a token from matching.
    if (/[^\x20-\x7E\n]/.test(robotsTxt)) {
      errors.push('robots.txt: must contain only printable ASCII');
    }

    // Named crawlers share the `*` group, so no named group can lose the rules.
    if (/^(?!User-agent:).+\n+User-agent:/m.test(robotsTxt)) {
      errors.push('robots.txt: all User-agent lines must form one group');
    }

    for (const sitemapPath of ['/sitemap-index.xml', '/blog/sitemap.xml']) {
      if (!robotsTxt.includes(`Sitemap: ${new URL(sitemapPath, expectedSite).toString()}`)) {
        errors.push(`robots.txt: must point to ${sitemapPath} on "${expectedSite.origin}"`);
      }
    }

    for (const ghostPath of ['/blog/ghost/', '/blog/p/']) {
      if (!robotsTxt.includes(`Disallow: ${ghostPath}`)) {
        errors.push(`robots.txt: must keep crawlers out of Ghost's ${ghostPath}`);
      }
    }
  }

  const llmsPath = path.join(artifactDirectory, 'llms.txt');
  if (!fs.existsSync(llmsPath)) {
    errors.push('llms.txt: missing llms.txt output');
  } else {
    const llmsTxt = fs.readFileSync(llmsPath, 'utf8');
    if (!llmsTxt.startsWith('# Xen Project\n') || !/^> \S/m.test(llmsTxt)) {
      errors.push('llms.txt: must start with the site title and a summary blockquote');
    }

    for (const [, href] of llmsTxt.matchAll(/\]\((\S+?)\)/g)) {
      const url = new URL(href);
      if (url.origin !== expectedSite.origin || delegatedInternalPaths.some(pattern => pattern.test(url.pathname))) {
        continue;
      }

      const target = localPathCandidates(url.pathname).find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
      if (!target) {
        errors.push(`llms.txt: link points to a missing page: "${href}"`);
      } else if (target.endsWith('.html') && /<meta http-equiv="refresh"/i.test(fs.readFileSync(target, 'utf8'))) {
        errors.push(`llms.txt: link points to a redirect instead of its target: "${href}"`);
      }
    }
  }
}

assertSitemap();

for (const filePath of htmlFiles) {
  const html = fs.readFileSync(filePath, 'utf8');
  const $ = load(html);

  for (const [selector, attribute, kind] of htmlAttributes) {
    for (const element of $(selector).toArray()) {
      const rawValue = $(element).attr(attribute);

      if (rawValue) {
        assertLocalTargetExists(filePath, rawValue, kind);
      }
    }
  }

  for (const element of $('[srcset]').toArray()) {
    const srcset = $(element).attr('srcset');

    for (const item of srcset.split(',')) {
      const [rawValue] = item.trim().split(/\s+/);

      if (rawValue) {
        assertLocalTargetExists(filePath, rawValue, 'asset');
      }
    }
  }

  // Link-preview services (Open Graph, X, LinkedIn, Slack) do not display SVG.
  for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
    const image = $(selector).attr('content');
    if (image && /\.svg(?:$|[?#])/i.test(image)) {
      addError(filePath, `${selector} must be a raster image, not SVG: "${image}"`);
    }
  }

  assertCanonical(filePath, $);
  assertStructuredData(filePath, $);
  assertRedirect(filePath, $);
}

if (errors.length > 0) {
  console.error(`Static artifact check failed with ${errors.length} issue(s):`);

  for (const error of errors) {
    console.error(`- ${error}`);
  }

  process.exitCode = 1;
} else {
  console.log(`${path.relative(process.cwd(), artifactDirectory)}/ artifact check passed for ${htmlFiles.length} HTML file(s).`);
}
