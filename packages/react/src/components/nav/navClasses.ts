/**
 * The class strings of one navigation row, read by `NavItem` and by the group's trigger row so
 * the two cannot drift. It is also the one place to read the approved record's row values from.
 *
 * INK. A resting row is `--sidebar-foreground` on `--sidebar`; a current row is
 * `--primary-on-wash` on `--sidebar-accent`. Both pairs are gated at 4.5:1 in
 * `packages/tokens/src/contract.json` at THEME level only: a kingfisher accent set rebinds
 * `--primary-on-wash` for its subtree and the gate does not walk accent sets (see `NavSection`
 * for the figures). This module draws those role names and no fixed palette colour.
 *
 * OPACITY lives on the icon and never on the row. The contrast walk refuses a reading below
 * opacity 1, so ink under an element opacity is ink no gate measures.
 *
 * THE FOCUS RING is `ring-ring`, deliberately NOT `ring-sidebar-ring`. The tidier-looking role
 * reads 2.44 (graphite light, a hex value, so the same on both of the gate's paths) and 2.47
 * (kingfisher light, on the indicator path, which is the one a focus ring travels; the pair path
 * reads 2.48) against `--sidebar`, under the 3:1 a non-text indicator needs. `--ring` clears 3:1
 * against `--sidebar`, the column itself, in all three themes and both modes (3.90 at worst, noix
 * light). That holds for the UNFILLED row
 * only: the ring is inset, so it is painted inside the border box and its ground is the row's
 * own fill, and a hovered or current row is filled with `--sidebar-accent`, against which
 * `--ring` reads 3.61 at worst (noix light, since the owner's palette decision of 2026-12-25 moved
 * its `--ring` to `#008a9e`; it read 2.90 before). That second ground is an enforced entry too. Swapping the role
 * for `--sidebar-ring` would make the ring invisible in two themes' light mode, and no test
 * can see a colour. `--sidebar-ring` stays unused for that recorded reason.
 *
 * THE BAR marking the current row is the row's `::before`, hung 8px outside its start edge
 * (`-start-2` against the row's `px-2`), which is why the row is `relative`. A collapsed row
 * hangs it 6px out instead (see `navRowCollapsedClass`).
 *
 * THE RADIUS IS A PAIR, NOT A FIGURE: `rounded-md` on the row against `rounded-lg` on the flyout
 * panel, which is the shape `menuClasses.ts` already draws (`rounded-lg` panel, `rounded-md` rows).
 * `--radius-md` is `calc(var(--radius) - 2px)` and `--radius-lg` is `var(--radius)`, so the pair
 * draws 6/8 under graphite, **8/10 under kingfisher** and 10/12 under noix. The record draws rows
 * at 8px (`.navitem` and `.railicon`) and its panel at 10px — the kingfisher pair exactly, which is
 * the theme the record is drawn in. So the step reproduces the record's 2px relationship where the
 * record was drawn and scales it in the other two. **The cost, stated rather than buried:** under
 * graphite a row draws 6px where the record shows 8px. That is an absolute px match in one theme
 * given up for the relationship in all three — a px value is one theme's instance of an intent, and
 * the intent a designer drew is a row tighter than the panel around it.
 *
 * DEPTH has three steps, 0, 1 and 2-and-deeper, and not one per level: below the second group
 * the rows stop shrinking.
 */
export const navRowClass =
    'relative flex w-full min-w-0 cursor-default items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/** A row that can be pressed (a link, or a button trigger) takes the pointer a link does. */
export const navRowInteractiveClass = 'cursor-pointer';

/** The current row: wash, ink, weight and the bar. Replaces the resting ink. */
export const navRowCurrentClass =
    'bg-sidebar-accent text-primary-on-wash font-[650] before:absolute before:-start-2 before:inset-y-1.5 before:w-[3px] before:rounded-e-[3px] before:bg-accent-base before:content-[""]';

