import type { Editor } from '@tiptap/vue-3';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RichEditor from './RichEditor.vue';
import RichEditorMentionList from './RichEditorMentionList.vue';
import type { RichEditorMentionItem } from './presets';

/**
 * The mention preset, through the editor that draws it: the list is `RichEditorMentionList`, and
 * the typing, the keys and the atom are the editor's. The real libraries throughout.
 */

const mounted: VueWrapper[] = [];

afterEach(() => {
    vi.restoreAllMocks();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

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

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

const PEOPLE: readonly RichEditorMentionItem[] = [
    { id: 'jb', label: 'Jonas Brandt', secondary: 'Wheels' },
    { id: 'ml', label: 'Mara Linden', secondary: 'Wheels and brakes' },
    { id: 'mv', label: 'Marek Vogel' },
];

async function mountEditor(
    items: (
        query: string,
        context: { signal: AbortSignal },
    ) => Promise<readonly RichEditorMentionItem[]>,
    trigger?: string,
) {
    const wrapper = mount(RichEditor, {
        props: { modelValue: '<p></p>', mentions: { items, ...(trigger ? { trigger } : {}) } },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    // The presets' libraries are loaded with `import()`, so the editor arrives a little later.
    for (let tries = 0; tries < 40 && editorOf(wrapper) === undefined; tries += 1) {
        await settle();
    }
    return wrapper;
}

const editorOf = (wrapper: VueWrapper): Editor =>
    (wrapper.vm as unknown as { editor: Editor }).editor;

async function type(editor: Editor, text: string) {
    editor.commands.focus('end');
    editor.commands.insertContent(text);
    await flushPromises();
    await settle();
}

async function key(editor: Editor, name: string) {
    editor.view.dom.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
    await flushPromises();
    await settle();
}

const list = () => document.body.querySelector<HTMLElement>('[role="listbox"]');
const options = () => [...document.body.querySelectorAll<HTMLElement>('[role="option"]')];

describe('RichEditorMentionList', () => {
    it('is the component the editor draws the list with', () => {
        expect(RichEditorMentionList).toBeTruthy();
    });

    it('opens under the caret on the trigger, named, with the first option active', async () => {
        const items = vi.fn(async () => PEOPLE.slice(0, 1));
        const wrapper = await mountEditor(items);
        const editor = editorOf(wrapper);
        await type(editor, '@jo');

        expect(items).toHaveBeenLastCalledWith(
            'jo',
            expect.objectContaining({ signal: expect.any(AbortSignal) }),
        );
        expect(list()?.getAttribute('aria-label')).toBe('Suggestions');
        expect(editor.view.dom.getAttribute('aria-controls')).toBe(list()?.id);
        expect(editor.view.dom.getAttribute('aria-expanded')).toBe('true');
        expect(editor.view.dom.getAttribute('aria-activedescendant')).toBe(options()[0]?.id);
        expect(options()[0]?.getAttribute('aria-selected')).toBe('true');
        expect(
            document.body.querySelector('[data-slot="rich-editor-mention-list"]')?.textContent,
        ).toContain('↑ ↓ to choose · Enter to insert');
        // The typed query wears the dotted line while the list is open.
        expect(editor.view.dom.querySelector('.decoration-dotted')?.textContent).toBe('@jo');
    });

    it('inserts the active option as one atom on Enter', async () => {
        const wrapper = await mountEditor(async () => PEOPLE.slice(0, 1));
        const editor = editorOf(wrapper);
        await type(editor, '@jo');
        await key(editor, 'Enter');

        const html = editor.getHTML();
        expect(html).toContain(
            '<span data-type="mention" data-id="jb" data-label="Jonas Brandt">@Jonas Brandt</span>',
        );
        expect(html).not.toContain('data-mention-suggestion-char');
        expect(list()).toBeNull();
        expect(editor.view.dom.getAttribute('aria-expanded')).toBe('false');
        expect(editor.view.dom.getAttribute('aria-activedescendant')).toBeNull();
    });

    it('moves with the arrows and clamps at both ends, and Tab inserts', async () => {
        const wrapper = await mountEditor(async () => PEOPLE);
        const editor = editorOf(wrapper);
        await type(editor, '@ma');
        await key(editor, 'ArrowUp');
        expect(editor.view.dom.getAttribute('aria-activedescendant')).toBe(options()[0]?.id);
        await key(editor, 'ArrowDown');
        await key(editor, 'ArrowDown');
        await key(editor, 'ArrowDown');
        expect(editor.view.dom.getAttribute('aria-activedescendant')).toBe(options()[2]?.id);
        await key(editor, 'Tab');
        expect(editor.getHTML()).toContain('data-id="mv"');
    });

    it('closes on Escape and leaves the query as typed text', async () => {
        const wrapper = await mountEditor(async () => PEOPLE);
        const editor = editorOf(wrapper);
        await type(editor, '@jo');
        await key(editor, 'Escape');

        expect(list()).toBeNull();
        expect(editor.getHTML()).toBe('<p>@jo</p>');
    });

    it('closes when the query has no items', async () => {
        const wrapper = await mountEditor(async (query) => (query === 'j' ? PEOPLE : []));
        const editor = editorOf(wrapper);
        await type(editor, '@j');
        expect(list()).not.toBeNull();
        await type(editor, 'zz');
        expect(list()).toBeNull();
    });

    it('aborts the older request when a newer query is typed', async () => {
        const signals: AbortSignal[] = [];
        const wrapper = await mountEditor(async (_query, { signal }) => {
            signals.push(signal);
            return PEOPLE;
        });
        const editor = editorOf(wrapper);
        await type(editor, '@j');
        await type(editor, 'o');
        expect(signals.length).toBeGreaterThanOrEqual(2);
        expect(signals.at(-2)?.aborted).toBe(true);
        expect(signals.at(-1)?.aborted).toBe(false);
    });

    it('inserts and highlights by pointer, and keeps the focus in the text', async () => {
        const wrapper = await mountEditor(async () => PEOPLE);
        const editor = editorOf(wrapper);
        await type(editor, '@m');
        const second = options()[1]!;
        second.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
        await settle();
        expect(editor.view.dom.getAttribute('aria-activedescendant')).toBe(second.id);
        const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        second.dispatchEvent(down);
        expect(down.defaultPrevented).toBe(true);
        second.click();
        await settle();
        expect(editor.getHTML()).toContain('data-id="ml"');
    });

    it('announces the count once when the list opens and when the count changes', async () => {
        const wrapper = await mountEditor(async (query) =>
            query.length > 1 ? PEOPLE.slice(0, 1) : PEOPLE,
        );
        const editor = editorOf(wrapper);
        const region = wrapper.get('[role="status"]');
        await type(editor, '@m');
        expect(region.text()).toBe('3 suggestions');
        await type(editor, 'a');
        expect(region.text()).toBe('1 suggestions');
    });

    it('takes another trigger', async () => {
        const wrapper = await mountEditor(async () => PEOPLE, '#');
        const editor = editorOf(wrapper);
        await type(editor, '#jo');
        await key(editor, 'Enter');
        expect(editor.getHTML()).toContain('>#Jonas Brandt</span>');
    });

    it('draws the atom in the info tone', async () => {
        const wrapper = await mountEditor(async () => PEOPLE);
        const classes = editorOf(wrapper).view.dom.className;
        expect(classes).toContain('[&_[data-type=mention]]:bg-primary/10');
        expect(classes).toContain('[&_[data-type=mention]]:text-primary-on-wash');
    });

    it('removes the atom whole with Backspace', async () => {
        const wrapper = await mountEditor(async () => PEOPLE);
        const editor = editorOf(wrapper);
        await type(editor, '@jo');
        await key(editor, 'Enter');
        // The caret right after the atom, which sits at the paragraph's start.
        editor.commands.setTextSelection(2);
        await key(editor, 'Backspace');
        expect(editor.getHTML()).not.toContain('mention');
        expect(editor.getText()).not.toContain('@');
    });
});
