import {
    BREAKPOINTS,
    clampFrameListWidth,
    FRAME_LIST_SIZES,
    FRAMES_LABELS,
    frameListBounds,
    frameSeparatorDrag,
    frameSeparatorStep,
    type BreakpointName,
    type FrameListSize,
    type LinkTarget,
} from '@noix-dev/brix-core';
import {
    useEffect,
    useId,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentProps,
    type FocusEvent,
    type KeyboardEvent,
    type MouseEvent,
    type PointerEvent,
    type ReactNode,
    type Ref,
} from 'react';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useLinkDoor } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';
import { hasContent } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';
import { usePointerDrag } from '../../lib/usePointerDrag';
import { EmptyState } from '../empty-state/EmptyState';
import {
    BACK,
    BACK_CARET,
    DETAIL_BODY,
    DETAIL_BODY_EMPTY,
    DETAIL_HEAD,
    DETAIL_HEAD_ROW,
    DETAIL_PANE,
    LIST_BODY,
    LIST_DETAIL_ROOT,
    LIST_PANE,
    LIST_PANE_RULE,
    PANE_FOOT,
    PANE_HEAD,
    SEPARATOR,
    SEPARATOR_GRIP,
    SKIP,
    STACK,
} from './listDetailClasses';

/** Focuses `target` if it is in the document, and says whether it took focus. */
function focusTo(target: HTMLElement | null | undefined, options?: FocusOptions): boolean {
    if (target == null || !target.isConnected) return false;
    target.focus(options);
    return document.activeElement === target;
}

/** A move a layout change makes scrolls nothing: the reader did not ask for it. */
const QUIET: FocusOptions = { preventScroll: true };

/** The way back into the list: the element that last held focus, the current row, the pane. */
function focusListIn(
    pane: HTMLElement | null,
    last: HTMLElement | null,
    options?: FocusOptions,
): void {
    if (pane === null) return;
    if (last !== null && pane.contains(last) && focusTo(last, options)) return;
    const current = pane.querySelector<HTMLElement>(
        '[data-slot="frame-pane-body"] :is([aria-current]:not([aria-current="false"]), [aria-selected="true"])',
    );
    if (current && focusTo(current, options)) return;
    focusTo(pane, options);
}

const BACK_SELECTOR = '[data-slot="frame-list-detail-back"]';

/** The back control in the detail pane, a link component's anchor included. */
const backIn = (pane: HTMLElement | null) =>
    pane?.querySelector<HTMLElement>(BACK_SELECTOR) ?? null;

/** What the frame's `ref` holds: the two body elements and the two focus moves. */
interface FrameListDetailHandle {
    /** The list pane's body, its scroller. */
    list: HTMLDivElement | null;
    /** The detail pane's body, its scroller. */
    detail: HTMLDivElement | null;
    /** Focus to the list element that last held it, else the current row, else the list pane. */
    focusList(): void;
    /** Focus to the detail pane. */
    focusDetail(): void;
}

