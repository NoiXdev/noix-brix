/** One axis of a radar chart. */
export interface RadarAxis {
    /** Says which axis it is, unique in the chart. */
    id: string;
    /** The axis's name, beside its spoke, in the readout and in the table. */
    label: string;
    /**
     * The axis's own top, which a value is read against ("3 of 5"); the scale's top when not
     * given. Every axis is drawn on one scale, from 0 to the largest top.
     */
    max?: number;
}

/** One series of a radar chart. */
export interface RadarSeries {
    /** Says which series it is, unique in the chart; what `hiddenSeries` holds. */
    id: string;
    /** Its name in the legend, the readout and the table. */
    label: string;
    /**
     * One value per axis, in the axes' order. A value under 0, one that is not a finite number
     * and one not given are drawn at the middle; one that is not a finite number reads as a dash.
     */
    values: number[];
    /**
     * A custom property's name (`--warning`) to draw the series in, in place of its series colour.
     * Anything else is ignored. A role the caller names is theirs to measure.
     */
    role?: string;
}
