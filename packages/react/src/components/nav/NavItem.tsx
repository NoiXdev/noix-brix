import { Fragment, isValidElement, use, useEffect, useLayoutEffect, useRef } from 'react';
import type { AnchorHTMLAttributes, ElementType, MouseEvent, ReactNode, Ref } from 'react';
import { isNavCount, type LinkTarget } from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import { anchorOptionsOf, useLinkDoor } from '../../lib/linkDoor';
import { followsInPlace } from '../../lib/linkPress';
import {
    NAV_RAIL_NUMBER_MAX,
    navCountClass,
    navCountToneClass,
    navIconClass,
    navIconCurrentClass,
    navIconRailClass,
    navIconRestClass,
    navLabelClass,
    navRowBarlessClass,
    navRowClass,
    navRowCollapsedClass,
    navRowCurrentClass,
    navRowDepthClass,
    navRowDropClass,
    navRowInteractiveClass,
    navRailDotClass,
    navRailDotToneClass,
    navRailNumberClass,
} from './navClasses';
import { NAV_CHAIN } from './navChain';
import { given } from './navNode';
import type { NavCountTone } from './navNode';
import {
    NAV_COLLAPSED,
    NAV_COUNTS,
    NAV_COUNT_CAP,
    NAV_DEPTH,
    NAV_DRAWER,
    NAV_FOLLOWED,
    NAV_GROUP,
    NAV_NAVIGATE,
} from './navRegistry';
import type { NavNavigate } from './navRegistry';
import { useRowDrop } from './useRowDrop';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type NavItemProps = Omit<AnchorHTMLAttributes<HTMLElement>, 'children' | 'title'> & {
    /** Reaches the row's element: the link, or the `div` of a row without `to`. */
    ref?: Ref<HTMLElement>;
    /** The destination, a path or a route object. With it the row is a link; without it a `div`. */
    to?: LinkTarget;
    /** The current page: drawn as the current row and announced as `aria-current="page"`. */
    current?: boolean;
    /** The row's name, where its content is not plain text; required for such a row in a rail. */
    label?: string;
    /**
     * The leading glyph, a node (the Vue `#icon` slot). A row in a rail needs one. The row draws
     * the svg at 15px in an open column and 16px in the rail, whatever its `className` says. A
     * glyph from `@noix-dev/brix-react/icons` fits: each draws a 2px stroke and no fill, except
     * where its own docblock names its deviation. An icon of your own matches them on a 24 by 24
     * grid with a 2px stroke in `currentColor`, round caps and round joins, and no fill.
     */
    icon?: ReactNode;
    /** What waits behind the row, drawn at its end. 0 or less, or not a finite number, draws nothing. */
    count?: number;
    /** The count's tone. */
    countTone?: NavCountTone;
    /** What a screen reader hears for the count, in place of the number ("3 unread"). */
    countLabel?: string;
    /**
     * Called for a primary press without modifier keys on a row that has a string `to` and no
     * `target` other than `_self`, after the consumer's own `onClick` and not at all when that
     * prevented the default. Cancel the event and route. Given here it stands in for the one
     * `NavSidebar` delivers, and it overrides the application's link door for this row. React-only.
     */
    onNavigate?: NavNavigate;
    /**
     * Whether the row takes what is dragged over it, asked with the native event. Without it the row
     * is no drop target. With it, `onDrop` is called for a drop the row took.
     */
    canDrop?: (event: DragEvent) => boolean;
    /** The row's text, hidden in a rail. */
    children?: ReactNode;
};

/**
 * The text a node holds before anything in it renders: strings and numbers, through elements,
 * fragments and arrays. A COMPONENT yields nothing, because what it draws is not known until it
 * renders, which is the Vue `textOf`'s limit over a component vnode, kept.
 */
function textOf(node: ReactNode): string {
    if (node === null || node === undefined || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number' || typeof node === 'bigint') {
        return String(node);
    }
    if (isValidElement<{ children?: ReactNode }>(node)) {
        return node.type === Fragment || typeof node.type === 'string'
            ? textOf(node.props.children)
            : '';
    }
    if (typeof node === 'object' && Symbol.iterator in node) {
        let out = '';
        for (const member of node as Iterable<ReactNode>) out += textOf(member);
        return out;
    }
    return '';
}

const NAME_GRACE_MS = 1500;

