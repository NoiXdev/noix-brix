<script setup lang="ts">
import { computed, getCurrentInstance, useAttrs, useSlots } from 'vue';
import { EMPTY_STATE_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { type ClassValue, cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { stateToneClasses } from '../badge';
import { Button } from '../button';
import { CircleAlertIcon, InboxIcon, LockIcon, RotateCcwIcon, SearchIcon } from '../icon';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * A block for "there is nothing to show here", in two sizes and five variants whose glyph, words
 * and tone come with the variant: `empty`, `no-results`, `error`, `no-access` and `not-found`.
 * The glyph sits in a tile (`--muted-foreground` on `--muted`, a graphic held to 3:1; the error's
 * tile takes the danger tone), under a title that is a real heading and a description in
 * `--muted-foreground`. Loading is not a variant: it is `Skeleton`.
 *
 * `size="block"` is for a card or a table body; `size="page"` is for the whole page area, with
 * more room, a larger tile and title, and solid built-in buttons. The title is an `h3` at `block`
 * and an `h1` at `page`; `titleAs` names another level, and the look does not follow it.
 * `hideTitle` draws no title and no heading at all.
 *
 * The words are the label contract's (`emptyState*` keys); `title` and `description` (or the
 * slots of the same name, which win) replace them, and the error's message goes in the
 * description. An empty override (nothing, whitespace, a slot of comments) falls back to the
 * variant's own words. A built-in button is drawn only when it has something to do: "Reset
 * filters" for `no-results` when the caller listens for `reset`, "Try again" for `error` when it
 * listens for `retry`. Vue sees a listener (a `.once` one included) in the component's own vnode
 * props, so it is drawn from the first render; a listener that arrives or goes later shows at the
 * next render, because Vue leaves a declared emit out of what it compares to decide that one is
 * due. The caller's own `actions` come after it; a "back to ..." link is one of them.
 *
 * It has NO ROLE and no live region: a state that replaces a page is the caller's to announce
 * (`role="status"` on the root lands with every other attribute), and focus is not moved to the
 * title when a page-size state appears. `class` is merged and replaces what it collides with.
 *
 * @slot title - - The title, in place of the `title` prop and the variant's words.
 * @slot description - - The description, in place of the prop and the variant's words.
 * @slot icon - - The glyph in the tile, in place of the variant's own.
 * @slot actions - - The caller's buttons or links, after the built-in one.
 */
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const slots = useSlots();
const labels = useFamilyLabels(EMPTY_STATE_LABELS);
const instance = getCurrentInstance();

const props = withDefaults(
    defineProps<
        {
            /** Which state this is: it picks the glyph, the words, the tone and the built-in action. */
            variant?: 'empty' | 'no-results' | 'error' | 'no-access' | 'not-found';
            /** `block` is for a card or a table body, `page` for a whole page area. */
            size?: 'block' | 'page';
            /** The title, in place of the variant's words. The `title` slot wins over it. */
            title?: string;
            /** The element the title is drawn as; `h3` at `block`, `h1` at `page`. */
            titleAs?: 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
            /**
             * Draws no title at all: no heading element, whatever `title`, the `title` slot or
             * `titleAs` say, so the state adds nothing to the page outline. The tile, the description
             * and the actions are unchanged. A caller who needs the state announced adds
             * `role="status"` to it.
             */
            hideTitle?: boolean;
            /** The description, in place of the variant's words. The error's message goes here. */
            description?: string;
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'title'>
    >(),
    {
        variant: 'empty',
        size: 'block',
        title: undefined,
        titleAs: undefined,
        hideTitle: false,
        description: undefined,
    },
);
const emit = defineEmits<{
    /** The reader pressed "Reset filters" (drawn for `no-results` when something listens). */
    reset: [];
    /** The reader pressed "Try again" (drawn for `error` when something listens). */
    retry: [];
}>();

const page = computed(() => props.size === 'page');

/**
 * Whether the caller gave a listener: a declared emit is not in `attrs`, so the vnode is read. A
 * `.once` listener is written under its own key (`onResetOnce`), which counts too.
 */
function listened(name: 'onReset' | 'onRetry'): boolean {
    const given = instance?.vnode.props;
    return given?.[name] !== undefined || given?.[`${name}Once`] !== undefined;
}
// Plain functions, not computeds: the vnode is not reactive, and a render reads it afresh.
const showReset = () => props.variant === 'no-results' && listened('onReset');
const showRetry = () => props.variant === 'error' && listened('onRetry');
const hasActions = () => showReset() || showRetry() || hasContent(slots.actions);

const words = computed(() => {
    const l = labels.value;
    return {
        empty: [l.emptyStateEmptyTitle, l.emptyStateEmptyText],
        'no-results': [l.emptyStateNoResultsTitle, l.emptyStateNoResultsText],
        error: [l.emptyStateErrorTitle, l.emptyStateErrorText],
        'no-access': [l.emptyStateNoAccessTitle, l.emptyStateNoAccessText],
        'not-found': [l.emptyStateNotFoundTitle, l.emptyStateNotFoundText],
    }[props.variant];
});
// Slot presence is read per render, never in a `computed`: `useSlots()` is not reactive, so a
// cached answer goes stale when a slot arrives or empties after mount.
const titleSlot = () => hasContent(slots.title);
const descriptionSlot = () => hasContent(slots.description);
const titleText = computed(() => (props.title?.trim() ? props.title : words.value[0]));
const descriptionText = computed(() =>
    props.description?.trim() ? props.description : words.value[1],
);
const iconSlot = () => hasContent(slots.icon);
const heading = computed(() => props.titleAs ?? (page.value ? 'h1' : 'h3'));
const buttonVariant = computed(() => (page.value ? 'default' : 'outline'));
const buttonSize = computed(() => (page.value ? 'default' : 'sm'));
</script>

<template>
    <div
        v-bind="{ ...attrs, class: undefined }"
        data-slot="empty-state"
        :data-variant="props.variant"
        :data-size="props.size"
        :class="
            cn(
                'grid justify-items-center gap-1.5 text-center',
                page ? 'px-6 py-[72px]' : 'px-6 py-8',
                attrs.class as ClassValue,
            )
        "
    >
        <span
            data-slot="empty-state-tile"
            :class="
                cn(
                    'mb-1.5 grid place-items-center',
                    props.variant === 'error'
                        ? stateToneClasses.danger
                        : 'bg-muted text-muted-foreground',
                    page
                        ? 'size-14 rounded-2xl [&_svg]:size-[26px]'
                        : 'size-11 rounded-xl [&_svg]:size-5',
                )
            "
        >
            <slot v-if="iconSlot()" name="icon" />
            <CircleAlertIcon v-else-if="props.variant === 'error'" />
            <LockIcon v-else-if="props.variant === 'no-access'" />
            <SearchIcon
                v-else-if="props.variant === 'no-results' || props.variant === 'not-found'"
            />
            <InboxIcon v-else />
        </span>
        <component
            :is="heading"
            v-if="!props.hideTitle"
            data-slot="empty-state-title"
            :class="
                cn(
                    'font-heading font-bold tracking-[-0.01em] [overflow-wrap:anywhere]',
                    page ? 'text-xl' : 'text-[15px]',
                )
            "
        >
            <slot v-if="titleSlot()" name="title" />
            <template v-else>{{ titleText }}</template>
        </component>
        <p
            data-slot="empty-state-description"
            :class="
                cn(
                    'max-w-[44ch] text-muted-foreground [overflow-wrap:anywhere]',
                    page ? 'text-sm' : 'text-[13px]',
                )
            "
        >
            <slot v-if="descriptionSlot()" name="description" />
            <template v-else>{{ descriptionText }}</template>
        </p>
        <div
            v-if="hasActions()"
            data-slot="empty-state-actions"
            class="mt-2.5 flex flex-wrap justify-center gap-2"
        >
            <Button
                v-if="showReset()"
                :variant="buttonVariant"
                :size="buttonSize"
                @click="emit('reset')"
            >
                {{ labels.emptyStateResetFilters }}
            </Button>
            <Button
                v-if="showRetry()"
                :variant="buttonVariant"
                :size="buttonSize"
                @click="emit('retry')"
            >
                <RotateCcwIcon />{{ labels.emptyStateRetry }}
            </Button>
            <slot name="actions" />
        </div>
    </div>
</template>
