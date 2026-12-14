export const siteMetadata = {
  title: 'Xen Project',
  // The one description of the project, used by the homepage meta tags, the
  // fallback for pages without their own, the structured data and llms.txt.
  // Keep it under about 155 characters so search results show it whole.
  description:
    'The Xen Project develops Xen, an open source type-1 hypervisor for cloud, servers, embedded and automotive systems, and security-focused platforms.',
  // Link-preview fallback. Preview services do not display SVG; regenerate
  // with `npm run render:social-image`.
  socialImage: '/img/social-card.png',
  // Proves ownership of https://xenproject.org/ (and beta, which shares the
  // build) in Google Search Console. BaseLayout renders it on the homepage
  // only. Keep it: Google re-checks it periodically. See issue #9.
  googleSiteVerification: '5QepoVuELyhnYL1x8nynXV9TmxdYA7yGMNxAD85BoUw',
} as const;
