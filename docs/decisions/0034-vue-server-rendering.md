# 0034 — The Vue barrel renders under a server and hydrates without a warning

Builds on [0014](0014-subpath-exports-for-optional-peers.md) (a family that carries a library is
behind a door) and [0030](0030-portal-target.md) (an overlay is drawn where the portal target says).

Amended on 2026-12-12: a framework's server build is exercised ("Amendment (2026-12-12)" below).
Amended on 2026-12-14: the QR door is a sixth covered door ("Amendment (2026-12-14)" below).

## Context

The package was written and tested for the client. An application that renders on a server and
hydrates in the browser had no promise to rely on, and the first families it tried did not hold
up: the row menu read `window` in setup, an open dialog armed a timer per render that a server
never cleared, and the families that write a date, a time, money or a time zone (the date
components, the calendar view, the money field, the time zone select, the sparkline, the timer
chip, and through core's functions the cron field, the relative time and the timeline) read
`<html lang>` while they rendered, which a server has no answer for. Others that only grouped a
number (the segmented bar, the filter check menu, the text limit counter) took the runtime's
default language and no provided one. The toast queue is module state, so on a server it
would be shared by every request the process serves.

## Decision

- **Every family in the barrel renders under a server and hydrates without a warning**, and so do
  the six doors that were shown clean: `calendar-view`, `date-picker`, `date-range-picker`,
  `date-time-picker`, `qr-code` and `rich-editor` (`DOORS_COVERED`; `qr-code` since the amendment
  of 2026-12-14). Every other door is client-only:
  `chart`, `chat-composer`, `code-editor`, `comment-composer`, `image-crop-dialog` and
  `image-upload` (`DOORS_CLIENT_ONLY`, with the first error each one gave). `comment-composer` is
  client-only because nothing measured it: it has no example of its own, and the `comments`
  example imports the barrel; `chat-composer` likewise, as the `chat` example imports the barrel. The crop dialog and the image field cannot even be imported where there is no
  `HTMLElement`, because the cropper library defines custom elements when it loads.
- **It is held by two suites over the usage examples**, beside the examples in
  `packages/vue/examples/` and sharing `serverHarness.ts`:
  - `server.test.ts` runs in Vitest's node environment, with no DOM global at all, and Vitest
    compiles the examples for the server there (`ssrRender`). It renders every covered example
    twice and fails on a throw, on any warning or error, on two renders that differ in their
    markup or their teleport buffers, and on a timer the renders left armed.
  - `hydrate.test.ts` runs in jsdom. For each example it hides `document`, `window`,
    `navigator`, `HTMLElement`, `matchMedia` and `localStorage`, resets the module registry,
    renders, restores the globals, resets the registry again and hydrates that markup into a
    fresh body, failing on any warning or error. The client hydrates with a `matchMedia` that
    answers as a 1280px viewport would, and the families whose markup switches on a breakpoint
    once more at 375px, because jsdom has none and would answer `false` as the server does. A
    component being hydrated starts `useBreakpoint` from the server's answer and reads the
    viewport on mount (`lib/hydrating.ts`); an ordinary client mount still reads it in setup. A
    permanent canary, a component that renders
    one word on a server and another on a client, has to produce Vue's hydration warning, so a
    suite that has stopped seeing mismatches fails.
  - Three overlays are held drawn open on the first render: a `Dialog`, a `PopoverPanel`, and a
    `ToastHost` after a toast raised on the server.
  - The lists are pinned by name: `NOT_COVERED` and `OVERLAYS_NOT_COVERED` are empty,
    `DOORS_COVERED` and `DOORS_CLIENT_ONLY` together are every door of the `exports` map, and a
    covered door runs at the barrel's strictness, so a regression fails. A client-only door
    with an example pins what each suite records for it (`'clean'`, or a piece of its first
    error), and each suite holds its own record to that: a door whose error changes or goes away
    fails, and one pinned clean in both suites fails the node suite's own check, because it
    belongs in `DOORS_COVERED`.
- **An overlay draws nothing of its panel on a server.** The overlay engine renders its portal
  after mount only, so an open `Dialog` or `PopoverPanel` emits none of its content in the
  server's markup and appears on the client once hydration is done, without a warning. A
  `ToastHost` writes only its teleport anchors.
- **The language is provided, not read from the document while rendering.** `createUiLanguage`
  (a plugin), `provideUiLanguage` (a subtree, reactive) and `useUiLanguage` (the reader), in
  `packages/vue/src/language.ts`, under `Symbol.for('noix.brix.ui-language')` for invariant 7's
  reason. A family that writes dates, times, numbers, money or time zones takes, in this order:
  its own `locale`; for the date families and the calendar view, a date defaults provider's
  `locale`; the provided language; the document's `lang`, read only once it has mounted; its own
  default. Three families that only group numbers, the segmented bar, the filter check menu and
  the text limit counter (and so the limited textarea), take their own `locale`, then the
  provided language, then the runtime's own, and never read the document's `lang`, so an
  application that provides nothing sees what it saw before. Twelve component files read the
  page's language through one private module, `lib/pageLanguage.ts`, which is the only place in
  the package's source that reads `documentElement.lang`. The language is a module of its own and
  not an option of `createUiLabels`, because labels are wording and the language also decides how
  money, numbers and zones are written.
- **A server-rendered application has to give the language**, as a prop or through the provider.
  Without one the server and the client's first render both write the family's default, and the
  document's language follows in the update after mount: no mismatch, but a first paint in the
  wrong language. Where a family's default is the runtime's own (the cron field, the relative
  time, the timeline, the calendar view, and the three number families above), a server and a
  browser whose runtimes default to different languages write different words, which hydration
  reports (read from the code, not measured).
- **`toast()` and its siblings do nothing where there is no document**
  (`packages/core/src/shell/toast.ts`), with one development warning per process. `toast.task` returns an inert handle and
  `toast.promise` still returns the work's own promise. The alternative, a queue per application,
  was a larger change for a call that has nothing to draw on a server; a toast is raised on the
  client.
- **Smaller repairs the suites found:** the row menu returns from its watcher before it touches
  `window` (`RowActionsMenu.vue`, drawn by `row-actions` and `context-menu`), and the dialog's name
  check is armed from `onMounted` and a plain watch, so a server arms no timer.

## Consequence

- The suites compile the examples in two ways: the node suite for the server, the hydration suite
  the client way, rendering from the vnodes. Neither compiles them as a framework's own server
  build does, and no framework's server build has been run against the package. The next slice
  exercises one.
- In the hydration suite's server phase the dependencies Vitest leaves external (`vue`,
  `@vueuse/core`, `reka-ui`) are not reset by the registry reset: they were evaluated once in
  jsdom, so a load-time constant of theirs still says "browser" there. jsdom's other globals
  (`Element`, `Node`, `getComputedStyle`) stay. Only the node suite evaluates everything without a
  DOM.
