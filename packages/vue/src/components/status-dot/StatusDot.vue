<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { computed, useAttrs } from 'vue';
import { STATUS_DOT_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { type ClassValue, cn } from '../../lib/cn';
import { stateToneDotClasses, type StateTone } from '../badge';
import { Tooltip } from '../tooltip';
import {
    STATUS_DOT_DOT,
    STATUS_DOT_DOT_LG,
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
 * reduced motion to stop, and a change of tone is not announced: no live region, and the labelled
 * item has no role. Polling and the connection state are the application's; a caller who wants a
 * change announced raises a toast or a live region of its own.
 *
 * With `title` the item is the trigger of a `Tooltip` that describes it, so it becomes a tab stop
 * with the focus ring and the detail ("Checked 12 s ago") is reachable by keyboard. Without it,
 * nothing is focusable. `class` lands on the root and replaces what it collides with.
 *
 * BARE: `bare` draws the dot alone, for a row or a heading that already prints the thing's name.
 * The root is then `role="img"`, named by the state word (`state`, trimmed, or the contract's word
 * for the tone) and carries `data-bare`; no label and no state word are printed, and `label` is
 * ignored. Its tooltip shows the state word on pointer hover and names it (`as="label"`); the dot
 * is no tab stop, so a caller who puts bare dots in a list says the state in words somewhere else
 * as well. Given a `title`, the tooltip shows the title as a description instead and the dot is a
 * tab stop with the focus ring, as the labelled item is; its name stays the state word.
 *
 * DECORATIVE: `decorative` draws the bare look hidden from assistive technology (`aria-hidden`, no
 * role, no name, no tooltip, no tab stop; `title` is ignored), for a dot beside words that already
 * say the state, so it never changes the name of the heading or the link it sits in. It implies
 * `bare`.
 */
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const labels = useFamilyLabels(STATUS_DOT_LABELS);

const props = withDefaults(
    defineProps<
        {
            /** What the state is of: "Server". Required unless `bare` or `decorative`, which ignore it. */
            label?: string;
            /** The state, as a semantic tone: fine, slow, down, unknown, or active as `info`. */
            tone?: StateTone;
            /** The state word, in place of the label contract's word for the tone. */
            state?: string;
            /** A detail drawn in a tooltip; the item then becomes a tab stop. */
            title?: string;
            /** `sm` is the 6px dot for the build stamp's 10px line; `lg` the 10px dot beside a page heading. */
            size?: 'default' | 'sm' | 'lg';
            /** Draws the dot alone, as an image named by the state word. */
            bare?: boolean;
            /** Draws the dot alone and hides it from assistive technology; implies `bare`. */
            decorative?: boolean;
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'title'>
    >(),
    {
        tone: 'neutral',
        state: undefined,
        title: undefined,
        size: 'default',
        bare: false,
        decorative: false,
    },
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
const bare = computed(() => props.bare || props.decorative);
const titled = computed(() => !props.decorative && Boolean(props.title?.trim()));
const rootAttrs = computed(() => ({ ...attrs, class: undefined }));
/** A bare dot without a title is named by its tooltip; any other item is described by it. */
const named = computed(() => bare.value && !titled.value);
const rootClass = computed(() =>
    cn(STATUS_DOT_ROOT, titled.value && STATUS_DOT_FOCUS, attrs.class as ClassValue),
);
</script>

<template>
    <span
        v-if="props.decorative"
        v-bind="rootAttrs"
        data-slot="status-dot"
        :data-tone="tone"
        data-bare=""
        aria-hidden="true"
        :class="rootClass"
        ><span
            data-slot="status-dot-dot"
            aria-hidden="true"
            :class="
                cn(
                    props.size === 'sm'
                        ? STATUS_DOT_DOT_SM
                        : props.size === 'lg'
                          ? STATUS_DOT_DOT_LG
                          : STATUS_DOT_DOT,
                    tone === 'neutral' ? STATUS_DOT_HOLLOW : stateToneDotClasses[tone],
                )
            "
    /></span>
    <Tooltip v-else :as="named ? 'label' : 'description'" :disabled="!titled && !named">
        <template #trigger>
            <span
                v-bind="rootAttrs"
                data-slot="status-dot"
                :data-tone="tone"
                :data-bare="bare ? '' : undefined"
                :role="bare ? 'img' : undefined"
                :aria-label="bare ? word.trim() : undefined"
                :tabindex="titled ? 0 : undefined"
                :class="rootClass"
            >
                <span
                    data-slot="status-dot-dot"
                    aria-hidden="true"
                    :class="
                        cn(
                            props.size === 'sm'
                                ? STATUS_DOT_DOT_SM
                                : props.size === 'lg'
                                  ? STATUS_DOT_DOT_LG
                                  : STATUS_DOT_DOT,
                            tone === 'neutral' ? STATUS_DOT_HOLLOW : stateToneDotClasses[tone],
                        )
                    "
                /><span v-if="!bare" data-slot="status-dot-label">{{ props.label }}</span
                ><span
                    v-if="!bare"
                    data-slot="status-dot-state"
                    :class="tone === 'success' ? STATUS_DOT_STATE_HIDDEN : STATUS_DOT_STATE"
                    >{{ ` ${word}` }}</span
                >
            </span>
        </template>
        <template #content>{{ titled ? props.title : word.trim() }}</template>
    </Tooltip>
</template>
