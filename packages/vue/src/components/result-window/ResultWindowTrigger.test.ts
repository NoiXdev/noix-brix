import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import Tooltip from '../tooltip/Tooltip.vue';
import { resetSkipWindow } from '../tooltip/skipWindow';
import ResultWindow from './ResultWindow.vue';
import ResultWindowTrigger from './ResultWindowTrigger.vue';

// The square's behaviour (issue #275): when its tooltip shows and what the button is called. What
// each form looks like is `resultWindowTriggerCascade.test`'s. jsdom has no stylesheet of ours, so
// a breakpoint's square is a style this suite puts on the page.

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

const mounted: VueWrapper[] = [];

/** One array for every render, so a re-render of the parent changes no prop by itself. */
const KEYS = ['Ctrl', 'K'];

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
    narrow(false);
});

const settle = async (ms = 0): Promise<void> => {
    await vi.advanceTimersByTimeAsync(ms);
    await flushPromises();
};

const button = (): HTMLElement =>
    document.querySelector<HTMLElement>('[data-slot="result-window-trigger"]')!;
const tip = (): HTMLElement | null => document.querySelector('[data-slot="tooltip"]');

/** Draws the square, or not, as the breakpoint's own utility would. */
function narrow(on: boolean): void {
    document.getElementById('narrow')?.remove();
    if (!on) return;
    const style = document.head.appendChild(document.createElement('style'));
    style.id = 'narrow';
    style.textContent = '.max-lg\\:sr-only { position: absolute; }';
}
const focus = (): void => button().focus();
const hover = (): void =>
    void button().dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));

/** The trigger, and a window beside it once `windowOpen` is given; the setter re-renders both. */
function mountTrigger(given: Record<string, unknown>) {
    const wrapper = mount(
        defineComponent({
            props: { given: { type: Object, required: true } },
            setup: (props) => () => {
                const { windowOpen, ...rest } = props.given;
                return h('div', [
                    h(ResultWindowTrigger, { label: 'Search', keys: KEYS, ...rest }),
                    windowOpen === undefined
                        ? null
                        : h(ResultWindow, {
                              open: windowOpen as boolean,
                              query: '',
                              sections: [],
                          }),
                ]);
            },
        }),
        { props: { given }, attachTo: document.body },
    );
    mounted.push(wrapper as unknown as VueWrapper);
    let current = given;
    return async (next: Record<string, unknown>): Promise<void> => {
        current = { ...current, ...next };
        await wrapper.setProps({ given: current });
    };
}

