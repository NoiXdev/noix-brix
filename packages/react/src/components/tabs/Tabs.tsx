import {
    useCallback,
    useEffect,
    useId,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import type {
    CSSProperties,
    ComponentPropsWithRef,
    ElementType,
    FocusEvent,
    KeyboardEvent,
    MouseEvent,
    ReactNode,
    Ref,
    RefObject,
} from 'react';
import { Tabs as TabsPrimitive } from 'radix-ui';
import { scrollActiveTab, type BreakpointName } from '@noix-dev/brix-core';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { useLinkDoor } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useControllableState } from '../../lib/useControllableState';
import { Badge, stateToneClasses } from '../badge';
import { Button } from '../button';
import { reasonOf } from '../button/busy';
import { CheckIcon } from '../icon';
import {
    MenuContent,
    MenuItem,
    MenuRadioGroup,
    MenuRadioItem,
    MenuRoot,
    MenuTrigger,
    menuItemHintClass,
} from '../menu';
import { Tooltip } from '../tooltip';
import type { TabItem, TabsChange } from './tabItem';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type TabsProps = Omit<
    ComponentPropsWithRef<'div'>,
    'defaultValue' | 'onChange' | 'children' | 'role' | 'dir'
> & {
    /** The tabs, in order: each a `value`, a `label`, and optionally a count, a tag or `disabled`. */
    items: TabItem[];
    /** The active tab. Give it and the caller owns it; leave it out and the bar keeps its own. */
    value?: string;
    /**
     * The tab the bar starts on while it keeps its own value. Defaults to the first item; a bar
     * of links without it marks no link current.
     */
    defaultValue?: string;
    /** Called with the `value` of the tab a person chose, and how the change came. */
    onValueChange?: (value: string, change: TabsChange) => void;
    /**
     * The tab list's accessible name. Required: a page with two of them must not
     * have two unnamed lists.
     */
    listLabel: string;
    /**
     * The panel of each tab, by the item's `value`. A tab with no entry has an empty panel. This
     * is the Vue family's slot per item, named after its value: those slots take no props, so
     * the translation is a map of nodes and not a render function.
     */
    panels?: Record<string, ReactNode>;
    /**
     * Keep every panel mounted and hide the inactive ones, instead of mounting
     * a panel when its tab is chosen.
     *
     * For a page whose panels fetch on mount, the default costs a request and a
     * loading flash on every switch back. Set this where the page has already
     * loaded what the panels show; leave it alone where a panel is expensive and
     * most readers never open it.
     */
    forceMount?: boolean;
    /**
     * `underline` is the page's own tab bar. `pill` is for a second set nested
     * inside a panel — two underlined bars on one screen read as one bar that
     * has lost its place, so the inner set has to look different in kind.
     */
    variant?: 'underline' | 'pill';
    /** `tabs` is a tab bar over its panels; `links` a bar of links, one per item's `to`. */
    kind?: 'tabs' | 'links';
    /** `automatic` selects the tab the arrows move to; `manual` waits for Enter or Space. */
    activationMode?: 'automatic' | 'manual';
    /** A count above it reads `<cap>+`; the full number is read. A positive integer, or ignored. */
    countCap?: number;
    /**
     * Called for a primary press without modifier keys on a link of a link bar with a string `to`,
     * and not when the press was already cancelled. Cancel the event and route. It overrides the
     * application's link door. Without it or a door the anchor is followed as any anchor is.
     * React-only.
     */
    onNavigate?: LinkNavigate;
    /** What an underline bar does when its tabs do not fit: scroll (default), wrap, or a menu. */
    overflow?: 'scroll' | 'wrap' | 'menu';
    /** With `overflow="menu"`, the breakpoint below which the bar is a menu. `md` when absent. */
    menuBelow?: BreakpointName;
    /**
     * Classes for the bar, the `div` around the tab list (`data-slot="tabs-bar"`), merged after
     * its own, so a consumer class replaces the underline bar's rule (`border-b-0`, say). While
     * `overflow="menu"` draws the menu button there is no bar, and the class is not applied.
     */
    barClass?: string;
};

/**
 * The control-state recipe's focus ring, whole: full strength, 2px, and a 2px gap of
 * `--background`. `--ring` and `--primary` are one colour in five of six theme/mode pairs,
 * so on an active pill (a `--primary` edge) a ring without the gap measures 1.00 against it.
 */
/** A toned count: the tone's classes over an opaque `--background` pill. */
const TONED_COUNT_GROUND = 'bg-background rounded-full';
const TONED_COUNT = 'rounded-full px-1.5 text-[10px] leading-4 font-extrabold tabular-nums';

