import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {readFile, readdir, rename, rm, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import process from 'node:process';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import astroExpressiveCode from 'astro-expressive-code';
import {defineConfig, fontProviders} from 'astro/config';
import yaml from 'js-yaml';
import unoCSS from 'unocss/vite';

// Parsing here fails early when CI or a local build provides an invalid origin.
const site = new URL(process.env.SITE_URL ?? 'https://beta.xenproject.org').toString();
const hiddenSitemapPaths = new Set(['/all/', '/headerfooter/']);
const redirectsYaml = readFileSync(new URL('data/redirects.yaml', import.meta.url), 'utf8');
const redirectEntries = yaml.load(redirectsYaml);
const redirectSourcePaths = new Set(Array.isArray(redirectEntries) ? redirectEntries.map(({source}) => source) : []);

const isPublicSitemapPage = (page) => {
  const {pathname} = new URL(page);
  return !pathname.startsWith('/internal/') && !hiddenSitemapPaths.has(pathname) && !redirectSourcePaths.has(pathname);
};

// The Ghost blog served under /blog consumes /headerfooter.html to reuse the
// main site's header, footer, and assets. Astro renders the source page as
// /headerfooter/index.html, so this build hook preserves the legacy flat-file
// URL expected by Ghost and removes the intermediate route directory.
const headerFooterOutput = {
  name: 'header-footer-output',
  hooks: {
    async 'astro:build:done'({dir}) {
      const source = fileURLToPath(new URL('headerfooter/index.html', dir));
      const destination = fileURLToPath(new URL('headerfooter.html', dir));
      await rename(source, destination);
      await rm(fileURLToPath(new URL('headerfooter/', dir)), {recursive: true, force: true});
    },
  },
};

// The Ghost blog fetches this stable fragment and injects #block-assets into
// its document. Keep the fragment stable while pointing it at cache-busted
// Astro assets.
const ghostHeaderFooterAssets = {
  name: 'ghost-header-footer-assets',
  hooks: {
    async 'astro:build:done'({dir}) {
      const astroDirectory = fileURLToPath(new URL('_astro/', dir));
      const files = await readdir(astroDirectory);
      const legacyLayoutCss = files.find((file) => /^LegacyLayout\..+\.css$/.test(file));

      if (!legacyLayoutCss) {
        throw new Error('Unable to find Astro LegacyLayout CSS for the Ghost header/footer fragment.');
      }

      const menuScript = await readFile(new URL('src/scripts/menu.js', import.meta.url), 'utf8');
      const animateScript = await readFile(new URL('src/scripts/animate.js', import.meta.url), 'utf8');
      const blogShellScript = `${menuScript}\n${animateScript}`;
      const blogShellHash = createHash('sha256').update(blogShellScript).digest('hex').slice(0, 10);
      const blogShellFile = `blog-shell.${blogShellHash}.js`;
      await writeFile(fileURLToPath(new URL(`_astro/${blogShellFile}`, dir)), blogShellScript);

      const headerFooterPath = fileURLToPath(new URL('headerfooter.html', dir));
      const headerFooter = await readFile(headerFooterPath, 'utf8');
      const assets = [
        `<link rel="stylesheet" href="/_astro/${legacyLayoutCss}">`,
        `<script src="/_astro/${blogShellFile}" defer></script>`,
      ].join(' ');

      await writeFile(
        headerFooterPath,
        headerFooter.replace('<div id="block-assets">', `<div id="block-assets"> ${assets}`),
      );
    },
  },
};

// The prerender bundle only runs at build time to render the static HTML and
// is deleted afterwards, so its size does not matter. Rollup's tree-shaking
// cost grows steeply with the nesting depth of Astro's compiled slot render
// callbacks, and our large composed pages (design system, embedded and
// automotive, homepage, safety, use cases) made it take about 20s of the
// prerender build. Skipping it there leaves the rendered HTML unchanged.
// Client bundles keep normal tree-shaking. Astro owns
// `vite.environments.prerender.build`, so this has to be a Vite plugin hook.
const skipPrerenderTreeshake = {
  name: 'skip-prerender-treeshake',
  configEnvironment(name) {
    if (name === 'prerender') {
      return {build: {rollupOptions: {treeshake: false}}};
    }
  },
};

// Inter and JetBrains Mono are self-hosted from their Fontsource npm packages so
// pages never depend on Google Fonts and every renderer, including the
// Playwright Docker image used for visual baselines, draws the same glyphs.
// The `wght` builds are the same files Google Fonts served (Inter 4.001 and
// JetBrains Mono 2.211, weight axis only). The unicode ranges are read from
// the package CSS so each subset stays an on-demand download. Both fonts are
// SIL OFL 1.1; see public/fonts/licenses/.
const fontsourceVariants = (packageName, cssFile) => {
  const packageUrl = new URL(`node_modules/${packageName}/`, import.meta.url);
  const css = readFileSync(new URL(cssFile, packageUrl), 'utf8');
  const variants = [...css.matchAll(/@font-face\s*{([^}]+)}/g)].map(([, block]) => {
    const source = /url\(\.\/([^)]+)\)/.exec(block)?.[1];
    const unicodeRange = /unicode-range:\s*([^;]+);/.exec(block)?.[1];
    if (!source || !unicodeRange) {
      throw new Error(`Unexpected @font-face block in ${packageName}/${cssFile}.`);
    }

    return {
      src: [`./node_modules/${packageName}/${source}`],
      weight: /font-weight:\s*([^;]+);/.exec(block)?.[1].trim(),
      style: 'normal',
      unicodeRange: unicodeRange.split(',').map((range) => range.trim()),
    };
  });
  if (variants.length === 0) {
    throw new Error(`No @font-face rules found in ${packageName}/${cssFile}.`);
  }

  return variants;
};

export default defineConfig({
  integrations: [
    astroExpressiveCode(),
    mdx(),
    react(),
    sitemap({filter: isPublicSitemapPage}),
    headerFooterOutput,
    ghostHeaderFooterAssets,
  ],
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Inter',
      cssVariable: '--font-inter',
      fallbacks: ['ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      options: {variants: fontsourceVariants('@fontsource-variable/inter', 'wght.css')},
    },
    {
      provider: fontProviders.local(),
      name: 'JetBrains Mono',
      cssVariable: '--font-jetbrains-mono',
      fallbacks: ['SFMono-Regular', 'Consolas', 'Liberation Mono', 'monospace'],
      options: {variants: fontsourceVariants('@fontsource-variable/jetbrains-mono', 'wght.css')},
    },
  ],
  site,
  vite: {
    plugins: [unoCSS(), skipPrerenderTreeshake],
  },
});
