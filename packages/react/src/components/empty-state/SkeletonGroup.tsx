import { type ComponentProps, useEffect, useState } from 'react';
import { useUiLabels } from '../../labels';

export type SkeletonGroupProps = ComponentProps<'div'> & {
    /** What is loading, as words. Unset, the label contract's `skeletonLoading`. */
    label?: string;
};

/**
 * The one announcement for a set of skeletons. The skeletons are hidden from assistive
 * technology, so the group holds a visually hidden `role="status"` line and marks itself
 * `aria-busy`. The line is EMPTY at mount and takes its words one tick later: a live region that
 * is already on the page when its text arrives is announced, politely and once, where one
 * inserted already filled is announced unreliably. Not tried in a screen reader.
 *
 * `label` names what is loading ("Loading jobs"); unset it is the label contract's
 * `skeletonLoading`. The group draws no look of its own: its root is a plain `div` that takes
 * the caller's `className`. The end of loading is not announced: the caller replaces the group
 * with what arrived. `children` are the skeletons.
 */
export function SkeletonGroup({ label, children, ...rest }: SkeletonGroupProps) {
    const labels = useUiLabels();
    const [announced, setAnnounced] = useState(false);
    useEffect(() => {
        const timer = setTimeout(() => setAnnounced(true), 0);
        return () => clearTimeout(timer);
    }, []);

    return (
        <div {...rest} data-slot="skeleton-group" aria-busy="true">
            {children}
            <span role="status" data-slot="skeleton-group-status" className="sr-only">
                {announced ? (label ?? labels.skeletonLoading) : ''}
            </span>
        </div>
    );
}
