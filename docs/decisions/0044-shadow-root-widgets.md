# 0044 — A widget in a shadow root: a size ceiling, four host properties, and what crosses the root

Builds on [0032](0032-shadow-root-wrapper.md) (inside a shadow root, an inner wrapper carries the
theme), [0030](0030-portal-target.md) (an overlay is drawn where the portal target says) and
[0033](0033-runtime-accent.md) (an accent from one colour, derived at run time).

## Context

ADR 0032 made the components work inside a shadow root and listed what it did not promise. An
application that ships embeddable custom elements, which other people put on pages they own,
meets three of those points at once: the size of what it ships, two of its elements (or another
team's) on one page, and a host page that runs its own Tailwind. Such a host also wants to restyle
the element from outside, through custom properties set on it, as it would a third-party widget's.

## Decision

### The size is measured and held to two ceilings, in the proof

Section 12a of `scripts/tarball-proof.sh` builds one custom element from the tarballs, with
graphite, `host.css`, a `Button`, a `Dialog` and a `Select`, from a single entry. It gzips each
JavaScript chunk the build writes but the one that holds the stylesheet string (gzip's default
level 6, `-n`, so no file name in the header, as a server sends it), sums them, and fails above
108,000 bytes; it gzips the stylesheet string the root adopts and fails above 48,000 (42,000
until 2026-12-27, below). The two are apart so that the stylesheet's growth spends one ceiling,
not both. Measured on 2026-12-20:

| part                                          | bytes, gzipped |
| --------------------------------------------- | -------------: |
| the entry chunk (Vue, the engine, the parts)  |         90,801 |
| the two tooltip chunks it loads with import() |  1,670 + 1,485 |
| **JavaScript, held to 108,000**               |     **93,956** |
| the chunk holding the stylesheet string       |         37,325 |
| the stylesheet string itself (269,597 bytes)  |     **37,060** |

The ceilings are about 15% and 13% over. The stylesheet's is the one that will trip first: it
grows with every family the catalogue gains, because `styles.css`'s `@source` compiles all of them
whichever a widget draws. It was 26,514 bytes gzipped on 2026-12-11 and 37,060 on 2026-12-20,
about 10.5 KB in nine days of slices. On 2026-12-27 stage 25's chart kinds took it to 42,256
(309,816 bytes raw), 256 over, with the JavaScript at 96,580; the owner raised the stylesheet's
ceiling to 48,000 and left narrowing what a widget compiles to a later piece of work. A ceiling
that is reached is measured again and either raised on purpose, in the section's comment, with
the measurement and the date, or met by narrowing what the widget compiles (below, and "If this turns out wrong").

**The ceiling gates a release, not a pull request.** `pnpm proof` runs in `release.yml` and
`publish.yml`, not in `ci.yml`, for the reason `release.yml` gives (it installs and builds a dozen
applications). Gating it per pull request means adding the proof, or this section, to `ci.yml`;
that is the owner's decision and the workflows are unchanged.

**What the number says about a widget's budget.** A widget built this way starts at about 131 KB
gzipped, its JavaScript and its stylesheet's chunk together, more than twice what a budget of
60 KB allows. Of that, the stylesheet is 37 KB and
cannot shrink while `styles.css` names every family; the rest is Vue's runtime, the overlay
engine and its positioning library, `tailwind-merge` and the three families. Two ways down were
measured and are not the recipe:

- Naming the used families' directories with `@source` in place of `styles.css` took the same
  element's stylesheet to about 21 KB gzipped (139,549 bytes raw), and it compiled the three
  families' witnesses. Refused: the directories are not in the `exports` map, the three draw four
  more families (the tooltip, the spinner, the icon, the confirm dialog) whose sources had to be
  named too, and a missing `@source` fails silently (invariant 8). A consumer may do it
  at their own risk; nothing here holds it.
- `__VUE_OPTIONS_API__: false` saved about 1.6 KB of JavaScript. Left at the default.

**The host's accent carries its slice of the contract, not the contract.** `applyAccent` measures
what it derives against the contract's entries, and `./accent` used to import `contract.json`
(176 KB) for them, through `accent.ts` and the private `readings.ts`. Measured on the second
element, gzipped with `-n`: an entry of 111,379 bytes with the accent against 75,656 without,
35,723 for the accent. It now imports `accentEntries.json`, a private file in the tokens package
that holds the optional roles and the 31 pairs and 60 indicators that name a role the
accent derives (outright, through an optional role's fallback, or in one mode's override), each
with its place in the contract and without the `why` and `recorded` fields it never reads.
`readings.ts` holds no contract data any more; the theme check reads `contract.json` itself.
`pnpm accent:entries` writes the slice, and a tokens suite (`accent-entries-slice.test.ts`, which
`theme:check` runs) derives it again from the contract and the roles `accentRoles` returns, and
walks the accent's imports to hold that `contract.json` is not among them, so a contract change
that leaves the slice behind fails before a release. The same entry is 92,503 bytes with the
accent now, so the accent costs 16,847. Most of what remains is the `site` text of the kept
entries, which the report copies and its suite holds. A widget whose host colour is known at build
time can run `accentCss` in its build and ship the string instead.

### Two elements on one page are two builds, and each keeps to its root

The proof's second element, `<parts-shelf>`, is built on its own, so its Vue and its engine are a
second copy: kingfisher, the host's accent, German wording from a catalogue slice through
`createUiLabels` and `createUiLanguage('de')`. The proof checks, on the built text: each element's
stylesheet holds its own theme and not the other's; every rule that names `:host` declares custom
properties and Preflight's text settings only (`-webkit-text-size-adjust`, `tab-size`,
`line-height`, the font settings, the tap highlight, `color-scheme`), so neither element gets a
box, a position or a stacking context from inside; and in jsdom, both elements mount, each root
carries its own theme, nothing is drawn in the page or added to its head, and each element's
dialog close control is in its own wording. The label, language and portal target providers are
per Vue application, so a second application on the page neither sees nor overrides them; the
`Symbol.for` keys (invariant 7) are shared, which is harmless across applications.

