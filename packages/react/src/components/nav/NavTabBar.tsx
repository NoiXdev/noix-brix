import { useId, useState } from 'react';
import type { ComponentProps, ElementType, MouseEvent, ReactNode } from 'react';
import {
    formatLabel,
    isNavCount,
    linkKey,
    NAV_LABELS,
    navCountTone,
    navCountTotal,
    type LinkMatch,
    type LinkTarget,
} from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useLinkDoor } from '../../lib/linkDoor';
import { useTabBarInFrame } from '../../lib/tabBarPlace';
import { Dialog } from '../dialog';
import { EllipsisIcon } from '../icon';
import {
    NAV_TAB,
    NAV_TAB_BAR,
    NAV_TAB_BAR_FIXED,
    NAV_TAB_BAR_HIDE,
    NAV_TAB_COUNT,
    NAV_TAB_CURRENT,
    NAV_TAB_ITEM,
    NAV_TAB_LABEL,
    NAV_TAB_LIST,
    NAV_TAB_MORE_DOT,
    NAV_TAB_PILL,
    NAV_TAB_PILL_CURRENT,
    NAV_TAB_PILL_REST,
    NAV_TAB_SHEET,
    NAV_TAB_SHEET_COLUMN,
    navCountClass,
    navCountToneClass,
    navRailDotToneClass,
    navSidebarDrawerFooteredClass,
} from './navClasses';
import { given } from './navNode';
import type { NavNode } from './navNode';
import { matchedCurrent } from './NavNodes';
import { NavSidebar } from './NavSidebar';
import { NAV_FOLLOWED } from './navRegistry';
import type { NavNavigate } from './navRegistry';

export type NavTabBarProps = Omit<ComponentProps<'nav'>, 'children' | 'aria-label'> & {
    /** The bar's accessible name, as a navigation landmark's. */
    label: string;
    /** The bar's entries: three to five rows. A section or a group is not drawn. */
    items: NavNode[];
    /** The rest of the navigation, opened in a sheet by a last "More" entry. */
    more?: NavNode[];
    /** The current page, matched against the rows' `to` (a route object by content). */
    current?: LinkTarget;
    /** How `current` is matched: `exact` (the default) or `prefix`, as in `NavSidebar`. */
    match?: LinkMatch;
    /** How high a visible count may read: above it the count reads `cap+`. */
    countCap?: number;
    /** The breakpoint from which the bar is hidden; `null` hides it at none. */
    hideFrom?: 'md' | 'lg' | null;
    /** A bar entry without a link was pressed (the Vue `select` event). */
    onSelect?: (node: NavNode) => void;
    /**
     * Delivered to the bar's links and to every row of the sheet: called with the destination and
     * the press for a primary press without modifier keys on a link with a string `to` and no
     * `target` other than `_self`; cancel the event and route. It overrides the link door, as on
     * `NavSidebar`. React-only.
     */
    onNavigate?: NavNavigate;
    /**
     * Pinned below the sheet's rows, outside their scroller, such as a user menu's row (the Vue
     * `#sheet-footer` slot); the sheet keeps the bottom safe area under it.
     */
    sheetFooter?: ReactNode;
};

type Row = Extract<NavNode, { label: string }>;
const isRow = (node: NavNode): node is Row => !('section' in node) && !node.children?.length;