const FOCUS_RING =
    'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/**
 * A disabled tab's fade, keyed on `aria-disabled`, which neither engine writes. The tab is never
 * given `opacity-50`, which would halve the focus ring it draws (a halved ring is no indicator,
 * CLAUDE.md "Focus"): its own children are drawn at half opacity (the tag, the label, the count),
 * and its own edge and fill at half strength. A resting tab keeps its ink under the pointer. The
 * reason's box (`data-slot="tabs-reason"`) is left out of the fade: under a portal target of
 * `null` the reason's tooltip is drawn in that box, inside the tab, and must not be faded with it.
 */
const TAB_OFF =
    'aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground';

/**
 * The box a reason's parts are drawn in inside the tab: no box of its own (`contents`), out of
 * the fade, and hidden from assistive technology, so a tooltip drawn in place (a portal target of
 * `null`) adds nothing to the tab's name. The hidden text inside it is still read, because the
 * tab's `aria-describedby` names it, and a description reads a hidden element it names.
 */
const REASON_BOX = 'contents';

/** A menu row with a reason: the label, and the reason under it as the row's second line. */
const MENU_REASON_ROW = 'flex flex-col';
const TAB_OFF_UNDERLINE = 'aria-disabled:data-[state=active]:border-b-primary/50';
const TAB_OFF_PILL =
    'aria-disabled:data-[state=inactive]:border-border/50 aria-disabled:data-[state=active]:border-primary/50 aria-disabled:data-[state=active]:bg-accent-tint/50';

/** Whether an item is disabled: `disabled`, or a reason, which disables it. */
function isOff(item: TabItem): boolean {
    return item.disabled === true || reasonOf(item.disabledReason) !== null;
}

const ANCHOR_EVENTS = {
    onPointerMove: 'pointermove',
    onPointerLeave: 'pointerleave',
    onPointerDown: 'pointerdown',
    onFocus: 'focus',
    onBlur: 'blur',
    onClick: 'click',
} as const;

/** The tab a reason's element sits in. */
function hostOf(note: HTMLElement | null): HTMLElement | null {
    return note?.closest<HTMLElement>('[data-slot="tabs-trigger"]') ?? null;
}

/**
 * The tooltip's trigger for a reason drawn inside the tab: it draws nothing of its own and hands
 * the engine the tab its reason's element sits in, so the tooltip opens and is placed against the
 * tab without wrapping it. A wrapper would make a reason that arrives or leaves mount the tab
 * again, and the focus on it would be lost. The engine's listeners are bound on the tab; the
 * engine's attributes are not written, so the open tooltip is not added to the tab's description
 * and the reason is read once. `Button`'s reason anchor, restated.
 */
function ReasonAnchor({
    note,
    ref,
    ...given
}: {
    note: RefObject<HTMLElement | null>;
    ref?: Ref<HTMLElement>;
} & Record<string, unknown>) {
    const latest = useRef(given);
    useLayoutEffect(() => {
        latest.current = given;
    });
    useImperativeHandle(ref, () => hostOf(note.current) as HTMLElement, [note]);
    useEffect(() => {
        const host = hostOf(note.current);
        if (!host) return;
        const bound = Object.entries(ANCHOR_EVENTS).map(([name, type]) => {
            const listener = (event: Event) => {
                const handler = latest.current[name];
                if (typeof handler === 'function') (handler as (event: Event) => void)(event);
            };
            host.addEventListener(type, listener);
            return () => host.removeEventListener(type, listener);
        });
        return () => bound.forEach((unbind) => unbind());
    }, [note]);
    return null;
}

/**
 * A reason's parts inside the tab, in the reason's box: its hidden element, which the tab's
 * `aria-describedby` names (`hidden`, so it is no part of the tab's name), and the tooltip that
 * shows it on hover and on keyboard focus. The id is taken here, so only a tab with a reason takes one, and every other id
 * on the page (the library's tab and panel ids among them) stays what it was.
 */
function TabReason({
    value,
    reason,
    onId,
}: {
    value: string;
    reason: string;
    onId: (value: string, id: string | null) => void;
}) {
    const id = useId();
    const note = useRef<HTMLSpanElement | null>(null);
    useLayoutEffect(() => {
        onId(value, id);
        return () => onId(value, null);
    }, [value, id, onId]);
    return (
        <span data-slot="tabs-reason" aria-hidden="true" className={REASON_BOX}>
            <Tooltip trigger={<ReasonAnchor note={note} />} content={reason} />
            <span id={id} ref={note} hidden data-slot="tabs-reason-text">
                {reason}
            </span>
        </span>
    );
}

