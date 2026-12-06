# 0022 — The parts `DataTable` is built from are public, and nothing is kept private beneath them

Follows the note beside `DialogSurface` (`components/dialog/index.ts`), which made the same move
for the dialog's surface.

## Context

`DataTable` draws one shape: one level of grouping, and no group without rows. The parts it is
made of were sealed: the family's `index.ts` exported `DataTable`, `defaultVisibleKeys` and three
types, so a table of another shape (two grouping levels, a group that has no rows) could not be
assembled from the pieces, and a consumer who needed one copied the modules out of the package
and stopped tracking it (GitHub issue 2).

## Decision

Fourteen names become public, ten at the start and four with row selection (below), from `data-table/index.ts` and the barrel: the components
`SortableHead`, `ExpandCaret`, `ColumnMenu`, `TableLoadingRow` and `TableProgressRow`; the
functions `nextSort` and `isRowActivationTarget`; and the three pinned-cell class strings,
renamed on the way out from `PINNED`, `PINNED_WASH` and `PINNED_HOVER_WASH` to `PINNED_CELL`,
`PINNED_CELL_WASH` and `PINNED_CELL_HOVER_WASH`. The old names were too general for a barrel; the
constants are renamed in the source and not aliased, since nothing outside the package ever
held them. The old name survives in [0018](0018-stacking-order.md) as history, with a pointer here.
Row selection (2026-12-06) added four more on the same terms, which makes fourteen: the
selection arithmetic `headSelection`, `withRowSelected` and `withPageSelected` (with its type
`SelectionKey`), and `PINNED_CELL_SELECTED_WASH`; with them `isRowActivationTarget` also leaves
alone a click in any element carrying `data-selection-cell`, the cell that holds a row's box.

- **`DataTable` composes exactly these and keeps nothing private beneath them.** A part that
  `DataTable` needed and the public set lacked would be a part a hand-built table could not match,
  and the family would drift into two shapes again.
- **Each part's docblock is its contract:** its props, events and slots, and what the caller owes
  for it to work outside a `DataTable`. The couplings that are easy to miss are the
  attributes `data-actions-cell` and `data-selection-cell`: `isRowActivationTarget` leaves a click
  in any element carrying either alone, `DataTable` writes them on its trailing cell and on a
  row's box cell, and a hand-built table writes them itself.
- **Each is tested alone, inside a plain `Table`** (`data-table/parts.test.ts`), so the promise
  that it needs nothing from `DataTable` is pinned and not read off the code.
- **No sealed composition now.** A `DataTableSurface`-shaped component, with slots for the
  grouping, would have to be designed from one known case. The parts do not prevent one: it can
  be added on top later without taking any of them back.
- The playground's data-table page carries a table built by hand, with two grouping levels and a
  group with no rows, from `Table` and these parts alone. It goes through the contrast walk and
  is the acceptance test of the decision.

## Consequence

Fourteen names are API. Renaming one, or changing what an event carries (`cycle` carries the column's
own `key`; `choose` carries a whole sort), is a breaking change, and so is dropping the
`data-actions-cell` or `data-selection-cell` attribute from what `isRowActivationTarget` reads. The `data-testid`s these
parts write (`sortable-head-button`, `data-table-loading`, `data-table-progress` and the rest) are
part of what a consumer's own tests may hold on to. The React port of this family has to match the
fourteen names.

## If this turns out wrong

If hand-built tables all want the same grouping, that is the case for a composition on top of the
parts, and it costs nothing to the fourteen. If a part turns out to need something only `DataTable`
provides, the fix is in the part, with a case, and not an exception in the docblock. If the
fourteen names are too many to promise, the cost of taking some back is a major version: they are in
the barrel, and consumers will have imported them.
