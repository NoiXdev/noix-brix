import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
// The package barrel, not `./Dialog.vue`: this has to be the component a consumer mounts.
import { Dialog } from '../../index';

/** Reka moves focus back on a zero-delay timer once the content is gone. */
const settle = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 10));
    await flushPromises();
};

function pressEscape(): void {
    document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
}

function pointerDown(target: Element): void {
    // jsdom has no PointerEvent; reka only reads type, target and button.
    target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
}

const byId = (id: string): HTMLElement | null => document.querySelector(`[data-testid="${id}"]`);
const question = (): HTMLElement | null => document.querySelector('[role="alertdialog"]');
const editor = (): HTMLElement | null => byId('editor');

/**
 * A host that owns `open` the way a caller does: an opener outside, the dialog with a field and the
 * caller's own Save button inside, and every event recorded in the order it arrived.
 */
function mountHost(props: Record<string, unknown> = {}) {
    const events: string[] = [];
    const open = ref(false);
    const confirm = ref(true);
    // A caller that answers a request to close by keeping the dialog open.
    const veto = ref(false);
    const host = defineComponent({
        setup() {
            return () =>
                h('div', [
                    h(
                        'button',
                        { 'data-testid': 'opener', onClick: () => (open.value = true) },
                        'Edit job',
                    ),
                    h(
                        Dialog,
                        {
                            open: open.value,
                            title: 'Edit repair job',
                            confirmDiscard: confirm.value,
                            'data-testid': 'editor',
                            ...props,
                            'onUpdate:open': (v: boolean) => {
                                events.push(`update:open ${v}`);
                                if (!veto.value) open.value = v;
                            },
                            onDiscard: () => events.push('discard'),
                        },
                        {
                            default: () =>
                                h('input', { 'data-testid': 'field', 'aria-label': 'Notes' }),
                            footer: () =>
                                h(
                                    'button',
                                    { 'data-testid': 'save', onClick: () => (open.value = false) },
                                    'Save',
                                ),
                        },
                    ),
                ]);
        },
    });
    const wrapper = mount(host, { attachTo: document.body });
    return { wrapper, events, open, confirm, veto };
}

async function openEditor(props: Record<string, unknown> = {}) {
    const mounted = mountHost(props);
    const opener = byId('opener')!;
    opener.focus();
    opener.click();
    await settle();
    expect(editor()).not.toBeNull();
    return { ...mounted, opener };
}