/** Counts the menu buttons drawn, for an id that moves no generated id of the library. */
let menuSeq = 0;

/** The menu's own width alias, set where the library declares the trigger's width. */
const TRIGGER_WIDTH = {
    '--reka-dropdown-menu-trigger-width': 'var(--radix-dropdown-menu-trigger-width)',
} as CSSProperties;

/**
 * A tab bar with one panel per item, found in `panels` by the item's `value`.
 *
 * Controlled when `value` is given, like the rest of this package's stateful components: the
 * caller owns the value. A page that keeps it in the URL lands on the tab that was meant after
 * a reload, or when someone follows a link.
 *
 * Keyboard, as the ARIA tabs pattern: the left and right arrows move to the previous or next
 * tab and select it (a disabled tab is focused and not selected), **wrapping at the ends** (a tab bar is the radio-group shape in
 * CLAUDE.md's "Keyboard ends", not the listbox one), and Home and End jump to the first and
 * last. The suite drives each of these.
 *
 * Focus is the recipe ring, full strength with a gap of `--background`. The underline
 * bar scrolls sideways, and a scrolling axis clips the other one too, so the scroller
 * (the tab list) extends 4px past the triggers — exactly the ring's 2px gap plus its 2px
 * width — with `py-1 -my-1`: padding for the ring, an equal negative margin so the
 * triggers do not move. The 1px rule is the border of a non-scrolling parent, because a
 * border on the scroller would sit outside its clip; the active underline, drawn on the
 * trigger, then meets the rule instead of floating above it.
 *
 * The scroller takes `no-scrollbar`, and that is load-bearing: a space-taking horizontal
 * scrollbar sits in the band below the triggers and floats the underline off the rule by its
 * height (15px measured) whenever the list overflows. The cost is that an overflowing bar
 * shows no scrollbar, only clipped text at the edge. Recorded, with two cues that could be
 * added later (an edge fade, arrow buttons), in `docs/design/README.md`, together with two
 * more residuals: the scroller's 4px band above the triggers takes pointer events meant for
 * whatever precedes the bar, and a caller's `overflow-hidden` flush against the top of a
 * Tabs clips the ring's 4px.
 *
 * THE ACTIVE TAB IS KEPT IN VIEW. With `overflow` `scroll` or `menu` (above the breakpoint), the tab
 * list is scrolled, by the list's own `scrollLeft` and never an ancestor or the page, so that the
 * active trigger is whole inside it by the least distance, with the focus ring's 4px kept at the
 * edge: at once as the bar mounts or replaces the menu button, and on a change of value smoothly
 * unless the person prefers reduced motion. Nothing moves where the bar does not overflow, with
 * `wrap`, in the pill variant, or while the menu button is drawn. The list keeps a 4px
 * `scroll-padding-inline`, so the browser's own scroll to a focused trigger leaves the same room, and
 * a key press along the bar is not fought. A bar whose list goes from no width to a width (a hidden
 * parent shown, also after it was placed) is placed again, because the engine drops a hidden box's
 * scroll position. The sum and the scrolling are core's
 * `scrollActiveTab` and `tabScrollTarget`, right-to-left included. A bar that gains tabs, is
 * resized later or loads its font after the value last changed is not followed.
 *
 * Wraps the Radix tabs rather than being a row of buttons: that is what makes the arrow keys,
 * the roving tabindex and the trigger/panel wiring correct. The wiring in particular is the
 * library's to do — it gives every instance its own id prefix and points each trigger's
 * aria-controls at its panel. Setting our own ids here would point the triggers at elements
 * that do not exist, so none of that is overridden.
 *
 * Every panel is handed to the library as force-mounted, and this component hides the
 * inactive ones and renders their content only while they are selected (or `forceMount`):
 * that keeps the DOM the Vue family has, where an inactive panel is a hidden element and every
 * trigger's `aria-controls` names something that exists. Left to itself the library removes
 * an inactive panel altogether.
 *
 * `activationMode="manual"` hands the library the manual mode: the arrows move focus only, and
 * Enter or Space selects. Every value change says how it came, as the second argument of
 * `onValueChange`: `{ source: 'keyboard' }` for a change that follows a key press on the list
 * (an arrow, Home, End, Enter, Space), `{ source: 'pointer' }` otherwise. A page that keeps the
 * tab in the URL replaces the history entry on a `keyboard` change, so that walking the tabs with
 * the arrows leaves one entry, and pushes one on a `pointer` change, so that Back returns to the
 * tab before.
 *
 * AN ENTER OR SPACE THAT CHOOSES A TAB IS SPENT. Once it has asked for the change its default is
 * cancelled, so a question the change opens at once ("Discard the changes?") and that takes the
 * focus is not answered by the same key press. A consumer's `onKeyDown` on the root runs after
 * that and sees `defaultPrevented`, and the browser sends no `click` for the key. A key that
 * chooses nothing (the current tab's, a disabled tab's) is left alone, and so is every key on a
 * link bar, where Enter follows the link.
 *
 * `kind="links"` draws the bar as links: a `nav` named by `listLabel`, one link per item, drawn
 * through the application's link door (`LinkDoorProvider`), else an anchor with `href={to}`. An
 * application may also route through `onNavigate`, which is called with a string destination and
 * the press for a primary press without modifier keys; it cancels the event and routes, and it
 * overrides the door. The
 * item whose `value` is the current value (`value`, else `defaultValue`) carries
 * `aria-current="page"` and `data-state="active"`, so it is drawn with the active tab's classes;
 * with neither, no link is current (a tab bar falls back to its first item, a link bar does not).
 * No tab roles and no panels are drawn, the arrow keys do nothing (each link is an ordinary tab
 * stop), and `onValueChange` is not called: the page below is the router's. An item without `to`
 * is drawn as plain text in the resting look, with a development warning.
 * The page finds the current item from the route: `currentLinkItem(items, path)` from
 * `@noix-dev/brix-core` gives the value of the item whose `to` names the path or a place above it,
 * by whole segments, for `value`. A disabled item is not skipped there: leave it out of `items` to
 * skip it.
 *
 * A RUN-TIME ACCENT. The current marker (the underline, or the pill's edge) is drawn in
 * `--primary`, so a colour known only at run time, such as a branch's own, reaches it through the
 * tokens package's runtime accent and needs nothing of the bar's own: `applyAccent(element,
 * colour)` from `@noix-dev/brix-tokens/accent` (ADR 0033), on the element round the bar or any
 * element above it, and `clearAccent(element)` when that element goes away. It needs a
 * `data-brix-theme` at or above the element, or the theme's grounds passed in. It rebinds the
 * whole primary family on that subtree, so the current tab's text, the count tag and the focus
 * ring follow the marker; the text and the ring are moved in lightness until they clear their
 * floors, so the text stays on its gated pair. The marker is the colour itself, never moved: it is
 * a non-text indicator, held to 3:1 against the page, and whether a colour clears that is the
 * caller's to read in the report `applyAccent` returns (its `ok`, and each entry's `passes`). The
 * pill's current tab sits on `--accent-tint`. Under `applyAccent` that tint is written as an
 * opaque value and can be measured; the case no figure measures is the theme's own tint, where a
 * theme writes it as a `color-mix()` (kingfisher dark) and no accent is applied.
 *
 * A count with `countLabel`, or one above `countCap`, keeps its number visible and hidden from
 * assistive technology, and an `sr-only` span holds what is read: `countLabel`, else the full
 * number. Above the cap the visible number reads `<cap>+`. A `countCap` that is not a positive
 * integer is ignored.
 *
 * TONED COUNTS. An item with `countTone` draws its count in that state tone (`stateToneClasses`)
 * on an opaque `--background` pill, in both variants, so the tone reads as its gated wash over the
 * page even on the active pill's `--accent-tint`. An item without it keeps the bar's count look
 * (owner decision O13: the default is not moved to `info`).
 *
 * OVERFLOW. `overflow="scroll"` (the default) is the scrolling bar. `wrap` lets the underline bar
 * wrap into rows instead; the pill variant already wraps. `menu` keeps the scrolling bar from
 * `menuBelow` (`md` by default) up and, below it, draws one menu button showing the current tab's
 * label and count, named by the label and the count's accessible text. Its rows are radio rows, or
 * link rows with `kind="links"` (handed to `onNavigate` as the bar's links are), each count as the
 * row's hint; choosing one calls `onValueChange` with the source the press had and hands focus
 * back to the button. A link row closes the menu as it is followed, also when `onNavigate`
 * cancels the event, and the current one carries a tick. A row's hint is what the bar draws
 * (`countLabel`, else the count, `<cap>+` above the cap) with the full number read in its place.
 * The button takes the full width and the menu its width. Only the strip and the menu button swap
 * at the breakpoint: the root and the panels are one tree in both forms, so crossing it never
 * remounts a panel (a typed value and the focus inside it stay), and below it each panel is still
 * a `tabpanel`, named by the menu button. Where `matchMedia` is missing (a server, jsdom) the bar
 * is drawn.
 *
 * DISABLED TABS. An item with `disabled`, or with `disabledReason` (which disables it and wins), is
 * drawn faded and carries `aria-disabled="true"`, and is never chosen: a press on it, Enter or
 * Space on it and the selection that follows the arrows call nothing. It stays focusable and in
 * the arrow sequence, so the arrows and Home and End still land on it (the ARIA tabs pattern keeps
 * a disabled tab discoverable), and the library is not told it is disabled, because the library
 * would take it out of both. An active tab that is disabled stays active and keeps its panel. The
 * fade never halves the focus ring: the tab's children are drawn at half opacity and its own
 * edge and fill at half strength, the element itself keeps full opacity, and the pointer changes
 * nothing. With `kind="links"` a disabled item is no link: a `span` with `role="link"`, a tab
 * stop, that navigates nowhere and is never handed to `onNavigate`. In the overflow menu its row
 * is a disabled row, faded and skipped, which cannot be chosen and does not show the reason. A
 * reason is a hidden element inside the tab, which its `aria-describedby` names, and a tooltip
 * that shows it on hover and on keyboard focus, anchored to the tab from inside (as `Button`'s
 * `disabledReason` is), so a reason that arrives or leaves does not mount the tab again.
 */
