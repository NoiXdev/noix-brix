# 0011 — The release runs the checks itself, and nothing ships unexercised

## Context

A publish cannot be taken back. The shared release workflow this repository calls installs
and builds but runs none of the checks, and neither does the house npm workflow — so a push
to `main` would publish whatever was pushed.

The house blueprint fires on exactly that push. It assumes the shape most of the
organisation's repositories have, where `main` is a release branch and the day's work lands
somewhere else first. This repository has one branch, and it is the working branch, so that
trigger would make every push a release — and it would not merely fail at the publish: the
shared workflow writes the version, pushes a `chore(release)` commit and a tag and creates a
GitHub release **before** it reaches the registry
(`create_pnpm_monorepo_changelog_version_release_publish.yaml`, the commit-and-tag step and
the release step ahead of the publish). A missing `NPM_TOKEN` therefore buys nothing; it only
moves where the run turns red.

## Decision

**There is no `push` trigger.** `release.yml` fires on `workflow_dispatch` alone, which is
what the house rule means by a release window: a person, a branch, a checkbox. The dispatch
defaults to a dry run that prints, per package, the files it would ship, and a dispatch from
any branch other than `main` is forced to be a dry run whatever the checkbox says.

`release.yml` also has a local `gates` job that the release `needs`, running the same checks
CI runs, and it passes `environment: release` to the shared workflow so that a protection
rule — required reviewers — can hold the run at the door from outside this file. That rule is
a repository-settings action and is not configured yet; until it is, the environment labels
the run and the trigger is the whole of the guard.

Beyond the automated gates: **nothing is published before the demo has been exercised
locally** — the playground, every component, all three themes, both modes, both density axes.

## Consequence

The gate is deliberately duplicated rather than factored into the shared workflow, because
this repository's contract (`theme:check`, `scrub:check`) is not the house default. The
manual step is in this file because it cannot be automated honestly: the checks prove the
roles are bound and measurable, not that the screen looks right, and every visual bug this
system has had so far was found by looking at it.

Dropping the push trigger costs the automatic release the rest of the organisation gets: a
version ships when somebody asks for one, not when `main` moves. In a one-branch repository
that is the only honest arrangement — the alternative is a release per commit. If a `develop`
sibling is ever added and `main` becomes the release branch, the push trigger becomes
reasonable again, and it is one block to restore.

## If this turns out wrong

The failure mode is a published version that has to be superseded, never unpublished — a
registry version is as permanent as the words in 0007. If the gate turns out to be slow, run
fewer checks in the _demo_ workflow, not in this one. If the manual step is ever dropped, the
first thing to lose is the class of bug that has no test: clipping, overflow, a label cut to
an ellipsis.
