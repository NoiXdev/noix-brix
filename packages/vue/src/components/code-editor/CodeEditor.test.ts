import { html } from '@codemirror/lang-html';
import { EditorView } from '@codemirror/view';
import { mount } from '@vue/test-utils';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import CodeEditor from './CodeEditor.vue';

/**
 * The grammar is a development dependency of this package and nothing else: the component takes
 * its languages through the `extensions` prop, which is the reason no grammar is a peer. A suite
 * still needs one to have a mark to measure.
 */

/**
 * The real library, with one thing added: a count of the views built. Two cases turn on whether a
 * view was CONSTRUCTED rather than on what it drew — a view built after the component went away
 * is detached, so it appends nothing to the document and the DOM cannot tell. The subclass
 * inherits every static the component uses (`theme`, `updateListener`, `lineWrapping`,
 * `editable`), so nothing else about the suite changes.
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

const mounted: ReturnType<typeof mount>[] = [];
function mountEditor(props: InstanceType<typeof CodeEditor>['$props']): ReturnType<typeof mount> {
    const wrapper = mount(CodeEditor, { props, attachTo: document.body });
    mounted.push(wrapper);
    return wrapper;
}

/**
 * The modules the component imports when it mounts, loaded once before any case. `flush` polls a
 * bounded number of ticks, which is time enough for a module already loaded and not for the first,
 * cold import of the library: under a full run's load the first case to mount an editor ran out of
 * ticks before the import arrived (141 ms, "the editor never rendered its content element").
 * Loaded here, the first case's import resolves from the module cache as every later one does.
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
 * The library is imported dynamically inside `onMounted`, so the view exists a few microtasks
 * after `mount` returns. Waiting on a real timer rather than on `nextTick` is what lets those
 * imports settle; polling for the content element is what keeps the wait from being a guess.
 */
async function flush(wrapper: ReturnType<typeof mount>): Promise<void> {
    for (let attempt = 0; attempt < 50; attempt += 1) {
        if (wrapper.element.querySelector('.cm-content')) return;
        await new Promise((resolve) => setTimeout(resolve, 0));
    }
    throw new Error('the editor never rendered its content element');
}

/** Drain the scheduler: a prop written from inside an event reaches the watch on a microtask. */
function settle(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, 0));
}

function contentElement(wrapper: ReturnType<typeof mount>): HTMLElement {
    const content = wrapper.element.querySelector('.cm-content');
    if (!(content instanceof HTMLElement)) throw new Error('the editor rendered no content');
    return content;
}

function documentText(wrapper: ReturnType<typeof mount>): string {
    return contentElement(wrapper).textContent ?? '';
}

/**
 * Wait until a mark reads each of `texts`, polling on a real timer up to a bound. The library
 * parses a document in slices: the first has a budget of 20 ms, and what it does not reach is
 * parsed on a later timer, with the marks drawn when the tree changes. On a loaded machine the
 * first slice runs out, so the content element can exist, with its text, before any mark does.
 */
