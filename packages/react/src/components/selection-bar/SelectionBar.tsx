import {
    actionsThatFit,
    cardsQuery,
    collectionStop,
    dockedActions,
    formatLabel,
    holdFocusReturn,
    menuHref,
    selectAllWords,
    SELECTION_BAR_COMPACT,
    SELECTION_BAR_GAP,
    SELECTION_BAR_LABELS,
    SELECTION_BAR_REST_MS,
    setFocusSuccessor,
    tabBarInset,
    type BreakpointName,
} from '@noix-dev/brix-core';
import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type ComponentProps,
    type ComponentType,
    type MouseEvent,
    type ReactElement,
    type ReactNode,
    type RefObject,
} from 'react';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useLinkDoor } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';
import { useEscapeGuard } from '../../lib/useEscapeGuard';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { Button } from '../button';
import { ChevronDownIcon, EllipsisIcon } from '../icon';
import {
    isBusyAction,
    isLinkAction,
    isSubmenuAction,
    submenuRows,
    type RowAction,
    type RowMenuAction,
} from '../row-actions/rowAction';
import { RowActionsMenu } from '../row-actions/RowActionsMenu';
import { Spinner } from '../spinner';
import { Tooltip } from '../tooltip';
import {
    SELECTION_BAR,
    SELECTION_BAR_ACTIONS,
    SELECTION_BAR_COVERED,
    SELECTION_BAR_DOCKED,
    SELECTION_BAR_LEAD,
    SELECTION_BAR_LINE,
    SELECTION_BAR_STATUS,
    SELECTION_BAR_TOOLBAR,
} from './selectionBarClasses';
import { SelectionCount } from './SelectionCount';

export type SelectionBarProps = Omit<ComponentProps<'div'>, 'children'> & {
    /** How many are selected. At 0 the resting toolbar is drawn, above it the bar. */
    count: number;
    /** How many there are in all: "Selected: 3 of 214". Left out, the count stands alone. */
    total?: number;
    /** What can be done with the selection, in the order it is drawn; the last ones fold first. */
    actions?: RowMenuAction[];
    /** Clear selection was pressed, or Escape inside the bar: let the selection go. */
    onClear: () => void;
    /**
     * "Select all {total}" was pressed. The button is drawn only when this is given and `count` is
     * under `total`; knowing every key, loaded or not, is the caller's.
     */
    onSelectAll?: () => void;
    /**
     * The collection the selection is in. When the bar leaves while it holds the focus, the focus
     * goes to the first tab stop inside this element.
     */
    returnFocus?: RefObject<HTMLElement | null>;
    /**
     * Below this breakpoint the bar stands at the foot of the window, and the toolbar stays where
     * it is. `false` keeps the bar in the toolbar's place at every width.
     */
    dockBelow?: BreakpointName | false;
    /** Routes a plain press on an action that links to an in-app path; cancel the event and route. */
    onNavigate?: LinkNavigate;
    /** The resting toolbar, which the bar replaces at the same height while something is selected. */
    children?: ReactNode;
};

/** Whether a tooltip is open: the topmost layer, whose Escape comes before the bar's. */
function tooltipOpen(): boolean {
    return document.querySelector('[data-slot="tooltip"]') !== null;
}