/**
 * One row of the navigation column. With `to` it is a link drawn through the application's link
 * door (`LinkDoorProvider`): the door's component, which must pass the row's props, ref and
 * handlers on to its anchor, or a plain anchor whose press the door's `navigate` routes; with no
 * door, a plain anchor handed `href`. `to` may be a route object, which only a door can draw. An
 * application may also route through `onNavigate` (here, or once on `NavSidebar`), which is
 * called with a string destination and the press for a primary press without modifier keys on a
 * row with no `target` other than `_self`; it cancels the event and routes, and it overrides the
 * door. Without either the anchor is followed as any anchor is. Without `to`, or with a route
 * object no link can be drawn for, the row is a non-interactive `div`, so a dead anchor takes no
 * tab stop.
 *
 * A ROW IN A RAIL NEEDS AN ICON: the label is dropped from view there, so a row with no `icon`
 * draws an empty box. The name it keeps instead comes from `label`, or from the TEXT of its
 * children, and the second half has a hole, so it is stated as a limit and not as a guarantee.
 * `textOf` above walks text, elements, fragments and arrays; a COMPONENT yields nothing, which is
 * the ordinary i18n idiom (`<NavItem to="/a"><Trans /></NavItem>`). Such a row in a rail has no
 * accessible name at all: no `aria-label`, no `title`, no hidden text, and a shut ancestor then
 * prints a bare `·`, because the empty string it registers is not `undefined` and `NavGroup`'s
 * `??` fallback never fires. **`label` IS REQUIRED whenever the row's content is anything but
 * text**, and development warns when a rail row can derive no name (below).
 *
 * WHAT THE ROW DOES NOT TAKE FROM ITS PROPS. `href`, `data-slot`, `aria-current`, `aria-label`
 * and `title` are written after the consumer's props, so the row's own values win, INCLUDING
 * when they are `undefined`, which discards a consumer's own `aria-label` or `title` rather than
 * falling back to it. That is the Vue row's order, kept: `aria-current` is this family's, driven
 * by `current`, and a consumer able to overwrite it could mark a second current row in the same
 * menu. Pass `current` and `label`.
 *
 * A COUNT (`count`, a finite number above 0) is drawn at the row's end: an opaque pill in the
 * column, in `neutral` (`--foreground` on `--muted`) or `danger` (`--destructive-foreground`, which
 * is `--background` where a theme leaves it unbound, on `--destructive`). Its visible text is
 * `aria-hidden` and capped by the column's `countCap` (`99+`); a screen reader hears `countLabel`,
 * else the full number, from a visually hidden span after the label, so a capped count is read as
 * the real one. In the rail a danger count up to `NAV_RAIL_NUMBER_MAX` (9) is a number on the icon
 * and anything else a dot, and the row's `aria-label` carries the count after the label. A count of
 * 0 or less, or one that is not a
 * finite number, draws nothing and adds nothing to the column's `onWaitingChange`.
 *
 * A DROP TARGET (`canDrop`). Something dragged with native drag and drop is asked about on every
 * `dragenter` and `dragover` over the row, with the native event. A row that takes it draws the tree
 * navigation's mark (`data-drop-target`), claims the drag (core's `claimDrop`) and hears the drop
 * through `onDrop`, which is then called for a drop it took and for no other; a refusal draws nothing
 * and sets the drop effect to `none`. Read what is carried with core's `readDragItems`. A row in the
 * rail is a target too; none is in a drawer or with `aria-disabled`. Dropping has no key of its own,
 * so offer the same through an action.
 *
 * THE ICON BOX SIZES ITS DIRECT SVG CHILD (15px open, 16px in a rail, as the record does), so a
 * size class on that svg does not win. An svg nested deeper is not reached.
 *
 * The label is `label` when given and otherwise the children's text, because a group header has
 * to print it. In a collapsed rail the label is dropped from view and the row keeps its name: a
 * link takes `aria-label` and `title`; a row with no `to` is a `div`, on which ARIA prohibits
 * `aria-label`, so it keeps the label as visually hidden text instead (and a `title` for the
 * pointer).
 *
 * The row announces its label and its current state to the enclosing group in a layout effect,
 * so a shut group names the page it holds before the first paint, and withdraws on unmount.
 */