- No real browser hydrated anything; there is no streaming render; server and client always ran
  in one process, so in one time zone, one locale environment and one clock.
- A time zone and the clock are not provided, and some families read both while they render.
  Where a server and a browser are in different zones, or on different sides of midnight, of a
  minute or (a running timer chip in seconds) of a second, these can write different markup, which hydration reports (read from the
  code, not measured): the timer chip, whose running accessible name writes the start in the
  process's local zone, with no `timeZone` prop to give it (`docs/residuals.md`), and whose
  running time is read from the clock in setup; the cron field's preview, in the runtime's zone
  without `timeZone` and from `new Date()` without `now`; the timeline, whose days and times are
  measured from the moment it was set up without `now`, in the runtime's zone without
  `timeZone`; the relative time, on its shared clock without `now`; and the calendar view, whose
  today and now line follow the clock without `now`, in the runtime's zone without `timeZone` or
  a date defaults' zone. Giving `now` and `timeZone` where a family takes them closes it.
- The document's language is read once, after mount: a family no longer follows a later change of
  `<html lang>` on its own. An application that switches language at runtime provides a ref
  through `provideUiLanguage`.
- The chart's hydration failure is probably the harness's: chart.js fixes its frame helper when
  it loads, it first loads in the hydration suite's server phase with `window` hidden, and the
  registry reset does not reach it. Whether it hydrates cleanly in a real browser is not known, so
  it stays client-only.
