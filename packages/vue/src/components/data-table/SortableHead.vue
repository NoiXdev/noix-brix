<script setup lang="ts">
import { DATA_TABLE_LABELS, sortDirectionLabel, sortDirections } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { computed } from 'vue';
import { cn } from '../../lib/cn';
import {
    MenuContent,
    MenuGroup,
    MenuItem,
    MenuLabel,
    MenuRoot,
    MenuSeparator,
    MenuTrigger,
    menuLabelClass,
} from '../menu';
import { TableHead } from '../table';
import type { TableSort } from '@noix-dev/brix-core';
import type { CellPassThrough } from '../../lib/passThrough';
import type { SortableHeadProps } from './props';
import ColumnHint from './ColumnHint.vue';
import { HINT_COPY, HINT_GAP, HINT_LAYER, HINT_LAYERS, HINT_PLAIN } from './hintClasses';

/**
 * One column head. A plain column is a label; a sortable one is a button that fills the whole
 * cell (full width, the row's height and the cell's own padding), so the entire head is the
 * sort target and not just the text; a column with `sortChoices` opens a menu instead.
 *
 * The parent owns the sort state and decides the next step; this only signals intent. A column
 * with `sortChoices` names the exact sort instead, since one click cannot say which field and
 * which way.
 *
 * WHAT IT IS. A `TableHead` (`<th>`), so it belongs directly in a header `TableRow`. The
 * `sort` prop is the table's whole sort and the head reads only its own part of it: a plain
 * column is sorted when `sort.column` is its `key`, a `sortChoices` column when `sort.column` is
 * any of its choices' `column`. Without `sortable` or `sortChoices` it draws the label alone,
 * with no button and no `aria-sort`.
 *
 * EVENTS. `cycle(key)` carries the column's own `key` (never `sortKey`) and means "advance this
 * column": the caller answers with `nextSort(sort, key)` and writes the result back, handing on the
 * column's `sortFirst` as the fourth argument where it has one. `choose(sort)`
 * carries the exact sort the menu picked, or `null` for "clear sort", and is written back as it
 * is. Nothing here keeps state, so a caller that never writes back sees a head that never moves.
 *
 * WHAT THE CALLER OWES. A header row inside a `Table`; the sort state; wording only if it
 * wants other than the contract's (the labels above are read through the family's reader, which
 * falls back to the English defaults with no provider). The head carries `px-0` when sortable,
 * because the button supplies the padding; a table that pads its first and last head by a selector
 * (`DataTable`'s flush mode does) must account for that. The `data-testid`s
 * (`sortable-head-button`, `-indicator`, `-menu`, `-choice-…`) are kept as written.
 *
 * The direction marks (▲ ▼ ↕ in the head, ↑ ↓ in the menu) are characters, `aria-hidden`: the
 * state they show is carried by `aria-sort` on the head. They are not glyph slots, for the
 * reason `RowActions` gives its kebab: the package has no drawing of its own for them and a
 * character is faithful. The menu's wording comes from the label contract (`tableSortBy`,
 * `tableSortAscending`, `tableSortDescending`, `tableSortClear`); a column's `sortLabels` replace the two directions'.
 *
 * Focus is an inset ring, which deviates from the recipe's gap, and the number is 4px on one
 * axis. An outset ring is `ring-2` outside `ring-offset-2`, so it asks for 4px on every side.
 * The button fills its whole cell, and the table's own box is `overflow-x-auto`
 * (`table/Table.vue`), which clips that 4px on the inline axis at the first and last column.
 * The vertical axis is already paid for — the same box carries `py-1 -my-1` — so an outset ring
 * here would be drawn on two sides out of four, which is not an indicator. The fourth kind of
 * `ring-inset` site in CLAUDE.md's control-state recipe.
 *
 * A HINT. A column with `hint` draws an info button beside its label (`ColumnHint`, issue #267's
 * approved page), in a plain head as a run of the label and the button, and in a sortable head
 * over the sort button: the head is then two layers in one grid cell, the sort button, which still
 * fills the cell and keeps a gap the button's width between its label and its mark, and a layer
 * over it that repeats the label, the chosen sort and the mark invisibly, so that the button lands
 * in the gap. Only the button takes the pointer in that layer, so the rest of the cell still sorts,
 * and the sort button is not described by the hint. The order is the label, the button and the
 * mark in an end-aligned column too, so the mark stays at the cell's edge. A column without `hint`
 * draws exactly what it drew before.
 */
const props = withDefaults(defineProps<SortableHeadProps & /* @vue-ignore */ CellPassThrough>(), {
    clearable: true,
});