export type FrameListDetailProps = Omit<ComponentProps<'div'>, 'children' | 'ref'> & {
    /** An item is open: the detail is drawn, and a stacked frame shows it instead of the list. */
    open?: boolean;
    /** The list pane's accessible name. */
    listLabel: string;
    /** The detail pane's accessible name while an item is open. */
    detailLabel?: string;
    /** The list's width: 280, 340 or 400px; the start and the reset of a resizable frame. */
    listSize?: FrameListSize;
    /** Draws the separator that resizes the list. */
    resizable?: boolean;
    /** The list's width in pixels, with `resizable`. The parent owns it when given. */
    listWidth?: number;
    /** The list's starting width while the parent gives none. */
    defaultListWidth?: number;
    /** Called with the width per separator key and at the end of a drag. */
    onListWidthChange?: (width: number) => void;
    /** Below this width of the frame itself, one column. */
    stackBelow?: BreakpointName;
    /**
     * The back control's destination, through the link door. Without it, or when the door can
     * draw no link for it, the control is a button that calls `onBack`.
     */
    backTo?: LinkTarget;
    /** The back control's words; `listLabel` by default. */
    backLabel?: string;
    /** Called when the back control is pressed and there is no `backTo`. */
    onBack?: (event: MouseEvent<HTMLButtonElement>) => void;
    /**
     * Called with a string `backTo` and the press for a primary press without modifier keys on the
     * back link, so the application can route it: cancel the event and navigate. It overrides the
     * application's link door for the back link.
     */
    onNavigate?: LinkNavigate;
    /** A value whose change scrolls the detail body to the top: the open item's id. */
    detailScrollKey?: unknown;
    /** The empty detail's title, in place of the label contract's. */
    emptyTitle?: string;
    /** The empty detail's text, in place of the label contract's. */
    emptyText?: string;
    /** Draws no empty detail: for an empty or a failed list. */
    emptyHidden?: boolean;
    /** The list is loading: `aria-busy` on its pane, and no empty detail. */
    listBusy?: boolean;
    /** The detail is loading: `aria-busy` on its pane. */
    detailBusy?: boolean;
    /** The list pane's head: a search, a filter, a count. */
    listHead?: ReactNode;
    /** The list pane's body: the rows. */
    list?: ReactNode;
    /** The list pane's foot. */
    listFoot?: ReactNode;
    /** The detail pane's head row: the item's heading and its actions. */
    detailHead?: ReactNode;
    /** The detail pane's body, drawn while an item is open. */
    detail?: ReactNode;
    /** The detail pane's foot, drawn while an item is open: a composer. */
    detailFoot?: ReactNode;
    /** The detail while nothing is open, in place of the empty state. */
    empty?: ReactNode;
    /** The two body elements and the two focus moves. */
    ref?: Ref<FrameListDetailHandle>;
};

/**
 * A list pane beside a detail pane (stage 10's approved page): the frame of an inbox, a queue or
 * a list of records, where choosing a row shows it beside the list and a phone shows one at a
 * time.
 *
 * **The panes** are flush, parted by a 1px `--border` rule, and each is a named `<section>`: the
 * list by `listLabel`, which it needs, and the detail by `detailLabel` while an item is `open`,
 * by the empty state's title while the built-in empty state is drawn, and otherwise by the label
 * contract's "Details", so it is a region in every state. Each pane has a head that holds still (`listHead`,
 * `detailHead`), a body that is the pane's only scroller (`list`, `detail`) and a foot
 * (`listFoot`, `detailFoot`, a composer or a count); a head or a foot given nothing draws no
 * element. The frame draws no `main`: it sits inside the page's own. It takes the height it is
 * given (`h-full`) and the width (`w-full`, so it keeps it as a flex item too), so in
 * `FrameSidebar` it goes in a frame with `fill`; under a frame scrolled as a document it takes the
 * viewport less the bar and sticks under the bar.
 *
 * **The rows are the caller's**, and the list body clips: a full-width row in it takes the inset
 * focus ring, as the data table's activatable row does (its `ROW_FOCUS_RING`, the recipe's
 * seventh exception), because an outset ring would be cut at the pane's edge; the list body pays
 * no 4px of ring room, so any other control in it is the caller's to inset. The detail body is
 * padded past the 4px an outset ring needs, so the controls in it keep the ordinary recipe. The frame clips at its own edge (`overflow-hidden`), so an overlay
 * anchored in a pane rather than portalled is clipped.
 *
 * **The width of the list** is a named size, `listSize`: `sm` 280px, `md` 340px (the default) or
 * `lg` 400px. `resizable` draws a separator between the panes (`role="separator"`, one tab stop,
 * named "Resize the list" and valued in pixels): the pointer drags it (core's pointer engine;
 * Escape puts the width back, a double click puts back the size), ArrowLeft and ArrowRight move it
 * by 16px (with Shift 64px) in the reading direction, Home and End go to the ends; a key pressed
 * with Alt, Ctrl or Meta is left to the browser. The width is
 * `listWidth` with `onListWidthChange` and `defaultListWidth`, clamped to 240-480px and to what
 * leaves the detail 360px of the frame, and reported on every key and at the end of a drag;
 * storing it is the caller's. A width the frame has narrowed under is drawn clamped and not
 * reported, and a double click reports the size whenever the stored width is another, clamped or
 * not. Without `resizable`, `listWidth` is not read.
 *
 * **Below `stackBelow`** (a name of core's `BREAKPOINTS`, `md` by default) of the frame's own
 * width, a container query and not the window, the frame is one column: the list while nothing
 * is open, the detail while an item is. The pane not shown stays mounted, `invisible` and out of
 * the flow, so it keeps its scroll and its state, and it is neither read, reached by Tab nor hit
 * by a pointer; once the frame has measured itself after mount it is also `inert`, so a child the
 * caller makes `visible` cannot take focus or a press either (painting it is still the caller's
 * to avoid). The detail's head then draws a back control above the caller's row, in
 * `PageHeader`'s back look: a link to `backTo` through the application's link door (or
 * `onNavigate`), or a button that calls `onBack` without `backTo`, and also with a `backTo` the
 * door cannot draw a link for (a route object with no way to an address), so the stacked detail
 * always has its way out. Its words are `backLabel`,
 * else `listLabel`.
 *
 * **Focus** moves only in a stacked frame, only when the shown pane changes, never on the first
 * render, and only while focus is in the frame or nowhere: opening an item moves it to the back
 * control, closing it moves it to the list element that last held it, else the list's current or
 * selected row, else the list pane. Narrowing to one column with an item open and focus in the
 * list, or on the page when this frame held it last, moves it to the back control; widening with
 * focus on the back control moves it to the detail pane. A move a width change makes scrolls
 * nothing, and the frame's first layout (its first width above 0) moves nothing. A wide frame with an item open draws a skip link ("Skip to
 * the details") as the list pane's first stop, visually hidden until it takes focus.
 *
 * **The empty detail**, beside a list with nothing open, is `EmptyState` at `block` with an `h2`
 * title, `emptyTitle` and `emptyText` (else the label contract's words), and `empty` replaces it.
 * None is drawn while `listBusy` is set or with `emptyHidden` (an empty or failed list).
 * `listBusy` and `detailBusy` set `aria-busy` on their pane; the skeletons are the caller's.
 * `detailScrollKey` scrolls the detail body to the top when it changes.
 *
 * `ref` holds `list` and `detail` (the two body elements), `focusList()` and `focusDetail()`.
 * `className` and the other props land on the root.
 */