/**
 * A tab bar for phones (stage 19's approved page, T2): three to five destinations at the foot of
 * the screen, beside the navigation column a phone keeps in a drawer. It reads the same `NavNode`
 * rows as `NavSidebar`'s object door (`label`, `to`, `icon`, `count`, `countTone`, `countLabel`),
 * draws them through the same link door, and takes the column's ground, `--sidebar`, so every
 * pairing it draws is one the column already holds (see `NAV_TAB_BAR`).
 *
 * `items` are the bar's entries: rows, three to five of them; a `section` node or a node with
 * `children` is not drawn in the bar, and nothing enforces the count. A row with a `to` is a link;
 * a row without one, or with a route object no link can be drawn for, is a button that calls
 * `onSelect` with its node. `more` is the rest of the navigation, sections and groups included: a
 * last "More" entry (`navTabBarMore`) opens it in the dialog family's bottom sheet, drawn by a
 * `NavSidebar` column on `--sidebar` whose rows are at least 44px high (48px at the touch size).
 * Without `more`, or with an empty one, no More entry is drawn.
 *
 * THE CURRENT ENTRY is the one whose `to` matches `current`, by core's `currentLink` over the bar's
 * rows and the sheet's together (`match`, as in the column), so at most one destination is
 * current. It carries `aria-current="page"` and draws the ink, the weight, the `--sidebar-accent`
 * pill behind its glyph and the column's 3px `--accent-base` bar at the cell's top edge. A current
 * row inside the sheet marks More with the same look, and the sheet's row carries the
 * `aria-current`.
 *
 * COUNTS are the column's count pill at the glyph's top end, `neutral` or `danger`, both as a
 * number, capped by `countCap` (`99+`), on a 2px ring of the bar. The pill is `aria-hidden` and
 * the entry's name takes the count through a visually hidden span, `countLabel` or the full
 * number, as `NavItem` does. More draws the rail's 8px dot while its sheet holds a count, in the
 * danger tone when any count there is (core's `navCountTone`), and is described by the waiting
 * words (`navMenuWaiting`, the menu button's) with the sheet's total (`navCountTotal`).
 *
 * KEYBOARD. The bar is a `<nav>` named by `label`, holding a list of links and buttons. It takes no
 * tab role: its entries go to pages, so each is a tab stop and Tab moves through them; there are no
 * arrow keys. More is a button with `aria-haspopup="dialog"` and `aria-expanded`. The sheet is
 * named "More" too; Escape and a press on the scrim close it, a followed row closes it, and the
 * focus returns to More. The focus ring is the navigation row's inset ring, on the entry's cell.
 *
 * WHERE IT SITS. In `FrameSidebar`'s `tabBar` the bar is in the frame's flow. Anywhere
 * else it is `fixed` at the foot of the viewport on layer 30, and the content leaves the bar's
 * height, `--brix-nav-tab-bar-height`, and the bottom safe area below itself. The bar is
 * hidden from `md` up (`hideFrom`, or `lg`); `null` writes no hidden class, for a caller who draws
 * the bar by its own rule. The bar is `--brix-nav-tab-bar-height` high (3.5rem, 4rem at the touch
 * size), and the bottom safe area is padding under the cells, never part of a target.
 *
 * Props land on the `<nav>`, spread before the bar's own `aria-label` and `data-slot`, so those
 * stay the bar's.
 */
