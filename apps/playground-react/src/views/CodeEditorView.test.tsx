import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CodeEditorView } from './CodeEditorView';

/**
 * The editors are the real ones, built with the real library a few ticks after the mount. What
 * is pinned here is the page's intent: the five editors in the Vue page's order, the eight kinds
 * of mark in the first, and the field's id and description on the content element the library
 * creates, which is the control the label has to name.
 */

afterEach(cleanup);

async function editors(container: HTMLElement): Promise<HTMLElement[]> {
    await waitFor(() => expect(container.querySelectorAll('.cm-content')).toHaveLength(5));
    return [...container.querySelectorAll<HTMLElement>('.cm-content')];
}

describe('the code editor page', () => {
    it('renders its blocks in the Vue page order', () => {
        const { container } = render(<CodeEditorView />);
        const text = container.textContent ?? '';
        const at = [
            'Every kind of mark',
            'No grammar at all',
            'Read-only',
            'A shorter box',
            'Beside the fields it ships with',
            'Usage',
        ].map((title) => text.indexOf(title));

        expect(at.every((index) => index >= 0)).toBe(true);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
        expect(container.querySelectorAll('[data-slot="code-editor"]')).toHaveLength(5);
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
            'false',
            'true',
            'true',
        ]);
    });

    it('hands the field its id and its note on the content element', async () => {
        const { container } = render(<CodeEditorView />);
        const all = await editors(container);
        const content = all[4]!;
        const label = [...container.querySelectorAll('label')].find(
            (element) => element.textContent === 'Job sheet template',
        )!;

        expect(content.id).toBe(label.htmlFor);
        expect(content.getAttribute('aria-label')).toBe('Job sheet template');
        expect(
            document.getElementById(content.getAttribute('aria-describedby')!)?.textContent,
        ).toContain('handlebar');
    });
});
