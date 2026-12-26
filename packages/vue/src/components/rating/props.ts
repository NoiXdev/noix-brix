// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface RatingProps {
    /** One to `stars`, or `null` for none given yet. */
    modelValue: number | null;
    /** How many stars the row has. */
    stars?: number;
    /** Shows the rating as a static image with no tab stop and no key handler. */
    readonly?: boolean;
    /** A static name for the group, in place of the computed one. */
    label?: string;
    /**
     * Overrides the group name; a static `label` still wins. By default the editable slider
     * is named just "Rating" (its score is in `aria-valuetext`) and the read-only image
     * "Rating {current} of {stars}". A name that includes the score makes a screen reader
     * say it twice on the slider.
     */
    groupLabel?: (current: number, stars: number) => string;
    /**
     * Overrides the slider's `aria-valuetext`: "Not rated", or "{current} of {stars}".
     * Wins over `starLabel`, which the chosen star's wording otherwise comes from.
     */
    valueText?: (current: number | null, stars: number) => string;
    /**
     * Overrides the "{value} of {stars}" wording of a star.
     *
     * It reaches a listener through the root's `aria-valuetext`, which is built from it
     * for the chosen star. The `aria-label` it also puts on each star button is a DOM
     * hook and nothing more: ARIA 1.2 marks `slider` "Children Presentational: True", so
     * a conforming screen reader prunes those buttons and never reads their names. The
     * pruning is what this component wants — one tab stop, one announced value — and
     * `aria-hidden="true"` on the buttons says so out loud rather than relying on it.
     */
    starLabel?: (value: number, stars: number) => string;
    class?: string;
}
