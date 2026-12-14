<script setup lang="ts">
import { formatLabel, RICH_EDITOR_LABELS } from '@noix-dev/brix-core';
import type { Editor } from '@tiptap/vue-3';
import { computed, ref } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { TableIcon } from '../icon';
import {
    MenuCheckboxItem,
    MenuContent,
    MenuGroup,
    MenuItem,
    MenuLabel,
    MenuRoot,
    MenuSeparator,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
    menuLabelClass,
} from '../menu';
import { TABLE_GRID, TABLE_DEFAULT, headerRowOn, tableCan, tableChain } from './tableMenu';

/**
 * The rich editor's table menu, private to the family: one toolbar button that opens the shipped
 * `Menu`. "Insert table" opens a sub-panel holding a 6 × 6 grid of 16px cells; the cells up to the
 * pointed or focused one take a 10% `--primary` wash and a `--primary` edge, and a line under the
 * grid reads "3 × 2". Beside it, a row inserts the default size without the grid, then the row
 * group, the column group, the header-row checkbox and "Delete table".
 *
 * Every item asks the editor whether its command can run where the caret is (`can()`), so outside
 * a table the row and column items, the header row and "Delete table" are disabled. Each grid cell
 * is a menu item named "3 by 2"; the menu engine walks them in reading order, with no
 * two-dimensional arrows (`docs/residuals.md`).
 *
 * The menu returns the focus to the text, caret and all, rather than to its button: every item
 * edits the text the reader came from.
 */

const props = defineProps<{
    /** The running editor, or nothing before it is built. */
    editor: Editor | undefined;
    /** Bumped on every transaction, so `can()` is asked again. */
    transactions: number;
    /** The toolbar button's look, the family's. */
    toolClass: string;
}>();

const labels = useFamilyLabels(RICH_EDITOR_LABELS);

/** The cell the pointer or the focus is on, as `[columns, rows]`; none outside the grid. */
const pointed = ref<[number, number] | undefined>();

const state = computed(() => {
    void props.transactions;
    const editor = props.editor;
    const can = editor === undefined ? undefined : tableCan(editor);
    return {
        insert: can?.insertTable(TABLE_DEFAULT) ?? false,
        rowAbove: can?.addRowBefore() ?? false,
        rowBelow: can?.addRowAfter() ?? false,
        rowDelete: can?.deleteRow() ?? false,
        columnBefore: can?.addColumnBefore() ?? false,
        columnAfter: can?.addColumnAfter() ?? false,
        columnDelete: can?.deleteColumn() ?? false,
        header: can?.toggleHeaderRow() ?? false,
        headerOn: editor === undefined ? false : headerRowOn(editor),
        remove: can?.deleteTable() ?? false,
    };
});

/** Runs a command on the editor, which takes the focus back. */
function run(command: (editor: Editor) => void): void {
    const editor = props.editor;
    if (editor !== undefined && !editor.isDestroyed) command(editor);
}

function insert(columns: number, rows: number): void {
    run((editor) =>
        tableChain(editor).insertTable({ cols: columns, rows, withHeaderRow: true }).run(),
    );
}

/** Hands the focus back to the text when the menu closes. */
function returnFocus(event: Event): void {
    event.preventDefault();
    run((editor) => editor.commands.focus());
}

const isOn = (columns: number, rows: number) =>
    pointed.value !== undefined && columns <= pointed.value[0] && rows <= pointed.value[1];
</script>