export function NavTabBar({
    label,
    items,
    more,
    current,
    match,
    countCap,
    hideFrom = 'md',
    onSelect,
    onNavigate,
    sheetFooter,
    className,
    ...rest
}: NavTabBarProps) {
    const labels = useFamilyLabels(NAV_LABELS);
    const inFrame = useTabBarInFrame();
    const linkDoor = useLinkDoor();
    const waitingId = useId();
    const [sheetOpen, setSheetOpen] = useState(false);

    const sheetNodes = more ?? [];
    const hasMore = sheetNodes.length > 0;
    const matched = matchedCurrent([...items, ...sheetNodes], current, match);
    const same = (to: LinkTarget | undefined): boolean =>
        to !== undefined && matched !== undefined && linkKey(to) === linkKey(matched);
    // The destination is one of the sheet's rows: More is marked, and the sheet's row is current.
    const inSheet =
        matched !== undefined && matchedCurrent(sheetNodes, matched, undefined) !== undefined;
    const waiting = navCountTotal(sheetNodes);
    const moreTone = navCountTone(sheetNodes);
    const close = () => setSheetOpen(false);

    return (
        <nav
            {...rest}
            aria-label={label}
            data-slot="nav-tab-bar"
            className={cn(
                NAV_TAB_BAR,
                hideFrom !== null && NAV_TAB_BAR_HIDE[hideFrom],
                !inFrame && NAV_TAB_BAR_FIXED,
                className,
            )}
        >
            <ul className={NAV_TAB_LIST}>
                {items.filter(isRow).map((node, index) => {
                    const link = linkDoor(node.to, { onNavigate });
                    const isCurrent = same(node.to);
                    const tone = node.countTone ?? 'neutral';
                    const shown = isNavCount(node.count);
                    const Entry = (link === null ? 'button' : link.as) as ElementType;
                    const handleClick = (event: MouseEvent<HTMLElement>) => {
                        if (link === null) onSelect?.(node);
                        else link.follow(event);
                    };
                    return (
                        <li
                            key={`${index}:${node.to === undefined ? node.label : linkKey(node.to)}`}
                            className={NAV_TAB_ITEM}
                        >
                            <Entry
                                {...(link === null ? { type: 'button' } : link.props)}
                                data-slot="nav-tab"
                                aria-current={isCurrent ? 'page' : undefined}
                                className={cn(NAV_TAB, isCurrent && NAV_TAB_CURRENT)}
                                onClick={handleClick}
                            >
                                <span
                                    data-slot="nav-tab-pill"
                                    className={cn(
                                        NAV_TAB_PILL,
                                        isCurrent ? NAV_TAB_PILL_CURRENT : NAV_TAB_PILL_REST,
                                    )}
                                >
                                    {given(node.icon) ? node.icon : null}
                                    {shown ? (
                                        <span
                                            aria-hidden="true"
                                            data-slot="nav-tab-count"
                                            className={cn(
                                                navCountClass,
                                                navCountToneClass[tone],
                                                NAV_TAB_COUNT,
                                            )}
                                        >
                                            {countCap !== undefined && node.count! > countCap
                                                ? `${countCap}+`
                                                : String(node.count)}
                                        </span>
                                    ) : null}
                                </span>
                                <span className={NAV_TAB_LABEL}>{node.label}</span>
                                {shown ? (
                                    <span className="sr-only">
                                        {node.countLabel ?? String(node.count)}
                                    </span>
                                ) : null}
                            </Entry>
                        </li>
                    );
                })}
                {hasMore ? (
                    <li className={NAV_TAB_ITEM}>
                        <button
                            type="button"
                            data-slot="nav-tab-more"
                            aria-haspopup="dialog"
                            aria-expanded={sheetOpen ? 'true' : 'false'}
                            aria-describedby={isNavCount(waiting) ? waitingId : undefined}
                            data-current={inSheet ? '' : undefined}
                            className={cn(NAV_TAB, inSheet && NAV_TAB_CURRENT)}
                            onClick={() => setSheetOpen(true)}
                        >
                            <span
                                data-slot="nav-tab-pill"
                                className={cn(
                                    NAV_TAB_PILL,
                                    inSheet ? NAV_TAB_PILL_CURRENT : NAV_TAB_PILL_REST,
                                )}
                            >
                                <EllipsisIcon />
                                {moreTone !== undefined ? (
                                    <span
                                        aria-hidden="true"
                                        data-slot="nav-tab-more-dot"
                                        className={cn(
                                            NAV_TAB_MORE_DOT,
                                            navRailDotToneClass[moreTone],
                                        )}
                                    />
                                ) : null}
                            </span>
                            <span className={NAV_TAB_LABEL}>{labels.navTabBarMore}</span>
                            {isNavCount(waiting) ? (
                                <span id={waitingId} hidden>
                                    {formatLabel(labels.navMenuWaiting, { count: waiting })}
                                </span>
                            ) : null}
                        </button>
                    </li>
                ) : null}
            </ul>
            {hasMore ? (
                <Dialog
                    open={sheetOpen}
                    onOpenChange={setSheetOpen}
                    sheet
                    hideClose
                    aria-label={labels.navTabBarMore}
                    data-slot="nav-tab-sheet"
                    className={NAV_TAB_SHEET}
                >
                    {/* A row followed in the sheet closes it; its column passes this on. */}
                    <NAV_FOLLOWED value={sheetOpen ? close : undefined}>
                        <NavSidebar
                            items={sheetNodes}
                            current={inSheet ? matched : undefined}
                            countCap={countCap}
                            onNavigate={onNavigate}
                            aria-label={labels.navTabBarMore}
                            className={cn(
                                NAV_TAB_SHEET_COLUMN,
                                given(sheetFooter) && navSidebarDrawerFooteredClass,
                            )}
                            footer={given(sheetFooter) ? sheetFooter : undefined}
                        />
                    </NAV_FOLLOWED>
                </Dialog>
            ) : null}
        </nav>
    );
}
