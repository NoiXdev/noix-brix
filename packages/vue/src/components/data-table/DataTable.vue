<script setup lang="ts" generic="T">
import { useUiLabels } from '../../labels';
import {
    computed,
    type FunctionalComponent,
    h,
    nextTick,
    ref,
    useAttrs,
    useId,
    watch,
    withKeys,
} from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { Checkbox } from '../checkbox';
import {
    Table,
    TableBody,
    TableCell,
    TableEmpty,
    TableHead,
    TableHeader,
    TableRow,
} from '../table';
import ColumnMenu from './ColumnMenu.vue';
import ExpandCaret from './ExpandCaret.vue';
import {
    defaultVisibleKeys,
    headSelection,
    isRowActivationTarget,
    nextSort,
    rowKeyAction,
    rowPanelId,
    withPageSelected,
    withRowSelected,
    type DataTableColumn,
    type SelectionKey,
    type TableSort,
} from '@noix-dev/brix-core';
import {
    PINNED_CELL,
    PINNED_CELL_HOVER_WASH,
    PINNED_CELL_SELECTED_WASH,
    PINNED_CELL_WASH,
} from './pinned';
import SortableHead from './SortableHead.vue';
import TableLoadingRow from './TableLoadingRow.vue';
import TableProgressRow from './TableProgressRow.vue';

// The attributes are bound by hand: the table's own Escape handler goes behind a consumer's.
defineOptions({ inheritAttrs: false });

/**
 * A table that sorts, hides and shows columns, activates rows, picks rows, opens a panel under
 * a row, folds rows under group headers, and pins a trailing actions cell against the right edge
 * while wide columns scroll. It composes the `table` primitives, `Checkbox` and the parts
 * published beside it (`SortableHead`, `ExpandCaret`, `ColumnMenu`, `TableLoadingRow`,
 * `TableProgressRow`, `nextSort`, `isRowActivationTarget`, the selection arithmetic and the
 * pinned-cell strings), keeps nothing private beneath them, and draws nothing they already draw:
 * the empty and the first-load state are `TableEmpty`, and `aria-busy` is the `Table`'s own.
 *
 * The parts are published by ADR 0022.
 *
 * ROWS FROM THE KEYBOARD. With `rowActivatable` the body rows are focusable with ONE tab stop
 * for the table: the row that last held focus, else the first drawn body row. A table with no
 * drawn body row (empty, or every group folded) has no stop. With focus on a row itself,
 * `ArrowDown` and `ArrowUp` move to the next and the previous body row and stay at the ends,
 * `Home` and `End` go to the first and the last, and `Enter` emits `rowActivate` with that row.
 * `Space` does nothing; a key held with Alt, Control, Meta or Shift is ignored, and so is an
 * `Enter` that is an auto-repeat. The row acts only when the key was pressed on the row itself
 * (`rowKeyAction`): a key inside a link, a button, the selection box, a field or the actions cell
 * belongs to that control. Group headings, expanded panels and progress rows are not stops. The
 * row draws the inset focus ring. Without `rowActivatable` no row has a `tabindex`, a key
 * handler's effect or a ring. No role is added: this is not a grid.
 *
 * WHERE FOCUS GOES. If the row that holds focus, an element in it, or a menu opened from it
 * leaves the drawn rows (removed, filtered out, paged away, in a folded group), focus moves to
 * the row now at that position, else the last row, and that row holds the stop. A table that did
 * not hold focus never takes it, and with no row left focus is left alone. A row that only moves
 * (a sort) keeps its focus. A row that moves to another group, and focus inside an expanded panel
 * whose row leaves, are not followed: focus falls to the document.
 *
 * WHAT THE CALLER OWNS. Everything that changes is the caller's: `visibleKeys`, `sort`,
 * `expandedKeys`, `collapsedGroups` and `selectedKeys` come in as props and go out as `update:*`
 * events; the table asks for a change and draws what it is given back.
 *
 * SELECTION. Binding `selectedKeys` is the column's switch: bound, `[]` included, a box leads
 * every row and one leads the head; unbound, the table draws, spans and emits exactly what it
 * did without it, which is why the prop has no default. The header box works on the PAGE KEYS,
 * the keys of the rows that are drawn (a row under a folded group is not) and that `selectable`
 * allows. Every other key in the list — another page's, a folded row's, a refused row's — is
 * never added and never removed: the table cannot see that row, so it does not decide about it.
 * A refused row whose key is in the list draws its box checked and disabled, because the list
 * says it is chosen and the table does not contradict what it was given. The arithmetic is
 * `selection.ts`, published, so a table built by hand picks by the same rules.
 *
 * EVERY COLUMN HIDDEN. `visibleKeys` is the caller's, so it can name nothing that exists (a
 * stored preference outliving a column). The column menu never offers that state, but the
 * prop can still be there, and rows with no cells would collapse the table to nothing with no
 * way to say why. Instead the table keeps its head, its toolbar and its column menu, and
 * draws the empty state across what is left — so the way back is still on screen.
 *
 * WORDING comes from the label contract (`tableEmpty`, `tableLoading`, `tableExpandRow`,
 * `tableCollapseRow`, `tableExpandGroup`, `tableCollapseGroup`, `tableActions`, `tableSelectRow`,
 * `tableSelectAllRows`, and the column menu's and the sort menu's). `emptyText` and
 * `loadingText` beat it for one call site. The boxes' checked state is their own
 * `aria-checked`, so one name per box is enough.
 *
 * THE GLYPHS are slots (ADR 0013): `expand-icon` for every row caret and group caret, and
 * `columns-icon`, `chevron-icon` and `search-icon` for the column menu.
 *
 * @slot cell:<key> { row: T } - The body of the cell in the column with that key. A key without
 * one draws an empty cell.
 */
