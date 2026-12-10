import type { Extension } from '@codemirror/state';
import { html } from '@codemirror/lang-html';
import { EditorView, ViewPlugin } from '@codemirror/view';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type ComponentProps, StrictMode, useState } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CodeEditor } from './CodeEditor';

/**
 * The grammar is a development dependency of this package and nothing else: the component takes
 * its languages through the `extensions` prop, which is the reason no grammar is a peer. A suite
 * still needs one to have a mark to measure.
 */

/**
 * The real library, with one thing added: a count of the views built. Several cases turn on
 * whether a view was CONSTRUCTED rather than on what it drew — a view built after the component
 * went away is detached, so it appends nothing to the document and the DOM cannot tell. The
 * subclass inherits every static the component uses, so nothing else about the suite changes.
 */
const { built, library } = vi.hoisted(() => ({
    built: { count: 0 },
    library: { module: null as object | null },
}));
vi.mock('codemirror', async (importOriginal) => {
    const real = await importOriginal<typeof import('codemirror')>();
    class CountingView extends real.EditorView {
        constructor(...args: ConstructorParameters<typeof real.EditorView>) {
            built.count += 1;
            super(...args);
        }
    }
    library.module = { ...real, EditorView: CountingView };
    return library.module;
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * `@codemirror/lint`, recorded as it is loaded: an editor given no diagnostics never loads it. Each
 * `setDiagnostics` the family dispatches is counted too, so a case can say when it syncs.
 */
const { lintLoads, lintSyncs, lintBroken } = vi.hoisted(() => ({
    lintLoads: { count: 0 },
    lintSyncs: { count: 0 },
    lintBroken: { value: false },
}));
vi.mock('@codemirror/lint', async (importOriginal) => {
    lintLoads.count += 1;
    const real = await importOriginal<typeof import('@codemirror/lint')>();
    return {
        ...real,
        setDiagnostics: (...args: Parameters<typeof real.setDiagnostics>) => {
            // A stand-in for a library that arrives broken: the family's catch takes it.
            if (lintBroken.value) throw new Error('the lint library is broken');
            lintSyncs.count += 1;
            return real.setDiagnostics(...args);
        },
    };
});

type Props = ComponentProps<typeof CodeEditor>;
interface Handle {
    readonly view: EditorView | null;
    readonly focus: () => void;
    readonly revealLine: (line: number) => void;
    readonly insertAtCursor: (text: string) => void;
}

/** The line the selection head sits on, 1-based. */
function headLine(view: EditorView): number {
    return view.state.doc.lineAt(view.state.selection.main.head).number;
}

function mountEditor(props: Props): {
    container: HTMLElement;
    handle: { current: Handle | null };
    rerender: (next: Props) => void;
    unmount: () => void;
} {
    const handle: { current: Handle | null } = { current: null };
    const view = render(<CodeEditor ref={handle} {...props} />);
    return {
        container: view.container,
        handle,
        rerender: (next) => view.rerender(<CodeEditor ref={handle} {...next} />),
        unmount: view.unmount,
    };
}

/**
 * The modules the component imports when it mounts, loaded once before any case. `flush` polls a
 * bounded number of ticks, which is time enough for a module already loaded and not for the first,
 * cold import of the library: under a full run's load the Vue suite's first case to mount an editor
 * ran out of ticks before the import arrived (141 ms, "the editor never rendered its content
 * element"), and this suite has the same shape. Loaded here, the first case's import resolves from
 * the module cache as every later one does.
 */
beforeAll(async () => {
    await Promise.all([
        import('codemirror'),
        import('@codemirror/state'),
        import('@codemirror/view'),
        import('./syntaxTheme'),
    ]);
});

/**
 * The library is imported dynamically inside the effect, so the view exists a few microtasks
 * after the mount. Waiting on a real timer is what lets those imports settle; polling for the
 * content element is what keeps the wait from being a guess.
 */
async function flush(container: HTMLElement): Promise<void> {
    for (let attempt = 0; attempt < 50; attempt += 1) {
        if (container.querySelector('.cm-content')) return;
        await act(() => new Promise<void>((done) => setTimeout(done, 0)));
    }
    throw new Error('the editor never rendered its content element');
}

function settle(): Promise<void> {
    return act(() => new Promise<void>((done) => setTimeout(done, 0)));
}

function contentElement(container: HTMLElement): HTMLElement {
    const content = container.querySelector('.cm-content');
    if (!(content instanceof HTMLElement)) throw new Error('the editor rendered no content');
    return content;
}

function documentText(container: HTMLElement): string {
    return contentElement(container).textContent ?? '';
}

/**
 * Wait until a mark reads each of `texts`, polling on a real timer up to a bound. The library
 * parses a document in slices: the first has a budget of 20 ms, and what it does not reach is
 * parsed on a later timer, with the marks drawn when the tree changes. On a loaded machine the
 * first slice runs out, so the content element can exist, with its text, before any mark does.
 */
async function parsed(container: HTMLElement, ...texts: string[]): Promise<void> {
    const marked = (text: string): boolean =>
        [...contentElement(container).querySelectorAll('span')].some(
            (span) => span.textContent === text,
        );
    for (let attempt = 0; attempt < 300; attempt += 1) {
        if (texts.every(marked)) return;
        await act(() => new Promise<void>((done) => setTimeout(done, 10)));
    }
    throw new Error(`no mark appeared for ${JSON.stringify(texts.filter((t) => !marked(t)))}`);
}

/** The colour declared on every mark reading `text` — one value, or a throw if they disagree. */
function colourOf(container: HTMLElement, text: string): string {
    const marks = [...contentElement(container).querySelectorAll('span')].filter(
        (span) => span.textContent === text,
    );
    if (marks.length === 0) {
        throw new Error(
            `no mark reads ${JSON.stringify(text)}: nothing parsed the document, or the grammar ` +
                'tagged it differently',
        );
    }
    const colours = new Set(marks.map((mark) => getComputedStyle(mark).color));
    if (colours.size !== 1) {
        throw new Error(
            `the ${marks.length} marks reading ${JSON.stringify(text)} disagree: ` +
                [...colours].join(', '),
        );
    }
    return [...colours][0]!;
}

/** The font style of the first mark reading `text`, which only one group sets. */
function fontStyleOf(container: HTMLElement, text: string): string {
    const mark = [...contentElement(container).querySelectorAll('span')].find(
        (span) => span.textContent === text,
    );
    if (!mark) throw new Error(`no mark reads ${JSON.stringify(text)}`);
    return getComputedStyle(mark).fontStyle;
}

function insertAtCursor(handle: { current: Handle | null }, text: string): void {
    act(() => handle.current!.insertAtCursor(text));
}

/**
 * The view, reached the way the library means an extension to reach it: a plugin through the
 * `extensions` prop, the public road to it rather than a back door into private state.
 */
function captureView(into: { view?: EditorView }): Extension {
    return ViewPlugin.define((view) => {
        into.view = view;
        return {};
    });
}

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('CodeEditor', () => {
    describe('colour', () => {
        /*
         * What these cases measure is the declaration a mark is handed, read off the mark itself:
         * the role string goes into the generated stylesheet verbatim and reaches the rendered
         * mark. jsdom does not implement `var()`, so the painted colour is read on the
         * playground's page in a real browser, not here.
         */
        it('hands the mark its role rather than a resolved colour', async () => {
            const { container } = mountEditor({
                value: '<section class="lede">1</section>',
                extensions: [html()],
            });
            await flush(container);
            await parsed(container, 'section');

            expect(colourOf(container, 'section')).toBe('var(--syntax-tag)');
        });

        it('draws its marks after the content element when the first parse slice runs out', async () => {
            // The library gives the first parse slice 20 ms; a clock that jumps past it makes that
            // slice end at once, which is what a loaded machine does. The marks then arrive when
            // a later slice has parsed the document.
            let now = 0;
            const clock = vi.spyOn(Date, 'now').mockImplementation(() => (now += 1000));
            const { container } = mountEditor({
                value: '<section class="lede">1</section>',
                extensions: [html()],
            });
            await flush(container);
            const early = [...contentElement(container).querySelectorAll('span')].some(
                (span) => span.textContent === 'section',
            );
            clock.mockRestore();
            await parsed(container, 'section');

            expect(early).toBe(false);
            expect(colourOf(container, 'section')).toBe('var(--syntax-tag)');
        });

        it('hands each kind of mark the role for its own group', async () => {
            const { container } = mountEditor({
                value: [
                    '<!doctype html>',
                    '<style>a{width:3px}</style>',
                    '<section class="lede">',
                    '<!-- note -->',
                ].join('\n'),
                extensions: [html()],
            });
            await flush(container);
            await parsed(
                container,
                '<!doctype html>',
                'section',
                'class',
                '"lede"',
                'width',
                '3px',
                '<!-- note -->',
            );

            // Seven of the eight roles, through one grammar; `--syntax-invalid` has no mark in
            // this fragment and is covered by `syntaxTheme.test.ts`.
            const expected = [
                ['<!doctype html>', 'var(--syntax-meta)'],
                ['section', 'var(--syntax-tag)'],
                ['class', 'var(--syntax-attribute)'],
                ['"lede"', 'var(--syntax-string)'],
                ['width', 'var(--syntax-keyword)'],
                ['3px', 'var(--syntax-number)'],
                ['<!-- note -->', 'var(--syntax-comment)'],
            ];

            expect(expected.map(([text]) => [text, colourOf(container, text!)])).toEqual(expected);
            expect(fontStyleOf(container, '<!-- note -->')).toBe('italic');
            expect(fontStyleOf(container, 'section')).not.toBe('italic');
        });
    });

    describe('chrome', () => {
        function editorSheet(): string {
            return [...document.querySelectorAll('style')]
                .map((style) => style.textContent ?? '')
                .join('\n');
        }

        /** The contract's entries for the chrome, read from the file the gate reads. */
        const indicators = (
            JSON.parse(
                readFileSync(
                    resolve(
                        dirname(fileURLToPath(import.meta.url)),
                        '../../../../tokens/src/contract.json',
                    ),
                    'utf8',
                ),
            ) as {
                indicators: { ink: string; alpha?: number; over?: string; enforced?: boolean }[];
            }
        ).indicators;

        it('paints the gutter at the share the contract measures', async () => {
            const entry = indicators.find(
                (indicator) =>
                    indicator.ink === '--code-foreground' &&
                    indicator.over === '--code-surface' &&
                    indicator.enforced !== false,
            );
            if (entry?.alpha === undefined) throw new Error('the contract has no gutter entry');
            const { container } = mountEditor({ value: 'a' });
            await flush(container);

            const rule = editorSheet().match(/[^{}]*\.cm-gutters[^{}]*\{[^{}]*color-mix[^{}]*\}/);
            expect(rule?.[0]).toContain(
                `color-mix(in oklab, var(--code-foreground) ${Math.round(entry.alpha * 100)}%, transparent)`,
            );
        });

        it('paints the selection from its own role, which the contract records', async () => {
            expect(indicators.some((indicator) => indicator.ink === '--code-selection')).toBe(true);
            const { container } = mountEditor({ value: 'a' });
            await flush(container);

            const rule = editorSheet().match(
                /[^{}]*\.cm-selectionBackground[^{}]*\{[^{}]*code-selection[^{}]*\}/,
            );
            expect(rule?.[0]).toContain('::selection');
            expect(rule?.[0]).toContain('background: var(--code-selection)');
            expect(rule?.[0]).not.toContain('--primary');
        });

        it('puts no ground behind the active line, whatever the library would draw', async () => {
            const { container } = mountEditor({ value: 'one\ntwo' });
            await flush(container);

            const line = container.querySelector('.cm-activeLine');
            if (!(line instanceof HTMLElement)) throw new Error('no active line was drawn');
            expect(['transparent', 'rgba(0, 0, 0, 0)']).toContain(
                getComputedStyle(line).backgroundColor,
            );
        });
    });

    describe('the two-way binding', () => {
        it('reports the document when it is edited', async () => {
            const onValueChange = vi.fn();
            const { container, handle } = mountEditor({ value: 'a', onValueChange });
            await flush(container);

            insertAtCursor(handle, 'b');

            expect(onValueChange.mock.calls).toEqual([['ba']]);
        });

        it('keeps its own document when no value is given', async () => {
            const onValueChange = vi.fn();
            const { container, handle } = mountEditor({ defaultValue: 'a', onValueChange });
            await flush(container);
            expect(documentText(container)).toBe('a');

            insertAtCursor(handle, 'b');
            await settle();

            expect(documentText(container)).toBe('ba');
            expect(onValueChange.mock.calls).toEqual([['ba']]);
        });

        it('re-seeds the document when the value arrives from outside', async () => {
            const onValueChange = vi.fn();
            const { container, rerender } = mountEditor({ value: 'first', onValueChange });
            await flush(container);

            act(() => rerender({ value: 'second', onValueChange }));

            expect(documentText(container)).toBe('second');
            // Pinned, as in the Vue family: the callback says the document CHANGED, not that a
            // person typed, so an external value is echoed straight back.
            expect(onValueChange.mock.calls).toEqual([['second']]);
        });

        it('keeps the caret where it is when a parent writes back while typing', async () => {
            /*
             * The pending mark, measured by where the next character lands. A parent that writes
             * back something it has CHANGED — an upper-casing here — would otherwise have its
             * value re-seed the whole document in the middle of a keystroke, the caret would map
             * to the start of the replaced range, and the next character would land in front of
             * what came before. Measured: with the mark ignored, this case reads `bA`.
             */
            const handle: { current: Handle | null } = { current: null };
            function Parent() {
                const [value, setValue] = useState('');
                return (
                    <CodeEditor
                        ref={handle}
                        value={value}
                        onValueChange={(next) => setValue(next.toUpperCase())}
                    />
                );
            }
            const { container } = render(<Parent />);
            await flush(container);

            insertAtCursor(handle, 'a');
            await settle();
            expect(documentText(container)).toBe('a');

            insertAtCursor(handle, 'b');
            await settle();

            expect(documentText(container)).toBe('ab');
        });

        /*
         * A value set from outside while the user types (review focus 3). The parent here holds
         * its value and does not take the edits, so the document runs ahead of it; what it then
         * writes is external, and is held against what the document already says.
         */
        describe('a value set from outside after an edit', () => {
            it('moves neither the caret nor the callback when it equals the document', async () => {
                const onValueChange = vi.fn();
                const held: { view?: EditorView } = {};
                const { container, handle, rerender } = mountEditor({
                    value: 'abc',
                    onValueChange,
                    extensions: [captureView(held)],
                });
                await flush(container);
                act(() => held.view!.dispatch({ selection: { anchor: 3 } }));
                insertAtCursor(handle, 'd');
                await settle();
                act(() => held.view!.dispatch({ selection: { anchor: 2 } }));
                const dispatch = vi.spyOn(EditorView.prototype, 'dispatch');

                act(() => rerender({ value: 'abcd', onValueChange, extensions: [] }));
                await settle();

                expect(documentText(container)).toBe('abcd');
                expect(held.view!.state.selection.main.head).toBe(2);
                expect(dispatch).not.toHaveBeenCalled();
                expect(onValueChange.mock.calls).toEqual([['abcd']]);
            });

            // The Vue family's watch fires when the value changes and at no other time, so a
            // render that leaves the value where it was does not hold the document to it.
            it('is not reapplied by a render that leaves the value where it was', async () => {
                const onValueChange = vi.fn();
                const { container, handle, rerender } = mountEditor({
                    value: 'abc',
                    onValueChange,
                });
                await flush(container);
                insertAtCursor(handle, 'x');
                await settle();
                const dispatch = vi.spyOn(EditorView.prototype, 'dispatch');

                act(() => rerender({ value: 'abc', onValueChange, className: 'max-w-xl' }));

                expect(documentText(container)).toBe('xabc');
                expect(dispatch).not.toHaveBeenCalled();
                expect(onValueChange.mock.calls).toEqual([['xabc']]);
            });

            it('replaces the content and echoes it when it differs', async () => {
                const onValueChange = vi.fn();
                const { container, handle, rerender } = mountEditor({
                    value: 'abc',
                    onValueChange,
                });
                await flush(container);
                insertAtCursor(handle, 'x');
                await settle();
                expect(documentText(container)).toBe('xabc');

                act(() => rerender({ value: 'fresh', onValueChange }));

                expect(documentText(container)).toBe('fresh');
                // The edit, then the echo of the re-seed. The mark the edit left is cleared by
                // the commit that answered it, so it cannot swallow this later value.
                expect(onValueChange.mock.calls).toEqual([['xabc'], ['fresh']]);
            });
        });

        /*
         * Decided, not inherited: the Vue `modelValue` is required, so the Vue family has no such
         * case. A parent that stops giving a value hands the document to the editor as it is, as
         * `RichEditor` does: nothing is re-seeded (not to `defaultValue`, not to the empty
         * string) and nothing is reported, edits are still reported, and a later string is a value
         * from outside again. Each case fails if the component falls back to `defaultValue`.
         */
        describe('a value that is withdrawn', () => {
            it('leaves the document, the caret and the callback as they are', async () => {
                const onValueChange = vi.fn();
                const held: { view?: EditorView } = {};
                const { container, rerender } = mountEditor({
                    value: 'abc',
                    defaultValue: 'zzz',
                    onValueChange,
                    extensions: [captureView(held)],
                });
                await flush(container);
                act(() => held.view!.dispatch({ selection: { anchor: 2 } }));

                act(() => rerender({ defaultValue: 'zzz', onValueChange }));
                await settle();

                expect(documentText(container)).toBe('abc');
                expect(held.view!.state.selection.main.head).toBe(2);
                expect(onValueChange).not.toHaveBeenCalled();
            });

            it('reports an edit after it once, and keeps the edit through a further render', async () => {
                const onValueChange = vi.fn();
                const { container, handle, rerender } = mountEditor({
                    value: 'abc',
                    defaultValue: 'zzz',
                    onValueChange,
                });
                await flush(container);
                act(() => rerender({ defaultValue: 'zzz', onValueChange }));

                insertAtCursor(handle, 'x');
                await settle();
                act(() => rerender({ defaultValue: 'zzz', onValueChange, className: 'max-w-xl' }));
                await settle();

                expect(documentText(container)).toBe('xabc');
                expect(onValueChange.mock.calls).toEqual([['xabc']]);
            });

            it('takes a later string as a value from outside, and echoes it once', async () => {
                const onValueChange = vi.fn();
                const { container, rerender } = mountEditor({
                    value: 'abc',
                    defaultValue: 'zzz',
                    onValueChange,
                });
                await flush(container);
                act(() => rerender({ defaultValue: 'zzz', onValueChange }));
                await settle();

                act(() => rerender({ value: 'fresh', defaultValue: 'zzz', onValueChange }));

                expect(documentText(container)).toBe('fresh');
                expect(onValueChange.mock.calls).toEqual([['fresh']]);
            });

            it('keeps a document that ran ahead of the value the parent held', async () => {
                const onValueChange = vi.fn();
                const held: { view?: EditorView } = {};
                const { container, handle, rerender } = mountEditor({
                    value: 'abc',
                    onValueChange,
                    extensions: [captureView(held)],
                });
                await flush(container);
                act(() => held.view!.dispatch({ selection: { anchor: 3 } }));
                insertAtCursor(handle, 'd');
                await settle();
                expect(documentText(container)).toBe('abcd');

                act(() => rerender({ onValueChange, extensions: [] }));
                await settle();

                expect(documentText(container)).toBe('abcd');
                expect(onValueChange.mock.calls).toEqual([['abcd']]);
            });
        });
    });

    it('replaces the selection with the inserted text and takes focus back', async () => {
        const { container, handle } = mountEditor({ value: 'abcdef' });
        await flush(container);

        act(() => handle.current!.view!.dispatch({ selection: { anchor: 1, head: 4 } }));
        insertAtCursor(handle, 'X');

        expect(documentText(container)).toBe('aXef');
        expect(document.activeElement).toBe(contentElement(container));
    });

    it('takes the content out of contenteditable while readonly, and puts it back', async () => {
        const { container, rerender } = mountEditor({ value: 'a' });
        await flush(container);
        expect(contentElement(container).getAttribute('contenteditable')).toBe('true');

        act(() => rerender({ value: 'a', readonly: true }));
        expect(contentElement(container).getAttribute('contenteditable')).toBe('false');

        act(() => rerender({ value: 'a', readonly: false }));
        expect(contentElement(container).getAttribute('contenteditable')).toBe('true');
    });

    it('starts readonly when the prop says so', async () => {
        const { container } = mountEditor({ value: 'a', readonly: true });
        await flush(container);

        expect(contentElement(container).getAttribute('contenteditable')).toBe('false');
    });

    it('reads its extensions once, when the editor is built', async () => {
        const held: { view?: EditorView } = {};
        const { container, rerender } = mountEditor({
            value: '<p>1</p>',
            extensions: [captureView(held)],
        });
        await flush(container);
        const first = held.view;
        const dispatch = vi.spyOn(EditorView.prototype, 'dispatch');

        act(() => rerender({ value: '<p>1</p>', extensions: [html()] }));

        expect(built.count).toBeGreaterThan(0);
        expect(held.view).toBe(first);
        expect(dispatch).not.toHaveBeenCalled();
        // Nothing parsed the text: the grammar handed over later never reached the editor.
        expect(contentElement(container).querySelector('span')).toBeNull();
    });

    describe('the consumer’s content attributes', () => {
        it('puts them on the content element the field has to name', async () => {
            const { container } = mountEditor({
                value: 'a',
                contentAttributes: {
                    id: 'job-sheet',
                    'aria-label': 'Job sheet template',
                    'aria-describedby': 'job-sheet-note',
                },
            });
            await flush(container);

            const content = contentElement(container);
            expect(content.id).toBe('job-sheet');
            expect(content.getAttribute('aria-label')).toBe('Job sheet template');
            expect(content.getAttribute('aria-describedby')).toBe('job-sheet-note');
        });

        it('applies a change to the running editor, and drops what is no longer named', async () => {
            const { container, rerender } = mountEditor({
                value: 'a',
                contentAttributes: { id: 'job-sheet', 'aria-describedby': 'job-sheet-note' },
            });
            await flush(container);

            act(() =>
                rerender({
                    value: 'a',
                    contentAttributes: { id: 'job-sheet', 'aria-label': 'Renamed' },
                }),
            );

            const content = contentElement(container);
            expect(content.getAttribute('aria-label')).toBe('Renamed');
            expect(content.getAttribute('aria-describedby')).toBeNull();
        });

        it('does not reconfigure the editor for a rebuilt object that says the same', async () => {
            const { container, rerender } = mountEditor({
                value: 'a',
                contentAttributes: { id: 'job-sheet' },
            });
            await flush(container);
            const dispatch = vi.spyOn(EditorView.prototype, 'dispatch');

            act(() => rerender({ value: 'a', contentAttributes: { id: 'job-sheet' } }));

            expect(dispatch).not.toHaveBeenCalled();
        });
    });

    describe('the box', () => {
        it('draws the box the Vue family draws, with the host inside it', () => {
            const { container } = mountEditor({ value: 'a' });

            const box = container.firstElementChild as HTMLElement;
            expect(box.getAttribute('data-slot')).toBe('code-editor');
            expect(box.style.minHeight).toBe('320px');
            expect(box.className).toBe(
                'border-muted-foreground focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background overflow-hidden rounded-lg border outline-none focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
            );
            expect(box.children).toHaveLength(1);
            expect(box.firstElementChild?.className).toBe('[min-height:inherit]');
        });

        it('takes attributes, a class and a style on the box, and keeps its slot', () => {
            const { container } = mountEditor({
                value: 'a',
                minHeight: '80px',
                className: 'max-w-xl',
                style: { width: '10rem' },
                id: 'template',
                ...({ 'data-slot': 'mine' } as object),
            });

            const box = container.firstElementChild as HTMLElement;
            expect(box.getAttribute('data-slot')).toBe('code-editor');
            expect(box.id).toBe('template');
            expect(box.className).toContain('max-w-xl');
            expect(box.style.minHeight).toBe('80px');
            expect(box.style.width).toBe('10rem');
        });
    });

    describe('lifetime', () => {
        // The library owns DOM, listeners and an injected stylesheet, and `destroy` is what
        // releases them. React removes the host whether or not that happened, so the call is
        // what the case reads.
        it('destroys the view when it is unmounted', async () => {
            const destroy = vi.spyOn(EditorView.prototype, 'destroy');
            const { container, unmount } = mountEditor({ value: 'a' });
            await flush(container);
            expect(destroy).not.toHaveBeenCalled();

            unmount();

            expect(destroy).toHaveBeenCalledTimes(1);
        });

        // Unmounting while the library's chunk is loading cleans up a run that has no view yet;
        // without the per-run flag the import's continuation would build a detached editor that
        // nothing will ever destroy. It appends nothing, so a count is what this case reads, and
        // it counts through a plugin, as the StrictMode case below does and for its reason: the
        // plugin is created by any view's constructor, whichever class the import answered with.
        it('builds no view at all when it is unmounted before the library settles', async () => {
            const life = { created: 0, destroyed: 0 };
            const counter = ViewPlugin.define(() => {
                life.created += 1;
                return {
                    destroy: () => {
                        life.destroyed += 1;
                    },
                };
            });
            const { unmount } = mountEditor({ value: 'a', extensions: [counter] });

            unmount();
            // The same three modules the effect imports, awaited here, so the effect's own
            // continuation has had its turn before the count is read, however cold the cache.
            await act(async () => {
                await Promise.all([
                    import('codemirror'),
                    import('@codemirror/state'),
                    import('./syntaxTheme'),
                ]);
            });
            await settle();
            await settle();

            expect(life).toEqual({ created: 0, destroyed: 0 });
        });

        it('builds one view under StrictMode, and leaves none after unmount', async () => {
            /*
             * StrictMode runs the build effect, its cleanup and the effect again, all before the
             * import settles. The first run is cancelled by its own cleanup, so it builds
             * nothing and there is nothing for it to destroy; the second builds the one view.
             * Unlike the chart, whose construction is synchronous, the double run therefore shows
             * as ONE build rather than a built-and-destroyed pair, and that is the assertion.
             *
             * Counted through a plugin rather than through the module mock above: the plugin is
             * created by each view's constructor and destroyed by its `destroy`, whichever class
             * built it. Measured: the two runs import the library in the same tick, and the mock
             * answers the second of two concurrent imports with the ORIGINAL module, so the
             * subclass's count read 0 here with an editor on the page.
             */
            const life = { created: 0, destroyed: 0 };
            const counter = ViewPlugin.define(() => {
                life.created += 1;
                return {
                    destroy: () => {
                        life.destroyed += 1;
                    },
                };
            });
            const { container, unmount } = render(
                <StrictMode>
                    <CodeEditor value="a" extensions={[counter]} />
                </StrictMode>,
            );
            await flush(container);
            await settle();

            expect(life).toEqual({ created: 1, destroyed: 0 });
            expect(container.querySelectorAll('.cm-editor')).toHaveLength(1);

            unmount();

            expect(life).toEqual({ created: 1, destroyed: 1 });
            expect(container.querySelectorAll('.cm-editor')).toHaveLength(0);
        });

        it('builds a fresh view on a second mount and destroys each once', async () => {
            built.count = 0;
            const destroy = vi.spyOn(EditorView.prototype, 'destroy');
            const first = mountEditor({ value: 'a' });
            await flush(first.container);
            first.unmount();
            const second = mountEditor({ value: 'b' });
            await flush(second.container);

            expect(built.count).toBe(2);
            expect(destroy).toHaveBeenCalledTimes(1);
            expect(documentText(second.container)).toBe('b');

            second.unmount();
            expect(destroy).toHaveBeenCalledTimes(2);
        });
    });

    describe('a failed load of the library', () => {
        const boom = new Error('the chunk did not arrive');
        let unhandled: unknown[] = [];
        const onUnhandled = (reason: unknown): void => {
            unhandled.push(reason);
        };

        // A module that carries a `then` is awaited like a promise, so giving the mocked library
        // one that rejects makes every `import('codemirror')` reject with `boom` itself, for as
        // long as it is there. The runner awaits a factory's result, so it is added afterwards.
        function failTheImport(): void {
            Object.defineProperty(library.module, 'then', {
                configurable: true,
                value: (_resolve: unknown, reject: (reason: unknown) => void) => {
                    reject(boom);
                },
            });
        }

        beforeEach(() => {
            unhandled = [];
            process.on('unhandledRejection', onUnhandled);
        });
        afterEach(() => {
            process.off('unhandledRejection', onUnhandled);
            Reflect.deleteProperty(library.module as object, 'then');
        });

        it('draws the fallback on the code surface, in the code ink', async () => {
            failTheImport();
            const { container } = mountEditor({
                value: 'a',
                textFallback: true,
                placeholder: 'Script',
                onLoadError: () => {},
            });
            await settle();
            await settle();
            const area = container.querySelector('textarea[data-slot="code-editor-fallback"]');
            const classes = area?.className.split(' ') ?? [];
            expect(classes).toEqual(
                expect.arrayContaining([
                    'bg-(--code-surface)',
                    'text-(--code-foreground)',
                    'caret-(--code-foreground)',
                    'placeholder:text-(--code-foreground)/55',
                ]),
            );
            expect(classes).not.toContain('bg-transparent');
        });

        it('calls onLoadError once with the thrown value, and logs nothing', async () => {
            failTheImport();
            const log = vi.spyOn(console, 'error').mockImplementation(() => {});
            const onLoadError = vi.fn();
            const { container } = mountEditor({ value: 'a', onLoadError });

            await settle();
            await settle();

            expect(onLoadError).toHaveBeenCalledTimes(1);
            expect(onLoadError).toHaveBeenCalledWith(boom);
            expect(log).not.toHaveBeenCalled();
            expect(container.querySelector('.cm-content')).toBeNull();
            expect(unhandled).toEqual([]);
        });

        it('calls the latest callback, and does not rebuild for a new identity', async () => {
            failTheImport();
            const first = vi.fn();
            const second = vi.fn();
            const { rerender } = mountEditor({ value: 'a', onLoadError: first });
            rerender({ value: 'a', onLoadError: second });

            await settle();
            await settle();

            expect(first).not.toHaveBeenCalled();
            expect(second).toHaveBeenCalledTimes(1);
        });

        it('calls it once under StrictMode', async () => {
            // The runner's import cache does not settle a second concurrent import of a failing
            // module, which is what StrictMode's two runs make, so here the load itself is
            // replaced: `Promise.all` is what the effect awaits, and it rejects in both runs.
            const log = vi.spyOn(console, 'error').mockImplementation(() => {});
            const onLoadError = vi.fn();
            const all = vi.spyOn(Promise, 'all').mockImplementation(() => Promise.reject(boom));
            render(
                <StrictMode>
                    <CodeEditor value="a" onLoadError={onLoadError} />
                </StrictMode>,
            );
            expect(all).toHaveBeenCalledTimes(2);
            all.mockRestore();

            await settle();
            await settle();

            expect(onLoadError).toHaveBeenCalledTimes(1);
            expect(onLoadError).toHaveBeenCalledWith(boom);
            expect(log).not.toHaveBeenCalled();
            expect(unhandled).toEqual([]);
        });

        it('logs the value with console.error when nothing listens', async () => {
            failTheImport();
            const log = vi.spyOn(console, 'error').mockImplementation(() => {});
            mountEditor({ value: 'a' });

            await settle();
            await settle();

            expect(log).toHaveBeenCalledTimes(1);
            expect(log).toHaveBeenCalledWith(boom);
            expect(unhandled).toEqual([]);
        });

        it('logs what a throwing onLoadError throws, once, and leaves no rejection', async () => {
            failTheImport();
            const log = vi.spyOn(console, 'error').mockImplementation(() => {});
            const thrown = new Error('the listener failed');
            const onLoadError = vi.fn(() => {
                throw thrown;
            });
            mountEditor({ value: 'a', onLoadError });

            await settle();
            await settle();

            expect(onLoadError).toHaveBeenCalledTimes(1);
            expect(onLoadError).toHaveBeenCalledWith(boom);
            // The load error itself went to the callback and is not logged; what the callback
            // threw is.
            expect(log).toHaveBeenCalledTimes(1);
            expect(log).toHaveBeenCalledWith(thrown);
            expect(unhandled).toEqual([]);
        });

        it('says nothing when the component is gone before the import settles', async () => {
            failTheImport();
            const log = vi.spyOn(console, 'error').mockImplementation(() => {});
            const onLoadError = vi.fn();
            const { unmount } = mountEditor({ value: 'a', onLoadError });

            unmount();
            await settle();
            await settle();

            expect(onLoadError).not.toHaveBeenCalled();
            expect(log).not.toHaveBeenCalled();
            expect(unhandled).toEqual([]);
        });

        describe('with textFallback', () => {
            function fallbackArea(container: HTMLElement): HTMLTextAreaElement | null {
                return container.querySelector('textarea[data-slot="code-editor-fallback"]');
            }

            it('draws a text fallback when the library fails', async () => {
                failTheImport();
                const onLoadError = vi.fn();
                const { container } = mountEditor({
                    value: '<p>1</p>',
                    textFallback: true,
                    onLoadError,
                });
                await settle();
                await settle();

                expect(onLoadError).toHaveBeenCalledTimes(1);
                expect(fallbackArea(container)?.value).toBe('<p>1</p>');
                expect(container.firstElementChild!.getAttribute('data-fallback')).toBe('true');
            });

            it('keeps the box empty without the fallback', async () => {
                failTheImport();
                const { container } = mountEditor({ value: 'a', onLoadError: () => {} });
                await settle();
                await settle();

                expect(fallbackArea(container)).toBeNull();
                expect(container.firstElementChild!.hasAttribute('data-fallback')).toBe(false);
            });

            it('reports edits in the fallback', async () => {
                failTheImport();
                const onValueChange = vi.fn();
                const { container } = mountEditor({
                    defaultValue: 'a',
                    textFallback: true,
                    onValueChange,
                    onLoadError: () => {},
                });
                await settle();
                await settle();

                act(() => {
                    fireEvent.change(fallbackArea(container)!, { target: { value: 'ab' } });
                });

                expect(onValueChange).toHaveBeenLastCalledWith('ab');
                expect(fallbackArea(container)!.value).toBe('ab');
            });

            it('keeps the fallback read-only and named', async () => {
                failTheImport();
                const { container } = mountEditor({
                    value: 'a',
                    textFallback: true,
                    readonly: true,
                    contentAttributes: { id: 'job-sheet', 'aria-label': 'Job sheet template' },
                    onLoadError: () => {},
                });
                await settle();
                await settle();

                const area = fallbackArea(container)!;
                expect(area.hasAttribute('readonly')).toBe(true);
                expect(area.id).toBe('job-sheet');
                expect(area.getAttribute('aria-label')).toBe('Job sheet template');
            });

            it('acts on the fallback through the handle', async () => {
                failTheImport();
                const onValueChange = vi.fn();
                const { container, handle } = mountEditor({
                    defaultValue: 'ab',
                    textFallback: true,
                    onValueChange,
                    onLoadError: () => {},
                });
                await settle();
                await settle();

                const area = fallbackArea(container)!;
                area.setSelectionRange(1, 1);
                insertAtCursor(handle, 'x');

                expect(onValueChange).toHaveBeenLastCalledWith('axb');
                expect(handle.current!.view).toBeNull();
                expect(document.activeElement).toBe(area);
            });

            it('holds an insertion through the handle to maxLength on the fallback', async () => {
                failTheImport();
                const onValueChange = vi.fn();
                const { container, handle } = mountEditor({
                    defaultValue: 'ab',
                    textFallback: true,
                    maxLength: 3,
                    onValueChange,
                    onLoadError: () => {},
                });
                await settle();
                await settle();

                const area = fallbackArea(container)!;
                area.setSelectionRange(1, 1);
                // Past the limit: refused whole, as the running view refuses it.
                insertAtCursor(handle, 'xy');
                expect(area.value).toBe('ab');
                expect(onValueChange).not.toHaveBeenCalled();

                // Over a selection, the same length passes.
                area.setSelectionRange(0, 2);
                insertAtCursor(handle, 'xyz');
                expect(onValueChange).toHaveBeenLastCalledWith('xyz');
            });

            it('carries maxLength, the placeholder and the invalid state on the fallback', async () => {
                failTheImport();
                const { container } = mountEditor({
                    value: '',
                    textFallback: true,
                    maxLength: 120,
                    placeholder: 'Template for the job sheet',
                    invalid: true,
                    onLoadError: () => {},
                });
                await settle();
                await settle();

                const area = fallbackArea(container)!;
                expect(area.maxLength).toBe(120);
                expect(area.placeholder).toBe('Template for the job sheet');
                expect(area.getAttribute('aria-invalid')).toBe('true');
                expect(container.firstElementChild!.getAttribute('aria-invalid')).toBe('true');
            });
        });
    });

    describe('the handle', () => {
        it('exposes the running view', async () => {
            const { container, handle, unmount } = mountEditor({ value: 'a' });
            await flush(container);

            expect(handle.current?.view).toBeInstanceOf(EditorView);
            expect(handle.current!.view!.state.doc.toString()).toBe('a');

            const exposed = handle.current!;
            unmount();
            expect(exposed.view).toBeNull();
        });

        it('dispatches through the exposed view', async () => {
            const onValueChange = vi.fn();
            const { container, handle } = mountEditor({ value: 'a', onValueChange });
            await flush(container);

            act(() => handle.current!.view!.dispatch({ changes: { from: 1, insert: 'b' } }));

            expect(onValueChange).toHaveBeenCalledWith('ab');
        });

        it('does nothing through the handle before the library settles', async () => {
            const onValueChange = vi.fn();
            const { container, handle } = mountEditor({ value: 'one\ntwo', onValueChange });
            const before = document.activeElement;

            expect(handle.current?.view).toBeNull();
            expect(() =>
                act(() => {
                    handle.current!.focus();
                    handle.current!.revealLine(2);
                    handle.current!.insertAtCursor('x');
                }),
            ).not.toThrow();
            expect(onValueChange).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(before);

            // And the view that arrives afterwards holds the document untouched.
            await flush(container);
            expect(handle.current!.view!.state.doc.toString()).toBe('one\ntwo');
        });

        it('holds no view once it is unmounted', async () => {
            const { container, handle, unmount } = mountEditor({ value: 'a' });
            await flush(container);
            const exposed = handle.current!;

            unmount();

            expect(exposed.view).toBeNull();
            expect(() => {
                exposed.focus();
                exposed.revealLine(1);
                exposed.insertAtCursor('x');
            }).not.toThrow();
        });

        it('focuses the editor', async () => {
            const { container, handle } = mountEditor({ value: 'a' });
            await flush(container);

            act(() => handle.current!.focus());

            expect(contentElement(container).contains(document.activeElement)).toBe(true);
        });

        it('reveals a line', async () => {
            const { container, handle } = mountEditor({ value: 'one\ntwo\nthree\nfour' });
            await flush(container);

            act(() => handle.current!.revealLine(3));

            const view = handle.current!.view!;
            expect(view.state.selection.main.head).toBe(view.state.doc.line(3).from);
            expect(contentElement(container).contains(document.activeElement)).toBe(true);
        });

        it('clamps a line out of range', async () => {
            const { container, handle } = mountEditor({ value: 'one\ntwo\nthree' });
            await flush(container);
            const view = handle.current!.view!;

            act(() => handle.current!.revealLine(99));
            expect(headLine(view)).toBe(3);
            expect(view.state.selection.main.head).toBe(view.state.doc.line(3).from);

            act(() => handle.current!.revealLine(0));
            expect(view.state.selection.main.head).toBe(0);
        });

        it('ignores a line that is not a number', async () => {
            const { container, handle } = mountEditor({ value: 'one\ntwo' });
            await flush(container);
            const view = handle.current!.view!;
            act(() => view.dispatch({ selection: { anchor: 5 } }));

            act(() => handle.current!.revealLine(Number.NaN));

            expect(view.state.selection.main.head).toBe(5);
        });
    });

    describe('limits and states', () => {
        it('changes nothing when no new prop is given', async () => {
            const { container } = mountEditor({ value: 'a' });
            await flush(container);

            const box = container.firstElementChild as HTMLElement;
            expect(box.hasAttribute('aria-invalid')).toBe(false);
            expect(box.hasAttribute('data-fallback')).toBe(false);
            expect(box.style.minHeight).toBe('320px');
            expect(box.style.height).toBe('');
            expect(box.style.maxHeight).toBe('');
            expect(box.querySelector('.cm-placeholder')).toBeNull();
            expect(contentElement(container).hasAttribute('aria-invalid')).toBe(false);
            expect(box.firstElementChild!.getAttribute('class')).toBe('[min-height:inherit]');
            expect(document.activeElement).toBe(document.body);
        });

        it('shows a placeholder on an empty document', async () => {
            const { container, rerender } = mountEditor({
                value: '',
                placeholder: 'Write the job sheet',
            });
            await flush(container);

            expect(container.querySelector('.cm-placeholder')?.textContent).toBe(
                'Write the job sheet',
            );

            rerender({ value: '', placeholder: 'Something else' });
            expect(container.querySelector('.cm-placeholder')?.textContent).toBe('Something else');
        });

        it('focuses on build with autoFocus', async () => {
            const { container } = mountEditor({ value: 'a', autoFocus: true });
            await flush(container);

            expect(contentElement(container).contains(document.activeElement)).toBe(true);
        });

        it('refuses an edit past maxLength', async () => {
            const { container, handle } = mountEditor({ defaultValue: 'abc', maxLength: 4 });
            await flush(container);
            const view = handle.current!.view!;

            act(() => view.dispatch({ changes: { from: 3, insert: 'de' } }));
            expect(view.state.doc.toString()).toBe('abc');

            act(() => view.dispatch({ changes: { from: 3, insert: 'd' } }));
            expect(view.state.doc.toString()).toBe('abcd');

            act(() => view.dispatch({ changes: { from: 0, to: 1 } }));
            expect(view.state.doc.toString()).toBe('bcd');
        });

        it('applies a longer value from outside', async () => {
            const { container, handle, rerender } = mountEditor({ value: 'abc', maxLength: 4 });
            await flush(container);

            rerender({ value: 'a much longer value', maxLength: 4 });

            expect(handle.current!.view!.state.doc.toString()).toBe('a much longer value');
        });

        it('marks the box and the content invalid', async () => {
            const { container, rerender } = mountEditor({ value: 'a', invalid: true });
            await flush(container);
            const box = container.firstElementChild as HTMLElement;

            expect(box.getAttribute('aria-invalid')).toBe('true');
            expect(box.className).toContain('aria-invalid:border-destructive');
            expect(contentElement(container).getAttribute('aria-invalid')).toBe('true');

            rerender({ value: 'a', invalid: false });
            expect(box.hasAttribute('aria-invalid')).toBe(false);
            expect(contentElement(container).hasAttribute('aria-invalid')).toBe(false);
        });

        it('fixes the height and caps the growth', async () => {
            const { container, rerender } = mountEditor({ value: 'a', height: '200px' });
            await flush(container);
            const box = container.firstElementChild as HTMLElement;
            expect(box.style.height).toBe('200px');

            rerender({ value: 'a', maxHeight: '480px' });
            expect(box.style.height).toBe('');
            expect(box.style.maxHeight).toBe('480px');
            expect(box.firstElementChild!.getAttribute('class')).toContain('[max-height:inherit]');
        });

        // jsdom lays nothing out, so the box's size is read off what CSS is handed: a minimum
        // above the height would win over it, and the box would not be the height asked for.
        // Mixed units, because jsdom folds a `min()` of one unit into a `calc()`.
        it('lets a height or a cap below the minimum take effect', async () => {
            const { container, rerender } = mountEditor({ value: 'a', height: '12rem' });
            await flush(container);
            const box = container.firstElementChild as HTMLElement;
            expect(box.style.minHeight).toBe('min(320px, 12rem)');

            rerender({ value: 'a', maxHeight: '7.5rem', minHeight: '80px' });
            expect(box.style.minHeight).toBe('min(80px, 7.5rem)');

            rerender({ value: 'a', height: '12rem', maxHeight: '9rem' });
            expect(box.style.minHeight).toBe('min(320px, 12rem, 9rem)');

            rerender({ value: 'a' });
            expect(box.style.minHeight).toBe('320px');
        });

        // Fails if: a value that is no CSS length goes into the `min()`, which makes the whole
        // declaration invalid, so the box loses its 320px minimum.
        it('builds the minimum only from lengths', async () => {
            const { container, rerender } = mountEditor({ value: 'a' });
            await flush(container);
            const box = container.firstElementChild as HTMLElement;
            const cases: Array<Record<string, string | null | undefined>> = [
                { height: '' },
                { height: null },
                { height: 'auto' },
                { maxHeight: 'none' },
                { height: '  ', maxHeight: 'none' },
            ];
            for (const sizes of cases) {
                // `null` arrives from untyped callers; the prop's type has no room for it.
                rerender({ value: 'a', ...sizes } as Props);
                expect({ sizes, min: box.style.minHeight }).toEqual({ sizes, min: '320px' });
            }
            // A length beside a keyword still yields the smaller of the lengths.
            rerender({ value: 'a', height: 'auto', maxHeight: '12rem' });
            expect(box.style.minHeight).toBe('min(320px, 12rem)');
            // A percentage is a length: `min()` takes it. In a parent of indefinite height it
            // resolves to nothing and the box ends content-tall (recorded, docs/residuals.md).
            rerender({ value: 'a', height: '100%' });
            expect(box.style.minHeight).toBe('min(320px, 100%)');
        });

        it('swaps the language without losing the document', async () => {
            const grammar = html();
            const { container, handle, rerender } = mountEditor({
                defaultValue: '<p>1</p>',
                language: grammar,
            });
            await flush(container);
            const view = handle.current!.view!;
            act(() =>
                view.dispatch({ changes: { from: 8, insert: '!' }, selection: { anchor: 9 } }),
            );
            await parsed(container, 'p');

            rerender({ defaultValue: '<p>1</p>' });

            expect(view.state.doc.toString()).toBe('<p>1</p>!');
            expect(view.state.selection.main.head).toBe(9);
            act(() => {
                contentElement(container).dispatchEvent(
                    new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }),
                );
            });
            expect(view.state.doc.toString()).toBe('<p>1</p>');
        });
    });

    /*
     * The guard decides whether the HOST ELEMENT is rendered, so the host is what is read: its
     * class is written at exactly one place in the component, and with the guard gone it is in
     * the markup.
     */
    it('renders its box without the host the library would own, where there is no document', () => {
        vi.stubGlobal('document', undefined);

        const markup = renderToString(<CodeEditor value="<p>1</p>" />);

        expect(markup).toContain('data-slot="code-editor"');
        expect(markup).not.toContain('min-height:inherit');
    });
});

