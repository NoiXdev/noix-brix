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
import AvatarFace from './AvatarFace.vue';
import {
    AVATAR_BADGE,
    AVATAR_ROOT,
    avatarBadgeSizeClass,
    avatarBadgeToneClass,
    avatarBoxClass,
    avatarCutClass,
    avatarGlyphClass,
    avatarSize,
} from './presenceClasses';

/**
 * A person's round avatar: their picture, or their initials on the theme's primary mix, with an
 * optional presence badge on its edge at the bottom end. Presentational: no focus, no input, no
 * event, no slot, nothing moves and nothing is announced.
 *
 * THE BADGE is the state role of its presence: available `--success` with a tick, busy a solid
 * `--destructive`, in a meeting `--destructive` with a centre dot, away `--warning` with clock
 * hands, do not disturb `--destructive` with a bar, unknown the status dot's hollow ring. The
 * glyph is drawn from the 10px badge up; at `xs` (22px) the badge is 8px and keeps fill against
 * hollow only, and the name says which state it is. The face is CUT OUT round the badge with a CSS
 * mask (a 2px gap, 1.5px at 22px), so the badge is read against whatever the avatar sits on: a
 * hovered row, a selected row, a picture. The badge against the page, a card, the navigation
 * column, its hovered row and a popover is measured in `contract.json`; any other ground a host
 * puts it on is the host's to measure.
 *
 * THE NAME: the avatar is `role="img"`, named "Nadia Kraus, Available" (`presenceName`), its
 * letters and its badge hidden. `state` replaces the word, as a status dot's `state` does.
 * `hidden` is a viewer who may not see presence: no badge, no word, no attribute, the same avatar
 * as one given no presence, so nothing on it says that a presence exists. A presence this family
 * does not know is drawn as `unknown`. `decorative` hides the whole avatar from assistive
 * technology, for a row that prints the name and the state beside it; a blank name with nothing to
 * say is hidden the same way.
 *
 * The initials are core's `initialsOf(name)` (the first letter of the first two words, the user
 * menu's rule), and `initials` replaces them. A picture that fails to load leaves the initials.
 * `class` lands on the root and replaces what it collides with.
 */
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const labels = useFamilyLabels(PRESENCE_LABELS);

const props = withDefaults(
    defineProps<
        {
            /** The person's name: the accessible name, and the initials when there is no picture. */
            name: string;
            /** The picture. Null, undefined or empty all mean "no picture". */
            src?: string | null;
            /** Replaces the initials derived from `name`. */
            initials?: string;
            /** 22, 28, 34 or 44px; the badge is 8, 10, 12 or 14px. */
            size?: 'xs' | 'sm' | 'md' | 'lg';
            /** Draws the badge. Without it, or with `hidden`, no badge and no state in the name. */
            presence?: Presence;
            /** Replaces the state word in the name. */
            state?: string;
            /** Hides the avatar from assistive technology, for a row that prints the name and the state. */
            decorative?: boolean;
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'role'>
    >(),
    {
        src: undefined,
        initials: undefined,
        size: 'sm',
        presence: undefined,
        state: undefined,
        decorative: false,
    },
);

const size = computed(() => avatarSize(props.size));
/** The presence drawn as a badge: none for no presence and for `hidden`. */
const shown = computed(() => {
    const normal = normalizePresence(props.presence);
    return normal === undefined || normal === 'hidden' ? undefined : normal;
});
const word = computed(() => {
    if (shown.value === undefined) return '';
    if (props.state?.trim()) return props.state.trim();
    return labels.value[PRESENCE_WORD_KEYS[shown.value]];
});
const label = computed(() => {
    const name = props.name.trim();
    if (word.value === '') return name;
    if (name === '') return word.value;
    return formatLabel(labels.value.presenceName, { name, state: word.value });
});
const silent = computed(() => props.decorative || label.value === '');
const letters = computed(() => props.initials ?? initialsOf(props.name));
const rootAttrs = computed(() => ({ ...attrs, class: undefined }));
const avatarClass = computed(() =>
    cn(AVATAR_ROOT, avatarBoxClass(size.value), attrs.class as ClassValue),
);
const badgeCut = computed(() =>
    shown.value === undefined ? undefined : avatarCutClass(size.value),
);
const badgeClass = computed(() =>
    cn(
        AVATAR_BADGE,
        avatarBadgeSizeClass(size.value),
        avatarBadgeToneClass(presenceTone(shown.value as Presence) ?? 'neutral'),
    ),
);
const glyphClass = computed(() => avatarGlyphClass(size.value));
/** The glyph each state draws in its badge; busy's solid fill and unknown's ring draw none. */
const glyph = computed(() =>
    size.value === 'xs' ||
    shown.value === undefined ||
    shown.value === 'busy' ||
    shown.value === 'unknown'
        ? undefined
        : shown.value,
);
</script>

<template>
    <span
        v-bind="rootAttrs"
        data-slot="avatar"
        :data-size="size"
        :data-presence="shown"
        :role="silent ? undefined : 'img'"
        :aria-label="silent ? undefined : label"
        :aria-hidden="silent ? 'true' : undefined"
        :class="avatarClass"
        ><AvatarFace :initials="letters" :src="props.src" :class="badgeCut" /><span
            v-if="shown"
            data-slot="avatar-badge"
            aria-hidden="true"
            :class="badgeClass"
            ><svg
                v-if="glyph"
                data-slot="avatar-glyph"
                :data-glyph="glyph"
                viewBox="0 0 12 12"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
                focusable="false"
                :class="glyphClass"
            >
                <path v-if="glyph === 'available'" d="M3 6.2l2 2 4-4.4" />
                <circle
                    v-else-if="glyph === 'meeting'"
                    cx="6"
                    cy="6"
                    r="2"
                    fill="currentColor"
                    stroke="none"
                />
                <path v-else-if="glyph === 'away'" d="M6 3v3.2l2 1.3" />
                <path v-else d="M3 6h6" /></svg></span
    ></span>
</template>
