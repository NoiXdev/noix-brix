# 0026 — The React calendar is built on React Aria's hooks

## Context

The three Vue date families share one calendar, `CalendarPanel.vue`, and draw its grid on
`reka-ui`'s calendar: the six-week grid, the roving tab stop and the arrow, Enter, Space and page
keys. Everything else in the panel the Vue family draws itself (the month and year selects, the
names, the two-month titles, the range marks, the today ring, the footer). The implementation spec
sent the React calendar to "a library built on `@internationalized/date`", and ADR 0023 says in so
many words that it does not decide the calendar, because `radix-ui` has none.

Three ways were on the table: build the grid and its keyboard by hand, take React Aria's hooks, or
take another calendar library. **The owner chose React Aria's hooks (decision recorded
2026-12-08)**, and the date doors slice ported `date-picker`, `date-range-picker` and
`date-time-picker` on them. A second behaviour library, with its own install weight and its own
wording, is a decision of its own, which is why it has this record rather than an amendment of
ADR 0023.

What was measured before the choice (registry, `npm view`, re-run on 2026-12-09):

- `@react-aria/calendar` and `@react-stately/calendar` (3.10.1) are shims of 21,081 and 20,074
  bytes unpacked that depend on `react-aria ^3.48.0` and `react-stately ^3.46.0`: the hooks live in
  the two large packages now, so the scoped set is not smaller, only one more range.
- `react-aria` 3.54.0 accepts React 19 as a peer, depends on `react-stately` at exactly `3.52.0`
  and on `@internationalized/date ^3.12.4`, the Vue package's range character for character. Its
  `exports` pattern `./*` serves `react-aria/useCalendar` and `react-aria/I18nProvider`;
  `react-stately` 3.52.0 serves `react-stately/useCalendarState` the same way.
- `radix-ui` does not bring `@internationalized/date`, so a React consumer has none of the three
  libraries unless they install them, where every Vue consumer has the date library through
  `reka-ui` (ADR 0014's note "Measured afterwards").

## Decision

**Three packages, each an optional peer of `@noix-dev/brix-react`:** `react-aria` `^3.54.0`,
`react-stately` `^3.52.0` and `@internationalized/date` `^3.12.4`, declared in `devDependencies`,
`peerDependencies` and as optional in `peerDependenciesMeta`, never in `dependencies`. The family is
behind the Vue package's three doors under their Vue names (ADR 0014's amendment of 2026-12-09).

**One file imports them.** `packages/react/src/components/date-picker/CalendarPanel.tsx` imports
the two hook packages by subpath only (`react-aria/useCalendar`, `react-aria/I18nProvider`,
`react-stately/useCalendarState`) and the date library by its root; `CalendarDate` appears in no
other file. Dates stay `'YYYY-MM-DD'` strings at every edge of the panel.
`packages/react/src/entry.test.ts` holds the import rule for the three date directories: in
`components/date-picker/` only `CalendarPanel.tsx` names one of the libraries, and it names the
hook packages by subpath only; the range and the date-and-time directories name none. It also keeps
the doors out of the barrel's source, and `pnpm proof` checks that the barrel's module graph
reaches none of the libraries. Nothing holds the `CalendarDate` rule or the strings at the edges:
both are read from the code.

**The hooks replace exactly what `reka-ui` supplies, and nothing else.** As shipped:

| Vue behaviour (reka unless marked brix)      | React                                                                                   |
| -------------------------------------------- | --------------------------------------------------------------------------------------- |
| grid of fixed six weeks, one or two months   | hook (`weeksInMonth: 6`, `visibleDuration`)                                             |
| roving tab stop, focus follows the keyboard  | hook                                                                                    |
| arrows, Enter, Space, plain PageUp/PageDown  | hook                                                                                    |
| Home, End, Shift with a page key             | family: one capture-phase handler on the panel root                                     |
| days outside `min`/`max` disabled            | hook (`minValue`, `maxValue`), and the family writes native `disabled`                  |
| the calendar's name: label and month(s)      | family, written over the hook's in the Vue wording; each month's grid named by the hook |
| previous and next                            | family buttons calling `focusPreviousPage` and `focusNextPage`, named from the contract |
| neighbouring-month days pickable by pointer  | family: a second, hook-free cell                                                        |
| a day's accessible name                      | family: the long date (weekday, day, month, year), written over the hook's              |
| month and year selects, names, titles (brix) | family, the Vue code                                                                    |
| blank cells in the two-month view (brix)     | family, the Vue code                                                                    |
| range marks and all range logic (brix)       | family; the state holds `null`                                                          |
| today ring, `aria-current` (brix)            | family                                                                                  |
| unavailable dates                            | not offered in Vue; `isDateUnavailable` is not passed                                   |

