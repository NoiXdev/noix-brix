import type { Editor } from '@tiptap/vue-3';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import type { RichEditorAction, RichEditorMenuAction } from './action';
import RichEditor from './RichEditor.vue';

/**
 * A consumer's toolbar menu, through the editor that draws it. The module is recorded as it is
 * loaded, so a case can say whether an editor reached it at all.
 */

const { loaded } = vi.hoisted(() => ({ loaded: new Set<string>() }));
vi.mock('./RichEditorActionMenu.vue', async (importOriginal) => {
    loaded.add('RichEditorActionMenu');
    return importOriginal();
});

const mounted: VueWrapper[] = [];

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

afterEach(() => {
    vi.restoreAllMocks();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

const editorOf = (wrapper: VueWrapper): Editor =>
    (wrapper.vm as unknown as { editor: Editor }).editor;

const Glyph = { render: () => h('svg') };

function menuAction(overrides: Partial<RichEditorMenuAction> = {}): RichEditorMenuAction {
    return {
        key: 'snippets',
        label: 'Snippets',
        icon: Glyph,
        items: [
            {
                key: 'hours',
                label: 'Opening hours paragraph',
                run: (editor) => editor.commands.insertContent('Open 9 to 6.'),
            },
            { key: 'warranty', label: 'Warranty note', hint: '12 months', run: () => undefined },
            {
                key: 'visit',
                label: 'Last visit summary',
                run: () => undefined,
                isDisabled: () => true,
            },
        ],
        ...overrides,
    };
}

async function mountEditor(props: Record<string, unknown> = {}) {
    const wrapper = mount(RichEditor, {
        props: { modelValue: '<p>Bench 3</p>', toolbarActions: [menuAction()], ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    for (let tries = 0; tries < 40 && editorOf(wrapper) === undefined; tries += 1) {
        await settle();
    }
    await flushPromises();
    await settle();
    return wrapper;
}

const trigger = () => document.body.querySelector<HTMLButtonElement>('[data-action="snippets"]');
const rows = () => [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')];
const row = (label: string) => rows().find((item) => item.textContent?.startsWith(label));

async function openMenu() {
    trigger()!.click();
    await flushPromises();
    await settle();
}

describe('RichEditorActionMenu', () => {
    // First, because the module is recorded only the first time this file loads it.
    it('is not loaded by an editor without a menu action', async () => {
        const wrapper = mount(RichEditor, {
            props: {
                modelValue: '<p></p>',
                toolbarActions: [{ key: 'sign', label: 'Sign', icon: Glyph, run: () => {} }],
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await flushPromises();
        await settle();
        expect(loaded.has('RichEditorActionMenu')).toBe(false);
        await wrapper.setProps({ toolbarActions: [menuAction()] });
        await flushPromises();
        await settle();
        expect(loaded.has('RichEditorActionMenu')).toBe(true);
    });

    it('is the component the toolbar draws a menu action with', async () => {
        expect((await import('./RichEditorActionMenu.vue')).default).toBeTruthy();
    });

    it('draws the action button’s look as a menu trigger, never pressed', async () => {
        await mountEditor();
        const button = trigger()!;
        expect(button.getAttribute('data-testid')).toBe('rich-editor-action');
        expect(button.getAttribute('aria-label')).toBe('Snippets');
        expect(button.getAttribute('aria-haspopup')).toBe('menu');
        expect(button.hasAttribute('aria-pressed')).toBe(false);
        expect(button.disabled).toBe(false);
    });

    it('is a disabled button of the same look until its module arrives', () => {
        const wrapper = mount(RichEditor, {
            props: { modelValue: '<p></p>', toolbarActions: [menuAction()] },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        const button = trigger()!;
        expect(button.getAttribute('aria-haspopup')).toBe('menu');
        expect(button.getAttribute('aria-label')).toBe('Snippets');
        expect(button.disabled).toBe(true);
    });

    it('opens its rows, with a hint and a refused row', async () => {
        await mountEditor();
        await openMenu();
        expect(rows().map((item) => item.textContent?.trim())).toEqual([
            'Opening hours paragraph',
            'Warranty note12 months',
            'Last visit summary',
        ]);
        expect(row('Warranty note')?.lastElementChild?.textContent).toBe('12 months');
        expect(row('Last visit summary')?.hasAttribute('data-disabled')).toBe(true);
        expect(row('Opening hours paragraph')?.hasAttribute('data-disabled')).toBe(false);
    });

    it('calls the chosen row’s run with the editor and puts the focus back in the text', async () => {
        const run = vi.fn();
        const wrapper = await mountEditor({
            toolbarActions: [
                menuAction({ items: [{ key: 'hours', label: 'Opening hours paragraph', run }] }),
            ],
        });
        await openMenu();
        row('Opening hours paragraph')!.click();
        await flushPromises();
        await settle();
        expect(run).toHaveBeenCalledTimes(1);
        expect(run).toHaveBeenCalledWith(editorOf(wrapper));
        expect(rows()).toHaveLength(0);
        expect(document.activeElement).toBe(editorOf(wrapper).view.dom);
    });

    it('leaves the focus where a row’s run moved it', async () => {
        const elsewhere = document.createElement('input');
        document.body.append(elsewhere);
        await mountEditor({
            toolbarActions: [
                menuAction({
                    items: [{ key: 'x', label: 'Elsewhere', run: () => elsewhere.focus() }],
                }),
            ],
        });
        await openMenu();
        row('Elsewhere')!.click();
        await flushPromises();
        await settle();
        expect(document.activeElement).toBe(elsewhere);
    });

    it('is disabled while read-only and by the action’s isDisabled', async () => {
        await mountEditor({ readonly: true });
        expect(trigger()!.disabled).toBe(true);
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());

        await mountEditor({ toolbarActions: [menuAction({ isDisabled: () => true })] });
        expect(trigger()!.disabled).toBe(true);
    });

    it('leaves a button action as it was', async () => {
        const run = vi.fn();
        const button: RichEditorAction = { key: 'sign', label: 'Sign', icon: Glyph, run };
        await mountEditor({ toolbarActions: [button, menuAction()] });
        const sign = document.body.querySelector<HTMLButtonElement>('[data-action="sign"]')!;
        expect(sign.hasAttribute('aria-haspopup')).toBe(false);
        sign.click();
        expect(run).toHaveBeenCalledTimes(1);
    });
});