/**
 * A CURRENT ROW INSIDE A FLYOUT KEEPS ITS INK AND DROPS THE BAR. Read after the current classes,
 * so `twMerge` replaces `before:content-[""]` with `content: none` and no pseudo-element is
 * generated at all — the offset, width and ink left behind it draw nothing. It is a replacement
 * and not a second rule in the cascade, so stylesheet order decides nothing here.
 *
 * WHY, and it is a decision and not a tidy-up: the bar is an EDGE MARKER AGAINST A COLUMN. It
 * hugs the start edge of the 216px column or the 56px rail, which is why its offset is negative
 * and why the rail needed its own −6px form. A panel is not a column and has no such edge, so
 * there is nothing for the bar to mark — hung 8px outside a row whose panel pads it by 5px, it
 * landed 2px OUTSIDE the panel, over its own border. Tuning the offset would keep a mark whose
 * premise is absent, at a figure the record never draws: no row in the record's flyout is
 * `.current`, so there is no figure to read.
 *
 * What carries it instead is the ink, `--primary-on-wash`, which the contract gates at 4.5:1 —
 * and this is the case the family's note about two cues was written for. The argument there is
 * that the bar can fail inside an accent set (amber's read 2.91 in light mode until 2026-12-25)
 * and the ink must be able to stand alone. In a panel it stands alone by design rather than by accident.
 */
export const navRowBarlessClass = 'before:content-none';

/**
 * A row's drop mark (`canDrop`), while something dragged is over it and it takes it: the tree
 * navigation's (`TREE_NAV_ROW_DROP`), so the two rows of one column say it alike. A 10% `--primary`
 * wash in place of the row's own fill, inside a 2px dashed `--primary` edge drawn inset. Every
 * figure is a contract entry (invariant 3).
 */
export const navRowDropClass =
    'bg-primary/10 hover:bg-primary/10 outline-2 outline-dashed outline-primary -outline-offset-2';

/**
 * A collapsed row is its icon alone, centred, in the record's `.railicon` box: 38px by 34px
 * whatever the depth. The rail's gutter is 6px, so the current row's bar hangs 6px out
 * (`before:-start-1.5`) instead of the open column's 8px, which would put two of its three
 * pixels on or past the column's edge. Read after the depth and current classes, so twMerge
 * keeps this one's height, width and bar offset.
 */
export const navRowCollapsedClass = 'h-[34px] w-[38px] justify-center px-0 before:-start-1.5';

/** The row's height and type size at a depth. */
export function navRowDepthClass(depth: number): string {
    if (depth <= 0) return 'h-[31px] text-[13px]';
    if (depth === 1) return 'h-[28px] text-[12.5px]';
    return 'h-[27px] text-[12px]';
}

/**
 * The icon's box. Dimmed at rest, opaque when its row is current. It sizes its DIRECT svg child
 * (`[&>svg]`, the record's `.navitem svg`), so a size class a consumer puts on that svg does not
 * win: it draws 15px open and 16px in the rail. An svg nested deeper is not reached.
 */
export const navIconClass =
    'inline-flex size-[15px] shrink-0 items-center justify-center [&>svg]:size-[15px]';
/** In the rail the record draws the icon at 16px (`.railicon svg`), a pixel over the open row's. */
export const navIconRailClass = 'size-4 [&>svg]:size-4';
export const navIconRestClass = 'opacity-[0.72]';
export const navIconCurrentClass = 'opacity-100';

/** The label, which truncates rather than wraps. */
export const navLabelClass = 'min-w-0 flex-1 truncate text-start';

/**
 * The container of a group's children, one level in from the group's own row. `level` is the
 * depth of the rows inside it (1 for the children of a top-level group).
 *
 * The indent grows for three levels and then stops: 22px, 15px, then 13px for the third and
 * every one after. Unclamped, a fourth level leaves the label 90px inside a 216px column;
 * clamped it loses the step and keeps the word. The guide line carries the nesting from there on.
 * The line sits at 14px for the first level and 7px from the second on. Its ink is
 * `--sidebar-border`, recorded in the contract as under 3:1 against the column, which is why
 * it is never the only cue to anything.
 */
export function navKidsClass(level: number): string {
    const pad = level <= 1 ? 'ps-[22px]' : level === 2 ? 'ps-[15px]' : 'ps-[13px]';
    const line = level <= 1 ? 'before:start-[14px]' : 'before:start-[7px]';
    return `relative mt-px mb-0.5 grid grid-cols-[minmax(0,1fr)] gap-px ${pad} before:absolute before:inset-y-[3px] before:w-px before:bg-sidebar-border before:content-[""] ${line}`;
}

/**
 * The disclosure chevron at the end of a group's row: dimmed, and turned when the group is shut.
 * 15px at every depth, the size of the row's leading icon. The record's markup carries
 * `width="12"` and `width="11"` but `.navitem svg { width: 15px }` overrides a presentation
 * attribute, and the rendered record draws all of them at 15px.
 */
export const navChevronClass =
    'ms-auto size-[15px] shrink-0 opacity-50 transition-transform duration-150';

