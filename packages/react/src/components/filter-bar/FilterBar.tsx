import { formatLabel, type BreakpointName } from '@noix-dev/brix-core';
import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { buttonVariants } from '../button';
import { FilterIcon } from '../icon';
import {
    FILTER_BAR_ACTIONS,
    FILTER_BAR_ACTIVE,
    FILTER_BAR_FOLD_COUNT,
    FILTER_BAR_REGION,
    FILTER_BAR_REGION_ACTIVE,
    FILTER_BAR_REGION_ROW,
    FILTER_BAR_ROW,
    FILTER_BAR_SEARCH,
    FILTER_BAR_SEARCH_FOLDED,
} from './filterBarClasses';

export type FilterBarProps = Omit<ComponentPropsWithRef<'div'>, 'role'> & {
    /** The landmark's name, "Filter jobs". */
    label: string;
    /** Below this breakpoint the bar folds behind a "Filter" button. */
    foldBelow?: BreakpointName;
    /** How many filters are on, drawn on the folded bar's button. */
    activeCount?: number;
    /** The search field, first in the first row. */
    search?: ReactNode;
    /** The quick filters and the filter menus. */
    children?: ReactNode;
    /** The page's own buttons, at the end of the first row. */
    actions?: ReactNode;
    /** The second row, drawn only while it holds something. */
    active?: ReactNode;
};

/**
 * A row of filter parts above a table or a list: a search field, quick filters and menus, actions
 * at the end, and, only while anything is filtered, a second row of active filters and a count.
 *
 * The bar is a `role="search"` landmark named by `label`. It owns no filter state: every part in
 * it reports to the page, which filters. `search` holds the field (a `SearchField`), `children`
 * the quick filters (toggle `Chip`s) and the filter menus, `actions` the page's own buttons,
 * pushed to the end, and `active` the second row (`ActiveFilters` and a `ResultCount`), drawn only
 * while it holds something (`null`, `undefined`, `false` and an empty string are nothing).
 *
 * Below `foldBelow` (`md`) the bar folds: the first row keeps the search field and a "Filter"
 * disclosure button, with `activeCount` in a pill and in its name ("Filter, 2 active"); open, the
 * quick filters, the actions and the second row are drawn in the flow under it. Only one of the
 * two forms is in the document. When the second row goes while focus is inside it, focus moves to
 * the first input in `search`.
 *
 * `className` and every other prop land on the root.
 */
export function FilterBar({
    label,
    foldBelow = 'md',
    activeCount,
    search,
    children,
    actions,
    active,
    className,
    ...rest
}: FilterBarProps) {
    const labels = useUiLabels();
    const wide = useBreakpoint(foldBelow);
    const [open, setOpen] = useState(false);
    const regionId = useId();
    const searchEl = useRef<HTMLDivElement | null>(null);
    const heldFocus = useRef(false);

    const count =
        activeCount !== undefined && Number.isFinite(activeCount) && activeCount > 0
            ? activeCount
            : undefined;
    const foldName =
        count === undefined ? undefined : formatLabel(labels.filterBarFoldCount, { count });
    const hasActive = hasContent(active);

    // The second row goes while focus is inside it: the focus would fall to the body, so it is
    // handed to the field the reader was filtering with. The row is still in the document when
    // its ref is detached, and the hand-off happens once the commit is done.
    const activeRef = useCallback((node: HTMLDivElement | null) => {
        if (node === null) return;
        return () => {
            if (node.contains(document.activeElement)) heldFocus.current = true;
        };
    }, []);
    useLayoutEffect(() => {
        if (!heldFocus.current) return;
        heldFocus.current = false;
        if (document.activeElement && document.activeElement !== document.body) return;
        searchEl.current?.querySelector('input')?.focus();
    });

    return (
        <div
            {...rest}
            data-slot="filter-bar"
            role="search"
            aria-label={label}
            className={cn(className)}
        >
            <div data-slot="filter-bar-row" className={FILTER_BAR_ROW}>
                {hasContent(search) ? (
                    <div
                        ref={searchEl}
                        data-slot="filter-bar-search"
                        className={wide ? FILTER_BAR_SEARCH : FILTER_BAR_SEARCH_FOLDED}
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
            {!wide && open ? (
                <div id={regionId} data-slot="filter-bar-region" className={FILTER_BAR_REGION}>
                    {hasContent(children) ? (
                        <div className={FILTER_BAR_REGION_ROW}>{children}</div>
                    ) : null}
                    {hasContent(actions) ? (
                        <div data-slot="filter-bar-actions" className={FILTER_BAR_REGION_ROW}>
                            {actions}
                        </div>
                    ) : null}
                    {hasActive ? (
                        <div
                            ref={activeRef}
                            data-slot="filter-bar-active"
                            className={FILTER_BAR_REGION_ACTIVE}
                        >
                            {active}
                        </div>
                    ) : null}
                </div>
            ) : null}
            {wide && hasActive ? (
                <div ref={activeRef} data-slot="filter-bar-active" className={FILTER_BAR_ACTIVE}>
                    {active}
                </div>
            ) : null}
        </div>
    );
}