**Registered properties.** A shadow root's own `@property` rules are ignored, which is why
`shadow.css` exists. A document's registrations, though, apply to every element, shadow trees
included, so a host page that runs Tailwind registers its `--tw-*` properties for the widget too.
The proof reads every registration the host page's build makes and requires `shadow.css` to declare
the same initial value (`initial` where the registration gives none; a zero length is compared
without its unit). A host on another Tailwind release whose registration changes a property's
syntax could make a value `shadow.css` declares invalid there.

**The stacking layers** (ADR 0018) compare across elements only while the host element is no
stacking context. The proof holds that nothing inside makes it one; a host page that gives the
element `isolation`, a `transform`, a `z-index` with a position, or `contain`, keeps the element's
overlays under whatever the page stacks above the element.

### A host page with its own Tailwind 4

The proof's host page compiles its own Tailwind (`source(none)`, its own `@theme`, a bare `button`
rule, a `*` rule setting `--primary` and `--background`, `dark` and `lang="fr"` on its root). Its
one stylesheet holds no brix attribute, property or role utility, which says nothing about brix:
that build never sees a brix stylesheet, so the proof keeps the grep as a sanity line on its own
fixture. What the widgets could write to the page at run time, the jsdom run reads: the page's head
unchanged and no sheet added to the document. In the other direction:

- A selector of the page does not match inside a root. A custom property set on the element or
  above it does inherit in; the theme declares its roles on the wrapper, which beats an inherited
  value, so the page's `--primary` changes nothing.
- The page's `dark` class does not reach a theme's dark rule: `.dark [data-brix-theme=…]` inside
  the root matches ancestors in the same tree only. The element's mode is its wrapper's.