export const navChevronShutClass = '-rotate-90';

/**
 * What a shut group prints after its label to name the current page it holds. Drawn on the
 * row that is then drawn as the current row, so its ground is `--sidebar-accent`.
 */
export const navHoldsClass =
    'min-w-0 flex-1 truncate text-[11.5px] font-medium text-primary-on-wash';

/**
 * A navigation section's band: the header, its title and the dot an accent draws before it.
 *
 * The title's ink is `--muted-foreground` on `--sidebar`, gated at 4.5:1 in the contract. The
 * dot is `--accent-base`, which a theme binds to its brand and an accent set may rebind for the
 * subtree; the contract gates the theme-level bindings only, so the dot, like the current row's
 * bar, is never the only cue to anything (it is decoration, and `aria-hidden`).
 */
export const navSectionClass = 'grid shrink-0 grid-cols-[minmax(0,1fr)] gap-px';
export const navSectionHeadClass = 'flex items-center gap-1.5 px-2 pt-[11px] pb-1';
export const navSectionTitleClass =
    'min-w-0 truncate text-[9.5px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase';
export const navSectionDotClass = 'size-[7px] flex-none rounded-[2px] bg-accent-base';

/**
 * The column itself. 216px is `w-54` (`--spacing` is 0.25rem, so 54 steps are 13.5rem) and the
 * rail's 56px is `w-14`; both are the record's `.side` and `.side.rail` flex bases. The column
 * is a flex column of 1px-gapped rows with the record's 8px / 12px padding; the rail narrows
 * the gutter to 6px and centres its rows.
 *
 * A rail has no room for a band's header, so the section draws a separator in its place
 * (`navSectionRailSepClass`); the first band's would sit above everything, and the
 * record draws none there, so the rail hides the separator of the band that has no band before
 * it. That is "the first band", not "the column's first child": a `#top` slot above it does
 * not bring the separator back.
 *
 * NO SHRINK. The record pins `.side { flex: 0 0 216px }` and `.side.rail { flex-basis: 56px }`,
 * so a column beside content wider than the remainder keeps its width. `w-54` alone leaves
 * `flex-shrink: 1`, and measured at 420px the column collapsed to 17px. `shrink-0` is on both.
 *
 * IT SCROLLS ITSELF. `overflow-y-auto` does both jobs: it lets the column be shorter than its
 * content and it keeps the overflow inside the column, because a non-visible overflow already
 * suppresses the automatic minimum size (the rule `FrameSplit`'s docblock states for a grid item).
 * `min-h-0` is deliberately absent: measured, it changes nothing in any host (see
 * `docs/design/README.md`). The sections hold `shrink-0` so the rows keep their declared height
 * when something resets a section's minimum. A drawer keeps the scroll and swaps nothing.
 */
export const navSidebarClass =
    'flex w-54 shrink-0 flex-col gap-px overflow-y-auto border-e border-sidebar-border bg-sidebar px-2 pt-2 pb-3';
export const navSidebarRailClass =
    'w-14 items-center px-1.5 [&>[data-slot=nav-section]:not([data-slot=nav-section]~[data-slot=nav-section])>[data-slot=nav-section-rail-sep]]:hidden';
/**
 * In a drawer the column fills the panel, whatever its width: the menu's own `w-54`, or the
 * wider panel of a branded drawer (`navDrawerBrandPanelClass`). `w-full` is merged after
 * `w-54`, so tailwind-merge drops the fixed width.
 */
export const navSidebarDrawerClass = 'min-h-full w-full max-w-full';
/**
 * A COLUMN WITH A FOOTER (or a complete drawer's header). The column is a wrapper around the
 * `<nav>` and stops scrolling (`overflow-hidden`, read after `navSidebarClass`, so `twMerge` drops
 * its `overflow-y-auto`); the `<nav>` inside it holds the rows and the `top` slot and is the
 * scroller (`navSidebarRowsClass`), and the footer follows it, where it never scrolls: a user
 * menu or a sign-out row is not navigation. Without either none of these is drawn and the `<nav>`
 * is the column and its own scroller, as it always was.
 *
 * THE SCROLLER TAKES THE COLUMN'S GUTTER BACK. A scroller clips both axes, and the current row's
 * bar hangs 8px outside the row's start edge (6px in the rail), into the column's padding. So the
 * scroller reaches back over that padding with a negative margin and restores it as its own
 * padding (`-mx-2 px-2`, the rail's `-mx-1.5 px-1.5`), the pattern `Tabs` uses for its focus ring:
 * the bar stays inside the clip and nothing moves. It takes the column's top padding back the same
 * way (`-mt-2 pt-2`), so a control in `top` keeps the 4px its outset focus ring and gap need.
 *
 * The rail's first-band rule addresses the sections as children of whatever holds them, so it is
 * restated for the scroller, which holds them here; the rail's `items-center` is restated too,
 * and `self-stretch` keeps the scroller, and its scrollbar, as wide as the column. The footer
 * draws no edge or ground of its own.
 */
