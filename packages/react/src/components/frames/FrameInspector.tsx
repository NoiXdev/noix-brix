import {
    BREAKPOINTS,
    clampFrameInspectorWidth,
    FRAME_INSPECTOR_SIZES,
    FRAMES_LABELS,
    frameInspectorBounds,
    frameSeparatorDrag,
    frameSeparatorStep,
    type BreakpointName,
    type FrameInspectorSize,
    peekFocusReturn,
} from '@noix-dev/brix-core';
import {
    useEffect,
    useId,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentProps,
    type KeyboardEvent,
    type PointerEvent,
    type ReactNode,
    type Ref,
} from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { hasContent } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';
import { usePointerDrag } from '../../lib/usePointerDrag';
import { Button } from '../button';
import { DialogSurface } from '../dialog/DialogSurface';
import { XIcon } from '../icon';
import {
    INSPECTOR_CLOSE,
    INSPECTOR_MAIN,
    INSPECTOR_PANEL,
    INSPECTOR_PANEL_RULE,
    INSPECTOR_ROOT,
    INSPECTOR_SHEET,
    INSPECTOR_SHEET_WIDTH,
    INSPECTOR_TITLE,
    INSPECTOR_WIDE,
} from './inspectorClasses';
import { DETAIL_BODY, PANE_HEAD, SEPARATOR, SEPARATOR_GRIP } from './listDetailClasses';

/** A move a layout change makes scrolls nothing: the reader did not ask for it. */
const QUIET: FocusOptions = { preventScroll: true };

/** Focuses `target` if it is in the document, and says whether it took focus. */
function focusTo(target: HTMLElement | null | undefined, options?: FocusOptions): boolean {
    if (target == null || !target.isConnected) return false;
    target.focus(options);
    return document.activeElement === target;
}

/** What the frame's `ref` holds: the two scrollers and the focus move. */
interface FrameInspectorHandle {
    /** The main region, its own scroller. */
    main: HTMLDivElement | null;
    /** The panel's body, its scroller, while the panel is drawn. */
    panel: HTMLDivElement | null;
    /** Focus to the panel beside the main region. */
    focusPanel(): void;
}

export type FrameInspectorProps = Omit<ComponentProps<'div'>, 'ref'> & {
    /** Whether the panel is open. Give it and the caller owns it; leave it out and it keeps its own. */
    open?: boolean;
    /** Whether the panel starts open while it keeps its own state. Closed by default. */
    defaultOpen?: boolean;
    /** Called when the panel asks to open or close: its close button, Escape on the sheet. */
    onOpenChange?: (open: boolean) => void;
    /** The panel's title, drawn in its head; it names the panel's region and its sheet. */
    panelTitle: string;
    /** The panel's width: 320, 380 or 440px; the start and the reset of a resizable frame. */
    size?: FrameInspectorSize;
    /** Draws the separator that resizes the panel. */
    resizable?: boolean;
    /** The panel's width in pixels, with `resizable`. The parent owns it when given. */
    panelWidth?: number;
    /** The panel's starting width while the parent gives none. */
    defaultPanelWidth?: number;
    /** Called with the width per separator key and at the end of a drag. */
    onPanelWidthChange?: (width: number) => void;
    /** Below this width of the frame itself, the panel is a sheet over the main region. */
    sheetBelow?: BreakpointName;
    /** The panel's `id`, for a toggle's `aria-controls`. Made up when not given. */
    panelId?: string;
    /** The panel's body: the details of what is chosen in the main region. */
    panel?: ReactNode;
    /** Controls in the panel's head, between the title and the close button. */
    panelActions?: ReactNode;
    /** The two scrollers and the focus move. */
    ref?: Ref<FrameInspectorHandle>;
};

