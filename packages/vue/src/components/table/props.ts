// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface TableProps {
    class?: HTMLAttributes['class'];
    /** Classes for the scrolling wrapper around the table, e.g. a top border. */
    containerClass?: HTMLAttributes['class'];
    /**
     * Rows are on their way. Sets `aria-busy` on the table so assistive technology does not
     * read a half-filled table as the finished one; `TableEmpty`'s own `loading` is what
     * tells the reader that nothing is missing yet.
     */
    loading?: boolean;
}

export interface TableBodyProps {
    class?: HTMLAttributes['class'];
}

export interface TableCaptionProps {
    class?: HTMLAttributes['class'];
}

export interface TableCellProps {
    class?: HTMLAttributes['class'];
    /**
     * Lets the cell's text take several lines, long words broken anywhere, instead of one line
     * that forces a sideways scroll, and sets it at the row's top. The cell sets no width: give
     * its `TableHead` one (`min-w-48`, 12rem), or the one-line columns beside it squeeze it. A
     * one-line cell of the same row stays in the middle unless it takes `wrap` or `align-top` too.
     * A class of the caller's still wins.
     */
    wrap?: boolean;
}

export interface TableEmptyProps {
    class?: HTMLAttributes['class'];
    /** The number of columns the table draws, which the row spans. */
    colspan?: number;
    /**
     * The rows are on their way: the row says so with the contract's `tableLoading` in place
     * of the message.
     */
    loading?: boolean;
    /**
     * Overrides the contract's `tableLoading` for one call site, and only while `loading`.
     * Omitted, the contract's sentence is what is shown.
     */
    loadingText?: string;
}

export interface TableFooterProps {
    class?: HTMLAttributes['class'];
}

export interface TableHeadProps {
    class?: HTMLAttributes['class'];
}

export interface TableHeaderProps {
    class?: HTMLAttributes['class'];
}

export interface TableRowProps {
    class?: HTMLAttributes['class'];
}
