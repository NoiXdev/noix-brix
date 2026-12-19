import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type {
    ComponentPropsWithRef,
    DragEvent as ReactDragEvent,
    MouseEvent,
    ReactNode,
} from 'react';
import {
    BREADCRUMBS_LABELS,
    claimDrop,
    claimedDrop,
    formatLabel,
    trackDragPresence,
    type DragPresence,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { useLinkDoor, type DrawnLink } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';
import { useComposedRef } from '../../lib/Slot';
import { buttonVariants } from '../button';
import { EllipsisIcon } from '../icon';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger } from '../menu';
import { Tooltip } from '../tooltip';
import { nextFold, planTrail, trailKey, trailWidth } from './trail';
import type { BreadcrumbItem, FoldStage } from './trail';

export type BreadcrumbsProps = Omit<
    ComponentPropsWithRef<'nav'>,
    'children' | 'aria-label' | 'aria-current'
> & {
    /** The levels of the trail, in order. The last one is the current page. */
    items: BreadcrumbItem[];
    /** The `nav`'s accessible name. */
    label?: string;
    /** Folds earlier than the width would: at most this many entries stay visible. Under 2 counts as 2. */
    maxItems?: number;
    /** Between two levels, in place of the system's chevron. Decoration: hidden from assistive technology. */
    separator?: ReactNode;
    /**
     * Called for a primary press without modifier keys on a crumb or a menu row that has a string
     * `to` and no `target` other than `_self`, and not when the press was already cancelled.
     * Cancel the event and route. It overrides the application's link door for a string `to`.
     * Without it or a door the anchor is followed as any anchor is. React-only.
     */
    onNavigate?: LinkNavigate;
    /** Crumbs that are links as drop targets; never the current crumb, never a folded one. */
    canDrop?: (item: BreadcrumbItem, index: number, event: DragEvent) => boolean;
    /** Called when something was dropped on a crumb `canDrop` took it for: its index and the drop's event. */
    onCrumbDrop?: (payload: { index: number; event: DragEvent }) => void;
};

const NAV = 'w-full min-w-0';
const LIST = 'm-0 flex min-w-0 list-none items-center gap-0.5 p-0 text-[13px]';
const ITEM = 'flex min-w-0 items-center gap-0.5';
const LINK =
    'max-w-[16ch] truncate rounded-[5px] px-[5px] py-0.5 text-muted-foreground no-underline underline-offset-[3px] hover:text-foreground hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const BREADCRUMBS_LINK_DROP =
    'bg-primary/10 hover:bg-primary/10 outline-2 outline-dashed outline-primary -outline-offset-2 text-foreground';
const CURRENT = 'truncate px-[5px] py-0.5 font-semibold text-foreground';
const SEPARATOR = 'inline-flex shrink-0 text-muted-foreground opacity-60';

