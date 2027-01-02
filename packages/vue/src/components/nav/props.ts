// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { NavCountTone, NavNode } from './navNode';
import type { BreakpointName, LinkMatch, LinkTarget } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface NavGroupProps {
    /** The trigger row's label, and the name the group is known by. */
    label: string;
    // ADR 0017.

    /** Whether the group is open in the column. The consumer owns it. */
    open?: boolean;
    class?: HTMLAttributes['class'];
}

export interface NavItemProps {
    /** The destination, a path or a route object. With it the row is a link; without it a `div`. */
    to?: LinkTarget;
    /** The current page: drawn as the current row and announced as `aria-current="page"`. */
    current?: boolean;
    /** The row's name, where its content is not plain text; required for such a row in a rail. */
    label?: string;
    /** What waits behind the row, drawn at its end. 0 or less, or not a finite number, draws nothing. */
    count?: number;
    /** The count's tone. */
    countTone?: NavCountTone;
    /** What a screen reader hears for the count, in place of the number ("3 unread"). */
    countLabel?: string;
    /**
     * Whether the row takes what is dragged over it, asked with the native event. Without it the row
     * is no drop target. With it, a `drop` listener is called for a drop the row took.
     */
    canDrop?: (event: DragEvent) => boolean;
    class?: HTMLAttributes['class'];
}

export interface NavMenuButtonProps {
    /** What waits in the menu. Above 0 the button carries a dot and says the number. */
    waiting?: number;
    class?: HTMLAttributes['class'];
}

export interface NavSectionProps {
    /** The band's title, drawn as its uppercase header. */
    title?: string;
    /** An accent name, put on a `data-brix-accent` attribute for the theme to read. */
    accent?: string;
    class?: HTMLAttributes['class'];
}

export interface NavSidebarProps {
    // ADR 0017.

    /** Whether the column is folded to its narrow rail. The consumer owns it. */
    collapsed?: boolean;
    /** The drawer. Absent means the column is in the page, not over it. */
    drawer?: boolean;
    /** Whether the drawer is open. The consumer owns it. */
    open?: boolean;
    /** The object door. Absent means the markup door. */
    items?: NavNode[];
    /** The object door's current page, matched against a node's `to` (a route object by content). */
    current?: LinkTarget;
    /**
     * How the object door matches `current` against the rows' `to`: `exact` (the default), the
     * same destination; `prefix`, also a page under a row's path at a segment boundary
     * (`/settings` is current on `/settings/users`, never on `/settingsx`). The longest row wins
     * and the root (`/`) and a route object match exactly only, so at most one destination is
     * current (two rows with that same `to` both are).
     */
    match?: LinkMatch;
    /**
     * In a drawer, ask for `update:open(false)` when a row is followed in place. Absent, the
     * drawer stays open until it is dismissed.
     */
    closeOnNavigate?: boolean;
    /**
     * In a drawer, ask for `update:open(false)` when the viewport reaches this breakpoint while
     * the drawer is open. Absent, a widening window leaves the drawer as it is.
     */
    closeAbove?: BreakpointName;
    /** How high a row's visible count may read: above it the count reads `cap+`. */
    countCap?: number;
    /**
     * Outside a drawer, draw `#brand` as a head row at the top of the column, at the height of the
     * frame's bar. Absent, `#brand` is drawn in a drawer only.
     */
    columnBrand?: boolean;
    /**
     * The other half of `v-model:waiting`: the column reads nothing from it and writes it nowhere
     * (it reports through `update:waiting`). Declared so that the binding is not an attribute.
     */
    waiting?: number;
    class?: HTMLAttributes['class'];
}

export interface NavTabBarProps {
    /** The bar's accessible name, as a navigation landmark's. */
    label: string;
    /** The bar's entries: three to five rows. A section or a group is not drawn. */
    items: NavNode[];
    /** The rest of the navigation, opened in a sheet by a last "More" entry. */
    more?: NavNode[];
    /** The current page, matched against the rows' `to` (a route object by content). */
    current?: LinkTarget;
    /** How `current` is matched: `exact` (the default) or `prefix`, as in `NavSidebar`. */
    match?: LinkMatch;
    /** How high a visible count may read: above it the count reads `cap+`. */
    countCap?: number;
    /** The breakpoint from which the bar is hidden; `null` hides it at none. */
    hideFrom?: 'md' | 'lg' | null;
    class?: HTMLAttributes['class'];
}
