# CI and branch protection

`.github/workflows/ci.yml` runs on pull requests, not on pushes to `main`: the checks ran on the pull
request, and nothing here deploys (Cloudflare's Git integration does, [deploy.md](deploy.md)). A new commit
cancels the older run on the same pull request, and a pull request that only touches Markdown, `docs/`,
`.scratch/` or `.github/renovate.json` skips it. Its five jobs are
the required checks: `lint`, `typecheck`, `test`, `build`, `e2e`. `build` also fails if the
service worker has lost its offline fallback or a built-in Plant Guide fails its checks
([plant-guides.md](plant-guides.md)). `e2e` is one Playwright smoke test that opens a deep link
offline against the production build.

Run the same things locally with `npm run lint`, `npm run typecheck`, `npm test`,
`npm run build` and then `npm run e2e` (once, `npx playwright install chromium` first).
Node's version comes from `.nvmrc`.

## Security scans

`.github/workflows/security.yml` runs every Sunday (05:17 UTC) and on demand from the Actions
tab. It never runs on pull requests, and its jobs (`semgrep`, `trivy`) are not required checks.
A finding fails the run, which is how the owner hears about it; fix it or decide it is noise.

- `semgrep` scans `src`, `e2e` and `scripts` with the `p/default`, `p/typescript` and `p/react`
  rule sets, Semgrep pinned in the workflow. Test files are excluded, since they ship nowhere.
  The SARIF report is kept as the `semgrep-report` artifact.
- `trivy` scans the repository for HIGH and CRITICAL dependency vulnerabilities (fixable ones),
  committed secrets and misconfiguration. It also writes a CycloneDX SBOM, kept as the `sbom`
  artifact for 90 days.

`trivy` uses a third-party action, `aquasecurity/trivy-action`. If Actions is locked down to
selected actions (see below), allow it there or the job is blocked. Renovate proposes new Semgrep
versions: it reads the `pip install semgrep==` line in the workflow.

`.github/workflows/gitleaks.yml` scans for committed secrets (`gitleaks/gitleaks-action`, pinned). It is
informational like the weekly scans: add `gitleaks` to the required checks only if you want it to block a merge. On a
pull request it checks that pull request's commits (also when only documentation changed: a secret can sit in a
Markdown file); every Sunday (04:41 UTC), and from the Actions tab ("Run workflow"), it scans the whole history. It
does not run on a push, so a branch with a pull request is scanned once. It uses a third-party action, so allow
`gitleaks/gitleaks-action` in the Actions settings below.

## Dependency updates

Renovate (`.github/renovate.json`) opens the update pull requests, on Monday mornings (Eastern),
only for releases at least 3 days old. npm minor and patch updates arrive as one pull request,
GitHub Actions as another, and majors one each. It replaced Dependabot version updates; Dependabot
security alerts are a repository setting and are unaffected. Renovate runs as a GitHub App, so the
repository owner has to install it for this repository (once).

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

- Pin every action to a full commit SHA, with the release tag in a comment. Renovate updates both (`.github/renovate.json`).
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
