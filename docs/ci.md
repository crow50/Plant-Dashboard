# CI and branch protection

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`. Its five jobs are
the required checks: `lint`, `typecheck`, `test`, `build`, `e2e`. `build` also fails if the
service worker has lost its offline fallback or a built-in Plant Guide fails its checks
([plant-guides.md](plant-guides.md)). `e2e` is one Playwright smoke test that opens a deep link
offline against the production build.

Run the same things locally with `npm run lint`, `npm run typecheck`, `npm test`,
`npm run build` and then `npm run e2e` (once, `npx playwright install chromium` first).
Node's version comes from `.nvmrc`.

## Security scans

`.github/workflows/security.yml` runs every Monday (05:17 UTC) and on demand from the Actions
tab. It never runs on pull requests, and its jobs (`semgrep`, `trivy`) are not required checks.
A finding fails the run, which is how the owner hears about it; fix it or decide it is noise.

- `semgrep` scans `src`, `e2e` and `scripts` with the `p/default`, `p/typescript` and `p/react`
  rule sets, Semgrep pinned in the workflow. Test files are excluded, since they ship nowhere.
  The SARIF report is kept as the `semgrep-report` artifact.
- `trivy` scans the repository for HIGH and CRITICAL dependency vulnerabilities (fixable ones),
  committed secrets and misconfiguration. It also writes a CycloneDX SBOM, kept as the `sbom`
  artifact for 90 days.

`trivy` uses a third-party action, `aquasecurity/trivy-action`. If Actions is locked down to
selected actions (see below), allow it there or the job is blocked. The Semgrep version is pinned in the
workflow and bumped by hand.

Reports stay in the run and its artifacts; nothing is uploaded to GitHub code scanning, which a
private repository does not have without GitHub Advanced Security.

## TypeScript 7

TypeScript 7 is a native compiler with no JavaScript API, and typescript-eslint (peer range below
6.1.0) still needs one. So `package.json` installs both: `typescript` is an alias of
`@typescript/typescript6`, which tools such as typescript-eslint import, and `@typescript/native`
is an alias of `typescript@^7`, which provides the `tsc` that `npm run typecheck` and
`npm run build` run. Drop the alias once typescript-eslint supports TypeScript 7.

## Lint baseline

`eslint-suppressions.json` lists the violations that already existed in legacy and prototype code.
A new violation fails `lint`. After fixing a listed violation or deleting a listed file, run
`npx eslint . --prune-suppressions` and commit the result. `lint` forces this after a fix but not
after a deletion. Do not add entries to it.

## Actions

- Pin every action to a full commit SHA, with the release tag in a comment. Dependabot updates both.
- Keep the workflow-level permission at `contents: read` and widen it per job only when needed.
- Give every job a `timeout-minutes`.

## Protect `main` (repository owner, once)

These are repository settings, so merging the workflow does not apply them.

**Plan requirement:** GitHub enforces rulesets and branch protection on a private repository only
with GitHub Pro (or Team / Enterprise). On GitHub Free the repository has to be public first.

Settings → Rules → Rulesets → New branch ruleset:

1. Name `main`, enforcement **Active**, target the default branch.
2. Leave the bypass list empty, so the rules apply to administrators too.
3. Turn on **Restrict deletions** and **Block force pushes**.
4. Turn on **Require a pull request before merging**, with 0 required approvals (single owner).
5. Turn on **Require status checks to pass** and add `lint`, `typecheck`, `test`, `build` and
   `e2e`. A check can be picked only after it has run once, so open the CI pull request first.

Do not require checks from the security workflow (#66); it is informational.

## Lock down Actions (repository owner, once)

Settings → Actions → General:

- **Actions permissions:** "Allow crow50, and select non-crow50, actions and reusable workflows",
  with "Allow actions created by GitHub" ticked. A third-party action (the scanners in #66 may need
  one) is blocked until you list it under "Allow or block specified actions and reusable workflows".
- Tick **Require actions to be pinned to a full-length commit SHA**.
- **Workflow permissions:** read access to repository contents and packages only, and leave
  "Allow GitHub Actions to create and approve pull requests" unticked.
