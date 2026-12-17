# 0038 — The presence family cuts its faces out with a CSS mask in the class string

Builds on [0002](0002-ship-source-not-a-build.md) (the packages ship source and the consumer's
Tailwind compiles the classes) and on the parity rule that each package restates its class strings
token for token.

## Context

The approved presence page (`docs/design/stage-9-presence.html`, P1 B) cuts the face out round its
badge, so a gap of the avatar's own ground parts the badge from the face on any surface, and cuts
each face of a stack out round the next one. The usual way to draw that gap is a ring in the
surface's colour round the badge. A ring has to name the surface, and an avatar cannot know it:
the page, a card, a navigation column, a hovered row's tint and a popover are all real hosts. A ring
in the wrong colour is a visible halo.

Three ways to draw a real cut were weighed:

- an SVG `<mask>` or `clipPath` per face, which needs an id per instance (a server and a client
  must agree on it) and markup no class string can restate;
- a stylesheet rule in `styles.css`, which ships to every consumer whether or not they draw an
  avatar, and which `parity:check` does not read;
- a CSS `mask` with a `radial-gradient()`, written as an arbitrary property in the class string.

## Decision

**The cut is a `[mask:radial-gradient(…)]` utility on the face**, transparent inside the badge's
radius plus the gap and opaque half a pixel further out, one constant per size in
`presenceClasses.ts`. The stack's cut is the same shape centred on the next face. Each has an
`rtl:` twin, because the badge sits at the end of the face and the next face of a stack follows in
reading order. The badge carries no ring, and no constant names a surface.

The whole look stays a class string, so the React package restates it token for token and
`parity:check` holds the two equal; nothing is added to `styles.css`, and no id is drawn.

## Consequences

- The class strings write the unprefixed `mask` only. A production build through
  `@tailwindcss/vite` adds `-webkit-mask` beside it (measured, `docs/residuals.md`); a development
  build does not, so a browser that needs the prefix draws the face uncut there.
- The gap shows the host's ground, so the badge is read against that ground, which the contract
  measures for the grounds it can spell. What the gap parts the badge from (the face's gradient or a
  picture) is not measurable (`docs/residuals.md`, "Presence: what the contract cannot spell").
- A mask clips everything the face draws, the picture included; the badge is a sibling of the face
  and is not clipped.

## If it turns out wrong

If a browser the consumers support draws the mask wrong, the fallback is to write the prefixed
property beside each mask in both packages (eight constants and their twins), which `parity:check`
holds as it holds the rest. Moving to an SVG mask would change the markup of every face in both
packages and the server output, and would need its own decision.
