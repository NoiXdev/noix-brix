<script setup lang="ts">
import { computed, useAttrs } from 'vue';
import { STATUS_DOT_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { type ClassValue, cn } from '../../lib/cn';
import { stateToneDotClasses, type StateTone } from '../badge';
import { Tooltip } from '../tooltip';
import {
    STATUS_DOT_DOT,
    STATUS_DOT_DOT_SM,
    STATUS_DOT_FOCUS,
    STATUS_DOT_HOLLOW,
    STATUS_DOT_ROOT,
    STATUS_DOT_STATE,
    STATUS_DOT_STATE_HIDDEN,
} from './statusDotClasses';

/**
 * A small dot in a tone beside a label in text, for the state of something the application
 * depends on ("Server", "Live updates"). The dot is decoration and hidden from assistive
 * technology; the WORDS carry the state, so nothing is told by colour alone (WCAG 1.4.1):
 *
 * - every tone but `success` prints its state word after the label, at weight 600 ("Server
 *   down"); `success` keeps one word on screen and gives its word to a screen reader only
 *   ("Server, reachable" is read, "Server" is seen);
 * - `neutral`, the unknown state, is a hollow ring rather than a filled dot, so it differs in
 *   shape too;
 * - the words default to the label contract (`statusDotSuccess` "reachable", `statusDotWarning`
 *   "slow", `statusDotDanger` "down", `statusDotNeutral` "unknown", `statusDotInfo` "active"), and
 *   `state` replaces them.
 *
 * The ink is the host's: the item draws no text colour, so in the build stamp it is the stamp's
 * `--muted-foreground`. The dots are `indicators` entries of `contract.json` against the page, a
 * card and the sidebar, at 3:1: those three grounds are measured, and any other ground a host puts
 * the item on (a popover, a hovered table row, a code surface) is the host's to measure.
 *
 * NOTHING MOVES AND NOTHING SPEAKS. There is no pulse or other animation, so there is nothing for
 * reduced motion to stop, and a change of tone is not announced: no live region, no role. Polling
 * and the connection state are the application's; a caller who wants a change announced raises a
 * toast or a live region of its own.
 *
 * With `title` the item is the trigger of a `Tooltip` that describes it, so it becomes a tab stop
 * with the focus ring and the detail ("Checked 12 s ago") is reachable by keyboard. Without it,
 * nothing is focusable. `class` lands on the root and replaces what it collides with.
 */
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const labels = useFamilyLabels(STATUS_DOT_LABELS);

const props = withDefaults(
    defineProps<{
        /** What the state is of: "Server". */
        label: string;
        /** The state, as a semantic tone: fine, slow, down, unknown, or active as `info`. */
        tone?: StateTone;
        /** The state word, in place of the label contract's word for the tone. */
        state?: string;
        /** A detail drawn in a tooltip; the item then becomes a tab stop. */
        title?: string;
        /** `sm` is the 6px dot for the build stamp's 10px line. */
        size?: 'default' | 'sm';
    }>(),
    { tone: 'neutral', state: undefined, title: undefined, size: 'default' },
);

const tone = computed<StateTone>(() =>
    Object.hasOwn(stateToneDotClasses, props.tone) ? props.tone : 'neutral',
);
const word = computed(() => {
    if (props.state?.trim()) return props.state;
    const l = labels.value;
    return {
        success: l.statusDotSuccess,
        warning: l.statusDotWarning,
        danger: l.statusDotDanger,
        neutral: l.statusDotNeutral,
        info: l.statusDotInfo,
    }[tone.value];
});
const titled = computed(() => Boolean(props.title?.trim()));
const rootAttrs = computed(() => ({ ...attrs, class: undefined }));
</script>

<template>
    <Tooltip as="description" :disabled="!titled">
        <template #trigger>
            <span
                v-bind="rootAttrs"
                data-slot="status-dot"
                :data-tone="tone"
                :tabindex="titled ? 0 : undefined"
                :class="cn(STATUS_DOT_ROOT, titled && STATUS_DOT_FOCUS, attrs.class as ClassValue)"
            >
                <span
                    data-slot="status-dot-dot"
                    aria-hidden="true"
                    :class="
                        cn(
                            props.size === 'sm' ? STATUS_DOT_DOT_SM : STATUS_DOT_DOT,
                            tone === 'neutral' ? STATUS_DOT_HOLLOW : stateToneDotClasses[tone],
                        )
                    "
                /><span data-slot="status-dot-label">{{ props.label }}</span
                ><span
                    data-slot="status-dot-state"
                    :class="tone === 'success' ? STATUS_DOT_STATE_HIDDEN : STATUS_DOT_STATE"
                    >{{ ` ${word}` }}</span
                >
            </span>
        </template>
        <template #content>{{ props.title }}</template>
    </Tooltip>
</template>
