/*
 * Run the browser suite inside the Playwright Docker image that CI uses, so
 * screenshot baselines can be checked or regenerated from any machine with
 * Docker: a Mac, a Linux workstation, or a cloud agent session.
 *
 *   npm run test:e2e:snapshots [-- playwright args...]
 *   npm run test:e2e:snapshots:update [-- playwright args...]
 *
 * Like the other focused e2e commands, it tests the existing dist/: build it
 * first with `npm run build:test` (the deterministic fixture artifact). The
 * container runs every non-copy-parity, non-search test against it. `update`
 * rewrites the screenshot baselines that changed. Baselines exist only for
 * Linux: other platforms skip screenshot comparisons when run natively.
 *
 * The built site is plain static files, so it does not matter where it was
 * built. The test dependencies are a different matter: Playwright, axe, and
 * `astro preview` (which serves dist/) include native binaries, so they are
 * installed inside the container into a named volume. The host's
 * node_modules (possibly macOS binaries) is never used or modified.
 */
import {spawnSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import process from 'node:process';

const [mode, ...playwrightArgs] = process.argv.slice(2);
if (mode !== 'test' && mode !== 'update') {
  throw new Error('Usage: node scripts/astro/docker-e2e.ts <test|update> [playwright args...]');
}

if (!existsSync('dist/index.html')) {
  throw new Error('No dist/ to test. Build the fixture artifact first: npm run build:test');
}

const packageJson = JSON.parse(readFileSync('package.json', 'utf8')) as {devDependencies: Record<string, string>};
const playwrightVersion = packageJson.devDependencies['@playwright/test'];
if (!/^\d+\.\d+\.\d+$/.test(playwrightVersion)) {
  throw new Error(
    `@playwright/test must be pinned to an exact version to select the Docker image; found "${playwrightVersion}".`,
  );
}

// Keep in step with the `.playwright` job image in .gitlab-ci.yml.
const image = `mcr.microsoft.com/playwright:v${playwrightVersion}-noble`;
const root = process.cwd();
const quote = (value: string) => `'${value.replaceAll("'", String.raw`'\''`)}'`;

const playwrightCommand = [
  'npx playwright test --config playwright.astro.config.ts --grep-invert @copy-parity',
  ...(mode === 'update' ? ['--update-snapshots'] : []),
  ...playwrightArgs.map((arg) => quote(arg)),
].join(' ');

// Files written in the container belong to root; hand them back to the
// caller on Linux hosts. Docker Desktop on macOS maps ownership itself.
const hostOwner = process.getuid && process.getuid() !== 0 ? `${process.getuid()}:${process.getgid!()}` : undefined;

const script = [
  'set -e',
  'npm ci --prefer-offline --no-audit --no-fund',
  'status=0',
  `PLAYWRIGHT_SKIP_SEARCH=1 PLAYWRIGHT_START_SERVER=1 ${playwrightCommand} || status=$?`,
  ...(hostOwner ? [`chown -R ${hostOwner} tests`] : []),
  'exit $status',
].join('\n');

// CI runs on amd64. Apple Silicon machines would otherwise pull the arm64
// image, whose Chromium can render slightly differently; Docker Desktop and
// Colima (`colima start --vm-type vz --vz-rosetta`) run amd64 containers
// through Rosetta.
const platform = process.env.PLAYWRIGHT_DOCKER_PLATFORM ?? 'linux/amd64';

const dockerArgs = [
  'run',
  '--rm',
  '--init',
  '--platform',
  platform,
  // Chromium needs more shared memory than Docker's 64 MB default.
  '--ipc=host',
  '--volume',
  `${root}:/work`,
  '--volume',
  'xen-site-e2e-node-modules:/work/node_modules',
  '--volume',
  'xen-site-e2e-npm-cache:/root/.npm',
  '--workdir',
  '/work',
];

// Sessions behind a local HTTPS proxy (such as cloud agent sessions) need the
// container on the host network to reach it, plus the proxy's CA bundle.
// The tests themselves never leave the site under test: see
// tests/astro/helpers/external-requests.ts.
const proxy = process.env.HTTPS_PROXY ?? process.env.https_proxy;
if (proxy && /\/\/(?:127\.0\.0\.1|localhost)[:/]/.test(proxy)) {
  dockerArgs.push('--network', 'host');
}

for (const name of ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy', 'NO_PROXY', 'no_proxy']) {
  if (process.env[name]) {
    dockerArgs.push('--env', name);
  }
}

const caBundle = process.env.NODE_EXTRA_CA_CERTS;
if (caBundle) {
  dockerArgs.push(
    '--volume',
    `${caBundle}:/etc/xen-site-e2e-ca.crt:ro`,
    '--env',
    'NODE_EXTRA_CA_CERTS=/etc/xen-site-e2e-ca.crt',
  );
}

dockerArgs.push(image, 'bash', '-c', script);

console.log(`Running the browser suite in ${image} (${mode}).`);
const result = spawnSync('docker', dockerArgs, {stdio: 'inherit'});
if (result.error) {
  throw result.error;
}

process.exitCode = result.status ?? 1;
