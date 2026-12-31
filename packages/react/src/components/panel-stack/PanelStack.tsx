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
import { XIcon } from '../icon';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger } from '../menu';
import {
    PANEL_STACK,
    PANEL_STACK_BAR,
    PANEL_STACK_BAR_NAME,
    PANEL_STACK_CONTROL,
    PANEL_STACK_MENU,
    PANEL_STACK_MENU_TITLE,
    PANEL_STACK_MORE,
} from './panelStackClasses';
import { StackPanel } from './StackPanel';

/** One panel of a stack. */
export interface PanelStackPanel {
    /** Names the panel; it stays the same for as long as the panel is there. */
    id: string;
    /** The title in the header, on the bar and in every button's name. */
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
    /** Where the stack is drawn: a selector, an element, or `null` for in place. */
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
 * to minimise and close it.
 *
 * WHO OWNS WHAT. The caller's `panels` say which panels exist; the order, what folds, the bars, the
 * "+N" menu and the focus are the stack's. A panel that arrives stands at the end, and one that is
 * opened again counts as the newest. Keep the stack on the page while it is empty: a panel that is
 * there when the stack first appears takes no focus.
 *
 * WHAT FITS. The stack measures its own box. As many panels stand as fit, 380px each; for a
 * further one, the panel open longest folds to a bar and stays one until someone opens it. Bars
 * take what the panels leave, and the oldest go into the "+N" menu. Until the first measurement,
 * and wherever nothing can be measured, the newest panel stands.
 *
 * CLOSING asks nothing. `onClose` reports the id, and a caller with a draft asks its own question
 * first; the focus goes on to the next panel whichever way the panel leaves.
 *
 * KEYBOARD. Tab goes through the menu, the bars and the panels and on. Escape in a panel minimises
 * it, after anything open inside it; it never closes one. Opening goes to the panel's first
 * field, or to the field that had the focus before; minimising goes to the bar; closing goes to the
 * next panel, then the bars, then the control that opened it.
 *
 * WHAT A PANEL KEEPS. Its content is built once and stays on the page while it is a bar: what is
 * typed, a rich editor's undo history and how far a list is scrolled stay. Opening a bar again can
 * move it to the end of the row, which ends the browser's own undo history of plain text fields;
 * in a browser without `Element.moveBefore` an embedded page then loads again too.
 *
 * ON THE PAGE. It stands on layer 40, under every dialog and menu. `--brix-panel-stack-start` and
 * `--brix-panel-stack-bottom`, lengths set on the page, keep room at its start and under it for what
 * else is there. It is not printed.
 */
export function PanelStack<T extends PanelStackPanel = PanelStackPanel>({
    panels,
    renderPanel,
    onClose,
    minimised: minimisedProp,
    defaultMinimised,
    onMinimisedChange,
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
    const [session] = useState(createPanelStackSession);
    const [, redraw] = useReducer((count: number) => count + 1, 0);
    const [room, setRoom] = useState<number | null>(null);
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
    const wanted = panelStackLayout({ order, minimised, room });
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
    const after = useCallback(
        (next: PanelStackLayout) => {
            session.attach(park.current?.parentElement ?? null, park.current);
            session.afterDraw(next);
        },
        [session],
    );
    useEffect(() => session.listen(), [session]);
    useLayoutEffect(() => {
        if (root === null) return;
        const measure = (): void => {
            // A stack that is not laid out now, as on paper, keeps its last answer.
            if (root.clientWidth > 0) setRoom(root.clientWidth);
        };
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure);
        observer.observe(root);
        return () => observer.disconnect();
    }, [root]);

    const byId = new Map(panels.map((panel) => [panel.id, panel]));
    const titleOf = (id: string): string => byId.get(id)?.title ?? '';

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
        // Once per layout and per list of panels.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [layout, ids.join('\n')]);

    function minimise(id: string): void {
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
    const stack = (
        <>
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
                                    <span className={PANEL_STACK_MENU_TITLE}>{titleOf(id)}</span>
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
                            aria-expanded={false}
                            className={PANEL_STACK_BAR_NAME}
                            onClick={() => reopen(id)}
                        >
                            {titleOf(id)}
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
                            session={session}
                            labels={labels}
                            onMinimise={() => minimise(id)}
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
