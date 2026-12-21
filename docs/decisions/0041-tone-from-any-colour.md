# 0041 — A tone from any colour, derived at run time by the tokens package

Builds on [0033](0033-runtime-accent.md) (an accent from one colour, derived at run time by the
tokens package), whose lightness search this reuses.

## Context

A consumer's own tone has been the names of two custom properties, `{ wash: '--x', ink:
'--x-on-wash' }`, which the consumer declares in a stylesheet and measures with the exported theme
check. An application that lets a person pick a colour per category (the workshop's job
categories, stored as hex values) has no stylesheet for those colours: they are data. It draws the
colour inline and guesses an ink, and a pale yellow then reads 1.21:1 on its own wash in light and
a near-black 1.00:1 in dark. A pair that was not two custom property names was dropped without a
word, which hid the mistake.

## Decision

The approved page (`docs/design/stage-12-custom-tones.html`, 2026-12-18, every recommendation):

- **Derive** (option A). `@noix-dev/brix-tokens/tone` reads a colour (hex, `rgb()`, `oklch()`,
  `oklab()`), brings one outside sRGB into it by reducing chroma (lightness and hue kept), and
  returns its wash (the colour, drawn at 10%, never moved), and per mode an ink that reads 4.5:1
  on the 10% wash and a mark (a dot, the calendar's start edge) that reads 3:1 against each ground
  and against the wash over it. Both are the colour moved in OKLCH lightness only, by the accent's
  own search (`src/lightness.ts`, private, shared by `./accent` and `./tone`). A colour that
  already reads is not moved.
- **The grounds** are the page, a card, a popover, `--muted` and `--sidebar` of all three shipped
  themes at once (`toneGrounds()`), one result per mode, so no document is read and nothing is
  re-run on a theme switch; a theme of one's own passes its grounds.
- **The shape** is an object, `tone: { colour }`, or a tone derived ahead (`DerivedTone`), never a
  bare string, which would share a type with the tone names.
- **The mark is derived** too: the colour as its own dot reads 1.25:1 on a light page for the pale
  yellow and 1.00:1 on a dark one for the near-black.
- **A colour outside sRGB is mapped** and said once in development, not refused.
- **Every rejected tone warns** once per family and value in development, the consumer pair
  included, and nothing is printed in production.
- **`StatusDot` keeps its five semantic tones**: its tone names a state and prints that state's word.

And the plan's settled decisions:

1. **`CustomTone` keeps its meaning** (`{ wash, ink }`), because `Timeline` takes it and would
   accept a colour it draws as nothing. A new type, `ColourTone = { colour } | DerivedTone`'s
   drawn shape, is exported from both component barrels, and `Badge`, `Chip` and `CalendarEvent`
   take `StateTone | CustomTone | ColourTone`. What a caller writes is the page's API.
2. **Shape order**: a derived tone (an object with `light` and `dark` objects) first, then the pair
   (an object with `ink`), then `{ colour }`. A derived tone is drawn as given once each of its five
   drawn values is `#rrggbb`; any other value refuses the whole tone, because it would go into an
   inline style and into server output. It is not measured again.
3. **`DerivedTone.chroma`** (`{ given, drawn }`) is present when `mapped`, so the development
   message can say how far chroma was reduced without the component packages reading the colour.
4. **Warnings** carry the page's wording, prefixed `[brix] <Family>:`, and say what is drawn
   instead. A string tone that names no tone warns too; `null` and `undefined` never do. A toggle
   chip ignores every tone without a warning.
5. **A cache** of 256 colours per component package, module state, the same on a server and in a
   browser, the colour used least recently dropped first. The warnings already said are held to
   the same bound. A lightness outside 0..1 is clamped and recorded as `lightness`, beside
   `chroma`, so the message never calls a clamped lightness kept.
6. **The calendar's start edge gains a dark half**, `--brix-tone-edge-dark`, which every tone path
   writes: a state tone and the neutral fallback the same role twice, a pair its wash twice, a
   colour its light and dark mark.
7. **A dot's inline style is keyed on the part having one** (`custom` or `colour`), not on the
   name `custom`, so a state tone's dot still carries no `style` attribute.

## Consequence

- **The derivation is the measurement.** A consumer's colour is in no theme, so no `contract.json`
  entry can hold it. `toneFromColour` runs the gate's maths (`./contrast`) at run time and returns
  every reading; a consumer holds them in their own test, and a theme of one's own passes its
  grounds. Over a 4,096-colour grid of sRGB every colour reaches both floors in both modes
  (`tests/tone-grid.test.ts`).
- **The component barrels now reach the tokens package at run time**, through `Badge`, `Chip` and
  `lib/toneColour.ts`. `./tone` imports neither the contract nor the accent
  (`tests/tone-graph.test.ts`), so the barrel carries the colour maths and the shipped grounds and
  nothing else of it. The tarball proof opens `./tone` and draws a colour badge from both barrels.
- **The near-black's and the blue's washes are invisible in dark** (1.00 to 1.03 against
  every dark ground): a bar of those colours is drawn there by its ink and its edge alone. The wash is
  decoration; raising its share would change every tone.
- **The calendar's inset focus ring on a colour's wash over a card is under 3:1 in noix light**
  for some colours, as it is for the four semantic washes: it travels with the owner's ring
  decision (CLAUDE.md, `docs/residuals.md`).
- The tokens package's functions are not in the generated functions reference, so the user docs
  describe the tone by hand, as they do the accent.

## If this turns out wrong

If a consumer finds a colour moved further than they want, they pass a `DerivedTone` of their own,
derived for the grounds they draw on, or a pair of their own custom properties, which is unchanged.
If the union of three themes' grounds moves an ink too far for a theme a consumer does not ship,
`toneFromColour(colour, { grounds })` derives for that theme alone. If the cache or the warnings
cost too much, both are private to `lib/toneColour.ts` in each package and can change without an
API change.

## Amendment (2026-12-22): the status dot takes a colour tone

The decision above kept `StatusDot` on its five semantic tones, because its tone named a state and
printed that state's word. A consumer draws a dot in the colour stored for a thing (a category, a
bay) in a list or a legend, where there is no state to say, so the status dot now takes a colour
tone too, `{ colour }` or a `DerivedTone`, in both packages, through `lib/toneColour.ts` like the
other families (its development messages are prefixed `[brix] StatusDot:`).

- **A colour says no state word.** The labelled item prints its label alone, a `bare` dot is
  named by its label, and a `decorative` dot is as before. `label` is required in every form but
  `decorative`: by the type in React, by a development warning in Vue, whose props cannot type the
  union. `state` is ignored in Vue and not taken by the React type.
- **The dot is the calendar's colour dot**, the derived mark at full strength, always filled. A
  colour the maths refuses draws the unknown state's hollow ring with the colour tone's words.
- **No contract entry**, as for every colour tone: the derived readings are the consumer's.

It costs a wider React props union: a caller who spreads a `Partial<StatusDotProps>` casts it. If a
colour dot turns out to need a state after all, the caller draws the semantic tone beside it in
words, or a badge.
