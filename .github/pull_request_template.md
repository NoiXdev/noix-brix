## What changes

<!-- One or two sentences. What behaviour or appearance is different after this? -->

## Why

<!-- The problem this solves. Link the issue if there is one: "Closes #123". -->

## How it was verified

<!--
Name what you ran and what it showed — not "tests pass". If the change is visible,
say which theme, mode and density you looked at.
-->

## Checklist

- [ ] Commit messages follow Conventional Commits (`pnpm commits:check`)
- [ ] `pnpm lint typecheck test format:check` pass
- [ ] The gates CI does not run, where this change touches them: `pnpm theme:check` for a
      palette, `pnpm proof` for packaging, `pnpm build` and `pnpm facts:check` otherwise
- [ ] New or changed components ship with a test, and I can name the production change that
      would turn it red
- [ ] Visual or behavioural change: discussed in an issue first (see `CONTRIBUTING.md`)
