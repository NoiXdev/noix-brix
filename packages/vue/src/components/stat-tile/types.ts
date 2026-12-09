import type { StateTone } from '../badge';

/** A tile's change over time: an arrow for the direction, a badge for the judgement. */
export type StatTileTrend = {
    /** The arrow: `up`, `down` or `flat` (a bar). It says nothing about good or bad. */
    direction: 'up' | 'down' | 'flat';
    /** The badge's text, formatted by the caller: "+4", "−1", "0". */
    label: string;
    /** The badge's tone, the caller's judgement. Default `neutral`: the family never decides that up is good. */
    tone?: StateTone;
};

/** A tile's state, drawn as a dotted badge at the end of the label line. */
export type StatTileState = {
    /** The badge's word: "Low", "Offline". */
    label: string;
    /** The badge's tone. `neutral` is the unknown or stale case. */
    tone: StateTone;
};
