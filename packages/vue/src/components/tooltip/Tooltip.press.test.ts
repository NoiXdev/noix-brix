import { createHash } from 'node:crypto';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import Tooltip from './Tooltip.vue';
import { resetSkipWindow } from './skipWindow';

// `open-on-press`: a press on the trigger opens the tooltip, the next closes it, and the document's
// polite live region says what a press opened. Without the prop nothing of it is drawn or wired.

const mounted: VueWrapper[] = [];

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    resetSkipWindow();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const settle = async (ms = 0): Promise<void> => {
    await vi.advanceTimersByTimeAsync(ms);
    await flushPromises();
};

function mountTip(props: Record<string, unknown> = {}, triggerAttrs: Record<string, unknown> = {}) {
    const wrapper = mount(
        defineComponent({
            render: () =>
                h('div', [
                    h(Tooltip, props, {
                        trigger: () =>
                            h(
                                'button',
                                {
                                    type: 'button',
                                    id: 'trigger',
                                    'aria-label': 'About Amount',
                                    ...triggerAttrs,
                                },
                                'i',
                            ),
                        content: () => 'Net charges, before VAT',
                    }),
                    h('button', { type: 'button', id: 'other' }, 'Other'),
                ]),
        }),
        { attachTo: document.body },
    );
    mounted.push(wrapper);
    return wrapper;
}

const trigger = (): HTMLElement => document.getElementById('trigger')!;
const other = (): HTMLElement => document.getElementById('other')!;
const tip = (): HTMLElement | null => document.querySelector('[data-slot="tooltip"]');
const status = (): HTMLElement | null => document.querySelector('[data-brix-live="polite"]');

/** A pointer press: down, then up, then the click the browser fires. */
async function press(el: HTMLElement): Promise<void> {
    el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    document.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));
    await settle();
}

describe('Tooltip, open-on-press', () => {
    it('opens on a press and closes on the next', async () => {
        mountTip({ openOnPress: true });
        await settle();
        expect(tip()).toBeNull();
        await press(trigger());
        expect(tip()?.textContent).toContain('Net charges, before VAT');
        await press(trigger());
        expect(tip()).toBeNull();
        await press(trigger());
        expect(tip()).not.toBeNull();
    });

    it('says what a press opened through a polite live region, and empties it on close', async () => {
        mountTip({ openOnPress: true });
        await settle();
        expect(status()?.getAttribute('aria-live')).toBe('polite');
        expect(status()?.textContent).toBe('');
        // Outside the trigger and whatever holds it: at the end of body.
        expect(document.body.lastElementChild).toBe(status());
        await press(trigger());
        expect(status()?.textContent).toBe('Net charges, before VAT');
        expect(trigger().parentElement?.textContent).not.toContain('Net charges, before VAT');
        expect(trigger().getAttribute('aria-describedby')).toBeTruthy();
        await press(trigger());
        expect(status()?.textContent).toBe('');
    });

    it('leaves the live region empty for a tooltip opened by keyboard focus', async () => {
        mountTip({ openOnPress: true });
        trigger().focus();
        await settle();
        expect(tip()).not.toBeNull();
        expect(status()?.textContent).toBe('');
        // Enter or Space on a button is a click with no pointer: it closes the open tooltip.
        trigger().dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await settle();
        expect(tip()).toBeNull();
        trigger().dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await settle();
        expect(tip()).not.toBeNull();
        expect(status()?.textContent).toBe('Net charges, before VAT');
    });

    it('closes a tooltip opened by hover on a press', async () => {
        mountTip({ openOnPress: true });
        trigger().dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));
        await settle(500);
        expect(tip()).not.toBeNull();
        await press(trigger());
        expect(tip()).toBeNull();
    });

    it('closes on a press elsewhere and on Escape', async () => {
        mountTip({ openOnPress: true });
        await press(trigger());
        expect(tip()).not.toBeNull();
        await press(other());
        expect(tip()).toBeNull();
        await press(trigger());
        expect(tip()).not.toBeNull();
        document.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await settle();
        expect(tip()).toBeNull();
        expect(status()?.textContent).toBe('');
    });

    it('stays shut on a press while disabled', async () => {
        const wrapper = mount(
            defineComponent({
                props: { disabled: Boolean },
                render() {
                    return h(
                        Tooltip,
                        { openOnPress: true, disabled: this.disabled },
                        {
                            trigger: () => h('button', { type: 'button', id: 'trigger' }, 'i'),
                            content: () => 'Net charges, before VAT',
                        },
                    );
                },
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        // The press opens it while enabled, so the shut state below is the disabling's.
        await press(trigger());
        expect(tip()).not.toBeNull();
        await press(trigger());
        expect(tip()).toBeNull();
        await wrapper.setProps({ disabled: true });
        await press(trigger());
        expect(tip()).toBeNull();
        expect(status()?.textContent).toBe('');
    });

    it('ignores a press with another button', async () => {
        mountTip({ openOnPress: true });
        // A secondary press then its click, beside a primary press that is shown to open it.
        trigger().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
        await settle();
        expect(tip()).toBeNull();
        trigger().dispatchEvent(new MouseEvent('auxclick', { bubbles: true, button: 1 }));
        await settle();
        expect(tip()).toBeNull();
        await press(trigger());
        expect(tip()).not.toBeNull();
        trigger().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
        await settle();
        expect(tip()).not.toBeNull();
    });

    // Fails if: a pointer leaving closes a tooltip a press opened (5-1 A lists its closes).
    it('stays open when a pointer leaves a tooltip a press opened', async () => {
        mountTip({ openOnPress: true });
        await press(trigger());
        expect(tip()).not.toBeNull();
        trigger().dispatchEvent(new MouseEvent('pointerleave', { clientX: 400, clientY: 400 }));
        // The engine starts tracking the pointer after its next update.
        await settle();
        other().dispatchEvent(
            new MouseEvent('pointermove', { bubbles: true, clientX: 900, clientY: 900 }),
        );
        await settle(1000);
        expect(tip()).not.toBeNull();
        expect(status()?.textContent).toBe('Net charges, before VAT');
        // A press elsewhere still closes it.
        await press(other());
        expect(tip()).toBeNull();
    });

    // Fails if: a scroll after a pointer move leaves a tooltip a press opened open.
    it('closes on a scroll after the pointer moved', async () => {
        mountTip({ openOnPress: true });
        await press(trigger());
        expect(tip()).not.toBeNull();
        other().dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 9 }));
        trigger().parentElement!.dispatchEvent(new Event('scroll'));
        await settle();
        expect(tip()).toBeNull();
        expect(status()?.textContent).toBe('');
    });

    // Fails if: a press the browser takes over (a touch that starts a scroll) never ends, which
    // ignores every close that follows.
    it('ends a press the browser cancels, so a press elsewhere and a scroll close it', async () => {
        mountTip({ openOnPress: true });
        for (const close of [
            () => press(other()),
            () => trigger().parentElement!.dispatchEvent(new Event('scroll')),
        ]) {
            await press(trigger());
            trigger().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
            trigger().dispatchEvent(new MouseEvent('pointercancel', { bubbles: true }));
            await settle();
            expect(tip()).not.toBeNull();
            await close();
            await settle();
            expect(tip()).toBeNull();
        }
    });

    // Fails if: hovering another tooltip leaves a tooltip a press opened open beside it.
    it('closes when another tooltip opens on hover', async () => {
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(
                        'div',
                        [
                            ['first', 'Parts at cost'],
                            ['second', 'Hours booked on a job'],
                        ].map(([id, words]) =>
                            h(
                                Tooltip,
                                { openOnPress: true },
                                {
                                    trigger: () => h('button', { type: 'button', id }, 'i'),
                                    content: () => words,
                                },
                            ),
                        ),
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await press(document.getElementById('first')!);
        expect(tip()?.textContent).toContain('Parts at cost');
        document
            .getElementById('second')!
            .dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));
        await settle(600);
        const open = Array.from(document.querySelectorAll('[data-slot="tooltip"]'));
        expect(open.map((el) => el.textContent)).toEqual([
            expect.stringContaining('Hours booked on a job'),
        ]);
    });

    // Fails if: a hover's open timer that ends after a press empties what the press said.
    it('keeps saying what a press opened when a hover timer ends after it', async () => {
        mountTip({ openOnPress: true });
        trigger().dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));
        await settle(100);
        expect(tip()).toBeNull();
        await press(trigger());
        expect(status()?.textContent).toBe('Net charges, before VAT');
        await settle(1000);
        expect(tip()).not.toBeNull();
        expect(status()?.textContent).toBe('Net charges, before VAT');
    });

    it("runs the trigger's own listeners first, and reports the press as update:open", async () => {
        const order: string[] = [];
        const seen: boolean[] = [];
        mountTip(
            { openOnPress: true, 'onUpdate:open': (value: boolean) => seen.push(value) },
            { onClick: () => order.push('consumer') },
        );
        trigger().addEventListener('click', () => order.push(tip() ? 'open' : 'shut'));
        await press(trigger());
        expect(order[0]).toBe('consumer');
        await press(trigger());
        expect(seen).toEqual([true, false]);
    });
});

