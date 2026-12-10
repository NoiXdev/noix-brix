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
     * The in-application path the item leads to, read only with `kind="links"`: the link goes
     * through the application's router. A destination on another origin does not belong here.
     */
    to?: string;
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
}

/** How a tab change came: after a key press on the list, or otherwise (a press). */
export interface TabsChange {
    source: 'keyboard' | 'pointer';
}