const props = withDefaults(
    defineProps<{
        /**
         * Every column the table knows, in order: its key, label, alignment and whether it sorts.
         */
        columns: DataTableColumn[];
        /** The rows of the current page, in the order they are drawn. */
        rows: T[];
        /** Gives each row its stable key, used for expansion, selection and the panel ids. */
        rowKey: (row: T) => string | number;
        /**
         * The keys of the columns that are shown. Owned by the caller; the column menu asks for a
         * change.
         */
        visibleKeys: string[];
        /** The sort in force: a column and a direction, or `null` for none. Owned by the caller. */
        sort: TableSort;
        /**
         * The caller is fetching: a spinner on the first load, a progress bar over rows already
         * shown.
         */
        loading?: boolean;
        // Announced while loading, on the first-load spinner and as the reload bar's label.
        // Defaults to the contract's `tableLoading`.
        loadingText?: string;
        // Said when there is nothing to show. Defaults to the contract's `tableEmpty`.
        emptyText?: string;
        // When true, a click on a row's data cells emits `rowActivate` and rows show a
        // pointer cursor; what that means — opening the record, expanding the row — is the
        // caller's to decide. Clicks on genuine controls (links, the kebab + its menu, form
        // fields), on the trailing actions cell and inside an expanded panel keep their own
        // behaviour.
        // A press that ends a text selection inside the row does not activate it.
        // The rows are also reachable and openable from the keyboard: ONE tab stop for the
        // table (the row that last held focus, else the first drawn row), `ArrowDown` and
        // `ArrowUp` between body rows (stopping at the ends), `Home` and `End`, and `Enter` to
        // emit `rowActivate`; `Space` does nothing, and a key held with Alt, Control, Meta or
        // Shift is ignored. A key pressed inside a control in the row belongs to that control.
        // Group headings, panels and progress rows are not stops.
        rowActivatable?: boolean;
        // Row keys whose `expanded` slot is rendered. Owned by the caller, like
        // `visibleKeys`: the table asks for a change and renders what it is given back.
        // A key for a row that is not on this page is kept as it is, so paging away and
        // back does not quietly discard it.
        expandedKeys?: (string | number)[];
        // The table runs to its container's edges: the toolbar keeps the container's gutter,
        // while the rows and the pinned actions cell reach the edge, under a line, and the
        // actions cell stays pinned to the right edge while wide columns scroll sideways.
        flush?: boolean;
        // Folds each run of rows with the same key under one header row (the `group` slot).
        // The caller orders the rows so a group is one run; the table draws what it gets.
        groupKey?: (row: T) => string | number;
        // Group keys whose rows are hidden under their header. Owned by the caller, like
        // `expandedKeys`.
        collapsedGroups?: (string | number)[];
        // Row keys that are chosen. Owned by the caller, like `expandedKeys`, with one
        // difference: binding it at all is what draws the box column, so it has no default and
        // an absent prop stays `undefined`.
        selectedKeys?: (string | number)[];
        // Whether a row may be picked. Unset, every row may. A refused row draws a disabled box.
        selectable?: (row: T) => boolean;
    }>(),
    {
        loading: false,
        loadingText: undefined,
        emptyText: undefined,
        rowActivatable: false,
        expandedKeys: () => [],
        flush: false,
        groupKey: undefined,
        collapsedGroups: () => [],
        // No default: `undefined` is the switch that leaves the box column out.
        selectedKeys: undefined,
        selectable: undefined,
    },
);

