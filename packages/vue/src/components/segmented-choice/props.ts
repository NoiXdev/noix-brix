// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { SegmentedOption } from './segmentedOption';

export interface SegmentedChoiceProps<V extends string = string> {
    /**
     * The value of the chosen option. `V` is the type of the values, taken from this and the
     * options: `string`, or a union of literals the options are typed with.
     */
    modelValue: V;
    /** The options, all drawn side by side: each a `value` and a `label`, optionally disabled. */
    options: SegmentedOption<V>[];
    /** Names the group for a screen reader — it has no visible label of its own. */
    groupLabel: string;
    /** Greys every option out; none can be chosen. */
    disabled?: boolean;
    /** Starts each option's test id (`<prefix>-<value>`) — for two choices on one page that share a value. */
    testidPrefix?: string;
    class?: string;
}