export function NavItem({
    to,
    current,
    label,
    icon,
    count,
    countTone,
    countLabel,
    onNavigate,
    canDrop,
    className,
    children,
    onClick,
    ...rest
}: NavItemProps) {
    const depth = use(NAV_DEPTH);
    const collapsed = use(NAV_COLLAPSED);
    const group = use(NAV_GROUP);
    const delivered = use(NAV_NAVIGATE);
    const followed = use(NAV_FOLLOWED);
    // Inside a flyout panel, where a current row draws no bar (see `navRowBarlessClass`).
    const inPanel = use(NAV_CHAIN) !== null;
    const navigate = onNavigate ?? delivered;
    const linkDoor = useLinkDoor();
    const link = linkDoor(to, {
        ...anchorOptionsOf(rest),
        onNavigate: navigate,
        addressOnly: true,
    });

    const text = (label ?? textOf(children)).trim();
    const isCurrent = !!current;

    useLayoutEffect(
        () => group?.register({ label: text, current: isCurrent }),
        [group, text, isCurrent],
    );

    const cap = use(NAV_COUNT_CAP);
    const counts = use(NAV_COUNTS);
    const shown = isNavCount(count);
    const tone: NavCountTone = countTone ?? 'neutral';
    // What a screen reader hears: the caller's words, else the full number, never the cap.
    const spoken = shown ? (countLabel ?? String(count)) : '';
    // The row's name in the rail, where no label is drawn: the label, then the count.
    const railName = shown && text ? `${text}, ${spoken}` : text;
    const counted = shown ? count : 0;
    // A row with nothing to count adds nothing, and registering it would render the column again.
    useLayoutEffect(() => (counted > 0 ? counts?.register(counted) : undefined), [counts, counted]);

    /**
     * THE WARNING FOR A RAIL ROW THAT HAS NO NAME, which is the one case where this component
     * can draw something a screen reader cannot read at all. For a row with `to` that is WCAG
     * 4.1.2 and 2.4.4, and silent: the row still draws its icon, so nothing looks wrong.
     *
     * `Dialog`'s shape exactly, and for its reasons: the same `process.env.NODE_ENV` guard, and
     * the same grace period, because a label loaded from an API arrives after the first render
     * and a check at that moment would cry wolf. It is dropped when the name turns up or the row
     * unmounts, so the warning is only printed for a row that is still nameless.
     *
     * THE MESSAGE SAYS WHEN THE CONSUMER DID PASS A NAME. `aria-label` and `title` given as
     * props are discarded (see above), so a consumer who plainly named the row would otherwise
     * be told it has no name without being told why.
     */
    const nameless = collapsed && text === '';
    const dropped = (['aria-label', 'title'] as const).filter((name) => name in rest);
    const latest = useRef({ nameless, dropped });
    useEffect(() => {
        latest.current = { nameless, dropped };
    });
    useEffect(() => {
        if (!nameless || process.env.NODE_ENV === 'production') return;
        if (typeof document === 'undefined') return;
        const timer = setTimeout(() => {
            if (!latest.current.nameless) return;
            const names = latest.current.dropped;
            console.warn(
                'Warning: a `NavItem` in a collapsed rail has no accessible name.\n\n' +
                    'The rail draws no labels, and the children yielded no text to keep as one — ' +
                    'a component among them (an i18n `<Trans />`) renders none that can be read ' +
                    'here. Pass `label`.' +
                    (names.length > 0
                        ? `\n\nThe ${names.map((name) => `\`${name}\``).join(' and ')} passed as ` +
                          'a prop is not used: `NavItem` sets its own name from `label` and ' +
                          'discards that prop.'
                        : ''),
            );
        }, NAME_GRACE_MS);
        return () => clearTimeout(timer);
    }, [nameless]);

    function handleClick(event: MouseEvent<HTMLElement>) {
        onClick?.(event);
        if (link === null) return;
        // Read before the routing, which cancels the press it routes.
        const follows = !event.defaultPrevented && followsInPlace(event);
        link.follow(event);
        // A drawer that closes on navigation is told after the routing, whether or not the
        // routing cancelled the press.
        if (follows) followed?.();
    }

    const disabled = rest['aria-disabled'] === true || rest['aria-disabled'] === 'true';
    const drop = useRowDrop(use(NAV_DRAWER) || disabled ? undefined : canDrop, text, rest);

    // An anchor, the door's link component or a `div`, which take the same props here; the
    // element type is chosen at run time, so it is typed as any element.
    const Row = (link === null ? 'div' : link.as) as ElementType;
    return (
        <Row
            {...rest}
            {...link?.props}
            {...drop.props}
            data-slot="nav-item"
            aria-current={current ? 'page' : undefined}
            aria-label={collapsed && link && text ? railName : undefined}
            title={collapsed && text ? text : undefined}
            className={cn(
                navRowClass,
                navRowDepthClass(depth),
                link && navRowInteractiveClass,
                current && navRowCurrentClass,
                current && inPanel && navRowBarlessClass,
                collapsed && navRowCollapsedClass,
                drop.marked && navRowDropClass,
                className,
            )}
            onClick={handleClick}
        >
            {given(icon) ? (
                <span
                    data-slot="nav-icon"
                    className={cn(
                        navIconClass,
                        current ? navIconCurrentClass : navIconRestClass,
                        collapsed && navIconRailClass,
                    )}
                >
                    {icon}
                </span>
            ) : null}
            {!collapsed ? (
                <span className={navLabelClass}>{children}</span>
            ) : !link ? (
                <span className="sr-only">{railName}</span>
            ) : null}
            {!shown ? null : collapsed ? (
                tone === 'danger' && count <= NAV_RAIL_NUMBER_MAX ? (
                    <span aria-hidden="true" className={navRailNumberClass}>
                        {String(count)}
                    </span>
                ) : (
                    <span
                        aria-hidden="true"
                        className={cn(navRailDotClass, navRailDotToneClass[tone])}
                    />
                )
            ) : (
                <>
                    <span aria-hidden="true" className={cn(navCountClass, navCountToneClass[tone])}>
                        {cap !== undefined && count > cap ? `${cap}+` : String(count)}
                    </span>
                    <span className="sr-only">{spoken}</span>
                </>
            )}
        </Row>
    );
}
