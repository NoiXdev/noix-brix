/** One filter that is on, as the reader would say it: "Mechanic: Pavel Idris". */
export interface ActiveFilter {
    /** The filter's own id, handed back when its pill is removed. */
    id: string;
    /** The whole text the pill draws and its remove button is named with. */
    label: string;
}