const emit = defineEmits<{
    /** "Advance this column": carries the column's own `key`, never its `sortKey`. */
    (e: 'cycle', key: string): void;
    /** The exact sort a menu entry picked, or `null` for "clear sort". */
    (e: 'choose', sort: TableSort): void;
}>();

const labels = useFamilyLabels(DATA_TABLE_LABELS);

const choices = computed(() => props.column.sortChoices ?? []);
const hasMenu = computed(() => choices.value.length > 0);

// Which of the choices is the active sort, for the menu column; the plain column's own key
// otherwise.
const activeChoice = computed(() =>
    hasMenu.value ? choices.value.find((c) => c.column === props.sort?.column) : undefined,
);

const direction = computed<'asc' | 'desc' | 'none'>(() => {
    if (!props.sort) {
        return 'none';
    }
    const mine = hasMenu.value
        ? activeChoice.value !== undefined
        : props.sort.column === props.column.key;
    return mine ? props.sort.direction : 'none';
});

const ariaSort = computed(() =>
    direction.value === 'asc' ? 'ascending' : direction.value === 'desc' ? 'descending' : 'none',
);

const indicator = computed(() =>
    direction.value === 'asc' ? '▲' : direction.value === 'desc' ? '▼' : '↕',
);

const isSortable = computed(() => props.column.sortable === true || hasMenu.value);

/** The words an entry writes for its direction: the column's own, else the contract's. */
function directionWords(column: string, dir: 'asc' | 'desc'): string {
    return (
        sortDirectionLabel(column, dir, props.columns ?? [], props.column) ??
        (dir === 'asc' ? labels.value.tableSortAscending : labels.value.tableSortDescending)
    );
}

function isActive(column: string, dir: 'asc' | 'desc'): boolean {
    return props.sort?.column === column && props.sort.direction === dir;
}

/**
 * The column's `width` and `minWidth` as inline style: a caller's length is data, so it cannot be
 * a compiled utility. A truncated column with no `width` takes the room the others leave.
 */
const headStyle = computed(() => {
    const width = props.column.width ?? (props.column.truncate === true ? '100%' : undefined);
    return {
        ...(width === undefined ? {} : { width }),
        ...(props.column.minWidth === undefined ? {} : { minWidth: props.column.minWidth }),
    };
});

const BUTTON =
    'hover:bg-muted/50 hover:text-foreground focus-visible:ring-ring flex h-8 w-full items-center gap-1 rounded-sm px-2.5 uppercase transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset';
</script>