export const navSidebarFooteredClass = 'overflow-hidden';
/**
 * A drawer's column with a footer takes the dialog body's height rather than growing past it.
 * The body is the dialog grid's `minmax(0,1fr)` row, a bounded height, so `h-full` resolves there;
 * without it the column grows with its rows, the body scrolls the whole column and the footer
 * scrolls away with it. A drawer without a footer keeps `min-h-full` alone, as it always had.
 */
export const navSidebarDrawerFooteredClass = 'h-full';
export const navSidebarRowsClass =
    'flex min-h-0 flex-1 flex-col gap-px overflow-y-auto -mx-2 px-2 -mt-2 pt-2';
export const navSidebarRailRowsClass =
    '-mx-1.5 px-1.5 items-center self-stretch [&>[data-slot=nav-section]:not([data-slot=nav-section]~[data-slot=nav-section])>[data-slot=nav-section-rail-sep]]:hidden';
export const navSidebarFooterClass = 'shrink-0';
/** The record's `.railsep`: 22px by 1px with 6px above and below. */
export const navSectionRailSepClass =
    'my-1.5 h-px w-[22px] flex-none justify-self-center bg-sidebar-border';

/**
 * The flyout panel a rail's group opens, and the panel a panel's group opens after it. The
 * record's `.flyout`: at least 178px wide, 5px of padding, a `--popover` ground with
 * `--popover-foreground` ink and a `--border` edge. Those are the popover's roles and not the
 * column's: the panel sits over the page, not in the column, so it takes the ground every other
 * overlay in this system takes.
 *
 * THE RADIUS IS THE THEME'S, NOT THE RECORD'S 10px, and the two are the same thing where the
 * record was drawn. `rounded-lg` resolves to `--radius`, which each theme sets: measured 10px
 * under kingfisher — the record's own figure, because the record is drawn in kingfisher — 8px
 * under graphite and 12px under noix. A fixed `rounded-[10px]` would be one theme's value frozen,
 * which in a themeable system is the same category of mistake as a fixed colour, and it was also
 * the only panel in this package not on the named scale: `menuClasses.ts` uses `rounded-lg` for
 * its panel and `rounded-md` for its rows, and the dialog surface `rounded-2xl`.
 *
 * **It is the larger half of a pair.** The row is `rounded-md`, 2px tighter, so the record's own
 * 8px row against its 10px panel is reproduced exactly under kingfisher and scaled in the other two
 * themes; `navRowClass` carries the arithmetic and what it costs under graphite.
 *
 * TWO FIGURES ARE NOT THE RECORD'S. The record's own shadow is two fixed black layers, which a
 * theme cannot follow; this one mixes `--foreground` into transparency instead, as the shipped
 * popover does, so the lift survives a dark mode. **It is also one layer and not two**, as
 * `PopoverPanel` is, and its offsets and blur are the record's first layer exactly; the second was
 * a 2px/6px contact shadow that this system draws nowhere else. And the record stacks the flyout
 * at `z-index: 5` inside its own demo page; `z-50` is the layer every overlay in this package
 * takes, and a flyout that sat under a dialog would be a flyout nobody could press.
 *
 * `min-w-` and not `w-`: the panel grows with the longest label it holds, which is what
 * `min-width` on the record's `.flyout` says and what `min-width: max-content` on the engine's
 * own positioner does.
 */
export const navFlyoutClass =
    'z-50 min-w-[178px] rounded-lg border border-border bg-popover p-[5px] text-popover-foreground shadow-[0_8px_24px_color-mix(in_oklab,var(--foreground)_14%,transparent)] outline-none';

/**
 * The record's `.ftitle`: the panel names the group it belongs to, at the band header's scale and
 * ink (9.5px, 800, 0.08em, uppercase, `--muted-foreground`) with the record's 5px/8px/4px padding.
 * It is the panel's accessible name as well as its heading, which is why it is not decoration.
 */