export function FrameListDetail({
    open = false,
    listLabel,
    detailLabel,
    listSize = 'md',
    resizable = false,
    listWidth,
    defaultListWidth,
    onListWidthChange,
    stackBelow = 'md',
    backTo,
    backLabel,
    onBack,
    onNavigate,
    detailScrollKey,
    emptyTitle,
    emptyText,
    emptyHidden = false,
    listBusy = false,
    detailBusy = false,
    listHead,
    list,
    listFoot,
    detailHead,
    detail,
    detailFoot,
    empty,
    ref,
    className,
    style,
    ...rest
}: FrameListDetailProps) {
    const labels = useFamilyLabels(FRAMES_LABELS);
    const linkDoor = useLinkDoor();
    const id = useId();
    const listId = `${id}-list`;
    const detailId = `${id}-detail`;

    const root = useRef<HTMLDivElement>(null);
    const listPane = useRef<HTMLElement>(null);
    const detailPane = useRef<HTMLElement>(null);
    const listBody = useRef<HTMLDivElement>(null);
    const detailBody = useRef<HTMLDivElement>(null);
    const separator = useRef<HTMLDivElement>(null);

    /** The frame's own width, known after mount; unknown while rendering, on a server too. */
    const [frameWidth, setFrameWidth] = useState<number | undefined>(undefined);
    const stacked = useRef(false);
    /** The same, for drawing: the hidden pane is `inert` once the frame knows it is stacked. */
    const [stackedDrawn, setStackedDrawn] = useState(false);
    /** The width a drag is drawing, until it ends. */
    const [dragWidth, setDragWidth] = useState<number | null>(null);
    const dragStart = useRef(0);
    const dragLatest = useRef<number | null>(null);

    const [model, setModel] = useControllableState<number | undefined>({
        value: listWidth,
        defaultValue: defaultListWidth,
        onChange: (next) => {
            if (next !== undefined) onListWidthChange?.(next);
        },
    });

    const stack = STACK[stackBelow];
    const bounds = frameListBounds(frameWidth);
    const sizeWidth = FRAME_LIST_SIZES[listSize];
    const width = resizable
        ? clampFrameListWidth(dragWidth ?? model ?? sizeWidth, frameWidth)
        : sizeWidth;

    // The width without a drag in progress: what a drop or a key is compared with.
    const committed = resizable ? clampFrameListWidth(model ?? sizeWidth, frameWidth) : sizeWidth;

    const emptyTitleText = emptyTitle?.trim() ? emptyTitle : labels.frameListDetailEmptyTitle;
    const emptyTextText = emptyText?.trim() ? emptyText : labels.frameListDetailEmptyText;
    const showEmpty = !open && !emptyHidden && !listBusy;
    const detailName = open
        ? detailLabel?.trim()
            ? detailLabel
            : labels.frameListDetailDetails
        : showEmpty && !hasContent(empty)
          ? emptyTitleText
          : labels.frameListDetailDetails;
    const backWords = backLabel?.trim() ? backLabel : listLabel;
    const backLink =
        backTo === undefined ? null : linkDoor(backTo, { onNavigate, addressOnly: true });
    const BackLink = backLink?.as ?? 'a';

    // Read by the handlers below, which run after the render that drew them.
    const live = useRef({ width, committed, bounds, open, stackBelow, stored: model ?? sizeWidth });
    useLayoutEffect(() => {
        live.current = { width, committed, bounds, open, stackBelow, stored: model ?? sizeWidth };
    });

    const direction = (): 'ltr' | 'rtl' => {
        const element = root.current;
        if (element === null) return 'ltr';
        return getComputedStyle(element).direction === 'rtl' ? 'rtl' : 'ltr';
    };

    /** Reports a width the reader asked for; one equal to the width drawn reports nothing. */
    const setWidth = (next: number) => {
        if (next !== live.current.committed) setModel(next);
    };

    const onSeparatorKey = (event: KeyboardEvent<HTMLDivElement>) => {
        const next = frameSeparatorStep(event, width, bounds, direction());
        if (next === null) return;
        event.preventDefault();
        setWidth(next);
    };

    /** Puts back the size: reported whenever the stored width is another, even one drawn clamped. */
    const onSeparatorDoubleClick = () => {
        if (live.current.stored !== sizeWidth) setModel(sizeWidth);
    };

    // The engine guards the separator, not the root: the root is where a consumer's props land,
    // and the guard's own listeners would stand beside them there.
    const drag = usePointerDrag(separator, {
        containers: () =>
            root.current === null
                ? []
                : [
                      {
                          id: 'frame',
                          element: root.current,
                          flow: 'horizontal',
                          items:
                              separator.current === null
                                  ? []
                                  : [{ id: 'separator', element: separator.current }],
                      },
                  ],
        axis: 'x',
        reach: Number.POSITIVE_INFINITY,
        cursor: 'col-resize',
        scrollerOf: () => null,
        onChange(state, previous) {
            if (state.phase === 'dragging' && previous.phase !== 'dragging') {
                dragStart.current = live.current.width;
            }
            if (state.phase === 'dragging') {
                dragLatest.current = frameSeparatorDrag(
                    dragStart.current,
                    state.translate.x,
                    live.current.bounds,
                    direction(),
                );
                setDragWidth(dragLatest.current);
            }
        },
        onDrop() {
            const next = dragLatest.current;
            dragLatest.current = null;
            setDragWidth(null);
            if (next !== null) setWidth(next);
        },
        onCancel() {
            dragLatest.current = null;
            setDragWidth(null);
        },
    });
    const dragging = drag.state.phase === 'dragging';

    /** The list element that last held focus, for the way back into the list. */
    const lastInList = useRef<HTMLElement | null>(null);
    const onListFocus = (event: FocusEvent<HTMLElement>) => {
        if (event.target instanceof HTMLElement) lastInList.current = event.target;
    };

    const focusList = () => focusListIn(listPane.current, lastInList.current);
    const focusDetail = () => {
        focusTo(detailPane.current);
    };

    useImperativeHandle(
        ref,
        () => ({
            get list() {
                return listBody.current;
            },
            get detail() {
                return detailBody.current;
            },
            focusList,
            focusDetail,
        }),
        // The handle reads refs and the latest closures; it is rebuilt every render.
    );

    // Focus moves with the shown pane, never on the first render. A layout effect, so that whether
    // focus is ours is read before the browser blurs the pane that is now hidden.
    const previousOpen = useRef(open);
    useLayoutEffect(() => {
        if (previousOpen.current === open) return;
        previousOpen.current = open;
        if (!stacked.current) return;
        const active = document.activeElement;
        const ours =
            active === null ||
            active === document.body ||
            (root.current?.contains(active) ?? false);
        if (!ours) return;
        if (open) focusTo(backIn(detailPane.current));
        else focusListIn(listPane.current, lastInList.current);
    }, [open]);

    // Before paint, so the new item is never drawn at the old item's offset.
    /**
     * The frame has had a width above 0, so a later change of side is a change; kept across a
     * `stackBelow` change, as the Vue frame keeps it.
     */
    const measured = useRef(false);
    /**
     * The last element to take focus on the page was in this frame. Focus on the page then fell
     * from the frame (a row the swap hid), so a layout change may put it back; otherwise focus on
     * the page is the reader's, and a resize leaves it there.
     */
    const focusedHere = useRef(false);
    useEffect(() => {
        const onFocus = (event: Event) => {
            focusedHere.current =
                event.target instanceof Node && (root.current?.contains(event.target) ?? false);
        };
        document.addEventListener('focusin', onFocus, true);
        return () => document.removeEventListener('focusin', onFocus, true);
    }, []);

    const firstKey = useRef(true);
    useLayoutEffect(() => {
        if (firstKey.current) {
            firstKey.current = false;
            return;
        }
        if (detailBody.current !== null) detailBody.current.scrollTop = 0;
    }, [detailScrollKey]);

    useEffect(() => {
        const element = root.current;
        if (element === null) return;
        const measure = () => {
            // The content box, which is what the container query reads: a caller's padding or
            // border on the root is not the frame's width.
            const style = getComputedStyle(element);
            const padding =
                (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
            const next = element.clientWidth - padding;
            setFrameWidth(next > 0 ? next : undefined);
            const was = stacked.current;
            stacked.current = next > 0 && next < BREAKPOINTS[live.current.stackBelow];
            setStackedDrawn(stacked.current);
            // A frame not laid out (in a hidden ancestor) has no width to change from or to.
            if (next <= 0) return;
            // The first layout is not a change: it moves nothing.
            const first = !measured.current;
            measured.current = true;
            if (first || was === stacked.current) return;
            const active = document.activeElement;
            // Focus on the page counts as the frame's only when the frame held it last.
            const fell = (active === null || active === document.body) && focusedHere.current;
            if (stacked.current && live.current.open) {
                // The list is about to be hidden under the focus it holds.
                if (fell || (active !== null && listPane.current?.contains(active))) {
                    focusTo(backIn(detailPane.current), QUIET);
                }
            } else if (stacked.current && !live.current.open) {
                // The detail (an empty state the caller drew, say) is about to be hidden under it.
                if (active !== null && detailPane.current?.contains(active)) {
                    focusListIn(listPane.current, lastInList.current, QUIET);
                }
            } else if (!stacked.current && active !== null && active.matches(BACK_SELECTOR)) {
                // The back control is drawn only stacked: focus on it would fall to the page.
                focusTo(detailPane.current, QUIET);
            }
        };
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [stackBelow]);

    const onSkip = (event: MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault();
        focusDetail();
    };
    const onBackLink = (event: MouseEvent<HTMLElement>) => {
        backLink?.follow(event);
    };

    const backClass = cn(BACK, stack.stacked);

    return (
        <div
            {...rest}
            ref={root}
            data-slot="frame-list-detail"
            className={cn(LIST_DETAIL_ROOT, className)}
            style={{ ...style, ['--frame-list-width' as string]: `${width}px` }}
        >
            <section
                id={listId}
                ref={listPane}
                data-slot="frame-list"
                tabIndex={-1}
                aria-label={listLabel}
                aria-busy={listBusy ? 'true' : undefined}
                inert={stackedDrawn && open ? true : undefined}
                className={cn(
                    LIST_PANE,
                    !resizable && LIST_PANE_RULE,
                    open ? stack.hidden : stack.alone,
                )}
                onFocus={onListFocus}
            >
                {open ? (
                    <a
                        data-slot="frame-list-detail-skip"
                        href={`#${detailId}`}
                        className={cn(SKIP, stack.wide)}
                        onClick={onSkip}
                    >
                        {labels.frameListDetailSkip}
                    </a>
                ) : null}
                {hasContent(listHead) ? (
                    <div data-slot="frame-pane-head" className={PANE_HEAD}>
                        {listHead}
                    </div>
                ) : null}
                <div ref={listBody} data-slot="frame-pane-body" className={LIST_BODY}>
                    {list}
                </div>
                {hasContent(listFoot) ? (
                    <div data-slot="frame-pane-foot" className={PANE_FOOT}>
                        {listFoot}
                    </div>
                ) : null}
            </section>
            {resizable ? (
                <div
                    ref={separator}
                    data-slot="frame-list-detail-separator"
                    role="separator"
                    tabIndex={0}
                    aria-orientation="vertical"
                    aria-label={labels.frameListDetailResize}
                    aria-controls={listId}
                    aria-valuenow={width}
                    aria-valuemin={bounds.min}
                    aria-valuemax={bounds.max}
                    data-dragging={dragging ? '' : undefined}
                    className={cn(SEPARATOR, stack.wide)}
                    onKeyDown={onSeparatorKey}
                    onPointerDown={(event: PointerEvent<HTMLDivElement>) =>
                        drag.press(event, 'separator')
                    }
                    onDoubleClick={onSeparatorDoubleClick}
                >
                    <span className={SEPARATOR_GRIP} />
                </div>
            ) : null}
            <section
                id={detailId}
                ref={detailPane}
                data-slot="frame-detail"
                tabIndex={-1}
                aria-label={detailName}
                aria-busy={detailBusy ? 'true' : undefined}
                inert={stackedDrawn && !open ? true : undefined}
                className={cn(DETAIL_PANE, !open && stack.hidden)}
            >
                {open ? (
                    <>
                        <div
                            data-slot="frame-pane-head"
                            className={cn(DETAIL_HEAD, !hasContent(detailHead) && stack.stacked)}
                        >
                            {backLink !== null ? (
                                <BackLink
                                    {...backLink.props}
                                    data-slot="frame-list-detail-back"
                                    className={backClass}
                                    onClick={onBackLink}
                                >
                                    <CaretGlyph direction="left" className={BACK_CARET} />
                                    {backWords}
                                </BackLink>
                            ) : (
                                <button
                                    type="button"
                                    data-slot="frame-list-detail-back"
                                    className={backClass}
                                    onClick={onBack}
                                >
                                    <CaretGlyph direction="left" className={BACK_CARET} />
                                    {backWords}
                                </button>
                            )}
                            {hasContent(detailHead) ? (
                                <div className={DETAIL_HEAD_ROW}>{detailHead}</div>
                            ) : null}
                        </div>
                        <div ref={detailBody} data-slot="frame-pane-body" className={DETAIL_BODY}>
                            {detail}
                        </div>
                        {hasContent(detailFoot) ? (
                            <div data-slot="frame-pane-foot" className={PANE_FOOT}>
                                {detailFoot}
                            </div>
                        ) : null}
                    </>
                ) : (
                    <div ref={detailBody} data-slot="frame-pane-body" className={DETAIL_BODY_EMPTY}>
                        {showEmpty ? (
                            hasContent(empty) ? (
                                empty
                            ) : (
                                <EmptyState
                                    size="block"
                                    titleAs="h2"
                                    title={emptyTitleText}
                                    description={emptyTextText}
                                />
                            )
                        ) : null}
                    </div>
                )}
            </section>
        </div>
    );
}