/**
 * The trail to the page you are on: a `nav` named "Breadcrumb" that holds an ordered list of
 * links. The last entry of `items` is the current page: not a link, marked
 * `aria-current="page"`, and its `to` is ignored. The separators are decoration and are hidden
 * from assistive technology. An empty list renders nothing at all.
 *
 * A crumb with `to` is a link through the application's link door (`LinkDoorProvider`): the
 * door's component, or a plain anchor whose press the door's `navigate` routes; with no door, a
 * plain anchor handed `href`. `to` may be a route object. An application may also route through
 * `onNavigate`, which is called with a string destination and the press for a primary press
 * without modifier keys on a link with no `target` other than `_self`; it cancels the event and
 * routes, and it overrides the door. A crumb with no `to`, or with a route object no link can be
 * drawn for, is drawn as plain text in the link's look and takes no tab stop.
 *
 * FOLDING. `maxItems` keeps at most that many entries visible: the first, a "…" button and the
 * last `maxItems - 1` (values under 2 count as 2). The width folds as well: when the full trail
 * is wider than the `nav`, the middle folds into the "…" button, and if the trail still does not
 * fit, the first entry folds too ("… › current"). The current page is never folded. The width
 * the full trail needed is remembered and the trail unfolds only when the `nav` is at least that
 * wide again, so it never flips back and forth; a pixel a level of rounding still counts as a
 * fit. The room is the `nav`'s own width, so the `nav` takes the whole width of its box
 * (`w-full`): in a flex row it is handed what its siblings leave, where a content-sized `nav`
 * would shrink-wrap the folded trail and never report the room coming back. A box of your own
 * around it must therefore be as wide as the room, not as wide as its content. A change to
 * `items` measures again from the full trail. Without `ResizeObserver` (a server, an old engine) nothing folds by width. The stronger
 * of the two folds wins. The folded entries are the rows of a menu, drawn as links; the button
 * opens on the pointer down, as the menu family's triggers do.
 *
 * A CRUMB WIDER THAN 16 CHARACTERS IS CUT with an ellipsis. Its full text stays in the DOM as its
 * accessible name, and a tooltip with that text opens on hover and focus, only while the link
 * measures as cut. The current page is not focusable and so has no tooltip: its cut text is read
 * in full by assistive technology, and not by a pointer.
 *
 * DROPPING ON A CRUMB (`canDrop`). A crumb that is a link, drawn in the trail and not the current
 * page, may take what is dragged over it: `canDrop` is asked with the item, its index and the
 * native event on every `dragenter` and `dragover`. One that says yes is marked (a 10% `--primary`
 * wash inside a dashed `--primary` edge, `data-drop-target`), the drop is claimed with its label
 * (so a `DropArea` round the trail stands back), and a drop on it calls `onCrumbDrop` with the
 * index and the drop's own native event, which the caller reads (`readDragItems`,
 * `readDroppedFiles`). A folded crumb, in the "…" menu, takes nothing, and a drag over the "…"
 * button opens nothing. A consumer's own `onDragOver` and `onDrop` on the `nav` run first.
 * A drag that something inside the trail claimed or prevented, the consumer's own handler on the
 * `nav` included, is that target's alone: no crumb is marked and no drop is handed on.
 *
 * The attributes you pass and `className` land on the `nav`. `aria-label` comes from `label` and
 * `aria-current` is never taken from you: a consumer able to set it could mark a second page.
 */
