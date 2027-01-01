import type { Editor } from '@tiptap/vue-3';
import { DEFAULT_UI_LABELS, type RichEditorFeature, type UiLabels } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { createSSRApp, defineComponent, h } from 'vue';
import { Extension } from '@tiptap/vue-3';
import { renderToString } from 'vue/server-renderer';
import RichEditor from './RichEditor.vue';

/**
 * Six of these cases came with the ported family and keep what they measured, with their German
 * fixtures rewritten into this repository's own workshop world. The three the source had for
 * `window.prompt` are gone: the prompt answered `null` for a cancel and for an empty field
 * alike, so they stood for one branch, and the dialog's own suite now measures the two gestures
 * apart. What is here instead is the editor's half of that flow — the selection the dialog must
 * not lose, and the command that runs only after it returns.
 */

/**
 * The real library, with one thing added: a count of the editors built. The guard this family
 * keeps is that NOTHING CONSTRUCTS AN EDITOR where there is no document, and no markup can show
 * that — measured, the library carries a `typeof document` check of its own and builds an
 * editor that simply never mounts, so a construction moved out of `onMounted` leaves the
 * server's markup identical. The count is what sees it. The subclass inherits everything the
 * component uses, so nothing else about the suite changes.
 */
const { built } = vi.hoisted(() => ({ built: { count: 0 } }));
vi.mock('@tiptap/vue-3', async (importOriginal) => {
    const real = await importOriginal<typeof import('@tiptap/vue-3')>();
    class CountingEditor extends real.Editor {
        constructor(...args: ConstructorParameters<typeof real.Editor>) {
            built.count += 1;
            super(...args);
        }
    }
    return { ...real, Editor: CountingEditor };
});

/**
 * The presets' libraries, recorded as they are loaded: an editor given none of the three presets
 * must load none of them. Each is the real module; the factory only notes that it was asked for.
 */
const { loaded } = vi.hoisted(() => ({ loaded: new Set<string>() }));
vi.mock('@tiptap/extension-mention', async (importOriginal) => {
    loaded.add('@tiptap/extension-mention');
    return importOriginal();
});
vi.mock('@tiptap/extension-table', async (importOriginal) => {
    loaded.add('@tiptap/extension-table');
    return importOriginal();
});
vi.mock('@tiptap/extension-image', async (importOriginal) => {
    loaded.add('@tiptap/extension-image');
    return importOriginal();
});
vi.mock('@tiptap/pm/state', async (importOriginal) => {
    loaded.add('@tiptap/pm/state');
    return importOriginal();
});
vi.mock('@tiptap/pm/view', async (importOriginal) => {
    loaded.add('@tiptap/pm/view');
    return importOriginal();
});
// The presets' run time: the list, the table menu and the upload block, reached by `import()`.
vi.mock('./presetRuntime', async (importOriginal) => {
    loaded.add('./presetRuntime');
    return importOriginal();
});

const mounted: VueWrapper[] = [];

