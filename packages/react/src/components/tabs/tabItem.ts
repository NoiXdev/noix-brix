import type { LinkTarget } from '@noix-dev/brix-core';
import type { StateTone } from '../badge';

export interface TabItem {
    /** Stable identity: the active value, the key of its panel and part of the panel id. */
    value: string;
    label: string;
    /**
     * Rendered beside the label when greater than zero. A zero is left out on purpose —
     * "Dateien 0" tells the reader nothing that "Dateien" does not.
     */
    count?: number;
    /** A short marker before the label, e.g. "KI" on a tab that holds AI output. */
    tag?: string;
    /**
     * The in-application destination the item leads to, a path or a route object, read only with
     * `kind="links"`: the link goes through the application's link door, else `onNavigate`. A
     * destination on another origin does not belong here (it is drawn as a plain anchor).
     */
    to?: LinkTarget;
    /**
     * The count's accessible text ("3 open"). Given, the visible number is hidden from assistive
     * technology and this is read in its place.
     */
    countLabel?: string;
    /**
     * The count's tone. Given, the count is drawn in that tone on an opaque `--background` ground,
     * in both variants; absent, it keeps the bar's own count look.
     */
    countTone?: StateTone;
    /**
     * Draws the tab faded and refuses it: a press, Enter, Space and the selection that follows
     * the arrows do not choose it. It stays focusable and in the arrow sequence, and carries
     * `aria-disabled="true"`. An active tab that is disabled stays active and keeps its panel.
     * With `kind="links"` it is no link, and in the overflow menu its row is disabled.
     */
    disabled?: boolean;
    /**
     * Why the tab is disabled, shown in a tooltip on hover and on keyboard focus and read as the
     * tab's description. Disables the tab, and wins over `disabled`. An empty or blank string is
     * no reason.
     */
    disabledReason?: string;
}

/** How a tab change came: after a key press on the list, or otherwise (a press). */
export interface TabsChange {
    source: 'keyboard' | 'pointer';
}