- Inherited properties do cross: Preflight's `html, :host` rule and the utilities on the element
  that takes `bg-background text-foreground font-sans` (the wrapper, or the `data-brix-host`
  element with `host.css`) set the font, the line height and the ink, but `letter-spacing`, `word-spacing`, `text-transform`,
  `text-align`, `cursor` and `visibility` come from the page unless the widget sets them on its
  wrapper. Not checked in a browser.
- An element without a language provider formats in the page's `<html lang>` (`pageLanguage.ts`).
- `rem` is the page's: every Tailwind size inside the root resolves against the page's `html`
  font size, so a page that sets `html { font-size: 62.5% }` shrinks the whole element.
- A rule of the page that matches the element itself (`*`, or its tag name) beats every rule
  inside that names `:host`, whatever their layers, because the outer context wins the cascade
  first. Inside the bench's built stylesheet 133 custom properties are declared only under
  `:host`: 63 are Tailwind's `--tw-*` initial values, which `shadow.css` declares on every element
  inside too, and 70 are Tailwind's theme variables (`--spacing`, the `--text-*` sizes, the font
  weights, the leading, a few radii and palette colours), which a page rule on the element can
  replace for the whole widget. And a custom property the components read that nothing inside
  declares inherits from the page outright: of those the optional info roles (`--info`,
  `--info-foreground`, `--info-on-wash`) are the ones a page could set by accident. The four
  `--brix-*` properties are the promised surface; these others are reachable and not promised.
  Counted by reading the built text; their effect is not checked in a browser.

### Dialogs stay in the root; a modal still reaches the page, as a modal does

With the portal target inside the root, the proof's jsdom run finds the dialog drawn in that target
and nowhere else. While it is open the engine does what a modal does to the page it sits on: the
body gets `overflow: hidden`, `pointer-events: none` and, where the page has a scrollbar, a
`padding-right` of its width, which the page's `html` element also gets as `--scrollbar-width`; and every
other child of the body gets `aria-hidden="true"`, the element holding the dialog not. After
Escape the body and its children read exactly as before. These are the modal's purpose, not a
leak, so nothing is changed; a widget that must not lock the host's page draws a popover panel
instead of a dialog, because the dialog has no non-modal form.

**Two modals at once from two builds are not promised.** Each copy of the engine keeps its own
focus scope stack, so neither knows the other's dialog is open. In jsdom the run ended in a stack
overflow, which reads, from the engine's code, as the two pulling focus from each other; it was
not looked at in a browser. The second dialog's trigger is under the first's
scrim, so a person cannot open it; a widget that opens its dialog by itself (a timer, a message)
can. The engine's body lock is per copy too, and a lock taken by one copy and released by the other
in the crossed order was not measured, because the run could not reach it.

### Four host properties, mapped by `host.css`, and the accent through `applyAccent`

`@noix-dev/brix-tokens/host.css`, a new export, for a shadow root only:

| the host sets    | the roles inside                                            |
| ---------------- | ----------------------------------------------------------- |
| `--brix-radius`  | `--radius` (so the four radii derived from it)              |
| `--brix-font`    | `--font-sans`, `--font-heading`                             |
| `--brix-surface` | `--background`, `--card`, `--popover`                       |
| `--brix-text`    | `--foreground`, `--card-foreground`, `--popover-foreground` |
| `--brix-accent`  | read by the widget, handed to `applyAccent` (ADR 0033)      |

A property set on the element inherits in, but a theme's declaration on the wrapper beats it, and
a role cannot be declared as a `var()` of itself. So the file copies each mapped role on
`[data-brix-theme]` under a second name (`--brix-theme-background: var(--background)`, resolved
there, invariant 2), and declares the role again on `[data-brix-host]:not([data-brix-theme])`, an
element inside the wrapper, as `var(--brix-surface, var(--brix-theme-background))`. An unset
property gives the theme's own value, in either mode. The element with `data-brix-host` takes
`bg-background text-foreground font-sans` and holds the portal target, and the wrapper keeps the
theme, the mode class, the densities and the control size. The two attributes never sit on one
element, where a role and its copy would refer to each other and both would be invalid; the
`:not()` makes such an element keep its theme and ignore the host's properties instead. The two
rules declare different properties on different elements, so the file's order against a theme's
does not matter.