export const navFlyoutTitleClass =
    'min-w-0 truncate px-2 pt-[5px] pb-1 text-[9.5px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase';

/**
 * A ROW'S COUNT, in the column: an opaque pill at the row's end, so it reads the same on the
 * column, on a hovered row and on the current row. Neutral is `--foreground` on `--muted` and
 * danger `--destructive-foreground` (`--background` where a theme leaves it unbound) on
 * `--destructive`, both gated pairs; the neutral pill's own fill against
 * the column is a recorded indicator (a faint tint is what it is for: the number is the content).
 * Its text is `aria-hidden`; the row's name gets the count through a visually hidden span.
 */
export const navCountClass =
    'ms-auto min-w-[18px] rounded-full px-[5px] text-center text-[10.5px] leading-4 font-bold tabular-nums';
export const navCountToneClass = {
    neutral: 'bg-muted text-foreground',
    danger: 'bg-destructive text-destructive-foreground',
} as const;

/**
 * IN THE RAIL a danger count up to `NAV_RAIL_NUMBER_MAX` is a 15px number on the icon; above it,
 * and any neutral count, an 8px dot. Each sits on a 2px ring of the column, so it reads against
 * the icon. Both marks are `aria-hidden`: the row's `aria-label` carries the count.
 */
export const NAV_RAIL_NUMBER_MAX = 9;
export const navRailDotClass = 'absolute end-1.5 top-1 size-2 rounded-full ring-2 ring-sidebar';
export const navRailDotToneClass = {
    neutral: 'bg-muted-foreground',
    danger: 'bg-destructive',
} as const;
export const navRailNumberClass =
    'absolute end-px top-px min-w-[15px] rounded-full bg-destructive px-[3px] text-center text-[9px] leading-[13px] font-extrabold text-destructive-foreground ring-2 ring-sidebar';

/**
 * A COMPLETE DRAWER (one given `brand`): a header row of the brand and a close button above the
 * rows, and a panel `min(85vw, 288px)` wide in place of the column's own 216px. The header spans
 * the column's padding (`-mx-2 -mt-2`) so its rule reaches both edges, and gives the 8px back
 * below it.
 */
export const navDrawerHeadClass =
    '-mx-2 -mt-2 mb-2 flex shrink-0 items-center gap-2.5 border-b border-sidebar-border py-3 ps-3.5 pe-2';
export const navDrawerCloseClass = 'ms-auto';
/**
 * THE COLUMN'S HEAD (`columnBrand`, outside a drawer): the drawer head's row, with no close
 * button, at the height of the frame's bar, so that its rule and the bar's meet on one line
 * (`docs/design/stage-8-range-and-frame.html`, P8). The frame measures its bar into
 * `--brix-frame-bar-height`, and the head takes that as its minimum height, so the two rules meet
 * whatever the bar holds; outside a frame that writes it, the head is the page's 46px, the bar's
 * height in the wave 3 record. It is never lower than that: a bar that is empty or hidden measures
 * 0px, and a head of its content's height would set the brand against the window's top edge. The
 * height includes the rule: the head is a border box, as the bar is measured. The drawer head's
 * `py-3` gives way to the height, as the page draws it.
 */
export const navColumnHeadClass =
    '-mx-2 -mt-2 mb-2 flex shrink-0 items-center gap-2.5 border-b border-sidebar-border ps-3.5 pe-2 min-h-[max(46px,var(--brix-frame-bar-height,46px))]';
/**
 * In the rail the head spans the rail's 6px gutter instead of the column's 8px and centres what
 * the brand draws for the rail, the mark alone (P9).
 */
export const navColumnHeadRailClass = '-mx-1.5 justify-center self-stretch ps-0 pe-0';
export const navDrawerPanelClass = 'max-w-[85vw] w-54 gap-0 p-0';
export const navDrawerBrandPanelClass = 'w-[min(85vw,288px)] max-w-none';

/** The top bar's menu button and the dot it draws while something in the menu waits. */
export const navMenuButtonClass = 'relative';
export const navMenuDotClass =
    'absolute end-[5px] top-[5px] size-2 rounded-full bg-destructive ring-2 ring-background';