describe('diagnostics, the problem list and the Tab hint', () => {
    const SRC = 'const job = {\n  bike: 1, bkie: 2,\n};';
    const ERROR = {
        line: 2,
        column: 12,
        severity: 'error' as const,
        message: 'Unknown field "bkie". Did you mean "bike"?',
    };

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

    /** Polls on a real timer, and fails rather than returning quietly when the wait runs out. */
    async function until(check: () => boolean, what = 'the condition'): Promise<void> {
        for (let attempt = 0; attempt < 200; attempt += 1) {
            if (check()) return;
            await act(() => new Promise<void>((done) => setTimeout(done, 5)));
        }
        throw new Error(`${what} never held`);
    }

    it('never loads the lint library without diagnostics, and draws no list', async () => {
        const before = lintLoads.count;
        const { container } = mountEditor({ value: SRC });
        await flush(container);
        await settle();
        expect(lintLoads.count).toBe(before);
        expect(container.querySelector('.cm-gutter-lint')).toBeNull();
        expect(container.querySelector('[data-slot="code-editor-problems"]')).toBeNull();
        expect(container.querySelector('[role="status"]')).toBeNull();
    });

    it('marks the span and the line, before the line numbers', async () => {
        const { container } = mountEditor({ value: SRC, diagnostics: [ERROR] });
        await flush(container);
        await until(() => container.querySelector('.cm-lintRange-error') !== null);
        const gutters = [...container.querySelectorAll('.cm-gutter')];
        expect(gutters[0]?.classList.contains('cm-gutter-lint')).toBe(true);
        expect(container.querySelector('.cm-lint-marker-error')).not.toBeNull();
        // The word that starts at the column, without the colon after it.
        expect(container.querySelector('.cm-lintRange-error')?.textContent).toBe('bkie');
    });

    it('lists each problem as a button named by line, column, severity and message', async () => {
        const { container } = mountEditor({
            value: SRC,
            diagnostics: [
                ERROR,
                { from: 6, to: 9, severity: 'warning', message: 'Unused.' },
                { line: 99, severity: 'hint', message: 'Clamped.' },
                { severity: 'error', message: 'Dropped: no place.' },
            ],
        });
        await flush(container);
        const list = container.querySelector('ul[data-slot="code-editor-problems"]')!;
        expect(list.getAttribute('aria-label')).toBe('Problems: 3');
        const buttons = [...list.querySelectorAll('button')];
        expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
            'Line 1, column 7, warning: Unused.',
            'Line 2, column 12, error: Unknown field "bkie". Did you mean "bike"?',
            'Line 3, column 1, hint: Clamped.',
        ]);
        expect(buttons[1]!.textContent).toContain('2:12');
        expect(buttons.every((button) => button.type === 'button')).toBe(true);
    });

    it('moves the caret to a problem on a press, and focuses the editor', async () => {
        const { container, handle } = mountEditor({ value: SRC, diagnostics: [ERROR] });
        await flush(container);
        act(() =>
            container
                .querySelector<HTMLButtonElement>('[data-slot="code-editor-problems"] button')!
                .click(),
        );
        expect(handle.current?.view?.state.selection.main.head).toBe(SRC.indexOf('bkie'));
        expect(handle.current?.view?.hasFocus).toBe(true);
    });

    it('says the count politely when it changes, and hides the list on request', async () => {
        const { container, rerender } = mountEditor({ value: SRC, diagnostics: [] });
        await flush(container);
        rerender({ value: SRC, diagnostics: [ERROR] });
        expect(container.querySelector('[role="status"]')?.textContent).toBe('Problems: 1');
        rerender({ value: SRC, diagnostics: [ERROR], diagnosticsList: false });
        expect(container.querySelector('[data-slot="code-editor-problems"]')).toBeNull();
    });

    it('clears the marks when the diagnostics are emptied', async () => {
        const { container, rerender } = mountEditor({ value: SRC, diagnostics: [ERROR] });
        await flush(container);
        await until(() => container.querySelector('.cm-lintRange-error') !== null);
        rerender({ value: SRC, diagnostics: [] });
        await until(() => container.querySelector('.cm-lintRange-error') === null);
        expect(container.querySelector('.cm-lintRange-error')).toBeNull();
    });

    it('shows the Tab hint only while focused, with tabHint="focus", hidden from readers', async () => {
        const { container } = mountEditor({ value: SRC, tabHint: 'focus' });
        await flush(container);
        const hint = () => container.querySelector('[data-slot="code-editor-tab-hint"]');
        expect(hint()).toBeNull();
        fireEvent.focus(contentElement(container));
        expect(hint()?.getAttribute('aria-hidden')).toBe('true');
        expect(hint()?.textContent).toBe('Tab indents · Esc then Tab leaves');
        expect([...hint()!.querySelectorAll('kbd')].map((key) => key.textContent)).toEqual([
            'Tab',
            'Esc',
            'Tab',
        ]);
        fireEvent.blur(contentElement(container));
        expect(hint()).toBeNull();
    });

    it('draws no Tab hint by default', async () => {
        const { container } = mountEditor({ value: SRC });
        await flush(container);
        fireEvent.focus(contentElement(container));
        expect(container.querySelector('[data-slot="code-editor-tab-hint"]')).toBeNull();
        expect(contentElement(container).getAttribute('aria-describedby')).toBeNull();
    });

    it('syncs the marks when the diagnostics change by content, not when the text does', async () => {
        const { container, handle, rerender } = mountEditor({ value: SRC, diagnostics: [ERROR] });
        await flush(container);
        await until(
            () => lintSyncs.count > 0 && container.querySelector('.cm-lintRange-error') !== null,
        );
        const view = handle.current!.view!;
        const after = lintSyncs.count;
        // Typing is not a change of diagnostics, nor is a re-render with an equal inline array.
        act(() => view.dispatch({ changes: { from: 0, insert: '// ' } }));
        rerender({ value: view.state.doc.toString(), diagnostics: [{ ...ERROR }] });
        await settle();
        expect(lintSyncs.count).toBe(after);
        // The library mapped the mark through the edit: it is still on its word.
        expect(container.querySelector('.cm-lintRange-error')?.textContent).toBe('bkie');
        // A changed list is, and the view is the same object afterwards.
        rerender({
            value: view.state.doc.toString(),
            diagnostics: [{ ...ERROR, message: 'Still unknown.' }],
        });
        await until(() => lintSyncs.count === after + 1, 'the sync of a changed list');
        expect(handle.current!.view).toBe(view);
    });

    it('caps the list and scrolls inside it, and draws the first 200 with one line for the rest', async () => {
        const many = Array.from({ length: 250 }, (_, index) => ({
            from: index % SRC.length,
            severity: 'hint' as const,
            message: `Problem ${index}`,
        }));
        const { container, rerender } = mountEditor({
            value: SRC,
            height: '240px',
            diagnostics: many,
        });
        await flush(container);
        const list = container.querySelector<HTMLElement>('[data-slot="code-editor-problems"]')!;
        expect(list.classList.contains('overflow-y-auto')).toBe(true);
        // A third of the box (jsdom folds the expression it is given).
        expect(['calc(240px / 3)', 'calc(80px)']).toContain(list.style.maxHeight);
        expect(list.querySelectorAll('button')).toHaveLength(200);
        expect([...list.querySelectorAll('li')].at(-1)!.textContent).toBe('and 50 more');
        expect(list.getAttribute('aria-label')).toBe('Problems: 250');
        rerender({ value: SRC, diagnostics: many });
        expect(list.style.maxHeight).toBe('160px');
    });

    it('draws a problem row with an underlined message and no wash under the pointer', async () => {
        const { container } = mountEditor({ value: SRC, diagnostics: [ERROR] });
        await flush(container);
        const button = container.querySelector('[data-slot="code-editor-problems"] button')!;
        expect([...button.classList].some((name) => name.startsWith('hover:bg'))).toBe(false);
        // The ring's gap is the surface the row sits on, not the page.
        expect(button.classList.contains('focus-visible:ring-offset-(--code-surface)')).toBe(true);
        const message = [...button.querySelectorAll('span')].at(-1)!;
        expect(message.textContent).toBe(ERROR.message);
        expect(message.classList.contains('underline')).toBe(true);
    });

    it('gives the Tab hint its room through the view theme, and draws it above the list', async () => {
        const { container, rerender } = mountEditor({
            value: SRC,
            tabHint: 'focus',
            diagnostics: [ERROR],
        });
        await flush(container);
        const content = contentElement(container);
        const room = () =>
            [...document.styleSheets]
                .flatMap((sheet) => [...sheet.cssRules])
                .filter(
                    (rule): rule is CSSStyleRule =>
                        rule instanceof CSSStyleRule &&
                        rule.style.paddingBottom === '26px' &&
                        content.matches(rule.selectorText),
                );
        await until(() => room().length > 0, 'the room rule');
        fireEvent.focus(content);
        const hint = container.querySelector('[data-slot="code-editor-tab-hint"]')!;
        // Positioned against the editor's own area, which the list is not part of.
        expect(hint.parentElement?.contains(container.querySelector('.cm-editor'))).toBe(true);
        expect(hint.parentElement?.contains(container.querySelector('ul'))).toBe(false);
        rerender({ value: SRC, tabHint: 'none', diagnostics: [ERROR] });
        await until(() => room().length === 0, 'the room going');
    });

    it('describes the editor with the Tab hint words while the hint is on', async () => {
        const { container, rerender } = mountEditor({
            value: SRC,
            tabHint: 'focus',
            contentAttributes: { 'aria-describedby': 'field-hint' },
        });
        await flush(container);
        await until(() =>
            (contentElement(container).getAttribute('aria-describedby') ?? '').includes(' '),
        );
        const ids = contentElement(container).getAttribute('aria-describedby')!.split(' ');
        expect(ids[0]).toBe('field-hint');
        const description = document.getElementById(ids[1]!);
        expect(description?.textContent).toBe(
            'Tab indents. Press Escape, then Tab, to leave the editor.',
        );
        expect(description?.classList.contains('sr-only')).toBe(true);
        rerender({
            value: SRC,
            tabHint: 'none',
            contentAttributes: { 'aria-describedby': 'field-hint' },
        });
        await until(
            () => contentElement(container).getAttribute('aria-describedby') === 'field-hint',
            'the description going',
        );
    });

    it('says once that the lint library could not be loaded', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        try {
            const { createDiagnosticsSync } = await import('./diagnostics');
            const reports: unknown[] = [];
            const sync = createDiagnosticsSync((failure) => reports.push(failure));
            lintBroken.value = true;
            const { container, handle } = mountEditor({ value: SRC });
            await flush(container);
            const view = handle.current!.view!;
            sync.sync(view, []);
            await until(() => reports.length > 0, 'the report');
            // A later change finds the same broken library, and says nothing more.
            sync.sync(view, []);
            await act(() => new Promise<void>((done) => setTimeout(done, 50)));
            expect(reports).toHaveLength(1);
        } finally {
            lintBroken.value = false;
            error.mockRestore();
        }
    });

    it('builds one view under StrictMode, with the marks', async () => {
        const { container } = render(
            <StrictMode>
                <CodeEditor value={SRC} diagnostics={[ERROR]} />
            </StrictMode>,
        );
        await flush(container);
        await until(() => container.querySelector('.cm-lintRange-error') !== null);
        expect(container.querySelectorAll('.cm-editor')).toHaveLength(1);
        expect(container.querySelectorAll('.cm-gutter-lint')).toHaveLength(1);
    });
});
