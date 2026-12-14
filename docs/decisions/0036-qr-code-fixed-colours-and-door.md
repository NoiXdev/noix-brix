# 0036 — The QR code draws two fixed colours; its generator is an optional peer behind a door

Amends [0014](0014-subpath-exports-for-optional-peers.md) (one door more in each package) and
makes one recorded exception to invariant 3 of `CLAUDE.md` (a component names roles, never a raw
colour).

## Context

A setup flow shows a code a phone scans: a sign-in app reading a key, a device reading a link.
The part has to draw a QR code that a camera reads in every theme and both modes, and the
repository had no encoder. An encoder is not small: byte and mode segmentation, Reed-Solomon
error correction, version selection and masking, roughly a thousand lines with their own
conformance tests.

Two things about a scanner decide the look. It reads dark modules on a light ground, and many
cannot read the inverse, so a code that followed the mode would be unreadable in dark mode on
exactly the phones that matter. And it needs a quiet zone, four modules of light ground round the
code, or it does not find the code at all.

## Decision

**Two fixed colours.** The modules are `#0E1117` and the plate `#FFFFFF`, in every theme and both
modes: 18.90:1, which no theme can move. They are not roles, because a role is a name every theme
binds to its own value, and these must not follow a theme. They live as two private constants in
`qr-code/qrClasses.ts` in each package, each with a comment saying why, and the class strings
write them literally so Tailwind compiles them, in that file and nowhere else (the plate, its
skeleton, the message on the plate and the visually hidden loading sentence on it, which takes
the module ink so that a contrast walk does not read it in the page's ink on the plate). They are
not in `contract.json`, so `theme:check` does not see them; `portability.test.ts` in both packages
holds the exception narrow instead: no component outside `qr-code/` writes a hex colour anywhere
inside an arbitrary value (`bg-[#…]`, a `color-mix()` in one), as an SVG `fill` or `stroke` however
it is bound, in a `style` value as a string or an object, or as an object's colour property, and
`qr-code/` writes exactly these two (the plate's skeleton is a `color-mix()` of the same two). The
suite runs that matcher over a sample of each shape, so its width is pinned. The one other hex
value in a component, the code editor's lint glyph, is a mask whose colour is read as alpha only,
and is taken out of that rule by its exact string, once.

**The plate is the quiet zone.** The part is a plate of the given outer size (`128`, `160` or
`200` CSS pixels), rounded at the theme's radius, with a card's `ring-1 ring-foreground/10`
hairline, which is what bounds a white plate on a light page whose own ground is white too. On a
dark page the plate itself is the edge. The code sits inside it with at least four modules of
white on every side.

**The module is whole CSS pixels.** With `n` modules a side, the module is
`floor(size / (n + 8))` pixels and what is left goes to the quiet zone, split evenly, so no module
edge falls between pixels on a 1x or a 2x screen; the svg draws one path of horizontal runs with
`shape-rendering="crispEdges"`. A code that needs a module under 2 pixels at its size is **too
long**: under that, phone cameras fail in practice. At 128 that admits 53 modules, version 9. The
approved mockup rounded to a device pixel instead; reading the device pixel ratio while rendering
breaks a server render, and whole CSS pixels are whole device pixels at 1x and 2x. At 1.5x a
module edge can still fall between device pixels, which `crispEdges` snaps.

**The generator is `uqr`, an optional peer, behind a door.** `@noix-dev/brix-vue/qr-code` and
`@noix-dev/brix-react/qr-code` export `QrCode` and nothing else, and neither barrel names the
family. `uqr` is declared at `^0.1.3` in `peerDependencies`, `peerDependenciesMeta`
(`optional: true`) and `devDependencies` of both packages, as `cropperjs` is. One private module
of the family, `qr-code/loadGenerator.ts`, names it, and only through `import()`: an application
that imports the door and draws no code fetches no generator chunk, and a server render draws the
loading state, because Vue loads in `onMounted` and React in an effect. A rejected import is not
kept, so a part mounted after a failed fetch tries again.

**The family calls one function.** It calls `encode(value, { ecc: level, border: 0 })` and reads
its `data`, a square matrix of booleans, and nothing else of the library. `uqr` throws a
`RangeError` when the value does not fit version 40 at the level, and the part tells too long
from failed **by the error's type, never its message**: a message is not an API. Any other error,
and a rejected import, is failed.

**An empty value is loading, and a code that cannot be drawn is told to no one.** While `value`
is `''` the part draws its loading state, so a caller still fetching the value renders the part at
once and the plate does not jump when the value arrives. Too long and failed draw a glyph and a
sentence from the label contract in place of the code, and carry it on the root's `data-state`
(`loading`, `drawn`, `too-long`, `failed`), but there is no live region and no event, as
`EmptyState` has none. A live region would speak in every setup dialog that opens on a value it
cannot draw, in the family's words rather than the flow's; the caller knows what the code was for
and announces in its own words if it must. And the part has nothing for a handler to repair: too
long follows from the `value`, `level` and `size` the caller gave, and a failed import is retried
by the next mount, not by the mounted part.

## Consequence

The two colours are the only raw colours a component draws, and the rule that admits them names
them. A theme cannot make the code unreadable, and a theme cannot restyle it either; the
`placeholder="themed"` ground is the one part of the family drawn in roles, until there is a code.

The door costs a consumer who draws a code one install, and costs nobody else anything: the proof
installs the packages without `uqr`, builds against both barrels, and fails on any module of the
family or the library in the graph.

## If this turns out wrong

`uqr` is 0.x, and `^0.1.3` admits patches only, so a minor release is not taken by accident. If a
release breaks the matrix or the error, or the package is abandoned, the way out is narrow because
the family calls one function for one boolean matrix: a replacement generator, or a vendored copy
of the MIT encoder it derives from, changes no public API and no test of the drawing, only
`loadGenerator.ts` and the peer entry. Until that lands, a consumer pins `uqr` to the last release
that worked: they installed it themselves, so the exact version is theirs to choose within the
range. A release that throws where it did not shows as the failed state rather than a broken page;
one that returns a wrong matrix draws a code no camera reads, and no test here would notice,
because the family's suites compare the drawing with the library's own matrix, never with a
decoded scan.

If the fixed colours turn out wrong for a product (a brand that wants a coloured code), the answer
is a second, explicit prop with its own contrast floor, never a role: a role would let a theme draw
a code nobody can scan. If a caller does need to hear that a code could not be drawn, an event or
an announcement can be added beside the `data-state` the part already writes without changing
anything that exists; taking one away later could not be done that way, which is why neither ships
first.
