import type { StateTone } from '../badge';

/** One part of a segmented bar. */
export interface BarSegment {
    /** Stable across renders; written on the part and its legend item as `data-segment`. */
    id: string;
    /** What the part is, in the legend and in the bar's name. */
    label: string;
    /**
     * The part's size, in any unit: the parts are drawn by their shares of the total. A negative
     * value, or one that is not a finite number, counts as 0; a part at 0 is left out of the bar.
     */
    value: number;
    /**
     * The colour role this part takes, as the custom property's own name (`--warning`), over the
     * palette's. A role and never a value. It wins over `tone` and `step`.
     */
    role?: string;
    /**
     * The state this part stands for, from the same classes as `StatusDot`'s dot (`neutral`,
     * `info`, `success`, `warning`, `danger`), for the part and its legend swatch, so a legend and a
     * list of dots for the same states read alike. `neutral` draws the part hatched inside an
     * outline in the secondary ink and its swatch as `StatusDot`'s hollow ring; the other four fill
     * both. `role` wins, `step` is ignored, and anything but the five names is ignored too. A toned
     * part keeps its position, so the parts around it take the palette's colours they would have
     * taken without it.
     */
    tone?: StateTone;
    /**
     * With `palette="steps"`, the step this part takes (1 the strongest, 5 the lightest), for the
     * part and its legend square, whatever its position. Anything but 1 to 5 is ignored and the
     * part takes its position's step; `role` still wins, and the series palette ignores it.
     */
    step?: 1 | 2 | 3 | 4 | 5;
}