/**
 * A bar for what is selected, in any view: the count, Clear, an optional "Select all" and the
 * caller's actions. Put the view's toolbar inside it: while something is selected the bar stands in
 * the toolbar's place.
 *
 * NOTHING MOVES. The toolbar and the bar share one place, which is always as high as the higher of
 * the two (44px at least). While covered the toolbar keeps its place and its state, is not drawn,
 * and is `inert`, so neither Tab nor a screen reader reaches it. Without a toolbar the place is
 * empty until something is selected.
 *
 * WHAT FITS. The actions are drawn as buttons at the far end, in the caller's order. What does not
 * fit is folded into "More actions", the last ones first; the bar measures its own buttons, so a
 * longer language folds sooner, and it never wraps. Narrower than 800px, Clear is a glyph and
 * "Select all" is the menu's first row. A server cannot measure, so its markup holds the count and
 * "More actions", and the buttons follow on the client. The fold stands still while a menu of the
 * bar is open.
 *
 * THE ACTIONS are `RowActions`' type. `danger` is the destructive button; a link action is a link,
 * a submenu action a button with a menu. A disabled action with a `hint` is disabled with a reason:
 * focusable, refusing its presses, the reason in a tooltip and, folded, the row's second line. A
 * `hint` on an enabled action is a tooltip. A `busy` action keeps its strength and its focus, shows
 * a spinner and refuses presses; folded, its row and "More actions" show the spinner, and the menu
 * still opens.
 *
 * ON A PHONE (`dockBelow`, `sm` unless set) the bar is one line at the foot of the window: the
 * count, Clear, the first two actions that have an `icon` as glyphs, and the rest with "Select all"
 * under one menu button. It stands on layer 30, above a `NavTabBar` where one is drawn, and clear
 * of the phone's home bar. The toolbar stays usable. **Leave room at the page's foot for it** (a
 * `padding-bottom` and a `scroll-padding-bottom` of about 4.5rem while something is selected), or
 * it covers the last rows. An ancestor with a `transform` would hold it, as it holds anything
 * `fixed`.
 *
 * FOCUS. The bar never takes the focus when it appears. When it leaves while it holds the focus
 * (Clear, Escape, an action that empties the selection, a dialog such an action opened), the focus
 * goes to the first stop inside `returnFocus`'s element. An action that folds while it holds the
 * focus hands it to "More actions", and a toolbar control the bar covers hands it to Clear.
 *
 * ESCAPE inside the bar clears the selection, after an open menu or tooltip has taken its own. A
 * dialog around it closes on the next press.
 *
 * WHAT IS SAID. The bar is a `group` named "Selection". The count is said in a status line that is
 * always there once it has rested for half a second, and only when the count or its wording
 * changes, never because the total did. After Clear nothing is said.
 *
 * `className`, the ref and every other prop land on the root, which is always there.
 */
export function SelectionBar({
    count,
    total,
    actions = [],
    onClear,
    onSelectAll,
    returnFocus,
    dockBelow = 'sm',
    onNavigate,
    className,
    children,
    ...rest
}: SelectionBarProps) {
    const labels = useFamilyLabels(SELECTION_BAR_LABELS);
    const provided = useUiLanguage();
    const language =
        provided ||
        (typeof document === 'undefined' ? '' : document.documentElement.lang) ||
        undefined;
    const number = useMemo(() => new Intl.NumberFormat(language), [language]);
    const docks = useMediaQuery(dockBelow === false ? null : cardsQuery(dockBelow));
    const shown = count > 0;
    const covered = shown && !docks;
    const toolbarRef = useRef<HTMLDivElement>(null);

    const shortWords = formatLabel(labels.selectionBarCount, { count: number.format(count) });
    const words =
        total === undefined
            ? shortWords
            : formatLabel(labels.tableSelectedCount, {
                  count: number.format(count),
                  total: number.format(total),
              });

    // Said when the count or its wording changes, never because the total did.
    const [said, setSaid] = useState('');
    const key = shown
        ? [count, labels.tableSelectedCount, labels.selectionBarCount, language].join('|')
        : '';
    const spoken = useRef(key);
    const latest = useRef('');
    useEffect(() => {
        latest.current = shown ? words : '';
    });
    useEffect(() => {
        if (spoken.current === key) return;
        const timer = setTimeout(() => {
            spoken.current = key;
            setSaid(latest.current);
        }, SELECTION_BAR_REST_MS);
        return () => clearTimeout(timer);
    }, [key]);

    // The bar held the focus as it left: its own cleanup runs before the DOM lets it go and says
    // so here, and the focus moves once the collection has its new content.
    const orphaned = useRef(false);
    const collection = useCallback(
        () => (returnFocus === undefined ? null : collectionStop(returnFocus.current)),
        [returnFocus],
    );
    useLayoutEffect(() => {
        if (!orphaned.current) return;
        orphaned.current = false;
        collection()?.focus();
    });
    const onLeave = useCallback(() => {
        orphaned.current = true;
    }, []);

    return (
        <div {...rest} data-slot="selection-bar" className={cn(SELECTION_BAR, className)}>
            {children !== undefined && children !== null && children !== false && (
                <div
                    ref={toolbarRef}
                    data-slot="selection-bar-toolbar"
                    inert={covered}
                    className={cn(SELECTION_BAR_TOOLBAR, covered && SELECTION_BAR_COVERED)}
                >
                    {children}
                </div>
            )}
            {shown && (
                <Bar
                    words={docks ? shortWords : words}
                    clearLabel={labels.tableClearSelection}
                    moreLabel={labels.moreActions}
                    name={labels.selectionBarLabel}
                    selectAll={
                        onSelectAll === undefined || (total !== undefined && count >= total)
                            ? null
                            : {
                                  label: selectAllWords(
                                      labels.selectionBarSelectAll,
                                      total === undefined ? null : number.format(total),
                                  ),
                                  handler: onSelectAll,
                                  testid: 'selection-bar-select-all',
                              }
                    }
                    docked={docks}
                    actions={actions}
                    onClear={onClear}
                    onLeave={onLeave}
                    onNavigate={onNavigate}
                    collection={collection}
                    toolbar={toolbarRef}
                />
            )}
            <span role="status" data-slot="selection-bar-status" className={SELECTION_BAR_STATUS}>
                {said}
            </span>
        </div>
    );
}