describe("the search trigger's square", () => {
    it('is the bare button without the props: no tooltip, no wiring, its own classes', async () => {
        mountTrigger({});
        focus();
        await settle(600);
        expect(tip()).toBeNull();
        const names = button().getAttributeNames().sort();
        expect(names).toEqual(['class', 'data-slot', 'type']);
        expect(button().className).toBe(
            'bg-background border-border text-muted-foreground inline-flex h-8 w-60 items-center gap-2 rounded-lg border ps-2.5 pe-1.5 text-[13px] hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50 focus-visible:ring-ring focus-visible:ring-offset-background outline-none focus-visible:ring-2 focus-visible:ring-offset-2 min-w-40',
        );
    });

    it('keeps the label as its name, and says it once while the tooltip is open', async () => {
        mountTrigger({ compact: true, 'aria-keyshortcuts': 'Control+K' });
        focus();
        await settle();
        expect(tip()?.textContent).toContain('Search');
        expect(
            tip()!.querySelectorAll('[data-slot="result-window-trigger-keys"] > *'),
        ).toHaveLength(2);
        // Out of the accessibility tree whole, the engine's own hidden copy of the words included.
        for (const el of document.querySelectorAll('[role="tooltip"], [data-slot="tooltip"]'))
            expect(el.closest('[aria-hidden="true"]')).not.toBeNull();
        expect(button().hasAttribute('aria-describedby')).toBe(false);
        expect(button().hasAttribute('aria-label')).toBe(false);
        expect(button().getAttribute('aria-keyshortcuts')).toBe('Control+K');
        const read = button().cloneNode(true) as HTMLElement;
        read.querySelectorAll('[aria-hidden="true"]').forEach((el) => el.remove());
        expect(read.textContent).toBe('Search');
    });

    it("keeps the caller's own description beside the open tooltip", async () => {
        mountTrigger({ compact: true, 'aria-describedby': 'note' });
        expect(button().getAttribute('aria-describedby')).toBe('note');
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        expect(button().getAttribute('aria-describedby')).toBe('note');
    });

    it('opens on hover after the delay, and closes on Escape, on a press and on blur', async () => {
        mountTrigger({ compact: true });
        hover();
        await settle(499);
        expect(tip()).toBeNull();
        await settle(1);
        expect(tip()).not.toBeNull();
        button().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
        document.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
        await settle(5);
        expect(tip()).toBeNull();
        button().blur();
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        document.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await settle();
        expect(tip()).toBeNull();
    });

    it('under a breakpoint shows the tooltip only while the stylesheet draws the square', async () => {
        mountTrigger({ compactBelow: 'lg' });
        expect(button().getAttribute('data-compact-below')).toBe('lg');
        // The full form says all of it itself.
        focus();
        await settle(600);
        expect(tip()).toBeNull();
        button().blur();
        narrow(true);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        // The window widens under the open tooltip.
        narrow(false);
        window.dispatchEvent(new Event('resize'));
        await settle();
        expect(tip()).toBeNull();
    });

    it("leaves another control's open tooltip alone while it is the full form", async () => {
        mounted.push(
            mount(
                () => [
                    h(Tooltip, null, {
                        trigger: () => h('button', { type: 'button', id: 'bell' }, 'Bell'),
                        content: () => 'Notifications',
                    }),
                    h(ResultWindowTrigger, { label: 'Search', compactBelow: 'lg' }),
                ],
                { attachTo: document.body },
            ) as unknown as VueWrapper,
        );
        document.getElementById('bell')!.focus();
        await settle();
        expect(tip()?.textContent).toContain('Notifications');
        hover();
        await settle(600);
        expect(tip()?.textContent).toContain('Notifications');
        // As the square it opens its own, and the other gives way. The engine counts one rest per
        // visit, so the pointer comes back for it.
        button().dispatchEvent(new MouseEvent('pointerleave'));
        narrow(true);
        hover();
        await settle(600);
        expect(tip()?.textContent).toContain('Search');
    });

    it('compact wins over compactBelow', async () => {
        mountTrigger({ compact: true, compactBelow: 'lg' });
        expect(button().hasAttribute('data-compact-below')).toBe(false);
        expect(button().getAttribute('data-compact')).toBe('');
        focus();
        await settle();
        expect(tip()).not.toBeNull();
    });

    it('turns between its forms as one button that keeps the focus', async () => {
        const set = mountTrigger({ compact: false });
        const before = button();
        focus();
        await settle(600);
        expect(tip()).toBeNull();
        await set({ compact: true });
        await settle();
        expect(button()).toBe(before);
        expect(document.activeElement).toBe(before);
        button().blur();
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        // The square turns into the full form with its tooltip open.
        await set({ compact: false });
        await settle();
        expect(tip()).toBeNull();
        expect(button()).toBe(before);
        expect(document.activeElement).toBe(before);
    });

    it('draws attributes and a listener that arrive after it was mounted with none', async () => {
        for (const form of [{}, { compact: true }, { compactBelow: 'lg' }]) {
            const set = mountTrigger(form);
            const press = vi.fn();
            await set({ id: 'search', 'aria-keyshortcuts': 'Control+K', onClick: press });
            expect(button().id).toBe('search');
            expect(button().getAttribute('aria-keyshortcuts')).toBe('Control+K');
            button().click();
            expect(press).toHaveBeenCalledTimes(1);
            await set({ id: undefined });
            expect(button().hasAttribute('id')).toBe(false);
            mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        }
    });

    /**
     * The shipped tooltip opens on any focus no pointer press led to, and a closing window hands
     * the focus back in script. Pinned because the docblock says it, not because it is wanted.
     */
    it('shows the tooltip when a closing window hands the focus back to it', async () => {
        const set = mountTrigger({ compact: true, windowOpen: false });
        focus();
        await settle();
        await set({ windowOpen: true });
        await settle(50);
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        expect(document.activeElement).not.toBe(button());
        expect(tip()).toBeNull();
        await set({ windowOpen: false });
        await settle(50);
        expect(document.activeElement).toBe(button());
        expect(tip()).not.toBeNull();
        button().blur();
        await settle();
        expect(tip()).toBeNull();
    });

    describe('where the main pointer is a finger', () => {
        /** Answers the finger's own query and no other. */
        const finger = () =>
            vi.stubGlobal('matchMedia', (media: string) => ({
                matches: media === '(hover: none) and (pointer: coarse)',
                media,
                addEventListener: () => undefined,
                removeEventListener: () => undefined,
            }));
        afterEach(() => vi.unstubAllGlobals());

        /** Presses the square, opens the window and closes it, so that the focus comes back. */
        async function pressAndReturn() {
            const set = mountTrigger({ compact: true, windowOpen: false });
            button().focus();
            button().click();
            await settle();
            await set({ windowOpen: true });
            await settle(50);
            expect(document.activeElement).not.toBe(button());
            await set({ windowOpen: false });
            await settle(50);
            expect(document.activeElement).toBe(button());
        }

        it('stays shut as a closing window hands the focus back after a press', async () => {
            finger();
            await pressAndReturn();
            expect(tip()).toBeNull();
            // The reader comes back to the page from another application: still nobody asked.
            button().blur();
            focus();
            await settle();
            expect(tip()).toBeNull();
        });

        it('opens for a keyboard again once Tab has left the square', async () => {
            finger();
            await pressAndReturn();
            button().dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
            button().blur();
            focus();
            await settle();
            expect(tip()).not.toBeNull();
        });

        it('opens after a press where the main pointer is a mouse', async () => {
            await pressAndReturn();
            expect(tip()).not.toBeNull();
        });
    });
});
