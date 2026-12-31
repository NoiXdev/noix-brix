import type { ReactNode, Ref } from 'react';
import { Button } from '../button';
import { XIcon } from '../icon';
import { Tooltip } from '../tooltip';
import { SELECTION_COUNT, SELECTION_GROUP } from './selectionBarClasses';

type SelectionCountProps = {
    /** The group's `data-slot`; the count's is it with `-count`. */
    slot: string;
    /** The count's words, already worded. */
    words: string;
    /** The clear button's word, which is its name where only the glyph is drawn. */
    clearLabel: string;
    onClear: () => void;
    /** The clear button's size: the table's `xs`, the bar's `sm`, a docked bar's `lg`. */
    size?: 'xs' | 'sm' | 'lg';
    /** Whether Clear is a glyph with a tooltip. Left out, it is worded and has no tooltip at all. */
    compact?: boolean;
    clearTestid?: string;
    clearRef?: Ref<HTMLButtonElement>;
};

/**
 * "Selected: 3 of 214" and the button that lets the selection go: the one part `SelectionBar` and
 * `DataTable`'s `selectionCount` both draw, so the two cannot drift apart. Private to the package.
 */
export function SelectionCount({
    slot,
    words,
    clearLabel,
    onClear,
    size = 'sm',
    compact,
    clearTestid,
    clearRef,
}: SelectionCountProps): ReactNode {
    const clear = (
        <Button
            ref={clearRef}
            variant="ghost"
            size={compact ? (size === 'lg' ? 'icon-lg' : 'icon-sm') : size}
            data-testid={clearTestid}
            onClick={onClear}
        >
            <XIcon />
            {compact ? null : clearLabel}
        </Button>
    );
    return (
        <span data-slot={slot} className={SELECTION_GROUP}>
            <span data-slot={`${slot}-count`} className={SELECTION_COUNT}>
                {words}
            </span>
            {/* The tooltip is there while Clear is worded too, shut, so a change never mounts the
                button again and the focus on it stays. */}
            {compact === undefined ? (
                clear
            ) : (
                <Tooltip as="label" disabled={!compact} trigger={clear} content={clearLabel} />
            )}
        </span>
    );
}