/**
 * A wide main region with a panel at the end edge (the owner's approved design of 2026-12-22):
 * the frame of a file table beside the chosen file's details, where the details open and close
 * and the table keeps the width. It is not `FrameListDetail` turned round: that frame leads with
 * a narrow list and shows its detail instead of the list on a phone; this one leads with the main
 * region and draws the detail as a panel over it on a phone.
 *
 * **The main region** is `children`, the rest of the width and its own scroller, so a windowed
 * `DataTable` inside keeps its own box and a long one scrolls the region without moving the
 * panel. It has no padding: a control at its edge is the caller's to inset, as in the list pane
 * of `FrameListDetail`. The frame draws no `main`: it sits inside the page's own. It takes the
 * height it is given (`h-full`) and the width (`w-full`), so in `FrameSidebar` it goes in a frame
 * with `fill`; under a frame scrolled as a document it takes the viewport less the bar and sticks
 * under the bar.
 *
 * **The panel** is drawn while `open` (`open`, `onOpenChange` and `defaultOpen`, closed by
 * default), at the end edge, flush and parted from the main region by a 1px `--border` rule, on
 * the page's ground as the list-detail frame's detail pane is. It is an `aside`, a complementary
 * region named by its title (`panelTitle`, drawn as an `h2` in its head), with a close button
 * beside the title (the label contract's "Close") and `panelActions` between the two. Its body,
 * `panel`, is its only scroller, padded past the 4px an outset ring needs. A closed panel is not
 * drawn: what it held is rendered again when it opens. The toggle that opens it is the caller's.
 *
 * **The width of the panel** is a named size, `size`: `sm` 320px, `md` 380px (the default) or `lg`
 * 440px, drawn narrower where it would leave the main region under 360px of the frame (never
 * under 280px). `resizable` draws a separator between the two regions with `FrameListDetail`'s behaviour
 * (`role="separator"`, one tab stop, named "Resize the panel" and valued in pixels): the pointer
 * drags it (Escape puts the width back, a double click puts back the size), ArrowLeft and
 * ArrowRight move it by 16px (with Shift 64px) in the reading direction, the arrow pointing away
 * from the panel widening it, so ArrowLeft in a left-to-right page; Home and End go to the ends;
 * a key pressed with Alt, Ctrl or Meta is left to the browser. The width is `panelWidth` with
 * `onPanelWidthChange` and `defaultPanelWidth`, clamped to 280-560px and to what leaves the main
 * region 360px of the frame, and reported on every key and at the end of a drag; storing it is
 * the caller's. A width the frame has narrowed under is drawn clamped and not reported. Without
 * `resizable`, `panelWidth` is not read.
 *
 * **Below `sheetBelow`** (a name of core's `BREAKPOINTS`, `md` by default) of the frame's own
 * width, measured with a `ResizeObserver` and not the window, the open panel is drawn as a sheet
 * from the end edge over the main region: `DialogSurface` with `edge="end"`, the size's width, a
 * scrim, the focus moved into it, Escape and a press on the scrim closing it (both call
 * `onOpenChange(false)`) and the focus returned to what held it when it opened, else to the main
 * region. Its layer, its portal target (`PortalTargetProvider`) and its `--popover` ground are the
 * surface's, and it is anchored to the viewport's end edge, not to the frame's. The first render
 * cannot know the width, so it draws the panel beside the main region and a container query hides
 * it below the breakpoint; the frame swaps it for the sheet once it has measured itself. A narrow
 * frame that mounts with the panel open shows the sheet. A frame that narrows under the breakpoint
 * with the panel open closes it (calls `onOpenChange(false)`), so that a change of layout opens
 * nothing modal and takes no focus, unless the panel held the focus: then it becomes the sheet and
 * carries the focus in, without scrolling. A frame that widens with the sheet open draws the panel
 * beside the main region again, and focus the sheet held goes to the panel.
 *
 * **Focus** beside the main region moves only when the panel closes while it held the focus (its
 * close button, or a control of the caller's in it): it goes back to the element that held it as
 * the panel opened, else to the main region. Opening the panel beside the main region moves
 * nothing; `focusPanel()` moves it there.
 *
 * `panelId` is the panel's `id`, for the caller's toggle to name in `aria-controls`; one is made
 * up when it is not given.
 *
 * `ref` holds `main` and `panel` (the main region and the panel's body, the two scrollers) and
 * `focusPanel()`. `className` and the other props land on the root.
 */
