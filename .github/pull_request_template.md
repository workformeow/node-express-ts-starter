## What and why

<!-- One or two sentences. Link the ROADMAP step or issue if there is one. -->

## Docs (match the code)

- [ ] ARCHITECTURE.md / ADR, if a rule of the pattern changed
- [ ] AGENTS.md, if a convention or the recipe changed
- [ ] `docs/modules/<module>.md`, if a rule (`P1`, `T3`, …) or endpoint changed; no `Draft` left
- [ ] README.md, if the API, env, scripts or structure changed
- [ ] ROADMAP.md row ticked, if this is a roadmap step
- [ ] none needed: `no-docs` label added, reason: <!-- … -->

## Checks

- [ ] `npm run fix` and `npm run check` pass
- [ ] tests name the rule they cover (`it('T3: …')`)
- [ ] OpenAPI updated for new or changed endpoints