const emit = defineEmits<{
    /** Asked for with the new keys, after a toggle, a show-all or a reset in the column menu. */
    (e: 'update:visibleKeys', keys: string[]): void;
    /** Asked for with the next sort, after a press on a head or a pick in a head's menu. */
    (e: 'update:sort', sort: TableSort): void;
    /**
     * A press on a row's data cells, or Enter on the row itself, with that row; only when
     * `rowActivatable` is set.
     */
    (e: 'rowActivate', row: T): void;
    /** Asked for with the new keys, after a caret or Escape opens or closes a row's panel. */
    (e: 'update:expandedKeys', keys: (string | number)[]): void;
    /** Asked for with the new keys, after a group header is folded or unfolded. */
    (e: 'update:collapsedGroups', keys: (string | number)[]): void;
    /** Asked for with the new keys, after a row's box or the header box is pressed. */
    (e: 'update:selectedKeys', keys: (string | number)[]): void;
}>();

// One `cell:<key>` slot per column renders that column's cell body; `actions` renders the
// trailing per-row actions cell (not a DataTableColumn, so the ColumnMenu never lists it).
// `toolbar` lets the caller own the toolbar row (its filters etc.) and place the table's
// column menu in it via the `columnMenu` component; unused, the control renders alone,
// right-aligned.
// `expanded` renders a full-width panel under its row; providing it is what turns the
// whole feature on, including the leading caret column.
const slots = defineSlots<
    {
        /**
         * The trailing per-row actions cell. Given, the column is drawn; the column menu never
         * lists it.
         */
        actions?(props: { row: T }): unknown;
        /**
         * The caller's toolbar row (its filters etc.), given the table's column menu to place in
         * it. Not given, the menu is drawn alone, right-aligned.
         */
        toolbar?(props: { columnMenu: FunctionalComponent }): unknown;
        /**
         * A full-width panel under its row. Given, it turns the whole feature on, including the
         * leading caret column.
         */
        expanded?(props: { row: T }): unknown;
        // A LINK, A FIELD OR A LABEL IN HERE KEEPS ITS OWN CLICK; A BUTTON DOES NOT. The whole
        // header toggles the group, and `onGroupClick` excludes `a, input, select, textarea, label`
        // from that — deliberately not `button`, because the group's own caret is a button with no
        // click of its own and folds the group by bubbling into this handler. So a consumer's
        // action button placed here fires its own handler AND folds the group.

        /**
         * The header row of one group, given its key, its rows and whether it is folded. A press on
         * it folds or unfolds the group; a link, a field or a label inside keeps its own click, but
         * a button also folds the group, so put such an action in the row's `actions` cell.
         */
        group?(props: { groupKey: string | number; rows: T[]; collapsed: boolean }): unknown;
        /** The glyph of every row caret and group caret. Defaults to a chevron. */
        'expand-icon'?(): unknown;
        /** The column menu trigger's leading glyph. */
        'columns-icon'?(): unknown;
        /** The column menu trigger's trailing glyph. */
        'chevron-icon'?(): unknown;
        /** The column menu's search glyph. */
        'search-icon'?(): unknown;
    } & {
        [K in `cell:${string}`]?: (props: { row: T }) => unknown;
    }
