import { act, cleanup, render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, onTestFinished } from 'vitest';
import { type ChatMessageItem, claimedDrop } from '@noix-dev/brix-core';
import { installDomShims } from '../../test/dom';
import { ChatComposer } from './ChatComposer';

/** The real editor: keys are dispatched on the editable area it builds. */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * jsdom lays nothing out, so a `Range` has no rectangles; the editor asks one for them when it
 * scrolls the selection into view after focusing, and an arrow key asks for them too.
 */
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
    cleanup();
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

type Props = Partial<ComponentProps<typeof ChatComposer>>;

const BODY = '<p>Is the truing stand free?</p>';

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

async function at(props: Props = {}) {
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    const draw = (next: Props) => (
        <ChatComposer
            value={BODY}
            label="Message Workshop team"
            onSubmit={onSubmit}
            onCancel={onCancel}
            {...next}
        />
    );
    const view = render(draw(props));
    await settle();
    const root = view.container;
    return {
        onSubmit,
        onCancel,
        root,
        area: () => root.querySelector<HTMLElement>('[role="textbox"]')!,
        send: () => root.querySelector<HTMLButtonElement>('[data-testid="chat-composer-send"]')!,
        get: (selector: string) => root.querySelector<HTMLElement>(selector),
        rerender: async (next: Props) => {
            view.rerender(draw({ ...props, ...next }));
            await settle();
        },
    };
}

function key(target: HTMLElement, init: KeyboardEventInit): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    act(() => {
        target.dispatchEvent(event);
    });
    return event;
}

const click = (element: HTMLElement | null) => act(() => element!.click());

const EDITED: ChatMessageItem = {
    key: 'm7',
    author: { id: 'nora', name: 'Nora Albers' },
    date: '2026-12-11T09:00:00Z',
    text: 'Chain <ok>',
};

/** Lets the half second of the double-click guard pass. */
function later(): void {
    const now = performance.now() + 600;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
    onTestFinished(() => clock.mockRestore());
}

