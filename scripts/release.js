// The steps of a release that need no decision, for the release workflows
// (.github/workflows/release-prepare.yml, release.yml) and by hand. See
// RELEASING.md.
//
//   node scripts/release.js changes        The last release, and a draft of
//                                          the notes from the commits since
//   node scripts/release.js prepare X.Y.Z  Bumps package.json and
//                                          package-lock.json, and adds the
//                                          drafted notes to CHANGELOG.md
//   node scripts/release.js verify         The notes of package.json's
//                                          version are ready to release
//   node scripts/release.js pack [tarball] The package (or a tarball packed
//                                          before) holds only what `files`
//                                          allows
//   node scripts/release.js notes X.Y.Z [file]
//                                          The CHANGELOG.md section of
//                                          X.Y.Z, for the GitHub release
//
// It never commits, tags, pushes or publishes.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const {
  addChangelogSection,
  changelogSection,
  draftNotes,
  isAbove,
  notesProblem,
  unexpectedFiles,
} = require('./lib/release');

const root = path.join(__dirname, '..');
const changelogPath = path.join(root, 'CHANGELOG.md');

/**
 * @param {string} command
 * @param {string[]} args
 */
const run = (command, args) =>
  execFileSync(command, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
    .toString()
    .trim();
/** @param {string[]} args */
const git = (...args) => run('git', args);
// Read when needed: `prepare` changes it
const pkg = () =>
  JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

/** @param {string} message */
function fail(message) {
  console.error(message);
  process.exit(1);
}

// The latest release tag before HEAD, or null before the first release
function lastTag() {
  try {
    return git('describe', '--tags', '--abbrev=0', '--match', 'v*', 'HEAD');
  } catch (err) {
    return null;
  }
}

// The notes drafted from the commits since the last release (all of them
// before the first one)
function draft() {
  const tag = lastTag();
  const subjects = git(
    'log',
    '--no-merges',
    '--format=%s',
    tag ? `${tag}..HEAD` : 'HEAD'
  )
    .split('\n')
    .filter(Boolean);
  return { tag, subjects, notes: draftNotes(subjects) };
}

// The version on npm, or null when it can't be read (offline)
function publishedVersion() {
  try {
    return run('npm', ['view', pkg().name, 'version']);
  } catch (err) {
    return null;
  }
}

// When the last tag isn't what npm has, the commits since that tag aren't
// what changed since the last release (a placeholder such as 0.0.0-stage
// before the first release is expected)
/** @param {string | null} tag */
function warnBaseline(tag) {
  const published = publishedVersion();
  console.log(
    `Last release: ${tag || 'none'}, on npm: ${published || 'unknown'}`
  );
  if (tag && published && `v${published}` !== tag) {
    console.log(
      `Warning: the last tag isn't the published version: check which commits shipped (npm pack ${pkg().name}@${published})`
    );
  }
}

function changes() {
  const { tag, subjects, notes } = draft();
  warnBaseline(tag);
  if (subjects.length === 0) {
    console.log('Nothing to release.');
    return;
  }
  console.log(
    `${subjects.length} commits since ${tag || 'the start'}. Draft:\n`
  );
  console.log(notes);
}

/** @param {string} version */
function prepare(version) {
  if (!/^\d+\.\d+\.\d+$/.test(version || '')) {
    fail('Usage: node scripts/release.js prepare X.Y.Z');
  }
  const current = pkg().version;
  if (!isAbove(version, current)) {
    fail(`${version} isn't above the current version, ${current}`);
  }
  const { tag, notes } = draft();
  warnBaseline(tag);
  const date = new Date().toISOString().slice(0, 10);
  const changelog = addChangelogSection(
    fs.readFileSync(changelogPath, 'utf8'),
    version,
    date,
    notes
  );
  run('npm', ['version', version, '--no-git-tag-version']);
  fs.writeFileSync(changelogPath, changelog);
  console.log(`${current} → ${version}, notes drafted in CHANGELOG.md`);
}

function verify() {
  const { version } = pkg();
  const problem = notesProblem(fs.readFileSync(changelogPath, 'utf8'), version);
  if (problem) {
    fail(`Can't release ${version}: ${problem}`);
  }
  console.log(`The ${version} notes are ready`);
}

/** @param {string} [tarball] */
function pack(tarball) {
  const { files } = pkg();
  let paths;
  let size;
  if (tarball) {
    // A tarball's paths start with package/
    paths = run('tar', ['-tzf', path.resolve(tarball)])
      .split('\n')
      .filter((entry) => entry && !entry.endsWith('/'))
      .map((entry) => entry.replace(/^package\//, ''));
    size = fs.statSync(path.resolve(tarball)).size;
  } else {
    const [packed] = JSON.parse(run('npm', ['pack', '--dry-run', '--json']));
    paths = packed.files.map(
      (/** @type {{ path: string }} */ file) => file.path
    );
    size = packed.size;
  }
  const unexpected = unexpectedFiles(paths, files);
  if (unexpected.length) {
    fail(`Unexpected files in the package: ${unexpected.join(', ')}`);
  }
  console.log(
    `${paths.length} files, ${(size / 1024).toFixed(0)} kB packed, all expected`
  );
}

/**
 * @param {string} version
 * @param {string} [file]
 */
function notes(version, file) {
  if (!/^\d+\.\d+\.\d+$/.test(version || '')) {
    fail('Usage: node scripts/release.js notes X.Y.Z [file]');
  }
  const section = changelogSection(
    fs.readFileSync(changelogPath, 'utf8'),
    version
  );
  if (!section) {
    fail(`No "## ${version}" section in CHANGELOG.md`);
  }
  if (file) {
    fs.writeFileSync(file, `${section}\n`);
    console.log(`Written to ${file}`);
  } else {
    console.log(section);
  }
}

const [command, ...args] = process.argv.slice(2);
/** @type {Record<string, () => void>} */
const commands = {
  changes,
  prepare: () => prepare(args[0]),
  verify,
  pack: () => pack(args[0]),
  notes: () => notes(args[0], args[1]),
};
if (!commands[command]) {
  fail(
    'Usage: node scripts/release.js changes | prepare X.Y.Z | verify | pack [tarball] | notes X.Y.Z [file]'
  );
}
commands[command]();