>();

const labels = useUiLabels();
const loadingLabel = computed(() => props.loadingText ?? labels.value.tableLoading);
const emptyLabel = computed(() => props.emptyText ?? labels.value.tableEmpty);

const hasActions = computed(() => slots.actions !== undefined);
const hasExpansion = computed(() => slots.expanded !== undefined);
// Bound at all, `[]` included: the switch for the box column.
const hasSelection = computed(() => props.selectedKeys !== undefined);

const expanded = computed(() => new Set(props.expandedKeys));

function isExpanded(row: T): boolean {
    return expanded.value.has(props.rowKey(row));
}

// One scope per table instance, so the same key in two tables does not share a panel id. Vue
// counts these per application: two separately mounted applications on one page need an
// `app.config.idPrefix` each, or their scopes are equal.
const tableScope = useId();

// Stable per row, so the caret can point at the panel it opens.
function panelId(row: T): string {
    return rowPanelId(tableScope, props.rowKey(row));
}

function toggleRow(row: T): void {
    const key = props.rowKey(row);
    emit(
        'update:expandedKeys',
        isExpanded(row)
            ? props.expandedKeys.filter((k) => k !== key)
            : [...props.expandedKeys, key],
    );
}

// The rows as the body draws them: one section per group, or a single headless section
// holding every row when the table does not group.
const sections = computed<{ key: string | number | null; rows: T[] }[]>(() => {
    const groupKey = props.groupKey;
    if (groupKey === undefined) {
        return [{ key: null, rows: props.rows }];
    }
    const out: { key: string | number; rows: T[] }[] = [];
    for (const row of props.rows) {
        const key = groupKey(row);
        const last = out.at(-1);
        if (last !== undefined && last.key === key) {
            last.rows.push(row);
        } else {
            out.push({ key, rows: [row] });
        }
    }
    return out;
});

const collapsed = computed(() => new Set(props.collapsedGroups));

function toggleGroup(key: string | number): void {
    emit(
        'update:collapsedGroups',
        collapsed.value.has(key)
            ? props.collapsedGroups.filter((k) => k !== key)
            : [...props.collapsedGroups, key],
    );
}

// The whole header toggles its group, except the controls inside it (a link to the
// group's record keeps its own click).
function onGroupClick(event: MouseEvent, key: string | number): void {
    const target = event.target;
    if (target instanceof Element && target.closest('a, input, select, textarea, label')) {
        return;
    }
    toggleGroup(key);
}

const attrs = useAttrs();

// Escape closes what is open, from anywhere in the table — including from inside a panel,
// which is where focus usually is by then. Silent when nothing is open, so the key stays
// available to whatever encloses the table — and, on the path where it is NOT silent, it stops
// there: a table inside a Dialog otherwise collapsed its rows and closed the dialog on one
// key. The two halves are the same rule, which is that one Escape does one thing.
function onEscape(event: KeyboardEvent): void {
    if (!hasExpansion.value || props.expandedKeys.length === 0) {
        return;
    }
    emit('update:expandedKeys', []);
    event.stopPropagation();
}

const ownKeydown = withKeys(onEscape, ['escape']) as Listener;

// Visibility is presentational only: hidden columns are simply not rendered.
const visibleColumns = computed(() => {
    const visible = new Set(props.visibleKeys);
    return props.columns.filter((c) => c.alwaysVisible === true || visible.has(c.key));
});

// A `colspan` of 0 is read as 1 by the browser; say 1, so the number the table states is the
// number it means when no column is left.
const colspan = computed(() =>
    Math.max(
        1,
        visibleColumns.value.length +
            (hasActions.value ? 1 : 0) +
            (hasExpansion.value ? 1 : 0) +
            (hasSelection.value ? 1 : 0),
    ),
);