/** The markup with its generated ids blanked, which depend on how many ids a run made before. */
const withoutIds = (html: string): string =>
    html.replace(/((?:id|aria-describedby|aria-labelledby|aria-controls)=")[^"]*"/g, '$1"');

describe('Tooltip, without open-on-press', () => {
    it('draws no live region and does not open on a press, as before', async () => {
        mountTip();
        await settle();
        expect(status()).toBeNull();
        expect(document.querySelector('[data-slot="tooltip-status"]')).toBeNull();
        await press(trigger());
        expect(tip()).toBeNull();
        trigger().dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));
        await settle(500);
        expect(tip()).not.toBeNull();
        trigger().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
        await settle();
        expect(tip()).toBeNull();
    });

    // Fails if: a tooltip without the prop draws anything other than it drew before the press mode
    // arrived, a placeholder included. The figures are the hashes of that output.
    it('draws the markup it drew before the press mode arrived', async () => {
        const drawn: Record<string, string> = {};
        for (const [name, props] of Object.entries({
            shut: {},
            open: { open: true },
            label: { as: 'label', open: true },
        })) {
            mountTip(props);
            await settle();
            drawn[name] = createHash('sha256')
                .update(withoutIds(document.body.innerHTML))
                .digest('hex')
                .slice(0, 16);
            mounted.splice(0).forEach((wrapper) => wrapper.unmount());
            document.body.innerHTML = '';
        }
        expect(drawn).toMatchInlineSnapshot(`
          {
            "label": "deb611e2c946747b",
            "open": "24e0bc3914359239",
            "shut": "ee2513bbca2955cc",
          }
        `);
    });

    it('renders the same markup as without the prop when it is false', async () => {
        mountTip();
        await settle();
        const plain = document.body.innerHTML;
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        document.body.innerHTML = '';
        mountTip({ openOnPress: false });
        await settle();
        expect(document.body.innerHTML).toBe(plain);
    });
});
