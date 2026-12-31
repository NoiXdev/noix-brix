/**
 * The class strings of `SearchSelect`'s option panel, one constant per part, which the families
 * that draw the same panel (the multi-select, the tag input's suggestions) import from here. The
 * other component package holds the same strings in its own copy of this module, and
 * `pnpm parity:check` reads them where they are used. They live in a component directory rather
 * than in `lib/` on purpose: the parity check reads component directories only.
 */

/** The panel: fixed to the viewport, so no scrolling ancestor clips it, on the popover layer. */
export const OPTION_PANEL =
    'fixed z-50 overflow-hidden rounded-md border border-border bg-popover shadow-lg';

/** The scrolling list inside the panel. */
export const OPTION_LIST = 'max-h-56 overflow-auto p-1';

/** Every row, at rest, with its hover wash. */
export const OPTION_ROW = 'cursor-pointer rounded px-2 py-1.5 text-sm hover:bg-muted';

/** A row with a description or a hint, so its parts can follow the row's state. */
export const OPTION_ROW_PARTS = 'group/option';

/**
 * A row with a mark (a colour dot or a glyph) before its label, at the mockup's 9px gap. It comes
 * after the hint's class, so its gap is the one kept.
 */
export const OPTION_ROW_MARKED = 'flex items-start gap-[9px]';

/**
 * A row's colour dot: 10px, round, drawn in the caller's colour, with the colour swatch's
 * `--foreground/15` edge so a pale colour still has one. That edge is decoration, recorded and
 * not raised (1.40-1.55 against the popover); the label carries the meaning. Set 5px down so it
 * centres on the first line.
 */
export const OPTION_MARK_DOT = 'mt-[5px] size-2.5 shrink-0 rounded-full ring-1 ring-foreground/15';

/**
 * A row's glyph, 16px, in the description's inks: muted at rest, `--foreground` on the chosen and
 * the hovered row, `--accent-foreground` on the highlighted one, so it is covered by the pairs the
 * description is (5.49 at worst at rest, where a glyph needs 3).
 */
export const OPTION_MARK_GLYPH =
    'mt-0.5 shrink-0 text-muted-foreground group-hover/option:text-foreground group-aria-selected/option:text-foreground group-data-active/option:text-accent-foreground';

/**
 * The ancestors of a flat match's path, and the hidden "… / " before a row deeper than the indent
 * goes: the description's inks, so the last segment, in the row's own ink, is what stands out.
 */
export const OPTION_PATH =
    'text-muted-foreground group-hover/option:text-foreground group-aria-selected/option:text-foreground group-data-active/option:text-accent-foreground';

/** A row with a hint, which sits at the row's end. */
export const OPTION_ROW_HINTED = 'flex items-start justify-between gap-4';

/** The chosen row of a single select. */
export const OPTION_ROW_CHOSEN = 'bg-muted font-semibold';

/** A disabled row of a single select, faded whole. */
export const OPTION_ROW_DISABLED = 'cursor-not-allowed opacity-50';

/**
 * The highlighted row. The wash alone is 1.1-1.3:1 against the list, too faint to be the only
 * sign of where the keyboard is, so the highlighted entry also takes the focus colour, inset
 * because an outset ring clips at the list's edge.
 */
export const OPTION_ROW_ACTIVE = 'bg-accent text-accent-foreground ring-2 ring-ring ring-inset';

/** The label's block in a row with a description or a hint. */
export const OPTION_LABEL = 'min-w-0 flex-1';

/**
 * The second line. Muted on the resting row (`--muted-foreground` on `--popover`, a gated pair).
 * A chosen row, and a hovered row that is not the active one, is `--muted`, where the muted ink
 * read 4.34 in kingfisher light (5.05 since that theme's ink moved on 2026-12-25), so it takes
 * `--foreground` there. The active row takes the
 * row's own `--accent-foreground`: on `--accent` when the keyboard put it there, but on `--muted`
 * when the pointer did, because `hover:bg-muted` outranks `bg-accent` and the pointer makes the
 * row it moves over the active one. That pairing is not a gated entry; by hand it reads 12.18 at
 * worst, graphite dark.
 */