// No column to draw means no row to draw: a row of no cells is nothing, not a record.
const showsRows = computed(() => props.rows.length > 0 && visibleColumns.value.length > 0);

const chosen = computed(() => new Set(props.selectedKeys));

function isChosen(row: T): boolean {
    return chosen.value.has(props.rowKey(row));
}

function isSelectable(row: T): boolean {
    return props.selectable === undefined || props.selectable(row);
}

// The keys the header box works on: the rows the body draws, not those under a folded group,
// and only the rows `selectable` allows. With no row drawn (loading, empty, every column
// hidden) there are none, and the header box is disabled.
const pageKeys = computed<SelectionKey[]>(() => {
    if (!hasSelection.value || !showsRows.value) {
        return [];
    }
    return sections.value
        .filter((section) => section.key === null || !collapsed.value.has(section.key))
        .flatMap((section) => section.rows)
        .filter(isSelectable)
        .map((row) => props.rowKey(row));
});

// A chosen row's wash is the row's own hover wash, and it narrows `TableRow`'s full
// `data-[state=selected]:bg-muted` (`cn` keeps the later of the two): `--muted-foreground` on
// full `--muted` reads 4.34 in kingfisher light, under 4.5, and on the half wash over a card
// 4.53 / 6.36 / 5.37 / 6.70 / 5.33 / 7.07 (kingfisher, graphite, noix; light then dark), measured
// with `packages/tokens/src/contrast.ts`.
const SELECTED_ROW_WASH = 'data-[state=selected]:bg-muted/50';

// The focus ring of an activatable row is the control-state recipe's inset form, for the reason
// `SortableHead` gives: the table's box scrolls sideways and clips the inline axis, so an outset
// ring and its gap would be cut off at the first and the last column. Its ink is `--ring`, drawn
// over the row's own fill, which is the washes above while the pointer is over the row or the row
// is chosen; that ink on those grounds has not been measured.
const ROW_FOCUS_RING =
    'outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

const head = computed(() => headSelection(pageKeys.value, props.selectedKeys ?? []));

function selectRow(row: T, on: boolean): void {
    emit('update:selectedKeys', withRowSelected(props.selectedKeys ?? [], props.rowKey(row), on));
}

function selectPage(on: boolean): void {
    emit('update:selectedKeys', withPageSelected(props.selectedKeys ?? [], pageKeys.value, on));
}

function cycleSort(key: string): void {
    emit('update:sort', nextSort(props.sort, key));
}

// Reset restores the default-visible set; always-visible columns stay in it.
function resetColumns(): void {
    emit('update:visibleKeys', defaultVisibleKeys(props.columns));
}

// A click on a row's data cells opens the record. Genuine controls (links, the kebab
// button + its menu items, form fields) and the trailing actions cell keep their own
// click, so only a click on the plain cells activates the row.
function onRowClick(event: MouseEvent, row: T): void {
    if (props.rowActivatable && isRowActivationTarget(event)) {
        emit('rowActivate', row);
    }
}

// ROWS FROM THE KEYBOARD (`rowActivatable` only). The table keeps ONE tab stop: the row that
// last held focus, or the first drawn body row when that row is not drawn any more (it left the
// data, or sits in a folded group). The key of the last row to take focus is the state; which
// row is the stop is derived from it each render, so a row that leaves needs no clean-up.
const lastFocusedKey = ref<string | number | null>(null);

const drawnKeys = computed<(string | number)[]>(() => {
    if (!showsRows.value) {
        return [];
    }
    return sections.value
        .filter((section) => section.key === null || !collapsed.value.has(section.key))
        .flatMap((section) => section.rows.map((row) => props.rowKey(row)));
});

const stopKey = computed(() => {
    const last = lastFocusedKey.value;
    return last !== null && drawnKeys.value.includes(last) ? last : (drawnKeys.value[0] ?? null);
});

