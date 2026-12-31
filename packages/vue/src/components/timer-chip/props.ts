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
    /** What is tracked, in the chip, in its name and in its controls' names: "Job #1042". */
    label?: string;
    /**
     * Makes the label a link to this destination, a path or a route object, drawn through the
     * application's link door (`createLinkDoor`), else its registered `RouterLink`, else an
     * anchor. A route object no link can be drawn for leaves the label plain text.
     */
    to?: LinkTarget;
    /** `seconds` prints `h:mm:ss`, `minutes` prints `h:mm`. */
    precision?: 'seconds' | 'minutes';
    /**
     * Whether a stop is under way: turned on with the request and off with its answer. The stop
     * button draws a spinner and refuses further presses, pause and resume wait, the clock keeps
     * running and the status region says "Stopping…". Keep it on until the new `state` is there:
     * turned off first, the chip reads it as a stop that failed. It does nothing while idle.
     */
    stopping?: boolean;
    /**
     * What stopping does, in one short sentence: "Logs the time on the job". It is the second line
     * of the stop button's tooltip and the button's description. A tap opens no tooltip on stop,
     * so a consequence that has to be seen before the press belongs in a confirm dialog.
     */
    stopHint?: string;
    class?: HTMLAttributes['class'];
}