type BarProps = {
    words: string;
    clearLabel: string;
    moreLabel: string;
    name: string;
    selectAll: RowAction | null;
    docked: boolean;
    actions: RowMenuAction[];
    onClear: () => void;
    onLeave: () => void;
    onNavigate: LinkNavigate | undefined;
    /** The collection's first stop, where the focus goes when the bar leaves with it. */
    collection: () => HTMLElement | null;
    toolbar: RefObject<HTMLDivElement | null>;
};

/** An action's own key: its test id where it has one, else its place, as the menu keys its rows. */
function keyOf(action: RowMenuAction, index: number): string {
    return `action-${action.testid ?? index}`;
}

/** The bar itself, mounted while something is selected. */
function Bar({
    words,
    clearLabel,
    moreLabel,
    name,
    selectAll,
    docked,
    actions,
    onClear,
    onLeave,
    onNavigate,
    collection,
    toolbar,
}: BarProps) {
    const barRef = useRef<HTMLDivElement>(null);
    const leadRef = useRef<HTMLDivElement>(null);
    const actionsRef = useRef<HTMLDivElement>(null);
    const clearRef = useRef<HTMLButtonElement>(null);
    const moreRef = useRef<HTMLButtonElement>(null);
    /** The menu that is open: "More actions" or a submenu action's own. */
    const [openMenu, setOpenMenu] = useState<string | null>(null);
    /** The bar's own width once laid out; 0 before, on a server and where nothing is laid out. */
    const [width, setWidth] = useState(0);
    /** The fonts that have finished loading so far, which change a label's width. */
    const [fonts, setFonts] = useState(0);
    /** How many actions are drawn as buttons; `null` for the pass that draws all, to measure. */
    const [fit, setFit] = useState<number | null>(0);
    /** What the fold was measured for. */
    const measured = useRef<string | null>(null);
    const compact = docked || (width > 0 && width < SELECTION_BAR_COMPACT);
    const inMenu = compact ? selectAll : null;

    // Everything a drawn width depends on.
    const signature = [
        docked,
        width,
        fonts,
        words,
        inMenu === null && selectAll !== null ? selectAll.label : '',
        inMenu !== null,
        moreLabel,
        actions.some(isBusyAction),
        ...actions.map((action) =>
            [
                action.label,
                action.icon !== undefined,
                isBusyAction(action),
                isSubmenuAction(action),
            ].join(),
        ),
    ].join('\n');

    // The toolbar held the focus as the bar covered it. Before anything is measured, because a
    // browser takes the focus off an inert element at its next layout.
    useLayoutEffect(() => {
        if (!docked && toolbar.current?.contains(document.activeElement)) {
            clearRef.current?.focus();
        }
    }, [docked, toolbar]);

    // Measured in the layout phase, so every pass is over before the browser paints; each pass
    // that sets a state reads what the next one compares, so they end.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useLayoutEffect(() => {
        const bar = barRef.current;
        if (bar === null || docked || openMenu !== null) return;
        if (bar.clientWidth !== width) {
            setWidth(bar.clientWidth);
            return;
        }
        if (fit !== null) {
            if (measured.current !== signature) setFit(null);
            return;
        }
        measured.current = signature;
        const buttons = [
            ...(actionsRef.current?.querySelectorAll<HTMLElement>('[data-bar-action]') ?? []),
        ];
        // Nothing is laid out (hidden, or no layout at all): every action is drawn.
        const next =
            width === 0
                ? actions.length
                : actionsThatFit(
                      buttons.map((button) => button.getBoundingClientRect().width),
                      width - (leadRef.current?.offsetWidth ?? 0) - SELECTION_BAR_GAP,
                      {
                          more: moreRef.current?.getBoundingClientRect().width ?? 0,
                          always: inMenu !== null,
                      },
                  );
        if (buttons.slice(next).some((button) => button === document.activeElement)) {
            moreRef.current?.focus();
        }
        setFit(next);
    });

    useEffect(() => {
        const bar = barRef.current;
        if (bar === null) return;
        const observer =
            typeof ResizeObserver === 'undefined'
                ? null
                : new ResizeObserver(() => setWidth(bar.clientWidth));
        observer?.observe(bar);
        let live = true;
        void document.fonts?.ready.then(() => {
            if (live) setFonts((times) => times + 1);
        });
        return () => {
            live = false;
            observer?.disconnect();
        };
    }, []);

    // A docked bar stands above a drawn tab bar, which keeps the phone's home bar clear itself.
    const [inset, setInset] = useState(0);
    useLayoutEffect(() => {
        if (!docked) return;
        const read = () => setInset(tabBarInset(document));
        read();
        window.addEventListener('resize', read);
        return () => window.removeEventListener('resize', read);
    }, [docked]);

    // A dialog opened from one of the buttons outlives the bar when it empties the selection: its
    // return goes to the collection then.
    useLayoutEffect(() => {
        for (const button of barRef.current?.querySelectorAll('button, a') ?? []) {
            setFocusSuccessor(button, collection);
        }
    });

    useLayoutEffect(() => {
        const bar = barRef.current;
        return () => {
            if (bar?.contains(document.activeElement)) onLeave();
        };
    }, [onLeave]);

    function clear() {
        // First the collection, then the bar leaves.
        if (barRef.current?.contains(document.activeElement)) collection()?.focus();
        onClear();
    }
    useEscapeGuard(barRef, true, clear, tooltipOpen);

    let buttons: RowMenuAction[];
    let folded: RowMenuAction[];
    if (docked) {
        ({ shown: buttons, folded } = dockedActions(actions));
    } else {
        buttons = actions.slice(0, fit ?? actions.length);
        folded = fit === null ? actions : actions.slice(fit);
    }
    const rows = inMenu === null ? folded : [inMenu, ...folded];
    const hasMore = rows.length > 0;
    const busy = folded.some(isBusyAction);

    function menuProps(id: string) {
        return {
            open: openMenu === id,
            onOpenChange: (open: boolean) =>
                setOpenMenu((now) => (open ? id : now === id ? null : now)),
            point: null,
            onPointChange: () => undefined,
            reasonBelow: true,
            onNavigate,
        };
    }

    return (
        <div
            ref={barRef}
            role="group"
            aria-label={name}
            data-slot="selection-bar-group"
            data-docked={docked ? '' : undefined}
            className={docked ? SELECTION_BAR_DOCKED : SELECTION_BAR_LINE}
            style={docked && inset > 0 ? { bottom: inset, paddingBottom: '0.75rem' } : undefined}
        >
            <div ref={leadRef} data-slot="selection-bar-lead" className={SELECTION_BAR_LEAD}>
                <SelectionCount
                    slot="selection-bar-selection"
                    words={words}
                    clearLabel={clearLabel}
                    onClear={clear}
                    size={docked ? 'lg' : 'sm'}
                    compact={compact}
                    clearTestid="selection-bar-clear"
                    clearRef={clearRef}
                />
                {selectAll !== null && inMenu === null && (
                    <Button
                        variant="ghost"
                        size="sm"
                        data-testid={selectAll.testid}
                        onClick={selectAll.handler}
                    >
                        {selectAll.label}
                    </Button>
                )}
            </div>
            {(buttons.length > 0 || hasMore) && (
                <div
                    ref={actionsRef}
                    data-slot="selection-bar-actions"
                    className={SELECTION_BAR_ACTIONS}
                >
                    {buttons.map((action) => {
                        const id = keyOf(action, actions.indexOf(action));
                        return (
                            <BarAction
                                key={id}
                                id={id}
                                action={action}
                                glyph={docked}
                                onNavigate={onNavigate}
                                menu={menuProps(id)}
                                collection={collection}
                            />
                        );
                    })}
                    {hasMore && (
                        <RowActionsMenu
                            key="more"
                            {...menuProps('more')}
                            actions={rows}
                            menuLabel={moreLabel}
                            returnFocus={() =>
                                moreRef.current?.isConnected ? moreRef.current : collection()
                            }
                            trigger={
                                <Button
                                    ref={moreRef}
                                    variant="outline"
                                    size={docked ? 'icon-lg' : 'sm'}
                                    data-testid="selection-bar-more"
                                    aria-label={docked ? moreLabel : undefined}
                                >
                                    {busy && <Spinner size="sm" />}
                                    {!busy && docked && <EllipsisIcon />}
                                    {!docked && moreLabel}
                                    {!docked && <ChevronDownIcon />}
                                </Button>
                            }
                        />
                    )}
                </div>
            )}
        </div>
    );
}