// The body rows of one `tbody`, in the order they are drawn. A group heading, a panel and a
// progress row are other kinds of row and are not among them, and a row of a folded group is not in the
// document. The attribute is written on the rows of a `rowActivatable` table, for this.
function bodyRowsOf(tbody: Element): HTMLElement[] {
    return Array.from(tbody.children).filter(
        (el): el is HTMLElement => el instanceof HTMLElement && el.hasAttribute('data-body-row'),
    );
}

const rootEl = ref<HTMLElement | null>(null);

const atBody = (): boolean =>
    document.activeElement === null || document.activeElement === document.body;

// Puts focus on the body row now at `index` (else the last), if focus is nowhere. A menu opened
// from the leaving row returns focus to its trigger, which has left the document, AFTER the rows
// have changed, so the move is tried again on the next task and once more shortly after.
function settleFocus(tbody: Element, index: number): void {
    const go = (): boolean => {
        if (!tbody.isConnected || !atBody()) {
            return false;
        }
        const rows = bodyRowsOf(tbody);
        rows[Math.min(index, rows.length - 1)]?.focus();
        return true;
    };
    if (!go()) {
        setTimeout(() => {
            if (!go()) {
                setTimeout(go, 50);
            }
        }, 0);
    }
}

// The body row of this table that holds focus, or that holds the trigger of a menu that is open
// (focus is then in the menu's panel, which is portalled out of the row).
function heldRow(): HTMLElement | null {
    const table = rootEl.value?.querySelector('table');
    const active = document.activeElement;
    if (!table) {
        return null;
    }
    const own = (row: Element | null): HTMLElement | null =>
        row instanceof HTMLElement &&
        row.hasAttribute('data-body-row') &&
        row.closest('table') === table
            ? row
            : null;
    const focused = active !== null && table.contains(active) ? own(active.closest('tr')) : null;
    return (
        focused ??
        Array.from(table.querySelectorAll('tr[data-body-row]'))
            .map(own)
            .find((row) => row?.querySelector('[aria-haspopup][aria-expanded="true"]')) ??
        null
    );
}

// A row that leaves the drawn rows hands the stop back for good: it does not take it again if it
// comes back later. If a body row held focus (the row itself, an element inside it, or the menu
// opened from it) when it left, focus goes to the row now at its position, or the last drawn row,
// so a keyboard user does not lose their place to the document; with no body row left, focus is
// left alone. A table that did not hold focus never takes it. If the row only MOVED (a sort), the
// keyed diff re-inserts its element and the browser drops focus, so focus is put back. The watcher
// runs before the render, so the DOM is still the old one when it looks.
watch(drawnKeys, async (keys) => {
    const last = lastFocusedKey.value;
    const left = last !== null && !keys.includes(last);
    if (left) {
        lastFocusedKey.value = null;
    }
    const row = heldRow();
    const active = document.activeElement;
    const tbody = row?.parentElement;
    if (!row || !tbody) {
        return;
    }
    const index = bodyRowsOf(tbody).indexOf(row);
    await nextTick();
    if (left) {
        settleFocus(tbody, index);
    } else if (row.isConnected && atBody()) {
        (active instanceof HTMLElement && row.contains(active) ? active : row).focus();
    }
});

function rowTabindex(row: T): 0 | -1 | undefined {
    if (!props.rowActivatable) {
        return undefined;
    }
    return props.rowKey(row) === stopKey.value ? 0 : -1;
}

function onRowFocusin(row: T): void {
    if (props.rowActivatable) {
        lastFocusedKey.value = props.rowKey(row);
    }
}

// The arrows walk the body rows the table has drawn, which are the `data-body-row` children of
// the row's own `tbody`: a group heading, a panel and a progress row are other kinds of row and
// are not among them, and a row of a folded group is not in the document.
function onRowKeydown(event: KeyboardEvent, row: T): void {
    const element = event.currentTarget;
    if (!props.rowActivatable || !(element instanceof HTMLElement)) {
        return;
    }
    const siblings = bodyRowsOf(element.parentElement ?? element);
    const action = rowKeyAction(event, siblings.indexOf(element), siblings.length);
    if (action === null) {
        return;
    }
    event.preventDefault();
    if (action.type === 'activate') {
        emit('rowActivate', row);
    } else {
        siblings[action.index]?.focus();
    }
}

