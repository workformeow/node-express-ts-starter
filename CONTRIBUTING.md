# Contributing

The starter has one long-lived branch, `main`. Projects clone it; there is no `develop`.

## Workflow

Pick the track by one question: **will an API client notice the change?** Both start on a new branch from an up-to-date `main`.

### Feature track: yes (a new module or endpoint, a changed rule, a `fix` that changes behavior)

1. **Spec.** A new module, or one without a doc, starts with a draft of `docs/modules/<module>.md`: model, numbered rules (`P1`, `T3`, …), public API, endpoints, marked `> Status: Draft`. For a module that already has its doc, agree on the change in chat: which rules are added or changed, and their ids. A change to the pattern itself is agreed the same way, with an ADR when it reverses a decision.
2. **Mock.** The starter has no screens, so the endpoint table and an example request / response are the mock. A project with a UI makes an HTML mock-up here. **No code before the owner OKs steps 1–2**; then commit the draft, if there is one (`docs`).
3. **Code, in rounds.** Touch only code. Show the result with the requests to try, list which tests and docs will need updating, and wait: **the owner tests by hand** (Postman or `/docs`). No tests, no doc edits and no commit until the owner says OK.
4. **Commit the code** (`feat` / `fix`).
5. **Tests**, named after the rules they cover (`test`).
6. **Docs** (`docs`): make the module doc match what was built and drop its `Draft` line, then OpenAPI and whatever else the change touches (README, AGENTS, ARCHITECTURE).

The OK in step 3 covers steps 4–6. If one of them shows the behavior must change, go back to step 3.

### Upkeep track: no (`refactor`, `chore`, `docs`, `test`)

Agree on the plan in chat, do it, run the checks, commit with the docs it touches. No second OK is needed. A part that turns out to change behavior moves to the feature track, on its own branch.

### Finish (both tracks)

1. `npm run fix` and `npm run check` pass before the last commit.
2. **Open a PR to `main`**, fill in the template, wait for CI.
3. **Merge with a merge commit** (keeps the branch name, and its number, in `main`'s history). Delete the branch.

### AI assistants

- **Local session** (the owner's PC): create the branch before the first edit and commit as the track says. **Don't push, open a PR or merge**: end with a PR title and description ready to copy.
- **Remote session** (Claude Code on the web / mobile, `@claude` on GitHub): the same, then push and open the PR. Never merge.
- Commits end with a `Co-Authored-By` line. Never add a session link.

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
git fetch -p && { git branch -a; git log --all --merges --format=%s; } | grep -oE '/[0-9]{3}-' | sort -u | tail -1
```

CI rejects a PR whose branch name doesn't match `^(feat|fix|refactor|docs|test|chore|hotfix)/[0-9]{3}-[a-z0-9]+(-[a-z0-9]+)*$`.

`hotfix` is for a broken `main` that cloned projects already copied; its PR description says what they must re-apply.

## Docs rule in CI

A PR that changes `src/**` must also change at least one `*.md` file, in any of its commits. If the change truly needs no docs (a pure internal fix, a dependency bump), add the `no-docs` label and say why in the PR.

## Commits

Conventional Commits, as in [AGENTS.md §7](./AGENTS.md#7-done-commits-git): `<type>(<scope>): <summary>`.

- The summary is English, imperative, ≤ 72 chars, no trailing period.
- The body is bullets saying _why_, not a list of files.
- One logical change per commit.

## Pull requests

- **Title:** like a commit, `<type>(<scope>): <summary>`.
- **Description:** follows the [template](./.github/pull_request_template.md), sized to the change: a one-line fix gets a few lines.
  - **Summary:** what changed and why, one bullet per area (`project`, `core`, `docs`, …).
  - **Test plan:** the checks that passed, with the test count, and what was tried by hand. Say what was **not** checked.
  - **Notes:** what a cloned project must re-apply, and what is left for later. Leave it out when there's nothing.
