import { type ComponentProps, useEffect, useState } from 'react';
import { useUiLabels } from '../../labels';

export type SkeletonGroupProps = ComponentProps<'div'> & {
    /** What is loading, as words. Unset or empty, the label contract's `skeletonLoading`. */
    label?: string;
};

/**
 * The one announcement for a set of skeletons. The skeletons are hidden from assistive
 * technology, so the group holds a visually hidden `role="status"` line, and marks the element
 * that holds the skeletons `aria-busy`. The line is a SIBLING of that element, never inside it:
 * assistive technology may withhold changes inside a busy subtree, so a line inside one could
 * never be spoken. The line is EMPTY at mount and takes its words one tick later: a live region
 * that is already on the page when its text arrives is announced, politely and once, where one
 * inserted already filled is announced unreliably. Not tried in a screen reader.
 *
 * Two elements follow the root: the status line (`data-slot="skeleton-group-status"`) and the
 * busy element (`data-slot="skeleton-group-busy"`, `aria-busy="true"`, which a caller cannot
 * change), which holds the skeletons (`children`). The caller's `className` and `style` land on
 * the BUSY element, because that is the one whose children are the skeletons:
 * `className="grid gap-2"` lays them out. Every other prop lands on the root. The group draws no
 * look of its own.
 *
 * `label` names what is loading ("Loading jobs"); unset, empty or whitespace it is the label
 * contract's `skeletonLoading`. The end of loading is not announced: the caller replaces the
 * group with what arrived.
 */
export function SkeletonGroup({ label, children, className, style, ...given }: SkeletonGroupProps) {
    // `aria-busy` is the family's: a caller's is dropped, so the root is never busy.
    const rest = { ...given };
    delete rest['aria-busy'];
    const labels = useUiLabels();
    const [announced, setAnnounced] = useState(false);
    useEffect(() => {
        const timer = setTimeout(() => setAnnounced(true), 0);
        return () => clearTimeout(timer);
    }, []);
    const text = label?.trim() ? label : labels.skeletonLoading;

    return (
        <div {...rest} data-slot="skeleton-group">
            <span role="status" data-slot="skeleton-group-status" className="sr-only">
                {announced ? text : ''}
            </span>
            <div
                data-slot="skeleton-group-busy"
                aria-busy="true"
                className={className}
                style={style}
            >
                {children}
            </div>
        </div>
    );
}
