<script setup lang="ts">
import { formatLabel, movePanelFocus, type DataTableColumn } from '@noix-dev/brix-core';
import { useUiLabels } from '../../labels';
import { computed, ref, useId, watch } from 'vue';
import { cn } from '../../lib/cn';
import { buttonVariants } from '../button';
import { Checkbox } from '../checkbox';
import { ChevronDownIcon, Columns3Icon, SearchIcon } from '../icon';
import { PopoverPanel } from '../popover-panel';

/**
 * The control that hides and shows a table's columns: a trigger, and a panel of checkboxes
 * with a search field, a show-all and a reset.
 *
 * WHAT THE CALLER OWES. It is a toolbar control and goes anywhere outside the table; it needs
 * no `Table` around it and reads nothing from one. `columns` is the full list and `visibleKeys`
 * the keys currently shown, both the caller's. `update:visibleKeys` carries the new keys in
 * column-definition order, with every `alwaysVisible` key that was present kept; `reset` carries
 * nothing and asks the caller to restore its defaults, which is `defaultVisibleKeys(columns)`
 * unless the caller keeps a preference of its own. The menu hides nothing itself: the table
 * draws only the columns whose key is in `visibleKeys`, and that filter is the table's (a
 * hand-built one applies it as `DataTable` does, keeping `alwaysVisible` columns regardless).
 *
 * THE PANEL is the `PopoverPanel` shell, named by its trigger (so the trigger's text, the
 * contract's `tableColumns`, is the panel's name). The shell supplies dismissal on an outside
 * press, Escape with focus back on the trigger, and the portal; it supplies no focus trap, so
 * Tab here closes the panel rather than leave focus in a portal at the end of the document.
 * Focus goes to the search field when the panel opens.
 *
 * THE ARROWS ARE WHAT PAY FOR THAT TAB-CLOSE. Tab fires for Shift+Tab too, so both directions
 * dismiss, which leaves ArrowDown and ArrowUp as the only keys that reach a checkbox, show-all
 * or reset from the search field. `movePanelFocus` is shared with `FilterCheckMenu`, which
 * takes the same bargain, and carries the reason it wraps.
 *
 * ALWAYS-VISIBLE columns are never offered for toggling, and a column that is the last visible
 * toggleable one cannot be unchecked, so the table never ends up with nothing to show through
 * this control. The reason is on the row twice: as a tooltip, and as text a reader who never
 * hovers can reach (`aria-describedby`).
 *
 * WORDING comes from the label contract: `tableColumns`, `tableColumnsShowAll`,
 * `tableColumnsKeepOne`, `tableColumnHiddenByDefault`, `tableColumnOff`, plus the shared
 * `search`, `searchIn`, `noMatches` and `reset`.
 *
 * THE GLYPHS are slots (ADR 0013): `columns-icon` and `chevron-icon` on the trigger, and
 * `search-icon` in the panel.
 */
const props = withDefaults(
    defineProps<{
        /** Every column of the table; an `alwaysVisible` one is not offered. */
        columns: DataTableColumn[];
        /** The keys of the columns currently shown. Owned by the caller. */
        visibleKeys: string[];
        /**
         * Keeps the order of `visibleKeys`: a column turned off leaves its place, a column turned
         * on and every column "Show all" adds are appended at the end (those in definition
         * order). Off, the keys are emitted in definition order, as always.
         */
        keepOrder?: boolean;
    }>(),
    { keepOrder: false },
);

const emit = defineEmits<{
    /**
     * Called with the new keys after a toggle or a show-all: in column-definition order, or with
     * `keepOrder` in the order `visibleKeys` gives.
     */
    (e: 'update:visibleKeys', keys: string[]): void;
    /** Called with nothing when the reset button is pressed. */
    (e: 'reset'): void;
}>();

defineSlots<{
    /** The trigger's leading glyph. Defaults to three columns in a box. */
    'columns-icon'?: () => unknown;
    /** The trigger's trailing glyph. Defaults to a chevron pointing down. */
    'chevron-icon'?: () => unknown;
    /** The search field's glyph. Defaults to a magnifier. */
    'search-icon'?: () => unknown;
}>();

const labels = useUiLabels();
const hintId = useId();

const open = ref(false);
const term = ref('');
const panelEl = ref<HTMLElement | null>(null);
const searchEl = ref<HTMLInputElement | null>(null);

// Always-visible columns (e.g. the actions column) are never offered for toggling.
const toggleable = computed(() => props.columns.filter((c) => !c.alwaysVisible));
const visibleSet = computed(() => new Set(props.visibleKeys));
const visibleToggleableCount = computed(
    () => toggleable.value.filter((c) => visibleSet.value.has(c.key)).length,
);

const filtered = computed(() => {
    const needle = term.value.trim().toLowerCase();
    if (needle === '') {
        return toggleable.value;
    }
    return toggleable.value.filter((c) => c.label.toLowerCase().includes(needle));
});

function isChecked(column: DataTableColumn): boolean {
    return visibleSet.value.has(column.key);
}

// The last visible toggleable column stays checked so the table never ends up empty.
function isLocked(column: DataTableColumn): boolean {
    return isChecked(column) && visibleToggleableCount.value <= 1;
}

// Keys are emitted in column-definition order; always-visible keys already present are kept.
function emitKeys(isOn: (column: DataTableColumn) => boolean): void {
    emit(
        'update:visibleKeys',
        props.columns.filter((c) => isOn(c)).map((c) => c.key),
    );
}

// With `keepOrder` the given keys keep their places and the new ones go at the end.
function appendKeys(added: DataTableColumn[]): void {
    emit('update:visibleKeys', [
        ...props.visibleKeys,
        ...added.filter((c) => !visibleSet.value.has(c.key)).map((c) => c.key),
    ]);
}

