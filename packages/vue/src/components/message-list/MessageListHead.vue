<script setup lang="ts">
import {
    MESSAGE_LIST_LABELS,
    labelParts,
    messageSelectionBar,
    withPageSelected,
    type MessageListItem,
    type SelectionKey,
} from '@noix-dev/brix-core';
import { computed, inject, ref } from 'vue';
import type { HTMLAttributes, Slot } from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useLanguageOrRuntime } from '../../lib/pageLanguage';
import type { ElementPassThrough } from '../../lib/passThrough';
import { hasContent } from '../../lib/slotContent';
import { Button } from '../button';
import { Checkbox } from '../checkbox';
import { XIcon } from '../icon';
import { MESSAGE_LIST_FOCUS } from './context';
import {
    MESSAGE_LIST_COUNT,
    MESSAGE_LIST_COUNT_NUMBER,
    MESSAGE_LIST_HEAD,
    MESSAGE_LIST_HEAD_ACTIONS,
    MESSAGE_LIST_HEAD_LEAD,
    MESSAGE_LIST_NOTE,
    MESSAGE_LIST_SELECTION,
} from './messageListClasses';

/**
 * The message list's head: a box that checks every loaded row, then the caller's head (a filter,
 * a count, a sort), which a selection bar replaces in place while one row or more is checked: the
 * count ("3 selected"), the caller's actions and a button that clears the selection. The box
 * stays where it is through the swap, so a press on it keeps its focus. Under the bar the caller's
 * note is drawn only while every loaded row is checked and more exist than are loaded.
 *
 * `MessageList` draws it itself. With the list's `externalHead` the caller draws it where it
 * wants (the list–detail frame's `list-head`), with the same `messages`, `selected` model and end
 * props as the list. A press on the box checks every loaded row, or with every one checked, none;
 * it never reaches a row that is not loaded. While `loading`, or with no rows, the box is
 * disabled. Clearing from the button moves focus to the list's listbox when the head is inside a
 * `MessageList`, else to the box, so it never falls to the page. `class` and every other attribute
 * land on the root.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The loaded messages, as the list has them. */
            messages: MessageListItem[];
            /** Whether more messages exist than are loaded. */
            hasMore?: boolean;
            /** The folder's size, when the caller knows it. */
            total?: number;
            /** The first load or a reload: the box is disabled. */
            loading?: boolean;
            /** Whether the list is narrow (under 400px of its own width); handed to the slot. */
            narrow?: boolean;
            /** BCP 47 tag for the count. Left out: the provided language, else the page's. */
            locale?: string;
            /** Merged over the root's own classes, through `tailwind-merge`. */
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        hasMore: false,
        total: undefined,
        loading: false,
        narrow: false,
        locale: undefined,
        class: undefined,
    },
);

/** The checked keys, in the order they were checked; keys not loaded are kept. */
const selected = defineModel<SelectionKey[]>('selected', { default: () => [] });

const slots = defineSlots<{
    /** The caller's head: a filter, a count, a sort. Hidden while rows are checked. */
    head?: () => unknown;
    /** The caller's bulk actions, given the checked keys and whether the list is narrow. */
    'selection-actions'?: (props: { selected: SelectionKey[]; narrow: boolean }) => unknown;
    /** The note under the bar, drawn while every loaded row is checked and more exist. */
    'selection-note'?: () => unknown;
}>();

const labels = useFamilyLabels(MESSAGE_LIST_LABELS);
const locale = useLanguageOrRuntime(() => props.locale);
const focusList = inject(MESSAGE_LIST_FOCUS, null);
const lead = ref<HTMLElement | null>(null);

const loaded = computed(() => props.messages.map((message) => message.key));
const bar = computed(() =>
    messageSelectionBar(loaded.value, selected.value, {
        hasMore: props.hasMore,
        total: props.total,
    }),
);
const count = computed(() =>
    labelParts(
        labels.value.messageListSelected,
        'count',
        new Intl.NumberFormat(locale.value).format(bar.value.count),
    ),
);
const showNote = () => bar.value.note && hasContent(slots['selection-note'] as Slot | undefined);

function pressBox(on: boolean): void {
    selected.value = withPageSelected(selected.value, loaded.value, on);
}

function clear(event: MouseEvent): void {
    const held =
        typeof document !== 'undefined' &&
        event.currentTarget instanceof Element &&
        event.currentTarget.contains(document.activeElement);
    selected.value = [];
    if (!held) return;
    if (focusList) {
        focusList();
        return;
    }
    lead.value?.querySelector<HTMLElement>('[data-slot="checkbox"]')?.focus();
}
</script>

<template>
    <div
        v-bind="$attrs"
        data-slot="message-list-head"
        :data-state="bar.open ? 'selection' : 'head'"
        :class="cn(MESSAGE_LIST_HEAD, props.class)"
    >
        <span ref="lead" :class="MESSAGE_LIST_HEAD_LEAD">
            <Checkbox
                :model-value="bar.head.checked"
                :disabled="bar.head.disabled || loading"
                :aria-label="labels.messageListSelectAll"
                @update:model-value="pressBox"
            />
        </span>
        <div v-if="bar.open" data-slot="message-list-selection" :class="MESSAGE_LIST_SELECTION">
            <span :class="MESSAGE_LIST_COUNT"
                >{{ count.before }}<span :class="MESSAGE_LIST_COUNT_NUMBER">{{ count.value }}</span
                >{{ count.after }}</span
            >
            <span :class="MESSAGE_LIST_HEAD_ACTIONS">
                <slot name="selection-actions" :selected="selected" :narrow="narrow" />
                <Button
                    variant="ghost"
                    size="icon-sm"
                    :aria-label="labels.messageListClearSelection"
                    @click="clear"
                >
                    <XIcon />
                </Button>
            </span>
            <div v-if="showNote()" :class="MESSAGE_LIST_NOTE">
                <slot name="selection-note" />
            </div>
        </div>
        <slot v-else name="head" />
    </div>
</template>
