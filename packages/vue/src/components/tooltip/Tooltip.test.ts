import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import Button from '../button/Button.vue';
import Dialog from '../dialog/Dialog.vue';
import Tooltip from './Tooltip.vue';
import { resetSkipWindow } from './skipWindow';

// The suite mounts the family the way a consumer does: a button in `trigger` and the hint in
// `content`. Time is faked, because the family's delays are the thing under test.

const mounted: VueWrapper[] = [];

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.useFakeTimers();
    // jsdom has neither observer, and the positioning layer asks for both.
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

function mountTip(
    props: Record<string, unknown> = {},
    triggerAttrs: Record<string, unknown> = {},
    text = 'Delete job',
) {
    const wrapper = mount(
        defineComponent({
            render: () =>
                h('div', [
                    h(Tooltip, props, {
                        trigger: () =>
                            h('button', { type: 'button', id: 'trigger', ...triggerAttrs }, 'Del'),
                        content: () => text,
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
const tip = (): HTMLElement | null => document.querySelector('[data-slot="tooltip"]');
const hover = (el: Element = trigger()): void =>
    void el.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));
// The pointer leaves the trigger. The tooltip is hoverable, so it closes only once the pointer is
// outside the trigger, the tooltip and the way between them: `to` is where the pointer goes.
const leave = async (el: Element = trigger()): Promise<void> => {
    el.dispatchEvent(new MouseEvent('pointerleave'));
    // The grace area tracks the pointer from the next flush on.
    await flushPromises();
};
const unhover = async (el: Element = trigger()): Promise<void> => {
    await leave(el);
    document.body.dispatchEvent(
        new MouseEvent('pointermove', { bubbles: true, clientX: 900, clientY: 900 }),
    );
};
const focus = (el: HTMLElement = trigger()): void => el.focus();
const escape = (): void =>
    void document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );

describe('Tooltip', () => {
    it('shows nothing until the pointer has rested on the trigger for 500 ms', async () => {
        mountTip();
        await settle();
        expect(tip()).toBeNull();
        hover();
        await settle(499);
        expect(tip()).toBeNull();
        await settle(1);
        expect(tip()?.textContent).toContain('Delete job');
    });

    it('takes the hover delay from the delay prop', async () => {
        mountTip({ delay: 100 });
        hover();
        await settle(99);
        expect(tip()).toBeNull();
        await settle(1);
        expect(tip()).not.toBeNull();
    });

    it('shows on keyboard focus with no delay, and closes on blur', async () => {
        mountTip();
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        trigger().blur();
        await settle();
        expect(tip()).toBeNull();
    });

    it('does not open on a press that takes focus with the pointer', async () => {
        mountTip();
        trigger().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
        focus();
        await settle();
        expect(tip()).toBeNull();
    });

    it('closes when the pointer leaves, and when the trigger is pressed', async () => {
        mountTip();
        hover();
        await settle(500);
        expect(tip()).not.toBeNull();
        trigger().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
        await settle();
        expect(tip()).toBeNull();
        await unhover();
        hover();
        await settle(500);
        expect(tip()).not.toBeNull();
        await unhover();
        await settle(1000);
        expect(tip()).toBeNull();
    });

    it('skips the delay for a neighbour within 300 ms of the last tooltip closing', async () => {
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h('div', [
                        h(Tooltip, null, {
                            trigger: () => h('button', { type: 'button', id: 'a' }, 'A'),
                            content: () => 'First',
                        }),
                        h(Tooltip, null, {
                            trigger: () => h('button', { type: 'button', id: 'b' }, 'B'),
                            content: () => 'Second',
                        }),
                    ]),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        const a = document.getElementById('a')!;
        const b = document.getElementById('b')!;
        hover(a);
        await settle(500);
        expect(tip()?.textContent).toContain('First');

        // The pointer moves on to the neighbour: no wait for it.
        await unhover(a);
        await settle(100);
        expect(tip()).toBeNull();
        hover(b);
        await settle(1);
        expect(tip()?.textContent).toContain('Second');

        // Once 300 ms have passed since the last close, the delay is back.
        await unhover(b);
        await settle(400);
        expect(tip()).toBeNull();
        hover(a);
        await settle(499);
        expect(tip()).toBeNull();
        await settle(1);
        expect(tip()?.textContent).toContain('First');
    });

    it('closes on Escape', async () => {
        mountTip();
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        escape();
        await settle();
        expect(tip()).toBeNull();
    });

    it('closes on Escape without closing the dialog that holds its trigger', async () => {
        const open = ref(true);
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(
                        Dialog,
                        {
                            open: open.value,
                            'onUpdate:open': (value: boolean) => (open.value = value),
                            title: 'Repair job 1042',
                        },
                        () =>
                            h(Tooltip, null, {
                                trigger: () => h('button', { type: 'button', id: 'inner' }, 'Del'),
                                content: () => 'Delete job',
                            }),
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        // Vue drops an event stamped no later than the moment its listener was attached, and a
        // faked clock does not move on its own, so it is moved on.
        await settle(10);
        // The dialog may have put its first control in focus already; a keyboard user arrives anew.
        document.getElementById('inner')!.blur();
        document.getElementById('inner')!.focus();
        await settle();
        expect(tip()).not.toBeNull();
        escape();
        await settle();
        expect(tip()).toBeNull();
        expect(open.value).toBe(true);
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        // A second Escape, with no tooltip open, closes the dialog.
        escape();
        await settle();
        expect(open.value).toBe(false);
    });

    it('draws the inverted look on the top layer, above the dialog it sits in', async () => {
        mountTip();
        focus();
        await settle();
        const classes = tip()!.className.split(/\s+/);
        expect(classes).toContain('z-60');
        expect(classes).toContain('bg-foreground');
        expect(classes).toContain('text-background');
        expect(classes).toContain('rounded-md');
        // The Dialog's own panel is on the layer below.
        expect(classes).not.toContain('z-50');
    });

    it('is portalled to the body, outside every ancestor that could clip it', async () => {
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h('div', { id: 'scroller', style: 'overflow: auto; height: 20px' }, [
                        h(Tooltip, null, {
                            trigger: () => h('button', { type: 'button', id: 'trigger' }, 'Del'),
                            content: () => 'Delete job',
                        }),
                    ]),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await settle(10);
        focus();
        await settle();
        expect(tip()!.closest('#scroller')).toBeNull();
        expect(tip()!.closest('body')).not.toBeNull();
    });

    it('takes the side asked for and draws a pointer', async () => {
        mountTip({ side: 'bottom' });
        focus();
        await settle();
        expect(tip()!.getAttribute('data-side')).toBe('bottom');
        expect(tip()!.querySelector('svg')).not.toBeNull();
    });

    it('describes the trigger by default, and only while it is open', async () => {
        mountTip();
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
        focus();
        await settle();
        const id = trigger().getAttribute('aria-describedby')!;
        expect(id).toBeTruthy();
        // The element it names holds the text once: a description is read from the whole subtree.
        expect(document.getElementById(id)?.textContent).toBe('Delete job');
        expect(trigger().getAttribute('aria-labelledby')).toBeNull();
    });

    it('names the trigger with as="label", before it is ever opened', async () => {
        mountTip({ as: 'label' }, { 'aria-label': undefined });
        await settle();
        const id = trigger().getAttribute('aria-labelledby')!;
        expect(id).toBeTruthy();
        expect(document.getElementById(id)?.textContent).toBe('Delete job');
        focus();
        await settle();
        // The open tooltip is not announced a second time as a description.
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
    });

    it('holds nothing a reader could act on', async () => {
        mountTip();
        focus();
        await settle();
        expect(tip()!.querySelector('a, button, input, [tabindex]')).toBeNull();
        expect(tip()!.hasAttribute('tabindex')).toBe(false);
    });

    it('stays open while the pointer is on the tooltip itself', async () => {
        mountTip();
        hover();
        await settle(500);
        expect(tip()).not.toBeNull();
        await leave();
        tip()!.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));
        await settle(50);
        expect(tip()).not.toBeNull();
    });

    it('does not open for a disabled tooltip, and closes at once when disabled while open', async () => {
        const wrapper = mountTip({ disabled: true });
        hover();
        focus();
        await settle(1000);
        expect(tip()).toBeNull();
        wrapper.unmount();
        mounted.pop();
        document.body.innerHTML = '';

        const disabled = ref(false);
        const live = mount(
            defineComponent({
                render: () =>
                    h(
                        Tooltip,
                        { disabled: disabled.value },
                        {
                            trigger: () => h('button', { type: 'button', id: 'trigger' }, 'Del'),
                            content: () => 'Delete job',
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(live);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        disabled.value = true;
        await settle();
        expect(tip()).toBeNull();
        expect(document.querySelector('[role="tooltip"]')).toBeNull();
    });

    it('leaves nothing on the screen when the trigger is removed while open', async () => {
        const shown = ref(true);
        const wrapper = mount(
            defineComponent({
                render: () =>
                    shown.value
                        ? h(Tooltip, null, {
                              trigger: () => h('button', { type: 'button', id: 'trigger' }, 'Del'),
                              content: () => 'Delete job',
                          })
                        : h('p', 'gone'),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        shown.value = false;
        await settle(1000);
        expect(document.querySelector('[role="tooltip"]')).toBeNull();
        expect(tip()).toBeNull();
        expect(document.body.textContent).not.toContain('Delete job');
    });

    it('reports opening and closing as update:open, and can be driven by open', async () => {
        const seen: boolean[] = [];
        mountTip({ 'onUpdate:open': (value: boolean) => seen.push(value) });
        focus();
        await settle();
        trigger().blur();
        await settle();
        expect(seen).toEqual([true, false]);
        mounted.pop()!.unmount();
        document.body.innerHTML = '';

        mountTip({ open: true });
        await settle();
        expect(tip()).not.toBeNull();
    });

    it("keeps the consumer's own attributes and listeners on the trigger", async () => {
        const click = vi.fn();
        mountTip({}, { class: 'mine', 'data-x': '1', onClick: click });
        expect(trigger().className).toBe('mine');
        expect(trigger().dataset.x).toBe('1');
        trigger().click();
        expect(click).toHaveBeenCalledTimes(1);
    });

    it('takes a class for the tooltip, merged over its own', async () => {
        mountTip({ class: 'max-w-80' });
        focus();
        await settle();
        const classes = tip()!.className.split(/\s+/);
        expect(classes).toContain('max-w-80');
        expect(classes).not.toContain('max-w-60');
    });
    it('stays shut when re-enabled after being disabled while open', async () => {
        const disabled = ref(false);
        const seen: boolean[] = [];
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(
                        Tooltip,
                        {
                            disabled: disabled.value,
                            'onUpdate:open': (value: boolean) => seen.push(value),
                        },
                        {
                            trigger: () => h('button', { type: 'button', id: 'trigger' }, 'Del'),
                            content: () => 'Delete job',
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await settle(10);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        disabled.value = true;
        await settle();
        expect(tip()).toBeNull();
        expect(seen).toEqual([true, false]);
        trigger().blur();
        await settle(1000);
        disabled.value = false;
        await settle(1000);
        expect(tip()).toBeNull();
    });

    it("appends the tooltip's id to the trigger's own descriptions, consumer's ids first", async () => {
        mountTip({}, { 'aria-describedby': 'note', 'aria-labelledby': 'lbl' });
        await settle(10);
        expect(trigger().getAttribute('aria-describedby')).toBe('note');
        focus();
        await settle();
        const ids = trigger().getAttribute('aria-describedby')!.split(' ');
        expect(ids).toHaveLength(2);
        expect(ids[0]).toBe('note');
        expect(document.getElementById(ids[1]!)?.textContent).toBe('Delete job');
        expect(trigger().getAttribute('aria-labelledby')).toBe('lbl');
        trigger().blur();
        await settle();
        expect(trigger().getAttribute('aria-describedby')).toBe('note');
    });

    it('appends the name to the trigger\'s own labels with as="label", and keeps its descriptions', async () => {
        mountTip({ as: 'label' }, { 'aria-describedby': 'note', 'aria-labelledby': 'lbl' });
        await settle(10);
        const ids = trigger().getAttribute('aria-labelledby')!.split(' ');
        expect(ids).toHaveLength(2);
        expect(ids[0]).toBe('lbl');
        expect(document.getElementById(ids[1]!)?.textContent).toBe('Delete job');
        focus();
        await settle();
        expect(trigger().getAttribute('aria-describedby')).toBe('note');
    });

    it('keeps the wiring right when as switches while the tooltip is open', async () => {
        const as = ref<'description' | 'label'>('label');
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(
                        Tooltip,
                        { as: as.value },
                        {
                            trigger: () => h('button', { type: 'button', id: 'trigger' }, 'Del'),
                            content: () => 'Delete job',
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await settle(10);
        focus();
        await settle();
        expect(trigger().getAttribute('aria-labelledby')).toBeTruthy();
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
        as.value = 'description';
        await settle();
        expect(trigger().getAttribute('aria-labelledby')).toBeNull();
        const described = trigger().getAttribute('aria-describedby')!;
        expect(document.getElementById(described)?.textContent).toBe('Delete job');
        as.value = 'label';
        await settle();
        expect(trigger().getAttribute('aria-labelledby')).toBeTruthy();
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
    });

    it('keeps the ref of the trigger', async () => {
        let got: unknown;
        mountTip({}, { ref: (el: unknown) => (got = el) });
        await settle();
        expect(got).toBe(trigger());
    });

    it("runs the engine's order on a listener given to the tooltip, and still runs it", async () => {
        const seen = vi.fn();
        mountTip({ onPointerenter: seen });
        focus();
        await settle();
        tip()!.dispatchEvent(new MouseEvent('pointerenter'));
        expect(seen).toHaveBeenCalledTimes(1);
    });

    it('holds a tooltip open by the open prop alone, while another opens and closes', async () => {
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h('div', [
                        h(
                            Tooltip,
                            { open: true },
                            {
                                trigger: () => h('button', { type: 'button', id: 'a' }, 'Brake'),
                                content: () => 'Bleed the brakes',
                            },
                        ),
                        h(Tooltip, null, {
                            trigger: () => h('button', { type: 'button', id: 'b' }, 'Chain'),
                            content: () => 'Oil the chain',
                        }),
                    ]),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await settle(10);
        const shown = () =>
            [...document.querySelectorAll('[data-slot="tooltip"]')].map(
                (el) => el.firstElementChild?.textContent,
            );
        expect(shown()).toEqual(['Bleed the brakes']);
        focus(document.getElementById('b')!);
        await settle();
        expect(shown()).toHaveLength(2);
        expect(shown()).toContain('Bleed the brakes');
        document.getElementById('b')!.blur();
        await settle(1000);
        expect(shown()).toEqual(['Bleed the brakes']);
        escape();
        await settle(1000);
        expect(shown()).toEqual(['Bleed the brakes']);
    });

    it('mounts shut when it mounts open and disabled, and reports the close', async () => {
        const open = ref(true);
        const disabled = ref(true);
        const seen: boolean[] = [];
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(
                        Tooltip,
                        {
                            open: open.value,
                            disabled: disabled.value,
                            'onUpdate:open': (value: boolean) => {
                                seen.push(value);
                                open.value = value;
                            },
                        },
                        {
                            trigger: () => h('button', { type: 'button', id: 'trigger' }, 'Del'),
                            content: () => 'Delete job',
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await settle(10);
        expect(tip()).toBeNull();
        expect(seen).toEqual([false]);
        disabled.value = false;
        await settle(1000);
        expect(tip()).toBeNull();
    });
});

describe('Tooltip, onlyWhenTruncated', () => {
    /** The callbacks of every observer made, with what each one watches. */
    const observers: { callback: (entries: { target: Element }[]) => void; targets: Element[] }[] =
        [];
    class Watcher {
        targets: Element[] = [];
        constructor(public callback: (entries: { target: Element }[]) => void) {
            observers.push(this);
        }
        observe(target: Element): void {
            this.targets.push(target);
        }
        unobserve(): void {}
        disconnect(): void {
            this.targets = [];
        }
    }
    /** The sizes the trigger reports, in place of a layout engine; every other element is 0. */
    const size = { scroll: 100, client: 100 };
    const proto = HTMLElement.prototype;
    const KEYS = ['scrollWidth', 'clientWidth', 'scrollHeight', 'clientHeight'] as const;
    const saved = new Map(KEYS.map((key) => [key, Object.getOwnPropertyDescriptor(proto, key)]));

    beforeEach(() => {
        observers.length = 0;
        size.scroll = 100;
        size.client = 100;
        vi.stubGlobal('ResizeObserver', Watcher);
        for (const key of KEYS) {
            Object.defineProperty(proto, key, {
                configurable: true,
                get(this: HTMLElement) {
                    if (this.id !== 'trigger') return 0;
                    if (key === 'scrollWidth') return size.scroll;
                    if (key === 'clientWidth') return size.client;
                    return 20;
                },
            });
        }
    });
    afterEach(() => {
        for (const key of KEYS) {
            const descriptor = saved.get(key);
            if (descriptor) Object.defineProperty(proto, key, descriptor);
            else Reflect.deleteProperty(proto, key);
        }
    });

    const LONG = 'Front wheel truing and spoke tension check';

    /** A tooltip over a span that shows a job title, as a cut text is drawn. */
    function mountSpanTip(
        props: Record<string, unknown> = {},
        attrs: Record<string, unknown> = {},
        text = ref(LONG),
        tag = 'span',
    ) {
        const seen: boolean[] = [];
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(
                        Tooltip,
                        { ...props, 'onUpdate:open': (value: boolean) => seen.push(value) },
                        {
                            trigger: () =>
                                h(tag, { id: 'trigger', class: 'truncate', ...attrs }, text.value),
                            content: () => text.value,
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        return { wrapper, seen, text };
    }

    /** Fires the observer that watches the trigger, as a resize of it would. */
    const resize = async (): Promise<void> => {
        for (const observer of observers) {
            if (observer.targets.includes(trigger())) observer.callback([{ target: trigger() }]);
        }
        await settle();
    };

    it('changes nothing when no new prop is given', async () => {
        mountTip();
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        expect(tip()!.closest('body > *')!.parentElement).toBe(document.body);
        expect(trigger().hasAttribute('tabindex')).toBe(false);
    });

    it('stays shut and silent while the trigger fits', async () => {
        mountSpanTip({ onlyWhenTruncated: true, as: 'label' });
        await settle();
        focus();
        hover();
        await settle(600);
        expect(tip()).toBeNull();
        expect(trigger().getAttribute('aria-labelledby')).toBeNull();
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
        expect(document.querySelector('[data-slot="tooltip-name"]')).toBeNull();
        expect(trigger().hasAttribute('tabindex')).toBe(false);
    });

    it('stays shut while a button trigger fits, even on keyboard focus', async () => {
        mountSpanTip({ onlyWhenTruncated: true }, { type: 'button' }, ref(LONG), 'button');
        await settle();
        focus();
        await settle();
        expect(tip()).toBeNull();
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
    });

    it('opens while the trigger is cut, and becomes a tab stop', async () => {
        size.scroll = 240;
        mountSpanTip({ onlyWhenTruncated: true, as: 'label' });
        await settle();
        expect(trigger().getAttribute('tabindex')).toBe('0');
        const name = document.getElementById(trigger().getAttribute('aria-labelledby')!);
        expect(name?.textContent).toBe(LONG);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
    });

    it('takes a cut in height, as a clamped text is', async () => {
        Object.defineProperty(proto, 'scrollHeight', {
            configurable: true,
            get(this: HTMLElement) {
                return this.id === 'trigger' ? 60 : 0;
            },
        });
        mountSpanTip({ onlyWhenTruncated: true });
        await settle();
        expect(trigger().getAttribute('tabindex')).toBe('0');
    });

    it('follows a resize: cut, then fits again', async () => {
        const { seen } = mountSpanTip({ onlyWhenTruncated: true });
        await settle();
        expect(trigger().hasAttribute('tabindex')).toBe(false);
        size.scroll = 240;
        await resize();
        expect(trigger().getAttribute('tabindex')).toBe('0');
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        size.scroll = 100;
        await resize();
        await settle();
        expect(seen).toEqual([true, false]);
        expect(tip()).toBeNull();
        expect(trigger().hasAttribute('tabindex')).toBe(false);
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
    });

    it('watches only the trigger, and lets go of it on unmount', async () => {
        const { wrapper } = mountSpanTip({ onlyWhenTruncated: true });
        await settle();
        const mine = observers.filter((observer) => observer.targets.includes(trigger()));
        expect(mine).toHaveLength(1);
        expect(mine[0]!.targets).toEqual([trigger()]);
        wrapper.unmount();
        mounted.splice(mounted.indexOf(wrapper), 1);
        expect(mine[0]!.targets).toEqual([]);
    });

    it('measures again after the text changes at the same width', async () => {
        size.scroll = 240;
        const { text } = mountSpanTip({ onlyWhenTruncated: true });
        await settle();
        expect(trigger().getAttribute('tabindex')).toBe('0');
        size.scroll = 80;
        text.value = 'Bell';
        await settle();
        expect(trigger().hasAttribute('tabindex')).toBe(false);
    });

    it("leaves a focusable trigger's tab order alone", async () => {
        size.scroll = 240;
        mountSpanTip({ onlyWhenTruncated: true }, { type: 'button' }, ref(LONG), 'button');
        await settle();
        expect(trigger().hasAttribute('tabindex')).toBe(false);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
    });

    it('keeps a tabindex the child gives', async () => {
        size.scroll = 240;
        mountSpanTip({ onlyWhenTruncated: true }, { tabindex: '-1' });
        await settle();
        expect(trigger().getAttribute('tabindex')).toBe('-1');
    });

    it('stays shut when disabled although cut', async () => {
        size.scroll = 240;
        mountSpanTip({ onlyWhenTruncated: true, disabled: true });
        await settle();
        hover();
        await settle(600);
        expect(tip()).toBeNull();
    });

    it('measures at mount without ResizeObserver', async () => {
        vi.stubGlobal('ResizeObserver', undefined);
        size.scroll = 240;
        mountSpanTip({ onlyWhenTruncated: true });
        await settle();
        expect(observers).toHaveLength(0);
        expect(trigger().getAttribute('tabindex')).toBe('0');
        // The positioning layer needs one to open; the shell measured without it.
        vi.stubGlobal('ResizeObserver', Watcher);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
    });
    it('measures a component trigger by its root element', async () => {
        size.scroll = 240;
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(
                        Tooltip,
                        { onlyWhenTruncated: true },
                        {
                            trigger: () =>
                                h(Button, { id: 'trigger', class: 'truncate' }, () => LONG),
                            content: () => LONG,
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await settle();
        focus();
        await settle();
        expect(tip()).not.toBeNull();
    });

    /** A trigger whose text a component inside it owns, so the shell is not rendered again. */
    function mountInnerTip(tag = 'span') {
        const inner = ref('Bell');
        const Inner = defineComponent({ render: () => inner.value });
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(
                        Tooltip,
                        { onlyWhenTruncated: true },
                        {
                            trigger: () => h(tag, { id: 'trigger', class: 'truncate' }, [h(Inner)]),
                            content: () => LONG,
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        return inner;
    }

    it('measures again when the pointer enters, for a text changed inside the trigger', async () => {
        const inner = mountInnerTip();
        await settle();
        expect(trigger().hasAttribute('tabindex')).toBe(false);
        size.scroll = 240;
        inner.value = LONG;
        await settle();
        trigger().dispatchEvent(new MouseEvent('pointerenter'));
        await settle();
        expect(trigger().getAttribute('tabindex')).toBe('0');
        hover();
        await settle(600);
        expect(tip()).not.toBeNull();
    });

    it('measures again when focus arrives, for a text changed inside the trigger', async () => {
        const inner = mountInnerTip('button');
        await settle();
        size.scroll = 240;
        inner.value = LONG;
        await settle();
        focus();
        await settle();
        expect(tip()).not.toBeNull();
    });

    it('measures again when the fonts finish loading, and lets go of them on unmount', async () => {
        const fonts = Object.assign(new EventTarget(), { ready: Promise.resolve() });
        const remove = vi.spyOn(fonts, 'removeEventListener');
        Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
        try {
            const { wrapper } = mountSpanTip({ onlyWhenTruncated: true });
            await settle();
            expect(trigger().hasAttribute('tabindex')).toBe(false);
            size.scroll = 240;
            fonts.dispatchEvent(new Event('loadingdone'));
            await settle();
            expect(trigger().getAttribute('tabindex')).toBe('0');
            wrapper.unmount();
            mounted.splice(mounted.indexOf(wrapper), 1);
            expect(remove).toHaveBeenCalledWith('loadingdone', expect.any(Function));
        } finally {
            Reflect.deleteProperty(document, 'fonts');
        }
    });

    it('keeps the tab stop when the trigger element is replaced while cut', async () => {
        size.scroll = 240;
        const key = ref(1);
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(
                        Tooltip,
                        { onlyWhenTruncated: true },
                        {
                            trigger: () =>
                                h(
                                    'span',
                                    { key: key.value, id: 'trigger', class: 'truncate' },
                                    LONG,
                                ),
                            content: () => LONG,
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await settle();
        const first = trigger();
        expect(first.getAttribute('tabindex')).toBe('0');
        key.value = 2;
        await settle();
        expect(trigger()).not.toBe(first);
        expect(trigger().getAttribute('tabindex')).toBe('0');
    });

    it('does not close an open tooltip when the prop is turned on again over a cut text', async () => {
        size.scroll = 240;
        const on = ref(true);
        const seen: boolean[] = [];
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(
                        Tooltip,
                        {
                            onlyWhenTruncated: on.value,
                            'onUpdate:open': (value: boolean) => seen.push(value),
                        },
                        {
                            trigger: () =>
                                h(
                                    'button',
                                    { id: 'trigger', type: 'button', class: 'truncate' },
                                    LONG,
                                ),
                            content: () => LONG,
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await settle();
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        on.value = false;
        await settle();
        on.value = true;
        await settle();
        expect(seen).toEqual([true]);
        expect(tip()).not.toBeNull();
    });
});
