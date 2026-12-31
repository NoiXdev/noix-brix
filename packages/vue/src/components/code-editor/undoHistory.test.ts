import { foldEffect, foldedRanges } from '@codemirror/language';
import { EditorSelection, EditorState, StateField } from '@codemirror/state';
import { EditorView, runScopeHandlers } from '@codemirror/view';
import { mount, type VueWrapper } from '@vue/test-utils';
import { basicSetup } from 'codemirror';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, shallowReactive, shallowRef } from 'vue';
import { CodeEditor, type CodeEditorHandle, type CodeEditorProps } from './index';

// What the undo history holds after a value from outside, and what `clearHistory` empties. Every
// step is a real transaction, undone by the key the editor binds.

const mounted: VueWrapper[] = [];
afterEach(() => mounted.splice(0).forEach((wrapper) => wrapper.unmount()));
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
    const handle = shallowRef<CodeEditorHandle | null>(null);
    const changed = vi.fn();
    const given = shallowReactive({ ...props });
    mounted.push(
        mount(
            defineComponent({
                render: () =>
                    h(CodeEditor, { ...given, ref: handle, 'onUpdate:modelValue': changed }),
            }),
            { attachTo: document.body },
        ),
    );
    for (let attempt = 0; handle.value!.view === null && attempt < 200; attempt += 1) {
        await new Promise<void>((done) => setTimeout(done, 5));
    }
    return {
        view: handle.value!.view!,
        handle: handle.value!,
        /** A value the parent sets by itself, after its answers to the edits before it. */
        give: async (value: string) => {
            await nextTick();
            given.modelValue = value;
            await nextTick();
        },
        changed,
    };
}

describe('the undo history', () => {
    it('takes no value from outside as a step', async () => {
        const { view, give, changed } = await start({ modelValue: 'chain' });
        type(view, 5, ' and cassette');
        await give('Chain replaced by the workshop');
        changed.mockClear();

        press(view, 'z');
        expect(text(view)).toBe('Chain replaced by the workshop');
        expect(changed).not.toHaveBeenCalled();

        type(view, 0, '1. ');
        expect(text(view)).toBe('1. Chain replaced by the workshop');
        press(view, 'z');
        expect(text(view)).toBe('Chain replaced by the workshop');
    });

    it('keeps the older steps until it is cleared', async () => {
        const edit = async () => {
            const started = await start({ modelValue: 'chain and cassette' });
            type(started.view, 5, '', 18);
            await started.give('brakes');
            return started;
        };
        const kept = await edit();
        press(kept.view, 'z');
        expect(text(kept.view)).toContain(' and cassette');

        const cleared = await edit();
        cleared.handle.clearHistory();
        press(cleared.view, 'z');
        expect(text(cleared.view)).toBe('brakes');
    });

    it('forgets the undo and the redo steps, and records the next ones', async () => {
        const { view, handle } = await start({ modelValue: 'a' });
        type(view, 1, 'b');
        press(view, 'z');
        handle.clearHistory();
        press(view, 'y');
        expect(text(view)).toBe('a');

        type(view, 1, 'c');
        press(view, 'z');
        expect(text(view)).toBe('a');
        press(view, 'y');
        expect(text(view)).toBe('ac');
    });

    it('changes nothing else in the editor, and reports nothing', async () => {
        const edits = StateField.define<number>({
            create: () => 0,
            update: (count, transaction) => (transaction.docChanged ? count + 1 : count),
        });
        const { view, handle, changed } = await start({
            modelValue: 'one\ntwo\nthree\nfour',
            extensions: [edits],
            maxLength: 40,
            contentAttributes: { 'aria-label': 'Job sheet' },
            placeholder: 'Empty',
        });
        type(view, 0, 'x');
        const selection = EditorSelection.create([
            EditorSelection.cursor(1),
            EditorSelection.range(5, 7),
        ]);
        view.dispatch({ selection, effects: foldEffect.of({ from: 8, to: 14 }) });
        const content = view.contentDOM;
        const line = content.querySelector('.cm-line');
        changed.mockClear();

        handle.clearHistory();

        expect(handle.view).toBe(view);
        expect(view.contentDOM).toBe(content);
        expect(content.querySelector('.cm-line')).toBe(line);
        expect(view.state.selection.eq(selection)).toBe(true);
        expect(foldedRanges(view.state).size).toBe(1);
        expect(view.state.field(edits)).toBe(1);
        expect(content.getAttribute('aria-label')).toBe('Job sheet');
        expect(changed).not.toHaveBeenCalled();
        // The length limit still holds, so its slot is the one the editor was built with.
        type(view, 0, 'y'.repeat(40));
        expect(text(view)).toBe('xone\ntwo\nthree\nfour');
    });

    it('is cleared under a filter that refuses every change without text', async () => {
        const refuse = EditorState.transactionFilter.of((transaction) =>
            transaction.docChanged ? transaction : [],
        );
        const { view, handle } = await start({ modelValue: 'a', extensions: [refuse] });
        type(view, 1, 'b');
        handle.clearHistory();
        press(view, 'z');
        expect(text(view)).toBe('ab');
        type(view, 2, 'c');
        press(view, 'z');
        expect(text(view)).toBe('ab');
    });

    // The limit the docblock states: a second provider of the same field keeps it in the
    // configuration, so its steps are not dropped with the family's own.
    it("keeps the steps where the caller's extensions bring a history of their own", async () => {
        const { view, handle } = await start({ modelValue: 'a', extensions: [basicSetup] });
        type(view, 1, 'b');
        handle.clearHistory();
        press(view, 'z');
        expect(text(view)).toBe('a');
    });

    it('does nothing before the view exists', () => {
        const wrapper = mount(CodeEditor, { props: { modelValue: 'a' } });
        mounted.push(wrapper);
        const handle = wrapper.vm as unknown as CodeEditorHandle;
        expect(() => handle.clearHistory()).not.toThrow();
    });
});
