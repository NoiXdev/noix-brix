import {
    createPanelStackSession,
    formatLabel,
    holdFocusReturn,
    PANEL_STACK_LABELS,
    panelStackLayout,
    panelStackOrder,
    setFocusSuccessor,
    type PanelStackLayout,
    type PortalTarget,
} from '@noix-dev/brix-core';
import {
    Component,
    useCallback,
    useEffect,
    useLayoutEffect,
    useReducer,
    useRef,
    useState,
    useSyncExternalStore,
    type ComponentProps,
    type KeyboardEvent,
    type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { boundaryFor, drawPortal, usePortalPlace } from '../../lib/portalTarget';
import { useControllableState } from '../../lib/useControllableState';
import { holdEscape } from '../../lib/useEscapeGuard';
import { Button } from '../button';
import { DialogSurface } from '../dialog';
import { useDialogFullscreen } from '../dialog/dialogPhone';
import { XIcon } from '../icon';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger } from '../menu';
import {
    PANEL_STACK,
    PANEL_STACK_BAR,
    PANEL_STACK_BAR_DRAWN,
    PANEL_STACK_BAR_NAME,
    PANEL_STACK_CONTROL,
    PANEL_STACK_DIALOG,
    PANEL_STACK_MENU,
    PANEL_STACK_MENU_TITLE,
    PANEL_STACK_MORE,
} from './panelStackClasses';
import { DialogSlot, StackPanel } from './StackPanel';

/** One panel of a stack. */
export interface PanelStackPanel {
    /** Names the panel; it stays the same for as long as the panel is there. */
    id: string;
    /** The title in the header, in every button's name and, unless the caller draws it, on the bar. */
    title: string;
}

export type PanelStackProps<T extends PanelStackPanel = PanelStackPanel> = Omit<
    ComponentProps<'div'>,
    'children' | 'role'
> & {
    /**
     * The panels there are. The caller adds one to open it and takes it away to close it; how they
     * stand is the stack's, so the list's own order counts only for panels that arrive together.
     */
    panels: readonly T[];
    /** Draws a panel's content, below the stack's own header. */
    renderPanel: (panel: T) => ReactNode;
    /**
     * Draws what a bar shows in place of the title, and the panel's row in the "+N" menu: a line and
     * a second one at 11px fit, each with its own `truncate` where it may be long. It is drawn inside
     * a button, which it names, so it holds no control of its own; the close button's name keeps the
     * title. Where it draws nothing the title stands.
     */
    renderBar?: (panel: T) => ReactNode;
    /**
     * A panel's cross was pressed. The stack does nothing else: take the panel out of `panels`, or
     * ask first and take it out then.
     */
    onClose: (id: string) => void;
    /** The ids of the panels that are bars, controlled. */
    minimised?: string[];
    /** The bars at the start, uncontrolled. */
    defaultMinimised?: string[];
    /** Which panels are bars has changed, also because one folded for want of room. */
    onMinimisedChange?: (ids: string[]) => void;
    /** The id of the panel drawn large over the page, or `null`, controlled. A phone does not follow it. */
    enlarged?: string | null;
    /** The enlarged panel at the start, uncontrolled. */
    defaultEnlarged?: string | null;
    /** A panel was enlarged, or shrunk or folded, which is `null`. */
    onEnlargedChange?: (id: string | null) => void;
    /** Where the stack and its enlarged panel are drawn: a selector, an element, or `null` for in place. */
    portalTarget?: PortalTarget;
};

const noStore = (): (() => void) => () => {};

/** Reads the page right before a new layout is drawn and again right after. */
class Commit extends Component<{
    layout: PanelStackLayout;
    before: (previous: PanelStackLayout, next: PanelStackLayout) => void;
    after: (layout: PanelStackLayout) => void;
}> {
    override componentDidMount(): void {
        this.props.after(this.props.layout);
    }
    override getSnapshotBeforeUpdate(previous: { layout: PanelStackLayout }): null {
        if (previous.layout !== this.props.layout) {
            this.props.before(previous.layout, this.props.layout);
        }
        return null;
    }
    override componentDidUpdate(previous: { layout: PanelStackLayout }): void {
        if (previous.layout !== this.props.layout) this.props.after(this.props.layout);
    }
    override render(): ReactNode {
        return null;
    }
}

