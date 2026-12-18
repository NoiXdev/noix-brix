import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, KeepAlive, nextTick, ref, vShow, withDirectives, type Ref } from 'vue';
import { BlockingScreen } from '../blocking-screen';
import { Dialog } from '../dialog';
import { Input } from '../input';
import NumericKeypad from './NumericKeypad.vue';

// The bench screen takes a repair job's number from the workshop's USB number pad as well as from
// the pad on the screen.

const mounted: VueWrapper[] = [];
beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});
afterEach(() => {
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.restoreAllMocks();
});

interface Pad {
    model: Ref<string>;
    submits: string[];
    hardwareKeys: Ref<boolean>;
    busy: Ref<boolean>;
}

/** A pad whose model is a ref, as `v-model` keeps it, mounted on `document.body`. */
function pad(
    props: Record<string, unknown> = {},
    slots: Record<string, unknown> = {},
): Pad & { wrapper: VueWrapper } {
    const model = ref((props.modelValue as string) ?? '');
    const hardwareKeys = ref((props.hardwareKeys as boolean) ?? true);
    const busy = ref((props.busy as boolean) ?? false);
    const submits: string[] = [];
    const wrapper = mount(
        defineComponent({
            render: () =>
                h(
                    NumericKeypad,
                    {
                        ...props,
                        modelValue: model.value,
                        hardwareKeys: hardwareKeys.value,
                        busy: busy.value,
                        'onUpdate:modelValue': (value: string) => (model.value = value),
                        onSubmit: (value: string) => submits.push(value),
                    },
                    slots,
                ),
        }),
        { attachTo: document.body },
    );
    mounted.push(wrapper);
    return { wrapper, model, submits, hardwareKeys, busy };
}

function type(key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
}

const keyOf = (root: ParentNode, name: string): HTMLElement =>
    root.querySelector(`[data-slot="numeric-keypad-key"][data-key="${name}"]`) as HTMLElement;

async function settle(): Promise<void> {
    await nextTick();
}

