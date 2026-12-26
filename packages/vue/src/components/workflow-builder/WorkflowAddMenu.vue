<script setup lang="ts">
import { holdFocusReturn } from '@noix-dev/brix-core';
import { computed, nextTick, ref, watch } from 'vue';
import Input from '../input/Input.vue';
import {
    MenuContent,
    MenuItem,
    MenuLabel,
    MenuRoot,
    menuItemHintClass,
    menuLabelClass,
} from '../menu';
import type { WorkflowAddEntry } from './types';
import {
    WORKFLOW_ADD_EMPTY,
    WORKFLOW_ADD_ROW,
    WORKFLOW_ADD_SEARCH,
} from './workflowBuilderClasses';

/**
 * Private: the workflow builder's "Add a step" menu (stage 24, section W). The catalogue as a menu
 * at a point, with a search field above its rows: the entries the caller gave no heading first,
 * then each of the caller's headings in catalogue order, the builder's own kinds last under
 * "Flow". The search field takes the focus as the menu opens and filters the rows by their name
 * and their second line; ArrowDown goes from it to the first row shown, and a printable key typed
 * there never reaches the menu's type-ahead, and ArrowUp on the first row shown goes back to it.
 * Escape closes the menu, and the focus goes back to `returnFocus`. The field and the line that says
 * nothing matches sit inside the menu's panel, which the engine names `role="menu"`: the engine
 * draws that role on the panel itself, so they cannot be put outside it (`docs/residuals.md`).
 */
const props = defineProps<{
    entries: readonly WorkflowAddEntry[];
    /** The menu's name. */
    label: string;
    /** The search field's name and placeholder. */
    searchLabel: string;
    /** What the menu says when the search matches no row. */
    noMatch: string;
    /** Where the focus goes as the menu closes. */
    returnFocus: () => HTMLElement | null;
}>();

const open = defineModel<boolean>('open', { default: false });
const point = defineModel<{ x: number; y: number } | null>('point', { default: null });

const query = ref('');
watch(open, (isOpen) => {
    if (isOpen) query.value = '';
});

// A zero-size rectangle at the point, which is all floating-ui asks of a reference.
const reference = computed(() => {
    const at = point.value;
    if (at === null) return undefined;
    return {
        getBoundingClientRect: () =>
            ({
                x: at.x,
                y: at.y,
                left: at.x,
                right: at.x,
                top: at.y,
                bottom: at.y,
                width: 0,
                height: 0,
                toJSON: () => ({}),
            }) as DOMRect,
    };
});

/** The rows the search keeps, by heading in the order the builder gave them. */
const groups = computed(() => {
    const words = query.value.trim().toLocaleLowerCase();
    const out: { heading: string | undefined; entries: WorkflowAddEntry[] }[] = [];
    for (const entry of props.entries) {
        const text = `${entry.label} ${entry.description ?? ''}`.toLocaleLowerCase();
        if (words !== '' && !text.includes(words)) continue;
        const last = out[out.length - 1];
        if (last !== undefined && last.heading === entry.group) last.entries.push(entry);
        else out.push({ heading: entry.group, entries: [entry] });
    }
    return out;
});

function onOpenAutoFocus(event: Event): void {
    event.preventDefault();
    const panel = event.target as HTMLElement | null;
    void nextTick(() =>
        panel
            ?.querySelector<HTMLInputElement>('input[type="search"]')
            ?.focus({ preventScroll: true }),
    );
}
function onCloseAutoFocus(event: Event): void {
    event.preventDefault();
    const focused = document.activeElement;
    if (
        focused instanceof HTMLElement &&
        focused !== document.body &&
        focused.isConnected &&
        focused.closest('[data-slot="menu-content"]') === null
    ) {
        return;
    }
    props.returnFocus()?.focus({ preventScroll: true });
}

/** The search field's keys: ArrowDown goes to the rows, Escape is the menu's, the rest its own. */
function onSearchKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') return;
    event.stopPropagation();
    if (event.key !== 'ArrowDown') return;
    event.preventDefault();
    const panel = (event.target as HTMLElement).closest('[data-slot="menu-content"]');
    panel
        ?.querySelector<HTMLElement>('[role="menuitem"]:not([data-disabled])')
        ?.focus({ preventScroll: true });
}

/**
 * The rows' keys, in the capture phase so the engine's own move never sees them: ArrowUp on the
 * first row shown goes back to the search field, where the engine would keep the focus put.
 */
function onRowsKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowUp' || event.altKey || event.ctrlKey || event.metaKey) return;
    const row = (event.target as HTMLElement).closest<HTMLElement>('[role="menuitem"]');
    const panel = row?.closest('[data-slot="menu-content"]');
    if (row === null || row === undefined || panel === null || panel === undefined) return;
    if (panel.querySelector('[role="menuitem"]:not([data-disabled])') !== row) return;
    event.preventDefault();
    event.stopPropagation();
    panel.querySelector<HTMLInputElement>('input[type="search"]')?.focus({ preventScroll: true });
}

function choose(entry: WorkflowAddEntry): void {
    holdFocusReturn(props.returnFocus());
    entry.handler();
}
</script>

<template>
    <MenuRoot v-model:open="open">
        <MenuContent
            :reference="reference"
            align="start"
            :aria-label="props.label"
            :aria-labelledby="undefined"
            class="w-72"
            data-testid="workflow-add-menu"
            @open-auto-focus="onOpenAutoFocus"
            @close-auto-focus="onCloseAutoFocus"
            @keydown.capture="onRowsKeydown"
        >
            <Input
                v-model="query"
                type="search"
                autocomplete="off"
                data-testid="workflow-add-search"
                :class="WORKFLOW_ADD_SEARCH"
                :aria-label="props.searchLabel"
                :placeholder="props.searchLabel"
                @keydown="onSearchKeydown"
            />
            <template v-for="(group, index) in groups" :key="group.heading ?? `$${index}`">
                <MenuLabel v-if="group.heading !== undefined" :class="menuLabelClass">{{
                    group.heading
                }}</MenuLabel>
                <MenuItem
                    v-for="entry in group.entries"
                    :key="entry.testid"
                    :data-testid="entry.testid"
                    :class="WORKFLOW_ADD_ROW"
                    @select="choose(entry)"
                >
                    <span>{{ entry.label }}</span>
                    <span v-if="entry.description !== undefined" :class="menuItemHintClass">{{
                        entry.description
                    }}</span>
                </MenuItem>
            </template>
            <p v-if="groups.length === 0" role="status" :class="WORKFLOW_ADD_EMPTY">
                {{ props.noMatch }}
            </p>
        </MenuContent>
    </MenuRoot>
</template>