/**
 * Panels side by side at the bottom end of the page, which stays in use beside them: a note to a
 * customer, written while the job list is looked at. Each has a header with its title and buttons
 * to minimise, enlarge and close it.
 *
 * WHO OWNS WHAT. The caller's `panels` say which panels exist; the order, what folds, the bars, the
 * "+N" menu and the focus are the stack's. A panel that arrives stands at the end, and one that is
 * opened again counts as the newest. Keep the stack on the page while it is empty: a panel that is
 * there when the stack first appears takes no focus.
 *
 * WHAT FITS. The stack measures its own box. As many panels stand as fit, 380px each unless the page
 * sets another width; for a further one, the panel open longest folds to a bar and stays one until
 * someone opens it. Bars take what the panels leave, and the oldest go into the "+N" menu. Until the
 * first measurement, and wherever nothing can be measured, the newest panel stands.
 *
 * CLOSING asks nothing. `onClose` reports the id, and a caller with a draft asks its own question
 * first; the focus goes on to the next panel whichever way the panel leaves.
 *
 * KEYBOARD. Tab goes through the menu, the bars and the panels and on. Escape in a panel minimises
 * it, after anything open inside it; it never closes one. Opening goes to the panel's first
 * field, or to the field that had the focus before; minimising goes to the bar; closing goes to the
 * next panel, then the bars, then the control that opened it. F6 goes from the page to the panel used
 * last and back to the control it came from; while the stack holds something, the page takes that key
 * from the browser.
 *
 * ENLARGED, a panel is drawn in the shipped dialog, modal and with its scrim, while its place in the
 * row stays free. Shrink, Escape and a press on the scrim put it back, and the next Escape folds it.
 *
 * ON A PHONE, below 640px, one panel is open at a time and fills the screen in that same dialog;
 * minimising it or Escape goes back to the page. It neither follows `enlarged` nor sets it to a
 * panel; folding or closing that panel clears it as elsewhere. A panel that is open from the start
 * covers the page, so start it as a bar.
 *
 * WHAT A PANEL KEEPS. Its content is built once and stays on the page: what is typed, a rich editor's
 * undo history and how far a list is scrolled stay in a bar, in the row and in the dialog. Enlarging,
 * shrinking and opening a bar again can move it, which ends the browser's own undo history of
 * plain text fields; in a browser without `Element.moveBefore` an embedded page then loads again too.
 *
 * WHAT THE CONTENT IS. It brings its own padding, and its `<form>`, if it has one, inside it. It is not
 * drawn by the dialog it may be moved into, so the dialog family's title and close parts do not work
 * in it; the header has both.
 *
 * ON THE PAGE. It stands on layer 40, under every dialog and menu. `--brix-panel-stack-start` and
 * `--brix-panel-stack-bottom`, lengths set on the page, keep room at its start and under it for
 * what else is there.
 *
 * ITS SIZE. `--brix-panel-stack-panel-width` and `--brix-panel-stack-panel-height` are a panel's,
 * 380px and 480px where they are not set, and `--brix-panel-stack-enlarged-height` is the enlarged
 * one's, 560px. Each is a length in any unit, not a percentage, and none gets a panel past the
 * window. Set them on the page, or on the portal target: the enlarged panel is drawn beside the
 * stack, so a length set on the stack itself does not reach it. A width changed later counts from the
 * stack's next change or the window's next size.
 *
 * WHAT IT COVERS. `--brix-panel-stack-height` says how much of the page's foot the stack takes, on
 * the document root, or on a portal target that is a frame of its own, such as a transformed box.
 * Use it twice where the page scrolls, as `scroll-padding-block-end` and as room at the end, so that
 * a control reached with Tab is never left behind a panel. `--brix-panel-stack-bars-height` says the
 * same of the bars and the "+N" button alone, and is `0px` while there are none: a page that takes
 * it for the room at the end stops above the bars and runs on under an open panel. One stack to a
 * page: a second one says its height over the first. It is not printed. A server draws no panel's
 * content.
 */
