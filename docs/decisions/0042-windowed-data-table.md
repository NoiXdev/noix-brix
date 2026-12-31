# 0042 — A long flat data table draws only the rows in view, with no library

## Context

A data table drew every row it was given. A list of thousands of rows (a parts catalogue of
20,000, say) put every row, every cell and every row menu's trigger in the document at once, and
the page grew slow to open, to scroll and to sort. Paging is the usual answer and stays the
answer for most lists, but some lists are read by scrolling, and are loaded a page at a time as
the reader nears the end.

## Decision

`DataTable` takes `virtual`, in both packages, and with it draws only the rows in view:

- **No dependency.** The window is a few lines of arithmetic in core (`dataTable/virtual.ts`):
  the rows in view and eight beyond each edge, the rows that must stay drawn wherever they are,
  the spacer heights between them, the scroll position that brings a row into view, and how many
  rows a page key moves. A windowing library would bring its own row model, its own measuring and
  its own keyboard, all of which the table already has.
- **Spacer rows, not a transform.** The rows that are not drawn are two `aria-hidden` rows of the
  right height, one before and one after, so the drawn rows stay ordinary rows of one table: the
  header, the column widths, the pinned actions cell, the selection wash and the menus are what
  they were.
- **The table's own box scrolls.** The box the table already draws scrolls on both axes, at most
  `virtualHeight` tall (`'min(70vh, 40rem)'`), so the window needs no ancestor to measure.
- **One measured row height.** Every row is as tall as the first one drawn, measured and followed
  through every density and the touch size. A windowed table draws one line per row.
- **Frozen widths.** The automatic layout sizes columns from the rows that are drawn, so they would
  reflow while scrolling. The widths the first window draws are held (`table-fixed`), and measured
  again when the visible columns, the box's width or the row height change.
- **Kept rows.** The tab stop, the row whose menu is open, a row a key is moving to and the row
  that holds focus stay drawn wherever the scroll is.
- **`virtual` only** for what a long list needs and a short one does not: a Shift-press range on
  the boxes, Ctrl/Cmd+A on a row, and `PageUp`/`PageDown`. A table without `virtual` renders,
  listens and measures exactly as before, server markup included.
- **Flat tables only.** Groups, a tree (`parentKey` without `treeFlat`) and expanded panels draw
  every row, with one warning in development; the cards draw every card, silently.
- **The end of the list** is `endReached` (`onEndReached`): emitted once near the end until the
  number of rows changes or the window leaves the end, never while `loading` or `loadingMore`.
  `loadingMore` draws the loading row after the last row in any table.

A flush windowed table's header sticks to the top of the box on the opaque wash the pinned actions
head already draws (layer 10, ADR 0018). The non-flush header does not stick: it has no opaque
fill to stick on, and a new look waits for a mockup.

## Consequences

- A long list scrolls with a few dozen rows in the document whatever its length, and loads more
  without paging. The server and the first render draw the first 30 rows.
- While it draws rows, the table carries `aria-rowcount` (the header, the rows or `rowCount`, the
  loading row and the footer) and each drawn row its `aria-rowindex`, so a screen reader can say
  where a row sits. A loading or an empty table carries neither.
- The browser's find-in-page finds only the drawn rows, and a reader cannot select text across
  rows that are not drawn.
- What only a browser can show (the sticky header in three engines, drift, the height cap) is in
  `docs/residuals.md`, "Windowed data table".

## What it costs if it turns out wrong

Rows of mixed heights (a cell that wraps to two lines in a one-line table) drift: the window is
placed by the measured height, so a row taller than it pushes the rows below out of place and the
spacers stop adding up. If lists with rows of their own heights turn out to matter, measuring each
drawn row and keeping an estimate for the rest is the next step, and a library behind a door of
its own (ADR 0014) is the step after that. Both stay behind the same prop: `virtual` names what a
caller asks for, not how it is done.

## Amendment, 2026-12-31: a windowed tile grid, group headings included

`TileGrid` (#290) takes the same `virtual`, `virtualHeight`, `rowCount` and `endReached`, and draws
its group headings inside the window, which this decision left out of the table.

- **Lines, not rows.** The unit is a line: the tiles side by side, or a group's heading. Core's
  `tileLines` cuts the groups into lines for the drawn number of columns (`tileColumns`: the least
  tile width, the gap and the box's width), and `tileWindow` places every group by its number of
  lines and draws those in view. It walks the groups, never the tiles. The table keeps its own
  window, unchanged: it knows one row height.
- **Two measured heights**, a line of tiles and a heading, each taken from the first one drawn.
  Tiles are equally tall by construction: one picture ratio for the grid, a title of one line, and a
  second line that keeps its place on every tile when it is given at all.
- **A drawn tile's heading is always drawn**, so its row group has its name, wherever the scroll is.
- **The stop, a tile with an open menu and a tile a key is moving to stay drawn**, as the table's.
- **No frozen widths.** The columns are equal shares of the box, so nothing reflows with what is
  drawn. A changed number of columns keeps the scroll offset, not the tile that was at the top
  (`docs/residuals.md`, "Tile grid").
- The table still draws every row with groups. Its automatic layout and its mixed parts are other
  questions than the tiles', and nothing here answers them.

It costs the same if it is wrong: tiles of mixed heights drift. A caller's `title` or `secondary`
that draws more than one line is the way to get there, and both docblocks say one line.