describe('ChatComposer', () => {
    it('reports a typed message cleared again as an empty string', async () => {
        const onValueChange = vi.fn();
        const host = await at({ value: '', onValueChange });
        const { editor } = host.area() as Clearable;
        act(() => {
            editor.commands.insertContent('Spoke');
        });
        act(() => {
            editor.commands.selectAll();
            editor.commands.deleteSelection();
        });
        expect(onValueChange.mock.calls.at(-1)).toEqual(['']);
    });

    it('names the editor by its label and draws Send, the hint and no bar', async () => {
        const host = await at();
        expect(host.area().getAttribute('aria-label')).toBe('Message Workshop team');
        expect(host.send().textContent).toBe('Send');
        expect(host.root.textContent).toContain('Enter to send, Shift+Enter for a new line');
        expect(host.get('[data-slot="chat-composer-bar"]')).toBeNull();
    });

    it('sends on Enter and leaves Shift+Enter to the editor', async () => {
        const host = await at();
        // The editor's own hard break takes Shift+Enter; the composer sends nothing for it.
        key(host.area(), { key: 'Enter', shiftKey: true });
        expect(host.onSubmit).not.toHaveBeenCalled();
        expect(key(host.area(), { key: 'Enter' }).defaultPrevented).toBe(true);
        expect(host.onSubmit.mock.calls).toEqual([[{ body: BODY }]]);
    });

    it('with enterSends false, breaks the line on Enter and sends on Ctrl+Enter', async () => {
        const host = await at({ enterSends: false });
        key(host.area(), { key: 'Enter' });
        expect(host.onSubmit).not.toHaveBeenCalled();
        key(host.area(), { key: 'Enter', ctrlKey: true });
        expect(host.onSubmit).toHaveBeenCalledTimes(1);
        expect(host.root.textContent).not.toContain('Enter to send');
    });

    it('sends nothing during a composition, from an empty box, or while busy', async () => {
        const host = await at();
        key(host.area(), { key: 'Enter', keyCode: 229 });
        expect(host.onSubmit).not.toHaveBeenCalled();
        cleanup();
        const empty = await at({ value: '<p></p>' });
        key(empty.area(), { key: 'Enter' });
        expect(empty.onSubmit).not.toHaveBeenCalled();
        expect(empty.send().disabled).toBe(true);
        cleanup();
        const busy = await at({ busy: true });
        click(busy.send());
        expect(busy.onSubmit).not.toHaveBeenCalled();
    });

    it('latches until the text changes or busy falls', async () => {
        const host = await at();
        click(host.send());
        click(host.send());
        expect(host.onSubmit).toHaveBeenCalledTimes(1);
        await host.rerender({ busy: true });
        await host.rerender({ busy: false });
        click(host.send());
        expect(host.onSubmit).toHaveBeenCalledTimes(2);
        await host.rerender({ value: '<p>Is it free now?</p>' });
        click(host.send());
        expect(host.onSubmit).toHaveBeenCalledTimes(3);
    });

    it('sends the same text again once the promise a send returned has settled', async () => {
        let settle!: () => void;
        const onSubmit = vi.fn(() => new Promise<void>((resolve) => (settle = resolve)));
        const host = await at({ onSubmit });
        click(host.send());
        click(host.send());
        expect(onSubmit).toHaveBeenCalledTimes(1);
        await act(async () => settle());
        click(host.send());
        expect(onSubmit).toHaveBeenCalledTimes(1);
        later();
        click(host.send());
        expect(onSubmit).toHaveBeenCalledTimes(2);
    });

    it('over the limit, draws the invalid edge and refuses to send', async () => {
        const host = await at({ limit: 10 });
        const box = host.get('[data-slot="chat-composer-box"]')!;
        expect(box.getAttribute('aria-invalid')).toBe('true');
        expect(box.className).toContain('border-destructive');
        expect(host.area().getAttribute('aria-invalid')).toBe('true');
        key(host.area(), { key: 'Enter' });
        expect(host.onSubmit).not.toHaveBeenCalled();
        expect(host.send().disabled).toBe(true);
    });

    it('draws the reply bar, describes the editor by it, and sends the key answered', async () => {
        const host = await at({
            replyTo: { key: 'm4', author: 'Jonas Brecht', text: 'The stand is free again' },
        });
        const bar = host.get('[data-slot="chat-composer-bar"]')!;
        expect(bar.textContent).toContain('Replying to Jonas Brecht');
        expect(bar.textContent).toContain('The stand is free again');
        expect(host.area().getAttribute('aria-describedby')).toBe(bar.id);
        click(host.send());
        expect(host.onSubmit.mock.calls).toEqual([[{ body: BODY, replyTo: 'm4' }]]);
    });

    it('moves focus into the editor as a reply or an edit starts', async () => {
        const host = await at();
        expect(host.area().contains(document.activeElement)).toBe(false);
        await host.rerender({ replyTo: { key: 'm4', author: 'Jonas Brecht', text: 'Free' } });
        // The editor focuses on the next animation frame, which jsdom times at about 16ms.
        await vi.waitFor(() => expect(host.area().contains(document.activeElement)).toBe(true));
        act(() => (document.activeElement as HTMLElement).blur());
        await host.rerender({ replyTo: null, editing: EDITED });
        await vi.waitFor(() => expect(host.area().contains(document.activeElement)).toBe(true));
    });

    it('cancels a reply on Escape, cancelling the key, and on the cross', async () => {
        const host = await at({ replyTo: { key: 'm4', author: 'Jonas Brecht', text: 'Free' } });
        expect(key(host.area(), { key: 'Escape' }).defaultPrevented).toBe(true);
        expect(host.onCancel).toHaveBeenCalledTimes(1);
        click(host.get('[aria-label="Cancel the reply"]'));
        expect(host.onCancel).toHaveBeenCalledTimes(2);
    });

    it('leaves Escape to what is around when there is nothing to cancel', async () => {
        const host = await at();
        expect(key(host.area(), { key: 'Escape' }).defaultPrevented).toBe(false);
        expect(host.onCancel).not.toHaveBeenCalled();
    });

    it('fills the box as an edit starts, says Save, and sends the edited key', async () => {
        const onValueChange = vi.fn();
        const host = await at({ value: '', onValueChange });
        await host.rerender({ editing: EDITED });
        expect(onValueChange.mock.calls.at(-1)).toEqual(['<p>Chain &lt;ok&gt;</p>']);
        await host.rerender({ editing: EDITED, value: '<p>Chain ordered</p>' });
        expect(host.root.textContent).toContain('Editing your message');
        expect(host.send().textContent).toBe('Save');
        click(host.send());
        expect(host.onSubmit.mock.calls).toEqual([
            [{ body: '<p>Chain ordered</p>', editing: 'm7' }],
        ]);
        click(host.get('[data-testid="chat-composer-cancel-edit"]'));
        expect(host.onCancel).toHaveBeenCalledTimes(1);
    });

    it('gives the draft back when an edit is cancelled, and not after it is saved', async () => {
        const onValueChange = vi.fn();
        const host = await at({ value: '<p>Half a thought</p>', onValueChange });
        await host.rerender({ editing: EDITED });
        expect(onValueChange.mock.calls.at(-1)).toEqual(['<p>Chain &lt;ok&gt;</p>']);
        // The caller cancels: the edit ends without a save, so the draft comes back.
        await host.rerender({ value: '', editing: null });
        expect(onValueChange.mock.calls.at(-1)).toEqual(['<p>Half a thought</p>']);
        await host.rerender({ value: '<p>Half a thought</p>', editing: EDITED });
        await host.rerender({ value: '<p>Chain ordered</p>', editing: EDITED });
        click(host.send());
        const count = onValueChange.mock.calls.length;
        // Saved: the caller ends the edit, and the box is left as the caller sets it.
        await host.rerender({ value: '', editing: null });
        expect(onValueChange.mock.calls.length).toBe(count);
    });

    it('gives the draft back on a cancel after a save that failed', async () => {
        const onValueChange = vi.fn();
        const host = await at({ value: '<p>Half a thought</p>', onValueChange });
        await host.rerender({ editing: EDITED });
        await host.rerender({ editing: EDITED, value: '<p>Chain ordered</p>' });
        click(host.send());
        // The save failed: the caller keeps the edit, and the text changes.
        await host.rerender({ editing: EDITED, value: '<p>Chain ordered twice</p>' });
        // A cancel now is an edit ending without a save.
        await host.rerender({ value: '', editing: null });
        expect(onValueChange.mock.calls.at(-1)).toEqual(['<p>Half a thought</p>']);
    });

    it('keeps the caller text when busy falls after a save and the edit ends later', async () => {
        const onValueChange = vi.fn();
        const host = await at({ value: '<p>Half a thought</p>', onValueChange });
        await host.rerender({ editing: EDITED });
        await host.rerender({ editing: EDITED, value: '<p>Chain ordered</p>' });
        click(host.send());
        expect(host.onSubmit).toHaveBeenCalledTimes(1);
        // The save goes out and comes back: `busy` rises and falls with the edit still open.
        await host.rerender({ editing: EDITED, value: '<p>Chain ordered</p>', busy: true });
        await host.rerender({ editing: EDITED, value: '<p>Chain ordered</p>', busy: false });
        const count = onValueChange.mock.calls.length;
        // A later update ends the edit and empties the box: the caller's text stays.
        await host.rerender({ value: '', editing: null });
        expect(onValueChange.mock.calls.length).toBe(count);
    });

    it('gives the draft back on a cancel after busy falls on a save that failed', async () => {
        const onValueChange = vi.fn();
        const host = await at({ value: '<p>Half a thought</p>', onValueChange });
        await host.rerender({ editing: EDITED });
        await host.rerender({ editing: EDITED, value: '<p>Chain ordered</p>' });
        click(host.send());
        await host.rerender({ editing: EDITED, value: '<p>Chain ordered</p>', busy: true });
        await host.rerender({ editing: EDITED, value: '<p>Chain ordered</p>', busy: false });
        // The save failed and the reader cancels with Escape, the text unchanged.
        key(host.area(), { key: 'Escape' });
        expect(host.onCancel).toHaveBeenCalledTimes(1);
        await host.rerender({ value: '', editing: null });
        expect(onValueChange.mock.calls.at(-1)).toEqual(['<p>Half a thought</p>']);
    });

    it.each(['chat-composer-cancel', 'chat-composer-cancel-edit'])(
        'gives the draft back when %s is pressed after busy falls on a save that failed',
        async (testid) => {
            const onValueChange = vi.fn();
            const host = await at({ value: '<p>Half a thought</p>', onValueChange });
            await host.rerender({ editing: EDITED });
            await host.rerender({ editing: EDITED, value: '<p>Chain ordered</p>' });
            click(host.send());
            await host.rerender({ editing: EDITED, value: '<p>Chain ordered</p>', busy: true });
            await host.rerender({ editing: EDITED, value: '<p>Chain ordered</p>', busy: false });
            click(host.get(`[data-testid="${testid}"]`));
            expect(host.onCancel).toHaveBeenCalledTimes(1);
            await host.rerender({ value: '', editing: null });
            expect(onValueChange.mock.calls.at(-1)).toEqual(['<p>Half a thought</p>']);
        },
    );

    it('keeps the caller text after a cancel while the save is in flight', async () => {
        const onValueChange = vi.fn();
        const host = await at({ value: '<p>Half a thought</p>', onValueChange });
        await host.rerender({ editing: EDITED });
        await host.rerender({ editing: EDITED, value: '<p>Chain ordered</p>' });
        click(host.send());
        await host.rerender({ editing: EDITED, value: '<p>Chain ordered</p>', busy: true });
        key(host.area(), { key: 'Escape' });
        expect(host.onCancel).toHaveBeenCalledTimes(1);
        const before = onValueChange.mock.calls.length;
        // The save worked: busy falls and the caller ends the edit as saved, in a later render.
        await host.rerender({ editing: EDITED, value: '<p>Chain ordered</p>', busy: false });
        await host.rerender({ value: '', editing: null });
        // No draft is given back: nothing is reported after the cancel.
        expect(onValueChange).toHaveBeenCalledTimes(before);
    });

    it('names the key that saves on the edit bar', async () => {
        const host = await at({ value: '', editing: EDITED });
        expect(host.get('[data-slot="chat-composer-bar"]')!.textContent).toContain(
            'Escape to cancel, Enter to save',
        );
        await host.rerender({ value: '', editing: EDITED, enterSends: false });
        expect(host.get('[data-slot="chat-composer-bar"]')!.textContent).toContain(
            'Escape to cancel, Ctrl+Enter or Cmd+Enter to save',
        );
    });

    it('calls onEditLast on ArrowUp in an empty box only', async () => {
        const onEditLast = vi.fn();
        const full = await at({ onEditLast });
        key(full.area(), { key: 'ArrowUp' });
        expect(onEditLast).not.toHaveBeenCalled();
        cleanup();
        const empty = await at({ value: '<p></p>', onEditLast });
        key(empty.area(), { key: 'ArrowUp', shiftKey: true });
        expect(onEditLast).not.toHaveBeenCalled();
        expect(key(empty.area(), { key: 'ArrowUp' }).defaultPrevented).toBe(true);
        expect(onEditLast).toHaveBeenCalledTimes(1);
    });

    it('draws the attach button only while onAttach is given', async () => {
        expect((await at()).get('[data-testid="chat-composer-attach"]')).toBeNull();
        cleanup();
        const onAttach = vi.fn();
        const host = await at({ onAttach });
        click(host.get('[aria-label="Attach files"]'));
        expect(onAttach).toHaveBeenCalledTimes(1);
    });

    it('stages attachments, removes one by its button, and sends a box of files alone', async () => {
        const file = { name: 'hub.jpg', href: '#hub', size: 2048 };
        const onRemoveAttachment = vi.fn();
        const host = await at({ value: '<p></p>', attachments: [file], onRemoveAttachment });
        click(host.get('[aria-label="Remove hub.jpg"]'));
        expect(onRemoveAttachment.mock.calls).toEqual([[file, 0]]);
        click(host.send());
        expect(host.onSubmit).toHaveBeenCalledTimes(1);
    });

    it('with disabledReason, keeps the editor a stop, described by the reason', async () => {
        const host = await at({ disabledReason: 'You left this room.', disabled: true });
        const editor = host.area();
        expect(editor.getAttribute('aria-disabled')).toBe('true');
        expect(editor.getAttribute('tabindex')).toBe('0');
        const reason = host.get('[data-slot="chat-composer-reason"]')!;
        expect(reason.textContent).toBe('You left this room.');
        expect(editor.getAttribute('aria-describedby')).toBe(reason.id);
        expect(host.get('[data-slot="chat-composer-box"]')!.className).not.toContain('opacity-50');
        key(editor, { key: 'Enter' });
        expect(host.onSubmit).not.toHaveBeenCalled();
    });

    it('with disabled alone, fades the box whole', async () => {
        const host = await at({ disabled: true });
        expect(host.get('[data-slot="chat-composer-box"]')!.className).toContain('opacity-50');
        expect(host.area().getAttribute('contenteditable')).toBe('false');
    });

    it('draws one box and one ring: the editor hands both over in the merged class list', async () => {
        const host = await at();
        const editor = host.get('[data-slot="rich-editor"]')!.className.split(/\s+/);
        expect(editor).toEqual(expect.arrayContaining(['border-0', 'focus-within:ring-0']));
        expect(editor).not.toContain('focus-within:ring-2');
        expect(editor).not.toContain('focus-within:ring-offset-2');
        const box = host.get('[data-slot="chat-composer-box"]')!.className.split(/\s+/);
        expect(box).toEqual(
            expect.arrayContaining(['focus-within:ring-2', 'focus-within:ring-offset-2']),
        );
    });

    it('lands a consumer class on the root', async () => {
        const host = await at({ className: 'mt-4' });
        expect(host.get('[data-slot="chat-composer"]')!.className).toContain('mt-4');
    });

    it('keeps a file dropped beside the editor from the browser, and claims none', async () => {
        const host = await at();
        for (const type of ['dragenter', 'dragover', 'drop']) {
            const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
            Object.defineProperty(event, 'dataTransfer', {
                value: { files: [], types: ['Files'] },
            });
            host.get('[data-slot="chat-composer-foot"]')!.dispatchEvent(event);
            expect(event.defaultPrevented, type).toBe(true);
            expect(claimedDrop(event), type).toBeNull();
        }
    });
});
