import type { Editor } from '@tiptap/vue-3';

/** The table the menu's own row inserts, and the size grid's first answer. */
export const TABLE_DEFAULT = { cols: 3, rows: 3, withHeaderRow: true } as const;

/** The grid's side: six columns by six rows. */
export const TABLE_GRID_SIDE = 6;

/** Every cell of the size grid, in reading order, each with the size it inserts. */
export const TABLE_GRID: readonly { columns: number; rows: number }[] = Array.from(
    { length: TABLE_GRID_SIDE * TABLE_GRID_SIDE },
    (_, index) => ({
        columns: (index % TABLE_GRID_SIDE) + 1,
        rows: Math.floor(index / TABLE_GRID_SIDE) + 1,
    }),
);

/** Whether the table the caret is in has a header row: its first row's cells are header cells. */
export function headerRowOn(editor: Editor): boolean {
    const { $from } = editor.state.selection;
    for (let depth = $from.depth; depth > 0; depth -= 1) {
        const node = $from.node(depth);
        if (node.type.name === 'table') {
            return node.firstChild?.firstChild?.type.name === 'tableHeader';
        }
    }
    return false;
}

/** A table's size, as `insertTable` takes it. */
interface TableSize {
    cols: number;
    rows: number;
    withHeaderRow: boolean;
}

/**
 * The commands the table library adds to the editor, typed here rather than through the library's
 * own types, so a consumer's type check of the family reads nothing it may not have installed.
 */
export interface TableCommands {
    insertTable(size: TableSize): boolean;
    addRowBefore(): boolean;
    addRowAfter(): boolean;
    deleteRow(): boolean;
    addColumnBefore(): boolean;
    addColumnAfter(): boolean;
    deleteColumn(): boolean;
    toggleHeaderRow(): boolean;
    deleteTable(): boolean;
}

/** The same commands in a chain that ends in `run()`. */
export type TableChain = {
    [Name in keyof TableCommands]: (...args: Parameters<TableCommands[Name]>) => TableChain;
} & { run(): boolean };

/** Whether each table command can run where the caret is. */
export const tableCan = (editor: Editor): TableCommands => editor.can() as unknown as TableCommands;

/** A chain that takes the focus back to the text first, as every item of the menu does. */
export const tableChain = (editor: Editor): TableChain =>
    editor.chain().focus() as unknown as TableChain;