function toggle(column: DataTableColumn, checked: boolean): void {
    if (!checked && isLocked(column)) {
        return;
    }
    if (props.keepOrder) {
        if (checked) {
            appendKeys([column]);
        } else {
            emit(
                'update:visibleKeys',
                props.visibleKeys.filter((key) => key !== column.key),
            );
        }
        return;
    }
    emitKeys((c) => (c.key === column.key ? checked : visibleSet.value.has(c.key)));
}

function showAll(): void {
    if (props.keepOrder) {
        appendKeys(toggleable.value);
        return;
    }
    emitKeys((c) => (c.alwaysVisible ? visibleSet.value.has(c.key) : true));
}

// The query belongs to one opening, not to the menu: reopened on a stale query it would show a
// few columns and no sign of why.
watch(open, (isOpen) => {
    if (!isOpen) {
        term.value = '';
    }
});

// The shell would focus the panel's first tabbable element, which is the search field only by
// the accident of its position. Say so.
function onOpenAutoFocus(event: Event): void {
    event.preventDefault();
    searchEl.value?.focus();
}

// In DOM order, so the arrows walk the panel top to bottom: search, checkboxes, show-all, reset.
function moveFocus(delta: number): void {
    movePanelFocus(panelEl.value, delta);
}
</script>

<template>
    <PopoverPanel v-model:open="open" @open-auto-focus="onOpenAutoFocus">
        <template #trigger>
            <button
                type="button"
                data-testid="column-menu-trigger"
                :class="cn(buttonVariants({ variant: 'outline', size: 'sm' }))"
            >
                <slot name="columns-icon"><Columns3Icon /></slot>
                <span>{{ labels.tableColumns }}</span>
                <slot name="chevron-icon"><ChevronDownIcon class="text-muted-foreground" /></slot>
            </button>
        </template>

        <template #panel>
            <div
                ref="panelEl"
                data-testid="column-menu-panel"
                class="w-64 max-w-full"
                @keydown.down.prevent="moveFocus(1)"
                @keydown.up.prevent="moveFocus(-1)"
                @keydown.tab="open = false"
            >
                <!-- The field's own focus indication, on the wrapper because the input draws no
                     edge of its own: `focus-within:`, inset, as `IconPicker`'s search field has
                     it. Inset for the recipe's third reason — the panel is `overflow-y-auto`, and
                     a scrolling axis clips the other one too, so the 4px an outset ring and its
                     gap need are not there. `--ring` over `--popover` measures 9.34 12.11 9.65
                     6.46 3.28 7.51 in the six theme/mode pairs, every one over 3:1. -->
                <div
                    class="border-border focus-within:ring-ring -mx-2 -mt-2 flex items-center gap-2 border-b px-2.5 py-1.5 focus-within:ring-2 focus-within:ring-inset"
                >
                    <slot name="search-icon"
                        ><SearchIcon class="text-muted-foreground size-3.5 shrink-0"
                    /></slot>
                    <input
                        ref="searchEl"
                        v-model="term"
                        type="text"
                        data-testid="column-menu-search"
                        :placeholder="labels.search"
                        :aria-label="formatLabel(labels.searchIn, { label: labels.tableColumns })"
                        class="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-sm outline-none"
                    />
                </div>

                <ul class="max-h-64 overflow-auto pt-1">
                    <li v-for="column in filtered" :key="column.key">
                        <label
                            :title="isLocked(column) ? labels.tableColumnsKeepOne : undefined"
                            :class="
                                cn(
                                    'hover:bg-muted flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm',
                                    isLocked(column) && 'cursor-not-allowed',
                                )
                            "
                        >
                            <Checkbox
                                class="size-4 rounded"
                                :data-testid="`column-menu-option-${column.key}`"
                                :aria-describedby="isLocked(column) ? hintId : undefined"
                                :model-value="isChecked(column)"
                                :disabled="isLocked(column)"
                                @update:model-value="(checked) => toggle(column, checked)"
                            />
                            <span class="min-w-0 flex-1 truncate">{{ column.label }}</span>
                            <span
                                v-if="column.defaultVisible === false"
                                :data-testid="`column-menu-tag-off-${column.key}`"
                                :title="labels.tableColumnHiddenByDefault"
                                class="bg-muted text-muted-foreground shrink-0 rounded px-1 text-[10px] leading-4 font-medium uppercase"
                                >{{ labels.tableColumnOff }}</span
                            >
                        </label>
                    </li>
                    <li
                        v-if="filtered.length === 0"
                        data-testid="column-menu-empty"
                        class="text-muted-foreground px-2 py-1.5 text-xs"
                    >
                        {{ labels.noMatches }}
                    </li>
                </ul>
                <!-- The reason a locked row cannot be unchecked, for a reader who never hovers. -->
                <span v-if="visibleToggleableCount <= 1" :id="hintId" class="sr-only">{{
                    labels.tableColumnsKeepOne
                }}</span>

                <div
                    class="border-border -mx-2 -mb-2 mt-1 flex items-center justify-between gap-2 border-t px-2.5 py-1.5 text-xs"
                >
                    <button
                        type="button"
                        data-testid="column-menu-show-all"
                        class="text-primary-on-wash focus-visible:ring-ring focus-visible:ring-offset-background rounded font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2"
                        @click="showAll"
                    >
                        {{ labels.tableColumnsShowAll }}
                    </button>
                    <button
                        type="button"
                        data-testid="column-menu-reset"
                        class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background rounded outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2"
                        @click="emit('reset')"
                    >
                        {{ labels.reset }}
                    </button>
                </div>
            </div>
        </template>
    </PopoverPanel>
</template>
