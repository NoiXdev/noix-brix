<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { computed, useAttrs } from 'vue';
import {
    PRESENCE_LABELS,
    avatarGroupNames,
    avatarGroupSplit,
    firstNameOf,
    formatLabel,
    initialsOf,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { type ClassValue, cn } from '../../lib/cn';
import AvatarFace from './AvatarFace.vue';
import type { AvatarGroupPerson } from './types';
import {
    AVATAR_GROUP,
    AVATAR_GROUP_MORE,
    AVATAR_GROUP_STACK,
    AVATAR_GROUP_SUMMARY,
    AVATAR_GROUP_SUMMARY_NAMES,
    AVATAR_ROOT,
    avatarBoxClass,
    avatarGroupCutClass,
    avatarGroupOverlapClass,
    avatarSize,
} from './presenceClasses';

/**
 * A stack of faces for a group or the people on a job: each face after the first overlaps the one
 * before by 28% of a face and the face before is cut out round it, as an `Avatar` is cut out round
 * its badge. No badges: the overlap would cover them, and a stack says who, not how they are. No
 * press, no focus, no event, no slot.
 *
 * `max` faces are drawn (3 by default) and a counter of the rest, `--muted` with `--foreground`
 * "+3", follows them; with exactly `max + 1` people the last face is drawn instead of "+1".
 *
 * THE NAME: with nothing printed the stack is `role="img"` named by every person in it, in order,
 * joined by a comma, so a screen reader hears the names the counter hides. With `summary` the
 * sentence "Nadia, Finn and 4 more" (the first word of each drawn name, then `avatarGroupSummary`)
 * is printed beside the stack and read, and the faces are hidden; with nobody behind a counter the
 * sentence is the first names alone. An empty group draws an empty root with no role.
 *
 * The faces are cut with masks, written per reading direction, so the stack overlaps the same way
 * in a right-to-left page. `class` lands on the root and replaces what it collides with.
 */
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const labels = useFamilyLabels(PRESENCE_LABELS);

const props = withDefaults(
    defineProps<
        {
            /** Everyone in the group, in order. */
            people: readonly AvatarGroupPerson[];
            /** Faces drawn before the counter. */
            max?: number;
            /** 22, 28, 34 or 44px, as `Avatar`. */
            size?: 'xs' | 'sm' | 'md' | 'lg';
            /** Prints "Nadia, Finn and 4 more" beside the stack, which then is hidden. */
            summary?: boolean;
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'role'>
    >(),
    { max: 3, size: 'sm', summary: false },
);

const size = computed(() => avatarSize(props.size));
const split = computed(() => avatarGroupSplit(props.people.length, props.max));
const faces = computed(() => props.people.slice(0, split.value.faces));
const name = computed(() => avatarGroupNames(props.people.map((person) => person.name)));
const firstNames = computed(() =>
    faces.value
        .map((person) => firstNameOf(person.name))
        .filter(Boolean)
        .join(', '),
);
/** The sentence around the names: the template's text before and after `{names}`. */
const sentence = computed(() => {
    if (split.value.more === 0) return { before: '', after: '' };
    const filled = formatLabel(labels.value.avatarGroupSummary, { count: split.value.more });
    const at = filled.indexOf('{names}');
    return at === -1
        ? { before: '', after: ` ${filled}` }
        : { before: filled.slice(0, at), after: filled.slice(at + '{names}'.length) };
});
const named = computed(() => !props.summary && name.value !== '');
const rootAttrs = computed(() => ({ ...attrs, class: undefined }));
const boxClass = computed(() => avatarBoxClass(size.value));
const overlap = computed(() => avatarGroupOverlapClass(size.value));
const cut = computed(() => avatarGroupCutClass(size.value));
/** How many parts the stack draws: the faces and the counter, if any. */
const parts = computed(() => faces.value.length + (split.value.more > 0 ? 1 : 0));
</script>

<template>
    <span
        v-bind="rootAttrs"
        data-slot="avatar-group"
        :data-size="size"
        :role="named ? 'img' : undefined"
        :aria-label="named ? name : undefined"
        :class="cn(AVATAR_GROUP, attrs.class as ClassValue)"
        ><span
            v-if="parts > 0"
            data-slot="avatar-group-stack"
            :aria-hidden="props.summary ? 'true' : undefined"
            :class="AVATAR_GROUP_STACK"
            ><span
                v-for="(person, index) in faces"
                :key="index"
                data-slot="avatar-group-face"
                :class="cn(AVATAR_ROOT, boxClass, index > 0 && overlap)"
                ><AvatarFace
                    :initials="person.initials ?? initialsOf(person.name)"
                    :src="person.src"
                    :class="index < parts - 1 && cut" /></span
            ><span
                v-if="split.more > 0"
                data-slot="avatar-group-face"
                :class="cn(AVATAR_ROOT, boxClass, faces.length > 0 && overlap)"
                ><span data-slot="avatar-group-more" :class="AVATAR_GROUP_MORE">{{
                    formatLabel(labels.avatarGroupMore, { count: split.more })
                }}</span></span
            ></span
        ><span
            v-if="props.summary && firstNames !== ''"
            data-slot="avatar-group-summary"
            :class="AVATAR_GROUP_SUMMARY"
            >{{ sentence.before }}<span :class="AVATAR_GROUP_SUMMARY_NAMES">{{ firstNames }}</span
            >{{ sentence.after }}</span
        ></span
    >
</template>