export function Tabs({
    items,
    value,
    defaultValue,
    onValueChange,
    listLabel,
    panels,
    forceMount,
    variant,
    kind,
    activationMode = 'automatic',
    countCap,
    onNavigate,
    overflow,
    menuBelow,
    barClass,
    className,
    ...consumer
}: TabsProps) {
    // The library spreads a consumer's props over its own state attributes, so these never
    // reach it.
    const rest: Record<string, unknown> = { ...consumer };
    for (const name of ['data-state', 'data-orientation', 'dir']) delete rest[name];

    /**
     * Set by a key press on the list for the change that follows it, and cleared by that change,
     * by the next pointer or mouse press on the list (an assistive technology's simulated press
     * sends no pointer event) and when focus leaves the list, so a stale flag never names a later
     * change `keyboard`. The library moves focus on a timer after an arrow, inside the list, so
     * the flag cannot end with the task.
     */
    const keyed = useRef(false);
    /** Whether the key press now on the list has chosen a tab, so that the list cancels it. */
    const acted = useRef(false);
    const linkDoor = useLinkDoor();
    const [current, setCurrent] = useControllableState<string>({
        value,
        defaultValue: defaultValue ?? items[0]?.value ?? '',
        onChange: (next) => {
            const source = keyed.current ? 'keyboard' : 'pointer';
            keyed.current = false;
            onValueChange?.(next, { source });
        },
    });
    const links = kind === 'links';
    // The one place a change is refused: a press, Enter, Space and the selection that follows the
    // arrows all reach the library's change, which the library is never told to skip.
    const choose = (next: string) => {
        const target = items.find((item) => item.value === next);
        if (target && isOff(target)) {
            keyed.current = false;
            return;
        }
        acted.current = true;
        setCurrent(next);
    };
    // The ids of the reasons' hidden elements, by item value, each taken by that element's own
    // component while its reason is there, so a bar without a reason takes no id.
    const [reasonIds, setReasonIds] = useState<Record<string, string>>({});
    const onReasonId = useCallback((item: string, id: string | null) => {
        setReasonIds((was) => {
            if (id === null ? !(item in was) : was[item] === id) return was;
            const next = { ...was };
            if (id === null) delete next[item];
            else next[item] = id;
            return next;
        });
    }, []);
    const reasonOfItem = (item: TabItem) => reasonOf(item.disabledReason);
    /** What a disabled item adds: `aria-disabled` and its reason as the description. */
    const offProps = (item: TabItem): Record<string, unknown> => {
        if (!isOff(item)) return {};
        const id = reasonOfItem(item) === null ? undefined : reasonIds[item.value];
        return { 'aria-disabled': 'true', ...(id === undefined ? {} : { 'aria-describedby': id }) };
    };

    useEffect(() => {
        if (!links || process.env.NODE_ENV === 'production') return;
        for (const item of items) {
            if (!item.to && !isOff(item)) {
                console.warn(
                    `Warning: the \`Tabs\` link item "${item.value}" has no \`to\`.\n\n` +
                        'A link bar draws an item without `to` as plain text. Give it `to`.',
                );
            }
        }
    }, [links, items]);

    const pill = variant === 'pill';
    // The menu button's id, which names the panels while the bar is a menu. A counter of its own,
    // not `useId()`: that would move the library's generated ids in every existing bar. The menu
    // is drawn on the client only (the server draws the bar), so no hydration has to agree.
    const [menuId] = useState(() => `brix-tabs-menu-${++menuSeq}`);
    const [menuOpen, setMenuOpen] = useState(false);
    const listClass = pill
        ? 'flex flex-wrap gap-1'
        : overflow === 'wrap'
          ? 'flex flex-wrap gap-0.5 px-2.5'
          : 'no-scrollbar scroll-px-1 flex gap-0.5 -my-1 overflow-x-auto px-2.5 py-1';
    // Whether the viewport is at `menuBelow` or wider; true where it cannot be asked.
    const wide = useBreakpoint(menuBelow ?? 'md', { initial: true });
    const menuMode = overflow === 'menu' && !wide;
    // The active tab is brought into view by scrolling the list, at once on mount and when the bar
    // replaces the menu, and on a change of value smoothly unless reduced motion is asked for
    // (core's `scrollActiveTab`). Keyboard focus already scrolls itself to the trigger it moves to, which
    // then needs no move.
    const bar = useRef<HTMLDivElement>(null);
    const drawn = useRef<boolean | null>(null);
    const scrolls = !pill && overflow !== 'wrap';
    useLayoutEffect(() => {
        const jump = drawn.current !== !menuMode;
        drawn.current = !menuMode;
        return scrolls && !menuMode ? scrollActiveTab(bar.current, jump) : undefined;
    }, [current, menuMode, scrolls]);
    const triggerClass = cn(
        FOCUS_RING,
        'inline-flex items-center gap-1.5 whitespace-nowrap',
        pill
            ? 'border-border text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-accent-tint data-[state=active]:text-primary-on-wash rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold'
            : 'text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold',
        TAB_OFF,
        pill ? TAB_OFF_PILL : TAB_OFF_UNDERLINE,
    );
    /** On a pill the wash is the selected state, so the count needs its own ground. */
    const countClass = pill
        ? 'bg-background text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold'
        : 'bg-accent-tint text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold';

    const cap = Number.isInteger(countCap) && (countCap as number) > 0 ? countCap : undefined;
    /** The visible count, and the text read in its place when it differs (else `undefined`). */
    const countParts = (item: TabItem): { shown: string; read: string | undefined } => {
        const count = item.count ?? 0;
        const capped = cap !== undefined && count > cap;
        return {
            shown: capped ? `${cap}+` : String(count),
            read: item.countLabel ?? (capped ? String(count) : undefined),
        };
    };
    /** A count's visible part: toned on an opaque ground, or the bar's own look. */
    const countNode = (item: TabItem, extra: Record<string, unknown>): ReactNode =>
        item.countTone ? (
            <span {...extra} className={TONED_COUNT_GROUND}>
                <span className={cn(stateToneClasses[item.countTone], TONED_COUNT)}>
                    {countParts(item).shown}
                </span>
            </span>
        ) : (
            <span {...extra} className={countClass}>
                {countParts(item).shown}
            </span>
        );
    /**
     * A link bar item's link, or `null` for plain text (no `to`, nothing to draw it with, or a
     * disabled item, which is no link and is never handed to `onNavigate`).
     */
    const tabLink = (item: TabItem) =>
        links && !isOff(item) ? linkDoor(item.to, { onNavigate, addressOnly: true }) : null;

    // One tree for both kinds, so the classes are written once: a link bar swaps the library's
    // parts for a plain root, a `nav` and anchors, and draws no panels.
    const Root: ElementType = links ? 'div' : TabsPrimitive.Root;
    const List: ElementType = links ? 'nav' : TabsPrimitive.List;
    const rootProps = links ? {} : { value: current, onValueChange: choose, activationMode };
    const listProps = links
        ? { 'data-kind': 'links' }
        : {
              onKeyDownCapture: () => {
                  keyed.current = true;
                  acted.current = false;
              },
              // After the tab's own handler, which has asked for the change by now, and before a
              // consumer's on the root.
              onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
                  if (acted.current && (event.key === 'Enter' || event.key === ' ')) {
                      event.preventDefault();
                  }
              },
              onPointerDownCapture: () => {
                  keyed.current = false;
              },
              onMouseDownCapture: () => {
                  keyed.current = false;
              },
              onBlur: (event: FocusEvent<HTMLElement>) => {
                  const next = event.relatedTarget;
                  if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
                      keyed.current = false;
                  }
              },
          };
    /**
     * A trigger's value for the library, or a link's destination and state in a link bar. A
     * disabled link item is no link; in the bar it is a tab stop named a link that navigates
     * nowhere, and in the menu (`row`) the library's disabled row, whose role and state are the
     * library's.
     */
    const itemProps = (item: TabItem, row = false): Record<string, unknown> => {
        if (!links) return { value: item.value, ...offProps(item) };
        // A link bar never changes its value, so it has no first-item fallback: with neither
        // `value` nor `defaultValue` no link is the current page.
        const active = item.value === (value ?? defaultValue);
        if (isOff(item)) {
            return {
                ...(row ? {} : { role: 'link', tabIndex: 0, ...offProps(item) }),
                'data-state': active ? 'active' : 'inactive',
                'aria-current': active ? 'page' : undefined,
            };
        }
        const link = tabLink(item);
        if (link === null) return { 'data-state': 'inactive' };
        return {
            ...link.props,
            onClick: (event: MouseEvent<HTMLAnchorElement>) => {
                link.follow(event);
            },
            'data-state': active ? 'active' : 'inactive',
            'aria-current': active ? 'page' : undefined,
        };
    };

    const currentValue = links ? (value ?? defaultValue) : current;
    const chosen = items.find((item) => item.value === currentValue);
    const chosenCount = chosen?.count ?? 0;
    const menuName = !chosen
        ? listLabel
        : chosenCount > 0
          ? `${chosen.label}, ${countParts(chosen).read ?? countParts(chosen).shown}`
          : chosen.label;
    /** A menu row's hint: what the bar draws, and the full text read when that differs. */
    const hintParts = (item: TabItem): { shown: string; read: string | undefined } => {
        const shown = item.countLabel ?? countParts(item).shown;
        const read = item.countLabel ?? String(item.count ?? 0);
        return { shown, read: read === shown ? undefined : read };
    };
    /** The visible half of a row's hint; the read half is written beside each use. */
    const hint = (item: TabItem): ReactNode => (
        <span
            aria-hidden={hintParts(item).read !== undefined ? 'true' : undefined}
            className={menuItemHintClass}
        >
            {hintParts(item).shown}
        </span>
    );
    const pick = (next: string) => {
        if (next !== current) choose(next);
        else keyed.current = false;
    };
    // Below `menuBelow` the bar is one menu button; drawn only in menu mode.
    const menu = menuMode ? (
        <MenuRoot modal={false} open={menuOpen} onOpenChange={setMenuOpen}>
            <MenuTrigger asChild>
                <Button
                    id={menuId}
                    type="button"
                    variant="outline"
                    data-testid="tabs-menu"
                    aria-label={menuName}
                    className="w-full justify-between"
                >
                    <span className="inline-flex items-center gap-1.5">
                        <span>{chosen?.label}</span>
                        {chosen && chosenCount > 0 ? (
                            chosen.countTone ? (
                                <span aria-hidden="true" className={TONED_COUNT_GROUND}>
                                    <span
                                        className={cn(
                                            stateToneClasses[chosen.countTone],
                                            TONED_COUNT,
                                        )}
                                    >
                                        {countParts(chosen).shown}
                                    </span>
                                </span>
                            ) : (
                                <span aria-hidden="true" className={countClass}>
                                    {countParts(chosen).shown}
                                </span>
                            )
                        ) : null}
                    </span>
                    <CaretGlyph direction="down" className="size-3.5" />
                </Button>
            </MenuTrigger>
            <MenuContent
                align="start"
                className="min-w-(--reka-dropdown-menu-trigger-width)"
                style={TRIGGER_WIDTH}
                onKeyDownCapture={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') keyed.current = true;
                }}
            >
                {links ? (
                    items.map((item) => {
                        const Item: ElementType = tabLink(item)?.as ?? 'span';
                        const props = itemProps(item, true);
                        const follow = props.onClick as
                            ((event: MouseEvent<HTMLAnchorElement>) => void) | undefined;
                        const isCurrent = item.value === currentValue;
                        return (
                            <MenuItem key={item.value} asChild disabled={isOff(item)}>
                                <Item
                                    {...props}
                                    // The library skips its own close on a cancelled click, so a
                                    // row `onNavigate` routed closes the menu here.
                                    onClick={
                                        follow
                                            ? (event: MouseEvent<HTMLAnchorElement>) => {
                                                  follow(event);
                                                  if (event.defaultPrevented) setMenuOpen(false);
                                              }
                                            : undefined
                                    }
                                    data-testid={`tabs-menu-${item.value}`}
                                    className={isCurrent ? 'pr-8' : undefined}
                                >
                                    {isCurrent ? (
                                        <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
                                            <CheckIcon />
                                        </span>
                                    ) : null}
                                    {reasonOfItem(item) === null ? (
                                        <span>{item.label}</span>
                                    ) : (
                                        <span className={MENU_REASON_ROW}>
                                            <span>{item.label}</span>
                                            <span
                                                data-slot="tabs-menu-reason"
                                                className={menuItemHintClass}
                                            >
                                                {reasonOfItem(item)}
                                            </span>
                                        </span>
                                    )}
                                    {(item.count ?? 0) > 0 ? hint(item) : null}
                                    {(item.count ?? 0) > 0 && hintParts(item).read !== undefined ? (
                                        <span className="sr-only">{hintParts(item).read}</span>
                                    ) : null}
                                </Item>
                            </MenuItem>
                        );
                    })
                ) : (
                    <MenuRadioGroup value={current}>
                        {items.map((item) => (
                            <MenuRadioItem
                                key={item.value}
                                value={item.value}
                                disabled={isOff(item)}
                                data-testid={`tabs-menu-${item.value}`}
                                onSelect={() => pick(item.value)}
                            >
                                {reasonOfItem(item) === null ? (
                                    <span>{item.label}</span>
                                ) : (
                                    <span className={MENU_REASON_ROW}>
                                        <span>{item.label}</span>
                                        <span
                                            data-slot="tabs-menu-reason"
                                            className={menuItemHintClass}
                                        >
                                            {reasonOfItem(item)}
                                        </span>
                                    </span>
                                )}
                                {(item.count ?? 0) > 0 ? hint(item) : null}
                                {(item.count ?? 0) > 0 && hintParts(item).read !== undefined ? (
                                    <span className="sr-only">{hintParts(item).read}</span>
                                ) : null}
                            </MenuRadioItem>
                        ))}
                    </MenuRadioGroup>
                )}
            </MenuContent>
        </MenuRoot>
    ) : null;

    return (
        <Root {...rest} {...rootProps} className={cn('flex flex-col', className)}>
            {menu ?? (
                <div
                    ref={bar}
                    data-slot="tabs-bar"
                    className={
                        cn(pill ? undefined : 'border-border border-b', barClass) || undefined
                    }
                >
                    <List
                        {...listProps}
                        data-slot="tabs-list"
                        data-variant={pill ? 'pill' : 'underline'}
                        aria-label={listLabel}
                        className={listClass}
                    >
                        {items.map((item) => {
                            const Item: ElementType = links
                                ? (tabLink(item)?.as ?? 'span')
                                : TabsPrimitive.Trigger;
                            const count = item.count ?? 0;
                            const { read } = countParts(item);
                            return (
                                <Item
                                    key={item.value}
                                    {...itemProps(item)}
                                    data-slot="tabs-trigger"
                                    data-testid={`tab-${item.value}`}
                                    className={triggerClass}
                                >
                                    {item.tag ? (
                                        <Badge
                                            data-testid={`tab-tag-${item.value}`}
                                            tone="teal"
                                            className="rounded px-1 py-0 text-[9px]"
                                        >
                                            {item.tag}
                                        </Badge>
                                    ) : null}
                                    <span>{item.label}</span>
                                    {count > 0 ? (
                                        <>
                                            {countNode(item, {
                                                'data-testid': `tab-count-${item.value}`,
                                                'aria-hidden':
                                                    read !== undefined ? 'true' : undefined,
                                            })}
                                            {read !== undefined ? (
                                                <span
                                                    data-slot="tabs-count-label"
                                                    className="sr-only"
                                                >
                                                    {read}
                                                </span>
                                            ) : null}
                                        </>
                                    ) : null}
                                    {reasonOfItem(item) !== null ? (
                                        <TabReason
                                            value={item.value}
                                            reason={reasonOfItem(item) as string}
                                            onId={onReasonId}
                                        />
                                    ) : null}
                                </Item>
                            );
                        })}
                    </List>
                </div>
            )}

            {links
                ? null
                : items.map((item) => {
                      const selected = item.value === current;
                      return (
                          <TabsPrimitive.Content
                              key={item.value}
                              value={item.value}
                              data-testid={`tabpanel-${item.value}`}
                              forceMount
                              hidden={selected ? undefined : true}
                              // No tab exists while the bar is a menu: the button names the panel.
                              // Otherwise the key is left out, so the library's tab id stands.
                              {...(menuMode ? { 'aria-labelledby': menuId } : {})}
                              className={FOCUS_RING}
                          >
                              {selected || forceMount ? panels?.[item.value] : null}
                          </TabsPrimitive.Content>
                      );
                  })}
        </Root>
    );
}
