import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick, ref } from 'vue';
import { cn } from '../../lib/cn';
import { Button, buttonVariants } from '../button';
import { reasonButtonClass } from '../button/busy';
import NumericKeypad from './NumericKeypad.vue';
import {
    NUMERIC_KEYPAD,
    NUMERIC_KEYPAD_KEY,
    NUMERIC_KEYPAD_PRESSED,
    NUMERIC_KEYPAD_SUBMIT,
} from './numericKeypadClasses';

// A mechanic signs in at the workshop bench with a four-digit PIN; the bench screen opens repair
// job #1042.

const ORDER = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'backspace', '0', 'submit'];

const mounted: VueWrapper[] = [];
beforeEach(() => {
    // The timers only: Vue drops an event its listener's own clock says came before the listener,
    // and a frozen clock says that of every event after the first listener on it.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});
afterEach(() => {
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    document.body.innerHTML = '';
    vi.useRealTimers();
});

/** Mounts a pad whose model follows its own updates, as `v-model` does. */
function make(
    props: Record<string, unknown> = {},
    attrs: Record<string, unknown> = {},
    slots: Record<string, unknown> = {},
) {
    const wrapper = mount(NumericKeypad, {
        props: {
            modelValue: '',
            'onUpdate:modelValue': (value: string) => wrapper.setProps({ modelValue: value }),
            ...props,
        },
        attrs,
        slots: slots as never,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const key = (wrapper: VueWrapper, name: string) =>
    wrapper.get<HTMLButtonElement>(`[data-slot="numeric-keypad-key"][data-key="${name}"]`);

async function press(wrapper: VueWrapper, ...names: string[]): Promise<void> {
    for (const name of names) await key(wrapper, name).trigger('click');
}

const values = (wrapper: VueWrapper): string[] =>
    (wrapper.emitted('update:modelValue') ?? []).map(([value]) => value as string);

const tokens = (classes: string): string[] => classes.split(/\s+/).filter(Boolean);

describe('NumericKeypad, the grid', () => {
    it('renders twelve keys in the drawn order, in a named group read left to right', () => {
        const wrapper = make();
        const group = wrapper.get('[data-slot="numeric-keypad"]');
        expect(group.attributes('role')).toBe('group');
        expect(group.attributes('aria-label')).toBe('Number pad');
        expect(group.attributes('dir')).toBe('ltr');
        const keys = wrapper.findAll('[data-slot="numeric-keypad-key"]');
        expect(keys.map((k) => k.attributes('data-key'))).toEqual(ORDER);
        for (const k of keys) {
            expect(k.element.tagName).toBe('BUTTON');
            expect(k.attributes('type')).toBe('button');
        }
        expect(keys.slice(0, 9).map((k) => k.text())).toEqual(ORDER.slice(0, 9));
        expect(key(wrapper, '0').text()).toBe('0');
    });

    it("is named by the caller's aria-labelledby, or the caller's aria-label wins", () => {
        const labelled = make({}, { 'aria-labelledby': 'job-number-label' });
        const group = labelled.get('[data-slot="numeric-keypad"]');
        expect(group.attributes('aria-labelledby')).toBe('job-number-label');
        expect(group.attributes('aria-label')).toBeUndefined();
        const named = make({}, { 'aria-label': 'Job number pad' });
        expect(named.get('[data-slot="numeric-keypad"]').attributes('aria-label')).toBe(
            'Job number pad',
        );
    });

    it("puts the caller's class on the group, merged over its own width", () => {
        const wrapper = make({ class: 'w-80' });
        const classes = wrapper.get('[data-slot="numeric-keypad"]').classes();
        expect(classes).toContain('w-80');
        expect(classes).not.toContain('w-fit');
        expect(make().get('[data-slot="numeric-keypad"]').classes()).toEqual(
            tokens(NUMERIC_KEYPAD),
        );
    });

    it("draws a digit as the outline button and OK as the default one, under the pad's own classes", () => {
        const wrapper = make({ modelValue: '1' });
        expect(key(wrapper, '7').classes()).toEqual(
            tokens(
                cn(
                    buttonVariants({ variant: 'outline' }),
                    NUMERIC_KEYPAD_KEY,
                    NUMERIC_KEYPAD_PRESSED,
                ),
            ),
        );
        expect(key(wrapper, 'submit').classes()).toEqual(
            tokens(
                cn(
                    buttonVariants({ variant: 'default' }),
                    NUMERIC_KEYPAD_KEY,
                    NUMERIC_KEYPAD_SUBMIT,
                    NUMERIC_KEYPAD_PRESSED,
                ),
            ),
        );
    });
});

describe('NumericKeypad, the value', () => {
    it('appends each digit pressed', async () => {
        const wrapper = make();
        await press(wrapper, '1', '0', '4', '2');
        expect(values(wrapper)).toEqual(['1', '10', '104', '1042']);
    });

    it('takes the last digit with backspace, and does nothing on an empty value', async () => {
        const wrapper = make({ modelValue: '1042' });
        await press(wrapper, 'backspace');
        expect(values(wrapper)).toEqual(['104']);
        const empty = make();
        await press(empty, 'backspace');
        expect(empty.emitted('update:modelValue')).toBeUndefined();
        expect(key(empty, 'backspace').attributes('aria-label')).toBe('Delete last digit');
        expect(key(empty, 'backspace').get('svg').attributes('aria-hidden')).toBe('true');
    });

    it('refuses a digit past maxLength, and the key still flashes', async () => {
        const wrapper = make({ modelValue: '2468', maxLength: 4 });
        const five = key(wrapper, '5');
        await five.trigger('pointerdown', { button: 0 });
        expect(five.attributes('data-pressed')).toBe('');
        await five.trigger('click');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('leaves a longer value from outside alone, and backspace shortens it', async () => {
        const wrapper = make({ modelValue: '12345', maxLength: 4 });
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        await press(wrapper, '6');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        await press(wrapper, 'backspace');
        expect(values(wrapper)).toEqual(['1234']);
    });
});

describe('NumericKeypad, OK', () => {
    it('is unavailable below minLength: described by the minimum, faded, focusable, refusing', async () => {
        const wrapper = make({ modelValue: '24', minLength: 4 });
        const ok = key(wrapper, 'submit');
        expect(ok.attributes('aria-disabled')).toBe('true');
        expect(ok.attributes('data-disabled-reason')).toBe('');
        expect(ok.attributes('disabled')).toBeUndefined();
        const reason = wrapper.get('[data-slot="numeric-keypad-reason"]');
        expect(ok.attributes('aria-describedby')).toBe(reason.attributes('id'));
        expect(reason.attributes('hidden')).toBeDefined();
        expect(reason.text()).toBe('Minimum number of digits: 4');
        for (const token of tokens(reasonButtonClass('default')))
            expect(ok.classes()).toContain(token);
        await ok.trigger('click');
        await ok.trigger('keydown', { key: 'Enter' });
        expect(wrapper.emitted('submit')).toBeUndefined();
        ok.element.focus();
        expect(document.activeElement).toBe(ok.element);
        await ok.trigger('keydown', { key: 'ArrowUp' });
        expect(document.activeElement).toBe(key(wrapper, '9').element);
    });

    it('emits submit with the value at the minimum, under its own word or the caller’s', async () => {
        const wrapper = make({ modelValue: '2468', minLength: 4 });
        const ok = key(wrapper, 'submit');
        expect(ok.attributes('aria-disabled')).toBeUndefined();
        expect(ok.text()).toBe('OK');
        await ok.trigger('click');
        expect(wrapper.emitted('submit')).toEqual([['2468']]);
        const named = make({ modelValue: '2468', labels: { numericKeypadSubmit: 'Sign in' } });
        expect(key(named, 'submit').text()).toBe('Sign in');
    });

    it('is available at one digit by default', async () => {
        const wrapper = make({ modelValue: '3' });
        await press(wrapper, 'submit');
        expect(wrapper.emitted('submit')).toEqual([['3']]);
        expect(key(make(), 'submit').attributes('aria-disabled')).toBe('true');
    });
});

describe('NumericKeypad, the press', () => {
    it('keeps a tapped key pressed for at least 120ms', async () => {
        const wrapper = make();
        const seven = key(wrapper, '7');
        await seven.trigger('pointerdown', { button: 0 });
        expect(seven.attributes('data-pressed')).toBe('');
        vi.advanceTimersByTime(50);
        await seven.trigger('pointerup');
        expect(seven.attributes('data-pressed')).toBe('');
        vi.advanceTimersByTime(69);
        await nextTick();
        expect(seven.attributes('data-pressed')).toBe('');
        vi.advanceTimersByTime(1);
        await nextTick();
        expect(seven.attributes('data-pressed')).toBeUndefined();
    });

    it('clears on a cancelled pointer the same way, and ignores a secondary button', async () => {
        const wrapper = make();
        const seven = key(wrapper, '7');
        await seven.trigger('pointerdown', { button: 0 });
        await seven.trigger('pointercancel');
        vi.advanceTimersByTime(120);
        await nextTick();
        expect(seven.attributes('data-pressed')).toBeUndefined();
        await seven.trigger('pointerdown', { button: 2 });
        expect(seven.attributes('data-pressed')).toBeUndefined();
    });

    it('presses the focused key under Enter, and a held Enter presses once', async () => {
        const wrapper = make();
        const five = key(wrapper, '5');
        await five.trigger('keydown', { key: 'Enter' });
        expect(five.attributes('data-pressed')).toBe('');
        await five.trigger('keyup', { key: 'Enter' });
        vi.advanceTimersByTime(120);
        await nextTick();
        expect(five.attributes('data-pressed')).toBeUndefined();
        const held = new KeyboardEvent('keydown', {
            key: 'Enter',
            repeat: true,
            bubbles: true,
            cancelable: true,
        });
        five.element.dispatchEvent(held);
        expect(held.defaultPrevented).toBe(true);
    });
});

describe('NumericKeypad, busy', () => {
    it('keeps every key focusable at full strength and refuses every press', async () => {
        const wrapper = make({ modelValue: '2468', minLength: 4, busy: true });
        expect(wrapper.get('[data-slot="numeric-keypad"]').attributes('aria-busy')).toBe('true');
        for (const name of ORDER) {
            const k = key(wrapper, name);
            expect(k.attributes('aria-disabled')).toBe('true');
            expect(k.attributes('disabled')).toBeUndefined();
            expect(k.classes()).not.toContain('opacity-50');
            await k.trigger('pointerdown', { button: 0 });
            await k.trigger('click');
            await k.trigger('keydown', { key: 'Enter' });
            await k.trigger('keydown', { key: ' ' });
            expect(k.attributes('data-pressed')).toBeUndefined();
        }
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(wrapper.emitted('submit')).toBeUndefined();
        const ok = key(wrapper, 'submit');
        expect(ok.attributes('aria-busy')).toBe('true');
        const spinner = ok.get('[data-slot="spinner"]');
        expect(ok.element.firstElementChild).toBe(spinner.element);
        expect(ok.text()).toBe('OK');
    });
});

describe('NumericKeypad, disabled', () => {
    it('disables every key natively, out of the tab order, and wins over busy', async () => {
        const wrapper = make({ modelValue: '2468', disabled: true, busy: true });
        expect(wrapper.get('[data-slot="numeric-keypad"]').attributes('aria-busy')).toBeUndefined();
        for (const name of ORDER) {
            const k = key(wrapper, name);
            expect(k.attributes('disabled')).toBeDefined();
            expect(k.attributes('tabindex')).toBe('-1');
            expect(k.attributes('aria-disabled')).toBeUndefined();
            k.element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        }
        expect(wrapper.find('[data-slot="spinner"]').exists()).toBe(false);
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(wrapper.emitted('submit')).toBeUndefined();
    });
});

describe('NumericKeypad, the tab stop and the arrows', () => {
    it('keeps one key in the tab order, the one focused last', async () => {
        const wrapper = make({ modelValue: '1' });
        const stops = () =>
            wrapper
                .findAll('[data-slot="numeric-keypad-key"]')
                .filter((k) => k.attributes('tabindex') === '0')
                .map((k) => k.attributes('data-key'));
        expect(stops()).toEqual(['1']);
        await key(wrapper, '8').trigger('focus');
        expect(stops()).toEqual(['8']);
    });

    it('moves in the drawn grid and clamps at its edges', async () => {
        const wrapper = make({ modelValue: '1' });
        const go = async (from: string, init: KeyboardEventInit) => {
            const k = key(wrapper, from);
            k.element.focus();
            const event = new KeyboardEvent('keydown', {
                bubbles: true,
                cancelable: true,
                ...init,
            });
            k.element.dispatchEvent(event);
            await nextTick();
            return {
                at: (document.activeElement as HTMLElement).dataset.key,
                prevented: event.defaultPrevented,
            };
        };
        expect(await go('8', { key: 'ArrowRight' })).toEqual({ at: '9', prevented: true });
        expect(await go('9', { key: 'ArrowRight' })).toEqual({ at: '9', prevented: true });
        expect(await go('9', { key: 'ArrowDown' })).toEqual({ at: 'submit', prevented: true });
        expect(await go('submit', { key: 'ArrowDown' })).toEqual({ at: 'submit', prevented: true });
        expect(await go('2', { key: 'ArrowUp' })).toEqual({ at: '2', prevented: true });
        expect(await go('backspace', { key: 'ArrowLeft' })).toEqual({
            at: 'backspace',
            prevented: true,
        });
        expect(await go('6', { key: 'Home' })).toEqual({ at: '4', prevented: true });
        expect(await go('4', { key: 'End' })).toEqual({ at: '6', prevented: true });
        expect(await go('5', { key: 'Home', ctrlKey: true })).toEqual({ at: '1', prevented: true });
        expect(await go('5', { key: 'End', ctrlKey: true })).toEqual({
            at: 'submit',
            prevented: true,
        });
        expect(await go('8', { key: 'ArrowRight', altKey: true })).toEqual({
            at: '8',
            prevented: false,
        });
        const stop = wrapper
            .findAll('[data-slot="numeric-keypad-key"]')
            .filter((k) => k.attributes('tabindex') === '0');
        expect(stop.map((k) => k.attributes('data-key'))).toEqual(['8']);
    });
});

describe('NumericKeypad, the action slot', () => {
    it("draws the caller's control in OK's cell and skips it in the arrows", async () => {
        const seen: { value: string; ready: boolean }[] = [];
        const wrapper = make(
            { modelValue: '1', minLength: 2 },
            {},
            {
                action: (scope: { value: string; ready: boolean }) => {
                    seen.push({ ...scope });
                    return h(Button, null, () => 'Start');
                },
            },
        );
        const cell = wrapper.get('[data-slot="numeric-keypad-action"]');
        expect(cell.text()).toBe('Start');
        expect(wrapper.find('[data-key="submit"]').exists()).toBe(false);
        expect(seen.at(-1)).toEqual({ value: '1', ready: false });
        await press(wrapper, '0');
        expect(seen.at(-1)).toEqual({ value: '10', ready: true });
        const go = async (from: string, init: KeyboardEventInit) => {
            key(wrapper, from).element.focus();
            key(wrapper, from).element.dispatchEvent(
                new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }),
            );
            await nextTick();
            return (document.activeElement as HTMLElement).dataset.key;
        };
        expect(await go('0', { key: 'ArrowRight' })).toBe('0');
        expect(await go('9', { key: 'ArrowDown' })).toBe('9');
        expect(await go('5', { key: 'End', ctrlKey: true })).toBe('0');
        expect(wrapper.emitted('submit')).toBeUndefined();
    });
});

describe('NumericKeypad, the announcement', () => {
    it('says nothing at mount and the count after each change, never a digit', async () => {
        const model = ref('');
        const wrapper = mount(
            {
                render: () =>
                    h(NumericKeypad, {
                        modelValue: model.value,
                        'onUpdate:modelValue': (value: string) => (model.value = value),
                    }),
            },
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        const status = wrapper.get('[data-slot="numeric-keypad-status"]');
        expect(status.attributes('role')).toBe('status');
        expect(status.text()).toBe('');
        await key(wrapper, '7').trigger('click');
        expect(status.text()).toBe('Digits entered: 1');
        model.value = '';
        await nextTick();
        expect(status.text()).toBe('Digits entered: 0');
    });
});

describe('NumericKeypad, focus()', () => {
    it('focuses the tab stop, and does nothing while disabled', async () => {
        const wrapper = make();
        (wrapper.vm as unknown as { focus(): void }).focus();
        expect(document.activeElement).toBe(key(wrapper, '1').element);
        const off = make({ disabled: true });
        (document.activeElement as HTMLElement).blur();
        expect(() => (off.vm as unknown as { focus(): void }).focus()).not.toThrow();
        expect(document.activeElement).toBe(document.body);
    });

    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('does not take a role or a direction, which the group writes itself', () => {
        // @ts-expect-error — the group's role is its own
        const role: InstanceType<typeof NumericKeypad>['$props'] = { role: 'list' };
        // @ts-expect-error — the grid is never mirrored
        const dir: InstanceType<typeof NumericKeypad>['$props'] = { dir: 'rtl' };
        expect([role, dir]).toHaveLength(2);
    });
});

describe('NumericKeypad, a press whose keyup goes elsewhere', () => {
    it('lets a key go when it loses the focus, as when submit moves the focus on', async () => {
        const wrapper = make({ modelValue: '1042' });
        const ok = key(wrapper, 'submit');
        ok.element.focus();
        await ok.trigger('keydown', { key: 'Enter' });
        expect(ok.attributes('data-pressed')).toBe('');
        // The caller moves the focus in its submit handler; the keyup lands on the new focus.
        await ok.trigger('blur');
        vi.advanceTimersByTime(120);
        await nextTick();
        expect(ok.attributes('data-pressed')).toBeUndefined();
    });

    it('lets a key go when it loses its pointer capture', async () => {
        const wrapper = make();
        const seven = key(wrapper, '7');
        await seven.trigger('pointerdown', { button: 0 });
        await seven.trigger('lostpointercapture');
        vi.advanceTimersByTime(120);
        await nextTick();
        expect(seven.attributes('data-pressed')).toBeUndefined();
    });

    it.each(['disabled', 'busy'])(
        'lets every key go at once when the pad turns %s, and keeps it let go after',
        async (state) => {
            const wrapper = make({ modelValue: '1042' });
            const ok = key(wrapper, 'submit');
            await ok.trigger('keydown', { key: 'Enter' });
            expect(ok.attributes('data-pressed')).toBe('');
            await wrapper.setProps({ [state]: true });
            expect(ok.attributes('data-pressed')).toBeUndefined();
            await wrapper.setProps({ [state]: false });
            vi.advanceTimersByTime(500);
            await nextTick();
            expect(ok.attributes('data-pressed')).toBeUndefined();
        },
    );
});

describe('NumericKeypad, what arrives after mount', () => {
    it('draws an action slot that appears later, and drops OK for it', async () => {
        const show = ref(false);
        const wrapper = mount(
            {
                render: () =>
                    h(
                        NumericKeypad,
                        { modelValue: '1' },
                        show.value ? { action: () => h(Button, null, () => 'Start') } : {},
                    ),
            },
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        expect(wrapper.find('[data-key="submit"]').exists()).toBe(true);
        show.value = true;
        await nextTick();
        expect(wrapper.find('[data-slot="numeric-keypad-action"]').text()).toBe('Start');
        expect(wrapper.find('[data-key="submit"]').exists()).toBe(false);
        show.value = false;
        await nextTick();
        expect(wrapper.find('[data-key="submit"]').exists()).toBe(true);
    });

    it('binds an attribute given after mount, and takes its name over the contract’s', async () => {
        const named = ref<string | undefined>(undefined);
        const wrapper = mount(
            {
                render: () =>
                    // Absent at mount, not present and undefined: the usual pad is given none.
                    h(NumericKeypad, {
                        modelValue: '',
                        ...(named.value === undefined
                            ? {}
                            : { 'aria-labelledby': named.value, 'data-bench': named.value }),
                    }),
            },
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        const group = () => wrapper.get('[data-slot="numeric-keypad"]');
        expect(group().attributes('aria-label')).toBe('Number pad');
        named.value = 'pin-label';
        await nextTick();
        expect(group().attributes('aria-labelledby')).toBe('pin-label');
        expect(group().attributes('data-bench')).toBe('pin-label');
        expect(group().attributes('aria-label')).toBeUndefined();
    });
});
