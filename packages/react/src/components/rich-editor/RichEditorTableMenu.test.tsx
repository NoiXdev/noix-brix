import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { RichEditor } from './RichEditor';
import { RichEditorTableMenu } from './RichEditorTableMenu';

/** The table preset, through the editor that draws its menu. The Vue suite's cases. */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeEach(() => {
    const range = Range.prototype as Partial<Range>;
    if (typeof range.getClientRects === 'function') return;
    range.getClientRects = () => [] as unknown as DOMRectList;
    range.getBoundingClientRect = () => new DOMRect();
    return () => {
        delete range.getClientRects;
        delete range.getBoundingClientRect;
    };
});

afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

async function mountEditor(props: Record<string, unknown> = {}) {
    const handle: { current: { editor: Editor | null } | null } = { current: null };
    const view = render(
        <RichEditor
            ref={handle as never}
            defaultValue="<p>Parts for job 1042</p>"
            tables
            {...props}
        />,
    );
    for (let tries = 0; tries < 40 && handle.current?.editor == null; tries += 1) {
        await settle();
    }
    await settle();
    return { ...view, editor: handle.current!.editor! };
}

const button = (container: HTMLElement) =>
    container.querySelector<HTMLButtonElement>('[data-testid="rich-editor-table"]')!;

async function openMenu(container: HTMLElement) {
    fireEvent.keyDown(button(container), { key: 'Enter' });
    await settle();
}

const item = (name: string) =>
    [...document.body.querySelectorAll<HTMLElement>('[role^="menuitem"]')].find(
        (row) => row.textContent?.trim() === name || row.getAttribute('aria-label') === name,
    );