describe('Dialog with confirmDiscard', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('asks on Escape instead of closing', async () => {
        const { wrapper, events } = await openEditor();

        pressEscape();
        await settle();

        expect(events).toEqual([]);
        expect(editor()).not.toBeNull();
        expect(question()?.textContent).toContain('Discard changes?');
        wrapper.unmount();
    });

    it('asks on a press outside instead of closing', async () => {
        const outside = document.createElement('div');
        document.body.appendChild(outside);
        const { wrapper, events } = await openEditor();

        pointerDown(outside);
        await settle();

        expect(events).toEqual([]);
        expect(editor()).not.toBeNull();
        expect(question()).not.toBeNull();
        wrapper.unmount();
    });

    it('asks on the close button instead of closing', async () => {
        const { wrapper, events } = await openEditor();

        byId('dialog-close')!.click();
        await settle();

        expect(events).toEqual([]);
        expect(editor()).not.toBeNull();
        expect(question()).not.toBeNull();
        wrapper.unmount();
    });

    it('asks in the danger tone, with Keep editing focused and Discard beside it', async () => {
        const { wrapper } = await openEditor();

        pressEscape();
        await settle();

        const keep = question()!.querySelector('[data-testid="confirm-dialog-cancel"]');
        const discard = question()!.querySelector('[data-testid="confirm-dialog-confirm"]');
        expect(keep?.textContent?.trim()).toBe('Keep editing');
        expect(discard?.textContent?.trim()).toBe('Discard');
        expect(discard?.getAttribute('data-variant')).toBe('destructive-solid');
        expect(document.activeElement).toBe(keep);
        wrapper.unmount();
    });

    it('goes back to the dialog on Keep editing, with the focus inside it', async () => {
        const { wrapper, events } = await openEditor();
        byId('field')!.focus();
        pressEscape();
        await settle();

        byId('confirm-dialog-cancel')!.click();
        await settle();

        expect(question()).toBeNull();
        expect(editor()).not.toBeNull();
        expect(editor()!.contains(document.activeElement)).toBe(true);
        expect(events).toEqual([]);
        wrapper.unmount();
    });

    it('goes back to the dialog on Escape in the question, with the focus inside it', async () => {
        const { wrapper, events } = await openEditor();
        byId('dialog-close')!.click();
        await settle();

        pressEscape();
        await settle();

        expect(question()).toBeNull();
        expect(editor()).not.toBeNull();
        expect(editor()!.contains(document.activeElement)).toBe(true);
        expect(events).toEqual([]);
        wrapper.unmount();
    });

    it('emits discard and then the close on Discard, and the focus returns to the opener', async () => {
        const { wrapper, events, opener } = await openEditor();
        pressEscape();
        await settle();

        byId('confirm-dialog-confirm')!.click();
        await settle();

        expect(events).toEqual(['discard', 'update:open false']);
        expect(question()).toBeNull();
        expect(editor()).toBeNull();
        expect(document.activeElement).toBe(opener);
        wrapper.unmount();
    });

    it('takes a double press on Discard as one answer', async () => {
        const { wrapper, events } = await openEditor();
        pressEscape();
        await settle();

        const discard = byId('confirm-dialog-confirm')!;
        discard.click();
        discard.click();
        await settle();

        expect(events).toEqual(['discard', 'update:open false']);
        wrapper.unmount();
    });

    it('never asks about a close the caller makes itself', async () => {
        const { wrapper, events, opener } = await openEditor();

        byId('save')!.click();
        await settle();

        expect(question()).toBeNull();
        expect(editor()).toBeNull();
        expect(events).toEqual([]);
        expect(document.activeElement).toBe(opener);
        wrapper.unmount();
    });

    describe('with persistent', () => {
        it('does nothing on Escape or a press outside', async () => {
            const outside = document.createElement('div');
            document.body.appendChild(outside);
            const { wrapper, events } = await openEditor({ persistent: true });

            pressEscape();
            pointerDown(outside);
            await settle();

            expect(events).toEqual([]);
            expect(question()).toBeNull();
            expect(editor()).not.toBeNull();
            wrapper.unmount();
        });

        it('asks on the close button', async () => {
            const { wrapper, events } = await openEditor({ persistent: true });

            byId('dialog-close')!.click();
            await settle();

            expect(events).toEqual([]);
            expect(question()).not.toBeNull();
            wrapper.unmount();
        });
    });

    it('drops the question when confirmDiscard turns false, and does not reopen it', async () => {
        const { wrapper, confirm } = await openEditor();
        pressEscape();
        await settle();
        expect(question()).not.toBeNull();

        confirm.value = false;
        await settle();
        expect(question()).toBeNull();

        confirm.value = true;
        await settle();
        expect(question()).toBeNull();
        expect(editor()).not.toBeNull();
        wrapper.unmount();
    });

    it('drops the question when the caller closes, and a reopen asks nothing', async () => {
        const { wrapper, open } = await openEditor();
        pressEscape();
        await settle();
        expect(question()).not.toBeNull();

        open.value = false;
        await settle();
        expect(editor()).toBeNull();
        expect(question()).toBeNull();

        open.value = true;
        await settle();
        expect(editor()).not.toBeNull();
        expect(question()).toBeNull();
        wrapper.unmount();
    });

    it('closes the question and keeps the dialog when the caller vetoes Discard', async () => {
        const { wrapper, events, veto } = await openEditor();
        veto.value = true;
        pressEscape();
        await settle();

        byId('confirm-dialog-confirm')!.click();
        await settle();

        expect(events).toEqual(['discard', 'update:open false']);
        expect(question()).toBeNull();
        expect(editor()).not.toBeNull();
        wrapper.unmount();
    });

    describe('with a portal target of its own', () => {
        it('draws the question inside the target element', async () => {
            const frame = document.createElement('div');
            frame.setAttribute('data-testid', 'frame');
            document.body.appendChild(frame);
            const { wrapper } = await openEditor({ portalTarget: frame });
            pressEscape();
            await settle();

            expect(question()).not.toBeNull();
            expect(frame.contains(question())).toBe(true);
            wrapper.unmount();
        });

        it('draws the question in place with null', async () => {
            const { wrapper } = await openEditor({ portalTarget: null });
            pressEscape();
            await settle();

            expect(question()).not.toBeNull();
            expect(wrapper.element.contains(question())).toBe(true);
            wrapper.unmount();
        });
    });

    it('takes its words from the label contract', async () => {
        const { wrapper } = await openEditor();
        pressEscape();
        await settle();

        expect(question()!.querySelector('h2')?.textContent).toBe('Discard changes?');
        wrapper.unmount();
    });
});

describe('Dialog without confirmDiscard', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('closes on Escape without asking, and draws no question', async () => {
        const { wrapper, events } = await openEditor({ confirmDiscard: false });

        pressEscape();
        await settle();

        expect(events).toEqual(['update:open false']);
        expect(question()).toBeNull();
        wrapper.unmount();
    });
});
