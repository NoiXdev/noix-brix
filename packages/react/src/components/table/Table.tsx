import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type TableProps = ComponentProps<'div'> & {
    /** Classes for the scrolling wrapper around the table, e.g. a top border. */
    containerClass?: string;
    /**
     * Rows are on their way. Sets `aria-busy` on the table so assistive technology does not
     * read a half-filled table as the finished one; `TableEmpty`'s own `loading` is what
     * tells the reader that nothing is missing yet.
     */
    loading?: boolean;
};

/**
 * A table and the box that scrolls it. The box is `overflow-x-auto`, and a scrolling axis
 * makes the other one clip too — so the container clips vertically whether or not anything
 * ever scrolls that way.
 *
 * **It therefore owes the focus ring's 4px**, the same way the scrolling tab list does
 * (CLAUDE.md, "Focus"): `py-1` for the ring, an equal `-my-1` so nothing moves. A table cell
 * holds focusable controls — a checkbox, a row-actions kebab — and in the first and the last
 * row they sit against the clip. Measured on the playground before this was paid: the header
 * checkbox's halo was cut **2.3px** of its 4 at the top, and the kebab in the last row of the
 * density tables **2.9px** at the bottom. The dense density is what makes it bite, since it
 * takes a cell's `padding-block` down to 1px.
 *
 * The inline axis is not paid here and does not need to be: `TableCell` and `TableHead` carry
 * `px-2.5`, ten pixels, and density never touches it, so a control in the first or the last
 * column has more room than the ring asks for. The one carve-out is a cell's
 * `[&:has([role=checkbox])]:pr-0` — a checkbox in the **last** column would sit flush against
 * the right clip. There is no such table in the catalogue today; a container around one pays
 * `px-1 -mx-1` through `containerClass`, which is why that prop reaches this element.
 *
 * `className` lands on the table, and so do `aria-label`, `aria-labelledby` and
 * `aria-rowcount`, because they name or count the table and not the box that scrolls it; an
 * empty one writes nothing, and a number is written as text. The other
 * attributes land on the container, which is the root element, exactly where the Vue family's
 * fallthrough attributes land.
 */
export function Table({
    className,
    containerClass,
    loading,
    children,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    'aria-rowcount': ariaRowcount,
    ...rest
}: TableProps) {
    return (
        <div
            {...rest}
            data-slot="table-container"
            className={cn('relative -my-1 w-full overflow-x-auto py-1', containerClass)}
        >
            <table
                data-slot="table"
                aria-label={ariaLabel === '' ? undefined : ariaLabel}
                aria-labelledby={ariaLabelledby === '' ? undefined : ariaLabelledby}
                aria-rowcount={rowCount(ariaRowcount)}
                aria-busy={loading ? 'true' : undefined}
                className={cn('w-full caption-bottom text-[12.5px]', className)}
            >
                {children}
            </table>
        </div>
    );
}

// `undefined`, `null`, `false` and an empty string write nothing, as for the names. Anything else is
// written as text, as given, as the Vue table writes it: a number, and a string that is no number.
function rowCount(value: unknown): number | undefined {
    return value === undefined || value === null || value === false || value === ''
        ? undefined
        : // The attribute's type is a number, and React writes whatever it is given as text.
          (String(value) as unknown as number);
}
