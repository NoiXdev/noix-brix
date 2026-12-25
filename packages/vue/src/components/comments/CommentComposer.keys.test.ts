import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import CommentComposer from './CommentComposer.vue';

/**
 * Ctrl/Cmd+Enter sends, under the Send button's own guard, and a disabled composer makes its
 * editor read-only. The real editor: the key is dispatched on the editable area it builds.
 */

const mounted: ReturnType<typeof mount>[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

async function at(props: Record<string, unknown> = {}) {
    const wrapper = mount(CommentComposer, {
        attachTo: document.body,
        props: { modelValue: '<p>the chain was slipping</p>', ...props },
    });
    mounted.push(wrapper);
    await flushPromises();
    await settle();
    return wrapper;
}

/** What the clearing case drives of the editor the library hangs on its editable area. */
type Clearable = HTMLElement & {
    editor: {
        commands: {
            insertContent(text: string): boolean;
            selectAll(): boolean;
            deleteSelection(): boolean;
        };
    };
};

const area = (wrapper: Awaited<ReturnType<typeof at>>) =>
    wrapper.get('[role="textbox"]').element as HTMLElement;

function sendKey(target: HTMLElement): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key: 'Enter',
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
    });
    target.dispatchEvent(event);
    return event;
}

describe('CommentComposer keys', () => {
    it('reports a typed draft cleared again as an empty string', async () => {
        const wrapper = await at({ modelValue: '' });
        const { editor } = area(wrapper) as Clearable;
        editor.commands.insertContent('Spoke');
        editor.commands.selectAll();
        editor.commands.deleteSelection();
        await settle();
        expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['']);
    });

    it('sends on Ctrl+Enter with the body and the level, as the button does', async () => {
        const wrapper = await at();
        sendKey(area(wrapper));
        expect(wrapper.emitted('submit')).toEqual([
            [{ body: '<p>the chain was slipping</p>', level: undefined }],
        ]);
    });

    it('latches with the button: a second key sends nothing until the body changes', async () => {
        const wrapper = await at();
        sendKey(area(wrapper));
        await wrapper.get('[data-testid="comment-send"]').trigger('click');
        sendKey(area(wrapper));
        expect(wrapper.emitted('submit')).toHaveLength(1);
        await wrapper.setProps({ modelValue: '<p>the chain was slipping badly</p>' });
        sendKey(area(wrapper));
        expect(wrapper.emitted('submit')).toHaveLength(2);
    });

    it('sends nothing while busy, or for a blank body', async () => {
        const busy = await at({ busy: true });
        sendKey(area(busy));
        expect(busy.emitted('submit')).toBeUndefined();
        const blank = await at({ modelValue: '<p></p>' });
        sendKey(area(blank));
        expect(blank.emitted('submit')).toBeUndefined();
    });

    it('makes its editor read-only while disabled, and editable again after', async () => {
        const wrapper = await at({ disabled: true });
        expect(area(wrapper).getAttribute('contenteditable')).toBe('false');
        sendKey(area(wrapper));
        expect(wrapper.emitted('submit')).toBeUndefined();
        await wrapper.setProps({ disabled: false });
        await flushPromises();
        expect(area(wrapper).getAttribute('contenteditable')).toBe('true');
    });
});
