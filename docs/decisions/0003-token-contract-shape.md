# 0003 — The token contract: 48 roles, both modes, both dark preludes

Amended by [0021](0021-exported-theme-check.md): the consumer limit described under
"Consequence" is closed; the contract and a runnable check are now export subpaths.

Amended by [0031](0031-optional-info-roles.md): the contract gains `optionalRoles`, three info
roles a theme may bind, all three or none, which fall back to the primary family.

## Context

Themes are only interchangeable if they bind the same names. Left to prose, a new theme
binds the roles its author happened to need and the rest fall back to whatever the previous
theme set — or to nothing.

## Decision

`packages/tokens/src/contract.json` lists 48 role tokens, each required in `light` and `dark`.
A theme is one CSS file: a light block under `[data-brix-theme='<name>']`, a dark block under
**both** `.dark [data-brix-theme='<name>']` and `[data-brix-theme='<name>'].dark`, plus one
entry in `themes/registry.json`. The contract is machine-checked (`pnpm theme:check`).

## Consequence

Anyone **working in this repository** can add a theme without reading the package: write the
roles, run the check. That is less than it sounds, and the limit belongs in this record: from
an installed copy neither half is available. `src/contract.json` and
`src/themes/registry.json` ship inside the tarball but are not `exports` subpaths, so
importing either fails with `ERR_PACKAGE_PATH_NOT_EXPORTED`, and the suite that implements
`theme:check` is excluded from the package altogether. A consumer can write a theme file and
`@import` it — that works — and gets no completeness check and no contrast check, which is
the half a contract exists for. Exporting the two subpaths and shipping a runnable check is
the named next step; until it lands, "a stranger can write a theme against the contract" is
true for a contributor and not for a consumer, and the README says so in those words.

The two dark preludes are not redundancy — the mode class and `data-brix-theme` normally land
on the same element, so a descendant-only rule would never match the document root, and a theme
on a subtree under a dark page needs the descendant form. Both modes are checked separately
because a role bound only in light keeps its light value in dark: the light rule matches the
same element, and a declaration on the element beats anything inherited.

## If this turns out wrong

Adding a role is additive but touches every theme at once (three files today, more later),
and until all of them bind it the check fails — which is the point. Renaming or removing a
role is a breaking change for consumers, because application code names these tokens
directly. Shrinking the list later is therefore the expensive direction; growing it is
routine.
