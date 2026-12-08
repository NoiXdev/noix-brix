# 0014 — A second door for the families that carry a library

## Context

`@noix-dev/brix-vue` exports exactly `.`, `./styles.css` and `./package.json`, and the root barrel
re-exports every component. That was right while no component needed a third-party library.
Seven families coming in the next wave do: a rich-text editor, a code editor, an image
cropper, a charting library, and a date library behind the three date pickers. The intent is
that a consumer who never renders an editor never installs one, so each library is an
_optional_ peer dependency.

That cannot work behind a single barrel. A bundler resolves every import in `index.ts`
whether or not the consumer renders the component, so a consumer without the optional peer
installed would get a failed build for a component they never used. An optional peer would be
a build failure, not an absent component.

## Decision

A family that carries an optional peer, or statically imports a family that does, leaves the
root barrel and gets its own subpath, `@noix-dev/brix-vue/<family>`. Nine do (seven carry a peer; two,
`image-upload` and `comment-composer`, are behind a door for what they IMPORT). Re-derived from
`packages/vue/package.json`'s `exports` map rather than counted up from the number written here
before:

- `rich-editor`
- `code-editor`
- `image-crop-dialog`
- `image-upload`: it carries no library of its own, but it statically imports `image-crop-dialog`,
  so a consumer reaching it through the barrel would pull the optional peer in anyway (the
  rule at the end of the Consequence section; the owner's decision, 2026-11-27)
- `chart`
- `date-picker`
- `date-range-picker`
- `date-time-picker`
- `comment-composer`: the second of the import-only kind, and the same rule as `image-upload` one
  step further out — it carries no library, and it does not import a library-bearing family's
  library either. It statically imports `rich-editor`, whose own optional peers are three tiptap
  packages. Proven rather than argued: exporting it from `src/index.ts` on purpose reddens
  `pnpm proof` with "the root barrel reaches an editor family or one of the eight editor
  packages", naming the `rich-editor` module ids (measured 2026-12-02). Its two siblings,
  `CommentMessage` and `CommentThread`, reach no library and stay in the barrel — the
  `FileUpload` half of the same pattern.

The date library is three subpaths rather than one because it is reached through the
calendar panel, which the range and date-time pickers import from the single-date one. Making
it "optional" as a single family would mean a consumer could have no date field at all, which
is not a trade anyone is offering.

The 48 families that neither carry an optional peer nor import a family that does keep the
barrel (57 in the catalogue, less the nine doors — re-derived, not carried forward), so
`import { Button } from '@noix-dev/brix-vue'` is unchanged. The pattern is not new: `@noix-dev/brix-core`
ships `./appearance` beside `.`, and `@noix-dev/brix-tokens` ships `./contrast`.

Two alternatives were rejected:

- **`defineAsyncComponent` behind the barrel.** It moves the failure from build time to run
  time. A consumer would meet the missing library in front of a user rather than in CI.
- **Hard dependencies on all five libraries.** This is the "a dependency per component"
  anti-goal verbatim: someone installing the package for a checkbox must not thereby install
  a charting library, a cropper and two editors.

## Consequence

As each such family lands, the `exports` map grows by one entry, and "`src/index.ts`
is the only door" in `CLAUDE.md` invariant 9 stops being true for them. A
component's import path will then depend on whether it carries a library, which a consumer
has to know, so a family that carries one must ship that fact with it: its subpath named in
its own header comment and in the user-facing docs. A family that later gains an optional peer must move behind
a subpath, which changes its import path and is a breaking change for its consumers; so the
list is closed on purpose and grows only by amending this decision. Each subpath needs its
peer declared in `peerDependenciesMeta` as optional, and a component that statically imports a
subpath family lives behind a subpath itself, because the barrel is what forces the bundler to
resolve the peer (the owner's decision of 2026-11-27, which added `image-upload` on that ground).

## If this turns out wrong

If the split proves a nuisance for consumers, the barrel can re-export the nine families
again, but only by making their libraries hard dependencies or by accepting build failures,
since the barrel is exactly what forces the bundler to resolve them. What is cheap is the
subpaths themselves: they can be added one at a time and removed by pointing them at the
same files. What is not cheap is the import path. Every consumer who has written
`@noix-dev/brix-vue/chart` would have to change it, so treat the nine names as public API from the
first release that carries them. The cost of being wrong in the other direction, keeping one
door, is paid by every consumer at once: all five libraries installed, or a build that breaks
on a component they never rendered.

## Measured afterwards (2026-11-27)

A correction of fact, not a change of decision; the decision, its status and the list of seven
stood as written when this note was made, and the list became eight by an amendment the same day.

While writing the tarball proof for the three date families, both claims this decision argues
from were measured for them, and neither holds.

- **"A consumer who never renders a date field never installs the library."** `reka-ui`
  (2.11.0 as this repository resolves it) lists `@internationalized/date` as a direct
  dependency, and `@noix-dev/brix-vue` depends on `reka-ui`, so the library is in every consumer's
  tree either way.
- **"A barrel that reached the library would fail a consumer's build."** Measured by exporting
  `DatePicker` from the barrel on purpose and building an application that declares nothing but
  the three packages and `vue`: the package manager links the library beside `@noix-dev/brix-vue`
  (reka's copy satisfies the optional peer), so the build resolved and compiled
  `CalendarPanel.vue` with its import of the library (820 and 823 modules transformed in two runs) and failed only
  when the proof's own check, run at `buildEnd`, reported it. Tree-shaking made it worse: with
  the regression in place, an application that used only `Button` built green and its bundle
  held no trace of it.

What the split still buys for the three date families is smaller than the decision says: a
declared peer contract (a consumer who renders a date field is told to depend on the library
themselves, rather than relying on `reka-ui` carrying it), and an invariant a machine can hold,
which `scripts/tarball-proof.sh` now does by checking that no module of `@noix-dev/brix-vue` imports the
library, on the module graph, because neither the install, nor the build, nor the bundle can see
it.

- **"A barrel that reached the cropper would fail a consumer's build"** (measured 2026-11-27,
  the cropper slice). `image-crop-dialog` was exported from the barrel on purpose and the
  proof run: it did **not** fail at the install, which holds, because the optional peer is
  installed by nobody and was asserted absent from the bare application's tree. It failed only
  at the proof's module-graph check, which saw the family in the graph. So the second half
  of the original argument, that an absent optional peer is a build failure, is false for the
  cropper exactly as it was for the date library: the build resolves the missing import to a
  virtual optional-peer module and carries on.

For `rich-editor`, `code-editor` and `chart` the original argument is untouched, but that is
reasoning and not a measurement: the nine direct dependencies of `reka-ui` 2.11.0 were read
and none is an editor or chart library, but the libraries those families will use are not
chosen yet, so nothing could be built against them.

Whether the three date subpaths stay is open and the owner's call.

## Amendment (2026-12-08): the React package takes the same doors

The React package follows this decision under the same subpath names:
`@noix-dev/brix-react/<family>` for every family that carries an optional peer or statically
imports a family that does. It starts with the cropper pair. `ImageCropDialog` ships as
`@noix-dev/brix-react/image-crop-dialog` and carries `cropperjs` (`^2.3.1`), declared in
`devDependencies`, in `peerDependencies` and as optional in `peerDependenciesMeta`, the same
three places and the same range as in `packages/vue/package.json`. `ImageUpload` ships as
`@noix-dev/brix-react/image-upload` for the reason the Vue one does: it imports the dialog
relatively and no library of its own. Neither family, nor any name of theirs, is in the React
barrel, and `packages/react/src/entry.test.ts` pins both the barrel's keys and each door.

Which React families are doors is read from `packages/react/package.json`'s `exports` map,
never from a count written here. The other families behind a Vue door are not ported yet; each
takes its Vue door's name when it is, so a consumer who moves between the two packages changes
the package name and nothing else. The nine names above remain the Vue package's list.

The proof holds the invariant for both packages. The React application, with `cropperjs`
installed, renders both doors and asserts that the bundle carries each family and the library.
A bare React application, the same manifest without `cropperjs`, imports `Button` from the
barrel and proves two things separately, as the Vue one does: the install (no `cropperjs` and
no `@cropper/*` package present, and the build passes) and the module graph (neither cropper
family, nor the library, nor the stand-in Vite puts in place of an absent optional peer is in
it). The graph is the half that catches a regression. Measured by exporting `ImageCropDialog`
from the React barrel on purpose: the build with the graph check taken out still passed, its
bundle was byte for byte the clean one, and only the graph check failed, naming the family's
modules and the optional-peer stand-in. This is what the cropper measurement above found for
the Vue barrel.

`pnpm api` follows the doors: the React program is rooted at the barrel and at every
`.ts`/`.tsx` target of the exports map, so a door family's `react.importPath` names its subpath
and `react.peers` lists the optional peers its module graph reaches, through a sibling door as
well (`image-upload` lists `cropperjs`).