afterEach(() => {
    // The globals go back first: one case takes `document` away, and everything below needs it.
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** A hand-dispatched event in the render's own tick is dropped by Vue; everything waits a tick. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

/**
 * One animation frame, then a timer. The library's `focus` command moves the focus inside a frame,
 * which jsdom fires on a ~16 ms grid, so a fixed 15 ms wait is sometimes a frame too short. A
 * "focus is still where it was" assertion lets this pass first, so a late focus would be seen.
 */
const aFrame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/** The editor is built in `onMounted` and its content element is moved in on the next tick. */
async function mountEditor(
    props: Parameters<typeof RichEditor<'html'>>[0] = { modelValue: '<p>Rear wheel truing</p>' },
    slots?: Record<string, () => unknown>,
): Promise<VueWrapper> {
    const wrapper = mount(RichEditor<'html'>, { props, slots, attachTo: document.body });
    mounted.push(wrapper);
    await flushPromises();
    await settle();
    return wrapper;
}

/**
 * jsdom lays nothing out, so a `Range` has no rectangles; the library asks one for them when it
 * scrolls the selection into view after a focused command. Both are taken off again.
 */
function shimRangeRects(): void {
    const range = Range.prototype as Partial<Range>;
    if (typeof range.getClientRects === 'function') return;
    range.getClientRects = () => [] as unknown as DOMRectList;
    range.getBoundingClientRect = () => new DOMRect();
    onTestFinished(() => {
        delete range.getClientRects;
        delete range.getBoundingClientRect;
    });
}

const editableArea = (wrapper: VueWrapper) => wrapper.get('[contenteditable="true"]');

const editorOf = (wrapper: VueWrapper): Editor =>
    (wrapper.vm as unknown as { editor: Editor }).editor;

const TOOLS = [
    ['bold', 'editorBold'],
    ['italic', 'editorItalic'],
    ['underline', 'editorUnderline'],
    ['bullet-list', 'editorBulletList'],
    ['ordered-list', 'editorOrderedList'],
    ['link', 'editorLink'],
] as const satisfies readonly (readonly [string, keyof UiLabels])[];

const tool = (wrapper: VueWrapper, name: string) =>
    wrapper.get<HTMLButtonElement>(`[data-testid="rich-editor-${name}"]`);

/** Why no link goes here, as the button describes itself. */
const linkReason = (wrapper: VueWrapper) =>
    tool(wrapper, 'link').element.querySelector('[data-slot="button-reason"]')?.textContent;

/** The link dialog is portaled to the body, so it is read off the document. */
const linkField = () => document.querySelector<HTMLInputElement>('[role="dialog"] input');
const linkButton = (name: 'confirm' | 'cancel') =>
    document.querySelector<HTMLButtonElement>(`[data-testid="rich-editor-link-${name}"]`);

/** Open the dialog from the toolbar, type a URL into it, and answer it. */
async function askForLink(
    wrapper: VueWrapper,
    answer: { url?: string; press: 'confirm' | 'cancel' },
): Promise<void> {
    await tool(wrapper, 'link').trigger('click');
    await flushPromises();
    await settle();
    const field = linkField();
    if (!field) throw new Error('the link button opened no dialog');
    if (answer.url !== undefined) {
        field.value = answer.url;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        await flushPromises();
    }
    const button = linkButton(answer.press);
    if (!button) throw new Error(`the dialog has no ${answer.press} button`);
    button.click();
    await flushPromises();
    await settle();
}

describe('RichEditor', () => {
    describe('what it renders', () => {
        it('renders the toolbar and an editable area', async () => {
            const wrapper = await mountEditor();

            // `get` throws where it finds nothing, so reading each of the six is the assertion
            // that it is there; `type="button"` is read because an editor inside a form is the
            // ordinary case and a toolbar button without it submits that form.
            for (const [name] of TOOLS) {
                expect(tool(wrapper, name).attributes('type'), name).toBe('button');
            }
            expect(wrapper.get('[data-slot="rich-editor"]').element).toBeInstanceOf(HTMLElement);
            expect(wrapper.get('[contenteditable="true"]').attributes('contenteditable')).toBe(
                'true',
            );
            expect(wrapper.html()).toContain('Rear wheel truing');
        });

        it('names the toolbar, so a reader is told what the six buttons are', async () => {
            const wrapper = await mountEditor();
            const toolbar = wrapper.get('[data-testid="rich-editor-toolbar"]');

            // Read with `role` and the name together: a toolbar without a name says nothing of what it holds,
            // and a name on a bare `div` is ignored by most readers.
            expect(toolbar.attributes('role')).toBe('toolbar');
            expect(toolbar.attributes('aria-label')).toBe('Formatting');
        });

        /**
         * The source drew three of the six as letters (`B`, `I`, `U`), two as characters (`•`,
         * `1.`) and the link as an emoji. The approved design is six drawn icons: an emoji is
         * painted by the platform, so it ignores the theme, changes shape per operating system
         * and cannot take a focus state.
         */
        it('draws the six actions as icons, with no letter and no character in the toolbar', async () => {
            const wrapper = await mountEditor();
            const toolbar = wrapper.get('[data-testid="rich-editor-toolbar"]');

            expect(toolbar.findAll('svg')).toHaveLength(TOOLS.length);
            // The glyphs carry the meaning and the labels carry the words, so the toolbar's own
            // text is empty: a letter or an emoji put back in any button lands here.
            expect(toolbar.text()).toBe('');
        });

        /**
         * WHAT THIS MEASURES AND WHAT IT DOES NOT. The content styles are the one thing this
         * port adds that the source never had: its editable area carried the class names of a
         * typography plugin installed nowhere, so its lists had no markers and its headings
         * were body-sized. What is read here is that brix's own rules reach the element the
         * LIBRARY creates — nothing else in the suite can see that element's class, since the
         * component never renders it.
         *
         * It is not a reading of what is drawn: jsdom compiles no Tailwind and resolves no
         * `var()`, so no rule above exists as CSS here. The painted result is read in a real
         * browser on the playground's page, which is where the cascade, the library's own
         * markup and the roles meet.
         */
        it('hands the editable area brix’s own content styles, and no plugin’s', async () => {
            const wrapper = await mountEditor();
            // Tokenised rather than searched: `toContain` over a class string cannot tell
            // `text-primary` from `text-primary/50`, and that exact blunder has shipped here.
            const classes = new Set(
                (wrapper.get('[contenteditable="true"]').attributes('class') ?? '').split(/\s+/),
            );

            for (const rule of [
                '[&_:is(h1,h2,h3,h4,h5,h6)]:font-bold',
                '[&_ul]:list-disc',
                '[&_ol]:list-decimal',
                '[&_li::marker]:text-muted-foreground',
                '[&_a]:text-primary',
                '[&_code]:bg-muted',
                '[&_blockquote]:border-border',
            ]) {
                expect(classes.has(rule), rule).toBe(true);
            }
            // The plugin's own names, which the source carried and which resolve to nothing.
            for (const inert of [...classes]) {
                expect(inert, 'a typography plugin’s class is back').not.toMatch(/^(dark:)?prose/);
            }
        });

        /**
         * ADR 0013's price for drawing an icon: a slot, and a case that the slot overrides the
         * default. The six names are this family's public surface and nothing else reads them,
         * so a typo in one (`bold-ico`) is invisible to every other case here — the default
         * glyph still draws, the toolbar still holds six `<svg>` and its text is still empty.
         * `split-button/SplitButton.test.ts` is the house shape for this.
         */
        it.each(TOOLS.map(([name]) => name))(
            'lets a consumer replace the %s glyph through its own slot',
            async (name) => {
                const wrapper = await mountEditor(
                    { modelValue: '<p>Rear wheel truing</p>' },
                    { [`${name}-icon`]: () => h('b', { 'data-testid': 'mine' }, 'v') },
                );

                const button = tool(wrapper, name);
                expect(button.find('[data-testid="mine"]').exists()).toBe(true);
                expect(button.find('svg').exists()).toBe(false);
                // The other five keep the package's own glyph, so a slot that replaced all six
                // at once — or a name bound to the wrong button — lands here.
                expect(
                    wrapper.get('[data-testid="rich-editor-toolbar"]').findAll('svg'),
                ).toHaveLength(TOOLS.length - 1);
            },
        );

        it('names every button from the label contract', async () => {
            const wrapper = await mountEditor();

            for (const [name, key] of TOOLS) {
                expect(tool(wrapper, name).attributes('aria-label'), name).toBe(
                    DEFAULT_UI_LABELS[key],
                );
            }
        });

        it('follows a catalogue the application provides', async () => {
            // A hard-coded name passes the case above and fails this one.
            const Host = defineComponent({
                setup() {
                    provideUiLabels({ editorBold: 'Heavy', editorLink: 'Attach a reference' });
                    return () => h(RichEditor, { modelValue: '<p>Rear wheel truing</p>' });
                },
            });
            const wrapper = mount(Host, { attachTo: document.body });
            mounted.push(wrapper);
            await flushPromises();
            await settle();

            expect(wrapper.get('[data-testid="rich-editor-bold"]').attributes('aria-label')).toBe(
                'Heavy',
            );
            expect(wrapper.get('[data-testid="rich-editor-link"]').attributes('aria-label')).toBe(
                'Attach a reference',
            );
        });
    });

    describe('the two-way binding', () => {
        it('emits update:modelValue as HTML when the content changes', async () => {
            const wrapper = await mountEditor({ modelValue: '' });

            editorOf(wrapper).commands.setContent('<p>Bench 3</p>');
            await settle();

            expect(wrapper.emitted('update:modelValue')?.at(-1)?.[0]).toContain('Bench 3');
        });

        /**
         * The whole of the loop guard is the comparison in the watch, and this is the case that
         * holds it: under a plain `v-model` every keystroke emits and the parent writes the same
         * HTML straight back. Without the comparison that write-back re-seeds the document in
         * the middle of typing — with content identical to what is already there, so the
         * DOCUMENT cannot tell the two apart. Only the selection can.
         *
         * **Two things about the shape of this case were measured rather than assumed, and both
         * decide whether it can fail at all.**
         *
         * The caret must not already sit at the end. `setContent` replaces the whole document
         * and ProseMirror maps the selection to the END of the replacement, so a caret that was
         * at the end does not appear to move: written with the caret there first, this case
         * stayed green with the comparison deleted. It is typed at the start instead, where the
         * re-seed's jump is visible.
         *
         * And the settle is load-bearing: the echo is a prop change, so it reaches the watch on
         * the scheduler and not inside the keystroke.
         */
        it('leaves the selection where it is when a parent echoes the HTML back verbatim', async () => {
            const parent: { wrapper?: VueWrapper } = {};
            parent.wrapper = await mountEditor({
                modelValue: '<p>Rim tape</p>',
                'onUpdate:modelValue': (html: string) => {
                    void parent.wrapper?.setProps({ modelValue: html });
                },
            });
            const wrapper = parent.wrapper;
            const editor = editorOf(wrapper);

            // The caret opens at the start of the text, which is where this types.
            editor.commands.insertContent('X');
            const typed = editor.state.selection.toJSON();
            await settle();

            expect(editor.getHTML()).toContain('<p>XRim tape</p>');
            expect(editor.state.selection.toJSON()).toEqual(typed);
            // Named rather than left to the comparison above: the caret is one past the X, and
            // the end of this document is 11.
            expect(editor.state.selection.from).toBe(2);
        });

        it('emits an empty string for a document typed in and cleared, as an untouched one holds', async () => {
            const wrapper = await mountEditor({ modelValue: '' });
            const editor = editorOf(wrapper);

            editor.commands.insertContent('Spoke');
            await settle();
            editor.commands.selectAll();
            editor.commands.deleteSelection();
            await settle();

            expect(wrapper.emitted('update:modelValue')?.at(-2)?.[0]).toBe('<p>Spoke</p>');
            expect(wrapper.emitted('update:modelValue')?.at(-1)?.[0]).toBe('');
        });

        it('re-seeds nothing when an emptied document is echoed back, so undo still brings it back', async () => {
            const parent: { wrapper?: VueWrapper } = {};
            parent.wrapper = await mountEditor({
                modelValue: '<p>Brake pads</p>',
                'onUpdate:modelValue': (html: string) => {
                    void parent.wrapper?.setProps({ modelValue: html });
                },
            });
            const editor = editorOf(parent.wrapper);

            editor.commands.selectAll();
            editor.commands.deleteSelection();
            await settle();
            expect(parent.wrapper.emitted('update:modelValue')).toEqual([['']]);
            editor.commands.undo();
            await settle();

            expect(editor.getHTML()).toBe('<p>Brake pads</p>');
        });

        it('takes the library’s own empty HTML as the empty document, and re-seeds nothing', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Valve</p>' });
            const editor = editorOf(wrapper);
            editor.commands.selectAll();
            editor.commands.deleteSelection();
            await settle();
            const before = editor.state.doc;

            await wrapper.setProps({ modelValue: '<p></p>' });
            await settle();

            expect(editor.state.doc).toBe(before);
        });

        it('syncs when the parent resets modelValue without re-emitting', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Rear wheel truing</p>' });

            await wrapper.setProps({ modelValue: '' });
            await settle();

            expect(editorOf(wrapper).getHTML()).not.toContain('Rear wheel truing');
            // The parent already knows what it wrote. An echo would be a second round trip on
            // every reset, and under a `v-model` that normalises its value, a loop.
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });
    });

    /**
     * The editable area is the library's, and a field has to name it. The prop is the route that
     * needs no library: `editorProps` is the only other way in, and reaching it means holding
     * the editor and knowing the library's own shape.
     */
    describe('the consumer’s content attributes', () => {
        it('puts them on the editable area the field has to name', async () => {
            const wrapper = await mountEditor({
                modelValue: '<p>Rim tape</p>',
                contentAttributes: {
                    id: 'job-notes',
                    'aria-label': 'Job notes',
                    'aria-describedby': 'job-notes-note',
                },
            });

            const area = editableArea(wrapper);
            expect(area.attributes('id')).toBe('job-notes');
            expect(area.attributes('aria-label')).toBe('Job notes');
            expect(area.attributes('aria-describedby')).toBe('job-notes-note');
        });

        it('applies a change to the running editor, and drops what is no longer named', async () => {
            // Live rather than read once: a field that gains an error names a second element in
            // `aria-describedby`, and one that loses it names none.
            const wrapper = await mountEditor({
                modelValue: '<p>Rim tape</p>',
                contentAttributes: { id: 'job-notes', 'aria-describedby': 'job-notes-note' },
            });

            await wrapper.setProps({
                contentAttributes: { id: 'job-notes', 'aria-label': 'Renamed' },
            });
            await settle();

            const area = editableArea(wrapper);
            expect(area.attributes('aria-label')).toBe('Renamed');
            expect(area.attributes('aria-describedby')).toBeUndefined();
        });

        it('merges a consumer’s class into the content styles rather than over them', async () => {
            const wrapper = await mountEditor({
                modelValue: '<p>Rim tape</p>',
                contentAttributes: { class: 'min-h-40' },
            });

            const classes = new Set((editableArea(wrapper).attributes('class') ?? '').split(/\s+/));
            // Theirs wins where the two collide — `cn` is tailwind-merge — and the rest of the
            // family's rules are still there. A plain spread would have dropped all of them.
            expect(classes.has('min-h-40')).toBe(true);
            expect(classes.has('min-h-14')).toBe(false);
            expect(classes.has('[&_li::marker]:text-muted-foreground')).toBe(true);
        });
    });

    describe('the toolbar', () => {
        it('toggles bold over the selection', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Rear wheel truing</p>' });
            const editor = editorOf(wrapper);

            editor.commands.selectAll();
            await tool(wrapper, 'bold').trigger('click');

            expect(editor.getHTML()).toContain('<strong>Rear wheel truing</strong>');
        });

        it('toggles underline over the selection, which the kit brings with it', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Bench 3</p>' });
            const editor = editorOf(wrapper);

            editor.commands.selectAll();
            await tool(wrapper, 'underline').trigger('click');

            expect(editor.getHTML()).toContain('<u>Bench 3</u>');
        });

        it('reflects the active mark after toggling', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Rear wheel truing</p>' });
            const editor = editorOf(wrapper);

            expect(tool(wrapper, 'bold').attributes('data-active')).toBe('false');
            expect(tool(wrapper, 'bold').attributes('aria-pressed')).toBe('false');

            editor.commands.selectAll();
            await tool(wrapper, 'bold').trigger('click');
            await wrapper.vm.$nextTick();

            // `data-active` is what the look keys on; `aria-pressed` is what a reader is told,
            // and a toggle that shows its state only in colour tells them nothing.
            expect(tool(wrapper, 'bold').attributes('data-active')).toBe('true');
            expect(tool(wrapper, 'bold').attributes('aria-pressed')).toBe('true');
        });
    });

    describe('the link flow', () => {
        it('sets the dialog’s URL on the selection, with the configured attributes', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Rim tape</p>' });
            const editor = editorOf(wrapper);
            editor.commands.selectAll();

            await askForLink(wrapper, { url: 'https://example.com/rim-tape', press: 'confirm' });

            const html = editor.getHTML();
            expect(html).toContain('href="https://example.com/rim-tape"');
            // The source's two: a link that opens elsewhere, without handing the opener over.
            expect(html).toContain('rel="noreferrer noopener"');
            expect(html).toContain('target="_blank"');
            expect(html).toContain('Rim tape</a>');
        });

        /**
         * Review Focus 4, the editor's half. The chain runs when the dialog RETURNS and not
         * before it opens, so the words the reader chose are still chosen while they type the
         * URL — and a cancel leaves both the document and the selection exactly as they were.
         */
        it('leaves the document and the selection alone when the dialog is cancelled', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Rim tape</p>' });
            const editor = editorOf(wrapper);
            editor.commands.selectAll();
            const before = { ...editor.state.selection.toJSON() };

            await askForLink(wrapper, { url: 'https://example.com/rim-tape', press: 'cancel' });

            expect(editor.getHTML()).not.toContain('<a ');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(editor.state.selection.toJSON()).toEqual(before);
        });

        it('keeps the selection while the dialog is open, before anything is answered', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Rim tape</p>' });
            const editor = editorOf(wrapper);
            editor.commands.selectAll();
            const before = { ...editor.state.selection.toJSON() };

            await tool(wrapper, 'link').trigger('click');
            await flushPromises();
            await settle();

            expect(linkField()).not.toBeNull();
            expect(editor.state.selection.toJSON()).toEqual(before);
        });

        /**
         * The dialog has no reka trigger of its own, so without the handler the focus falls to
         * the page and the reader's next keystroke goes nowhere. Measured for both answers,
         * because a confirmation focuses through the command chain anyway and a cancel does not.
         */
        it.each(['confirm', 'cancel'] as const)(
            'puts the focus back in the editor after a %s',
            async (press) => {
                const wrapper = await mountEditor({ modelValue: '<p>Rim tape</p>' });
                editorOf(wrapper).commands.selectAll();

                await askForLink(wrapper, { url: 'https://example.com/rim-tape', press });

                // A condition to wait for, not a time: the focus arrives in an animation frame.
                await vi.waitFor(
                    () =>
                        expect(document.activeElement).toBe(
                            wrapper.get('[contenteditable="true"]').element,
                        ),
                    { timeout: 2000 },
                );
            },
        );

        it('keeps the dialog open on a refused target, and a later valid one sets the link', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Rim tape</p>' });
            const editor = editorOf(wrapper);
            editor.commands.selectAll();
            const before = { ...editor.state.selection.toJSON() };

            await askForLink(wrapper, { url: 'javascript:alert(1)', press: 'confirm' });

            expect(editor.getHTML()).toBe('<p>Rim tape</p>');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(editor.state.selection.toJSON()).toEqual(before);
            expect(linkField()).not.toBeNull();
            expect(linkField()?.getAttribute('aria-invalid')).toBe('true');
            // Let a frame pass first: a focus the refused chain wrongly asked for would land in it.
            await aFrame();
            expect(document.activeElement).toBe(linkField());

            const field = linkField();
            if (!field) throw new Error('the dialog closed');
            field.value = 'https://example.test';
            field.dispatchEvent(new Event('input', { bubbles: true }));
            await flushPromises();
            linkButton('confirm')?.click();
            await flushPromises();
            await settle();

            expect(editor.getHTML()).toContain('href="https://example.test"');
            expect(linkField()).toBeNull();
            await vi.waitFor(
                () =>
                    expect(document.activeElement).toBe(
                        wrapper.get('[contenteditable="true"]').element,
                    ),
                { timeout: 2000 },
            );
        });

        it('marks the link button active while the caret sits in a link', async () => {
            const wrapper = await mountEditor({
                modelValue: '<p><a href="https://example.com/rim-tape">Rim tape</a></p>',
            });

            editorOf(wrapper).commands.selectAll();
            await wrapper.vm.$nextTick();

            expect(tool(wrapper, 'link').attributes('data-active')).toBe('true');
        });

        /**
         * Where the mark cannot go, a link is refused whatever the target, and the dialog would
         * say the target is not allowed. So the button is not offered there, and it follows the
         * selection as it moves.
         */
        it('disables the link button inside a code block, and enables it in a paragraph', async () => {
            const wrapper = await mountEditor({
                modelValue: '<pre><code>Rim tape</code></pre><p>Spoke key</p>',
            });
            const editor = editorOf(wrapper);

            editor.commands.setTextSelection({ from: 2, to: 6 });
            await wrapper.vm.$nextTick();
            expect(tool(wrapper, 'link').attributes('aria-disabled')).toBe('true');

            await tool(wrapper, 'link').trigger('click');
            await flushPromises();
            await aFrame();
            expect(linkField()).toBeNull();

            editor.commands.setTextSelection({ from: 12, to: 16 });
            await wrapper.vm.$nextTick();
            expect(tool(wrapper, 'link').attributes('aria-disabled')).toBeUndefined();
        });

        /**
         * PROBED: with a selection that starts in a code block and ends in a paragraph, the
         * library's `can().setMark('link')` is true, and `setLink` with a good target returns
         * true and links the words in the paragraph only, leaving the code block's text bare.
         * The two readings agree, so the button stays enabled there and its good target is
         * never refused.
         */
        it('keeps the link button enabled across a code block and a paragraph, and the link goes on the paragraph words', async () => {
            // jsdom lays nothing out, so a `Range` has no rectangles; the library asks one for them
            // when it scrolls the selection into view after the link is set. Both are taken off again.
            const range = Range.prototype as Partial<Range>;
            if (typeof range.getClientRects !== 'function') {
                range.getClientRects = () => [] as unknown as DOMRectList;
                range.getBoundingClientRect = () => new DOMRect();
                onTestFinished(() => {
                    delete range.getClientRects;
                    delete range.getBoundingClientRect;
                });
            }
            const wrapper = await mountEditor({
                modelValue: '<pre><code>Rim tape</code></pre><p>Spoke key</p>',
            });
            const editor = editorOf(wrapper);

            editor.commands.setTextSelection({ from: 2, to: 16 });
            await wrapper.vm.$nextTick();
            expect(tool(wrapper, 'link').attributes('aria-disabled')).toBeUndefined();
            expect(linkReason(wrapper)).toBeUndefined();

            await askForLink(wrapper, { url: 'https://example.test', press: 'confirm' });

            expect(linkField()).toBeNull();
            expect(editor.getHTML()).toContain('<pre><code>Rim tape</code></pre>');
            expect(editor.getHTML()).toMatch(
                /<a [^>]*href="https:\/\/example.test"[^>]*>Spoke<\/a> key/,
            );
        });

        it('describes why the link button is disabled, and describes nothing where it is enabled', async () => {
            const wrapper = await mountEditor({
                modelValue: '<pre><code>Rim tape</code></pre><p>Spoke key</p>',
            });
            const editor = editorOf(wrapper);

            editor.commands.setTextSelection({ from: 2, to: 6 });
            await wrapper.vm.$nextTick();
            expect(tool(wrapper, 'link').attributes('aria-disabled')).toBe('true');
            expect(linkReason(wrapper)).toBe('Links cannot be added here.');
            expect(tool(wrapper, 'link').attributes('aria-label')).toBe(
                DEFAULT_UI_LABELS.editorLink,
            );

            editor.commands.setTextSelection({ from: 12, to: 16 });
            await wrapper.vm.$nextTick();
            expect(tool(wrapper, 'link').attributes('aria-disabled')).toBeUndefined();
            expect(linkReason(wrapper)).toBeUndefined();
        });

        it('describes nothing while the editor is not built yet', () => {
            const wrapper = mount(RichEditor, {
                props: { modelValue: '<p>Rim tape</p>' },
                attachTo: document.body,
            });
            mounted.push(wrapper);

            expect(tool(wrapper, 'link').element.disabled).toBe(true);
            expect(linkReason(wrapper)).toBeUndefined();
        });

        it('takes the words for it from a catalogue the application provides', async () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({ editorLinkUnavailable: 'No links in code' });
                    return () => h(RichEditor, { modelValue: '<pre><code>Rim tape</code></pre>' });
                },
            });
            const wrapper = mount(Host, { attachTo: document.body });
            mounted.push(wrapper);
            await flushPromises();
            await settle();

            (
                wrapper.getComponent(RichEditor).vm as unknown as { editor: Editor }
            ).editor.commands.setTextSelection({
                from: 2,
                to: 6,
            });
            await wrapper.vm.$nextTick();

            expect(linkReason(wrapper)).toBe('No links in code');
        });

        it('disables the link button inside inline code', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Rim <code>tape</code> now</p>' });

            editorOf(wrapper).commands.setTextSelection({ from: 6, to: 9 });
            await wrapper.vm.$nextTick();

            expect(tool(wrapper, 'link').attributes('aria-disabled')).toBe('true');
        });
    });

    /**
     * Review Focus 5. A reader pastes from a web page or a word processor, and what arrives is
     * HTML the toolbar could never produce. The schema keeps what it knows and drops the rest —
     * the claim is that it does so without throwing and without carrying a foreign style in,
     * because the content styles draw what survives and nothing else.
     *
     * **This is a fence, not a measurement of this family.** It holds what the editor library's
     * schema does with pasted HTML, and nothing in this component's own code decides it: no
     * change to `RichEditor.vue` reddens it. A future extension that widens the schema (a table,
     * a font mark) is what it is there to catch. Do not trust it for more than that.
     */
    it('keeps what its schema allows from pasted HTML and drops the rest', async () => {
        const wrapper = await mountEditor({ modelValue: '' });
        const editor = editorOf(wrapper);

        expect(() =>
            editor.view.pasteHTML(
                [
                    '<h2 style="color:#ff00ff">Wheel build, rear</h2>',
                    '<table><tbody><tr><td>Spoke tension</td><td>110 kgf</td></tr></tbody></table>',
                    '<p style="font-family:Comic Sans MS">Rim tape last.</p>',
                ].join(''),
                // The library's own paste path, which the editor and its extensions see exactly
                // as they see a real one. The event is handed over rather than left to default,
                // because the default is `new ClipboardEvent('paste')` and jsdom implements no
                // such constructor; nothing in the paste path reads a property of it that a
                // plain event does not have.
                new Event('paste') as ClipboardEvent,
            ),
        ).not.toThrow();
        await settle();

        const html = editor.getHTML();
        // Kept: the heading is in the schema, and so is the text the table carried.
        expect(html).toContain('Wheel build, rear');
        expect(html).toContain('Spoke tension');
        expect(html).toContain('Rim tape last.');
        // Dropped: the table itself, and every colour and face the source document brought.
        expect(html).not.toContain('<table');
        expect(html).not.toContain('style=');
    });

    /**
     * The opt-in props of stage 3. Every case here runs a prop the family did not have; the
     * first holds that a consumer who gives none of them gets today's editor.
     */
    describe('features, extensions and actions', () => {
        beforeEach(shimRangeRects);

        const ALLOWED = [
            'bold',
            'italic',
            'strike',
            'bulletList',
            'orderedList',
            'heading2',
            'heading3',
            'blockquote',
            'code',
            'link',
        ] as const;

        const buttonsOf = (wrapper: VueWrapper) =>
            wrapper
                .get('[data-testid="rich-editor-toolbar"]')
                .findAll('button')
                .map((button) => button.attributes('data-testid'));

        /** The library's own paste path, as the paste case above drives it. */
        const paste = (editor: Editor, html: string) =>
            editor.view.pasteHTML(html, new Event('paste') as ClipboardEvent);

        /** A shortcut, through the editable area's own keydown, as the keymap hears it. */
        const press = (editor: Editor, key: string, extra: KeyboardEventInit = {}) =>
            editor.view.dom.dispatchEvent(
                new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, ...extra }),
            );

        /** Types text one character at a time through the view, as a keyboard does, rules and all. */
        const typeText = (editor: Editor, text: string) => {
            for (const character of text) {
                const { from, to } = editor.state.selection;
                const insert = () => editor.state.tr.insertText(character, from, to);
                const handled = editor.view.someProp('handleTextInput', (handler) =>
                    handler(editor.view, from, to, character, insert),
                );
                if (handled !== true) editor.view.dispatch(insert());
            }
        };

        const action = (overrides: Record<string, unknown> = {}) => ({
            key: 'placeholder',
            label: 'Insert the customer’s name',
            icon: defineComponent({ render: () => h('svg', { 'data-testid': 'glyph' }) }),
            run: vi.fn(),
            ...overrides,
        });

        it('changes nothing when no new prop is given', async () => {
            const wrapper = await mountEditor({ modelValue: '' });
            const editor = editorOf(wrapper);

            expect(buttonsOf(wrapper)).toEqual(TOOLS.map(([name]) => `rich-editor-${name}`));
            expect(
                wrapper
                    .get('[data-testid="rich-editor-toolbar"]')
                    .findAll('[aria-hidden="true"].bg-input'),
            ).toHaveLength(2);
            expect(wrapper.get('[data-testid="rich-editor-toolbar"]').classes()).not.toContain(
                'flex-wrap',
            );
            expect(
                wrapper.get('[data-slot="rich-editor"]').attributes('aria-invalid'),
            ).toBeUndefined();
            paste(editor, '<p><u>Rim</u> tape</p><h1>Wheel</h1>');
            await settle();
            expect(editor.getHTML()).toContain('<u>Rim</u>');
            expect(editor.getHTML()).toContain('<h1>Wheel</h1>');
        });

        it('builds only the features it is given', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Bench 3</p>', features: ALLOWED });

            expect(buttonsOf(wrapper)).toEqual([
                'rich-editor-bold',
                'rich-editor-italic',
                'rich-editor-strike',
                'rich-editor-code',
                'rich-editor-heading-2',
                'rich-editor-heading-3',
                'rich-editor-bullet-list',
                'rich-editor-ordered-list',
                'rich-editor-blockquote',
                'rich-editor-link',
            ]);
            expect(tool(wrapper, 'heading-2').attributes('aria-label')).toBe('Heading 2');
            expect(tool(wrapper, 'strike').attributes('aria-label')).toBe('Strikethrough');
            expect(tool(wrapper, 'code').attributes('aria-label')).toBe('Inline code');
            expect(tool(wrapper, 'blockquote').attributes('aria-label')).toBe('Quote');
            // One glyph per button, and still no text in the toolbar.
            const toolbar = wrapper.get('[data-testid="rich-editor-toolbar"]');
            expect(toolbar.findAll('svg')).toHaveLength(10);
            expect(toolbar.text()).toBe('');
        });

        it('drops formatting it does not allow', async () => {
            const wrapper = await mountEditor({ modelValue: '', features: ALLOWED });
            const editor = editorOf(wrapper);

            paste(editor, '<p><u>a</u></p><hr><h1>b</h1>');
            editor.commands.insertContent('c');
            await settle();

            const html = wrapper.emitted<[string]>('update:modelValue')?.at(-1)?.[0] ?? '';
            expect(html).toContain('a');
            expect(html).toContain('b');
            expect(html).not.toMatch(/<u>|<hr>|<h1>/);
        });

        /**
         * A link, a numbered list and a code block carrying every attribute the library would parse
         * from them, plus a handler and a style that no mode keeps.
         */
        const ATTRIBUTED =
            '<p><a href="https://x.test" onclick="x()" target="_self" rel="opener" class="zz" ' +
            'title="Spokes" style="color:red">ok</a></p>' +
            '<ol start="3" type="a"><li><p>Truing</p></li></ol>' +
            '<pre><code class="language-js">tension()</code></pre>';

        it('keeps a link’s own target, rel, class and title, a list’s start and a code class with no list', async () => {
            const wrapper = await mountEditor({ modelValue: ATTRIBUTED });
            const editor = editorOf(wrapper);

            const seeded =
                '<p><a target="_self" rel="opener" class="zz" href="https://x.test" title="Spokes">ok</a></p>' +
                '<ol start="3" type="a"><li><p>Truing</p></li></ol>' +
                '<pre><code class="language-js">tension()</code></pre>';
            expect(editor.getHTML()).toBe(seeded);
            editor.commands.setContent('');
            paste(editor, ATTRIBUTED);
            await settle();
            // The kit's trailing node adds an empty paragraph after a pasted code block.
            expect(editor.getHTML().replace(/<p><\/p>$/, '')).toBe(seeded);
        });

        it('keeps only a link’s href, and no list or code attribute, with a list', async () => {
            const wrapper = await mountEditor({
                modelValue: ATTRIBUTED,
                features: ['link', 'orderedList', 'codeBlock'],
            });
            const editor = editorOf(wrapper);

            const restricted =
                '<p><a target="_blank" rel="noreferrer noopener" href="https://x.test">ok</a></p>' +
                '<ol><li><p>Truing</p></li></ol>' +
                '<pre><code>tension()</code></pre>';
            expect(editor.getHTML()).toBe(restricted);
            editor.commands.setContent('');
            paste(editor, ATTRIBUTED);
            await settle();
            // The kit's trailing node adds an empty paragraph after a pasted code block.
            expect(editor.getHTML().replace(/<p><\/p>$/, '')).toBe(restricted);
            // A command cannot put one back either: the attributes are not in the schema.
            editor.commands.selectAll();
            editor.commands.setLink({ href: 'https://y.test', target: '_self', class: 'zz' });
            expect(editor.getHTML()).toContain(
                '<a target="_blank" rel="noreferrer noopener" href="https://y.test">',
            );
        });

        it('drops a script link and every handler pasted into a restricted editor', async () => {
            const wrapper = await mountEditor({ modelValue: '', features: ['bold', 'link'] });
            const editor = editorOf(wrapper);

            paste(
                editor,
                '<p onclick="x()"><a href="javascript:alert(1)">bad</a> ' +
                    '<a href="https://x.test" onmouseover="y()">ok</a> ' +
                    '<strong onfocus="z()">tight</strong></p>',
            );
            await settle();

            expect(editor.getHTML()).toBe(
                '<p>bad <a target="_blank" rel="noreferrer noopener" href="https://x.test">ok</a> ' +
                    '<strong>tight</strong></p>',
            );
        });

        describe('the schema each list builds', () => {
            /** Per node and mark, the attributes it carries, so a kit that widens either fails. */
            const schemaOf = (editor: Editor) => ({
                nodes: Object.fromEntries(
                    Object.entries(editor.schema.nodes)
                        .map(([name, type]) => [name, Object.keys(type.spec.attrs ?? {}).sort()])
                        .sort(([a], [b]) => String(a).localeCompare(String(b))),
                ),
                marks: Object.fromEntries(
                    Object.entries(editor.schema.marks)
                        .map(([name, type]) => [name, Object.keys(type.spec.attrs ?? {}).sort()])
                        .sort(([a], [b]) => String(a).localeCompare(String(b))),
                ),
            });

            const SPINE = { doc: [], hardBreak: [], paragraph: [], text: [] };
            const heading = { heading: ['level'] };

            const SINGLE: readonly [string, object, object][] = [
                ['bold', {}, { bold: [] }],
                ['italic', {}, { italic: [] }],
                ['underline', {}, { underline: [] }],
                ['strike', {}, { strike: [] }],
                ['code', {}, { code: [] }],
                ['heading1', heading, {}],
                ['heading2', heading, {}],
                ['heading3', heading, {}],
                ['heading4', heading, {}],
                ['heading5', heading, {}],
                ['heading6', heading, {}],
                ['bulletList', { bulletList: [], listItem: [] }, {}],
                ['orderedList', { listItem: [], orderedList: [] }, {}],
                ['blockquote', { blockquote: [] }, {}],
                ['codeBlock', { codeBlock: [] }, {}],
                ['horizontalRule', { horizontalRule: [] }, {}],
                ['link', {}, { link: ['href'] }],
                ['clearFormatting', {}, {}],
            ];

            const sorted = (record: object) =>
                Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)));

            it('holds the spine alone for an empty list', async () => {
                const wrapper = await mountEditor({ modelValue: '', features: [] });
                expect(schemaOf(editorOf(wrapper))).toEqual({ nodes: SPINE, marks: {} });
            });

            it.each(SINGLE)('holds the spine and %s alone', async (feature, nodes, marks) => {
                const wrapper = await mountEditor({
                    modelValue: '',
                    features: [feature as never],
                });
                expect(schemaOf(editorOf(wrapper))).toEqual({
                    nodes: sorted({ ...SPINE, ...nodes }),
                    marks: sorted(marks),
                });
            });

            it('holds every feature for the full list, with only a heading’s level and a link’s href', async () => {
                const wrapper = await mountEditor({
                    modelValue: '',
                    features: SINGLE.map(([feature]) => feature as never),
                });
                expect(schemaOf(editorOf(wrapper))).toEqual({
                    nodes: sorted(Object.assign({}, SPINE, ...SINGLE.map(([, nodes]) => nodes))),
                    marks: sorted(Object.assign({}, ...SINGLE.map(([, , marks]) => marks))),
                });
            });

            it('holds today’s schema, attributes and all, with no list', async () => {
                const wrapper = await mountEditor({ modelValue: '' });
                expect(schemaOf(editorOf(wrapper))).toEqual({
                    nodes: {
                        blockquote: [],
                        bulletList: [],
                        codeBlock: ['language'],
                        doc: [],
                        hardBreak: [],
                        heading: ['level'],
                        horizontalRule: [],
                        listItem: [],
                        orderedList: ['start', 'type'],
                        paragraph: [],
                        text: [],
                    },
                    marks: {
                        bold: [],
                        code: [],
                        italic: [],
                        link: ['class', 'href', 'rel', 'target', 'title'],
                        strike: [],
                        underline: [],
                    },
                });
            });
        });

        /** A stored value that carries formatting the toolbar below does not offer. */
        const STORED =
            '<h2>Chain wear</h2><blockquote><p>Check the <s>old</s> <code>pin</code></p></blockquote>' +
            '<p>Done</p>';

        it('drops a stored value’s formatting on the first edit without preserve', async () => {
            const wrapper = await mountEditor({ modelValue: STORED, features: ['bold'] });

            editorOf(wrapper).commands.insertContent('X');
            await settle();

            const html = wrapper.emitted<[string]>('update:modelValue')?.at(-1)?.[0] ?? '';
            expect(html).not.toMatch(/<h2>|<blockquote>|<s>|<code>/);
        });

        it('keeps what preserve names through the first edit, with no button for it', async () => {
            const wrapper = await mountEditor({
                modelValue: STORED,
                features: ['bold'],
                preserve: ['heading2', 'blockquote', 'strike', 'code'],
            });

            editorOf(wrapper).commands.insertContent('X');
            await settle();

            expect(wrapper.emitted<[string]>('update:modelValue')?.at(-1)?.[0]).toBe(
                `<h2>X${STORED.slice('<h2>'.length)}`,
            );
            expect(buttonsOf(wrapper)).toEqual(['rich-editor-bold']);
        });

        it('keeps a preserved heading level beside the toolbar’s own', async () => {
            const wrapper = await mountEditor({
                modelValue: '<h3>Hubs</h3><h2>Rims</h2>',
                features: ['heading3'],
                preserve: ['heading2'],
            });

            expect(editorOf(wrapper).getHTML()).toBe('<h3>Hubs</h3><h2>Rims</h2>');
            expect(buttonsOf(wrapper)).toEqual(['rich-editor-heading-3']);
        });

        it('does not answer the shortcut or the typed rule of what preserve keeps', async () => {
            // The control first: with heading 2 as a feature, both make one.
            const control = await mountEditor({
                modelValue: '<p>Spoke key</p>',
                features: ['heading2'],
            });
            press(editorOf(control), '2', { altKey: true, code: 'Digit2' });
            expect(editorOf(control).getHTML()).toContain('<h2>Spoke key</h2>');
            editorOf(control).commands.setContent('');
            typeText(editorOf(control), '## ');
            expect(editorOf(control).getHTML()).toContain('<h2></h2>');

            const wrapper = await mountEditor({
                modelValue: '<p>Spoke key</p>',
                features: ['bold'],
                preserve: ['heading2', 'blockquote'],
            });
            const editor = editorOf(wrapper);
            press(editor, '2', { altKey: true, code: 'Digit2' });
            expect(editor.getHTML()).toBe('<p>Spoke key</p>');
            editor.commands.setContent('');
            typeText(editor, '## ');
            typeText(editor, '> ');
            expect(editor.getHTML()).not.toMatch(/<h2>|<blockquote>/);
        });

        it('keeps a heading level of the feature list typed beside a preserved one', async () => {
            const wrapper = await mountEditor({
                modelValue: '',
                features: ['heading3'],
                preserve: ['heading2'],
            });
            const editor = editorOf(wrapper);
            press(editor, '2', { altKey: true, code: 'Digit2' });
            expect(editor.getHTML()).not.toContain('<h2>');
            press(editor, '3', { altKey: true, code: 'Digit3' });
            expect(editor.getHTML()).toContain('<h3>');
        });

        it('does not autolink a typed URL under a link that preserve alone keeps', async () => {
            const control = await mountEditor({ modelValue: '', features: ['link'] });
            editorOf(control).commands.insertContent('https://bikes.test ');
            expect(editorOf(control).getHTML()).toContain('<a ');

            const wrapper = await mountEditor({
                modelValue: '<p><a href="https://shop.test">Shop</a></p>',
                features: ['bold'],
                preserve: ['link'],
            });
            const editor = editorOf(wrapper);
            expect(editor.getHTML()).toContain('href="https://shop.test"');
            editor.commands.setContent('');
            editor.commands.insertContent('https://bikes.test ');
            expect(editor.getHTML()).not.toContain('<a ');
        });

        it('reads preserve once', async () => {
            const preserve: RichEditorFeature[] = ['heading2'];
            const wrapper = await mountEditor({ modelValue: '', features: ['bold'], preserve });

            preserve.push('blockquote');
            await wrapper.setProps({ preserve: ['blockquote', 'strike'] });
            await settle();

            expect(editorOf(wrapper).schema.nodes.heading).toBeDefined();
            expect(editorOf(wrapper).schema.nodes.blockquote).toBeUndefined();
            expect(editorOf(wrapper).schema.marks.strike).toBeUndefined();
        });

        it('changes nothing with preserve and no features', async () => {
            const wrapper = await mountEditor({ modelValue: '', preserve: ['heading2'] });

            expect(buttonsOf(wrapper)).toEqual(TOOLS.map(([name]) => `rich-editor-${name}`));
            expect(editorOf(wrapper).schema.marks.underline).toBeDefined();
        });

        it('treats a preserve value that is not a list as none, and warns', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const wrapper = await mountEditor({
                modelValue: STORED,
                features: ['bold'],
                preserve: null as never,
            });

            expect(editorOf(wrapper).schema.nodes.heading).toBeUndefined();
            expect(warn).toHaveBeenCalledTimes(1);
            expect(String(warn.mock.calls[0]?.[0])).toContain('`preserve`');
        });

        it('treats a features value that is not a list as not given, and warns', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const wrapper = await mountEditor({ modelValue: '', features: null as never });

            expect(buttonsOf(wrapper)).toEqual(TOOLS.map(([name]) => `rich-editor-${name}`));
            expect(editorOf(wrapper).schema.marks.underline).toBeDefined();
            expect(warn).toHaveBeenCalledTimes(1);
            expect(String(warn.mock.calls[0]?.[0])).toContain('`features`');
        });

        it('ignores the shortcut of a feature it does not allow', async () => {
            // The control first: the default editor does bind both shortcuts.
            const control = await mountEditor({ modelValue: '<p>Spoke key</p>' });
            editorOf(control).commands.selectAll();
            press(editorOf(control), 'u');
            expect(editorOf(control).getHTML()).toContain('<u>');

            const wrapper = await mountEditor({
                modelValue: '<p>Spoke key</p>',
                features: ALLOWED,
            });
            const editor = editorOf(wrapper);
            editor.commands.selectAll();
            press(editor, 'u');
            press(editor, '1', { altKey: true, code: 'Digit1' });
            await settle();

            expect(editor.getHTML()).not.toMatch(/<u>|<h1>/);
        });

        it('toggles a heading level and a quote', async () => {
            const wrapper = await mountEditor({
                modelValue: '<p>Brake pads</p>',
                features: ALLOWED,
            });
            const editor = editorOf(wrapper);
            editor.commands.setTextSelection(3);

            await tool(wrapper, 'heading-2').trigger('click');
            await wrapper.vm.$nextTick();
            expect(tool(wrapper, 'heading-2').attributes('aria-pressed')).toBe('true');
            expect(tool(wrapper, 'heading-3').attributes('aria-pressed')).toBe('false');
            expect(editor.getHTML()).toContain('<h2>Brake pads</h2>');

            await tool(wrapper, 'blockquote').trigger('click');
            await wrapper.vm.$nextTick();
            expect(tool(wrapper, 'blockquote').attributes('aria-pressed')).toBe('true');
            expect(editor.getHTML()).toContain('<blockquote>');
        });

        it('removes formatting', async () => {
            const wrapper = await mountEditor({
                modelValue: '<h2><strong>text</strong></h2>',
                features: ['bold', 'heading2', 'clearFormatting'],
            });
            const editor = editorOf(wrapper);
            editor.commands.selectAll();

            const button = tool(wrapper, 'clear-formatting');
            expect(button.attributes('aria-label')).toBe('Remove formatting');
            expect(button.attributes('aria-pressed')).toBeUndefined();
            await button.trigger('click');

            // The kit's trailing node may add an empty paragraph after; the text is bare.
            expect(editor.getHTML()).toMatch(/^<p>text<\/p>(<p><\/p>)?$/);
        });

        it('draws no toolbar for an empty feature list', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Bench 3</p>', features: [] });

            expect(wrapper.find('[data-testid="rich-editor-toolbar"]').exists()).toBe(false);
            expect(wrapper.find('[role="group"]').exists()).toBe(false);
            expect(editableArea(wrapper).element).toBeInstanceOf(HTMLElement);
        });

        it('reads features once', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Bench 3</p>', features: ['bold'] });

            await wrapper.setProps({ features: ['italic', 'underline'] });
            await settle();

            expect(buttonsOf(wrapper)).toEqual(['rich-editor-bold']);
            expect(editorOf(wrapper).schema.marks.italic).toBeUndefined();
        });

        it('adds a consumer extension', async () => {
            const created = vi.fn();
            const wrapper = await mountEditor({
                modelValue: '<p>Bench 3</p>',
                extensions: [Extension.create({ name: 'workshopProbe', onCreate: created })],
            });

            expect(created).toHaveBeenCalledTimes(1);
            expect(
                editorOf(wrapper).extensionManager.extensions.map((extension) => extension.name),
            ).toContain('workshopProbe');
        });

        it('draws a consumer action after the built-ins', async () => {
            const wrapper = await mountEditor({
                modelValue: '<p>Bench 3</p>',
                toolbarActions: [action()],
            });

            const buttons = wrapper.get('[data-testid="rich-editor-toolbar"]').findAll('button');
            const last = buttons.at(-1);
            expect(last?.attributes('data-action')).toBe('placeholder');
            expect(last?.attributes('data-testid')).toBe('rich-editor-action');
            expect(last?.attributes('aria-label')).toBe('Insert the customer’s name');
            expect(last?.attributes('type')).toBe('button');
            expect(last?.attributes('aria-pressed')).toBeUndefined();
            expect(last?.find('[data-testid="glyph"]').exists()).toBe(true);
            // Behind one separator of its own: today's two, and a third before the actions.
            expect(
                wrapper
                    .get('[data-testid="rich-editor-toolbar"]')
                    .findAll('[aria-hidden="true"].bg-input'),
            ).toHaveLength(3);
        });

        it('runs an action with the editor', async () => {
            const run = vi.fn();
            const wrapper = await mountEditor({
                modelValue: '<p>Bench 3</p>',
                toolbarActions: [action({ run })],
            });

            await wrapper.get('[data-action="placeholder"]').trigger('click');

            expect(run).toHaveBeenCalledTimes(1);
            expect(run).toHaveBeenCalledWith(editorOf(wrapper));
        });

        it('presses an action that reports it is active', async () => {
            const wrapper = await mountEditor({
                modelValue: '<p>Bench 3</p>',
                toolbarActions: [
                    action({
                        key: 'bold-too',
                        isActive: (editor: Editor) => editor.isActive('bold'),
                        run: (editor: Editor) => editor.chain().focus().toggleBold().run(),
                    }),
                ],
            });
            const button = () => wrapper.get('[data-action="bold-too"]');
            expect(button().attributes('aria-pressed')).toBe('false');

            editorOf(wrapper).commands.selectAll();
            await button().trigger('click');
            await wrapper.vm.$nextTick();

            expect(button().attributes('aria-pressed')).toBe('true');
            expect(button().attributes('data-active')).toBe('true');
        });

        it('disables an action that reports it', async () => {
            const wrapper = await mountEditor({
                modelValue: '<p>Bench 3</p>',
                toolbarActions: [action({ isDisabled: () => true })],
            });

            expect(
                (wrapper.get('[data-action="placeholder"]').element as HTMLButtonElement).disabled,
            ).toBe(true);
        });

        it('does not run an action without an editor', async () => {
            const run = vi.fn();
            // `mount` runs `onMounted` before it returns, so the toolbar is never pressable here
            // before the editor exists (a server renders it, and nothing presses it there).
            // After the unmount the button is detached, and Vue leaves its listener on it: a
            // press still reaches the handler, which finds no editor.
            const later = await mountEditor({
                modelValue: '<p>Bench 3</p>',
                toolbarActions: [action({ run })],
            });
            const button = later.get('[data-action="placeholder"]').element as HTMLButtonElement;
            later.unmount();
            mounted.splice(mounted.indexOf(later), 1);
            button.click();
            expect(run).not.toHaveBeenCalled();
        });

        it('wraps a longer toolbar', async () => {
            const plain = await mountEditor({ modelValue: '<p>Bench 3</p>' });
            const withActions = await mountEditor({
                modelValue: '<p>Bench 3</p>',
                toolbarActions: [action()],
            });
            const withFeatures = await mountEditor({
                modelValue: '<p>Bench 3</p>',
                features: ALLOWED,
            });

            const wrapsOf = (wrapper: VueWrapper) =>
                wrapper.get('[data-testid="rich-editor-toolbar"]').classes().includes('flex-wrap');
            expect(wrapsOf(plain)).toBe(false);
            expect(wrapsOf(withActions)).toBe(true);
            expect(wrapsOf(withFeatures)).toBe(true);
        });

        it('takes a live change of the actions', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Bench 3</p>' });

            await wrapper.setProps({ toolbarActions: [action()] });

            expect(wrapper.find('[data-action="placeholder"]').exists()).toBe(true);
        });

        it('draws only the actions for an empty feature list with actions', async () => {
            const wrapper = await mountEditor({
                modelValue: '<p>Bench 3</p>',
                features: [],
                toolbarActions: [action()],
            });

            expect(buttonsOf(wrapper)).toEqual(['rich-editor-action']);
            expect(
                wrapper
                    .get('[data-testid="rich-editor-toolbar"]')
                    .findAll('[aria-hidden="true"].bg-input'),
            ).toHaveLength(0);
        });
    });

    describe('invalid', () => {
        it('marks the box and the area invalid', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Bench 3</p>', invalid: true });

            const box = wrapper.get('[data-slot="rich-editor"]');
            expect(box.attributes('aria-invalid')).toBe('true');
            expect(editableArea(wrapper).attributes('aria-invalid')).toBe('true');
            const classes = box.classes();
            for (const rule of [
                'aria-invalid:border-destructive',
                'aria-invalid:ring-3',
                'aria-invalid:ring-destructive/20',
                'dark:aria-invalid:ring-destructive/40',
            ]) {
                expect(classes, rule).toContain(rule);
            }

            await wrapper.setProps({ invalid: false });
            await settle();
            expect(box.attributes('aria-invalid')).toBeUndefined();
            expect(editableArea(wrapper).attributes('aria-invalid')).toBeUndefined();
        });

        it('wins over an aria-invalid from contentAttributes', async () => {
            const wrapper = await mountEditor({
                modelValue: '<p>Bench 3</p>',
                invalid: true,
                contentAttributes: { 'aria-invalid': 'false' },
            });

            expect(editableArea(wrapper).attributes('aria-invalid')).toBe('true');
        });

        it('keeps an aria-invalid from contentAttributes on the area only', async () => {
            const wrapper = await mountEditor({
                modelValue: '<p>Bench 3</p>',
                contentAttributes: { 'aria-invalid': 'true' },
            });

            expect(editableArea(wrapper).attributes('aria-invalid')).toBe('true');
            expect(
                wrapper.get('[data-slot="rich-editor"]').attributes('aria-invalid'),
            ).toBeUndefined();
        });
    });

    describe('insertText', () => {
        beforeEach(shimRangeRects);

        const insertOf = (wrapper: VueWrapper) =>
            (wrapper.vm as unknown as { insertText: (text: string) => void }).insertText;

        it('inserts plain text at the caret', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Dear , thanks</p>' });
            const editor = editorOf(wrapper);
            editor.commands.setTextSelection(6);

            insertOf(wrapper)('{customer_name}');
            insertOf(wrapper)(' <b>now</b>');
            await settle();

            expect(editor.getHTML()).toBe(
                '<p>Dear {customer_name} &lt;b&gt;now&lt;/b&gt;, thanks</p>',
            );
            expect(editor.state.selection.from).toBe(6 + '{customer_name} <b>now</b>'.length);
            await vi.waitFor(
                () => expect(document.activeElement).toBe(editableArea(wrapper).element),
                {
                    timeout: 2000,
                },
            );
        });

        it('does nothing for empty text', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Rim tape</p>' });
            const editor = editorOf(wrapper);
            editor.commands.selectAll();
            const before = editor.state.selection.toJSON();

            insertOf(wrapper)('');
            await settle();

            expect(editor.getHTML()).toBe('<p>Rim tape</p>');
            expect(editor.state.selection.toJSON()).toEqual(before);
        });

        it('does nothing once the editor is destroyed', async () => {
            const wrapper = await mountEditor({ modelValue: '<p>Rim tape</p>' });
            const insert = insertOf(wrapper);
            wrapper.unmount();
            mounted.splice(mounted.indexOf(wrapper), 1);
            expect(() => insert('x')).not.toThrow();
        });
    });

    describe('the presets', () => {
        beforeEach(shimRangeRects);

        /** The presets' editor is built once their libraries arrive, a little after the mount. */
        async function mountWithPresets(props: Parameters<typeof RichEditor<'html'>>[0]) {
            const wrapper = mount(RichEditor<'html'>, { props, attachTo: document.body });
            mounted.push(wrapper);
            for (let tries = 0; tries < 40 && editorOf(wrapper) === undefined; tries += 1) {
                await settle();
            }
            return wrapper;
        }

        const PRESETS = {
            mentions: { items: async () => [] },
            tables: true,
            upload: async () => ({ src: 'https://x.test/a.jpg' }),
        } as const;

        it('loads none of their libraries, and builds at once, when none is given', async () => {
            loaded.clear();
            const before = built.count;
            const wrapper = mount(RichEditor, {
                props: { modelValue: '<p>Bench 3</p>' },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            // Built in `onMounted`, synchronously: no wait for a library.
            expect(built.count).toBe(before + 1);
            await settle();
            expect([...loaded]).toEqual([]);
        });

        it('draws what it drew without them: the same toolbar, content class and no region', async () => {
            const wrapper = await mountEditor({ modelValue: '' });
            const area = editableArea(wrapper).attributes('class') ?? '';
            expect(area).not.toContain('data-type=mention');
            expect(area).not.toContain('[&_th]');
            expect(area).not.toContain('[&_img]');
            expect(wrapper.find('[role="status"]').exists()).toBe(false);
            expect(wrapper.find('[data-testid="rich-editor-table"]').exists()).toBe(false);
            expect(editableArea(wrapper).attributes('aria-expanded')).toBeUndefined();
        });

        it('loads each library only for its own prop', async () => {
            loaded.clear();
            await mountWithPresets({ modelValue: '', tables: true });
            expect([...loaded].sort()).toEqual(['./presetRuntime', '@tiptap/extension-table']);
            loaded.clear();
            await mountWithPresets({ modelValue: '', mentions: PRESETS.mentions });
            expect([...loaded].sort()).toEqual([
                '@tiptap/extension-mention',
                '@tiptap/pm/state',
                '@tiptap/pm/view',
            ]);
        });

        it('reaches the list, the table menu and the upload block only by import()', async () => {
            // The run time is loaded once per suite: what stays out of a plain editor's bundle
            // is what this file reaches statically, which the tarball proof holds.
            loaded.clear();
            const wrapper = mount(RichEditor, {
                props: { modelValue: '<p>Bench 3</p>' },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await settle();
            expect(loaded.has('./presetRuntime')).toBe(false);
        });

        it('builds no editor when it is unmounted before the libraries arrive', async () => {
            const before = built.count;
            const wrapper = mount(RichEditor, {
                props: { modelValue: '', tables: true },
                attachTo: document.body,
            });
            wrapper.unmount();
            await settle();
            await settle();
            expect(built.count).toBe(before);
        });

        it('holds every node they add to its named attributes, with a feature list', async () => {
            const wrapper = await mountWithPresets({ modelValue: '', features: [], ...PRESETS });
            const editor = editorOf(wrapper);
            const attrs = (name: string) =>
                Object.keys(editor.schema.nodes[name]?.spec.attrs ?? {}).sort();
            expect(Object.keys(editor.schema.nodes).sort()).toEqual([
                'doc',
                'hardBreak',
                'image',
                'mention',
                'paragraph',
                'table',
                'tableCell',
                'tableHeader',
                'tableRow',
                'text',
            ]);
            expect(Object.keys(editor.schema.marks)).toEqual([]);
            expect(attrs('mention')).toEqual(['id', 'label']);
            expect(attrs('image')).toEqual(['alt', 'src']);
            expect(attrs('table')).toEqual([]);
            expect(attrs('tableRow')).toEqual([]);
            expect(attrs('tableCell')).toEqual(['colspan', 'rowspan']);
            expect(attrs('tableHeader')).toEqual(['colspan', 'rowspan']);
        });

        it('holds them to the same attributes without a feature list', async () => {
            const wrapper = await mountWithPresets({ modelValue: '', ...PRESETS });
            const editor = editorOf(wrapper);
            const attrs = (name: string) =>
                Object.keys(editor.schema.nodes[name]?.spec.attrs ?? {}).sort();
            expect(attrs('mention')).toEqual(['id', 'label']);
            expect(attrs('image')).toEqual(['alt', 'src']);
            expect(attrs('tableCell')).toEqual(['colspan', 'rowspan']);
            // Today's kit is untouched beside them.
            expect(Object.keys(editor.schema.marks.link?.spec.attrs ?? {}).sort()).toEqual([
                'class',
                'href',
                'rel',
                'target',
                'title',
            ]);
        });

        it('drops every hostile attribute pasted into the nodes they add', async () => {
            const wrapper = await mountWithPresets({
                modelValue: '',
                features: ['bold', 'link'],
                ...PRESETS,
                // Every source is let through the paste, so the schema's own rule is read.
                allowImageSrc: () => true,
            });
            const editor = editorOf(wrapper);
            editor.view.pasteHTML(
                '<p><span data-type="mention" data-id="jb" data-label="Jonas Brandt" ' +
                    'data-mention-suggestion-char="!" onclick="x()" style="color:red" class="zz">@Jonas Brandt</span></p>' +
                    '<img src="javascript:alert(1)" onerror="x()">' +
                    '<img src="https://x.test/a.jpg" alt="Hub" style="width:1px" onload="y()">' +
                    '<table style="width:1px" onmouseover="z()"><tbody><tr>' +
                    '<td colspan="99999" rowspan="-4" style="background:url(javascript:x)" onclick="w()">' +
                    '<a href="javascript:alert(2)">Spokes</a></td></tr></tbody></table>',
                new Event('paste') as ClipboardEvent,
            );
            await settle();
            const html = editor.getHTML();
            expect(html).toContain(
                '<span data-type="mention" data-id="jb" data-label="Jonas Brandt">@Jonas Brandt</span>',
            );
            expect(html).toContain('<img src="https://x.test/a.jpg" alt="Hub">');
            expect(html).toContain('colspan="20"');
            expect(html).not.toMatch(/javascript:|on[a-z]+=|style=|class=|rowspan|suggestion-char/);
        });
    });

    it('destroys the editor when it is unmounted', async () => {
        const wrapper = await mountEditor();
        const destroy = vi.spyOn(editorOf(wrapper), 'destroy');

        wrapper.unmount();

        expect(destroy).toHaveBeenCalledTimes(1);
    });

    /**
     * The editor owns DOM, so it is built in `onMounted` and never on a server — the same guard
     * the chart and the code editor keep, here in the library's own idiom (`useEditor` builds
     * there for this reason). What a server renders is the box and the toolbar, which is real
     * markup and is read as such; the count is what holds the guard, for the reason the mock at
     * the top of this file gives.
     *
     * Known limit, stated here because nothing else can: the client then adds the editable area,
     * so a server-rendered page logs a hydration mismatch. A consumer who minds wraps this in a
     * client-only boundary.
     */
    it('builds no editor, and renders its box and toolbar, where there is no document', async () => {
        vi.stubGlobal('document', undefined);
        built.count = 0;

        const markup = await renderToString(
            createSSRApp({ render: () => h(RichEditor, { modelValue: '<p>Bench 3</p>' }) }),
        );

        expect(built.count).toBe(0);
        expect(markup).toContain('data-slot="rich-editor"');
        expect(markup).toContain('data-testid="rich-editor-toolbar"');
        expect(markup).not.toContain('contenteditable');
    });
});