// The ColumnMenu bound to this table. Created once so its identity is stable across
// re-renders: a fresh component per render would remount the menu and close its panel. The
// glyph slots are read when it renders, not when it is made, so a caller's glyph follows.
const BoundColumnMenu: FunctionalComponent = () =>
    h(
        ColumnMenu,
        {
            columns: props.columns,
            visibleKeys: props.visibleKeys,
            'onUpdate:visibleKeys': (keys: string[]) => emit('update:visibleKeys', keys),
            onReset: resetColumns,
        },
        {
            'columns-icon': slots['columns-icon'],
            'chevron-icon': slots['chevron-icon'],
            'search-icon': slots['search-icon'],
        },
    );
</script>

<template>
    <div
        ref="rootEl"
        data-testid="data-table"
        :class="cn('flex flex-col', flush ? 'gap-0' : 'gap-3')"
        v-bind="consumerFirst(attrs, { onKeydown: ownKeydown })"
    >
        <div
            data-testid="data-table-toolbar"
            :class="
                cn(
                    'flex flex-wrap items-center gap-2',
                    !$slots.toolbar && 'justify-end',
                    flush && 'px-4 pb-3',
                )
            "
        >
            <slot name="toolbar" :column-menu="BoundColumnMenu">
                <BoundColumnMenu />
            </slot>
        </div>

        <Table
            :loading="loading"
            :container-class="flush ? 'border-t border-border' : undefined"
            :class="
                flush
                    ? '[&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4'
                    : undefined
            "
        >
            <TableHeader>
                <TableRow :class="cn(flush && 'bg-muted/50 hover:bg-muted/50')">
                    <TableHead v-if="hasSelection" class="w-px">
                        <Checkbox
                            data-testid="data-table-select-all"
                            :aria-label="labels.tableSelectAllRows"
                            :model-value="head.checked"
                            :disabled="head.disabled"
                            @update:model-value="selectPage"
                        />
                    </TableHead>
                    <TableHead v-if="hasExpansion" class="w-px">
                        <span class="sr-only">{{ labels.tableExpandRow }}</span>
                    </TableHead>
                    <SortableHead
                        v-for="column in visibleColumns"
                        :key="column.key"
                        :column="column"
                        :sort="sort"
                        @cycle="cycleSort"
                        @choose="(next) => emit('update:sort', next)"
                    />
                    <TableHead
                        v-if="hasActions"
                        data-testid="data-table-actions-head"
                        :class="cn('w-px', flush && [PINNED_CELL, PINNED_CELL_WASH])"
                    >
                        <span class="sr-only">{{ labels.tableActions }}</span>
                    </TableHead>
                </TableRow>
                <!-- Reload: stale rows stay (dimmed) and a 2px bar runs right under the header. -->
                <TableProgressRow
                    v-if="loading && rows.length > 0"
                    :colspan="colspan"
                    :label="loadingLabel"
                />
            </TableHeader>
            <TableBody :class="cn(loading && 'opacity-60 transition-opacity')">
                <TableLoadingRow
                    v-if="loading && rows.length === 0"
                    :colspan="colspan"
                    :label="loadingLabel"
                />
                <TableEmpty
                    v-else-if="!showsRows"
                    data-testid="data-table-empty"
                    :colspan="colspan"
                >
                    <span class="text-muted-foreground">{{ emptyLabel }}</span>
                </TableEmpty>
                <template v-if="showsRows">
                    <template v-for="section in sections" :key="section.key ?? '__all__'">
                        <TableRow
                            v-if="section.key !== null"
                            data-testid="data-table-group"
                            :data-group-key="section.key"
                            class="bg-primary/5 hover:bg-primary/10 cursor-pointer"
                            @click="onGroupClick($event, section.key)"
                        >
                            <TableCell :colspan="colspan" class="py-2">
                                <div class="flex items-center gap-2">
                                    <ExpandCaret
                                        :expanded="!collapsed.has(section.key)"
                                        :aria-label="
                                            collapsed.has(section.key)
                                                ? labels.tableExpandGroup
                                                : labels.tableCollapseGroup
                                        "
                                    >
                                        <template v-if="$slots['expand-icon']" #icon>
                                            <slot name="expand-icon" />
                                        </template>
                                    </ExpandCaret>
                                    <slot
                                        name="group"
                                        :group-key="section.key"
                                        :rows="section.rows"
                                        :collapsed="collapsed.has(section.key)"
                                    />
                                </div>
                            </TableCell>
                        </TableRow>
                        <template v-if="section.key === null || !collapsed.has(section.key)">
                            <template v-for="row in section.rows" :key="rowKey(row)">
                                <TableRow
                                    data-testid="data-table-row"
                                    :data-body-row="rowActivatable ? '' : undefined"
                                    :data-row-key="rowKey(row)"
                                    :data-state="
                                        hasSelection && isChosen(row) ? 'selected' : undefined
                                    "
                                    :tabindex="rowTabindex(row)"
                                    :class="
                                        cn(
                                            rowActivatable && ['cursor-pointer', ROW_FOCUS_RING],
                                            hasExpansion && isExpanded(row) && 'border-b-0',
                                            hasSelection && SELECTED_ROW_WASH,
                                        )
                                    "
                                    @click="onRowClick($event, row)"
                                    @keydown="onRowKeydown($event, row)"
                                    @focusin="onRowFocusin(row)"
                                >
                                    <TableCell v-if="hasSelection" class="w-px" data-selection-cell>
                                        <Checkbox
                                            :data-testid="`data-table-select-${rowKey(row)}`"
                                            :aria-label="labels.tableSelectRow"
                                            :model-value="isChosen(row)"
                                            :disabled="!isSelectable(row)"
                                            @update:model-value="(on) => selectRow(row, on)"
                                        />
                                    </TableCell>
                                    <TableCell v-if="hasExpansion" class="w-px pr-0">
                                        <ExpandCaret
                                            :data-testid="`data-table-expand-${rowKey(row)}`"
                                            :expanded="isExpanded(row)"
                                            :aria-controls="
                                                isExpanded(row) ? panelId(row) : undefined
                                            "
                                            :aria-label="
                                                isExpanded(row)
                                                    ? labels.tableCollapseRow
                                                    : labels.tableExpandRow
                                            "
                                            @click="toggleRow(row)"
                                        >
                                            <template v-if="$slots['expand-icon']" #icon>
                                                <slot name="expand-icon" />
                                            </template>
                                        </ExpandCaret>
                                    </TableCell>
                                    <TableCell
                                        v-for="column in visibleColumns"
                                        :key="column.key"
                                        :class="cn(column.align === 'right' && 'text-right')"
                                    >
                                        <slot :name="`cell:${column.key}`" :row="row" />
                                    </TableCell>
                                    <TableCell
                                        v-if="hasActions"
                                        :class="
                                            cn(
                                                'text-right',
                                                flush && [PINNED_CELL, PINNED_CELL_HOVER_WASH],
                                                flush && hasSelection && PINNED_CELL_SELECTED_WASH,
                                            )
                                        "
                                        data-actions-cell
                                    >
                                        <slot name="actions" :row="row" />
                                    </TableCell>
                                </TableRow>
                                <TableRow
                                    v-if="hasExpansion && isExpanded(row)"
                                    :id="panelId(row)"
                                    data-testid="data-table-expanded"
                                    :data-row-key="rowKey(row)"
                                    class="hover:bg-transparent"
                                >
                                    <TableCell :colspan="colspan" class="bg-muted/40 p-0 pb-3">
                                        <slot name="expanded" :row="row" />
                                    </TableCell>
                                </TableRow>
                            </template>
                        </template>
                    </template>
                </template>
            </TableBody>
        </Table>
    </div>
</template>
