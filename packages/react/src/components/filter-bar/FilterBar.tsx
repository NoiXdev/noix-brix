import { FILTER_BAR_LABELS, formatLabel, type BreakpointName } from '@noix-dev/brix-core';
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { buttonVariants } from '../button';
import { FilterIcon } from '../icon';
import {
    FILTER_BAR_ACTIONS,
    FILTER_BAR_ACTIVE,
    FILTER_BAR_FOLD_COUNT,
    FILTER_BAR_LINE_IDLE,
    FILTER_BAR_REGION,
    FILTER_BAR_REGION_ACTIVE,
    FILTER_BAR_REGION_ROW,
    FILTER_BAR_RESET,
    FILTER_BAR_RESET_FOLDED,
    FILTER_BAR_ROW,
    FILTER_BAR_SEARCH,
    FILTER_BAR_SEARCH_FOLDED,
    FILTER_BAR_STATUS,
} from './filterBarClasses';
import { FilterBarContext, InBarStatusContext } from './filterBarContext';
import { focusFell, focusFirstIn } from './focusHandOff';

export type FilterBarProps = Omit<ComponentPropsWithRef<'div'>, 'role'> & {
    /** The landmark's name, "Filter jobs". */
    label: string;
    /** Below this breakpoint the bar folds behind a "Filter" button. */
    foldBelow?: BreakpointName;
    /** How many filters are on, drawn on the folded bar's button. */
    activeCount?: number;
    /** The width of the search slot on a wide bar, any CSS length; never wider than the row. */
    searchWidth?: string;
    /** The search field, first in the first row. */
    search?: ReactNode;
    /** The quick filters and the filter menus. */
    children?: ReactNode;
    /** The page's own buttons, at the end of the first row. */
    actions?: ReactNode;
    /** The pills of the filters that are on; Reset is drawn while it holds something. */
    active?: ReactNode;
    /** The result count, drawn into the bar's own status region. */
    count?: ReactNode;
    /** "Reset filters" was pressed. */
    onReset?: () => void;
};

/**
 * A row of filter parts above a table or a list: a search field, quick filters and menus, actions
 * at the end, and, only while anything is filtered, a second row of active filters, "Reset
 * filters" and a count.
 *
 * The bar is a `role="search"` landmark named by `label`. It owns no filter state: every part in
 * it reports to the page, which filters. `search` holds the field (a `SearchField`), `children`
 * the quick filters (toggle `Chip`s) and the filter menus, `actions` the page's own buttons,
 * pushed to the end, `active` the pills (`ActiveFilters`) and `count` the result count (a
 * `ResultCount`). While `active` holds something (`null`, `undefined`, `false` and an empty string
 * are nothing) the bar draws "Reset filters" after it and calls `onReset` when it is pressed.
 *
 * The bar's own `role="status"` region is mounted with the bar, empty, and `count` is drawn into
 * it, so a screen reader that registered the region at the start hears the count when it arrives
 * and each time it changes; a `ResultCount` there is the region's plain text. Typing in the field
 * says nothing until the page's answer moves the count.
 *
 * Below `foldBelow` (`md`) the bar folds: the first row keeps the search field and a "Filter"
 * disclosure button, with `activeCount` in a pill and in its name ("Filter, 2 active"); open, the
 * quick filters, the actions and the pills are drawn in the flow under it. The count and Reset are
 * never folded: a line under the first row (under the open region) draws them, the count first.
 * Only one of the two forms is in the document, so anything in `children` is unmounted while the
 * fold is shut and on a resize across `foldBelow`: its state is the page's. Where `matchMedia`
 * does not exist (a server render, jsdom) the bar is the folded form.
 *
 * When the pills or Reset go while focus is on them and no pill is left to take it, focus moves to
 * the bar's first control left (the search field's input, where there is one), else to the bar's
 * region itself, which carries `tabIndex={-1}` for it, so it never falls to the page's body. An
 * `ActiveFilters` kept mounted with an empty list counts as nothing: no Reset, no second row.
 *
 * `className` and every other prop land on the root.
 */
