# 0032 — Inside a shadow root, an inner wrapper carries the theme

Builds on [0030](0030-portal-target.md) (an overlay is drawn where the portal target says).

## Context

The tokens package's entry, `@noix-dev/brix-tokens`, imports all of Tailwind, and Tailwind's
entry carries Preflight. Preflight is a page reset written on type selectors (`html`, `h1`,
`button`, …), and the entry's own base rules style `body` and give every element an edge colour.
An application that draws a widget into a document it does not own cannot take either: in the
document they restyle the page around the widget.

A shadow root is a different case. A selector in a shadow root's stylesheet matches elements of
that tree only, so Preflight adopted inside a root resets the root's own elements and nothing of
the page. It reaches outside the tree in one place, its `html, :host` rule, which gives the host
element a line height, a font and the rest of that rule; the host element is the widget's own.
The components rely on Preflight's element resets: without them a ghost button keeps the
browser's grey fill and padding, a select trigger the browser's black ink, and a dialog's title
its heading margin (measured, below).

A shadow root has two more problems. A theme is a set of attribute selectors on an element
(`[data-brix-theme='graphite']`, and `[data-brix-theme='graphite'].dark` or
`.dark [data-brix-theme='graphite']` for dark), and the host element is reached through `:host`
and nothing else. And Tailwind registers its own custom properties with `@property`, which a
utility relies on for the initial values (a ring or a shadow composes several of them into one
`box-shadow`). A registration in a shadow root's stylesheet is ignored, so there the ring and the
shadow draw wrong.

## Decision

- **The entry is split.** `index.css` is three imports: `tailwindcss`, then `wiring.css`, then
  `base.css`. `wiring.css` is everything that is not Tailwind's entry and not a page rule: the
  `@theme inline` aliases, `tw-animate-css`, the variants, the density and control-size rules,
  the dark variant and `font-heading`. It is an export, `@noix-dev/brix-tokens/wiring.css`.
  `base.css` holds the `*` edge and outline rule and the `body` rule, and is private. An existing
  consumer gets the same CSS: the playground's built stylesheets were byte-identical before and
  after the split.
- **A shadow root takes the ordinary entry, Preflight included, with `shadow.css` beside it:**

  ```css
  @import '@noix-dev/brix-tokens/shadow.css';
  @import '@noix-dev/brix-tokens';
  @import '@noix-dev/brix-tokens/themes/graphite.css';
  @import '@noix-dev/brix-vue/styles.css';
  ```

  Tailwind's entry states the layer order, and `base.css`'s `*` rule gives the edge and outline
  colour inside the root; its `body` rule matches nothing there.

- **A document page someone else owns goes without Preflight**: the layer statement Tailwind's
  full entry would have declared, Tailwind's theme and utilities in their layers, the wiring, a
  theme and the component stylesheet. This is for utilities and tokens on that page. The
  components are not promised to look right there, because they rely on Preflight, and the edge
  colour on every element is the consumer's own rule to write. The wiring and the layer statement
  are the entry `packages/tokens/tests/wiring.test.ts` compiles.
- **Inside a shadow root, an inner wrapper carries the appearance.** One element inside the root
  carries `data-brix-theme`, the `dark` class and the density, control-size and content-width
  attributes, and takes `bg-background text-foreground font-sans`. Every theme selector, accent
  set, density rule and `dark:` utility matches there unchanged, because they are all written on
  an element or its descendants. No theme file has a `:host` selector, and none was added.
- **The widget writes the wrapper's attributes itself.** The appearance helpers in core write to
  `document.documentElement`, which a shadow tree's selectors do not see.
- **`shadow.css` gives a shadow root what the registrations would have.** An export,
  `@noix-dev/brix-tokens/shadow.css`, for a shadow root only. It declares every property
  Tailwind registers, with the values Tailwind's own fallback block writes, on
  `:host, *, ::before, ::after, ::backdrop` in `@layer properties`, and nothing else: no layer
  statement and no base rule. It needs no compiler. `packages/tokens/tests/shadow-css.test.ts`
  compiles every class the installed Tailwind knows and fails when a property is missing, stale
  or at another value, and compiles the shadow-root entry with `shadow.css` imported first and
  last: both give the layers `properties, theme, base, components, utilities`.
- **Overlays use the portal target (ADR 0030)**: an element inside the wrapper, or `null` (in
  place). A selector string is looked up in the document and does not find an element inside a
  shadow root. Portalled to the document's body, an overlay leaves the shadow root and its
  stylesheet.
- **The tarball proof builds both** (section 12 of `scripts/tarball-proof.sh`): a custom element
  installed from the tarballs, with an open shadow root that adopts one stylesheet built from the
  shadow-root entry, the wrapper, a portal target in the wrapper, a button, a dialog and a select;
  and a document page in the same build that links the document entry. It asserts on each
  stylesheet's text, because the proof has no browser: Preflight and the `:host` properties block
  in the first, no Preflight and no bare type selector in the second.

