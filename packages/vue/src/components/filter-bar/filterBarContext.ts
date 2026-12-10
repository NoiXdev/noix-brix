import type { InjectionKey } from 'vue';

/** What a filter bar offers the parts inside it. */
export interface FilterBarContext {
    /**
     * Focus fell to the body as a part went: once the update is done, the bar puts it on its
     * "Reset filters", else on its first control left, else on its own region.
     */
    handOff(): void;
    /** How many pills an `ActiveFilters` draws, `null` once it unmounts. */
    reportPills(key: symbol, count: number | null): void;
}

/** The filter bar around a part, for `ActiveFilters`' focus hand-off and its empty list. */
export const FILTER_BAR: InjectionKey<FilterBarContext> = Symbol('filter-bar');

/**
 * Set inside the filter bar's own status region (`FilterBarStatus`), so a `ResultCount` there is
 * its plain text.
 */
export const IN_BAR_STATUS: InjectionKey<boolean> = Symbol('filter-bar-status');
