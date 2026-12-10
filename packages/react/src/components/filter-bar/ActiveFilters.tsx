import { formatLabel } from '@noix-dev/brix-core';
import { useLayoutEffect, useRef } from 'react';
import type { ComponentPropsWithRef } from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { Chip } from '../chip';
import { ACTIVE_FILTERS, ACTIVE_FILTERS_CHIP, ACTIVE_FILTERS_RESET } from './filterBarClasses';
import type { ActiveFilter } from './types';

export type ActiveFiltersProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** The filters that are on, in the order they are drawn. */
    filters: ActiveFilter[];
    /** A pill's remove button was pressed: the filter's id. */
    onRemove?: (id: string) => void;
    /** "Reset filters" was pressed. */
    onReset?: () => void;
};

/**
 * The filters that are on, one removable pill each, and a "Reset filters" button after them.
 *
 * Each pill is the shipped removable `Chip` in the neutral tone with a `--border` edge, cut at
 * 24ch; its remove button is named "Remove filter {label}" with the whole label. It never removes
 * itself: `onRemove` gets the filter's id and the page drops it, and `onReset` asks for every
 * filter to go. When a pill goes while its remove button holds focus, focus moves to the next pill
 * (the chip's own hand-on), and when no pill is left to take it, to "Reset filters".
 *
 * The root draws nothing (`display: contents`), so the pills and the button sit in the row around
 * them, the filter bar's second row beside a `ResultCount`. `className` and every other prop land
 * on it.
 */
export function ActiveFilters({
    filters,
    onRemove,
    onReset,
    className,
    ref,
    ...rest
}: ActiveFiltersProps) {
    const labels = useUiLabels();
    const root = useRef<HTMLDivElement | null>(null);
    const reset = useRef<HTMLButtonElement | null>(null);
    const heldFocus = useRef(false);

    // A pill is asked to go while focus is in the row: once the filters the page answers with
    // are drawn, a focus that fell to the body (the chip's hand-on found no pill beside it) goes
    // to "Reset filters".
    const remove = (id: string) => {
        heldFocus.current = root.current?.contains(document.activeElement) ?? false;
        onRemove?.(id);
    };
    useLayoutEffect(() => {
        if (!heldFocus.current) return;
        heldFocus.current = false;
        if (document.activeElement && document.activeElement !== document.body) return;
        reset.current?.focus();
    }, [filters]);

    return (
        <div
            {...rest}
            ref={(node) => {
                root.current = node;
                if (typeof ref === 'function') return ref(node);
                if (ref) (ref as { current: HTMLDivElement | null }).current = node;
            }}
            data-slot="active-filters"
            className={cn(ACTIVE_FILTERS, className)}
        >
            {filters.map((filter) => (
                <Chip
                    key={filter.id}
                    kind="removable"
                    tone="neutral"
                    label={filter.label}
                    removeLabel={formatLabel(labels.filterRemove, { label: filter.label })}
                    className={ACTIVE_FILTERS_CHIP}
                    onRemove={() => remove(filter.id)}
                />
            ))}
            <button
                ref={reset}
                data-slot="active-filters-reset"
                type="button"
                className={ACTIVE_FILTERS_RESET}
                onClick={() => onReset?.()}
            >
                {labels.filterReset}
            </button>
        </div>
    );
}