### Changed: the shadow root takes Preflight (owner, 2026-12-11)

The first form of this decision kept Preflight out of the shadow root too: the root's entry was
the document entry with `shadow.css` first, and `shadow.css` carried its own layer statement and
restated the base rule's edge and outline colours. A browser look after the slice (Chromium, the
proof's custom element, a dark wrapper) showed what that costs. Without any reset the dialog's
ghost close button kept the browser's fill `rgb(239, 239, 239)`, Arial and padding `1px 6px`; the
select trigger's ink was `rgb(0, 0, 0)` on the dark fill; the dialog's `h2` kept a 14.94px margin.
With Tailwind's Preflight adopted inside the root the close button was transparent with no
padding, the trigger's ink `rgb(233, 236, 238)`, the `h2`'s margin 0, and all three took the
wrapper's font. The host page's `h1`, `button` and `body` read the same before and after; the
host element took a 24px line height and the default font family from Preflight's
`html, :host` rule. So the owner gave the shadow root Preflight, and `shadow.css` lost its layer
statement and its base layer.

**Why `:host` is acceptable in both places.** `shadow.css` declares custom properties named
`--tw-*` on `:host`, and Preflight's `html, :host` rule gives the host element its line height
and font. Both reach only the host element, which is the widget's own element in the page: the
widget's author places it and owns its box. Nothing of the page around it is restyled. A host
page that wants the host element to take its own line height or font sets them on the element
from outside, where its own rules win over `:host` by the cascade; not checked in a browser.

### Refused: `:host` twins of every theme selector

The alternative was to give every theme and accent-set selector a `:host` twin
(`:host([data-brix-theme='graphite'])`, and the dark preludes and the accent combinations again),
so the host element could carry the theme. It doubles every theme file and every consumer's own
theme, it makes `theme:check` walk a second selector shape in every theme and mode, and a theme
that forgot one twin would draw unthemed inside a shadow root with nothing to say so (invariant
1's silent failure, one level out). The wrapper costs one element and asks nothing of a theme.

## Consequence

- No theme file changed, and `theme:check` reads the same selectors it did.
- The layer order is Tailwind's entry's. `shadow.css` states none, and the suite measured the
  shadow-root entry with `shadow.css` imported first and imported last: both give
  `properties, theme, base, components, utilities`. The docs say "first", because that is the
  form the proof builds.
- A document page without Preflight needs the wiring alone, not `shadow.css`: there the
  registrations count. It gets no `--border` edge colour on every element unless it writes that
  rule itself. In a document a host's own `dark` class on an ancestor turns the widget dark,
  because the `dark` variant matches descendants of `.dark` and every theme's dark rule has a
  `.dark [data-brix-theme=…]` prelude.
- A font is loaded by the host document. `fonts.css` is one `@import url(…)`, and a constructed
  stylesheet's `replaceSync` drops `@import` rules. Not checked in a browser: the proof and the
  browser look used graphite, which names system families.
- Checked by hand in Chromium, on the proof's build inside a host page with its own `h1`,
  paragraph and button: the host page kept its own look, the wrapper followed light and dark, a
  dialog and a select opened inside the root, styled, and the ring and the shadow drew (and drew
  `none` with the `@layer properties` rule deleted). A third look, on the shipped recipe in a dark
  wrapper, saw the same, with the dialog's close button, title and the select trigger drawn
  without the browser's control styles. The modal dialog reached the host page's `body` while
  open; that is in `docs/residuals.md` for the owner.
- Not promised: the stylesheet's size (the proof prints both and gates neither: the shadow root's
  is 181,941 bytes and 26,514 gzipped today, the document page's 173,958 and 25,123); any browser
  but Chromium; the React package inside a shadow root, which has not been checked; a closed
  shadow root; a host page with its own Tailwind; two widgets on one page; accent sets, density
  and control size on the wrapper; the components on the document recipe.

### Amended by 0044 (2026-12-20)

Three of the points under "Not promised" are now checked by the proof (section 12a), on built text
and in jsdom rather than in a browser: the size, held to a ceiling for one widget; two widgets on
one page; and a host page that runs its own Tailwind. A host page may restyle a widget through four
custom properties that `./host.css` maps to roles, and a fifth, the accent, through `applyAccent`.
The modal's reach into the page is recorded there as the modal's purpose. ADR 0044 has the
figures and what still needs a browser.

## If this turns out wrong

If a host needs the theme on the host element itself, the `:host` twins are additive: each theme
file gains its twins and `theme:check` a second shape, and the wrapper keeps working beside them.
If Preflight's `html, :host` rule turns out to matter to a host, a reset scoped to the tree inside
the root (Preflight without `:host`) can replace it in the shadow-root entry. If `shadow.css`
drifts from a Tailwind release, its suite fails until the file is restated; if a Tailwind release
stops registering properties, the file is dead weight and can go. If the split entry turns out to
have been the wrong cut, `wiring.css` is an export and stays one, and `index.css` can import
whatever it needs around it.