- Known exceptions inside the barrel, recorded in `docs/residuals.md`: a timeline group drawn
  open on the first render takes its list id from a module counter, so two server renders differ
  (not repaired: the other id scheme it needs moves the client's markup); `start()` of
  `createSessionMonitor` and `createUpdateCheck` reads `window` and `document` and is called on
  the client; `Tabs` draws its menu mode on the client only, by design, and the server draws the
  bar.
- The toast guard is core's, so it holds for React applications too, and one React test file
  changed for it. A web worker and a consumer's node-environment unit test that call `toast()`
  now queue nothing, and a runtime without `process` gets no warning.
- React is unchanged: server rendering is not promised for `@noix-dev/brix-react`, and nothing is
  tested under it.

## If this turns out wrong

If a framework's own server build finds what the two compilations here did not, the repair goes
into the family and a case into the suites, and the promise stays. If a client-only door turns out
clean in a real browser (the chart most likely), it moves into `DOORS_COVERED` and its record
leaves `DOORS_CLIENT_ONLY`; the pin makes that a visible edit. If the toast queue is wanted on a
server after all, for a toast drawn in the server's markup, the queue becomes per application,
provided by the host, and `toast()` keeps its shape as the default queue's caller. If reading the
document's language only after mount proves too slow for a client-only application, the
provider is the cure; reading it in setup again would break hydration.

## Amendment (2026-12-12): a framework's server build is exercised

The first consequence above said no framework's server build had been run against the package.
One is now: section 13 of `scripts/tarball-proof.sh` builds a Nuxt 4.7.1 application from the
packed packages with `nuxt build`, serves it with the built server and with `nuxt dev`, and reads
the answers. On the built server's page the markup of the families named is asserted: a Button, a
Badge, a Card, a DataTable, a Breadcrumbs with a `to` link, and two of the five covered doors, a
DatePicker and a CalendarView; the Dialog and the ToastHost are on the page with no asserted
markup. German from the provided language and the label catalogue is there, and `<html>` carries
the theme and mode stored in cookies; the client-only chart, drawn inside `<ClientOnly>`, is not.
The other three covered doors are held by the package's own server suites, not by this
application. The decision does not change, and no family needed a repair.

What the application needed is in `docs/usage.md` ("Use brix from Nuxt"), and it differs from
what was assumed before it was built: `build.transpile` and `vite.optimizeDeps` were not needed
with Nuxt 4.7.1 (each removed once, and the build, the built server and `nuxt dev` passed), while
a constant `data-brix-theme` in `app.head.htmlAttrs` lost a stored theme on hydration, so the
application keeps the appearance in cookies and the server renders it.

The proof has no browser and runs in the release and publish workflows only, so it cannot fail on
hydration, on the plugin's client half or on the boot script. The slice's controller looked by
hand on 2026-12-12, in three checks in the desktop application's built-in Chromium pane at about
800px wide, on the built server and under `nuxt dev`. The first saw the defect named above; the
second and third came after the cookie repair, the third on the final plugin. That third check
saw the fallback theme without a cookie, the stored theme and dark class served and kept after
hydration, a stored `system` mode follow the emulated scheme and keep its class after a toast and
a dialog, an unknown theme fall back, the toast show, the dialog open and close on Escape, and
the `nuxt dev` console with the cookies hold no hydration warning and no error (the built
server's console held no error; a production build prints no hydration details). Safari, Firefox,
a phone width, a live scheme change, a navigation between pages, streaming and a flash before
paint were not looked at. `docs/residuals.md` ("What the Nuxt application does not check") has
the full record, the two observations only the task's implementer made, what is recorded but not
yet run (Linux runners, Node 22, the job timeout, Nuxt's floating tree), and the repair still
open: a browser in a gate.

## Amendment (2026-12-14): the QR door is a sixth covered door

The QR code arrived behind its own door, `qr-code`, and was shown clean in both server suites, so
`DOORS_COVERED` holds six doors and the decision above names it. The proof's Nuxt page does not
draw it. Of the six covered doors that page asserts two, the DatePicker and the CalendarView, as
the amendment of 2026-12-12 records; the other four, `date-range-picker`, `date-time-picker`,
`qr-code` and `rich-editor`, are held by the package's own server suites only, and that
amendment's "five" and "other three" are the counts of its own date.
