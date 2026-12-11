# 0032 — Inside a shadow root, an inner wrapper carries the theme

Builds on [0030](0030-portal-target.md) (an overlay is drawn where the portal target says).

## Context

The tokens package's entry, `@noix-dev/brix-tokens`, imports all of Tailwind, and Tailwind's
entry carries Preflight. Preflight is a page reset written on type selectors (`html`, `h1`,
`button`, …), and the entry's own base rules style `body` and give every element an edge colour.
An application that draws a widget into a page it does not own, or into a shadow root, cannot take
either: they restyle the page around it.

A shadow root has two more problems. A theme is a set of attribute selectors on an element
(`[data-brix-theme='graphite']`, and `[data-brix-theme='graphite'].dark` or
`.dark [data-brix-theme='graphite']` for dark), and a selector in a shadow root's stylesheet
matches elements of that tree only: the host element is reached through `:host` and nothing else.
And Tailwind registers its own custom properties with `@property`, which a utility relies on for
the initial values (a ring or a shadow composes several of them into one `box-shadow`). A
registration in a shadow root's stylesheet is ignored, so there the ring and the shadow draw wrong.

## Decision

- **The entry is split.** `index.css` is three imports: `tailwindcss`, then `wiring.css`, then
  `base.css`. `wiring.css` is everything that is not Tailwind's entry and not a page rule: the
  `@theme inline` aliases, `tw-animate-css`, the variants, the density and control-size rules,
  the dark variant and `font-heading`. It is an export, `@noix-dev/brix-tokens/wiring.css`.
  `base.css` holds the `*` edge and outline rule and the `body` rule, and is private. An existing
  consumer gets the same CSS: the playground's built stylesheets were byte-identical before and
  after the split.
- **A page without Preflight writes its own entry**: the layer statement Tailwind's full entry
  would have declared, Tailwind's theme and utilities in their layers, then the wiring. That is
  the entry `packages/tokens/tests/wiring.test.ts` compiles.
- **Inside a shadow root, an inner wrapper carries the appearance.** One element inside the root
  carries `data-brix-theme`, the `dark` class and the density, control-size and content-width
  attributes, and takes `bg-background text-foreground font-sans`. Every theme selector, accent
  set, density rule and `dark:` utility matches there unchanged, because they are all written on
  an element or its descendants. No theme file has a `:host` selector, and none was added.
- **The widget writes the wrapper's attributes itself.** The appearance helpers in core write to
  `document.documentElement`, which a shadow tree's selectors do not see.
- **`shadow.css` gives a shadow root what the registrations would have.** An export,
  `@noix-dev/brix-tokens/shadow.css`. It declares every property Tailwind registers, with the
  values Tailwind's own fallback block writes, on `:host, *, ::before, ::after, ::backdrop` in
  `@layer properties`, and restates the entry's edge and outline colours in `@layer base` (not on
  `:host`, which belongs to the page). It opens with the layer statement
  `@layer properties, theme, base, components, utilities;`, so it is imported **first** in the
  entry and the entry writes no layer statement of its own. It needs no compiler: a root can adopt
  it as it is. `packages/tokens/tests/shadow-css.test.ts` compiles every class the installed
  Tailwind knows and fails when a property is missing, stale or at another value.
- **Overlays use the portal target (ADR 0030)**: a target inside the wrapper, or `null` (in
  place). Portalled to the document's body, an overlay leaves the shadow root and its stylesheet.
- **The tarball proof builds it** (section 12 of `scripts/tarball-proof.sh`): a custom element
  installed from the tarballs, with an open shadow root that adopts one stylesheet built from that
  entry, the wrapper, a portal target in the wrapper, a button, a dialog and a select. It asserts
  on the stylesheet's text, because the proof has no browser.

### Refused: `:host` twins of every theme selector

The alternative was to give every theme and accent-set selector a `:host` twin
(`:host([data-brix-theme='graphite'])`, and the dark preludes and the accent combinations again),
so the host element could carry the theme. It doubles every theme file and every consumer's own
theme, it makes `theme:check` walk a second selector shape in every theme and mode, and a theme
that forgot one twin would draw unthemed inside a shadow root with nothing to say so (invariant
1's silent failure, one level out). The wrapper costs one element and asks nothing of a theme.

## Consequence

- No theme file changed, and `theme:check` reads the same selectors it did.
- An entry that does not import `shadow.css` first reorders the layers. Measured in the proof with
  `shadow.css` moved to the end: the order reads `properties, theme, utilities, base, components`,
  so the base layer's edge and outline colours outrank every utility that sets one, and a
  `border-*` colour class stops drawing. The proof reads the order by first appearance, because
  the minifier drops `shadow.css`'s layer statement.
- A document without a shadow root that goes without Preflight needs the wiring alone, not
  `shadow.css`: there the registrations count. It gets no `--border` edge colour on every element
  unless it writes that rule itself.
- Checked once by hand in Chromium, on the proof's build inside a host page with its own `h1`,
  paragraph and button: the host page kept its own look, the wrapper followed light and dark, a
  dialog and a select opened inside the root, styled, and the ring and the shadow drew (and drew
  `none` with the `@layer properties` rule deleted). The modal dialog reached the host page's
  `body` while open; that is in `docs/residuals.md` for the owner.
- Not promised: the stylesheet's size (the proof prints it, 178402 bytes and 25555 gzipped today,
  and does not gate it); any browser but Chromium; the React package inside a shadow root, which
  has not been checked; a closed shadow root.

## If this turns out wrong

If a host needs the theme on the host element itself, the `:host` twins are additive: each theme
file gains its twins and `theme:check` a second shape, and the wrapper keeps working beside them.
If `shadow.css` drifts from a Tailwind release, its suite fails until the file is restated; if a
Tailwind release stops registering properties, the file is dead weight and can go. If the split
entry turns out to have been the wrong cut, `wiring.css` is an export and stays one, and
`index.css` can import whatever it needs around it.
