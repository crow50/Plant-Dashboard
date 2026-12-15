# CI and branch protection

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`. Its five jobs are
the required checks: `lint`, `typecheck`, `test`, `build`, `e2e`. `build` also fails if the
service worker has lost its offline fallback or a built-in Plant Guide fails its checks
([plant-guides.md](plant-guides.md)). `e2e` is one Playwright smoke test that opens a deep link
offline against the production build.

Run the same things locally with `npm run lint`, `npm run typecheck`, `npm test`,
`npm run build` and then `npm run e2e` (once, `npx playwright install chromium` first).
Node's version comes from `.nvmrc`.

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
