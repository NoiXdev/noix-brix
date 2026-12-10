import type { InjectionKey } from 'vue';

/** What a filter bar offers the parts inside it. */
export interface FilterBarContext {
    /** Puts focus on the bar's "Reset filters" and says whether it was there to take it. */
    focusReset(): boolean;
}

/** The filter bar around a part, for `ActiveFilters`' last focus hand-off. */
export const FILTER_BAR: InjectionKey<FilterBarContext> = Symbol('filter-bar');

/**
 * Set inside the filter bar's own status region (`FilterBarStatus`), so a `ResultCount` there is
 * its plain text.
 */
export const IN_BAR_STATUS: InjectionKey<boolean> = Symbol('filter-bar-status');
