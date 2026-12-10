import type { ComponentPropsWithRef, ReactNode } from 'react';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';

export type ExpandCaretProps = Omit<ComponentPropsWithRef<'button'>, 'children'> & {
    /** Whether the group or panel the caret controls is open; the chevron turns down when it is. */
    expanded: boolean;
    /** The glyph (the Vue `#icon` slot). Defaults to a chevron pointing right, which turns down when open. */
    icon?: ReactNode;
    /**
     * Whether the caret is a tab stop that says its own state. `false` takes it out of the tab
     * order and leaves the open state to the element around it; it is still a button.
     */
    focusable?: boolean;
};

/**
 * The caret that folds a group or opens a row's panel: a chevron pointing right when closed,
 * down when open. `aria-expanded` follows `expanded`; the caller names it (`aria-label`) and
 * wires the click.
 *
 * It is a bare `<button type="button">` and nothing else: no event of its own and no state. A
 * click is the native one, so `onClick` lands on the button, and it bubbles. `DataTable`
 * folds a group by letting the caret's click bubble into a handler on the group's header row,
 * and opens a row's panel by a handler on the caret itself; a hand-built table picks either.
 * `aria-label` (what the caret does: expand or collapse) and `aria-controls` (the panel it
 * opens, when open) are the caller's, as are `data-testid` and any other attribute; they all
 * land on the button. `type` and `aria-expanded` are the caret's own and are written after the
 * caller's props, so a prop passed as `undefined` erases neither. It needs no table around it.
 * It draws the recipe's outset focus ring (2px of ring
 * outside a 2px gap), so it needs 4px of room from any clipping edge; the table's default cell
 * padding provides that, and a caller placing it against an `overflow` edge owes the rest.
 *
 * The glyph is the `icon` node (ADR 0013). The turn belongs to the wrapper around it and not
 * to the chevron, so a glyph of the caller's turns with the state too.
 *
 * `focusable: false` takes it out of the tab sequence, for a place where the element around it
 * carries the state and the keys (a tree row of `DataTable`): `tabIndex` -1 and no
 * `aria-expanded`, which the element around it says instead. It stays a named button in the
 * accessibility tree, so a reader with no arrow keys (touch, a switch, voice control) still has a
 * control to press. The chevron still turns.
 */
export function ExpandCaret({
    expanded,
    icon,
    focusable = true,
    className,
    ...rest
}: ExpandCaretProps) {
    return (
        <button
            {...rest}
            {...(focusable ? {} : { tabIndex: -1 })}
            type="button"
            aria-expanded={focusable ? expanded : undefined}
            className={cn(
                'text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex size-5 shrink-0 items-center justify-center rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                className,
            )}
        >
            <span
                data-testid="expand-caret-glyph"
                className={cn('inline-flex transition-transform', expanded && 'rotate-90')}
            >
                {nodeOr(
                    icon,
                    <CaretGlyph
                        direction="right"
                        xmlns="http://www.w3.org/2000/svg"
                        strokeWidth="2"
                        strokeLinejoin="round"
                        focusable="false"
                        className="size-3.5"
                    />,
                )}
            </span>
        </button>
    );
}