export const OPTION_DESCRIPTION =
    'block truncate text-xs text-muted-foreground group-hover/option:text-foreground group-aria-selected/option:text-foreground group-data-active/option:text-accent-foreground';

/** The short text at a row's end, in the description's inks. */
export const OPTION_HINT =
    'shrink-0 text-[11px] text-muted-foreground group-hover/option:text-foreground group-aria-selected/option:text-foreground group-data-active/option:text-accent-foreground';

/** A group's heading. */
export const OPTION_GROUP = 'px-2 pt-2 pb-1 text-xs font-semibold text-muted-foreground';

/** The line drawn in place of the rows while the caller fetches options. */
export const OPTION_LOADING = 'px-2 py-1.5 text-xs text-muted-foreground';

/** The line drawn when nothing matches. */
export const OPTION_EMPTY = 'px-2 py-1.5 text-xs text-muted-foreground';

/**
 * The quick-create row. `--primary-on-wash` is the role that means ink on a wash, which is what
 * this row draws: measured over a 5% wash of `--primary` on `--popover` it is 5.40-10.94 in the
 * six theme/mode pairs, and 5.03-9.80 on the 10% wash the highlight uses. The panel's own
 * instrument cannot see this row, because it is only drawn while the list is open, so it is
 * outside the walk, which is why the figures are here.
 *
 * `border-primary/35` is a **deviation from the control-state recipe**'s no-halved-edges rule,
 * named as one in CLAUDE.md's recipe section, and it stays: measured against the row's own wash
 * it is 1.69-2.53:1 (1.65-1.99 on the 10% highlight wash, 1.81-2.80 against the popover beyond
 * the row), under the 3:1 an edge needs. It is decoration on a row whose *text* carries the state
 * at 5.40-10.94:1, and it is dashed, which is the shape cue. Nothing here depends on it being
 * seen; an edge that did would be at full strength.
 */
export const OPTION_CREATE =
    'm-1 flex cursor-pointer items-center gap-2 rounded border border-dashed border-primary/35 bg-primary/5 px-2.5 py-2 text-sm font-medium text-primary-on-wash';

/** The quick-create row while highlighted. */
export const OPTION_CREATE_ACTIVE = 'bg-primary/10 ring-2 ring-ring ring-inset';

/**
 * The rule above the action rows: the menu separator's hairline, running to the panel's edge
 * (`-mx-1` cancels the list's `p-1`). `--border` is decoration here (1.2 to 1.5 against the
 * panel); the rows below it say what they are in their own ink.
 */
export const OPTION_ACTION_RULE = 'bg-border -mx-1 my-1 h-px';

/**
 * An action row: a row's shape and hover wash, its glyph and label in one line, in
 * `--primary-on-wash` at weight 500 so it reads as something to do rather than one more entry.
 * At rest that ink is plain on `--popover` (5.79 at worst, noix light); under the pointer while
 * the highlight is elsewhere it is on the row's `--muted` (5.32 at worst, noix light); both are
 * gated pairs. Highlighted it takes `OPTION_ROW_ACTIVE`, whose `--accent-foreground` replaces the
 * ink through `cn`, and reads as a highlighted option does.
 */
export const OPTION_ACTION =
    'flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm font-medium text-primary-on-wash hover:bg-muted';

/** An action row's glyph, 16px, in the row's ink. */
export const OPTION_ACTION_GLYPH = 'size-4 shrink-0';

/**
 * The line under the scrolling options that says more match than are listed (`moreText`), parted
 * by the search row's hairline. Its words start where a row's do: the list's 4px and a row's 8px.
 * `--muted-foreground` on the panel's `--popover` is the resting second line's gated pair.
 */
export const OPTION_MORE =
    'border-t border-border px-3 py-1.5 text-xs text-muted-foreground wrap-break-word';

/** The action rows' own list while the more line stands above them, parted from it the same way. */
export const OPTION_ACTIONS_BELOW = 'border-t border-border';