/**
 * THE PHONE TAB BAR (`NavTabBar`, stage 19's approved page, T2). The bar is the column's own
 * ground, `--sidebar`, so every pairing it draws is one the column already holds: a resting entry
 * is `--sidebar-foreground` on `--sidebar`, the current one `--primary-on-wash` on its
 * `--sidebar-accent` pill (5.11 at worst, noix light), the current entry's 3px `--accent-base` bar
 * at the cell's top edge 3.12 against the column (noix light), the counts the column's own, and
 * the inset focus ring the navigation row's, drawn on the whole cell so it is read against the bar
 * (3.90) and never against the pill (3.61). The pill against the bar reads 1.04-1.18,
 * which is why the bar carries the mark beside it. The top edge is `--sidebar-border`, the
 * column's outer edge's role, against the page (recorded, 1.26-1.57).
 *
 * THE HEIGHT is `--brix-nav-tab-bar-height` (3.5rem, 4rem at the touch size, declared on the
 * document root by the tokens), plus the bottom safe area as padding under the cells, so the
 * safe area is never part of a target. Outside a frame the bar is `fixed` at layer 30, application
 * chrome (ADR 0018), and the content leaves
 * `calc(var(--brix-nav-tab-bar-height,3.5rem) + env(safe-area-inset-bottom))` below itself.
 */
export const NAV_TAB_BAR =
    'flex shrink-0 h-[calc(var(--brix-nav-tab-bar-height,3.5rem)+env(safe-area-inset-bottom))] border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)]';
/** The class that hides the bar from a breakpoint up (`hideFrom`); `null` writes none. */
export const NAV_TAB_BAR_HIDE = { md: 'md:hidden', lg: 'lg:hidden' } as const;
/** A bar outside a frame, at the foot of the viewport. */
export const NAV_TAB_BAR_FIXED = 'fixed inset-x-0 bottom-0 z-30';
/** The list of entries and one entry's cell, which share the bar's width. */
export const NAV_TAB_LIST = 'm-0 flex min-w-0 flex-1 list-none p-0';
export const NAV_TAB_ITEM = 'flex min-w-0 flex-1';
/** An entry: the whole cell is the target, 56px high (64px at the touch size). */
export const NAV_TAB =
    'relative flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 px-1 text-[11px] leading-[14px] font-medium text-sidebar-foreground no-underline outline-none select-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';
/** The current entry: the ink, the weight and the column's bar turned on its side (T2-3 B). */
export const NAV_TAB_CURRENT =
    'text-primary-on-wash font-[650] before:absolute before:inset-x-0 before:top-0 before:mx-auto before:h-[3px] before:w-6 before:rounded-b-[3px] before:bg-accent-base before:content-[""]';
/** The pill behind the glyph: 56 by 28px, the glyph 20px (64 by 32 and 24px at the touch size). */
export const NAV_TAB_PILL = 'relative grid h-7 w-14 place-items-center rounded-full [&>svg]:size-5';
/**
 * At rest the glyph is dimmed as the column's icon is, on the glyph and not on the pill, so the
 * count inside the pill keeps its full ink.
 */
export const NAV_TAB_PILL_REST = '[&>svg]:opacity-[0.72]';
export const NAV_TAB_PILL_CURRENT = 'bg-sidebar-accent';
export const NAV_TAB_LABEL = 'max-w-full truncate';
/** A count at the glyph's top end, on a 2px ring of the bar (T2-4 A), with `navCountClass`. */
export const NAV_TAB_COUNT = 'absolute -top-[3px] start-[calc(50%+4px)] ring-2 ring-sidebar';
/** More's 8px dot while its sheet holds a count, with `navRailDotToneClass`. */
export const NAV_TAB_MORE_DOT =
    'absolute top-px start-[calc(50%+6px)] size-2 rounded-full ring-2 ring-sidebar';
/**
 * The sheet More opens: the dialog's sheet on the column's `--sidebar` (T2-6 A), whose handle is
 * `--border` against `--sidebar`, recorded at 1.20-1.43 (decoration, as on every sheet: its name
 * and its rows carry it). The column in it fills the sheet, draws no end edge, keeps the bottom
 * safe area under its footer (the figure is `DIALOG_SAFE_AREA_FOOTER`'s, in
 * `dialog/dialogEdges.ts`, restated here because a class string cannot import another family's) and draws its rows at least 44px
 * high (48px at the touch size, the control size's own rule).
 */
export const NAV_TAB_SHEET = 'gap-0 bg-sidebar p-0 text-sidebar-foreground';
export const NAV_TAB_SHEET_COLUMN =
    'min-h-full w-full max-w-full border-e-0 pb-[calc(0.75rem+env(safe-area-inset-bottom))] [&_[data-slot=nav-group-trigger]]:min-h-11 [&_[data-slot=nav-item]]:min-h-11';
