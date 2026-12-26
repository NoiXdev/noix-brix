// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { TimerChipState } from './types';
import type { LinkTarget } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface TimerChipProps {
    /** What the timer is doing. The caller owns it. */
    state?: TimerChipState;
    /** When the current running span began, as a `Date` or epoch milliseconds. */
    startedAt?: Date | number;
    /** Milliseconds from earlier running spans. */
    elapsed?: number;
    /** What is tracked, in the chip and in its name: "Job #1042". */
    label?: string;
    /**
     * Makes the label a link to this destination, a path or a route object, drawn through the
     * application's link door (`createLinkDoor`), else its registered `RouterLink`, else an
     * anchor. A route object no link can be drawn for leaves the label plain text.
     */
    to?: LinkTarget;
    /** `seconds` prints `h:mm:ss`, `minutes` prints `h:mm`. */
    precision?: 'seconds' | 'minutes';
    class?: HTMLAttributes['class'];
}
