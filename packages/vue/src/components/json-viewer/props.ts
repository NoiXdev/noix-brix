// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { JsonViewerMask } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface JsonViewerProps {
    /** The parsed value. */
    value: unknown;
    /** The scrolling region's name ("Job payload, JSON"). */
    label: string;
    /** Paths that start folded, in the path syntax, or a depth: `2` folds below level two. */
    initiallyCollapsed?: string[] | number;
    /** Paths whose value is never drawn; `*` as a segment matches any one key or index. */
    maskedPaths?: string[];
    /** A predicate: a value is masked when it or `maskedPaths` names it. */
    isMasked?: JsonViewerMask;
    /** Draws the gutter. */
    lineNumbers?: boolean;
    /** Draws the copy buttons. */
    copyable?: boolean;
    /** Draws Expand all and Collapse all in the toolbar. */
    foldAll?: boolean;
    /** Draws the search field, its count and its two buttons in the toolbar. */
    searchable?: boolean;
    /** Draws the filter field, for an expression in a subset of jq, in the toolbar. */
    filterable?: boolean;
    class?: HTMLAttributes['class'];
}