async function parsed(wrapper: ReturnType<typeof mount>, ...texts: string[]): Promise<void> {
    const marked = (text: string): boolean =>
        [...contentElement(wrapper).querySelectorAll('span')].some(
            (span) => span.textContent === text,
        );
    for (let attempt = 0; attempt < 300; attempt += 1) {
        if (texts.every(marked)) return;
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error(`no mark appeared for ${JSON.stringify(texts.filter((t) => !marked(t)))}`);
}

/** The colour declared on every mark reading `text` — one value, or a throw if they disagree. */
function colourOf(wrapper: ReturnType<typeof mount>, text: string): string {
    const marks = [...contentElement(wrapper).querySelectorAll('span')].filter(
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
function fontStyleOf(wrapper: ReturnType<typeof mount>, text: string): string {
    const mark = [...contentElement(wrapper).querySelectorAll('span')].find(
        (span) => span.textContent === text,
    );
    if (!mark) throw new Error(`no mark reads ${JSON.stringify(text)}`);
    return getComputedStyle(mark).fontStyle;
}

function insertAtCursor(wrapper: ReturnType<typeof mount>, text: string): void {
    (wrapper.vm as unknown as { insertAtCursor: (value: string) => void }).insertAtCursor(text);
}

/** The handle the component exposes: what a parent reaches through a template ref. */
interface Handle {
    view: EditorView | null;
    focus: () => void;
    revealLine: (line: number) => void;
    insertAtCursor: (text: string) => void;
}
function handle(wrapper: ReturnType<typeof mount>): Handle {
    return wrapper.vm as unknown as Handle;
}

/** The line the selection head sits on, 1-based. */
function headLine(view: EditorView): number {
    return view.state.doc.lineAt(view.state.selection.main.head).number;
}

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('CodeEditor', () => {
    describe('colour', () => {
        /*
         * WHAT THESE TWO CASES MEASURE, AND WHAT THEY DO NOT.
         *
         * The claim this family rests on is that the library's `HighlightStyle` GENERATES A
         * STYLESHEET rather than painting a canvas: the role string goes into it verbatim and the
         * rule reaches the rendered mark, so the cascade is what resolves the colour and no
         * component here reads, converts or subscribes to a role. That is what is measured below
         * — the declaration a mark is handed, read off the mark itself.
         *
         * The last step, a browser substituting the custom property into that declaration, is NOT
         * measured here and cannot be: jsdom does not implement `var()` at all. Measured in
         * isolation on jsdom 27.4.0, with no library in the picture, a rule declaring a hex
         * computes to `rgb(…)` while the same rule declaring `var(--x)` comes back as the literal
         * string, through a stylesheet and through an inline style alike — while
         * `getPropertyValue('--x')` answers the hex. So a reader must not take these cases for
         * proof of the colour on the screen. The PAINTED colours are read in a real browser on the
         * playground's page, which is the one place the cascade, the library's injected rules and
         * the roles meet.
         */

        it('hands the mark its role rather than a resolved colour', async () => {
            const wrapper = mountEditor({
                modelValue: '<section class="lede">1</section>',
                extensions: [html()],
            });
            await flush(wrapper);
            await parsed(wrapper, 'section');

            // A tag name is read rather than a keyword because the grammar maps it to `tagName`
            // directly, with no parent-tag inheritance in between. The opening and the closing tag
            // are two marks of one kind, and `colourOf` refuses to answer if they differ.
            expect(colourOf(wrapper, 'section')).toBe('var(--syntax-tag)');
        });

        it('draws its marks after the content element when the first parse slice runs out', async () => {
            // The library gives the first parse slice 20 ms; a clock that jumps past it makes that
            // slice end at once, which is what a loaded machine does. The marks then arrive when
            // a later slice has parsed the document.
            let now = 0;
            const clock = vi.spyOn(Date, 'now').mockImplementation(() => (now += 1000));
            const wrapper = mountEditor({
                modelValue: '<section class="lede">1</section>',
                extensions: [html()],
            });
            await flush(wrapper);
            const early = [...contentElement(wrapper).querySelectorAll('span')].some(
                (span) => span.textContent === 'section',
            );
            clock.mockRestore();
            await parsed(wrapper, 'section');

            expect(early).toBe(false);
            expect(colourOf(wrapper, 'section')).toBe('var(--syntax-tag)');
        });

        it('hands each kind of mark the role for its own group', async () => {
            const wrapper = mountEditor({
                modelValue: [
                    '<!doctype html>',
                    '<style>a{width:3px}</style>',
                    '<section class="lede">',
                    '<!-- note -->',
                ].join('\n'),
                extensions: [html()],
            });
            await flush(wrapper);
            await parsed(
                wrapper,
                '<!doctype html>',
                'section',
                'class',
                '"lede"',
                'width',
                '3px',
                '<!-- note -->',
            );

            // Seven of the eight roles, through one grammar: a group pointed at the wrong role, or
            // a tag dropped from a group, lands here. `--syntax-invalid` has no mark in this
            // fragment — the grammar reports no error node for it — and is covered by
            // `syntaxTheme.test.ts`, which reads all eight out of the generated stylesheet.
            const expected = [
                ['<!doctype html>', 'var(--syntax-meta)'],
                ['section', 'var(--syntax-tag)'],
                ['class', 'var(--syntax-attribute)'],
                ['"lede"', 'var(--syntax-string)'],
                ['width', 'var(--syntax-keyword)'],
                ['3px', 'var(--syntax-number)'],
                ['<!-- note -->', 'var(--syntax-comment)'],
            ];

            expect(expected.map(([text]) => [text, colourOf(wrapper, text!)])).toEqual(expected);
            // The comment's second cue, which is the one group that carries one, beside a mark
            // that must not have picked it up.
            expect(fontStyleOf(wrapper, '<!-- note -->')).toBe('italic');
            expect(fontStyleOf(wrapper, 'section')).not.toBe('italic');
        });
    });

    describe('chrome', () => {
        /*
         * The gutter, the selection and the active line are measured by the contract and by the
         * playground in a real browser, where `var()` resolves. What a stylesheet-reading suite
         * can still pin is which roles and shares the editor hands the library, because each of
         * these three was changed after a measurement and a revert would pass every other case.
         * Read off the generated stylesheet as text, since jsdom resolves no `var()`.
         */
        function editorSheet(): string {
            return [...document.querySelectorAll('style')]
                .map((style) => style.textContent ?? '')
                .join('\n');
        }

        /**
         * The contract's entries for the two chrome values it holds, read from the file the gate
         * reads. The share the gutter is painted at is DERIVED from the entry rather than typed
         * here: a second literal beside the component's and the contract's would be a third
         * number coupled to the others by nothing.
         */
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
            const wrapper = mountEditor({ modelValue: 'a' });
            await flush(wrapper);

            const rule = editorSheet().match(/[^{}]*\.cm-gutters[^{}]*\{[^{}]*color-mix[^{}]*\}/);
            expect(rule?.[0]).toContain(
                `color-mix(in oklab, var(--code-foreground) ${Math.round(entry.alpha * 100)}%, transparent)`,
            );
        });

        it('paints the selection from its own role, which the contract records', async () => {
            expect(indicators.some((indicator) => indicator.ink === '--code-selection')).toBe(true);
            const wrapper = mountEditor({ modelValue: 'a' });
            await flush(wrapper);

            // One rule carries the three selectors it is written under, so none of them can fall
            // back to the library's own colour; this reads that rule's declaration.
            const rule = editorSheet().match(
                /[^{}]*\.cm-selectionBackground[^{}]*\{[^{}]*code-selection[^{}]*\}/,
            );
            expect(rule?.[0]).toContain('::selection');
            expect(rule?.[0]).toContain('background: var(--code-selection)');
            expect(rule?.[0]).not.toContain('--primary');
        });

        it('puts no ground behind the active line, whatever the library would draw', async () => {
            const wrapper = mountEditor({ modelValue: 'one\ntwo' });
            await flush(wrapper);

            const line = wrapper.element.querySelector('.cm-activeLine');
            if (!(line instanceof HTMLElement)) throw new Error('no active line was drawn');
            // The library's own dark fallback is a translucent blue, so a rule removed rather
            // than set to transparent answers with that colour and not with this.
            expect(['transparent', 'rgba(0, 0, 0, 0)']).toContain(
                getComputedStyle(line).backgroundColor,
            );
        });
    });

    describe('the two-way binding', () => {
        it('emits the document when it is edited', async () => {
            const wrapper = mountEditor({ modelValue: 'a' });
            await flush(wrapper);

            insertAtCursor(wrapper, 'b');

            expect(wrapper.emitted('update:modelValue')).toEqual([['ba']]);
        });

        it('re-seeds the document when the value arrives from outside', async () => {
            const wrapper = mountEditor({ modelValue: 'first' });
            await flush(wrapper);

            await wrapper.setProps({ modelValue: 'second' });

            expect(documentText(wrapper)).toBe('second');
            // Pinned rather than left to be discovered: the event says the document CHANGED, not
            // that a person typed, so an external value is echoed straight back. It terminates —
            // the watch compares the document before it dispatches — and under `v-model` the echo
            // writes the same string the parent just wrote, so nothing moves. A parent that reads
            // the event as "the user edited this" has to compare for itself.
            expect(wrapper.emitted('update:modelValue')).toEqual([['second']]);
        });

        it('keeps the caret where it is when a parent writes back while typing', async () => {
            /*
             * The flag the update listener sets, measured by where the next character lands.
             *
             * An identical write-back is already harmless: the watch compares the document first.
             * What needs the flag is a parent that writes back something it has CHANGED — a trim,
             * a normalisation, an upper-casing as here — because the watch would then re-seed the
             * whole document in the middle of a keystroke, and a caret inside a replaced range
             * maps to the start of it. The next character typed would land in front of what came
             * before, and the document would read backwards.
             */
            const parent: { wrapper?: ReturnType<typeof mount> } = {};
            parent.wrapper = mountEditor({
                modelValue: '',
                'onUpdate:modelValue': (value: string) => {
                    void parent.wrapper?.setProps({ modelValue: value.toUpperCase() });
                },
            });
            const wrapper = parent.wrapper;
            await flush(wrapper);

            insertAtCursor(wrapper, 'a');
            // The settle is what makes this case measure anything: the parent's write-back is a
            // prop change, so the watch runs on the scheduler rather than inside the keystroke.
            // Two inserts with nothing in between both land before any re-seed could, and the
            // case then passes with the guard taken out — measured, before this line existed.
            await settle();
            expect(documentText(wrapper)).toBe('a');

            insertAtCursor(wrapper, 'b');

            expect(documentText(wrapper)).toBe('ab');
        });
    });

    it('replaces the selection with the inserted text and takes focus back', async () => {
        const wrapper = mountEditor({ modelValue: 'abcdef' });
        await flush(wrapper);

        handle(wrapper).view!.dispatch({ selection: { anchor: 1, head: 4 } });
        insertAtCursor(wrapper, 'X');

        expect(documentText(wrapper)).toBe('aXef');
        expect(document.activeElement).toBe(contentElement(wrapper));
    });

    it('takes the content out of contenteditable while readonly, and puts it back', async () => {
        // `readonly` is live, so a consumer toggling it sees the editor change. The round trip is
        // part of the case: a compartment that was swapped once and never swapped back would pass
        // the first half of it.
        const wrapper = mountEditor({ modelValue: 'a' });
        await flush(wrapper);
        expect(contentElement(wrapper).getAttribute('contenteditable')).toBe('true');

        await wrapper.setProps({ readonly: true });
        expect(contentElement(wrapper).getAttribute('contenteditable')).toBe('false');

        await wrapper.setProps({ readonly: false });
        expect(contentElement(wrapper).getAttribute('contenteditable')).toBe('true');
    });

    it('starts readonly when the prop says so', async () => {
        const wrapper = mountEditor({ modelValue: 'a', readonly: true });
        await flush(wrapper);

        expect(contentElement(wrapper).getAttribute('contenteditable')).toBe('false');
    });

    /**
     * The content element is the library's, and a field has to name it. The prop is the route
     * that needs no library: the same thing is reachable through `extensions` as
     * `EditorView.contentAttributes.of(…)`, and a page that did it that way imported
     * `@codemirror/view` to put an id on a field.
     */
    describe('the consumer’s content attributes', () => {
        it('puts them on the content element the field has to name', async () => {
            const wrapper = mountEditor({
                modelValue: 'a',
                contentAttributes: {
                    id: 'job-sheet',
                    'aria-label': 'Job sheet template',
                    'aria-describedby': 'job-sheet-note',
                },
            });
            await flush(wrapper);

            const content = contentElement(wrapper);
            expect(content.id).toBe('job-sheet');
            expect(content.getAttribute('aria-label')).toBe('Job sheet template');
            expect(content.getAttribute('aria-describedby')).toBe('job-sheet-note');
        });

        it('applies a change to the running editor, and drops what is no longer named', async () => {
            // Live rather than read once: a field that gains an error names a second element in
            // `aria-describedby`, and one that loses it names none.
            const wrapper = mountEditor({
                modelValue: 'a',
                contentAttributes: { id: 'job-sheet', 'aria-describedby': 'job-sheet-note' },
            });
            await flush(wrapper);

            await wrapper.setProps({
                contentAttributes: { id: 'job-sheet', 'aria-label': 'Renamed' },
            });

            const content = contentElement(wrapper);
            expect(content.getAttribute('aria-label')).toBe('Renamed');
            expect(content.getAttribute('aria-describedby')).toBeNull();
        });
    });

    // The library owns DOM, listeners and an injected stylesheet, and `destroy` is what releases
    // them. Vue removes the host element whether or not that happened, so the element's absence
    // cannot show it — the call is what the case reads, the way the chart's suite counts its
    // subscriptions through the real function.
    it('destroys the view when it is unmounted', async () => {
        const destroy = vi.spyOn(EditorView.prototype, 'destroy');
        const wrapper = mountEditor({ modelValue: 'a' });
        await flush(wrapper);
        expect(destroy).not.toHaveBeenCalled();

        wrapper.unmount();

        expect(destroy).toHaveBeenCalledTimes(1);
    });

    // The library arrives in a chunk of its own, a tick or more after mount, and a mount followed
    // by a navigation is an ordinary gesture. Unmounting inside that window runs the teardown
    // against a view that does not exist yet; without the flag the import's continuation then
    // builds one with a null parent — a detached editor, listeners and all, that nothing will
    // ever destroy. It appends nothing, so the DOM cannot see it: the count of views built is
    // what this case reads.
    it('builds no view at all when it is unmounted before the library settles', async () => {
        built.count = 0;
        const destroy = vi.spyOn(EditorView.prototype, 'destroy');
        const wrapper = mountEditor({ modelValue: 'a' });

        wrapper.unmount();
        await settle();
        await settle();

        expect(built.count).toBe(0);
        expect(destroy).not.toHaveBeenCalled();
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
                value: (_resolve: unknown, reject: (reason: unknown) => void) => reject(boom),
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

        it('emits loadError once with the thrown value, and logs nothing', async () => {
            failTheImport();
            const log = vi.spyOn(console, 'error').mockImplementation(() => {});
            const onLoadError = vi.fn();
            const wrapper = mountEditor({ modelValue: 'a', onLoadError });

            await settle();
            await settle();

            expect(onLoadError).toHaveBeenCalledTimes(1);
            expect(onLoadError).toHaveBeenCalledWith(boom);
            expect(log).not.toHaveBeenCalled();
            expect(wrapper.element.querySelector('.cm-content')).toBeNull();
            expect(unhandled).toEqual([]);
        });

        // PROBED: `emit` runs a listener through the application's error handler, so a throw
        // reaches `app.config.errorHandler` once, with the thrown value, and is neither an
        // unhandled rejection nor a `console.error` of the component's own.
        it('hands what a throwing listener throws to the application error handler', async () => {
            failTheImport();
            const log = vi.spyOn(console, 'error').mockImplementation(() => {});
            const thrown = new Error('the listener failed');
            const onLoadError = vi.fn(() => {
                throw thrown;
            });
            const handler = vi.fn();
            const wrapper = mount(CodeEditor, {
                props: { modelValue: 'a', onLoadError },
                attachTo: document.body,
                global: { config: { errorHandler: handler } },
            });
            mounted.push(wrapper);

            await settle();
            await settle();

            expect(onLoadError).toHaveBeenCalledTimes(1);
            expect(handler).toHaveBeenCalledTimes(1);
            expect(handler.mock.calls[0]![0]).toBe(thrown);
            expect(log).not.toHaveBeenCalled();
            expect(unhandled).toEqual([]);
        });

        // Every spelling a consumer can listen with, through the same render the component sees.
        // `.once` is a real compiled template: it becomes `onLoadErrorOnce`, a different key.
        it('tells a `.once` listener from a compiled template, once, and logs nothing', async () => {
            failTheImport();
            const log = vi.spyOn(console, 'error').mockImplementation(() => {});
            const onLoadError = vi.fn();
            const wrapper = mount(
                {
                    components: { CodeEditor },
                    props: { handler: { type: Function, required: true } },
                    template: '<CodeEditor model-value="a" @load-error.once="handler" />',
                },
                { props: { handler: onLoadError }, attachTo: document.body },
            );
            mounted.push(wrapper);

            await settle();
            await settle();

            expect(onLoadError).toHaveBeenCalledTimes(1);
            expect(onLoadError).toHaveBeenCalledWith(boom);
            expect(log).not.toHaveBeenCalled();
            expect(unhandled).toEqual([]);
        });

        it('calls every handler of an array of handlers', async () => {
            failTheImport();
            const log = vi.spyOn(console, 'error').mockImplementation(() => {});
            const first = vi.fn();
            const second = vi.fn();
            const wrapper = mountEditor({
                modelValue: 'a',
                onLoadError: [first, second],
            } as never);
            await settle();
            await settle();

            expect(first).toHaveBeenCalledTimes(1);
            expect(second).toHaveBeenCalledTimes(1);
            expect(log).not.toHaveBeenCalled();
            expect(wrapper.element.querySelector('.cm-content')).toBeNull();
        });

        // Vue's `emit` reads a hyphenated key only for `update:*` model listeners, so this is not a
        // listener and the failure must be logged rather than swallowed.
        it('logs a failure when the only prop is a hyphenated `onLoad-error`', async () => {
            failTheImport();
            const log = vi.spyOn(console, 'error').mockImplementation(() => {});
            const handler = vi.fn();
            mountEditor({ modelValue: 'a', 'onLoad-error': handler } as never);

            await settle();
            await settle();

            expect(handler).not.toHaveBeenCalled();
            expect(log).toHaveBeenCalledTimes(1);
            expect(log).toHaveBeenCalledWith(boom);
        });

        it('logs the value with console.error when nothing listens', async () => {
            failTheImport();
            const log = vi.spyOn(console, 'error').mockImplementation(() => {});
            mountEditor({ modelValue: 'a' });

            await settle();
            await settle();

            expect(log).toHaveBeenCalledTimes(1);
            expect(log).toHaveBeenCalledWith(boom);
            expect(unhandled).toEqual([]);
        });

        it('says nothing when the component is gone before the import settles', async () => {
            failTheImport();
            const log = vi.spyOn(console, 'error').mockImplementation(() => {});
            const onLoadError = vi.fn();
            const wrapper = mountEditor({ modelValue: 'a', onLoadError });

            wrapper.unmount();
            await settle();
            await settle();

            expect(onLoadError).not.toHaveBeenCalled();
            expect(log).not.toHaveBeenCalled();
            expect(unhandled).toEqual([]);
        });

        // The case above is held by `emit` being a no-op on an unmounted instance, with or
        // without the component's own guard. With no listener the branch is `console.error`,
        // which nothing silences but that guard.
        it('logs nothing either when no one listens and the component is gone', async () => {
            failTheImport();
            const log = vi.spyOn(console, 'error').mockImplementation(() => {});
            const wrapper = mountEditor({ modelValue: 'a' });

            wrapper.unmount();
            await settle();
            await settle();

            expect(log).not.toHaveBeenCalled();
            expect(unhandled).toEqual([]);
        });

        describe('with textFallback', () => {
            function fallbackArea(wrapper: ReturnType<typeof mount>): HTMLTextAreaElement | null {
                return wrapper.element.querySelector('textarea[data-slot="code-editor-fallback"]');
            }

            it('draws a text fallback when the library fails', async () => {
                failTheImport();
                const onLoadError = vi.fn();
                const wrapper = mountEditor({
                    modelValue: '<p>1</p>',
                    textFallback: true,
                    onLoadError,
                });
                await settle();
                await settle();

                expect(onLoadError).toHaveBeenCalledTimes(1);
                expect(fallbackArea(wrapper)?.value).toBe('<p>1</p>');
                expect(wrapper.element.getAttribute('data-fallback')).toBe('true');
            });

            it('draws the fallback on the code surface, in the code ink', async () => {
                failTheImport();
                const wrapper = mountEditor({
                    modelValue: 'a',
                    textFallback: true,
                    placeholder: 'Script',
                    onLoadError: () => {},
                });
                await settle();
                await settle();
                const classes = fallbackArea(wrapper)?.className.split(' ') ?? [];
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

            it('keeps the box empty without the fallback', async () => {
                failTheImport();
                const wrapper = mountEditor({ modelValue: 'a', onLoadError: () => {} });
                await settle();
                await settle();

                expect(fallbackArea(wrapper)).toBeNull();
                expect(wrapper.element.hasAttribute('data-fallback')).toBe(false);
            });

            it('reports edits in the fallback', async () => {
                failTheImport();
                const wrapper = mountEditor({
                    modelValue: 'a',
                    textFallback: true,
                    onLoadError: () => {},
                });
                await settle();
                await settle();

                const area = fallbackArea(wrapper)!;
                area.value = 'ab';
                area.dispatchEvent(new Event('input'));

                expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['ab']);
            });

            it('keeps the fallback read-only and named', async () => {
                failTheImport();
                const wrapper = mountEditor({
                    modelValue: 'a',
                    textFallback: true,
                    readonly: true,
                    contentAttributes: { id: 'job-sheet', 'aria-label': 'Job sheet template' },
                    onLoadError: () => {},
                });
                await settle();
                await settle();

                const area = fallbackArea(wrapper)!;
                expect(area.hasAttribute('readonly')).toBe(true);
                expect(area.id).toBe('job-sheet');
                expect(area.getAttribute('aria-label')).toBe('Job sheet template');
            });

            it('acts on the fallback through the handle', async () => {
                failTheImport();
                const wrapper = mountEditor({
                    modelValue: 'ab',
                    textFallback: true,
                    onLoadError: () => {},
                });
                await settle();
                await settle();

                const area = fallbackArea(wrapper)!;
                area.setSelectionRange(1, 1);
                handle(wrapper).insertAtCursor('x');

                expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['axb']);
                expect(handle(wrapper).view).toBeNull();
                expect(document.activeElement).toBe(area);
            });

            it('holds an insertion through the handle to maxLength on the fallback', async () => {
                failTheImport();
                const wrapper = mountEditor({
                    modelValue: 'ab',
                    textFallback: true,
                    maxLength: 3,
                    onLoadError: () => {},
                });
                await settle();
                await settle();

                const area = fallbackArea(wrapper)!;
                area.setSelectionRange(1, 1);
                // Past the limit: refused whole, as the running view refuses it.
                handle(wrapper).insertAtCursor('xy');
                expect(area.value).toBe('ab');
                expect(wrapper.emitted('update:modelValue')).toBeUndefined();

                // Over a selection, the same length passes.
                area.setSelectionRange(0, 2);
                handle(wrapper).insertAtCursor('xyz');
                expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['xyz']);
            });

            it('carries maxLength, the placeholder and the invalid state on the fallback', async () => {
                failTheImport();
                const wrapper = mountEditor({
                    modelValue: '',
                    textFallback: true,
                    maxLength: 120,
                    placeholder: 'Template for the job sheet',
                    invalid: true,
                    onLoadError: () => {},
                });
                await settle();
                await settle();

                const area = fallbackArea(wrapper)!;
                expect(area.maxLength).toBe(120);
                expect(area.placeholder).toBe('Template for the job sheet');
                expect(area.getAttribute('aria-invalid')).toBe('true');
                expect(wrapper.element.getAttribute('aria-invalid')).toBe('true');
            });
        });
    });

    describe('the handle', () => {
        // Through a parent's template ref, which sees what `defineExpose` hands it and nothing
        // else: the test utilities' `vm` also reaches the component's private setup state.
        function mountWithRef(props: InstanceType<typeof CodeEditor>['$props']) {
            const held = ref<Handle | null>(null);
            const wrapper = mount(
                defineComponent({ render: () => h(CodeEditor, { ...props, ref: held }) }),
                { attachTo: document.body },
            );
            mounted.push(wrapper);
            return { wrapper, held };
        }

        it('exposes the running view', async () => {
            const { wrapper, held } = mountWithRef({ modelValue: 'a' });
            await flush(wrapper);

            expect(held.value?.view).toBeInstanceOf(EditorView);
            expect(held.value!.view!.state.doc.toString()).toBe('a');

            const exposed = held.value!;
            wrapper.unmount();
            expect(exposed.view).toBeNull();
        });

        it('dispatches through the exposed view', async () => {
            const onUpdate = vi.fn();
            const { wrapper, held } = mountWithRef({
                modelValue: 'a',
                'onUpdate:modelValue': onUpdate,
            });
            await flush(wrapper);

            held.value!.view!.dispatch({ changes: { from: 1, insert: 'b' } });

            expect(onUpdate).toHaveBeenCalledWith('ab');
        });

        it('does nothing through the handle before the library settles', async () => {
            const onUpdate = vi.fn();
            const { wrapper, held } = mountWithRef({
                modelValue: 'one\ntwo',
                'onUpdate:modelValue': onUpdate,
            });
            const before = document.activeElement;

            expect(held.value?.view).toBeNull();
            expect(() => {
                held.value!.focus();
                held.value!.revealLine(2);
                held.value!.insertAtCursor('x');
            }).not.toThrow();
            expect(onUpdate).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(before);

            // And the view that arrives afterwards holds the document untouched.
            await flush(wrapper);
            expect(held.value!.view!.state.doc.toString()).toBe('one\ntwo');
        });

        it('holds no view once it is unmounted', async () => {
            const { wrapper, held } = mountWithRef({ modelValue: 'a' });
            await flush(wrapper);
            const exposed = held.value!;

            wrapper.unmount();

            expect(exposed.view).toBeNull();
            expect(() => {
                exposed.focus();
                exposed.revealLine(1);
                exposed.insertAtCursor('x');
            }).not.toThrow();
        });

        it('focuses the editor', async () => {
            const wrapper = mountEditor({ modelValue: 'a' });
            await flush(wrapper);

            handle(wrapper).focus();

            expect(contentElement(wrapper).contains(document.activeElement)).toBe(true);
        });

        it('reveals a line', async () => {
            const wrapper = mountEditor({ modelValue: 'one\ntwo\nthree\nfour' });
            await flush(wrapper);

            handle(wrapper).revealLine(3);

            const view = handle(wrapper).view!;
            expect(view.state.selection.main.head).toBe(view.state.doc.line(3).from);
            expect(contentElement(wrapper).contains(document.activeElement)).toBe(true);
        });

        it('clamps a line out of range', async () => {
            const wrapper = mountEditor({ modelValue: 'one\ntwo\nthree' });
            await flush(wrapper);
            const view = handle(wrapper).view!;

            handle(wrapper).revealLine(99);
            expect(headLine(view)).toBe(3);
            expect(view.state.selection.main.head).toBe(view.state.doc.line(3).from);

            handle(wrapper).revealLine(0);
            expect(view.state.selection.main.head).toBe(0);
        });

        it('ignores a line that is not a number', async () => {
            const wrapper = mountEditor({ modelValue: 'one\ntwo' });
            await flush(wrapper);
            const view = handle(wrapper).view!;
            view.dispatch({ selection: { anchor: 5 } });

            handle(wrapper).revealLine(Number.NaN);

            expect(view.state.selection.main.head).toBe(5);
        });
    });

    describe('limits and states', () => {
        it('changes nothing when no new prop is given', async () => {
            const wrapper = mountEditor({ modelValue: 'a' });
            await flush(wrapper);

            const box = wrapper.element as HTMLElement;
            expect(box.hasAttribute('aria-invalid')).toBe(false);
            expect(box.hasAttribute('data-fallback')).toBe(false);
            expect(box.style.minHeight).toBe('320px');
            expect(box.style.height).toBe('');
            expect(box.style.maxHeight).toBe('');
            expect(box.querySelector('.cm-placeholder')).toBeNull();
            expect(contentElement(wrapper).hasAttribute('aria-invalid')).toBe(false);
            expect(box.firstElementChild!.getAttribute('class')).toBe('[min-height:inherit]');
            expect(document.activeElement).toBe(document.body);
        });

        it('shows a placeholder on an empty document', async () => {
            const wrapper = mountEditor({ modelValue: '', placeholder: 'Write the job sheet' });
            await flush(wrapper);

            expect(wrapper.element.querySelector('.cm-placeholder')?.textContent).toBe(
                'Write the job sheet',
            );

            await wrapper.setProps({ placeholder: 'Something else' });
            expect(wrapper.element.querySelector('.cm-placeholder')?.textContent).toBe(
                'Something else',
            );
        });

        it('focuses on build with autofocus', async () => {
            const wrapper = mountEditor({ modelValue: 'a', autofocus: true });
            await flush(wrapper);

            expect(contentElement(wrapper).contains(document.activeElement)).toBe(true);
        });

        it('refuses an edit past maxLength', async () => {
            const wrapper = mountEditor({ modelValue: 'abc', maxLength: 4 });
            await flush(wrapper);
            const view = handle(wrapper).view!;

            view.dispatch({ changes: { from: 3, insert: 'de' } });
            expect(view.state.doc.toString()).toBe('abc');

            view.dispatch({ changes: { from: 3, insert: 'd' } });
            expect(view.state.doc.toString()).toBe('abcd');

            view.dispatch({ changes: { from: 0, to: 1 } });
            expect(view.state.doc.toString()).toBe('bcd');
        });

        it('applies a longer value from outside', async () => {
            const wrapper = mountEditor({ modelValue: 'abc', maxLength: 4 });
            await flush(wrapper);

            await wrapper.setProps({ modelValue: 'a much longer value' });

            expect(handle(wrapper).view!.state.doc.toString()).toBe('a much longer value');
        });

        it('marks the box and the content invalid', async () => {
            const wrapper = mountEditor({ modelValue: 'a', invalid: true });
            await flush(wrapper);

            expect(wrapper.element.getAttribute('aria-invalid')).toBe('true');
            expect(wrapper.element.className).toContain('aria-invalid:border-destructive');
            expect(contentElement(wrapper).getAttribute('aria-invalid')).toBe('true');

            await wrapper.setProps({ invalid: false });
            expect(wrapper.element.hasAttribute('aria-invalid')).toBe(false);
            expect(contentElement(wrapper).hasAttribute('aria-invalid')).toBe(false);
        });

        it('fixes the height and caps the growth', async () => {
            const wrapper = mountEditor({ modelValue: 'a', height: '200px' });
            await flush(wrapper);
            const box = wrapper.element as HTMLElement;
            expect(box.style.height).toBe('200px');

            await wrapper.setProps({ height: undefined, maxHeight: '480px' });
            expect(box.style.height).toBe('');
            expect(box.style.maxHeight).toBe('480px');
            expect(box.firstElementChild!.getAttribute('class')).toContain('[max-height:inherit]');
        });

        // jsdom lays nothing out, so the box's size is read off what CSS is handed: a minimum
        // above the height would win over it, and the box would not be the height asked for.
        it('lets a height or a cap below the minimum take effect', async () => {
            // Mixed units, because jsdom folds a `min()` of one unit into a `calc()`.
            const wrapper = mountEditor({ modelValue: 'a', height: '12rem' });
            await flush(wrapper);
            const box = wrapper.element as HTMLElement;
            expect(box.style.minHeight).toBe('min(320px, 12rem)');

            await wrapper.setProps({ height: undefined, maxHeight: '7.5rem', minHeight: '80px' });
            expect(box.style.minHeight).toBe('min(80px, 7.5rem)');

            await wrapper.setProps({ height: '12rem', maxHeight: '9rem', minHeight: undefined });
            expect(box.style.minHeight).toBe('min(320px, 12rem, 9rem)');

            await wrapper.setProps({ height: undefined, maxHeight: undefined });
            expect(box.style.minHeight).toBe('320px');
        });

        // Fails if: a value that is no CSS length goes into the `min()`, which makes the whole
        // declaration invalid, so the box loses its 320px minimum.
        it('builds the minimum only from lengths', async () => {
            const wrapper = mountEditor({ modelValue: 'a' });
            await flush(wrapper);
            const box = wrapper.element as HTMLElement;
            const cases: Array<Record<string, string | null | undefined>> = [
                { height: '' },
                { height: null },
                { height: 'auto' },
                { maxHeight: 'none' },
                { height: '  ', maxHeight: 'none' },
            ];
            for (const sizes of cases) {
                await wrapper.setProps({ height: undefined, maxHeight: undefined, ...sizes });
                expect({ sizes, min: box.style.minHeight }).toEqual({ sizes, min: '320px' });
            }
            // A length beside a keyword still yields the smaller of the lengths.
            await wrapper.setProps({ height: 'auto', maxHeight: '12rem' });
            expect(box.style.minHeight).toBe('min(320px, 12rem)');
            // A percentage is a length: `min()` takes it. In a parent of indefinite height it
            // resolves to nothing and the box ends content-tall (recorded, docs/residuals.md).
            await wrapper.setProps({ height: '100%', maxHeight: undefined });
            expect(box.style.minHeight).toBe('min(320px, 100%)');
        });

        it('swaps the language without losing the document', async () => {
            const wrapper = mountEditor({ modelValue: '<p>1</p>', language: html() });
            await flush(wrapper);
            const view = handle(wrapper).view!;
            view.dispatch({ changes: { from: 8, insert: '!' }, selection: { anchor: 9 } });
            await parsed(wrapper, 'p');

            await wrapper.setProps({ language: undefined });

            expect(view.state.doc.toString()).toBe('<p>1</p>!');
            expect(view.state.selection.main.head).toBe(9);
            contentElement(wrapper).dispatchEvent(
                new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }),
            );
            expect(view.state.doc.toString()).toBe('<p>1</p>');
        });
    });

    /*
     * The guard, and what it takes to make this case bite.
     *
     * Asserting that the markup carries no `cm-` class proves nothing: `onMounted` does not run
     * on the server at all, so nothing builds a view either way, and the box's own `data-slot` is
     * outside the guard. Removing `v-if="hasDocument"` left an earlier version of this case green
     * — measured, after the same shape had already been found in the caret case.
     *
     * What the guard decides is whether the HOST ELEMENT is rendered, so the host is what is read:
     * its class is written at exactly one place in the component, and with the guard gone it is in
     * the markup.
     */
    it('renders its box without the host the library would own, where there is no document', async () => {
        vi.stubGlobal('document', undefined);

        const markup = await renderToString(
            createSSRApp({ render: () => h(CodeEditor, { modelValue: '<p>1</p>' }) }),
        );

        expect(markup).toContain('data-slot="code-editor"');
        expect(markup).not.toContain('min-height:inherit');
        expect(markup).toContain('<!--v-if-->');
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
        // jsdom lays nothing out; the editor asks a range for rectangles to scroll the caret.
        const range = Range.prototype as Partial<Range>;
        if (typeof range.getClientRects === 'function') return;
        range.getClientRects = () => [] as unknown as DOMRectList;
        range.getBoundingClientRect = () => new DOMRect();
        return () => {
            delete range.getClientRects;
            delete range.getBoundingClientRect;
        };
    });

    async function lintSettled(wrapper: ReturnType<typeof mount>): Promise<void> {
        await until(() => wrapper.element.querySelector('.cm-gutter-lint') !== null);
    }

    /** Polls on a real timer, and fails rather than returning quietly when the wait runs out. */
    async function until(check: () => boolean, what = 'the condition'): Promise<void> {
        for (let attempt = 0; attempt < 200; attempt += 1) {
            if (check()) return;
            await new Promise((resolve) => setTimeout(resolve, 5));
        }
        throw new Error(`${what} never held`);
    }

    it('never loads the lint library without diagnostics, and draws no list', async () => {
        const before = lintLoads.count;
        const wrapper = mountEditor({ modelValue: SRC });
        await flush(wrapper);
        await settle();
        expect(lintLoads.count).toBe(before);
        expect(wrapper.element.querySelector('.cm-gutter-lint')).toBeNull();
        expect(wrapper.find('[data-slot="code-editor-problems"]').exists()).toBe(false);
        expect(wrapper.find('[role="status"]').exists()).toBe(false);
    });

    it('marks the span and the line, before the line numbers', async () => {
        const wrapper = mountEditor({ modelValue: SRC, diagnostics: [ERROR] });
        await flush(wrapper);
        await lintSettled(wrapper);
        const gutters = [...wrapper.element.querySelectorAll('.cm-gutter')];
        expect(gutters[0]?.classList.contains('cm-gutter-lint')).toBe(true);
        expect(wrapper.element.querySelector('.cm-lint-marker-error')).not.toBeNull();
        // The word that starts at the column, without the colon after it.
        expect(wrapper.element.querySelector('.cm-lintRange-error')?.textContent).toBe('bkie');
    });

    it('lists each problem as a button named by line, column, severity and message', async () => {
        const wrapper = mountEditor({
            modelValue: SRC,
            diagnostics: [
                ERROR,
                { from: 6, to: 9, severity: 'warning', message: 'Unused.' },
                { line: 99, severity: 'hint', message: 'Clamped.' },
                { severity: 'error', message: 'Dropped: no place.' },
            ],
        });
        await flush(wrapper);
        const list = wrapper.get('ul[data-slot="code-editor-problems"]');
        expect(list.attributes('aria-label')).toBe('Problems: 3');
        const names = list.findAll('button').map((button) => button.attributes('aria-label'));
        expect(names).toEqual([
            'Line 1, column 7, warning: Unused.',
            'Line 2, column 12, error: Unknown field "bkie". Did you mean "bike"?',
            'Line 3, column 1, hint: Clamped.',
        ]);
        expect(list.findAll('button')[1]!.text()).toContain('2:12');
        expect(
            list.findAll('button').every((button) => button.attributes('type') === 'button'),
        ).toBe(true);
    });

    it('moves the caret to a problem on a press, and focuses the editor', async () => {
        const wrapper = mountEditor({ modelValue: SRC, diagnostics: [ERROR] });
        await flush(wrapper);
        await wrapper.get('[data-slot="code-editor-problems"] button').trigger('click');
        const exposed = wrapper.vm as unknown as { view: EditorView | null };
        expect(exposed.view?.state.selection.main.head).toBe(SRC.indexOf('bkie'));
        expect(exposed.view?.hasFocus).toBe(true);
    });

    it('says the count politely when it changes, and hides the list on request', async () => {
        const wrapper = mountEditor({ modelValue: SRC, diagnostics: [] });
        await flush(wrapper);
        await wrapper.setProps({ diagnostics: [ERROR] });
        expect(wrapper.get('[role="status"]').text()).toBe('Problems: 1');
        await wrapper.setProps({ diagnosticsList: false });
        expect(wrapper.find('[data-slot="code-editor-problems"]').exists()).toBe(false);
    });

    it('clears the marks when the diagnostics are emptied', async () => {
        const wrapper = mountEditor({ modelValue: SRC, diagnostics: [ERROR] });
        await flush(wrapper);
        await lintSettled(wrapper);
        await wrapper.setProps({ diagnostics: [] });
        for (let attempt = 0; attempt < 50; attempt += 1) {
            if (!wrapper.element.querySelector('.cm-lintRange-error')) break;
            await new Promise((resolve) => setTimeout(resolve, 5));
        }
        expect(wrapper.element.querySelector('.cm-lintRange-error')).toBeNull();
    });

    it('shows the Tab hint only while focused, with tabHint="focus", hidden from readers', async () => {
        const wrapper = mountEditor({ modelValue: SRC, tabHint: 'focus' });
        await flush(wrapper);
        expect(wrapper.find('[data-slot="code-editor-tab-hint"]').exists()).toBe(false);
        await wrapper.get('.cm-content').trigger('focusin');
        const hint = wrapper.get('[data-slot="code-editor-tab-hint"]');
        expect(hint.attributes('aria-hidden')).toBe('true');
        expect(hint.text()).toBe('Tab indents · Esc then Tab leaves');
        expect(hint.findAll('kbd').map((key) => key.text())).toEqual(['Tab', 'Esc', 'Tab']);
        await wrapper.get('.cm-content').trigger('focusout');
        expect(wrapper.find('[data-slot="code-editor-tab-hint"]').exists()).toBe(false);
    });

    it('draws no Tab hint by default', async () => {
        const wrapper = mountEditor({ modelValue: SRC });
        await flush(wrapper);
        await wrapper.get('.cm-content').trigger('focusin');
        expect(wrapper.find('[data-slot="code-editor-tab-hint"]').exists()).toBe(false);
        expect(wrapper.get('.cm-content').attributes('aria-describedby')).toBeUndefined();
    });

    it('syncs the marks when the diagnostics change by content, not when the text does', async () => {
        const wrapper = mountEditor({ modelValue: SRC, diagnostics: [ERROR] });
        await flush(wrapper);
        await lintSettled(wrapper);
        await until(() => lintSyncs.count > 0, 'the first sync');
        const exposed = wrapper.vm as unknown as { view: EditorView | null };
        const view = exposed.view!;
        const after = lintSyncs.count;
        // Typing, which echoes the new text through `modelValue`, is not a change of diagnostics.
        view.dispatch({ changes: { from: 0, insert: '// ' } });
        await wrapper.setProps({ modelValue: view.state.doc.toString() });
        await settle();
        expect(lintSyncs.count).toBe(after);
        // The library mapped the mark through the edit: it is still on its word.
        expect(wrapper.element.querySelector('.cm-lintRange-error')?.textContent).toBe('bkie');
        // An equal array, written anew, is not a change either.
        await wrapper.setProps({ diagnostics: [{ ...ERROR }] });
        await settle();
        expect(lintSyncs.count).toBe(after);
        // A changed one is, and the view is the same object afterwards.
        await wrapper.setProps({ diagnostics: [{ ...ERROR, message: 'Still unknown.' }] });
        await until(() => lintSyncs.count === after + 1, 'the sync of a changed list');
        expect(exposed.view).toBe(view);
    });

    it('caps the list and scrolls inside it, and draws the first 200 with one line for the rest', async () => {
        const many = Array.from({ length: 250 }, (_, index) => ({
            from: index % SRC.length,
            severity: 'hint' as const,
            message: `Problem ${index}`,
        }));
        const wrapper = mountEditor({ modelValue: SRC, height: '240px', diagnostics: many });
        await flush(wrapper);
        const list = wrapper.get('[data-slot="code-editor-problems"]');
        expect(list.classes()).toContain('overflow-y-auto');
        // A third of the box (jsdom folds the expression it is given).
        expect(['calc(240px / 3)', 'calc(80px)']).toContain(
            (list.element as HTMLElement).style.maxHeight,
        );
        expect(list.findAll('button')).toHaveLength(200);
        expect(list.findAll('li').at(-1)!.text()).toBe('and 50 more');
        expect(list.attributes('aria-label')).toBe('Problems: 250');
        await wrapper.setProps({ height: undefined });
        expect((list.element as HTMLElement).style.maxHeight).toBe('160px');
    });

    it('draws a problem row with an underlined message and no wash under the pointer', async () => {
        const wrapper = mountEditor({ modelValue: SRC, diagnostics: [ERROR] });
        await flush(wrapper);
        const button = wrapper.get('[data-slot="code-editor-problems"] button');
        expect(button.classes().some((name) => name.startsWith('hover:bg'))).toBe(false);
        // The ring's gap is the surface the row sits on, not the page.
        expect(button.classes()).toContain('focus-visible:ring-offset-(--code-surface)');
        const message = button.findAll('span').at(-1)!;
        expect(message.text()).toBe(ERROR.message);
        expect(message.classes()).toContain('underline');
    });

    it('gives the Tab hint its room through the view theme, and draws it above the list', async () => {
        const wrapper = mountEditor({ modelValue: SRC, tabHint: 'focus', diagnostics: [ERROR] });
        await flush(wrapper);
        const content = wrapper.get('.cm-content').element as HTMLElement;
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
        // Kept for as long as the hint is on, focused or not, and taken away with it.
        await wrapper.get('.cm-content').trigger('focusin');
        const hint = wrapper.get('[data-slot="code-editor-tab-hint"]').element;
        // Positioned against the editor's own area, which the list is not part of.
        expect(hint.parentElement?.contains(wrapper.get('.cm-editor').element)).toBe(true);
        expect(hint.parentElement?.contains(wrapper.get('ul').element)).toBe(false);
        await wrapper.setProps({ tabHint: 'none' });
        await until(() => room().length === 0, 'the room going');
    });

    it('describes the editor with the Tab hint words while the hint is on', async () => {
        const wrapper = mountEditor({
            modelValue: SRC,
            tabHint: 'focus',
            contentAttributes: { 'aria-describedby': 'field-hint' },
        });
        await flush(wrapper);
        const ids = wrapper.get('.cm-content').attributes('aria-describedby')!.split(' ');
        expect(ids[0]).toBe('field-hint');
        const description = document.getElementById(ids[1]!);
        expect(description?.textContent).toBe(
            'Tab indents. Press Escape, then Tab, to leave the editor.',
        );
        expect(description?.classList.contains('sr-only')).toBe(true);
        await wrapper.setProps({ tabHint: 'none' });
        await settle();
        expect(wrapper.get('.cm-content').attributes('aria-describedby')).toBe('field-hint');
    });

    it('says once that the lint library could not be loaded', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        try {
            const { createDiagnosticsSync } = await import('./diagnostics');
            const reports: unknown[] = [];
            const sync = createDiagnosticsSync((failure) => reports.push(failure));
            lintBroken.value = true;
            const wrapper = mountEditor({ modelValue: SRC });
            await flush(wrapper);
            const view = (wrapper.vm as unknown as { view: EditorView }).view;
            sync.sync(view, []);
            await until(() => reports.length > 0, 'the report');
            // A later change finds the same broken library, and says nothing more.
            sync.sync(view, []);
            await new Promise((resolve) => setTimeout(resolve, 50));
            expect(reports).toHaveLength(1);
        } finally {
            lintBroken.value = false;
            error.mockRestore();
        }
    });
});