export function PanelStack<T extends PanelStackPanel = PanelStackPanel>({
    panels,
    renderPanel,
    renderBar,
    onClose,
    minimised: minimisedProp,
    defaultMinimised,
    onMinimisedChange,
    enlarged: enlargedProp,
    defaultEnlarged,
    onEnlargedChange,
    portalTarget,
    className,
    onKeyDown: consumerKeyDown,
    ...rest
}: PanelStackProps<T>) {
    const labels = useFamilyLabels(PANEL_STACK_LABELS);
    const place = usePortalPlace(portalTarget);
    const onPage = useSyncExternalStore(
        noStore,
        () => true,
        () => false,
    );
    const [minimised, setMinimised] = useControllableState<string[]>({
        value: minimisedProp,
        defaultValue: defaultMinimised ?? [],
        onChange: onMinimisedChange,
        keepOnRelease: true,
    });
    const [enlarged, setEnlarged] = useControllableState<string | null>({
        value: enlargedProp,
        defaultValue: defaultEnlarged ?? null,
        onChange: onEnlargedChange,
        keepOnRelease: true,
    });
    const phone = useDialogFullscreen({ fullscreenBelow: 'sm' });
    const [session] = useState(createPanelStackSession);
    const [, redraw] = useReducer((count: number) => count + 1, 0);
    const [measured, setMeasured] = useState<ReturnType<typeof session.measure>>(null);
    const [status, setStatus] = useState('');

    // The order is the stack's own, kept from the last lists it saw; set during render, which React
    // allows for state derived from props.
    const ids = panels.map((panel) => panel.id);
    const [seen, setSeen] = useState({ order: ids, minimised });
    const order = panelStackOrder(seen.order, ids, seen.minimised, minimised);
    if (!alike(order, seen.order) || !alike(minimised, seen.minimised)) {
        setSeen({ order, minimised });
    }

    // What is asked for is drawn at once, but for a composition it would cut.
    const wanted = panelStackLayout({
        order,
        minimised,
        enlarged,
        room: measured?.room ?? null,
        metrics: measured?.metrics,
        phone,
    });
    const [drawn, setDrawn] = useState(wanted);
    const layout = session.next(drawn, wanted, redraw);
    if (layout !== drawn) setDrawn(layout);

    const park = useRef<HTMLDivElement | null>(null);
    const [parked, setParked] = useState<HTMLElement | null>(null);
    const takePark = useCallback((element: HTMLDivElement | null) => {
        park.current = element;
        setParked(element);
    }, []);
    const root = parked?.parentElement ?? null;
    const measure = useCallback(() => {
        const found = session.measure();
        // A stack that is not laid out now, as on paper, keeps its last answer.
        if (found !== null) {
            setMeasured((now) => (JSON.stringify(now) === JSON.stringify(found) ? now : found));
        }
    }, [session]);
    const after = useCallback(
        (next: PanelStackLayout) => {
            session.attach(park.current?.parentElement ?? null, park.current);
            session.afterDraw(next);
            measure();
        },
        [measure, session],
    );
    useEffect(() => session.listen(), [session]);
    useLayoutEffect(() => {
        if (root === null) return;
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
        observer?.observe(root);
        return () => {
            observer?.disconnect();
            session.release();
        };
    }, [measure, root, session]);

    const byId = new Map(panels.map((panel) => [panel.id, panel]));
    const titleOf = (id: string): string => byId.get(id)?.title ?? '';
    const barOf = (id: string): ReactNode => {
        const panel = byId.get(id);
        const drawn = panel && renderBar?.(panel);
        // What React draws as nothing would leave the button without a name.
        return drawn == null || typeof drawn === 'boolean' || drawn === '' ? titleOf(id) : drawn;
    };

    // Reports what folded for want of room, once each, and forgets the panels that are gone.
    const known = useRef({ ids, folded: [] as string[] });
    useEffect(() => {
        const folded = layout.certain ? layout.folded : [];
        const fresh = folded.filter((id) => !known.current.folded.includes(id));
        const gone = known.current.ids.filter((id) => !ids.includes(id));
        known.current = { ids, folded };
        const next = [
            ...minimised.filter((id) => !gone.includes(id)),
            ...fresh.filter((id) => !minimised.includes(id)),
        ];
        if (fresh.length > 0) {
            setStatus(
                fresh
                    .map((id) => formatLabel(labels.panelStackFolded, { title: titleOf(id) }))
                    .join(' '),
            );
        }
        if (!alike(next, minimised)) setMinimised(next);
        if (enlarged !== null && (gone.includes(enlarged) || minimised.includes(enlarged))) {
            setEnlarged(null);
        }
        // Once per layout and per list of panels.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [layout, ids.join('\n')]);

    function minimise(id: string): void {
        if (enlarged === id) setEnlarged(null);
        if (!minimised.includes(id)) setMinimised([...minimised, id]);
    }
    function reopen(id: string): void {
        // Also for one that only folded, which no list calls minimised.
        setSeen({ order: [...order.filter((other) => other !== id), id], minimised });
        if (minimised.includes(id)) setMinimised(minimised.filter((other) => other !== id));
    }
    function close(id: string, button: HTMLElement): void {
        // A question the caller asks first returns the focus to the cross, or on from it.
        setFocusSuccessor(button, () => session.successor(id));
        holdFocusReturn(button);
        onClose(id);
    }
    function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        consumerKeyDown?.(event);
        const id = session.escape(event.nativeEvent);
        if (id === null) return;
        holdEscape();
        minimise(id);
    }

    const chosen = useRef(false);
    // The engine takes a press on what is not its React child for one outside, so the content's own
    // presses, and those in a layer opened from it, are told apart here.
    const pressed = useRef<Event | null>(null);
    const large = layout.dialog;
    const stack = (
        <>
            <DialogSurface
                open={large !== null}
                onOpenChange={(open) => {
                    if (open || large === null) return;
                    if (phone) minimise(large);
                    else setEnlarged(null);
                }}
                label={titleOf(large ?? '')}
                fullscreenBelow="sm"
                portalTarget={portalTarget}
                className={PANEL_STACK_DIALOG}
                onOpenAutoFocus={session.settle}
                onCloseAutoFocus={session.settle}
                onInteractOutside={(event) => {
                    if (event.detail.originalEvent === pressed.current) event.preventDefault();
                }}
            >
                {large === null ? null : <DialogSlot key={large} id={large} session={session} />}
            </DialogSurface>
            <div
                {...rest}
                {...boundaryFor(place, rest)}
                data-slot="panel-stack"
                role={panels.length > 0 ? 'region' : undefined}
                aria-label={
                    panels.length > 0 ? (rest['aria-label'] ?? labels.panelStackLabel) : undefined
                }
                className={cn(PANEL_STACK, className)}
                onKeyDown={onKeyDown}
            >
                <div ref={takePark} hidden />
                <span role="status" className="sr-only">
                    {status}
                </span>
                {layout.more.length === 0 ? null : (
                    <MenuRoot>
                        <MenuTrigger asChild>
                            <button
                                type="button"
                                data-slot="panel-stack-more"
                                aria-label={formatLabel(labels.panelStackMore, {
                                    count: layout.more.length,
                                })}
                                className={PANEL_STACK_MORE}
                            >
                                +{layout.more.length}
                            </button>
                        </MenuTrigger>
                        <MenuContent
                            side="top"
                            align="start"
                            className={PANEL_STACK_MENU}
                            onCloseAutoFocus={(event) => {
                                if (chosen.current) session.settle(event);
                                chosen.current = false;
                            }}
                        >
                            {layout.more.map((id) => (
                                <MenuItem
                                    key={id}
                                    onSelect={() => {
                                        chosen.current = true;
                                        reopen(id);
                                    }}
                                >
                                    <span className={PANEL_STACK_MENU_TITLE}>{barOf(id)}</span>
                                </MenuItem>
                            ))}
                        </MenuContent>
                    </MenuRoot>
                )}
                {layout.bars.map((id) => (
                    <div
                        key={`bar-${id}`}
                        data-slot="panel-stack-bar"
                        data-panel={id}
                        className={PANEL_STACK_BAR}
                    >
                        <button
                            type="button"
                            data-slot="panel-stack-bar-name"
                            aria-expanded={false}
                            className={cn(PANEL_STACK_BAR_NAME, renderBar && PANEL_STACK_BAR_DRAWN)}
                            onClick={() => reopen(id)}
                        >
                            {barOf(id)}
                        </button>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            tooltip
                            aria-label={formatLabel(labels.panelStackClose, { title: titleOf(id) })}
                            data-testid="panel-stack-close"
                            className={PANEL_STACK_CONTROL}
                            onClick={(event) => close(id, event.currentTarget)}
                        >
                            <XIcon />
                        </Button>
                    </div>
                ))}
                {layout.order.map((id) => {
                    const panel = byId.get(id);
                    return panel === undefined ? null : (
                        <StackPanel
                            key={id}
                            id={id}
                            title={panel.title}
                            open={layout.open.includes(id)}
                            enlarged={large === id}
                            phone={phone}
                            session={session}
                            labels={labels}
                            onMinimise={() => minimise(id)}
                            onEnlarge={(on) => setEnlarged(on ? id : null)}
                            onPress={(event) => void (pressed.current = event)}
                            onClose={(button) => close(id, button)}
                        >
                            {renderPanel(panel)}
                        </StackPanel>
                    );
                })}
            </div>
            <Commit layout={layout} before={session.beforeDraw} after={after} />
        </>
    );

    // A server has no page to portal into; in place it draws the panels, without their content.
    if (!onPage && place.kind !== 'in-place') return null;
    return drawPortal(place, stack, (container) => createPortal(stack, container ?? document.body));
}

function alike(a: readonly string[], b: readonly string[]): boolean {
    return a.length === b.length && a.every((id, index) => id === b[index]);
}
