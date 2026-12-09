import { formatLabel } from '@noix-dev/brix-core';
import type { Editor } from '@tiptap/core';
import { useState } from 'react';
import { useUiLabels } from '../../labels';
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
import { TABLE_DEFAULT, TABLE_GRID, headerRowOn } from './tableMenu';

/**
 * The rich editor's table menu, private to the family: one toolbar button that opens the shipped
 * `Menu`, as the Vue family's `RichEditorTableMenu` does. "Insert table" opens a sub-panel holding
 * a 6 × 6 grid of 16px cells; the cells up to the pointed or focused one take a 10% `--primary`
 * wash and a `--primary` edge, and a line under the grid reads "3 × 2". Beside it, a row inserts
 * the default size without the grid, then the row group, the column group, the header-row
 * checkbox and "Delete table".
 *
 * Every item asks the editor whether its command can run where the caret is (`can()`), so outside
 * a table the row and column items, the header row and "Delete table" are disabled. Each grid cell
 * is a menu item named "3 by 2"; the menu engine walks them in reading order, with no
 * two-dimensional arrows (`docs/residuals.md`). The button opens on the pointer down, as every
 * menu trigger of this package does.
 *
 * The menu returns the focus to the text, caret and all, rather than to its button: every item
 * edits the text the reader came from.
 */
export function RichEditorTableMenu({
    editor,
    transactions,
    toolClass,
}: {
    /** The running editor, or nothing before it is built. */
    editor: Editor | null;
    /** Bumped on every transaction, so `can()` is asked again on the render it causes. */
    transactions: number;
    /** The toolbar button's look, the family's. */
    toolClass: string;
}) {
    const labels = useUiLabels();
    /** The cell the pointer or the focus is on, as `[columns, rows]`; none outside the grid. */
    const [pointed, setPointed] = useState<[number, number] | undefined>();

    void transactions;
    const can = editor?.can();
    const state = {
        insert: can?.insertTable(TABLE_DEFAULT) ?? false,
        rowAbove: can?.addRowBefore() ?? false,
        rowBelow: can?.addRowAfter() ?? false,
        rowDelete: can?.deleteRow() ?? false,
        columnBefore: can?.addColumnBefore() ?? false,
        columnAfter: can?.addColumnAfter() ?? false,
        columnDelete: can?.deleteColumn() ?? false,
        header: can?.toggleHeaderRow() ?? false,
        headerOn: editor == null ? false : headerRowOn(editor),
        remove: can?.deleteTable() ?? false,
    };

    /** Runs a command on the editor, which takes the focus back. */
    function run(command: (current: Editor) => void): void {
        if (editor != null && !editor.isDestroyed) command(editor);
    }

    function insert(columns: number, rows: number): void {
        run((current) =>
            current.chain().focus().insertTable({ cols: columns, rows, withHeaderRow: true }).run(),
        );
    }

    const isOn = (columns: number, rows: number) =>
        pointed !== undefined && columns <= pointed[0] && rows <= pointed[1];

    return (
        <MenuRoot>
            <MenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className={toolClass}
                    data-testid="rich-editor-table"
                    aria-label={labels.editorTable}
                    disabled={editor == null}
                >
                    <TableIcon />
                </Button>
            </MenuTrigger>
            <MenuContent
                align="start"
                data-testid="rich-editor-table-menu"
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    run((current) => current.commands.focus());
                }}
            >
                <MenuSub>
                    <MenuSubTrigger disabled={!state.insert}>
                        {labels.editorTableInsert}
                    </MenuSubTrigger>
                    <MenuSubContent
                        className="min-w-0"
                        onPointerLeave={() => setPointed(undefined)}
                    >
                        <div className="grid grid-cols-6 gap-[3px] px-2.5 py-1.5">
                            {TABLE_GRID.map((cell) => (
                                <MenuItem
                                    key={`${cell.columns}x${cell.rows}`}
                                    aria-label={formatLabel(labels.editorTableSize, cell)}
                                    data-on={isOn(cell.columns, cell.rows) ? 'true' : undefined}
                                    className={cn(
                                        'border-muted-foreground data-[on=true]:border-primary data-[on=true]:bg-primary/10 data-highlighted:bg-primary/10 size-4 gap-0 rounded-[3px] border p-0',
                                    )}
                                    onFocus={() => setPointed([cell.columns, cell.rows])}
                                    onPointerMove={() => setPointed([cell.columns, cell.rows])}
                                    onSelect={() => insert(cell.columns, cell.rows)}
                                />
                            ))}
                        </div>
                        <div
                            aria-hidden="true"
                            className="text-muted-foreground px-2.5 pb-1 text-[11px] tabular-nums"
                        >
                            {pointed === undefined ? ' ' : `${pointed[0]} × ${pointed[1]}`}
                        </div>
                    </MenuSubContent>
                </MenuSub>
                <MenuItem
                    disabled={!state.insert}
                    onSelect={() => insert(TABLE_DEFAULT.cols, TABLE_DEFAULT.rows)}
                >
                    {formatLabel(labels.editorTableInsertDefault, {
                        columns: TABLE_DEFAULT.cols,
                        rows: TABLE_DEFAULT.rows,
                    })}
                </MenuItem>
                <MenuSeparator />
                <MenuGroup>
                    <MenuLabel className={menuLabelClass}>{labels.editorTableRows}</MenuLabel>
                    <MenuItem
                        disabled={!state.rowAbove}
                        onSelect={() =>
                            run((current) => current.chain().focus().addRowBefore().run())
                        }
                    >
                        {labels.editorTableRowAbove}
                    </MenuItem>
                    <MenuItem
                        disabled={!state.rowBelow}
                        onSelect={() =>
                            run((current) => current.chain().focus().addRowAfter().run())
                        }
                    >
                        {labels.editorTableRowBelow}
                    </MenuItem>
                    <MenuItem
                        disabled={!state.rowDelete}
                        onSelect={() => run((current) => current.chain().focus().deleteRow().run())}
                    >
                        {labels.editorTableRowDelete}
                    </MenuItem>
                </MenuGroup>
                <MenuSeparator />
                <MenuGroup>
                    <MenuLabel className={menuLabelClass}>{labels.editorTableColumns}</MenuLabel>
                    <MenuItem
                        disabled={!state.columnBefore}
                        onSelect={() =>
                            run((current) => current.chain().focus().addColumnBefore().run())
                        }
                    >
                        {labels.editorTableColumnBefore}
                    </MenuItem>
                    <MenuItem
                        disabled={!state.columnAfter}
                        onSelect={() =>
                            run((current) => current.chain().focus().addColumnAfter().run())
                        }
                    >
                        {labels.editorTableColumnAfter}
                    </MenuItem>
                    <MenuItem
                        disabled={!state.columnDelete}
                        onSelect={() =>
                            run((current) => current.chain().focus().deleteColumn().run())
                        }
                    >
                        {labels.editorTableColumnDelete}
                    </MenuItem>
                </MenuGroup>
                <MenuSeparator />
                <MenuCheckboxItem
                    value={state.headerOn}
                    disabled={!state.header}
                    onSelect={() =>
                        run((current) => current.chain().focus().toggleHeaderRow().run())
                    }
                >
                    {labels.editorTableHeaderRow}
                </MenuCheckboxItem>
                <MenuItem
                    disabled={!state.remove}
                    onSelect={() => run((current) => current.chain().focus().deleteTable().run())}
                >
                    {labels.editorTableDelete}
                </MenuItem>
            </MenuContent>
        </MenuRoot>
    );
}
