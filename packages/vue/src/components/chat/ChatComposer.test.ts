import { claimedDrop } from '@noix-dev/brix-core';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import ChatComposer from './ChatComposer.vue';

/** The real editor: keys are dispatched on the editable area it builds. */

const mounted: ReturnType<typeof mount>[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
});

/**
 * jsdom lays nothing out, so a `Range` has no rectangles; the editor asks one for them when it
 * scrolls the selection into view after focusing, and an arrow key asks for them too. Both are taken off again.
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

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

async function at(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    shimRangeRects();
    const wrapper = mount(ChatComposer, {
        attachTo: document.body,
        props: {
            modelValue: '<p>Is the truing stand free?</p>',
            label: 'Message Workshop team',
            ...props,
        } as never,
        attrs,
    });
    mounted.push(wrapper);
    await flushPromises();
    await settle();
    return wrapper;
}

type Wrapper = Awaited<ReturnType<typeof at>>;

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

const area = (wrapper: Wrapper) => wrapper.get('[role="textbox"]').element as HTMLElement;

function key(target: HTMLElement, init: KeyboardEventInit): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
}

const send = (wrapper: Wrapper) => wrapper.get('[data-testid="chat-composer-send"]');

/** Lets the half second of the double-click guard pass. */
function later(): void {
    const now = performance.now() + 600;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
    onTestFinished(() => clock.mockRestore());
}

