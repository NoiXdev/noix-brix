import { createContext } from 'react';

/** What a filter bar offers the parts inside it. */
export interface FilterBarContextValue {
    /**
     * Focus fell to the body as a part went: the bar puts it on its "Reset filters", else on its
     * first control left, else on its own region.
     */
    handOff(): void;
    /** A part that held focus is leaving the document: the bar hands the focus on after it. */
    noteFocusLost(): void;
    /** How many pills an `ActiveFilters` draws, `null` once it unmounts. */
    reportPills(key: symbol, count: number | null): void;
}

/** The filter bar around a part, for `ActiveFilters`' focus hand-offs and its empty list. */
export const FilterBarContext = createContext<FilterBarContextValue | null>(null);

/** Set inside the filter bar's own status region, so a `ResultCount` there is its plain text. */
export const InBarStatusContext = createContext(false);