describe('NumericKeypad, hardware keys', () => {
    it('takes digits typed with nothing focused, flashing each key and preventing it', async () => {
        const { wrapper, model } = pad();
        for (const digit of ['1', '0', '4', '2']) {
            const event = type(digit);
            expect(event.defaultPrevented).toBe(true);
            await settle();
            expect(keyOf(wrapper.element, digit).dataset.pressed).toBe('');
        }
        expect(model.value).toBe('1042');
        vi.advanceTimersByTime(120);
        await settle();
        expect(keyOf(wrapper.element, '2').dataset.pressed).toBeUndefined();
    });

    it('takes a number pad digit and leaves its End alone', async () => {
        const { model } = pad();
        type('4', { code: 'Numpad4' });
        const end = type('End', { code: 'Numpad1' });
        await settle();
        expect(model.value).toBe('4');
        expect(end.defaultPrevented).toBe(false);
    });

    it('takes the last digit with Backspace and clears with Delete, which flashes nothing', async () => {
        const { wrapper, model } = pad({ modelValue: '1042' });
        type('Backspace');
        await settle();
        expect(model.value).toBe('104');
        expect(keyOf(wrapper.element, 'backspace').dataset.pressed).toBe('');
        vi.advanceTimersByTime(120);
        await settle();
        const del = type('Delete');
        await settle();
        expect(del.defaultPrevented).toBe(true);
        expect(model.value).toBe('');
        expect(wrapper.element.querySelector('[data-pressed]')).toBeNull();
    });

    it('presses OK on Enter at the minimum, and leaves Enter alone below it', async () => {
        const below = pad({ modelValue: '24', minLength: 4 });
        const refused = type('Enter');
        await settle();
        expect(refused.defaultPrevented).toBe(false);
        expect(below.submits).toEqual([]);
        below.model.value = '2468';
        await settle();
        const taken = type('Enter');
        await settle();
        expect(taken.defaultPrevented).toBe(true);
        expect(below.submits).toEqual(['2468']);
        expect(keyOf(below.wrapper.element, 'submit').dataset.pressed).toBe('');
        type('Enter', { repeat: true });
        expect(below.submits).toEqual(['2468']);
    });

    it('submits nothing on Enter with the action slot', async () => {
        const { submits } = pad({ modelValue: '2468' }, { action: () => h('span', 'Start') });
        const enter = type('Enter');
        await settle();
        expect(submits).toEqual([]);
        expect(enter.defaultPrevented).toBe(false);
    });

    it('refuses a digit at maxLength, still flashing its key and preventing it', async () => {
        const { wrapper, model } = pad({ modelValue: '2468', maxLength: 4 });
        const event = type('5');
        await settle();
        expect(event.defaultPrevented).toBe(true);
        expect(model.value).toBe('2468');
        expect(keyOf(wrapper.element, '5').dataset.pressed).toBe('');
    });

    it('leaves a key alone with a modifier held, or already prevented', async () => {
        const { model } = pad();
        for (const init of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }])
            expect(type('7', init).defaultPrevented).toBe(false);
        const first = (event: KeyboardEvent) => event.preventDefault();
        document.body.addEventListener('keydown', first);
        type('7');
        document.body.removeEventListener('keydown', first);
        await settle();
        expect(model.value).toBe('');
    });

    it('leaves a field beside the pad to type its own digit, once', async () => {
        const field = ref('');
        const model = ref('');
        const wrapper = mount(
            defineComponent({
                render: () => [
                    h(Input, {
                        modelValue: field.value,
                        'onUpdate:modelValue': (value: string | number) =>
                            (field.value = String(value)),
                        'aria-label': 'Job number',
                    }),
                    h(NumericKeypad, {
                        modelValue: model.value,
                        'onUpdate:modelValue': (value: string) => (model.value = value),
                    }),
                ],
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        const input = wrapper.get('input').element;
        const event = type('7', {}, input);
        await settle();
        expect(event.defaultPrevented).toBe(false);
        expect(model.value).toBe('');
    });

    it('leaves Enter on a button elsewhere to that button', async () => {
        const { submits } = pad({ modelValue: '2468' });
        const button = document.body.appendChild(document.createElement('button'));
        const event = type('Enter', {}, button);
        await settle();
        expect(event.defaultPrevented).toBe(false);
        expect(submits).toEqual([]);
    });

    it('takes nothing while busy, disabled, or with hardwareKeys off', async () => {
        const busy = pad({ busy: true });
        expect(type('7').defaultPrevented).toBe(false);
        await settle();
        expect(busy.model.value).toBe('');
        busy.wrapper.unmount();
        mounted.splice(0);
        const disabled = pad({ disabled: true });
        expect(type('7').defaultPrevented).toBe(false);
        await settle();
        expect(disabled.model.value).toBe('');
        disabled.wrapper.unmount();
        mounted.splice(0);
        const off = pad({ hardwareKeys: false });
        expect(type('7').defaultPrevented).toBe(false);
        await settle();
        expect(off.model.value).toBe('');
    });

    it('leaves no listener behind when it unmounts', () => {
        const removed = vi.spyOn(window, 'removeEventListener');
        const added = vi.spyOn(window, 'addEventListener');
        const { wrapper } = pad();
        const listener = added.mock.calls.find(([name]) => name === 'keydown')?.[1];
        expect(listener).toBeDefined();
        wrapper.unmount();
        mounted.splice(0);
        expect(removed.mock.calls.some(([name, fn]) => name === 'keydown' && fn === listener)).toBe(
            true,
        );
        expect(type('7').defaultPrevented).toBe(false);
    });

    it('takes a digit typed on a focused key, and leaves Enter there to that key', async () => {
        const { wrapper, model, submits } = pad();
        const five = keyOf(wrapper.element, '5');
        five.focus();
        expect(type('3', {}, five).defaultPrevented).toBe(true);
        await settle();
        expect(model.value).toBe('3');
        const enter = type('Enter', {}, five);
        five.click();
        await settle();
        expect(enter.defaultPrevented).toBe(false);
        expect(model.value).toBe('35');
        expect(submits).toEqual([]);
    });

    it('gives the keys to the pad mounted last, and back when it leaves or turns them off', async () => {
        const first = pad();
        const second = pad();
        type('1');
        await settle();
        expect([first.model.value, second.model.value]).toEqual(['', '1']);
        second.hardwareKeys.value = false;
        await settle();
        type('2');
        await settle();
        expect([first.model.value, second.model.value]).toEqual(['2', '1']);
        second.hardwareKeys.value = true;
        await settle();
        type('3');
        await settle();
        expect([first.model.value, second.model.value]).toEqual(['2', '13']);
        second.wrapper.unmount();
        mounted.splice(mounted.indexOf(second.wrapper), 1);
        type('4');
        await settle();
        expect(first.model.value).toBe('24');
    });

    it('takes nothing behind an open dialog, and takes keys inside one', async () => {
        const outside = pad();
        const open = ref(true);
        const model = ref('');
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(
                        Dialog,
                        { open: open.value, title: 'Open a job' },
                        {
                            default: () =>
                                h(NumericKeypad, {
                                    modelValue: model.value,
                                    'onUpdate:modelValue': (value: string) => (model.value = value),
                                }),
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await flushPromises();
        type('7');
        await settle();
        expect(model.value).toBe('7');
        expect(outside.model.value).toBe('');
        open.value = false;
        await flushPromises();
        vi.runAllTimers();
        await flushPromises();
        type('8');
        await settle();
        expect(outside.model.value).toBe('8');
    });

    it('takes nothing behind a dialog opened over it', async () => {
        // The dialog hides what is beside it (`aria-hidden`) as it opens; it writes no
        // `aria-modal`, so a pad put on the page beside it after it opened is not hidden and is
        // not covered here (`docs/residuals.md`).
        const outside = pad();
        const wrapper = mount(
            defineComponent({
                render: () => h(Dialog, { open: true, title: 'Job summary' }, () => h('p', 'Body')),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await flushPromises();
        expect(outside.wrapper.element.closest('[aria-hidden="true"]')).not.toBeNull();
        const event = type('7');
        await settle();
        expect(event.defaultPrevented).toBe(false);
        expect(outside.model.value).toBe('');
    });

    it('takes nothing while an overlay blocking screen is open elsewhere', async () => {
        const outside = pad();
        const wrapper = mount(BlockingScreen, {
            props: { title: 'Back shortly', mode: 'overlay', open: true },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await flushPromises();
        expect(document.querySelector('[aria-modal="true"]')).not.toBeNull();
        type('7');
        await settle();
        expect(outside.model.value).toBe('');
    });

    it('never handles Escape', () => {
        pad();
        expect(type('Escape').defaultPrevented).toBe(false);
    });
});

describe('NumericKeypad, the claim follows what the pad can do', () => {
    it.each(['disabled', 'busy'])(
        'holds no claim while %s, so the pad before it takes the keys, and claims them after',
        async (state) => {
            const first = pad();
            const flag = ref(true);
            const model = ref('');
            const later = mount(
                defineComponent({
                    render: () =>
                        h(NumericKeypad, {
                            modelValue: model.value,
                            [state]: flag.value,
                            'onUpdate:modelValue': (value: string) => (model.value = value),
                        }),
                }),
                { attachTo: document.body },
            );
            mounted.push(later);
            type('1');
            await settle();
            expect([first.model.value, model.value]).toEqual(['1', '']);
            flag.value = false;
            await settle();
            type('2');
            await settle();
            expect([first.model.value, model.value]).toEqual(['1', '2']);
        },
    );

    it('takes nothing while it is drawn under v-show false or hidden', async () => {
        const shown = ref(false);
        const model = ref('');
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h('div', { style: shown.value ? undefined : { display: 'none' } }, [
                        h(NumericKeypad, {
                            modelValue: model.value,
                            'onUpdate:modelValue': (value: string) => (model.value = value),
                        }),
                    ]),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        expect(type('5').defaultPrevented).toBe(false);
        await settle();
        expect(model.value).toBe('');
        shown.value = true;
        await settle();
        expect(type('5').defaultPrevented).toBe(true);
        await settle();
        expect(model.value).toBe('5');
    });

    it('leaves the keys to the pad before it while it is drawn under v-show false', async () => {
        const first = pad();
        const shown = ref(false);
        const model = ref('');
        const wrapper = mount(
            defineComponent({
                render: () =>
                    withDirectives(
                        h(NumericKeypad, {
                            modelValue: model.value,
                            'onUpdate:modelValue': (value: string) => (model.value = value),
                        }),
                        [[vShow, shown.value]],
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        type('1');
        await settle();
        expect([first.model.value, model.value]).toEqual(['1', '']);
        shown.value = true;
        await settle();
        type('2');
        await settle();
        expect([first.model.value, model.value]).toEqual(['1', '2']);
    });

    it('gives the keys back while it is cached by KeepAlive, and claims them when it returns', async () => {
        const first = pad();
        const shown = ref(true);
        const model = ref('');
        const Cached = defineComponent({
            name: 'CachedPad',
            render: () =>
                h(NumericKeypad, {
                    modelValue: model.value,
                    'onUpdate:modelValue': (value: string) => (model.value = value),
                }),
        });
        const wrapper = mount(
            defineComponent({
                render: () => h(KeepAlive, null, shown.value ? [h(Cached)] : []),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        type('1');
        await settle();
        expect([first.model.value, model.value]).toEqual(['', '1']);
        shown.value = false;
        await settle();
        type('2');
        await settle();
        expect([first.model.value, model.value]).toEqual(['2', '1']);
        shown.value = true;
        await settle();
        type('3');
        await settle();
        expect([first.model.value, model.value]).toEqual(['2', '13']);
    });
});
