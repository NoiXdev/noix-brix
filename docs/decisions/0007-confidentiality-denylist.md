# 0007 — A two-tier denylist, checked in CI, with no escape hatch

## Context

This repository is public-facing by intent, and the patterns in it were learned elsewhere.
The risk is not a leaked secret; it is a word — a domain noun in a comment, a test fixture
named after a real screen, a commit message that explains where a component came from.

## Decision

`scripts/scrub-check.mjs` holds the list and `pnpm scrub:check` fails the build on a hit in
any file's contents or in its name. Two tiers, deliberately not unified: nine words match as
a plain case-insensitive substring, because substring is the only rule that also catches
identifier shapes (`_`, digits and camelCase humps all count as word characters to `\b`);
two more words are ordinary English in layout code ("replacement", "displacement") and match
only at a lowercase boundary. A camel hump is still a boundary.

## Consequence

Fixture and demo data come from one invented world (a bicycle workshop), which is cheaper
than inventing a new neutral noun per test. The skip list is three paths — the script, its
suite and its fixtures — all of which contain the words on purpose, and the suite proves the
check finds them. Known residue: an all-caps spelling of one of those two innocent words is
reported, because upper case is not a lowercase boundary — the safe direction to err. (It is
described here rather than written out, because the check reads this file too, and that is
the whole point: there is no "but it's documentation" exemption.)

## If this turns out wrong

Weakening the list is the one change that cannot be undone: history is public once pushed,
so a word that slips through has to be scrubbed by rewriting history, and a word wrongly
flagged costs one rename. That asymmetry is why there is no per-file escape comment and why
the skip list is a fixed set of paths rather than a pattern anyone can extend.