export function FilterBar({
    label,
    foldBelow = 'md',
    activeCount,
    searchWidth = '260px',
    search,
    children,
    actions,
    active,
    count: countNode,
    onReset,
    className,
    ref,
    ...rest
}: FilterBarProps) {
    const labels = useFamilyLabels(FILTER_BAR_LABELS);
    const wide = useBreakpoint(foldBelow);
    const [open, setOpen] = useState(false);
    const regionId = useId();
    const rootEl = useRef<HTMLDivElement | null>(null);
    const rootRef = useCallback(
        (node: HTMLDivElement | null) => {
            rootEl.current = node;
            if (typeof ref === 'function') ref(node);
            else if (ref) (ref as { current: HTMLDivElement | null }).current = node;
        },
        [ref],
    );
    const resetEl = useRef<HTMLButtonElement | null>(null);
    const heldFocus = useRef(false);

    const count =
        activeCount !== undefined && Number.isFinite(activeCount) && activeCount > 0
            ? activeCount
            : undefined;
    const foldName =
        count === undefined ? undefined : formatLabel(labels.filterBarFoldCount, { count });
    // The pills each `ActiveFilters` in the bar draws: a list kept mounted while empty is nothing.
    const [pillLists, setPillLists] = useState<ReadonlyMap<symbol, number>>(() => new Map());
    const pillsEmpty = pillLists.size > 0 && Array.from(pillLists.values()).every((n) => n === 0);
    const hasActiveSlot = hasContent(active);
    const hasActive = hasActiveSlot && !pillsEmpty;
    // The second row (the folded bar's line) takes room only while it holds more than the region.
    const hasLine = hasActive || hasContent(countNode);

    const context = useMemo(
        () => ({
            handOff: () => {
                if (!focusFell()) return;
                if (resetEl.current) resetEl.current.focus();
                else focusFirstIn(rootEl.current);
            },
            noteFocusLost: () => {
                heldFocus.current = true;
            },
            reportPills: (key: symbol, n: number | null) => {
                setPillLists((prev) => {
                    if (n === null ? !prev.has(key) : prev.get(key) === n) return prev;
                    const next = new Map(prev);
                    if (n === null) next.delete(key);
                    else next.set(key, n);
                    return next;
                });
            },
        }),
        [],
    );

    // The pills or Reset go while focus is on them: the focus would fall to the body, so it is
    // handed to the bar's first control left (the field, where there is one), else to the bar
    // itself. A part says so as its node is detached,
    // while it is still in the document, and the hand-off happens once the commit is done.
    const resetRef = useCallback((node: HTMLButtonElement | null) => {
        resetEl.current = node;
        if (node === null) return;
        return () => {
            resetEl.current = null;
            if (node.contains(document.activeElement)) heldFocus.current = true;
        };
    }, []);
    useLayoutEffect(() => {
        if (!heldFocus.current) return;
        heldFocus.current = false;
        context.handOff();
    });

    const reset = (folded: boolean) =>
        hasActive ? (
            <button
                ref={resetRef}
                data-slot="filter-bar-reset"
                type="button"
                className={
                    folded ? cn(FILTER_BAR_RESET, FILTER_BAR_RESET_FOLDED) : FILTER_BAR_RESET
                }
                onClick={() => onReset?.()}
            >
                {labels.filterReset}
            </button>
        ) : null;
    const status = (folded: boolean) => (
        <span
            data-slot="filter-bar-status"
            role="status"
            className={folded ? undefined : FILTER_BAR_STATUS}
        >
            <InBarStatusContext.Provider value>{countNode}</InBarStatusContext.Provider>
        </span>
    );

    return (
        <FilterBarContext.Provider value={context}>
            <div
                {...rest}
                ref={rootRef}
                data-slot="filter-bar"
                role="search"
                tabIndex={-1}
                aria-label={label}
                className={cn(className)}
            >
                <div data-slot="filter-bar-row" className={FILTER_BAR_ROW}>
                    {hasContent(search) ? (
                        <div
                            data-slot="filter-bar-search"
                            className={wide ? FILTER_BAR_SEARCH : FILTER_BAR_SEARCH_FOLDED}
                            style={wide ? { width: searchWidth } : undefined}
                        >
                            {search}
                        </div>
                    ) : null}
                    {wide ? (
                        <>
                            {children}
                            {hasContent(actions) ? (
                                <div data-slot="filter-bar-actions" className={FILTER_BAR_ACTIONS}>
                                    {actions}
                                </div>
                            ) : null}
                        </>
                    ) : (
                        <button
                            data-slot="filter-bar-fold"
                            data-variant="outline"
                            data-size="sm"
                            type="button"
                            aria-expanded={open}
                            aria-controls={open ? regionId : undefined}
                            aria-label={foldName}
                            className={buttonVariants({ variant: 'outline', size: 'sm' })}
                            onClick={() => setOpen(!open)}
                        >
                            <FilterIcon />
                            {labels.filterBarFold}
                            {count !== undefined ? (
                                <span
                                    data-slot="filter-bar-fold-count"
                                    aria-hidden="true"
                                    className={FILTER_BAR_FOLD_COUNT}
                                >
                                    {count}
                                </span>
                            ) : null}
                        </button>
                    )}
                </div>
                {wide ? (
                    <div
                        data-slot="filter-bar-active"
                        className={hasLine ? FILTER_BAR_ACTIVE : FILTER_BAR_LINE_IDLE}
                    >
                        {hasActiveSlot ? active : null}
                        {reset(false)}
                        {status(false)}
                    </div>
                ) : (
                    <>
                        {open ? (
                            <div
                                id={regionId}
                                data-slot="filter-bar-region"
                                className={FILTER_BAR_REGION}
                            >
                                {hasContent(children) ? (
                                    <div className={FILTER_BAR_REGION_ROW}>{children}</div>
                                ) : null}
                                {hasContent(actions) ? (
                                    <div
                                        data-slot="filter-bar-actions"
                                        className={FILTER_BAR_REGION_ROW}
                                    >
                                        {actions}
                                    </div>
                                ) : null}
                                {hasActiveSlot ? (
                                    <div
                                        data-slot="filter-bar-active"
                                        hidden={!hasActive || undefined}
                                        className={FILTER_BAR_REGION_ACTIVE}
                                    >
                                        {active}
                                    </div>
                                ) : null}
                            </div>
                        ) : null}
                        <div
                            data-slot="filter-bar-summary"
                            className={hasLine ? FILTER_BAR_ACTIVE : FILTER_BAR_LINE_IDLE}
                        >
                            {status(true)}
                            {reset(true)}
                        </div>
                    </>
                )}
            </div>
        </FilterBarContext.Provider>
    );
}
