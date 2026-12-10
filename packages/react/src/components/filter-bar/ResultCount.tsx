import { useEffect, useState } from 'react';
import type { ComponentPropsWithRef } from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { RESULT_COUNT, RESULT_COUNT_SHOWN } from './filterBarClasses';
import { countParts } from './countParts';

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
 * shown number in the body ink at weight 600; `label` replaces the sentence whole. The status
 * region is in the document before it has words (its first render is empty and the words arrive
 * once it is mounted), because a change inside a region that is already there is what a screen
 * reader announces reliably. Its text changes only when a number, the noun or the label does, so
 * typing in a search field announces nothing until the page's answer moves the count.
 *
 * `className` and every other prop land on the region.
 */
export function ResultCount({ shown, total, noun, label, className, ...rest }: ResultCountProps) {
    const labels = useUiLabels();
    const [mounted, setMounted] = useState(false);
    // The region is drawn empty first and its words arrive after the mount: a change inside a
    // region already in the document is what a screen reader announces reliably.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- see the line above
    useEffect(() => setMounted(true), []);
    const parts = countParts(labels.resultCount, shown, total, noun);

    return (
        <span
            {...rest}
            data-slot="result-count"
            role="status"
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
