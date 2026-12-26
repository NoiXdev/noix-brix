// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type {
    BreakpointName,
    FrameInspectorSize,
    FrameListSize,
    LinkTarget,
} from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface FrameSplitProps {
    class?: HTMLAttributes['class'];
    /**
     * Below this width of the frame (a name of core's `BREAKPOINTS`), the brand region is not
     * drawn and the form takes the whole frame; from it up, the 55/45 split, which then never
     * stacks. Applies only while both regions are given. Absent, the frame stacks below 640px.
     */
    brandFrom?: BreakpointName;
}

export interface FrameSidebarProps {
    class?: HTMLAttributes['class'];
    /** `region` scrolls the content region inside the frame; `document` scrolls the window. */
    scroll?: 'region' | 'document';
    /** A value whose change scrolls the content region to the top, such as the route's path. */
    scrollKey?: unknown;
    /**
     * `full` takes the region's width; `page` boxes the content at 1024px, `boxed` at 1152px;
     * `preference` follows the reader's content-width preference (`applyContentWidth`).
     */
    contentWidth?: 'full' | 'page' | 'boxed' | 'preference';
    /**
     * `frame` draws the bar across the whole frame; `content` draws it over the content column
     * only, with the navigation column running from top to bottom beside it.
     */
    barOver?: 'frame' | 'content';
    /**
     * Draws the content region with no padding, no scroll and no content box, as a
     * one-column grid that gives its child the whole height: for a pane frame such as
     * `FrameListDetail`. With `scroll="document"` it changes nothing.
     */
    fill?: boolean;
}

/** The named steps of the column's maximum width. `default` is the step the frame shipped with. */
export type Width = 'narrow' | 'default' | 'wide' | 'page';

export interface FrameCentredProps {
    class?: HTMLAttributes['class'];
    // `default` is the design record's 560px; the component docblock says why `wide` exists.

    /**
     * Which step the column's maximum width takes. Absent, `default`, which is 560px.
     * `wide` is deliberately past the comfortable reading measure, and `page` (1024px) is the
     * column of a public page, the same width `FrameSidebar`'s `contentWidth="page"` boxes.
     */
    width?: Width;
}

export interface FrameListDetailProps {
    /** An item is open: the detail is drawn, and a stacked frame shows it instead of the list. */
    open?: boolean;
    /** The list pane's accessible name. */
    listLabel: string;
    /** The detail pane's accessible name while an item is open. */
    detailLabel?: string;
    /** The list's width: 280, 340 or 400px; the start and the reset of a resizable frame. */
    listSize?: FrameListSize;
    /** Draws the separator that resizes the list. */
    resizable?: boolean;
    /** Below this width of the frame itself, one column. */
    stackBelow?: BreakpointName;
    /**
     * The back control's destination, through the link door. Without it, or when the door
     * can draw no link for it, the control is a button that emits `back`.
     */
    backTo?: LinkTarget;
    /** The back control's words; `listLabel` by default. */
    backLabel?: string;
    /** A value whose change scrolls the detail body to the top: the open item's id. */
    detailScrollKey?: unknown;
    /** The empty detail's title, in place of the label contract's. */
    emptyTitle?: string;
    /** The empty detail's text, in place of the label contract's. */
    emptyText?: string;
    /** Draws no empty detail: for an empty or a failed list. */
    emptyHidden?: boolean;
    /** The list is loading: `aria-busy` on its pane, and no empty detail. */
    listBusy?: boolean;
    /** The detail is loading: `aria-busy` on its pane. */
    detailBusy?: boolean;
    class?: HTMLAttributes['class'];
}

export interface FrameInspectorProps {
    /** The panel's title, drawn in its head; it names the panel's region and its sheet. */
    panelTitle: string;
    /** The panel's width: 320, 380 or 440px; the start and the reset of a resizable frame. */
    size?: FrameInspectorSize;
    /** Draws the separator that resizes the panel. */
    resizable?: boolean;
    /** Below this width of the frame itself, the panel is a sheet over the main region. */
    sheetBelow?: BreakpointName;
    /** The panel's `id`, for a toggle's `aria-controls`. Made up when not given. */
    panelId?: string;
    class?: HTMLAttributes['class'];
}