describe('ChatComposer', () => {
    it('reports a typed message cleared again as an empty string', async () => {
        const wrapper = await at({ modelValue: '' });
        const { editor } = area(wrapper) as Clearable;
        editor.commands.insertContent('Spoke');
        editor.commands.selectAll();
        editor.commands.deleteSelection();
        await settle();
        expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['']);
    });

    it('names the editor by its label and draws Send, the hint and no bar', async () => {
        const wrapper = await at();
        expect(area(wrapper).getAttribute('aria-label')).toBe('Message Workshop team');
        expect(send(wrapper).text()).toBe('Send');
        expect(wrapper.text()).toContain('Enter to send, Shift+Enter for a new line');
        expect(wrapper.find('[data-slot="chat-composer-bar"]').exists()).toBe(false);
    });

    it('sends on Enter and leaves Shift+Enter to the editor', async () => {
        const wrapper = await at();
        // The editor's own hard break takes Shift+Enter; the composer sends nothing for it.
        key(area(wrapper), { key: 'Enter', shiftKey: true });
        expect(wrapper.emitted('submit')).toBeUndefined();
        expect(key(area(wrapper), { key: 'Enter' }).defaultPrevented).toBe(true);
        expect(wrapper.emitted('submit')).toEqual([[{ body: '<p>Is the truing stand free?</p>' }]]);
    });

    it('with enterSends false, breaks the line on Enter and sends on Ctrl+Enter', async () => {
        const wrapper = await at({ enterSends: false });
        key(area(wrapper), { key: 'Enter' });
        expect(wrapper.emitted('submit')).toBeUndefined();
        key(area(wrapper), { key: 'Enter', ctrlKey: true });
        expect(wrapper.emitted('submit')).toHaveLength(1);
        expect(wrapper.text()).not.toContain('Enter to send');
    });

    it('sends nothing during a composition, from an empty box, or while busy', async () => {
        const wrapper = await at();
        key(area(wrapper), { key: 'Enter', keyCode: 229 });
        expect(wrapper.emitted('submit')).toBeUndefined();
        const empty = await at({ modelValue: '<p></p>' });
        key(area(empty), { key: 'Enter' });
        expect(empty.emitted('submit')).toBeUndefined();
        expect(send(empty).attributes('disabled')).toBeDefined();
        const busy = await at({ busy: true });
        await send(busy).trigger('click');
        expect(busy.emitted('submit')).toBeUndefined();
    });

    it('latches until the text changes or busy falls', async () => {
        const wrapper = await at();
        await send(wrapper).trigger('click');
        await send(wrapper).trigger('click');
        expect(wrapper.emitted('submit')).toHaveLength(1);
        await wrapper.setProps({ busy: true });
        await wrapper.setProps({ busy: false });
        await send(wrapper).trigger('click');
        expect(wrapper.emitted('submit')).toHaveLength(2);
        await wrapper.setProps({ modelValue: '<p>Is it free now?</p>' });
        await send(wrapper).trigger('click');
        expect(wrapper.emitted('submit')).toHaveLength(3);
    });

    it('sends the same text again once the promise a send returned has settled', async () => {
        let settle!: () => void;
        const onSubmit = vi.fn(() => new Promise<void>((resolve) => (settle = resolve)));
        const wrapper = await at({ onSubmit });
        await send(wrapper).trigger('click');
        await send(wrapper).trigger('click');
        expect(onSubmit).toHaveBeenCalledTimes(1);
        settle();
        await flushPromises();
        await send(wrapper).trigger('click');
        expect(onSubmit).toHaveBeenCalledTimes(1);
        later();
        await send(wrapper).trigger('click');
        expect(onSubmit).toHaveBeenCalledTimes(2);
    });

    it('over the limit, draws the invalid edge and refuses to send', async () => {
        const wrapper = await at({ limit: 10 });
        const box = wrapper.get('[data-slot="chat-composer-box"]');
        expect(box.attributes('aria-invalid')).toBe('true');
        expect(box.classes()).toContain('border-destructive');
        expect(area(wrapper).getAttribute('aria-invalid')).toBe('true');
        key(area(wrapper), { key: 'Enter' });
        expect(wrapper.emitted('submit')).toBeUndefined();
        expect(send(wrapper).attributes('disabled')).toBeDefined();
    });

    it('draws the reply bar, describes the editor by it, and sends the key answered', async () => {
        const wrapper = await at({
            replyTo: { key: 'm4', author: 'Jonas Brecht', text: 'The stand is free again' },
        });
        const bar = wrapper.get('[data-slot="chat-composer-bar"]');
        expect(bar.text()).toContain('Replying to Jonas Brecht');
        expect(bar.text()).toContain('The stand is free again');
        expect(area(wrapper).getAttribute('aria-describedby')).toBe(bar.attributes('id'));
        await send(wrapper).trigger('click');
        expect(wrapper.emitted('submit')).toEqual([
            [{ body: '<p>Is the truing stand free?</p>', replyTo: 'm4' }],
        ]);
    });

    it('moves focus into the editor as a reply or an edit starts', async () => {
        const wrapper = await at();
        (document.body as HTMLElement).focus();
        await wrapper.setProps({
            replyTo: { key: 'm4', author: 'Jonas Brecht', text: 'Free' },
        } as never);
        await flushPromises();
        // The editor focuses on the next animation frame, which jsdom times at about 16ms.
        await vi.waitFor(() => expect(area(wrapper).contains(document.activeElement)).toBe(true));
        (document.activeElement as HTMLElement).blur();
        await wrapper.setProps({
            replyTo: null,
            editing: {
                key: 'm7',
                author: { id: 'nora', name: 'Nora' },
                date: '2026-12-11T09:00:00Z',
                text: 'Hi',
            },
        } as never);
        await flushPromises();
        // The editor focuses on the next animation frame, which jsdom times at about 16ms.
        await vi.waitFor(() => expect(area(wrapper).contains(document.activeElement)).toBe(true));
    });

    it('cancels a reply on Escape, cancelling the key, and on the cross', async () => {
        const wrapper = await at({ replyTo: { key: 'm4', author: 'Jonas Brecht', text: 'Free' } });
        expect(key(area(wrapper), { key: 'Escape' }).defaultPrevented).toBe(true);
        expect(wrapper.emitted('cancel')).toHaveLength(1);
        await wrapper.get('[aria-label="Cancel the reply"]').trigger('click');
        expect(wrapper.emitted('cancel')).toHaveLength(2);
    });

    it('leaves Escape to what is around when there is nothing to cancel', async () => {
        const wrapper = await at();
        expect(key(area(wrapper), { key: 'Escape' }).defaultPrevented).toBe(false);
        expect(wrapper.emitted('cancel')).toBeUndefined();
    });

    it('fills the box as an edit starts, says Save, and sends the edited key', async () => {
        const wrapper = await at({ modelValue: '' });
        await wrapper.setProps({
            editing: {
                key: 'm7',
                author: 'nora',
                date: '2026-12-11T09:00:00Z',
                text: 'Chain <ok>',
            },
        } as never);
        expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['<p>Chain &lt;ok&gt;</p>']);
        await wrapper.setProps({ modelValue: '<p>Chain ordered</p>' });
        expect(wrapper.text()).toContain('Editing your message');
        expect(send(wrapper).text()).toBe('Save');
        await send(wrapper).trigger('click');
        expect(wrapper.emitted('submit')).toEqual([
            [{ body: '<p>Chain ordered</p>', editing: 'm7' }],
        ]);
        await wrapper.get('[data-testid="chat-composer-cancel-edit"]').trigger('click');
        expect(wrapper.emitted('cancel')).toHaveLength(1);
    });

    it('gives the draft back when an edit is cancelled, and not after it is saved', async () => {
        const editing = { key: 'm7', author: 'nora', date: '2026-12-11T09:00:00Z', text: 'Chain' };
        const wrapper = await at({ modelValue: '<p>Half a thought</p>' });
        await wrapper.setProps({ editing } as never);
        expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['<p>Chain</p>']);
        // The caller cancels: the edit ends without a save, so the draft comes back.
        await wrapper.setProps({ modelValue: '', editing: null } as never);
        expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['<p>Half a thought</p>']);
        await wrapper.setProps({ modelValue: '<p>Half a thought</p>', editing } as never);
        await wrapper.setProps({ modelValue: '<p>Chain ordered</p>' });
        await send(wrapper).trigger('click');
        const count = wrapper.emitted('update:modelValue')!.length;
        // Saved: the caller ends the edit, and the box is left as the caller sets it.
        await wrapper.setProps({ modelValue: '', editing: null } as never);
        expect(wrapper.emitted('update:modelValue')!.length).toBe(count);
    });

    it('gives the draft back on a cancel after a save that failed', async () => {
        const editing = { key: 'm7', author: 'nora', date: '2026-12-11T09:00:00Z', text: 'Chain' };
        const wrapper = await at({ modelValue: '<p>Half a thought</p>' });
        await wrapper.setProps({ editing } as never);
        await wrapper.setProps({ modelValue: '<p>Chain ordered</p>', busy: true });
        await send(wrapper).trigger('click');
        await wrapper.setProps({ busy: false });
        // The save failed: the caller keeps the edit, and still reaches the send button.
        await send(wrapper).trigger('click');
        await wrapper.setProps({ modelValue: '<p>Chain ordered twice</p>' });
        // A cancel now is an edit ending without a save.
        await wrapper.setProps({ modelValue: '', editing: null } as never);
        expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['<p>Half a thought</p>']);
    });

    it('keeps the caller text when busy falls after a save and the edit ends later', async () => {
        const editing = { key: 'm7', author: 'nora', date: '2026-12-11T09:00:00Z', text: 'Chain' };
        const wrapper = await at({ modelValue: '<p>Half a thought</p>' });
        await wrapper.setProps({ editing } as never);
        await wrapper.setProps({ modelValue: '<p>Chain ordered</p>' });
        await send(wrapper).trigger('click');
        expect(wrapper.emitted('submit')).toHaveLength(1);
        // The save goes out and comes back: `busy` rises and falls with the edit still open.
        await wrapper.setProps({ busy: true });
        await wrapper.setProps({ busy: false });
        const count = wrapper.emitted('update:modelValue')!.length;
        // A later update ends the edit and empties the box: the caller's text stays.
        await wrapper.setProps({ modelValue: '', editing: null } as never);
        expect(wrapper.emitted('update:modelValue')!.length).toBe(count);
    });

    it('gives the draft back on a cancel after busy falls on a save that failed', async () => {
        const editing = { key: 'm7', author: 'nora', date: '2026-12-11T09:00:00Z', text: 'Chain' };
        const wrapper = await at({ modelValue: '<p>Half a thought</p>' });
        await wrapper.setProps({ editing } as never);
        await wrapper.setProps({ modelValue: '<p>Chain ordered</p>' });
        await send(wrapper).trigger('click');
        await wrapper.setProps({ busy: true });
        await wrapper.setProps({ busy: false });
        // The save failed and the reader cancels with Escape, the text unchanged.
        key(area(wrapper), { key: 'Escape' });
        expect(wrapper.emitted('cancel')).toHaveLength(1);
        await wrapper.setProps({ modelValue: '', editing: null } as never);
        expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['<p>Half a thought</p>']);
    });

    it.each(['chat-composer-cancel', 'chat-composer-cancel-edit'])(
        'gives the draft back when %s is pressed after busy falls on a save that failed',
        async (testid) => {
            const editing = {
                key: 'm7',
                author: 'nora',
                date: '2026-12-11T09:00:00Z',
                text: 'Chain',
            };
            const wrapper = await at({ modelValue: '<p>Half a thought</p>' });
            await wrapper.setProps({ editing } as never);
            await wrapper.setProps({ modelValue: '<p>Chain ordered</p>' });
            await send(wrapper).trigger('click');
            await wrapper.setProps({ busy: true });
            await wrapper.setProps({ busy: false });
            await wrapper.get(`[data-testid="${testid}"]`).trigger('click');
            expect(wrapper.emitted('cancel')).toHaveLength(1);
            await wrapper.setProps({ modelValue: '', editing: null } as never);
            expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['<p>Half a thought</p>']);
        },
    );

    it('keeps the caller text after a cancel while the save is in flight', async () => {
        const editing = { key: 'm7', author: 'nora', date: '2026-12-11T09:00:00Z', text: 'Chain' };
        const wrapper = await at({ modelValue: '<p>Half a thought</p>' });
        await wrapper.setProps({ editing } as never);
        await wrapper.setProps({ modelValue: '<p>Chain ordered</p>' });
        await send(wrapper).trigger('click');
        await wrapper.setProps({ busy: true });
        key(area(wrapper), { key: 'Escape' });
        expect(wrapper.emitted('cancel')).toHaveLength(1);
        const before = wrapper.emitted('update:modelValue')?.length ?? 0;
        // The save worked: busy falls and the caller ends the edit as saved, in a later update.
        await wrapper.setProps({ busy: false });
        await wrapper.setProps({ modelValue: '', editing: null } as never);
        // No draft is given back: nothing is emitted after the cancel.
        expect(wrapper.emitted('update:modelValue')?.length ?? 0).toBe(before);
    });

    it('names the key that saves on the edit bar', async () => {
        const editing = { key: 'm7', author: 'nora', date: '2026-12-11T09:00:00Z', text: 'Chain' };
        const wrapper = await at({ modelValue: '', editing });
        expect(wrapper.get('[data-slot="chat-composer-bar"]').text()).toContain(
            'Escape to cancel, Enter to save',
        );
        await wrapper.setProps({ enterSends: false });
        expect(wrapper.get('[data-slot="chat-composer-bar"]').text()).toContain(
            'Escape to cancel, Ctrl+Enter or Cmd+Enter to save',
        );
    });

    it('emits edit-last on ArrowUp in an empty box only', async () => {
        const full = await at();
        key(area(full), { key: 'ArrowUp' });
        expect(full.emitted('edit-last')).toBeUndefined();
        const empty = await at({ modelValue: '<p></p>' });
        key(area(empty), { key: 'ArrowUp', shiftKey: true });
        expect(empty.emitted('edit-last')).toBeUndefined();
        expect(key(area(empty), { key: 'ArrowUp' }).defaultPrevented).toBe(true);
        expect(empty.emitted('edit-last')).toHaveLength(1);
    });

    it('draws the attach button only while attach is listened for', async () => {
        expect((await at()).find('[data-testid="chat-composer-attach"]').exists()).toBe(false);
        let asked = 0;
        const wrapper = await at({}, { onAttach: () => (asked += 1) });
        await wrapper.get('[aria-label="Attach files"]').trigger('click');
        expect(asked).toBe(1);
    });

    it('stages attachments, removes one by its button, and sends a box of files alone', async () => {
        const file = { name: 'hub.jpg', href: '#hub', size: 2048 };
        const wrapper = await at({ modelValue: '<p></p>', attachments: [file] });
        await wrapper.get('[aria-label="Remove hub.jpg"]').trigger('click');
        expect(wrapper.emitted('remove-attachment')).toEqual([[file, 0]]);
        await send(wrapper).trigger('click');
        expect(wrapper.emitted('submit')).toHaveLength(1);
    });

    it('with disabledReason, keeps the editor a stop, described by the reason', async () => {
        const wrapper = await at({ disabledReason: 'You left this room.', disabled: true });
        const editor = area(wrapper);
        expect(editor.getAttribute('aria-disabled')).toBe('true');
        expect(editor.getAttribute('tabindex')).toBe('0');
        const reason = wrapper.get('[data-slot="chat-composer-reason"]');
        expect(reason.text()).toBe('You left this room.');
        expect(editor.getAttribute('aria-describedby')).toBe(reason.attributes('id'));
        expect(wrapper.get('[data-slot="chat-composer-box"]').classes()).not.toContain(
            'opacity-50',
        );
        key(editor, { key: 'Enter' });
        expect(wrapper.emitted('submit')).toBeUndefined();
    });

    it('with disabled alone, fades the box whole', async () => {
        const wrapper = await at({ disabled: true });
        expect(wrapper.get('[data-slot="chat-composer-box"]').classes()).toContain('opacity-50');
        expect(area(wrapper).getAttribute('contenteditable')).toBe('false');
    });

    it('draws one box and one ring: the editor hands both over in the merged class list', async () => {
        const wrapper = await at();
        const editor = wrapper.get('[data-slot="rich-editor"]').classes();
        expect(editor).toEqual(expect.arrayContaining(['border-0', 'focus-within:ring-0']));
        expect(editor).not.toContain('focus-within:ring-2');
        expect(editor).not.toContain('focus-within:ring-offset-2');
        const box = wrapper.get('[data-slot="chat-composer-box"]').classes();
        expect(box).toEqual(
            expect.arrayContaining(['focus-within:ring-2', 'focus-within:ring-offset-2']),
        );
    });

    it('lands a consumer class on the root', async () => {
        const wrapper = await at({ class: 'mt-4' });
        expect(wrapper.get('[data-slot="chat-composer"]').classes()).toContain('mt-4');
    });

    it('keeps a file dropped beside the editor from the browser, and claims none', async () => {
        const wrapper = await at();
        for (const type of ['dragenter', 'dragover', 'drop']) {
            const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
            Object.defineProperty(event, 'dataTransfer', {
                value: { files: [], types: ['Files'] },
            });
            wrapper.get('[data-slot="chat-composer-foot"]').element.dispatchEvent(event);
            expect(event.defaultPrevented, type).toBe(true);
            expect(claimedDrop(event), type).toBeNull();
        }
    });
});
