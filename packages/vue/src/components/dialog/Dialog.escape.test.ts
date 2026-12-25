import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import Dialog from './Dialog.vue';

/**
 * Issue 188: a container of the application's own that closes on a `document` keydown and skips a
 * cancelled key. The engine closes a dialog from the window, after the document, and cancels
 * nothing, so the surface claims an Escape pressed inside it on its own element and closes itself.
 */

const mounted: VueWrapper[] = [];
const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const byId = (id: string) => document.getElementById(id) as HTMLElement;
const dialogs = () => [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')];

function escape(from: Element, init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
        ...init,
    });
    from.dispatchEvent(event);
    return event;
}

let containerClosed = 0;
const container = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
};

afterEach(() => {
    document.removeEventListener('keydown', container);
    // A held key's hold ends on its keyup: released here, so a failed case cannot leak one.
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** A button that opens a dialog with a button in it, under the container's listener. */
async function openDialog(props: Record<string, unknown> = {}) {
    containerClosed = 0;
    document.addEventListener('keydown', container);
    const open = ref(false);
    const host = defineComponent({
        setup: () => () => [
            h('button', { type: 'button', id: 'opener', onClick: () => (open.value = true) }),
            h(
                Dialog,
                {
                    title: 'Wheel truing',
                    open: open.value,
                    'onUpdate:open': (value: boolean) => (open.value = value),
                    ...props,
                },
                () => h('button', { type: 'button', id: 'inside' }, 'Spokes'),
            ),
        ],
    });
    mounted.push(mount(host, { attachTo: document.body }));
    byId('opener').focus();
    byId('opener').click();
    await flushPromises();
    await wait();
    byId('inside').focus();
    return open;
}

describe('an Escape inside the open dialog, under a container that listens on the document', () => {
    it('is claimed and closes the dialog alone, with focus back on the opener', async () => {
        const open = await openDialog();
        const event = escape(byId('inside'));
        await flushPromises();
        await wait();
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(open.value).toBe(false);
        expect(dialogs()).toHaveLength(0);
        expect(document.activeElement).toBe(byId('opener'));
    });

    it("runs a consumer's escape-key-down once, before the dialog closes", async () => {
        const heard: boolean[] = [];
        const open = await openDialog({
            onEscapeKeyDown: () => heard.push(dialogs().length === 1),
        });
        escape(byId('inside'));
        await flushPromises();
        await wait();
        expect(heard).toEqual([true]);
        expect(open.value).toBe(false);
    });

    it("keeps the dialog open, the key cancelled, when the consumer's listener vetoes", async () => {
        const open = await openDialog({
            onEscapeKeyDown: (event: Event) => event.preventDefault(),
        });
        const event = escape(byId('inside'));
        await flushPromises();
        await wait();
        expect(open.value).toBe(true);
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
    });

    // A dialog that stays open on Escape is still the layer the key was pressed in: the key is
    // cancelled by the dialog's own refusal, as the React engine cancels it, and the container
    // under the dialog stays open as well.
    it('keeps a persistent dialog open, and the container under it', async () => {
        const open = await openDialog({ persistent: true });
        const event = escape(byId('inside'));
        await flushPromises();
        await wait();
        expect(open.value).toBe(true);
        expect(dialogs()).toHaveLength(1);
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
    });

    it('asks before discarding, and the container stays open', async () => {
        const open = await openDialog({ confirmDiscard: true });
        const event = escape(byId('inside'));
        await flushPromises();
        await wait();
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(open.value).toBe(true);
        expect(dialogs()).toHaveLength(2);
    });

    it('leaves a key a control inside claimed, and a composing key, alone', async () => {
        const open = await openDialog();
        byId('inside').addEventListener('keydown', (event) => event.preventDefault(), {
            once: true,
        });
        escape(byId('inside'));
        await flushPromises();
        await wait();
        expect(open.value).toBe(true);
        const composing = escape(byId('inside'), { isComposing: true });
        await flushPromises();
        await wait();
        // Left to the engine, as before issue 188: unclaimed, so the container hears it, and the
        // engine, which does not look at composition, closes the dialog from the window.
        expect(composing.defaultPrevented).toBe(false);
        expect(containerClosed).toBe(1);
        expect(open.value).toBe(false);
    });

    it('swallows the repeats of a held Escape that closed it, until the key is up', async () => {
        await openDialog();
        escape(byId('inside'));
        await flushPromises();
        await wait();
        expect(dialogs()).toHaveLength(0);
        const repeat = escape(byId('opener'), { repeat: true });
        expect(repeat.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
        const fresh = escape(byId('opener'));
        expect(fresh.defaultPrevented).toBe(false);
        expect(containerClosed).toBe(1);
    });

    it('closes the innermost of two stacked dialogs only', async () => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        const outer = ref(true);
        const inner = ref(false);
        const host = defineComponent({
            setup: () => () =>
                h(
                    Dialog,
                    {
                        title: 'Job card',
                        open: outer.value,
                        'onUpdate:open': (value: boolean) => (outer.value = value),
                    },
                    () => [
                        h('button', {
                            type: 'button',
                            id: 'more',
                            onClick: () => (inner.value = true),
                        }),
                        h(
                            Dialog,
                            {
                                title: 'Parts',
                                open: inner.value,
                                'onUpdate:open': (value: boolean) => (inner.value = value),
                            },
                            () => h('button', { type: 'button', id: 'deep' }, 'Chain'),
                        ),
                    ],
                ),
        });
        mounted.push(mount(host, { attachTo: document.body }));
        await flushPromises();
        await wait();
        byId('more').focus();
        byId('more').click();
        await flushPromises();
        await wait();
        byId('deep').focus();

        const event = escape(byId('deep'));
        await flushPromises();
        await wait();
        expect(event.defaultPrevented).toBe(true);
        expect(inner.value).toBe(false);
        expect(outer.value).toBe(true);
        expect(containerClosed).toBe(0);
        expect(document.activeElement).toBe(byId('more'));

        escape(byId('more'));
        await flushPromises();
        await wait();
        expect(outer.value).toBe(false);
        expect(containerClosed).toBe(0);
    });

    // Two sibling dialogs opened against the order they are declared in: the page places the
    // first-declared before the other, so the one on top does not read as the topmost layer and
    // leaves the key to the engine, unclaimed (docs/residuals.md). The engine still closes only the
    // dialog on top.
    it('leaves a sibling dialog opened over a later-declared one to the engine', async () => {
        const first = ref(false);
        const second = ref(true);
        const sibling = (title: string, open: typeof first, id: string) =>
            h(
                Dialog,
                {
                    title,
                    open: open.value,
                    'onUpdate:open': (value: boolean) => (open.value = value),
                },
                () => h('button', { type: 'button', id }, title),
            );
        const host = defineComponent({
            setup: () => () => [
                sibling('Repair estimate', first, 'in-first'),
                sibling('Workshop hours', second, 'in-second'),
            ],
        });
        mounted.push(mount(host, { attachTo: document.body }));
        await flushPromises();
        await wait();
        first.value = true;
        await flushPromises();
        await wait();
        byId('in-first').focus();

        const event = escape(byId('in-first'));
        await flushPromises();
        await wait();
        expect(event.defaultPrevented).toBe(false);
        expect(first.value).toBe(false);
        expect(second.value).toBe(true);
    });
});
