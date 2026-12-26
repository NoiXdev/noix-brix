/**
 * The class strings that make a menu look like this package's menu. The two panels
 * (`MenuContent` and `MenuSubContent`) and the four rows (`MenuItem`, `MenuSubTrigger`,
 * `MenuRadioItem` and `MenuCheckboxItem`) read their own and impose them. Two are exported
 * instead and imposed by nobody — the hint, which a family puts inside its own row content,
 * and the heading, which a family passes to `MenuLabel`'s `class`. Both are a look offered
 * rather than a rule: `MenuLabel` carries no styling of its own on purpose, so a menu whose
 * heading is not a quiet caps line can simply not take this.
 *
 * THE PANEL is `--popover` on a 1px `ring-foreground/10`, which is what `Dialog` and
 * `SelectContent` already draw. In dark the popover is *lighter* than the page in every theme,
 * so every ink figure for a row is taken against the popover, not the page. It carries no
 * enter or leave animation: an opacity animation is read by the contrast walk as a half-faded
 * surface, and reka unmounts the panel on close, so nothing is lost but the fade.
 *
 * `min-w-64` is a default floor for a label-and-hint menu, not a rule: it is in the same
 * `tailwind-merge` group as any `min-w-*` a consumer passes, so a menu of three short numbers
 * says `min-w-24` and gets it.
 *
 * THE HEIGHT CAP is `max-h-(--reka-dropdown-menu-content-available-height)`, and
 * `overflow-y-auto` is worthless without it. reka's `DropdownMenuContent` only *publishes*
 * that variable — floating-ui's `size` middleware writes `--reka-popper-available-height` onto
 * the panel's own inline style and the dropdown aliases it — and applies no height itself, so
 * a panel with no cap grows to its content and runs off the viewport. Collision handling does
 * not cover this: flip and shift move a panel, and neither can make one *shorter* than its
 * rows. The modal menu also locks body scroll, so the overflowing rows are then unreachable by
 * pointer **and** by keyboard. `SelectContent` carries the same pair for the same reason, which
 * is the model this follows.
 * In this package the engine publishes `--radix-dropdown-menu-content-available-height`, and
 * `MenuContent` and `MenuSubContent` alias the name above onto it in their own `style`.
 *
 * THE ROW. A highlighted row is the focus indicator of a menu (reka moves real focus onto it
 * and marks it `data-highlighted`), so it takes the recipe's *listbox exception*: `ring-2
 * ring-inset ring-ring`, no offset. An outset ring would clip at the panel's edge, and the
 * wash behind it (`--accent` on `--popover`) is only 1.09-1.27 against the panel, which is
 * exactly why the ring is there. The highlighted ink is `--accent-foreground` for the same
 * reason `SelectItem` takes it, and a row's quiet hint switches to it while highlighted
 * (`group/item` + `group-data-highlighted/item:`) because `--muted-foreground` on the wash is
 * 4.34 in kingfisher light, under the 4.5 an 11px hint needs (5.05 since that theme's ink moved
 * on 2026-12-25; the switch stays).
 *
 * The row's layout (`justify-between`, `whitespace-nowrap`) is the label-and-hint use, kept
 * apart from the row's look so a tickable row, which wants a tick and no hint, does not take it.
 * A sub-menu's trigger does take it: its chevron sits where a hint would.
 *
 * Disabled is the recipe's `opacity-50`, with `pointer-events-none` so a fade is not the only
 * thing saying no.
 *
 * THE DESTRUCTIVE TONE (`MenuItem`'s `tone="destructive"`) is `--destructive` on the panel at rest,
 * a gated pair (4.90 at worst, kingfisher light). It is the resting ink only: highlighted, the
 * row's own `data-highlighted:text-accent-foreground` outranks it, because `--destructive` on the
 * `--accent` wash is **4.495** in kingfisher light, under the 4.5 a 12.5px label needs (4.64 to
 * 5.75 in the other five theme/mode pairs). So a highlighted destructive row is every other
 * highlighted row: `--accent-foreground` on `--accent` (11.22 at worst, graphite dark) inside the
 * inset `--ring` (3.61 at worst, noix light), both enforced. A disabled row takes no tone: the
 * shared fade over the ordinary ink, so a disabled delete does not read as a different kind of
 * unavailable.
 */
export const menuPanelClass =
    'bg-popover text-popover-foreground ring-foreground/10 z-50 max-h-(--reka-dropdown-menu-content-available-height) min-w-64 overflow-x-hidden overflow-y-auto rounded-lg p-1 shadow-md ring-1 outline-none';

/** The look of any row: shape, ink, the highlighted wash and ring, the disabled fade. */
export const menuRowClass =
    'group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50';

/** The destructive tone's resting ink: a delete, a revoke, leaving. See the note above. */
export const menuItemDestructiveClass = 'text-destructive';

/** An action row's layout: a label and, apart from it, a hint. A consumer class can undo it. */
export const menuItemLayoutClass = 'justify-between whitespace-nowrap';

/** A tickable row's layout, radio or checkbox: the label, with room on the right for the tick. */
export const menuTickLayoutClass = 'pr-8 whitespace-nowrap';

/** The quiet text beside a row's label. */
export const menuItemHintClass =
    'text-muted-foreground group-data-highlighted/item:text-accent-foreground text-[11px]';

/**
 * The look of a section heading, for a `MenuLabel` inside a `MenuGroup`: a quiet caps line,
 * indented to the rows' own text and tighter under the heading than over it.
 *
 * It is exported because the same seven utilities were written out three times — the sort
 * head's menu and both labelled menus on the family's page, two of them on the page a
 * consumer copies from — and section headings composed from these parts are the next slice's
 * subject, which would have made it four. `menuItemHintClass` is the precedent: a look
 * exported without being imposed.
 */
export const menuLabelClass =
    'text-muted-foreground px-2.5 pt-1.5 pb-1 text-[10px] font-bold tracking-[0.1em] uppercase';
