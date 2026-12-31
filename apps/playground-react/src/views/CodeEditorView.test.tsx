import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CodeEditorView } from './CodeEditorView';

/**
 * The editors are the real ones, built with the real library a few ticks after the mount. What
 * is pinned here is the page's intent: the twelve editors in the Vue page's order, the eight kinds
 * of mark in the first, and the field's id and description on the content element the library
 * creates, which is the control the label has to name.
 */

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

// jsdom lays nothing out, so a `Range` has no rectangles at all; the editor asks a range for them
// when it scrolls the caret into view.
if (typeof Range.prototype.getClientRects !== 'function') {
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect = () => new DOMRect();
}

async function editors(container: HTMLElement): Promise<HTMLElement[]> {
    await waitFor(() => expect(container.querySelectorAll('.cm-content')).toHaveLength(12));
    return [...container.querySelectorAll<HTMLElement>('.cm-content')];
}

describe('the code editor page', () => {
    it('renders its blocks in the Vue page order', () => {
        const { container } = render(<CodeEditorView />);
        const text = container.textContent ?? '';
        const at = [
            'Every kind of mark',
            'No grammar at all',
            'Switch the grammar',
            'Go to a line',
            'Problems from the server',
            'A new text from the server',
            'Diagnostics',
            'Tab indents',
            'Read-only',
            'A shorter box',
            'Limits and states',
            'When the editor cannot load',
            'Beside the fields it ships with',
            'Usage',
        ].map((title) => text.indexOf(title));

        expect(at.every((index) => index >= 0)).toBe(true);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
        expect(container.querySelectorAll('[data-slot="code-editor"]')).toHaveLength(12);
    });

    it('draws a mark of every syntax role in the first editor', async () => {
        const { container } = render(<CodeEditorView />);
        const [first] = await editors(container);

        const colours = new Set(
            [...first!.querySelectorAll('span')].map((span) => getComputedStyle(span).color),
        );
        for (const role of [
            'tag',
            'attribute',
            'string',
            'keyword',
            'number',
            'comment',
            'meta',
            'invalid',
        ]) {
            expect(colours).toContain(`var(--syntax-${role})`);
        }
    });

    it('makes only the read-only editor read-only', async () => {
        const { container } = render(<CodeEditorView />);
        const all = await editors(container);

        expect(all.map((content) => content.getAttribute('contenteditable'))).toEqual([
            'true',
            'true',
            'true',
            'true',
            'true',
            'true',
            'true',
            'true',
            'false',
            'true',
            'true',
            'true',
        ]);
    });

    it('hands the field its id and its note on the content element', async () => {
        const { container } = render(<CodeEditorView />);
        const all = await editors(container);
        const content = all[11]!;
        const label = [...container.querySelectorAll('label')].find(
            (element) => element.textContent === 'Job sheet template',
        )!;

        expect(content.id).toBe(label.htmlFor);
        expect(content.getAttribute('aria-label')).toBe('Job sheet template');
        expect(
            document.getElementById(content.getAttribute('aria-describedby')!)?.textContent,
        ).toContain('handlebar');
    });

    function buttonNamed(container: HTMLElement, name: string): HTMLButtonElement {
        return [...container.querySelectorAll<HTMLButtonElement>('button')].find(
            (button) => button.textContent?.trim() === name,
        )!;
    }

    it('moves the caret to a section of the outline', async () => {
        const { container } = render(<CodeEditorView />);
        const all = await editors(container);

        act(() => buttonNamed(container, 'Parts').click());

        expect(all[3]!.contains(document.activeElement)).toBe(true);
        expect(document.getSelection()?.anchorNode?.textContent).toContain('Parts');
        // A height below the default least height takes effect.
        const box = all[3]!.closest<HTMLElement>('[data-slot="code-editor"]')!;
        expect(box.style.height).toBe('180px');
        expect(box.style.minHeight).not.toBe('320px');
    });

    it('selects the misspelt key the stand-in server reports', async () => {
        const { container } = render(<CodeEditorView />);
        await editors(container);
        vi.useFakeTimers();

        act(() => buttonNamed(container, 'Check with the server').click());
        await act(() => vi.advanceTimersByTimeAsync(600));

        expect(
            [...container.querySelectorAll('[role="status"]')]
                .map((element) => element.textContent)
                .join(' '),
        ).toContain('Line 3: {bench_nmae}');
    });

    it('marks the empty note invalid, with its placeholder', async () => {
        const { container } = render(<CodeEditorView />);
        const all = await editors(container);
        const box = container.querySelectorAll<HTMLElement>('[data-slot="code-editor"]')[10]!;

        expect(box.getAttribute('aria-invalid')).toBe('true');
        expect(box.style.maxHeight).toBe('200px');
        expect(box.querySelector('.cm-placeholder')?.textContent).toContain('collect the bike');
        expect(all[10]!.getAttribute('aria-invalid')).toBe('true');
    });

    it("lists the job card's three problems under its editor", async () => {
        const { container } = render(<CodeEditorView />);
        await editors(container);
        const box = container.querySelectorAll<HTMLElement>('[data-slot="code-editor"]')[6]!;
        const list = box.querySelector('[data-slot="code-editor-problems"]');
        expect(list?.getAttribute('aria-label')).toBe('Problems: 3');
        expect(list?.querySelectorAll('button')).toHaveLength(3);
    });
});
