<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { computed, useAttrs } from 'vue';
import {
    PRESENCE_LABELS,
    PRESENCE_WORD_KEYS,
    formatLabel,
    initialsOf,
    normalizePresence,
    presenceTone,
    type Presence,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { type ClassValue, cn } from '../../lib/cn';
import { stateToneDotClasses } from '../badge';
import { EyeOffIcon, PenLineIcon } from '../icon';
import { STATUS_DOT_HOLLOW } from '../status-dot/statusDotClasses';
import { Tooltip } from '../tooltip';
import AvatarFace from './AvatarFace.vue';
import {
    PRESENCE_CHIP,
    PRESENCE_CHIP_DOT,
    PRESENCE_CHIP_FACE,
    PRESENCE_CHIP_FOCUS,
    PRESENCE_CHIP_GLYPH,
    PRESENCE_CHIP_HIDDEN_WORD,
    PRESENCE_CHIP_LEAD_DOT,
    PRESENCE_CHIP_MANUAL,
    PRESENCE_CHIP_NAME,
    PRESENCE_CHIP_SEPARATOR,
    PRESENCE_CHIP_UNTIL,
    PRESENCE_CHIP_WITH_FACE,
    PRESENCE_CHIP_WORD,
} from './presenceClasses';

/**
 * A person's presence as one fact in a row of others: the status dot, the state word, an optional
 * "until" time and a pencil when the state was set by hand; with `name`, a 20px face and the name
 * before them. `CHIP_BASE`'s shape on the timer chip's resting ground, the 40% `--muted` wash, where
 * the words are gated pairs over the page, a card and a popover. The dot is the status dot's, in
 * the state's role; the WORDS carry the state, printed for every state, available included.
 *
 * It is read in order, "Busy until 14:30, set by hand": the dot, the face, the separator and the
 * pencil are hidden, and "set by hand" is read but not printed. `until` is a time the caller has
 * already formatted ("14:30"), printed through the label contract ("until {time}"). `hidden` prints
 * "Status hidden" with a crossed eye and no dot, so it is never mistaken for unknown, and says
 * nothing else: no time and no pencil. A presence this family does not know is drawn as `unknown`.
 * `state` replaces the word of any state.
 *
 * The name truncates (`CHIP_LABEL`'s `min-w-0 truncate`); the dot, the word and the time never
 * shrink. In a compact or dense table the chip is 20px high and the face form folds to the dot,
 * by a rule in the tokens' `density.css`.
 *
 * With `title` the chip is the trigger of a `Tooltip` that describes it, so it becomes a tab stop
 * with the recipe's focus ring and gap; hover changes no fill, because nothing happens on a press.
 * Without it, nothing is focusable. No role, no event, no slot, nothing moves and nothing is
 * announced. `class` lands on the root and replaces what it collides with.
 */
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const labels = useFamilyLabels(PRESENCE_LABELS);

const props = withDefaults(
    defineProps<
        {
            /** The state: its dot and its word. */
            presence: Presence;
            /** Draws the face form: a 20px face, the name, then the dot and the word. */
            name?: string;
            /** The face's picture, in the face form. */
            src?: string | null;
            /** The time the state ends, already formatted by the caller ("14:30"). */
            until?: string;
            /** Set by hand: the pencil, and "set by hand" read. */
            manual?: boolean;
            /** Replaces the label contract's word. */
            state?: string;
            /** A tooltip that describes the chip; the chip then becomes a tab stop. */
            title?: string;
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'title' | 'tabindex'>
    >(),
    {
        name: undefined,
        src: undefined,
        until: undefined,
        manual: false,
        state: undefined,
        title: undefined,
    },
);

const presence = computed<Presence>(() => normalizePresence(props.presence) ?? 'unknown');
const hidden = computed(() => presence.value === 'hidden');
const word = computed(() =>
    props.state?.trim() ? props.state.trim() : labels.value[PRESENCE_WORD_KEYS[presence.value]],
);
const person = computed(() => props.name?.trim() ?? '');
const until = computed(() =>
    !hidden.value && props.until?.trim()
        ? formatLabel(labels.value.presenceUntil, { time: props.until.trim() })
        : '',
);
const manual = computed(() => !hidden.value && props.manual);
const dotTone = computed(() => presenceTone(presence.value));
const dotClass = computed(() =>
    cn(
        PRESENCE_CHIP_DOT,
        dotTone.value === 'neutral' || dotTone.value === null
            ? STATUS_DOT_HOLLOW
            : stateToneDotClasses[dotTone.value],
    ),
);
const titled = computed(() => Boolean(props.title?.trim()));
const rootAttrs = computed(() => ({ ...attrs, class: undefined }));
const chipClass = computed(() =>
    cn(
        PRESENCE_CHIP,
        person.value !== '' && PRESENCE_CHIP_WITH_FACE,
        titled.value && PRESENCE_CHIP_FOCUS,
        attrs.class as ClassValue,
    ),
);
</script>

<template>
    <Tooltip as="description" :disabled="!titled">
        <template #trigger>
            <span
                v-bind="rootAttrs"
                data-slot="presence-chip"
                :data-presence="presence"
                :data-face="person !== '' ? '' : undefined"
                :tabindex="titled ? 0 : undefined"
                :class="chipClass"
                ><template v-if="person !== ''"
                    ><span
                        v-if="!hidden"
                        data-slot="presence-chip-lead-dot"
                        aria-hidden="true"
                        :class="cn(dotClass, PRESENCE_CHIP_LEAD_DOT)"
                    /><AvatarFace
                        data-slot="presence-chip-face"
                        aria-hidden="true"
                        :initials="initialsOf(person)"
                        :src="props.src"
                        :class="PRESENCE_CHIP_FACE"
                    /><span data-slot="presence-chip-name" :class="PRESENCE_CHIP_NAME">{{
                        person
                    }}</span
                    ><span
                        data-slot="presence-chip-separator"
                        aria-hidden="true"
                        :class="PRESENCE_CHIP_SEPARATOR"
                        >·</span
                    ></template
                ><template v-if="hidden"
                    ><EyeOffIcon
                        data-slot="presence-chip-glyph"
                        :class="PRESENCE_CHIP_GLYPH"
                    /><span data-slot="presence-chip-word" :class="PRESENCE_CHIP_HIDDEN_WORD">{{
                        ` ${word}`
                    }}</span></template
                ><template v-else
                    ><span
                        data-slot="presence-chip-dot"
                        aria-hidden="true"
                        :class="dotClass"
                    /><span data-slot="presence-chip-word" :class="PRESENCE_CHIP_WORD">{{
                        ` ${word}`
                    }}</span
                    ><span
                        v-if="until"
                        data-slot="presence-chip-until"
                        :class="PRESENCE_CHIP_UNTIL"
                        >{{ ` ${until}` }}</span
                    ><PenLineIcon
                        v-if="manual"
                        data-slot="presence-chip-glyph"
                        :class="PRESENCE_CHIP_GLYPH"
                    /><span
                        v-if="manual"
                        data-slot="presence-chip-manual"
                        :class="PRESENCE_CHIP_MANUAL"
                        >{{ `, ${labels.presenceManual}` }}</span
                    ></template
                ></span
            >
        </template>
        <template #content>{{ props.title }}</template>
    </Tooltip>
</template>
