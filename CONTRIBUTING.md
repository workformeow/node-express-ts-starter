# Contributing

The starter has one long-lived branch, `main`. Projects clone it; there is no `develop`.

## Workflow

1. **Branch from an up-to-date `main`**, named `<type>/<NNN>-<slug>`.
2. **Docs first.** Update the Markdown the change touches (ARCHITECTURE, AGENTS, README, `docs/modules/<module>.md`, ROADMAP) as the first commit, so the PR opens with the agreed behaviour before the code.
3. **Code** until the code matches the docs. Then `npm run fix` and `npm run check`.
4. **Open a PR to `main`**, fill in the template, wait for CI.
5. **Merge with a merge commit** (keeps the branch name, and its number, in `main`'s history). Delete the branch.

## Branch names

```
<type>/<NNN>-<slug>        e.g. refactor/003-rename-modules
```

| Part   | Rule                                                                                                  |
| ------ | ----------------------------------------------------------------------------------------------------- |
| `type` | `feat` · `fix` · `refactor` · `docs` · `test` · `chore` · `hotfix`, same meanings as the commit types |
| `NNN`  | three digits, next free number across **all** branches, never reused                                  |
| `slug` | kebab-case, 2–5 words, what changes (not who or why)                                                  |

Next number:

```bash
git fetch -p && { git branch -r; git log --merges --format=%s main; } | grep -oE '/[0-9]{3}-' | sort -u | tail -1
```

CI rejects a PR whose branch name doesn't match `^(feat|fix|refactor|docs|test|chore|hotfix)/[0-9]{3}-[a-z0-9]+(-[a-z0-9]+)*$`.

`hotfix` is for a broken `main` that cloned projects already copied; its PR description says what they must re-apply.

## Docs rule in CI

A PR that changes `src/**` must also change at least one `*.md` file. If the change truly needs no docs (a pure internal fix, a dependency bump), add the `no-docs` label and say why in the PR.

## Commits

Conventional Commits, as in [AGENTS.md §7](./AGENTS.md#7-done-commits-git): `<type>(<scope>): <summary>`, imperative, ≤ 72 chars, a bullet body explaining _why_. One logical change per commit.