<template>
    <TableHead
        :class="
            cn(
                column.align === 'right' && 'text-right',
                isSortable && 'px-0',
                column.class,
                column.headClass,
            )
        "
        :style="headStyle"
        :aria-sort="isSortable ? ariaSort : undefined"
    >
        <MenuRoot v-if="hasMenu">
            <div v-if="column.hint" :class="HINT_LAYERS">
                <MenuTrigger as-child>
                    <button
                        type="button"
                        data-slot="data-table-sort"
                        data-testid="sortable-head-button"
                        :class="
                            cn(
                                BUTTON,
                                column.align === 'right' ? 'justify-end' : 'justify-start',
                                direction !== 'none' && 'text-foreground',
                            )
                        "
                    >
                        <span>{{ column.label }}</span>
                        <span
                            v-if="activeChoice"
                            data-testid="sortable-head-choice"
                            class="font-semibold normal-case"
                            >· {{ activeChoice.label }}</span
                        >
                        <span
                            data-slot="data-table-hint-gap"
                            aria-hidden="true"
                            :class="HINT_GAP"
                        />
                        <span
                            data-testid="sortable-head-indicator"
                            :data-direction="direction"
                            aria-hidden="true"
                            :class="
                                cn('text-[8px] leading-none', direction === 'none' && 'opacity-40')
                            "
                            >{{ indicator }}</span
                        >
                    </button>
                </MenuTrigger>
                <span
                    data-slot="data-table-hint-layer"
                    :class="
                        cn(HINT_LAYER, column.align === 'right' ? 'justify-end' : 'justify-start')
                    "
                >
                    <span aria-hidden="true" :class="HINT_COPY">{{ column.label }}</span>
                    <span
                        v-if="activeChoice"
                        aria-hidden="true"
                        :class="cn(HINT_COPY, 'font-semibold normal-case')"
                        >· {{ activeChoice.label }}</span
                    >
                    <ColumnHint :label="column.label" :hint="column.hint" />
                    <span aria-hidden="true" :class="cn(HINT_COPY, 'text-[8px] leading-none')">{{
                        indicator
                    }}</span>
                </span>
            </div>
            <MenuTrigger v-else as-child>
                <button
                    type="button"
                    data-slot="data-table-sort"
                    data-testid="sortable-head-button"
                    :class="
                        cn(
                            BUTTON,
                            column.align === 'right' ? 'justify-end' : 'justify-start',
                            direction !== 'none' && 'text-foreground',
                        )
                    "
                >
                    <span>{{ column.label }}</span>
                    <span
                        v-if="activeChoice"
                        data-testid="sortable-head-choice"
                        class="font-semibold normal-case"
                        >· {{ activeChoice.label }}</span
                    >
                    <span
                        data-testid="sortable-head-indicator"
                        :data-direction="direction"
                        aria-hidden="true"
                        :class="cn('text-[8px] leading-none', direction === 'none' && 'opacity-40')"
                        >{{ indicator }}</span
                    >
                </button>
            </MenuTrigger>
            <MenuContent align="start" class="min-w-52" data-testid="sortable-head-menu">
                <MenuGroup>
                    <MenuLabel :class="menuLabelClass">{{ labels.tableSortBy }}</MenuLabel>
                    <template v-for="choice in choices" :key="choice.column">
                        <MenuItem
                            v-for="dir in sortDirections(choice.column, columns ?? [], column)"
                            :key="dir"
                            :data-testid="`sortable-head-choice-${choice.column}-${dir}`"
                            :data-active="isActive(choice.column, dir) || undefined"
                            :class="
                                isActive(choice.column, dir) && 'text-primary-on-wash font-bold'
                            "
                            @select="emit('choose', { column: choice.column, direction: dir })"
                        >
                            <span>{{ choice.label }} {{ directionWords(choice.column, dir) }}</span>
                            <span aria-hidden="true">{{ dir === 'asc' ? '↑' : '↓' }}</span>
                        </MenuItem>
                    </template>
                </MenuGroup>
                <template v-if="clearable">
                    <MenuSeparator />
                    <MenuItem
                        data-testid="sortable-head-choice-none"
                        :disabled="!activeChoice"
                        @select="emit('choose', null)"
                    >
                        {{ labels.tableSortClear }}
                    </MenuItem>
                </template>
            </MenuContent>
        </MenuRoot>
        <div v-else-if="column.sortable && column.hint" :class="HINT_LAYERS">
            <button
                type="button"
                data-slot="data-table-sort"
                data-testid="sortable-head-button"
                :class="
                    cn(
                        BUTTON,
                        column.align === 'right' ? 'justify-end' : 'justify-start',
                        direction !== 'none' && 'text-foreground',
                    )
                "
                @click="emit('cycle', column.key)"
            >
                <span>{{ column.label }}</span>
                <span data-slot="data-table-hint-gap" aria-hidden="true" :class="HINT_GAP" />
                <span
                    data-testid="sortable-head-indicator"
                    :data-direction="direction"
                    aria-hidden="true"
                    :class="cn('text-[8px] leading-none', direction === 'none' && 'opacity-40')"
                    >{{ indicator }}</span
                >
            </button>
            <span
                data-slot="data-table-hint-layer"
                :class="cn(HINT_LAYER, column.align === 'right' ? 'justify-end' : 'justify-start')"
            >
                <span aria-hidden="true" :class="HINT_COPY">{{ column.label }}</span>
                <ColumnHint :label="column.label" :hint="column.hint" />
                <span aria-hidden="true" :class="cn(HINT_COPY, 'text-[8px] leading-none')">{{
                    indicator
                }}</span>
            </span>
        </div>
        <button
            v-else-if="column.sortable"
            type="button"
            data-slot="data-table-sort"
            data-testid="sortable-head-button"
            :class="
                cn(
                    BUTTON,
                    column.align === 'right' ? 'justify-end' : 'justify-start',
                    direction !== 'none' && 'text-foreground',
                )
            "
            @click="emit('cycle', column.key)"
        >
            <span>{{ column.label }}</span>
            <span
                data-testid="sortable-head-indicator"
                :data-direction="direction"
                aria-hidden="true"
                :class="cn('text-[8px] leading-none', direction === 'none' && 'opacity-40')"
                >{{ indicator }}</span
            >
        </button>
        <span v-else-if="column.hint" :class="HINT_PLAIN"
            >{{ column.label }}<ColumnHint :label="column.label" :hint="column.hint"
        /></span>
        <template v-else>{{ column.label }}</template>
    </TableHead>
</template>
