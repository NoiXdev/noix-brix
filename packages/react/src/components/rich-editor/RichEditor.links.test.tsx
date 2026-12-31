import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
import { RichEditor, type RichEditorProps } from './RichEditor';

/**
 * The link dialog opened inside a link, which edits or removes the whole of it, and the caller's
 * own rule for a link's target, at every place a person can add one. The Vue suite’s cases.
 */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(cleanup);

/** jsdom lays nothing out, so a `Range` has no rectangles; the library asks for them. */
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

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

async function at(first: RichEditorProps) {
    let props = first;
    const view = render(<RichEditor {...props} />);
    const root = view.container;
    const area = () => root.querySelector<HTMLElement>('.ProseMirror')!;
    for (let tries = 0; tries < 200 && area() === null; tries += 1) await settle();
    const run = async (edit: () => unknown) => {
        await act(async () => {
            await edit();
        });
        await settle();
    };
    const editor = () => (area() as HTMLElement & { editor: Editor }).editor;
    const field = () => document.querySelector<HTMLInputElement>('[role="dialog"] input');
    const button = (name: string) =>
        document.querySelector<HTMLButtonElement>(`[data-testid="rich-editor-link-${name}"]`)!;
    return {
        area,
        run,
        editor,
        /** The editor's HTML, without the fixed attributes every link carries. */
        html: () =>
            editor()
                .getHTML()
                .replace(/ (?:target|rel)="[^"]*"/g, ''),
        selection: () => [editor().state.selection.from, editor().state.selection.to],
        select: (at: number | { from: number; to: number }) =>
            run(() => editor().commands.setTextSelection(at)),
        tool: () => root.querySelector<HTMLElement>('[data-testid="rich-editor-link"]')!,
        open: () =>
            run(() => root.querySelector<HTMLElement>('[data-testid="rich-editor-link"]')!.click()),
        dialog: () => document.querySelector<HTMLElement>('[role="dialog"]'),
        field,
        button,
        press: (name: string) => run(() => button(name).click()),
        write: (text: string) =>
            run(() => editor().view.dispatch(editor().state.tr.insertText(text))),
        pasteText: (text: string) =>
            run(() => editor().view.pasteText(text, new Event('paste') as ClipboardEvent)),
        pasteHTML: (html: string) =>
            run(() => editor().view.pasteHTML(html, new Event('paste') as ClipboardEvent)),
        type: (url: string) => run(() => fireEvent.change(field()!, { target: { value: url } })),
        give: (next: Partial<RichEditorProps>) =>
            run(() => {
                props = { ...props, ...next };
                view.rerender(<RichEditor {...props} />);
            }),
    };
}

const LINKED =
    '<p>See <a href="https://example.com/wheels">the <strong>parts</strong> page</a> now</p>';

describe('RichEditor, the link under the caret', () => {
    it('opens the dialog filled, selected and worded for editing', async () => {
        const box = await at({ defaultValue: LINKED });
        await box.select(8);
        expect(box.tool().getAttribute('aria-label')).toBe('Link');
        await box.open();
        expect(box.dialog()?.textContent).toContain('Edit link');
        expect(box.dialog()?.textContent).toContain('The text of the link stays as it is.');
        expect(box.field()?.value).toBe('https://example.com/wheels');
        expect(document.activeElement).toBe(box.field());
        expect([box.field()?.selectionStart, box.field()?.selectionEnd]).toEqual([0, 26]);
        expect(box.button('confirm').textContent?.trim()).toBe('Save link');
        expect(box.button('remove').textContent?.trim()).toBe('Remove link');
        expect(box.button('remove').parentElement?.firstElementChild).toBe(box.button('remove'));
    });

    it('keeps today’s dialog outside a link, and over two of them', async () => {
        const box = await at({
            defaultValue:
                '<p>See <a href="https://example.com/a">one</a><a href="https://example.com/b">two</a></p>',
        });
        for (const range of [2, { from: 6, to: 10 }, { from: 2, to: 6 }]) {
            await box.select(range);
            await box.open();
            expect(box.dialog()?.textContent).toContain('Add a link');
            expect(box.field()?.value).toBe('https://');
            expect(box.button('remove')).toBeNull();
            await box.press('cancel');
        }
    });

    it('edits the link before a caret that stands between two', async () => {
        const box = await at({
            defaultValue:
                '<p><a href="https://example.com/a">one</a><a href="https://example.com/b">two</a></p>',
        });
        for (const [caret, target] of [
            [1, 'a'],
            [4, 'a'],
            [5, 'b'],
            [7, 'b'],
        ] as const) {
            await box.select(caret);
            await box.open();
            expect(box.field()?.value).toBe(`https://example.com/${target}`);
            await box.press('cancel');
        }
    });

    it('saves the target on the whole link, as one undo step that moves nothing', async () => {
        const box = await at({ defaultValue: LINKED });
        await box.select({ from: 6, to: 8 });
        await box.open();
        await box.type('https://example.com/spokes');
        await box.press('confirm');
        expect(box.dialog()).toBeNull();
        expect(box.html()).toBe(LINKED.replace('wheels', 'spokes'));
        expect(box.selection()).toEqual([6, 8]);
        await box.run(() => box.editor().commands.undo());
        expect(box.html()).toBe(LINKED);
    });

    it('removes the whole link and keeps its text, as one undo step', async () => {
        const box = await at({
            defaultValue: '<p>See <a href="https://example.com">example.com</a> now</p>',
        });
        await box.select(8);
        await box.open();
        await box.press('remove');
        expect(box.dialog()).toBeNull();
        expect(box.html()).toBe('<p>See example.com now</p>');
        expect(box.selection()).toEqual([8, 8]);
        for (let tries = 0; tries < 20 && document.activeElement !== box.area(); tries += 1) {
            await settle();
        }
        expect(document.activeElement === box.area()).toBe(true);
        await box.run(() => box.editor().commands.undo());
        expect(box.html()).toBe('<p>See <a href="https://example.com">example.com</a> now</p>');
    });

    it('refuses a target in the edit too, and keeps the link', async () => {
        const box = await at({ defaultValue: LINKED });
        await box.select(8);
        await box.open();
        await box.type('javascript:alert(1)');
        await box.press('confirm');
        expect(box.dialog()?.textContent).toContain('This link target is not allowed.');
        expect(box.html()).toBe(LINKED);
    });
});

