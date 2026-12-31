import { Node, type Editor } from '@tiptap/vue-3';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defineComponent, h, inject, onBeforeUnmount, onMounted, type PropType } from 'vue';
import { RichEditor, type RichEditorJson, type RichEditorNode, richEditorNodeView } from './index';
import RichEditorNodeViews from './RichEditorNodeViews.vue';

/**
 * A consumer's own node drawn with a component of theirs, through the editor that draws it
 * (`RichEditorNodeViews`). The real library throughout.
 */

const mounted: VueWrapper[] = [];
afterEach(() => {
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

/** How many components are mounted now. */
const live = { count: 0 };

const PartCard = defineComponent({
    props: {
        node: {
            type: Object as PropType<RichEditorNode<{ partId: string; count: number }>>,
            required: true,
        },
    },
    setup(props) {
        const workshop = inject('workshop', 'nowhere');
        onMounted(() => (live.count += 1));
        onBeforeUnmount(() => (live.count -= 1));
        return () =>
            h(
                'div',
                {
                    'data-testid': 'part',
                    'data-selected': String(props.node.selected),
                    'data-editable': String(props.node.editable),
                },
                [
                    `${workshop}: ${props.node.attrs.partId} × ${props.node.attrs.count}`,
                    h(
                        'button',
                        {
                            type: 'button',
                            onClick: () =>
                                props.node.updateAttributes({ count: props.node.attrs.count + 1 }),
                        },
                        'More',
                    ),
                    h('button', { type: 'button', onClick: props.node.deleteNode }, 'Remove'),
                ],
            );
    },
});

/** A part of the shelf in the text: a leaf that names the part by its id. */
const PartSheet = Node.create({
    name: 'partSheet',
    group: 'block',
    atom: true,
    addAttributes: () => ({ partId: { default: null }, count: { default: 1 } }),
    parseHTML: () => [{ tag: 'div[data-part]' }],
    renderHTML: ({ node }) => ['div', { 'data-part': String(node.attrs.partId) }],
    addNodeView: richEditorNodeView(PartCard),
});

const DOC: RichEditorJson = {
    type: 'doc',
    content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Fit:' }] },
        { type: 'partSheet', attrs: { partId: 'stem-90', count: 1 } },
        { type: 'paragraph' },
    ],
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));
const parts = () => [...document.querySelectorAll<HTMLElement>('[data-testid="part"]')];
const part = () => parts()[0] ?? null;
const button = (name: string) =>
    [...part()!.querySelectorAll('button')].find((found) => found.textContent === name)!;

async function run(edit: () => unknown) {
    await edit();
    await flushPromises();
    await settle();
}
// Vue ignores an event of the tick its listener was attached in, so a press waits a little.
const press = async (name: string) => {
    await settle();
    await run(() => button(name).click());
};

async function mountEditor() {
    const wrapper = mount(RichEditor<'json'>, {
        props: { format: 'json', modelValue: DOC, extensions: [PartSheet] },
        global: { provide: { workshop: 'Workshop' } },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    await flushPromises();
    await settle();
    return {
        editor: (wrapper.vm as unknown as { editor: Editor }).editor,
        reported: () =>
            wrapper.emitted('update:modelValue')?.at(-1)?.[0] as RichEditorJson | undefined,
        setReadonly: (readonly: boolean) => run(() => wrapper.setProps({ readonly })),
        unmount: async () => {
            mounted.splice(0);
            wrapper.unmount();
        },
    };
}

describe('RichEditor, a node drawn with a component', () => {
    it('draws the component in the text, with the application’s context', async () => {
        const { editor } = await mountEditor();
        const card = part()!;
        expect(card.textContent).toContain('Workshop: stem-90 × 1');
        expect(editor.view.dom.contains(card)).toBe(true);
        expect(
            card.closest('[data-slot="rich-editor-node"]')?.getAttribute('contenteditable'),
        ).toBe('false');
        expect(editor.getHTML()).toContain('<div data-part="stem-90"></div>');
    });

    it('changes an attribute as one step to undo, and reports the document', async () => {
        const { editor, reported } = await mountEditor();
        const card = part();
        await press('More');
        expect(part()?.textContent).toContain('× 2');
        // The same element: the component was updated, not mounted anew.
        expect(part()).toBe(card);
        expect(reported()?.content?.[1]).toEqual({
            type: 'partSheet',
            attrs: { partId: 'stem-90', count: 2 },
        });
        await run(() => editor.commands.undo());
        expect(part()?.textContent).toContain('× 1');
    });

    it('says when the node is selected, and keeps it selected through a change', async () => {
        const { editor } = await mountEditor();
        expect(part()?.dataset.selected).toBe('false');
        await run(() => editor.commands.setNodeSelection(6));
        expect(part()?.dataset.selected).toBe('true');
        await press('More');
        expect(part()?.dataset.selected).toBe('true');
        await run(() => editor.commands.setTextSelection(2));
        expect(part()?.dataset.selected).toBe('false');
    });

    it('deletes the node and gives the focus back to the text', async () => {
        const { editor, reported } = await mountEditor();
        button('Remove').focus();
        await press('Remove');
        await run(() => new Promise((resolve) => setTimeout(resolve, 60)));
        expect(part()).toBeNull();
        expect(reported()?.content?.map((node) => node.type)).toEqual(['paragraph', 'paragraph']);
        expect(document.activeElement).toBe(editor.view.dom);
        await run(() => editor.commands.undo());
        expect(part()?.textContent).toContain('stem-90');
    });

    it('leaves keys and presses in its controls to the component', async () => {
        const { editor } = await mountEditor();
        const before = JSON.stringify(editor.getJSON());
        await run(() => editor.commands.setNodeSelection(6));
        await run(() =>
            button('More').dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }),
            ),
        );
        expect(JSON.stringify(editor.getJSON())).toBe(before);
    });

    it('hands on whether the text can be edited, live, and changes nothing while it cannot', async () => {
        const { editor, setReadonly } = await mountEditor();
        expect(part()?.dataset.editable).toBe('true');
        await setReadonly(true);
        expect(part()?.dataset.editable).toBe('false');
        await press('More');
        await press('Remove');
        expect(editor.getJSON().content?.[1]?.attrs?.count).toBe(1);
        await setReadonly(false);
        expect(part()?.dataset.editable).toBe('true');
    });

    it('draws a node put in later, and takes every one away with the editor', async () => {
        const { editor, unmount } = await mountEditor();
        await run(() =>
            editor.commands.insertContentAt(0, { type: 'partSheet', attrs: { partId: 'bell' } }),
        );
        expect(parts()).toHaveLength(2);
        expect(parts()[0]?.textContent).toContain('bell');
        expect(live.count).toBe(2);
        await unmount();
        expect(parts()).toHaveLength(0);
        expect(live.count).toBe(0);
    });

    it('refuses a node with content as the editor is built', () => {
        const wire = richEditorNodeView(PartCard);
        expect(() => wire.call({ name: 'partSheet', type: { isLeaf: false } })).toThrow(
            /draws leaves only, and the node `partSheet` has `content`/,
        );
    });

    it('leaves one live component once the library has made its node views anew', async () => {
        const { editor } = await mountEditor();
        await run(() => editor.createNodeViews());
        expect(parts()).toHaveLength(1);
        expect(live.count).toBe(1);
        expect(RichEditorNodeViews).toBeTruthy();
    });
});