<template>
    <MenuRoot>
        <MenuTrigger as-child>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :class="props.toolClass"
                data-testid="rich-editor-table"
                :aria-label="labels.editorTable"
                :disabled="props.editor === undefined"
            >
                <TableIcon />
            </Button>
        </MenuTrigger>
        <!-- Named by its trigger, as the React twin's is: a label of its own would say it twice. -->
        <MenuContent
            align="start"
            data-testid="rich-editor-table-menu"
            @close-auto-focus="returnFocus"
        >
            <MenuSub>
                <MenuSubTrigger :disabled="!state.insert">{{
                    labels.editorTableInsert
                }}</MenuSubTrigger>
                <MenuSubContent class="min-w-0" @pointerleave="pointed = undefined">
                    <div class="grid grid-cols-6 gap-[3px] px-2.5 py-1.5">
                        <MenuItem
                            v-for="cell in TABLE_GRID"
                            :key="`${cell.columns}x${cell.rows}`"
                            :aria-label="formatLabel(labels.editorTableSize, cell)"
                            :data-on="isOn(cell.columns, cell.rows) ? 'true' : undefined"
                            :class="
                                cn(
                                    'border-muted-foreground data-[on=true]:border-primary data-[on=true]:bg-primary/10 data-highlighted:bg-primary/10 size-4 gap-0 rounded-[3px] border p-0',
                                )
                            "
                            @focus="pointed = [cell.columns, cell.rows]"
                            @pointermove="pointed = [cell.columns, cell.rows]"
                            @select="insert(cell.columns, cell.rows)"
                        />
                    </div>
                    <div
                        aria-hidden="true"
                        class="text-muted-foreground px-2.5 pb-1 text-[11px] tabular-nums"
                    >
                        {{ pointed === undefined ? '\u00a0' : `${pointed[0]} × ${pointed[1]}` }}
                    </div>
                </MenuSubContent>
            </MenuSub>
            <MenuItem
                :disabled="!state.insert"
                @select="insert(TABLE_DEFAULT.cols, TABLE_DEFAULT.rows)"
                >{{
                    formatLabel(labels.editorTableInsertDefault, {
                        columns: TABLE_DEFAULT.cols,
                        rows: TABLE_DEFAULT.rows,
                    })
                }}</MenuItem
            >
            <MenuSeparator />
            <MenuGroup>
                <MenuLabel :class="menuLabelClass">{{ labels.editorTableRows }}</MenuLabel>
                <MenuItem
                    :disabled="!state.rowAbove"
                    @select="run((editor) => tableChain(editor).addRowBefore().run())"
                    >{{ labels.editorTableRowAbove }}</MenuItem
                >
                <MenuItem
                    :disabled="!state.rowBelow"
                    @select="run((editor) => tableChain(editor).addRowAfter().run())"
                    >{{ labels.editorTableRowBelow }}</MenuItem
                >
                <MenuItem
                    :disabled="!state.rowDelete"
                    @select="run((editor) => tableChain(editor).deleteRow().run())"
                    >{{ labels.editorTableRowDelete }}</MenuItem
                >
            </MenuGroup>
            <MenuSeparator />
            <MenuGroup>
                <MenuLabel :class="menuLabelClass">{{ labels.editorTableColumns }}</MenuLabel>
                <MenuItem
                    :disabled="!state.columnBefore"
                    @select="run((editor) => tableChain(editor).addColumnBefore().run())"
                    >{{ labels.editorTableColumnBefore }}</MenuItem
                >
                <MenuItem
                    :disabled="!state.columnAfter"
                    @select="run((editor) => tableChain(editor).addColumnAfter().run())"
                    >{{ labels.editorTableColumnAfter }}</MenuItem
                >
                <MenuItem
                    :disabled="!state.columnDelete"
                    @select="run((editor) => tableChain(editor).deleteColumn().run())"
                    >{{ labels.editorTableColumnDelete }}</MenuItem
                >
            </MenuGroup>
            <MenuSeparator />
            <MenuCheckboxItem
                :model-value="state.headerOn"
                :disabled="!state.header"
                @select="run((editor) => tableChain(editor).toggleHeaderRow().run())"
                >{{ labels.editorTableHeaderRow }}</MenuCheckboxItem
            >
            <MenuItem
                :disabled="!state.remove"
                @select="run((editor) => tableChain(editor).deleteTable().run())"
                >{{ labels.editorTableDelete }}</MenuItem
            >
        </MenuContent>
    </MenuRoot>
</template>