describe('RichEditor, isAllowedLink', () => {
    const secure = (href: string) => href.startsWith('https:');

    it('is asked by the dialog, beside the library, and read live', async () => {
        const box = await at({ defaultValue: '<p>Spokes</p>', isAllowedLink: secure });
        await box.select({ from: 1, to: 7 });
        await box.open();
        await box.type('ftp://example.com/plan.pdf');
        await box.press('confirm');
        expect(box.dialog()?.textContent).toContain('This link target is not allowed.');
        expect(box.html()).toBe('<p>Spokes</p>');

        await box.give({ isAllowedLink: () => true });
        await box.press('confirm');
        expect(box.html()).toBe('<p><a href="ftp://example.com/plan.pdf">Spokes</a></p>');

        await box.open();
        await box.type('javascript:alert(1)');
        await box.press('confirm');
        expect(box.html()).toBe('<p><a href="ftp://example.com/plan.pdf">Spokes</a></p>');
    });

    it('keeps a stored link it refuses, which can be saved as it was', async () => {
        const stored = '<p><a href="ftp://example.com/plan.pdf">Plan</a></p>';
        const box = await at({ defaultValue: stored, isAllowedLink: secure });
        expect(box.html()).toBe(stored);
        await box.select(2);
        await box.open();
        await box.press('confirm');
        expect(box.dialog()).toBeNull();
        expect(box.html()).toBe(stored);
    });

    it.each([
        ['example.com', 'http://example.com'],
        ['https://example.com/a', 'https://example.com/a'],
        ['mara@example.com', 'mailto:mara@example.com'],
        ['www.example.com/a?b=1', 'http://www.example.com/a?b=1'],
    ])('is asked for the typed %s with what would be stored', async (typed, stored) => {
        const asked: string[] = [];
        let answer = false;
        const box = await at({
            defaultValue: '',
            isAllowedLink: (href) => {
                asked.push(href);
                return answer;
            },
        });
        await box.write(`${typed} `);
        expect(box.html()).toBe(`<p>${typed} </p>`);
        expect(new Set(asked)).toEqual(new Set([stored]));
        answer = true;
        await box.write(`${typed} `);
        expect(box.html()).toBe(`<p>${typed} <a href="${stored}">${typed}</a> </p>`);
    });

    it('holds for an address pasted as text, alone and over a selection', async () => {
        const box = await at({ defaultValue: '<p>Spokes</p>', isAllowedLink: secure });
        await box.select(7);
        await box.pasteText(' http://example.com/a');
        expect(box.html()).toBe('<p>Spokes http://example.com/a</p>');
        await box.pasteText(' https://example.com/b');
        expect(box.html()).toBe(
            '<p>Spokes http://example.com/a <a href="https://example.com/b">https://example.com/b</a></p>',
        );
        await box.select({ from: 1, to: 7 });
        await box.pasteText('http://example.com/c');
        expect(box.html()).toMatch(/^<p>http:\/\/example\.com\/c /);
        await box.select({ from: 1, to: 21 });
        await box.pasteText('https://example.com/d');
        expect(box.html()).toMatch(
            /^<p><a href="https:\/\/example\.com\/d">http:\/\/example\.com\/c<\/a> /,
        );
    });

    it('holds under a feature list as well', async () => {
        const box = await at({ defaultValue: '', features: ['link'], isAllowedLink: secure });
        await box.write('http://example.com/a ');
        await box.pasteHTML(
            '<p><a href="http://example.com">one</a> <a href="https://example.com">two</a></p>',
        );
        expect(box.html()).toContain(
            'http://example.com/a one <a href="https://example.com">two</a>',
        );
        expect(box.html()).not.toContain('href="http:');
    });

    it('takes the refused links out of pasted HTML, and keeps their text', async () => {
        const pasted =
            '<p><a href="http://example.com">one</a> <a href="https://example.com">two</a></p>';
        const box = await at({ defaultValue: '' });
        await box.pasteHTML(pasted);
        expect(box.html()).toContain('href="http://example.com"');
        await box.give({ defaultValue: '<p></p>', isAllowedLink: secure });
        await box.run(() => box.editor().commands.clearContent());
        await box.pasteHTML(pasted);
        expect(box.html()).toBe('<p>one <a href="https://example.com">two</a></p>');
    });
});