export function Breadcrumbs({
    items,
    label,
    maxItems,
    separator,
    onNavigate,
    canDrop,
    onCrumbDrop,
    onDragEnter,
    onDragOver,
    onDragLeave,
    onDrop,
    className,
    ref,
    ...rest
}: BreadcrumbsProps) {
    const labels = useFamilyLabels(BREADCRUMBS_LABELS);
    const linkDoor = useLinkDoor();
    const sig = trailKey(items);

    const nav = useRef<HTMLElement | null>(null);
    const list = useRef<HTMLOListElement | null>(null);
    const navRef = useComposedRef(nav, ref);

    // The width fold is keyed to the list it was measured for, so a different list starts from the
    // full trail, and the width the full trail needed is remembered between measurements.
    const [fold, setFold] = useState<{ sig: string; stage: FoldStage }>({ sig, stage: 0 });
    const stage = fold.sig === sig ? fold.stage : 0;
    const needed = useRef<{ sig: string; width: number | null }>({ sig, width: null });
    const [cut, setCut] = useState<number[]>([]);
    // The "…" menu's open state is held here, so a row the application routes can close it.
    const [menuOpen, setMenuOpen] = useState(false);

    const drawn = items.length > 0;
    const parts = planTrail(items.length, maxItems, stage);

    // DROPPING ON A CRUMB. The one crumb marked under a drag, by index in `items`, and the presence
    // that lets the mark go when the drag leaves the trail or the engine loses it.
    const [marked, setMarked] = useState<number | null>(null);
    // `marked` as the handlers last wrote it, which a drop reads before React renders.
    const drop = useRef<{
        presence: DragPresence | null;
        endMark: () => void;
        marked: number | null;
    }>({
        presence: null,
        endMark: () => {},
        marked: null,
    });
    const clearMark = useCallback(() => {
        drop.current.marked = null;
        setMarked(null);
        document.removeEventListener('dragend', drop.current.endMark, true);
    }, []);
    const endMark = useCallback(() => {
        drop.current.presence?.reset();
        clearMark();
    }, [clearMark]);
    useEffect(() => {
        drop.current.endMark = endMark;
        return endMark;
    }, [endMark]);

    function measure(): void {
        const el = nav.current;
        const ol = list.current;
        if (!el || !ol) return;
        if (needed.current.sig !== sig) needed.current = { sig, width: null };
        if (typeof ResizeObserver !== 'undefined') {
            const next = nextFold({
                stage,
                needed: needed.current.width,
                width: trailWidth(ol),
                available: el.clientWidth,
                slack: ol.children.length,
            });
            needed.current = { sig, width: next.needed };
            if (next.stage !== stage || fold.sig !== sig) {
                setFold({ sig, stage: next.stage });
                if (next.stage !== stage) return;
            }
        }
        const links = [...ol.querySelectorAll<HTMLElement>('[data-slot="breadcrumbs-link"]')];
        const shown = parts.flatMap((part) => (part.kind === 'crumb' ? [part.index] : []));
        const now = shown.filter((_, at) => {
            const link = links[at];
            return link !== undefined && link.scrollWidth > link.clientWidth;
        });
        setCut((before) =>
            before.length === now.length && before.every((index, at) => index === now[at])
                ? before
                : now,
        );
    }

    // The observer's callback and the effect after every render run the same, latest measurement.
    const latest = useRef(measure);
    useLayoutEffect(() => {
        latest.current = measure;
        measure();
    });
    useEffect(() => {
        const el = nav.current;
        if (typeof ResizeObserver === 'undefined' || !el) return;
        const observer = new ResizeObserver(() => latest.current());
        observer.observe(el);
        return () => observer.disconnect();
    }, [drawn]);

    if (items.length === 0) return null;

    /** A crumb's link: the door's, or `onNavigate`'s plain anchor, or `null` for plain text. */
    const crumbLink = (index: number): DrawnLink | null =>
        linkDoor(items[index]?.to, { onNavigate, addressOnly: true });

    /**
     * A menu row's press. `onNavigate` or the door's `navigate` cancels the event, and the library
     * skips its own select on a cancelled click, so a routed row closes the menu itself; the
     * panel's close returns the focus to the "…" button, as a row the library selects does.
     */
    /** The crumb an event came from: a shown, linked crumb that is not the current page, or null. */
    function dropCrumbOf(event: { target: EventTarget }): number | null {
        const target = event.target instanceof Element ? event.target : null;
        const link = target?.closest<HTMLElement>('[data-slot="breadcrumbs-link"]');
        const ol = list.current;
        if (!link || !ol || !ol.contains(link)) return null;
        const links = [...ol.querySelectorAll<HTMLElement>('[data-slot="breadcrumbs-link"]')];
        const shown = parts.flatMap((part) => (part.kind === 'crumb' ? [part.index] : []));
        const index = shown[links.indexOf(link)];
        if (index === undefined || index === items.length - 1) return null;
        return crumbLink(index) === null ? null : index;
    }

    function onDragHover(event: ReactDragEvent<HTMLElement>, entering: boolean): void {
        if (!canDrop) return;
        drop.current.presence ??= trackDragPresence(clearMark);
        if (entering) drop.current.presence.enter();
        else drop.current.presence.over();
        // A target inside the trail that took the drag, or a consumer's own handler on the nav, has
        // answered it, so the innermost target wins: the trail marks no crumb, claims nothing and
        // refuses nothing.
        if (claimedDrop(event.nativeEvent) !== null || event.defaultPrevented) {
            drop.current.marked = null;
            setMarked(null);
            return;
        }
        const index = dropCrumbOf(event);
        const item = index === null ? undefined : items[index];
        if (index !== null && item && canDrop(item, index, event.nativeEvent)) {
            event.preventDefault();
            if (drop.current.marked === null) {
                document.addEventListener('dragend', drop.current.endMark, true);
            }
            drop.current.marked = index;
            setMarked(index);
            claimDrop(event.nativeEvent, item.label);
            return;
        }
        drop.current.marked = null;
        setMarked(null);
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
    }

    function ownDrop(event: ReactDragEvent<HTMLElement>): void {
        if (!canDrop) return;
        if (claimedDrop(event.nativeEvent) !== null || event.defaultPrevented) {
            endMark();
            return;
        }
        const index = dropCrumbOf(event);
        const item = index === null ? undefined : items[index];
        if (index !== null && item && index === drop.current.marked) {
            event.preventDefault();
            claimDrop(event.nativeEvent, item.label);
            endMark();
            onCrumbDrop?.({ index, event: event.nativeEvent });
            return;
        }
        endMark();
    }

    function rowPress(link: DrawnLink) {
        return (event: MouseEvent<HTMLAnchorElement>) => {
            if (link.follow(event) && event.defaultPrevented) setMenuOpen(false);
        };
    }

    return (
        <nav
            {...rest}
            ref={navRef}
            data-slot="breadcrumbs"
            aria-label={label ?? labels.breadcrumbsLabel}
            aria-current={undefined}
            className={cn(NAV, className)}
            onDragEnter={(event) => {
                onDragEnter?.(event);
                onDragHover(event, true);
            }}
            onDragOver={(event) => {
                onDragOver?.(event);
                onDragHover(event, false);
            }}
            onDragLeave={(event) => {
                onDragLeave?.(event);
                if (canDrop) drop.current.presence?.leave();
            }}
            onDrop={(event) => {
                onDrop?.(event);
                ownDrop(event);
            }}
        >
            <ol ref={list} data-slot="breadcrumbs-list" className={cn(LIST)}>
                {parts.map((part, at) => {
                    if (part.kind === 'crumb') {
                        const item = items[part.index]!;
                        const drawn = crumbLink(part.index);
                        const Tag = drawn === null ? 'span' : drawn.as;
                        const link = (
                            <Tag
                                {...(drawn === null
                                    ? {}
                                    : {
                                          ...drawn.props,
                                          onClick: (event: MouseEvent<HTMLAnchorElement>) => {
                                              drawn.follow(event);
                                          },
                                      })}
                                data-slot="breadcrumbs-link"
                                data-drop-target={marked === part.index ? '' : undefined}
                                className={cn(LINK, marked === part.index && BREADCRUMBS_LINK_DROP)}
                            >
                                {item.label}
                            </Tag>
                        );
                        return (
                            <li
                                key={part.index}
                                data-slot="breadcrumbs-item"
                                className={cn(ITEM, at === 0 && 'shrink-0')}
                            >
                                <Tooltip
                                    as="label"
                                    disabled={!cut.includes(part.index)}
                                    trigger={link}
                                    content={item.label}
                                />
                                <span
                                    data-slot="breadcrumbs-separator"
                                    aria-hidden="true"
                                    className={cn(SEPARATOR)}
                                >
                                    {separator ?? (
                                        <CaretGlyph direction="right" className="size-[13px]" />
                                    )}
                                </span>
                            </li>
                        );
                    }
                    if (part.kind === 'more') {
                        return (
                            <li
                                key="more"
                                data-slot="breadcrumbs-item"
                                className={cn(ITEM, 'shrink-0')}
                            >
                                <MenuRoot open={menuOpen} onOpenChange={setMenuOpen}>
                                    <MenuTrigger asChild>
                                        <button
                                            type="button"
                                            data-slot="breadcrumbs-more"
                                            aria-label={formatLabel(labels.breadcrumbsMore, {
                                                count: part.folded.length,
                                            })}
                                            className={buttonVariants({
                                                variant: 'ghost',
                                                size: 'icon-xs',
                                            })}
                                        >
                                            <EllipsisIcon className="size-[13px]" />
                                        </button>
                                    </MenuTrigger>
                                    <MenuContent align="start">
                                        {part.folded.map((index) => {
                                            const item = items[index]!;
                                            const drawn = crumbLink(index);
                                            const Row = drawn?.as ?? 'a';
                                            return drawn !== null ? (
                                                <MenuItem key={index} asChild>
                                                    <Row {...drawn.props} onClick={rowPress(drawn)}>
                                                        {item.label}
                                                    </Row>
                                                </MenuItem>
                                            ) : (
                                                <MenuItem key={index}>{item.label}</MenuItem>
                                            );
                                        })}
                                    </MenuContent>
                                </MenuRoot>
                                <span
                                    data-slot="breadcrumbs-separator"
                                    aria-hidden="true"
                                    className={cn(SEPARATOR)}
                                >
                                    {separator ?? (
                                        <CaretGlyph direction="right" className="size-[13px]" />
                                    )}
                                </span>
                            </li>
                        );
                    }
                    return (
                        <li key={part.index} data-slot="breadcrumbs-item" className={cn(ITEM)}>
                            <span
                                data-slot="breadcrumbs-current"
                                aria-current="page"
                                className={cn(CURRENT)}
                            >
                                {items[part.index]!.label}
                            </span>
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
