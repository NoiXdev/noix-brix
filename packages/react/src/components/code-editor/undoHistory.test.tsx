import { foldEffect, foldedRanges } from '@codemirror/language';
import { EditorSelection, EditorState, StateField } from '@codemirror/state';
import { EditorView, runScopeHandlers } from '@codemirror/view';
import { act, cleanup, render } from '@testing-library/react';
import { basicSetup } from 'codemirror';
import { createRef } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CodeEditor, type CodeEditorHandle, type CodeEditorProps } from './index';

// What the undo history holds after a value from outside, and what `clearHistory` empties. Every
// step is a real transaction, undone by the key the editor binds.

afterEach(cleanup);
// The editor measures its text in a frame, which jsdom cannot: it has no rectangles for a range.
const { getClientRects } = Range.prototype;
beforeAll(async () => {
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    // Loaded once here, so that the wait below is for a module already in the cache.
    await import('./syntaxTheme');
});
afterAll(() => {
    Range.prototype.getClientRects = getClientRects;
});

/** The editor's own undo and redo, as its keys reach them. */
const press = (view: EditorView, key: string): boolean =>
    runScopeHandlers(
        view,
        new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true }),
        'editor',
    );
const type = (view: EditorView, from: number, insert: string, to = from): void =>
    view.dispatch({ changes: { from, to, insert }, userEvent: 'input.type' });
const text = (view: EditorView): string => view.state.doc.toString();

async function start(props: CodeEditorProps) {
    const handle = createRef<CodeEditorHandle>();
    const changed = vi.fn();
    const editor = (next: CodeEditorProps) => (
        <CodeEditor ref={handle} onValueChange={changed} {...next} />
    );
    const { rerender } = render(editor(props));
    for (let attempt = 0; handle.current!.view === null && attempt < 200; attempt += 1) {
        await act(() => new Promise<void>((done) => setTimeout(done, 5)));
    }
    return {
        view: handle.current!.view!,
        handle: handle.current!,
        /** A value the parent sets by itself, in a commit of its own. */
        give: async (value: string) => {
            await act(async () => {});
            rerender(editor({ ...props, value }));
        },
        changed,
    };
}

describe('the undo history', () => {
    it('takes no value from outside as a step', async () => {
        const { view, give, changed } = await start({ value: 'chain' });
        act(() => type(view, 5, ' and cassette'));
        await give('Chain replaced by the workshop');
        changed.mockClear();

        act(() => press(view, 'z'));
        expect(text(view)).toBe('Chain replaced by the workshop');
        expect(changed).not.toHaveBeenCalled();

        act(() => type(view, 0, '1. '));
        expect(text(view)).toBe('1. Chain replaced by the workshop');
        act(() => press(view, 'z'));
        expect(text(view)).toBe('Chain replaced by the workshop');
    });

    it('keeps the older steps until it is cleared', async () => {
        const edit = async () => {
            const started = await start({ value: 'chain and cassette' });
            act(() => type(started.view, 5, '', 18));
            await started.give('brakes');
            return started;
        };
        const kept = await edit();
        act(() => press(kept.view, 'z'));
        expect(text(kept.view)).toContain(' and cassette');

        const cleared = await edit();
        act(() => cleared.handle.clearHistory());
        act(() => press(cleared.view, 'z'));
        expect(text(cleared.view)).toBe('brakes');
    });

    it('forgets the undo and the redo steps, and records the next ones', async () => {
        const { view, handle } = await start({ value: 'a' });
        act(() => type(view, 1, 'b'));
        act(() => press(view, 'z'));
        act(() => handle.clearHistory());
        act(() => press(view, 'y'));
        expect(text(view)).toBe('a');

        act(() => type(view, 1, 'c'));
        act(() => press(view, 'z'));
        expect(text(view)).toBe('a');
        act(() => press(view, 'y'));
        expect(text(view)).toBe('ac');
    });

    it('changes nothing else in the editor, and reports nothing', async () => {
        const edits = StateField.define<number>({
            create: () => 0,
            update: (count, transaction) => (transaction.docChanged ? count + 1 : count),
        });
        const { view, handle, changed } = await start({
            value: 'one\ntwo\nthree\nfour',
            extensions: [edits],
            maxLength: 40,
            contentAttributes: { 'aria-label': 'Job sheet' },
            placeholder: 'Empty',
        });
        act(() => type(view, 0, 'x'));
        const selection = EditorSelection.create([
            EditorSelection.cursor(1),
            EditorSelection.range(5, 7),
        ]);
        act(() => view.dispatch({ selection, effects: foldEffect.of({ from: 8, to: 14 }) }));
        const content = view.contentDOM;
        const line = content.querySelector('.cm-line');
        changed.mockClear();

        act(() => handle.clearHistory());

        expect(handle.view).toBe(view);
        expect(view.contentDOM).toBe(content);
        expect(content.querySelector('.cm-line')).toBe(line);
        expect(view.state.selection.eq(selection)).toBe(true);
        expect(foldedRanges(view.state).size).toBe(1);
        expect(view.state.field(edits)).toBe(1);
        expect(content.getAttribute('aria-label')).toBe('Job sheet');
        expect(changed).not.toHaveBeenCalled();
        // The length limit still holds, so its slot is the one the editor was built with.
        act(() => type(view, 0, 'y'.repeat(40)));
        expect(text(view)).toBe('xone\ntwo\nthree\nfour');
    });

    it('is cleared under a filter that refuses every change without text', async () => {
        const refuse = EditorState.transactionFilter.of((transaction) =>
            transaction.docChanged ? transaction : [],
        );
        const { view, handle } = await start({ value: 'a', extensions: [refuse] });
        act(() => type(view, 1, 'b'));
        act(() => handle.clearHistory());
        act(() => press(view, 'z'));
        expect(text(view)).toBe('ab');
        act(() => type(view, 2, 'c'));
        act(() => press(view, 'z'));
        expect(text(view)).toBe('ab');
    });

    // The limit the docblock states: a second provider of the same field keeps it in the
    // configuration, so its steps are not dropped with the family's own.
    it("keeps the steps where the caller's extensions bring a history of their own", async () => {
        const { view, handle } = await start({ value: 'a', extensions: [basicSetup] });
        act(() => type(view, 1, 'b'));
        act(() => handle.clearHistory());
        act(() => press(view, 'z'));
        expect(text(view)).toBe('a');
    });

    it('does nothing before the view exists', () => {
        const handle = createRef<CodeEditorHandle>();
        render(<CodeEditor ref={handle} value="a" />);
        expect(() => handle.current!.clearHistory()).not.toThrow();
    });
});
