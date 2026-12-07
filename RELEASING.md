# Releasing

How to release a new version of `@hyperwatch/middlewares`.

Releases are made by GitHub Actions workflows, from `main` only: anything not merged into `main` doesn't ship.

- [**Prepare a release**](.github/workflows/release-prepare.yml) (run by hand) opens the pull request `version X.Y.Z`: `package.json` and `package-lock.json` bumped, and the release notes drafted in `CHANGELOG.md`.
- [**Release**](.github/workflows/release.yml) (on each push to `main`) releases `package.json`'s version when it isn't released yet: the checks, `npm publish`, an annotated tag `vX.Y.Z` on the last commit of the version pull request, and a GitHub release with its notes.

`node scripts/release.js` holds what they share (`changes`, `prepare`, `verify`, `pack`, `notes`: see its header). It never commits, tags, pushes or publishes.

## Setup, once

npm only lets you add a trusted publisher to a package that exists, so the first version is published by hand, as a placeholder; every later one by the Release workflow.

1. Publish the placeholder `0.0.1-placeholder`, from a temporary folder (not this repository), logged in to npm as a maintainer of the `@hyperwatch` scope:

   ```bash
   mkdir placeholder && cd placeholder
   cat > package.json <<'JSON'
   {
     "name": "@hyperwatch/middlewares",
     "version": "0.0.1-placeholder",
     "description": "Placeholder: the first release is published by GitHub Actions",
     "license": "Apache-2.0",
     "repository": {
       "type": "git",
       "url": "git+https://github.com/hyperwatch/middlewares.git"
     }
   }
   JSON
   npm publish --access public --tag placeholder
   ```

   npm still points `latest` at the first version published, whatever `--tag` says, until 1.0.0. Without `--access public`, a scoped package is private: npm answers 404 to anyone else. A new version can take a few minutes to show in `npm view`.

2. Once `npm view @hyperwatch/middlewares` shows it, on npmjs.com, in the package's settings (Trusted publisher), add GitHub Actions: organization or user `hyperwatch`, repository `middlewares`, workflow `release.yml`. Optionally, set "Publishing access" to require two-factor authentication and disallow tokens.
3. Optionally, in the repository's settings (Actions → General), "Allow GitHub Actions to create and approve pull requests", so that the prepare workflow opens its pull request itself.

The prepare workflow pushes with the workflow's token, which starts no workflow: it runs CI on its branch itself (`ci.yml` accepts `workflow_dispatch`), for the checks the pull request needs.

## 1. Prepare the pull request

Pick the version with [semver](https://semver.org/): raising the required Node.js version, or changing what a middleware does by default, is a major bump. `node scripts/release.js changes` lists what changed since the last release (all the commits before the first one), on npm and as a tag, to decide. Then run the workflow:

```bash
gh workflow run release-prepare.yml -f version=X.Y.Z
```

It pushes the branch `release-vX.Y.Z` and opens the draft pull request `version X.Y.Z`. If the repository doesn't allow GitHub Actions to create pull requests (Settings → Actions → General), the run's summary gives the link to open it. The first release is `1.0.0`.

## 2. Rewrite the release notes

The notes are drafted in `CHANGELOG.md`, under `## X.Y.Z (YYYY-MM-DD)`: PR links in full, dependabot bumps in one line under **Dependencies & tooling**, the rest under **To sort**. Rewrite them in these sections, with `###` headings (skip the empty ones):

- **Breaking changes**
- **Features**
- **Fixes**
- **Dependencies & tooling**, with the dependabot bumps summarized in one line

Write for the package's users: what changed for them, not how; leave out what they can't see (CI, tests, refactors), or fold it into Dependencies & tooling. Link PR numbers in full, as `([#NNN](https://github.com/hyperwatch/middlewares/pull/NNN))`: GitHub doesn't turn a bare `#NNN` into a link in a Markdown file.

Push the notes to the branch, mark the pull request ready, and merge it once CI passes. The release refuses notes that still have a "To sort" section. Any merge method works: the tag is created after the merge, on the commit it put on `main`.

## 3. The release

Merging starts the Release workflow (`gh run watch`). From the last commit the version pull request put on `main` (whatever the merge method; the version commit itself if it was pushed without a pull request), it:

1. checks the notes (`release.js verify`), then runs `npm test`, `lint`, `prettier:check`, `type:check` and `depcheck`;
2. packs the package once, checks the tarball's contents (`release.js pack`: only what the `files` whitelist of `package.json` allows, plus what npm always adds) and type-tests its declarations (`types:test`);
3. publishes that tarball to npm, with [trusted publishing](https://docs.npmjs.com/trusted-publishers) (no token);
4. tags the commit `vX.Y.Z`;
5. creates the GitHub release `X.Y.Z`, with the version's section of `CHANGELOG.md` and a link to npm.

Each step is skipped when already done: if one fails, fix the cause and rerun the workflow on `main` (`gh workflow run release.yml`; from another branch it does nothing), it finishes what's missing. Once the version is on npm, a rerun only checks the notes again before the tag and the GitHub release. Check the result with `npm view @hyperwatch/middlewares dist-tags`: `latest` should be the new version. After the first release, remove the placeholder's tag (`npm dist-tag rm @hyperwatch/middlewares placeholder`) and deprecate it (`npm deprecate @hyperwatch/middlewares@"<1.0.0" "Placeholder, use 1.0.0 or later"`).

## After the release

Update the projects that depend on the package. For a major version, their `^` range won't pick it up automatically: bump the range explicitly.