export function FrameInspector({
    open: openProp,
    defaultOpen = false,
    onOpenChange,
    panelTitle,
    size = 'md',
    resizable = false,
    panelWidth,
    defaultPanelWidth,
    onPanelWidthChange,
    sheetBelow = 'md',
    panelId: panelIdProp,
    panel,
    panelActions,
    children,
    ref,
    className,
    style,
    ...rest
}: FrameInspectorProps) {
    const labels = useFamilyLabels(FRAMES_LABELS);
    const id = useId();
    const panelId = panelIdProp ?? `${id}-panel`;
    const titleId = `${id}-title`;

    const root = useRef<HTMLDivElement>(null);
    const main = useRef<HTMLDivElement>(null);
    const panelPane = useRef<HTMLElement>(null);
    const panelBody = useRef<HTMLDivElement>(null);
    const separator = useRef<HTMLDivElement>(null);

    const [open, setOpen] = useControllableState<boolean>({
        value: openProp,
        defaultValue: defaultOpen,
        onChange: onOpenChange,
    });

    /** The frame's own width, known after mount; unknown while rendering, on a server too. */
    const [frameWidth, setFrameWidth] = useState<number | undefined>(undefined);
    /** The panel is drawn as a sheet: set only once the frame has measured itself narrow. */
    const [sheet, setSheet] = useState(false);
    /** The width a drag is drawing, until it ends. */
    const [dragWidth, setDragWidth] = useState<number | null>(null);
    const dragStart = useRef(0);
    const dragLatest = useRef<number | null>(null);

    const [model, setModel] = useControllableState<number | undefined>({
        value: panelWidth,
        defaultValue: defaultPanelWidth,
        onChange: (next) => {
            if (next !== undefined) onPanelWidthChange?.(next);
        },
    });

    const bounds = frameInspectorBounds(frameWidth);
    const sizeWidth = FRAME_INSPECTOR_SIZES[size];
    const width = resizable
        ? clampFrameInspectorWidth(dragWidth ?? model ?? sizeWidth, frameWidth)
        : clampFrameInspectorWidth(sizeWidth, frameWidth);
    // The width without a drag in progress: what a drop or a key is compared with.
    const committed = resizable
        ? clampFrameInspectorWidth(model ?? sizeWidth, frameWidth)
        : clampFrameInspectorWidth(sizeWidth, frameWidth);

    // Read by the handlers below, which run after the render that drew them.
    const live = useRef({
        width,
        committed,
        bounds,
        sheetBelow,
        stored: model ?? sizeWidth,
        open,
        setOpen,
    });
    useLayoutEffect(() => {
        live.current = {
            width,
            committed,
            bounds,
            sheetBelow,
            stored: model ?? sizeWidth,
            open,
            setOpen,
        };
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
        const next = frameSeparatorStep(event, width, bounds, direction(), 'end');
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
                    'end',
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

    const focusPanel = () => {
        focusTo(panelPane.current);
    };

    useImperativeHandle(
        ref,
        () => ({
            get main() {
                return main.current;
            },
            get panel() {
                return panelBody.current;
            },
            focusPanel,
        }),
        // The handle reads refs and the latest closures; it is rebuilt every render.
    );

    /** The last element to take focus on the page was in the panel. */
    const focusedInPanel = useRef(false);
    useEffect(() => {
        const onFocus = (event: Event) => {
            focusedInPanel.current =
                event.target instanceof Node &&
                (panelPane.current?.contains(event.target) ?? false);
        };
        document.addEventListener('focusin', onFocus, true);
        return () => document.removeEventListener('focusin', onFocus, true);
    }, []);

    // The element that held the focus as the panel opened beside the main region, for the way
    // back; read before anything moves the focus. On close, after the update: the panel has gone,
    // and focus it held has fallen to the page. A sheet returns the focus itself.
    // A menu row leaves with its menu, so what the menu held for the focus is kept beside it.
    const openedFrom = useRef<readonly (HTMLElement | null)[]>([]);
    const previousOpen = useRef(open);
    useLayoutEffect(() => {
        if (previousOpen.current === open) return;
        previousOpen.current = open;
        if (open) {
            const active = document.activeElement;
            openedFrom.current = [
                active instanceof HTMLElement && active !== document.body ? active : null,
                peekFocusReturn(),
            ];
            return;
        }
        // The sheet's own close reads the opener (`onSheetCloseFocus`), after this.
        if (sheet) return;
        const from = openedFrom.current;
        openedFrom.current = [];
        const active = document.activeElement;
        if (!((active === null || active === document.body) && focusedInPanel.current)) return;
        focusedInPanel.current = false;
        // The opener, unless it went with the panel (a control of the caller's in it).
        if (from.some((place) => focusTo(place))) return;
        focusTo(main.current);
        // Only a change of `open` moves anything; `sheet` is read as it stands.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    /** The sheet a narrowing makes takes the focus the panel held, without scrolling. */
    const carryIn = useRef(false);
    /** The panel a widening draws takes the focus the sheet held. */
    const carryOut = useRef(false);
    const measured = useRef(false);
    const sheetNow = useRef(sheet);

    useEffect(() => {
        const element = root.current;
        if (element === null) return;
        const measure = () => {
            // The content box at its fractional width, as the container query reads it: a
            // caller's padding and border on the root are not the frame's width, and a rounded
            // width would leave a half-pixel band where the query hides the panel and no sheet is
            // drawn.
            const style = getComputedStyle(element);
            const edges = [
                'paddingLeft',
                'paddingRight',
                'borderLeftWidth',
                'borderRightWidth',
            ] as const;
            const inset = edges.reduce((sum, edge) => sum + (parseFloat(style[edge]) || 0), 0);
            const next = element.getBoundingClientRect().width - inset;
            setFrameWidth(next > 0 ? next : undefined);
            // A frame not laid out (in a hidden ancestor, or under a test's DOM) is never a sheet.
            const narrow = next > 0 && next < BREAKPOINTS[live.current.sheetBelow];
            const first = !measured.current;
            measured.current = true;
            if (narrow === sheetNow.current) return;
            if (narrow) {
                carryOut.current = false;
                const active = document.activeElement;
                if (live.current.open && !first) {
                    if (active !== null && (panelPane.current?.contains(active) ?? false)) {
                        carryIn.current = true;
                    } else {
                        // A layout change opens nothing modal: the panel closes, and the focus
                        // stays.
                        openedFrom.current = [];
                        focusedInPanel.current = false;
                        live.current.setOpen(false);
                    }
                }
            } else {
                const active = document.activeElement;
                const sheetPanel = panelBody.current?.closest('[role="dialog"]') ?? null;
                carryOut.current =
                    live.current.open &&
                    active !== null &&
                    sheetPanel !== null &&
                    sheetPanel.contains(active);
            }
            sheetNow.current = narrow;
            setSheet(narrow);
        };
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [sheetBelow]);

    const close = () => setOpen(false);

    // The panel a widening drew takes the focus the sheet held, once it is in the document.
    useLayoutEffect(() => {
        if (!sheet && carryOut.current) focusTo(panelPane.current, QUIET);
    }, [sheet]);

    /** A sheet a narrowing made from the panel that held the focus takes it without scrolling. */
    const onSheetOpenFocus = (event: Event) => {
        if (!carryIn.current) return;
        carryIn.current = false;
        event.preventDefault();
        if (event.target instanceof HTMLElement) focusTo(event.target, QUIET);
    };

    /**
     * Where the focus goes as the sheet closes: the opener the frame recorded, else the main
     * region. The surface's own return knows only what held the focus as the sheet opened, which
     * is nothing when a narrow frame mounts with the panel open, and the page when the panel
     * beside the main region held it and the frame narrowed. A focus the reader has already moved
     * elsewhere stays.
     */
    const onSheetCloseFocus = (event: Event) => {
        // A widening: the panel beside the main region takes the focus, and keeps the opener.
        // Left set until the next narrowing: the layout effect above may run after this.
        if (carryOut.current) {
            event.preventDefault();
            focusTo(panelPane.current, QUIET);
            return;
        }
        const from = openedFrom.current;
        openedFrom.current = [];
        const content = event.target;
        const active = document.activeElement;
        const inSheet = (node: Node | null) =>
            content instanceof Node && node !== null && content.contains(node);
        if (active !== null && active !== document.body && !inSheet(active)) return;
        event.preventDefault();
        if (from.some((place) => !inSheet(place) && focusTo(place))) return;
        focusTo(main.current);
    };

    return (
        <div
            {...rest}
            ref={root}
            data-slot="frame-inspector"
            className={cn(INSPECTOR_ROOT, className)}
            style={{ ...style, ['--frame-inspector-width' as string]: `${width}px` }}
        >
            <div
                ref={main}
                data-slot="frame-inspector-main"
                tabIndex={-1}
                className={INSPECTOR_MAIN}
            >
                {children}
            </div>
            {resizable && open && !sheet ? (
                <div
                    ref={separator}
                    data-slot="frame-inspector-separator"
                    role="separator"
                    tabIndex={0}
                    aria-orientation="vertical"
                    aria-label={labels.frameInspectorResize}
                    aria-controls={panelId}
                    aria-valuenow={width}
                    aria-valuemin={bounds.min}
                    aria-valuemax={bounds.max}
                    data-dragging={dragging ? '' : undefined}
                    className={cn(SEPARATOR, INSPECTOR_WIDE[sheetBelow])}
                    onKeyDown={onSeparatorKey}
                    onPointerDown={(event: PointerEvent<HTMLDivElement>) =>
                        drag.press(event, 'separator')
                    }
                    onDoubleClick={onSeparatorDoubleClick}
                >
                    <span className={SEPARATOR_GRIP} />
                </div>
            ) : null}
            {open && !sheet ? (
                <aside
                    id={panelId}
                    ref={panelPane}
                    data-slot="frame-inspector-panel"
                    tabIndex={-1}
                    aria-labelledby={titleId}
                    className={cn(
                        INSPECTOR_PANEL,
                        !resizable && INSPECTOR_PANEL_RULE,
                        INSPECTOR_WIDE[sheetBelow],
                    )}
                >
                    <div data-slot="frame-pane-head" className={PANE_HEAD}>
                        <h2 id={titleId} className={INSPECTOR_TITLE}>
                            {panelTitle}
                        </h2>
                        {hasContent(panelActions) ? panelActions : null}
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            className={INSPECTOR_CLOSE}
                            aria-label={labels.close}
                            onClick={close}
                        >
                            <XIcon />
                        </Button>
                    </div>
                    <div ref={panelBody} data-slot="frame-pane-body" className={DETAIL_BODY}>
                        {panel}
                    </div>
                </aside>
            ) : null}
            {sheet ? (
                <DialogSurface
                    open={open}
                    onOpenChange={setOpen}
                    onOpenAutoFocus={onSheetOpenFocus}
                    onCloseAutoFocus={onSheetCloseFocus}
                    edge="end"
                    label={panelTitle}
                    described={false}
                    data-slot="frame-inspector-sheet"
                    className={cn(INSPECTOR_SHEET, INSPECTOR_SHEET_WIDTH[size])}
                >
                    <div data-slot="frame-pane-head" className={PANE_HEAD}>
                        <h2 aria-hidden="true" className={INSPECTOR_TITLE}>
                            {panelTitle}
                        </h2>
                        {hasContent(panelActions) ? panelActions : null}
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            className={INSPECTOR_CLOSE}
                            aria-label={labels.close}
                            onClick={close}
                        >
                            <XIcon />
                        </Button>
                    </div>
                    <div ref={panelBody} data-slot="frame-pane-body" className={DETAIL_BODY}>
                        {panel}
                    </div>
                </DialogSurface>
            ) : null}
        </div>
    );
}
