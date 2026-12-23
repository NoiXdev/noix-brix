import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import TimePicker from './TimePicker.vue';

/**
 * Issue 178: a container of the application's own that closes on a `document` keydown and skips a
 * cancelled key. Opening the panel puts focus on an hour, so the Escape starts there; the engine
 * closes its layer from the window, after the document, and cancels nothing. The claim is the
 * panel shell's (`PopoverPanel`), and this suite holds that the picker gets it.
 */
const mounted: VueWrapper[] = [];
let containerClosed = 0;
const container = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
};

beforeEach(() => {
    containerClosed = 0;
    document.addEventListener('keydown', container);
});

afterEach(() => {
    document.removeEventListener('keydown', container);
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const trigger = () => document.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
const panel = () => document.querySelector<HTMLElement>('[data-slot="popover-panel"]');
const escape = (from: Element) => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    from.dispatchEvent(event);
    return event;
};
const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 20));

function mountPicker(): VueWrapper {
    const wrapper = mount(TimePicker, {
        props: { modelValue: '09:30' },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

describe('TimePicker Escape, under a container on the document', () => {
    it('is claimed on a time option and closes the panel alone', async () => {
        mountPicker();
        await flushPromises();
        trigger().click();
        await flushPromises();
        await wait();
        const option = document.activeElement as HTMLElement;
        expect(option.getAttribute('role')).toBe('option');

        const event = escape(option);
        await flushPromises();
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    it('leaves Escape to the container while the panel is shut', async () => {
        mountPicker();
        await flushPromises();
        await wait();
        const event = escape(trigger());
        expect(event.defaultPrevented).toBe(false);
        expect(containerClosed).toBe(1);
    });
});