type BarActionProps = {
    id: string;
    action: RowMenuAction;
    /** Draws the glyph alone, the label being the button's name. */
    glyph: boolean;
    onNavigate: LinkNavigate | undefined;
    menu: Omit<ComponentProps<typeof RowActionsMenu>, 'actions'>;
    collection: () => HTMLElement | null;
};

/** One action as a button, a link or a button with a menu. */
function BarAction({ id, action, glyph, onNavigate, menu, collection }: BarActionProps) {
    const linkDoor = useLinkDoor();
    const triggerRef = useRef<HTMLButtonElement>(null);
    const Icon = action.icon;
    const icon = Icon === undefined ? null : <Icon data-icon="inline-start" aria-hidden="true" />;
    const shared = {
        variant: 'outline' as const,
        size: glyph ? ('icon-lg' as const) : ('sm' as const),
        'data-testid': action.testid,
        'data-bar-action': id,
        'aria-label': glyph ? action.label : undefined,
    };

    if (isSubmenuAction(action)) {
        const rows = submenuRows(action);
        return (
            <RowActionsMenu
                {...menu}
                actions={rows}
                menuLabel={action.label}
                returnFocus={() =>
                    triggerRef.current?.isConnected ? triggerRef.current : collection()
                }
                trigger={
                    <Button
                        {...shared}
                        ref={triggerRef}
                        disabled={action.disabled === true || rows.length === 0}
                    >
                        {isBusyAction(action) ? <Spinner size="sm" /> : icon}
                        {glyph ? null : action.label}
                        {glyph ? null : <ChevronDownIcon />}
                    </Button>
                }
            />
        );
    }

    const off = action.disabled === true;
    const hint = action.hint;
    const look = {
        ...shared,
        variant: action.danger === true ? ('destructive' as const) : shared.variant,
        // The glyph's name in a tooltip, unless the hint is what a tooltip says.
        tooltip: glyph && (hint === undefined || off),
    };
    const content = (
        <>
            {icon}
            {glyph ? null : action.label}
        </>
    );
    const href = isLinkAction(action) ? menuHref(action.href) : null;
    if (off || (isLinkAction(action) && href === null)) {
        return (
            <Button {...look} disabled disabledReason={hint}>
                {content}
            </Button>
        );
    }
    const noted = (button: ReactElement) =>
        hint === undefined ? button : <Tooltip trigger={button} content={hint} />;
    if (isLinkAction(action)) {
        const link = linkDoor(href, {
            onNavigate,
            pathOnly: true,
            target: action.target,
            download: action.download,
        });
        // The button's own props are its element's, which here is the door's link.
        const LinkButton = Button as ComponentType<Record<string, unknown>>;
        return noted(
            <LinkButton
                {...look}
                as={link?.as ?? 'a'}
                {...link?.props}
                onClick={(event: MouseEvent<HTMLElement>) => link?.follow(event)}
            >
                {content}
            </LinkButton>,
        );
    }
    return noted(
        <Button
            {...look}
            loading={isBusyAction(action)}
            onClick={(event: MouseEvent<HTMLButtonElement>) => {
                // Where a dialog the action opens hands the focus back.
                holdFocusReturn(event.currentTarget);
                action.handler();
            }}
        >
            {content}
        </Button>,
    );
}
