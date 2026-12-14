import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

// Packages one build into the two archives the deployment hook downloads:
//
// - site-production.tar.gz: the build exactly as tested. The `publish` job
//   renames it to site.tar.gz for production.
// - site.tar.gz: the same build with deploy/beta/ applied, for beta. Files
//   under deploy/beta/public/ replace or add files, and paths listed in
//   deploy/beta/remove.txt are deleted.
//
// The beta archive must differ from production only in those declared files,
// so anything else that changes fails the pipeline.

const buildDirectory = path.resolve(process.argv[2] ?? 'dist');
const overridesDirectory = path.resolve('deploy/beta');
const overlayDirectory = path.join(overridesDirectory, 'public');
const removeListPath = path.join(overridesDirectory, 'remove.txt');
const stagingDirectory = path.resolve('.deployment-artifact');
const archives = {production: 'site-production.tar.gz', beta: 'site.tar.gz'};

const listFiles = (directory, base = directory) =>
  fs.readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    return entry.isDirectory() ? listFiles(entryPath, base) : [path.relative(base, entryPath)];
  });

const sha256 = (filePath) => createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');

const fail = (message) => {
  console.error(`Archive packaging failed: ${message}`);
  process.exit(1);
};

if (!fs.existsSync(buildDirectory)) {
  fail(`${path.relative(process.cwd(), buildDirectory)}/ does not exist. Build the site first.`);
}

const overlayFiles = listFiles(overlayDirectory);
const removedFiles = fs
  .readFileSync(removeListPath, 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'));

for (const file of removedFiles) {
  if (!fs.existsSync(path.join(buildDirectory, file))) {
    fail(`deploy/beta/remove.txt lists "${file}", which the build does not contain.`);
  }

  if (overlayFiles.includes(file)) {
    fail(`"${file}" is both overridden and removed in deploy/beta/.`);
  }
}

fs.rmSync(stagingDirectory, {recursive: true, force: true});
const productionRoot = path.join(stagingDirectory, 'production', 'public');
const betaRoot = path.join(stagingDirectory, 'beta', 'public');
fs.cpSync(buildDirectory, productionRoot, {recursive: true});
fs.cpSync(buildDirectory, betaRoot, {recursive: true});
fs.cpSync(overlayDirectory, betaRoot, {recursive: true, force: true});
for (const file of removedFiles) {
  fs.rmSync(path.join(betaRoot, file));
}

// Compare the two trees file by file, and require the differences to be
// exactly the declared overrides.
const productionFiles = new Set(listFiles(productionRoot));
const betaFiles = new Set(listFiles(betaRoot));
const changedFiles = new Set(
  [...new Set([...productionFiles, ...betaFiles])].filter(
    (file) =>
      !productionFiles.has(file) ||
      !betaFiles.has(file) ||
      !fs.readFileSync(path.join(productionRoot, file)).equals(fs.readFileSync(path.join(betaRoot, file))),
  ),
);
const declaredFiles = new Set([...overlayFiles, ...removedFiles]);
const unexpected = [...changedFiles].filter((file) => !declaredFiles.has(file));
const unchanged = [...declaredFiles].filter((file) => !changedFiles.has(file));

if (unexpected.length > 0) {
  fail(`beta differs from production in undeclared files: ${unexpected.join(', ')}`);
}

if (unchanged.length > 0) {
  fail(`deploy/beta/ overrides files that already match production: ${unchanged.join(', ')}`);
}

// Beta must never advertise sitemaps: they list production URLs (issue #6).
const betaRobots = fs.readFileSync(path.join(betaRoot, 'robots.txt'), 'utf8');
if (/^sitemap:/im.test(betaRobots)) {
  fail('the beta robots.txt must not declare sitemaps.');
}

for (const [target, archive] of Object.entries(archives)) {
  fs.rmSync(archive, {force: true});
  execFileSync('tar', ['caf', archive, '-C', path.join(stagingDirectory, target), 'public'], {stdio: 'inherit'});
  console.log(`${target}: ${archive} sha256 ${sha256(archive)}`);
}

fs.rmSync(stagingDirectory, {recursive: true, force: true});
console.log(`Beta overrides: ${[...declaredFiles].toSorted().join(', ')}`);
