import { useContext, useEffect, useState } from 'react';
import type { ComponentPropsWithRef } from 'react';
import { FILTER_BAR_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { RESULT_COUNT, RESULT_COUNT_SHOWN } from './filterBarClasses';
import { countParts } from './countParts';
import { InBarStatusContext } from './filterBarContext';

export type ResultCountProps = Omit<ComponentPropsWithRef<'span'>, 'children' | 'role'> & {
    /** How many results are shown. */
    shown: number;
    /** How many there are without the filters. */
    total: number;
    /** What is counted, "jobs". */
    noun?: string;
    /** The whole text in place of "{shown} of {total} {noun}". */
    label?: string;
};

/**
 * How many results a filter leaves, "12 of 137 jobs", as a polite status.
 *
 * The words are `resultCount` from the label contract ("{shown} of {total} {noun}"), with the
 * shown number in the body ink at weight 600; `label` replaces the sentence whole. Its text
 * changes only when a number, the noun or the label does, so typing in a search field announces
 * nothing until the page's answer moves the count.
 *
 * In a `FilterBar`'s `count` it is the plain text of the bar's own status region, which is mounted
 * with the bar before any count exists: that is the place for it. On its own it is a
 * `role="status"` region whose first render is empty and whose words arrive after the mount,
 * which only helps if the page keeps it mounted: a region inserted with its first words, in one
 * task, is the case screen readers are known to drop.
 *
 * `className` and every other prop land on its root.
 */
export function ResultCount({ shown, total, noun, label, className, ...rest }: ResultCountProps) {
    const labels = useFamilyLabels(FILTER_BAR_LABELS);
    // Inside the bar's status region the region is the bar's, and it is already there.
    const inBarStatus = useContext(InBarStatusContext);
    const [mounted, setMounted] = useState(inBarStatus);
    // The region is drawn empty first and its words arrive after the mount: a change inside a
    // region already in the document is what a screen reader announces reliably.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- see the line above
    useEffect(() => setMounted(true), []);
    const parts = countParts(labels.resultCount, shown, total, noun);

    return (
        <span
            {...rest}
            data-slot="result-count"
            role={inBarStatus ? undefined : 'status'}
            className={cn(RESULT_COUNT, className)}
        >
            {!mounted ? null : label !== undefined ? (
                label
            ) : (
                <>
                    {parts.before}
                    {parts.shown !== '' ? (
                        <span data-slot="result-count-shown" className={RESULT_COUNT_SHOWN}>
                            {parts.shown}
                        </span>
                    ) : null}
                    {parts.after}
                </>
            )}
        </span>
    );
}