The state is given `firstDayOfWeek: 'mon'`, `weeksInMonth: 6`, `pageBehavior: 'single'`,
`selectionAlignment: 'start'` and a `defaultFocusedValue` taken from the Vue file's own
`initialView()`; the focused date is the view, which the selects read and set.

**The wording is the label contract's, never the library's.** The previous and next buttons are the
family's own (`datePrevMonth`, `dateNextMonth`; the hook's `prevButtonProps` and `nextButtonProps`
are not used), the calendar's name is `dateCalendar` followed by the month or months in the Vue
engine's wording ("November - Dezember 2026", where the hook writes the library's word for "to"),
and a day's name is the plain long date in the document language, with none of the hook's words.
The one thing left in the library's wording is what it announces on its own, below.

Six rulings settled where the hooks left a choice, as shipped:

- **The range hooks are not used.** The range picker passes `useCalendarState` `value: null` and
  takes `onChange` as the pick, as the Vue panel gives reka `null`. React Aria's range state adds a
  hover preview and a drag, and cancels its anchor on Escape, which contradicts the family's own
  rule that closing after a start commits the start alone. The draft, the commit and that rule are
  the family's in both packages.
- **Always the Gregorian calendar** (`createCalendar` returns a `GregorianCalendar`): the values are
  ISO strings and the year list counts Gregorian years, so a document language whose default
  calendar is another one must not change what a pick emits.
- **Monday first, whatever the language:** `firstDayOfWeek: 'mon'` on the state and the grid, and
  the weekday names from the Vue file's own `Intl` code, not from the hook's `weekDays`. (Stage 3:
  Monday is now the default of a `weekStart` the field passes in, resolved in the panel file from
  `@internationalized/date`'s data for `'locale'`; the names are still the panel's own.)
- **Days of a neighbouring month stay pickable by pointer in the one-month view**, as in Vue
  (probed against the Vue family: a press on 26 October in a November grid reports it). The state
  disables those days, so they are drawn by a second cell without the hook, out of the tab order
  (`tabIndex={-1}`) and with a press of its own that reports a day inside the bounds.
- **Home, End and Shift with PageUp or PageDown are the Vue panel's** (probed): Home and End go to
  the first and last day of the **week**, where the hook goes to the ends of the month, and Shift
  does not turn a month step into a year step. One capture-phase handler on the panel root acts on a
  day only, so the hook never sees those keys; plain PageUp and PageDown are the hook's, which
  already match.
- **Four keyboard differences are kept**, each pinned by a case named `DIFFERENCE` in
  `CalendarPanel.test.tsx`: an arrow that would cross `min` or `max` lands on the bound, where the
  Vue panel stays put; a stored value outside the bounds opens on the nearest allowed month, where
  the Vue panel shows the stored month, and paging and the selects cannot show a month wholly
  outside the bounds either (read from the state, which keeps its focused date inside them);
  ArrowLeft and ArrowRight follow the direction of the document language, where the Vue panel is
  left-to-right unless configured; and in the two-month view, which only the range picker opens
  (from 768px wide), a key that takes focus out of the months on show moves the view by two months,
  where the Vue panel moves it by one (probed in both: ArrowLeft on 1 November shows September and
  October in React, October and November in Vue; focus lands on 31 October in both). The fourth is
  the state's own correction, which aligns the new range to the focused day's far end. The four
  come from the state and the hook, and undoing them would mean intercepting the arrows and page
  keys, which is the part of the keyboard the library is taken for.

## Consequence

