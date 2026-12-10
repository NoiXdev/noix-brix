import { createContext } from 'react';

/** What a filter bar offers the parts inside it. */
export interface FilterBarContextValue {
    /** Puts focus on the bar's "Reset filters" and says whether it was there to take it. */
    focusReset(): boolean;
    /** A part that held focus is leaving the document: the bar hands the focus on after it. */
    noteFocusLost(): void;
}

/** The filter bar around a part, for `ActiveFilters`' focus hand-offs. */
export const FilterBarContext = createContext<FilterBarContextValue | null>(null);

/** Set inside the filter bar's own status region, so a `ResultCount` there is its plain text. */
export const InBarStatusContext = createContext(false);
