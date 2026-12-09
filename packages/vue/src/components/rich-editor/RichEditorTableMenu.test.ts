import type { Editor } from '@tiptap/vue-3';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RichEditor from './RichEditor.vue';
import RichEditorTableMenu from './RichEditorTableMenu.vue';

/** The table preset, through the editor that draws its menu. The real libraries throughout. */

const mounted: VueWrapper[] = [];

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
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

async function mountEditor(props: Record<string, unknown> = {}) {
    const wrapper = mount(RichEditor, {
        props: { modelValue: '<p>Parts for job 1042</p>', tables: true, ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    for (let tries = 0; tries < 40 && editorOf(wrapper) === undefined; tries += 1) {
        await settle();
    }
    await settle();
    return wrapper;
}

const editorOf = (wrapper: VueWrapper): Editor =>
    (wrapper.vm as unknown as { editor: Editor }).editor;

const button = (wrapper: VueWrapper) =>
    wrapper.get<HTMLButtonElement>('[data-testid="rich-editor-table"]');

async function openMenu(wrapper: VueWrapper) {
    button(wrapper).element.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
    await flushPromises();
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
        const wrapper = await mountEditor();
        expect(button(wrapper).attributes('aria-label')).toBe('Table');
        expect(button(wrapper).attributes('aria-haspopup')).toBe('menu');
        await openMenu(wrapper);
        expect(
            document.body
                .querySelector('[data-testid="rich-editor-table-menu"]')
                ?.getAttribute('role'),
        ).toBe('menu');
    });

    it('disables the row, column and header items outside a table', async () => {
        const wrapper = await mountEditor();
        editorOf(wrapper).commands.focus('end');
        await openMenu(wrapper);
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
        const wrapper = await mountEditor();
        const editor = editorOf(wrapper);
        editor.commands.focus('end');
        await openMenu(wrapper);
        item('Insert table, 3 by 3')!.click();
        await settle();

        const html = editor.getHTML();
        expect(html.match(/<tr>/g)).toHaveLength(3);
        expect(html.match(/<th>/g)).toHaveLength(3);
        expect(html.match(/<td>/g)).toHaveLength(6);
        // No `style` and no `colgroup` in what is saved.
        expect(html).toContain('<table><tbody>');
        expect(html).not.toContain('style=');
        expect(html).not.toContain('colgroup');
    });

    it('enables the row items inside a table, and they edit it', async () => {
        const wrapper = await mountEditor({
            modelValue:
                '<table><tbody><tr><th><p>Part</p></th><th><p>Qty</p></th></tr><tr><td><p>Freehub body</p></td><td><p>1</p></td></tr></tbody></table>',
        });
        const editor = editorOf(wrapper);
        editor.commands.setTextSelection(4);
        await settle();
        await openMenu(wrapper);
        expect(item('Insert row below')?.hasAttribute('data-disabled')).toBe(false);
        expect(item('Header row')?.getAttribute('aria-checked')).toBe('true');
        item('Insert row below')!.click();
        await settle();
        expect(editor.getHTML().match(/<tr>/g)).toHaveLength(3);
    });

    it('names every cell of the size grid, in reading order', async () => {
        const wrapper = await mountEditor();
        editorOf(wrapper).commands.focus('end');
        await openMenu(wrapper);
        const sub = item('Insert table')!;
        sub.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        await flushPromises();
        await settle();
        const cells = [
            ...document.body.querySelectorAll<HTMLElement>(
                '[role="menuitem"][aria-label$=" by 1"], [role="menuitem"][aria-label*=" by "]',
            ),
        ].filter((cell) => /^\d by \d$/.test(cell.getAttribute('aria-label') ?? ''));
        expect(cells).toHaveLength(36);
        expect(cells[0]?.getAttribute('aria-label')).toBe('1 by 1');
        expect(cells[7]?.getAttribute('aria-label')).toBe('2 by 2');
        cells[7]!.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
        await settle();
        expect(cells.filter((cell) => cell.dataset.on === 'true')).toHaveLength(4);
        cells[7]!.click();
        await settle();
        expect(editorOf(wrapper).getHTML().match(/<tr>/g)).toHaveLength(2);
    });

    it('carries the table content styles on the editable area', async () => {
        const wrapper = await mountEditor();
        const classes = editorOf(wrapper).view.dom.className;
        expect(classes).toContain('[&_th]:bg-muted/50');
        expect(classes).toContain('[&_.selectedCell]:inset-ring-2');
        expect(classes).toContain('[&_.selectedCell]:inset-ring-primary');
    });

    it('clamps a pasted span and keeps no other cell attribute', async () => {
        const wrapper = await mountEditor({ modelValue: '' });
        const editor = editorOf(wrapper);
        editor.view.pasteHTML(
            '<table style="width:9999px"><colgroup><col style="width:50px"></colgroup><tbody><tr>' +
                '<td colspan="9999" style="text-align:right" onclick="x()" colwidth="50">a</td></tr></tbody></table>',
            new Event('paste') as ClipboardEvent,
        );
        await settle();
        const html = editor.getHTML();
        expect(html).toContain('colspan="20"');
        expect(html).not.toMatch(/style=|onclick|colwidth|colgroup/);
    });
});