describe('RichEditorTableMenu', () => {
    it('is the component the toolbar draws the menu with', () => {
        expect(RichEditorTableMenu).toBeTruthy();
    });

    it('draws a toolbar button named "Table" that opens a menu', async () => {
        const { container } = await mountEditor();
        expect(button(container).getAttribute('aria-label')).toBe('Table');
        expect(button(container).getAttribute('aria-haspopup')).toBe('menu');
        await openMenu(container);
        expect(
            document.body
                .querySelector('[data-testid="rich-editor-table-menu"]')
                ?.getAttribute('role'),
        ).toBe('menu');
    });

    it('disables the row, column and header items outside a table', async () => {
        const { container, editor } = await mountEditor();
        act(() => {
            editor.commands.focus('end');
        });
        await openMenu(container);
        for (const name of [
            'Insert row above',
            'Insert row below',
            'Delete row',
            'Insert column before',
            'Insert column after',
            'Delete column',
            'Header row',
            'Delete table',
        ]) {
            expect(item(name)?.getAttribute('data-disabled'), name).toBe('');
        }
        expect(item('Insert table, 3 by 3')?.hasAttribute('data-disabled')).toBe(false);
        expect(item('Insert table')?.hasAttribute('data-disabled')).toBe(false);
    });

    it('inserts a 3 by 3 table with a header row', async () => {
        const { container, editor } = await mountEditor();
        act(() => {
            editor.commands.focus('end');
        });
        await openMenu(container);
        fireEvent.click(item('Insert table, 3 by 3')!);
        await settle();

        const html = editor.getHTML();
        expect(html.match(/<tr>/g)).toHaveLength(3);
        expect(html.match(/<th>/g)).toHaveLength(3);
        expect(html.match(/<td>/g)).toHaveLength(6);
        expect(html).toContain('<table><tbody>');
        expect(html).not.toContain('style=');
        expect(html).not.toContain('colgroup');
    });

    it('enables the row items inside a table, and they edit it', async () => {
        const { container, editor } = await mountEditor({
            defaultValue:
                '<table><tbody><tr><th><p>Part</p></th><th><p>Qty</p></th></tr><tr><td><p>Freehub body</p></td><td><p>1</p></td></tr></tbody></table>',
        });
        act(() => {
            editor.commands.setTextSelection(4);
        });
        await settle();
        await openMenu(container);
        expect(item('Insert row below')?.hasAttribute('data-disabled')).toBe(false);
        expect(item('Header row')?.getAttribute('aria-checked')).toBe('true');
        fireEvent.click(item('Insert row below')!);
        await settle();
        expect(editor.getHTML().match(/<tr>/g)).toHaveLength(3);
    });

    it('names every cell of the size grid, in reading order', async () => {
        const { container, editor } = await mountEditor();
        act(() => {
            editor.commands.focus('end');
        });
        await openMenu(container);
        fireEvent.keyDown(item('Insert table')!, { key: 'ArrowRight' });
        await settle();
        const cells = [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')].filter(
            (cell) => /^\d by \d$/.test(cell.getAttribute('aria-label') ?? ''),
        );
        expect(cells).toHaveLength(36);
        expect(cells[0]?.getAttribute('aria-label')).toBe('1 by 1');
        expect(cells[7]?.getAttribute('aria-label')).toBe('2 by 2');
        fireEvent.pointerMove(cells[7]!);
        await settle();
        expect(cells.filter((cell) => cell.dataset.on === 'true')).toHaveLength(4);
        fireEvent.click(cells[7]!);
        await settle();
        expect(editor.getHTML().match(/<tr>/g)).toHaveLength(2);
    });

    it('carries the table content styles on the editable area', async () => {
        const { editor } = await mountEditor();
        const classes = editor.view.dom.className;
        expect(classes).toContain('[&_th]:bg-muted/50');
        expect(classes).toContain('[&_.selectedCell]:inset-ring-2');
        expect(classes).toContain('[&_.selectedCell]:inset-ring-primary');
    });

    it('clamps a pasted span and keeps no other cell attribute', async () => {
        const { editor } = await mountEditor({ defaultValue: '' });
        act(() => {
            editor.view.pasteHTML(
                '<table style="width:9999px"><colgroup><col style="width:50px"></colgroup><tbody><tr>' +
                    '<td colspan="9999" style="text-align:right" onclick="x()" colwidth="50">a</td></tr></tbody></table>',
                new Event('paste') as ClipboardEvent,
            );
        });
        await settle();
        const html = editor.getHTML();
        expect(html).toContain('colspan="20"');
        expect(html).not.toMatch(/style=|onclick|colwidth|colgroup/);
    });

    describe('a wide table and the keyboard', () => {
        const TWO_BY_TWO =
            '<table><tbody><tr><th><p>Part</p></th><th><p>Qty</p></th></tr>' +
            '<tr><td><p>Freehub body</p></td><td><p>1</p></td></tr></tbody></table>';

        /** The positions of the text inside each cell, in reading order. */
        function cellStarts(editor: Editor): number[] {
            const starts: number[] = [];
            editor.state.doc.descendants((node, pos) => {
                if (node.type.name === 'tableCell' || node.type.name === 'tableHeader') {
                    starts.push(pos + 2);
                }
            });
            return starts;
        }

        function press(editor: Editor, key: string, shiftKey = false): KeyboardEvent {
            const event = new KeyboardEvent('keydown', {
                key,
                shiftKey,
                bubbles: true,
                cancelable: true,
            });
            act(() => {
                editor.view.dom.dispatchEvent(event);
            });
            return event;
        }

        it('scrolls a table sideways in its own box, and saves no box', async () => {
            const { editor, container } = await mountEditor({ defaultValue: TWO_BY_TWO });
            const box = editor.view.dom.querySelector<HTMLElement>(
                '[data-slot="rich-editor-table-scroll"]',
            );
            expect(box).not.toBeNull();
            expect(box!.firstElementChild?.tagName).toBe('TABLE');
            expect(box!.className.split(' ')).toEqual(
                expect.arrayContaining(['overflow-x-auto', 'p-1', '-m-1']),
            );
            // The editor's own box still clips: the table scrolls inside, never past its edge.
            expect(
                container
                    .querySelector('[data-slot="rich-editor"]')!
                    .classList.contains('overflow-hidden'),
            ).toBe(true);
            expect(editor.getHTML()).toBe(TWO_BY_TWO);
        });

        it('walks the cells with Tab and Shift+Tab', async () => {
            const { editor } = await mountEditor({ defaultValue: TWO_BY_TWO });
            const starts = cellStarts(editor);
            act(() => {
                editor.commands.setTextSelection(starts[0]!);
            });
            expect(press(editor, 'Tab').defaultPrevented).toBe(true);
            expect(editor.state.selection.from).toBeGreaterThanOrEqual(starts[1]!);
            expect(editor.state.selection.from).toBeLessThan(starts[2]!);
            expect(press(editor, 'Tab', true).defaultPrevented).toBe(true);
            expect(editor.state.selection.from).toBeLessThan(starts[1]!);
        });

        it('leaves Tab to the browser in the last cell, and adds no row', async () => {
            const { editor } = await mountEditor({ defaultValue: TWO_BY_TWO });
            act(() => {
                editor.commands.setTextSelection(cellStarts(editor).at(-1)!);
            });
            const event = press(editor, 'Tab');
            await settle();
            // Not taken, so the browser moves the focus on, out of the editor.
            expect(event.defaultPrevented).toBe(false);
            expect(editor.getHTML().match(/<tr>/g)).toHaveLength(2);
        });

        it('leaves Shift+Tab to the browser in the first cell', async () => {
            const { editor } = await mountEditor({ defaultValue: TWO_BY_TWO });
            act(() => {
                editor.commands.setTextSelection(cellStarts(editor)[0]!);
            });
            expect(press(editor, 'Tab', true).defaultPrevented).toBe(false);
        });
    });
});