The accent is not mapped in CSS: its ink on a wash, its ring and its foreground are derived from
the colour, and a stylesheet cannot derive them. The widget reads `--brix-accent` from its element
and calls `applyAccent` on the theme wrapper, which writes its sheet into the root and returns the
report. The report measures against the grounds it is given, the theme's by default; where the host
also sets `--brix-surface`, the widget passes that surface as the background, the card and the
popover of both modes, and where it sets `--brix-text`, that ink as the grounds' `--foreground`, as
the proof's second element does; the proof holds the report's reading of the ring against
`--background` to the ring's figure on the host's surface. The colour maths reads hex, `rgb()`,
`oklch()` and `oklab()` only, and `applyAccent` throws on a name, `hsl()` or a translucent value,
so the widget catches the throw, keeps the theme's accent and still mounts. The surface and the ink
carry no mode, so a host sets the two together or neither: a surface alone under a dark widget
puts the theme's dark-mode ink, which is light, on the host's colour.

`tests/host-css.test.ts` holds the map: the copies and the declarations as above, four public
properties, contract roles only, no `:host`, and no role of a shipped theme written as a `var()` of
a mapped role it does not map too (a theme that wrote `--muted: var(--card)` fails it, because that
role would keep the theme's card under an override).

**The contract and `theme:check` are unchanged.** No theme binds these properties, so nothing new
is measured. A host that sets a surface or a text colour sets pairings no entry measures (the
muted ink, the borders and the washes keep the theme's values over its surface), and they are the
host's to measure, as a consumer's own tone is: `@noix-dev/brix-tokens/contrast` for a pair,
`accentRoles` with the host's grounds for an accent, `toneFromColour(colour, { grounds })` for a
tone. The overrides carry no mode.

### Refused

- **Accent as a CSS property mapped straight to `--primary` and its family.** It would ship an
  ink on a wash, a ring and a foreground that nothing measured, which ADR 0033 exists to avoid.
- **More properties** (the muted ink, the border, the ring, a second surface). The issue asks for
  five; every one more is one more pairing a host must measure, and a host that needs the whole
  palette writes a theme.
- **The theme on the host element** (`:host` twins of every theme selector): refused in ADR 0032
  for the same reasons.

## Consequence

- One new export, `./host.css`, opened by the proof; no theme, no contract entry and no component
  changed. One new private file, `accentEntries.json`, written by `pnpm accent:entries`; a change to
  the contract now also regenerates it, or `theme:check` fails.
- The proof grows by one install and three builds, and runs jsdom from the repository's own dev
  dependencies (the Vue package's), with nothing downloaded for it.
- jsdom has no `adoptedStyleSheets`: the widgets set it as a plain array, so the proof shows that
  `applyAccent` wrote its sheet to the root's list and nothing to the page's head, not that a
  browser adopted it.
- Not established, and needing a browser (none of ADR 0044 has been looked at in one): that a host property reaches a role and draws (jsdom does
  not cascade); the accent's sheet drawing inside the root; how the two elements and the host page
  look; focus and the focus ring inside a dialog in a root; the two-modal focus war; the host
  page's inherited text properties, its `rem` and a rule of its own on the element (`--spacing`);
  the host's `dark` class leaving the elements light; the stacking of two elements'
  overlays against the page; any browser but Chromium for anything 0032 saw; the React package in a
  shadow root, which neither ADR checked.

## If this turns out wrong

If a ceiling trips often, the stylesheet's growth is the cause, and the answer is a per-family
`@source` the package itself declares and holds (an export per family's sources, checked as the
witnesses are), not a higher ceiling every week. If a host needs a property this table lacks, it is
added to `host.css` with its copy and to its suite, and the five-property promise becomes six. If
the two-copies focus war matters, the fix is in the engine (a focus scope that sees another copy's)
or one shared runtime for every widget on a page, not in a component.
