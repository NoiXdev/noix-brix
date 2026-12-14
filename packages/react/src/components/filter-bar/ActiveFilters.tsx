import { FILTER_BAR_LABELS, formatLabel } from '@noix-dev/brix-core';
import { useCallback, useContext, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentPropsWithRef } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { Chip } from '../chip';
import { ACTIVE_FILTERS, ACTIVE_FILTERS_CHIP } from './filterBarClasses';
import { FilterBarContext } from './filterBarContext';
import { focusFell, focusFirstIn } from './focusHandOff';
import type { ActiveFilter } from './types';

export type ActiveFiltersProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** The filters that are on, in the order they are drawn. */
    filters: ActiveFilter[];
    /** A pill's remove button was pressed: the filter's id. */
    onRemove?: (id: string) => void;
};

/**
 * The filters that are on, one removable pill each, for a `FilterBar`'s `active` prop.
 *
 * Each pill is the shipped removable `Chip` in the neutral tone with a `--border` edge, cut at
 * 24ch; its remove button is named "Remove filter {label}" with the whole label. It never removes
 * itself: `onRemove` gets the filter's id and the page drops it. "Reset filters" is the bar's, so
 * a folded bar can keep it outside its region. When a pill goes, by its button or because the page
 * dropped it, while focus is on it, focus moves to the next pill, else the previous one (the
 * chip's own hand-on), and when no pill is left, to the bar (its "Reset filters", else its first
 * control left, else its own region). Outside a bar it goes to the root, which carries
 * `tabIndex={-1}` for it. An empty list in a bar draws no "Reset filters" and no second row.
 *
 * The root draws nothing (`display: contents`), so the pills sit in the row around them.
 * `className` and every other prop land on it.
 */
export function ActiveFilters({ filters, onRemove, className, ref, ...rest }: ActiveFiltersProps) {
    const labels = useFamilyLabels(FILTER_BAR_LABELS);
    const bar = useContext(FilterBarContext);
    const heldFocus = useRef(false);
    const rootNode = useRef<HTMLDivElement | null>(null);
    const [key] = useState(() => Symbol('active-filters'));

    // The bar draws its Reset and its second row only while this draws a pill.
    useLayoutEffect(() => {
        bar?.reportPills(key, filters.length);
    }, [bar, key, filters.length]);
    useLayoutEffect(() => () => bar?.reportPills(key, null), [bar, key]);

    // A pill goes while focus is on it, by its button or because the page dropped it: its node is
    // detached after the chip's own hand-on ran, so a focus still inside it found no pill beside
    // it. Once the commit is done a focus that fell to the body goes to the bar, or outside one to
    // the root.
    const lost = useCallback(() => {
        heldFocus.current = true;
    }, []);
    useLayoutEffect(() => {
        if (!heldFocus.current) return;
        heldFocus.current = false;
        if (!focusFell()) return;
        if (bar) bar.handOff();
        else focusFirstIn(rootNode.current);
    });
    // The whole part goes while focus is in it: the bar hands the focus on.
    const rootRef = useCallback(
        (node: HTMLDivElement | null) => {
            const set = (value: HTMLDivElement | null) => {
                if (typeof ref === 'function') ref(value);
                else if (ref) (ref as { current: HTMLDivElement | null }).current = value;
            };
            set(node);
            rootNode.current = node;
            if (node === null) return;
            return () => {
                if (node.contains(document.activeElement)) bar?.noteFocusLost();
                set(null);
                rootNode.current = null;
            };
        },
        [ref, bar],
    );

    return (
        <div
            {...rest}
            ref={rootRef}
            data-slot="active-filters"
            tabIndex={-1}
            className={cn(ACTIVE_FILTERS, className)}
        >
            {filters.map((filter) => (
                <Pill
                    key={filter.id}
                    label={filter.label}
                    removeLabel={formatLabel(labels.filterRemove, { label: filter.label })}
                    onRemove={() => onRemove?.(filter.id)}
                    onFocusLost={lost}
                />
            ))}
        </div>
    );
}

/** One pill, which says so when its node leaves the document with focus still inside it. */
function Pill({
    label,
    removeLabel,
    onRemove,
    onFocusLost,
}: {
    label: string;
    removeLabel: string;
    onRemove: () => void;
    onFocusLost: () => void;
}) {
    const node = useRef<HTMLElement | null>(null);
    const attach = useCallback(
        (element: HTMLElement | null) => {
            if (element === null && node.current?.contains(document.activeElement)) onFocusLost();
            node.current = element;
        },
        [onFocusLost],
    );
    return (
        <Chip
            ref={attach}
            kind="removable"
            tone="neutral"
            label={label}
            removeLabel={removeLabel}
            className={ACTIVE_FILTERS_CHIP}
            onRemove={onRemove}
        />
    );
}