**What it costs a consumer.** Rendering a date field means installing three packages. Unpacked
(`npm view <package> dist.unpackedSize`, 2026-12-09): `react-aria` 3.54.0 15,848,449 bytes,
`react-stately` 3.52.0 5,925,772 bytes, `@internationalized/date` 3.12.4 1,224,987 bytes. What
reaches a bundle is far smaller: the names `CalendarPanel.tsx` imports, bundled by esbuild 0.28.2
(minified ESM, `react` and `react-dom` external), come to 95.3 kB, 28.6 kB gzipped, by the
subpaths, and the same 95.3 kB from the package roots, so both tree-shake. 26.5 kB of it is
`react-aria`'s 34 calendar string files, which the calendar hooks import whole; the date library's
names alone come to 17.1 kB. A React consumer who renders no date field installs none of it
(`pnpm proof`'s bare React application asserts the three absent, with the whole `@internationalized`
scope).

**What it costs a reader.** The hooks announce on their own, in the library's wording and the
panel's language, with no option to turn it off (probed in jsdom). The month or months on show are
announced assertively whenever they change while focus is outside the grid: after the family's
month buttons or selects, and after a typed commit or a parent's value moves the view to another
month ("Februar 2027"; two months as "Dezember 2026 bis Januar 2027"). The selected date is
announced politely whenever the panel's selection changes while it is open ("Ausgewähltes Datum:
Dienstag, 10. November 2026"): on every day pick in `DateTimePicker`, whose panel stays open for a
time; on a day pick in `DatePicker`, seen in jsdom although that pick closes the panel; and on a
typed commit or a parent's value with the panel open, which also announces the month when the view
moves to another one. The range picker's state holds no selection, so it never announces one. Both
go through a live region React Aria adds to `document.body` and leaves there after the last
calendar is gone. The Vue panel announces neither. `docs/residuals.md` keeps both under the slice's
section.

**What it leaves on the page.** Importing a date door patches `HTMLElement.prototype.focus` and
adds capture-phase listeners to the document and the window, whether or not a calendar ever renders
(probed: after the import `focus` is the library's wrapper). It is `react-aria`'s focus-visible
tracking, which `useCalendarCell` imports and which sets itself up when its module loads
(`react-aria` 3.54.0, `dist/private/interactions/useFocusVisible.mjs`), and it is taken down only
on `beforeunload`. The wrapper calls the original; nothing was seen to break. The barrel never
loads it.

**What it costs the accessibility tree.** The roles are React Aria's: the calendar is an
`application` named by the family and each month a `grid` named by the hook, where reka names the
calendar and draws each month as an unnamed `application` table (probed in both). The names a user
hears, the days' included, are the family's.

**What replacing the library would touch.** One source file: `CalendarPanel.tsx`, whose props, test
ids, data marks and focus handle are the family's own and do not change with the engine. Beside it,
among others: the three peers in `packages/react/package.json`; the date door cases in
`packages/react/src/entry.test.ts`; in `scripts/tarball-proof.sh`, the React application's
manifest lines, the one-copy assertion, the bare application's manifest edits and absence loop, the
three library witnesses and the graph pattern; the install lines in `packages/react/README.md` and
`docs/usage.md`; the three door families' docblocks, which name the peers; the door tables of the
user documentation; and the cases in `CalendarPanel.test.tsx` that name a ruling or a difference
above.

## If this turns out wrong

If React Aria's hooks drift from what the panel needs, or the install weight is judged too high,
the panel can be rebuilt on another engine or by hand behind the same props: nothing outside
`CalendarPanel.tsx` reaches the library, and the two other date families import the panel, not
the hooks. What would be lost is what the library is taken for, the grid's roving focus and its
keyboard, which would then be this repository's code and suites. The peers are public: a consumer
has installed the three packages, so dropping or replacing one changes their install line, and
that is a breaking change of the doors as much as an import path is (ADR 0014). If the wording of
the live announcements is judged unacceptable before then, the only lever for the month is focus
(the hook announces it only while focus is outside the grid, read in its source and probed), which
the family deliberately leaves where the user put it. The selected date's follows the selection the
state holds; the range picker's state holds none, which is why that picker never makes it.
