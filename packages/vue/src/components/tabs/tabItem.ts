export interface TabItem {
    /** Stable identity: the model value, the slot name and part of the panel id. */
    value: string;
    label: string;
    /**
     * Rendered beside the label when greater than zero. A zero is left out on purpose —
     * "Dateien 0" tells the reader nothing that "Dateien" does not.
     */
    count?: number;
    /** A short marker before the label, e.g. "KI" on a tab that holds AI output. */
    tag?: string;
}
