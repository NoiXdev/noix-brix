import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import * as barrel from '../../index';
import TimePicker from './TimePicker.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** Mounted to the document (the panel is portalled to <body>), with v-model wired back. */
function mountPicker(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    // Unset while `mount` runs: a model with seconds is shortened during setup, before the
    // wrapper exists, and there is nothing to hand the short form back to yet.
    const held: { wrapper?: VueWrapper } = {};
    const mountedWrapper: VueWrapper = mount(TimePicker, {
        props: {
            modelValue: '',
            ...props,
            'onUpdate:modelValue': (value: string) => held.wrapper?.setProps({ modelValue: value }),
        },
        attrs,
        attachTo: document.body,
    });
    held.wrapper = mountedWrapper;
    mounted.push(mountedWrapper);
    return mountedWrapper;
}

const input = (wrapper: VueWrapper) => wrapper.get('input');
const trigger = () => document.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
const panel = () => document.querySelector<HTMLElement>('[data-slot="popover-panel"]');
const column = (name: 'hour' | 'minute') =>
    [...document.querySelectorAll<HTMLElement>('[role="listbox"]')][name === 'hour' ? 0 : 1]!;
const options = (name: 'hour' | 'minute') => [
    ...column(name).querySelectorAll<HTMLElement>('[role="option"]'),
];
const optionText = (name: 'hour' | 'minute') => options(name).map((o) => o.textContent?.trim());
const selected = (name: 'hour' | 'minute') =>
    options(name)
        .filter((o) => o.getAttribute('aria-selected') === 'true')
        .map((o) => o.textContent?.trim());
const option = (name: 'hour' | 'minute', text: string) =>
    options(name).find((o) => o.textContent?.trim() === text)!;

async function open() {
    trigger().click();
    await flushPromises();
}

/** What the accessibility tree calls this element: its `aria-labelledby` text, else `aria-label`. */
function nameOf(el: HTMLElement): string | null {
    const ids = el.getAttribute('aria-labelledby');
    if (ids) {
        return ids
            .split(' ')
            .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
            .join(' ');
    }
    return el.getAttribute('aria-label');
}

const key = (el: Element, name: string) =>
    el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));

// Returns false when the keydown was cancelled, which is how the engine's focus loop answers Tab.
const tab = (el: Element, shiftKey: boolean) =>
    el.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true }),
    );

describe('TimePicker', () => {
    describe('the field', () => {
        it('shows the model as hh:mm, shortening one that carries seconds', () => {
            expect(input(mountPicker({ modelValue: '09:30' })).element.value).toBe('09:30');
            expect(input(mountPicker({ modelValue: '09:30:00' })).element.value).toBe('09:30');
        });

        it('is a text field with the numeric keyboard, and names its label', () => {
            const wrapper = mountPicker({ label: 'Start time' });
            expect(input(wrapper).attributes('type')).toBe('text');
            expect(input(wrapper).attributes('inputmode')).toBe('numeric');
            const label = wrapper.get('label');
            expect(label.text()).toContain('Start time');
            expect(label.attributes('for')).toBe(input(wrapper).attributes('id'));
        });

        it('commits a whole time as it is typed', async () => {
            const wrapper = mountPicker({ modelValue: '' });
            await input(wrapper).setValue('14:45');
            expect(wrapper.emitted('update:modelValue')).toEqual([['14:45']]);

            await input(wrapper).setValue('9:30');
            expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['09:30']);
        });

        it('does not commit while the text is not yet a whole time', async () => {
            const wrapper = mountPicker({ modelValue: '09:30' });
            for (const partial of ['1', '14', '14:', '14:4', '25:00', 'abc']) {
                await input(wrapper).setValue(partial);
            }
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            // The text stays what was typed: the field is not rewritten under the fingers.
            expect(input(wrapper).element.value).toBe('abc');
        });

        it('puts the last committed time back when the field is left unfinished', async () => {
            const wrapper = mountPicker({ modelValue: '09:30' });
            await input(wrapper).setValue('14:');
            await input(wrapper).trigger('blur');
            expect(input(wrapper).element.value).toBe('09:30');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it.each([
            ['1430', '14:30'],
            ['1000', '10:00'],
            ['1230', '12:30'],
            ['2015', '20:15'],
            ['0930', '09:30'],
        ])(
            'reads %s digit by digit and ends on %s, committing only at the fourth',
            async (digits, shown) => {
                const wrapper = mountPicker({ modelValue: '' });
                for (let n = 1; n <= digits.length; n += 1) {
                    await input(wrapper).setValue(digits.slice(0, n));
                    if (n < 4) {
                        // Not a commit, and not a rewrite: `143` must not become `01:43` under the fingers.
                        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
                        expect(input(wrapper).element.value).toBe(digits.slice(0, n));
                    }
                }
                expect(wrapper.emitted('update:modelValue')).toEqual([[shown]]);
                expect(input(wrapper).element.value).toBe(shown);
                await input(wrapper).trigger('blur');
                expect(input(wrapper).element.value).toBe(shown);
                expect(wrapper.emitted('update:modelValue')).toEqual([[shown]]);
            },
        );

        it('reads three digits on blur, and on Enter, and not before', async () => {
            const wrapper = mountPicker({ modelValue: '' });
            for (const prefix of ['9', '93', '930']) {
                await input(wrapper).setValue(prefix);
            }
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            await input(wrapper).trigger('blur');
            expect(wrapper.emitted('update:modelValue')).toEqual([['09:30']]);
            expect(input(wrapper).element.value).toBe('09:30');

            await wrapper.setProps({ modelValue: '' });
            await input(wrapper).setValue('143');
            expect(wrapper.emitted('update:modelValue')).toHaveLength(1);
            await input(wrapper).trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['01:43']);
            expect(input(wrapper).element.value).toBe('01:43');
        });

        it('treats an empty value as empty rather than as midnight', async () => {
            const wrapper = mountPicker({ modelValue: '', placeholder: 'hh:mm' });
            expect(input(wrapper).element.value).toBe('');
            expect(input(wrapper).attributes('placeholder')).toBe('hh:mm');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();

            await open();
            expect(selected('hour')).toEqual([]);
            expect(selected('minute')).toEqual([]);
        });

        it('empties the model when the text is cleared', async () => {
            const wrapper = mountPicker({ modelValue: '09:30' });
            await input(wrapper).setValue('');
            expect(wrapper.emitted('update:modelValue')).toEqual([['']]);
        });

        it('follows the model when the parent replaces it', async () => {
            const wrapper = mountPicker({ modelValue: '09:30' });
            await wrapper.setProps({ modelValue: '17:00' });
            expect(input(wrapper).element.value).toBe('17:00');
        });

        it('shortens a model that carries seconds, once, so the form never holds the long one', () => {
            const long = mountPicker({ modelValue: '09:30:00' });
            expect(long.emitted('update:modelValue')).toEqual([['09:30']]);
            const short = mountPicker({ modelValue: '09:30' });
            expect(short.emitted('update:modelValue')).toBeUndefined();
            const empty = mountPicker({ modelValue: '' });
            expect(empty.emitted('update:modelValue')).toBeUndefined();
        });

        it('passes required, disabled and the caller attributes to the input', () => {
            const wrapper = mountPicker(
                { required: true, disabled: true },
                { id: 'start', name: 'start', 'data-testid': 'start-time' },
            );
            expect(input(wrapper).attributes('required')).toBeDefined();
            expect(input(wrapper).attributes('disabled')).toBeDefined();
            expect(input(wrapper).attributes('id')).toBe('start');
            expect(input(wrapper).attributes('name')).toBe('start');
            expect(input(wrapper).attributes('data-testid')).toBe('start-time');
        });

        it('says what is wrong, and ties the hint and the error to the input', () => {
            const wrapper = mountPicker({ error: 'Must be in opening hours', hint: 'Local time' });
            expect(input(wrapper).attributes('aria-invalid')).toBe('true');
            const alert = wrapper.get('[role="alert"]');
            expect(alert.text()).toBe('Must be in opening hours');
            const described = input(wrapper).attributes('aria-describedby')!.split(' ');
            expect(described).toContain(alert.attributes('id'));
            expect(described).toContain(
                wrapper.get('[data-testid="time-picker-hint"]').attributes('id'),
            );
        });

        it('has no aria-invalid and no alert without an error', () => {
            const wrapper = mountPicker({ hint: 'Local time' });
            expect(input(wrapper).attributes('aria-invalid')).toBeUndefined();
            expect(wrapper.find('[role="alert"]').exists()).toBe(false);
        });
    });

    describe('what the page reaches it by', () => {
        it('is exported from the root barrel, because it carries no optional peer', () => {
            expect(barrel.TimePicker).toBe(TimePicker);
        });

        it('carries the form-field, label and input slots the page density settings address', () => {
            const wrapper = mountPicker({ label: 'Start time' });
            expect(wrapper.attributes('data-slot')).toBe('form-field');
            expect(wrapper.get('label').attributes('data-slot')).toBe('label');
            // The box the input sits in, trigger included, is what a density setting sizes.
            const box = wrapper.get('[data-slot="input"]');
            expect(box.find('input').exists()).toBe(true);
            expect(box.find('button').exists()).toBe(true);
        });

        it('marks a required field in the label, hidden from the accessibility tree', () => {
            const wrapper = mountPicker({ label: 'Start time', required: true });
            const marker = wrapper.get('label span');
            expect(marker.text()).toBe('*');
            expect(marker.attributes('aria-hidden')).toBe('true');
        });
    });

    describe('the trigger and the panel', () => {
        it('lets the clock glyph be replaced through the clock-icon slot', () => {
            const wrapper = mount(TimePicker, {
                props: { modelValue: '' },
                slots: { 'clock-icon': '<b data-testid="mine">c</b>' },
            });
            mounted.push(wrapper);
            const button = wrapper.get('button[aria-expanded]');
            expect(button.find('[data-testid="mine"]').exists()).toBe(true);
            expect(button.find('svg').exists()).toBe(false);
            // And without the slot the drawn glyph is there: an emptied fallback fails here.
            const plain = mount(TimePicker, { props: { modelValue: '' } });
            mounted.push(plain);
            expect(plain.get('button[aria-expanded]').find('svg').exists()).toBe(true);
        });

        it('centres the minute column on a stored minute a fine raster puts out of sight', async () => {
            // jsdom has no layout, so the measures the centring reads are given: 30px cells, a 176px
            // window. WHAT THIS DOES NOT PROVE: with the measures stubbed they are available at once,
            // so this cannot tell a first opening from a later one, or a list that mounts late from
            // one that is there. That was checked in a browser, on a fresh load.
            const defs: [string, PropertyDescriptor][] = [
                [
                    'offsetTop',
                    {
                        get() {
                            return (this as HTMLElement).dataset.value
                                ? Number((this as HTMLElement).dataset.value) * 30
                                : 0;
                        },
                    },
                ],
                [
                    'clientHeight',
                    {
                        get() {
                            return (this as HTMLElement).getAttribute('role') === 'listbox'
                                ? 176
                                : 30;
                        },
                    },
                ],
            ];
            // What jsdom defined is put back afterwards, not deleted: later tests read it too.
            const originals = defs.map(
                ([name]) =>
                    [name, Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)] as const,
            );
            defs.forEach(([name, desc]) =>
                Object.defineProperty(HTMLElement.prototype, name, { ...desc, configurable: true }),
            );
            try {
                mountPicker({ modelValue: '09:50', minuteStep: 5 });
                await open();
                await flushPromises();
                // Minute 50 is the eleventh entry (index 10); centring it asks for a scroll.
                expect(column('minute').scrollTop).not.toBe(0);
            } finally {
                originals.forEach(([name, original]) => {
                    if (original) {
                        Object.defineProperty(HTMLElement.prototype, name, original);
                    } else {
                        delete (HTMLElement.prototype as never)[name];
                    }
                });
            }
        });

        it('positions both columns, so the open-time centring measures from the list', async () => {
            mountPicker({ modelValue: '09:30' });
            await open();
            expect(column('hour').classList.contains('relative')).toBe(true);
            expect(column('minute').classList.contains('relative')).toBe(true);
        });

        it("hands a consumer aria-expanded, aria-controls and data-state to the input, and keeps the button's own", async () => {
            const wrapper = mountPicker(
                {},
                { 'aria-expanded': 'true', 'aria-controls': 'mine', 'data-state': 'open' },
            );
            // They land on the input like every other attribute and never reach the button.
            expect(input(wrapper).attributes('aria-expanded')).toBe('true');
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().hasAttribute('aria-controls')).toBe(false);
            expect(trigger().getAttribute('data-state')).toBe('closed');
            await open();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(trigger().getAttribute('aria-controls')).toBe(panel()?.id);
            expect(trigger().getAttribute('data-state')).toBe('open');
            expect(input(wrapper).attributes('aria-expanded')).toBe('true');
        });

        it('is named for what it does, and that name is the panel’s name', async () => {
            mountPicker();
            expect(trigger().getAttribute('aria-label')).toBe('Choose a time');
            expect(trigger().getAttribute('aria-expanded')).toBe('false');

            await open();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(panel()?.getAttribute('role')).toBe('dialog');
            expect(panel()?.getAttribute('aria-labelledby')).toBe(trigger().id);
            expect(trigger().id).not.toBe('');
        });

        it('opens inward, its right edge held to the trigger’s, so it does not hang off the field', async () => {
            mountPicker();
            await open();
            expect(panel()?.getAttribute('data-align')).toBe('end');
        });

        it('stays shut when disabled, whatever drives the trigger', async () => {
            mountPicker({ disabled: true });
            expect(trigger().disabled).toBe(true);
            // A native disabled button swallows the click by itself, which would pass this test
            // with the shell never told. Enabling the element leaves only the shell to refuse.
            trigger().disabled = false;
            await open();
            expect(panel()).toBeNull();
        });

        it('names the trigger, and so the panel, after its field as well as the action', async () => {
            mountPicker({ label: 'Start time' });
            mountPicker({ label: 'End time' });
            const [start, end] = [
                ...document.querySelectorAll<HTMLButtonElement>('button[aria-expanded]'),
            ];
            expect(start!.getAttribute('aria-label')).toBe('Choose a time, Start time');
            expect(end!.getAttribute('aria-label')).toBe('Choose a time, End time');
            expect(start!.getAttribute('aria-label')).not.toBe(end!.getAttribute('aria-label'));

            start!.click();
            await flushPromises();
            expect(panel()?.getAttribute('aria-labelledby')).toBe(start!.id);
        });

        it('keeps a bare action name where there is no label', () => {
            mountPicker();
            expect(trigger().getAttribute('aria-label')).toBe('Choose a time');
        });

        it('keeps the contract’s wording for a member `labels` names as undefined', async () => {
            mountPicker({ labels: { timePickerHour: undefined, timePickerChoose: undefined } });
            expect(trigger().getAttribute('aria-label')).toBe('Choose a time');
            await open();
            expect(nameOf(column('hour'))).toBe('Hour');
        });

        it('names the two columns from the contract, and lets `labels` replace them', async () => {
            mountPicker();
            await open();
            expect(nameOf(column('hour'))).toBe('Hour');
            expect(nameOf(column('minute'))).toBe('Minute');
            mounted.splice(0).forEach((wrapper) => wrapper.unmount());
            document.body.innerHTML = '';

            mountPicker({ labels: { timePickerHour: 'Stunde', timePickerChoose: 'Zeit' } });
            expect(trigger().getAttribute('aria-label')).toBe('Zeit');
            await open();
            expect(nameOf(column('hour'))).toBe('Stunde');
            // A member `labels` leaves out keeps the contract's wording.
            expect(nameOf(column('minute'))).toBe('Minute');
        });

        it('takes its wording from a provider above it', async () => {
            const host = defineComponent({
                setup() {
                    provideUiLabels({ timePickerChoose: 'Uhrzeit wählen' });
                    return () => h(TimePicker, { modelValue: '' });
                },
            });
            mounted.push(mount(host, { attachTo: document.body }));
            expect(trigger().getAttribute('aria-label')).toBe('Uhrzeit wählen');
        });

        it('lists the twenty-four hours and, by default, the quarter hours', async () => {
            mountPicker();
            await open();
            expect(options('hour')).toHaveLength(24);
            expect(optionText('minute')).toEqual(['00', '15', '30', '45']);
        });

        it('takes its minute raster from `minuteStep`', async () => {
            mountPicker({ minuteStep: 5 });
            await open();
            expect(options('minute')).toHaveLength(12);
        });

        it('picks an hour and a minute from the two columns, and stays open for the second', async () => {
            const wrapper = mountPicker({ modelValue: '09:30' });
            await open();

            option('hour', '14').click();
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['14:30']);

            option('minute', '45').click();
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['14:45']);
            expect(input(wrapper).element.value).toBe('14:45');
            expect(panel()).not.toBeNull();
        });

        it('completes an empty field with 00 for the half not picked yet', async () => {
            const wrapper = mountPicker({ modelValue: '' });
            await open();
            option('hour', '08').click();
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')).toEqual([['08:00']]);
        });

        it('marks the hour and the minute in force with aria-selected, and only those', async () => {
            mountPicker({ modelValue: '09:30' });
            await open();
            expect(selected('hour')).toEqual(['09']);
            expect(selected('minute')).toEqual(['30']);
            expect(option('hour', '10').getAttribute('aria-selected')).toBe('false');
        });

        it('keeps an off-raster minute selectable by showing it as chosen', async () => {
            const wrapper = mountPicker({ modelValue: '09:07' });
            await open();
            // In its place in the column, not at the end, and the raster is otherwise intact.
            expect(optionText('minute')).toEqual(['00', '07', '15', '30', '45']);
            expect(selected('minute')).toEqual(['07']);
            expect(input(wrapper).element.value).toBe('09:07');

            // Picking an hour must not round the minute onto the raster.
            option('hour', '10').click();
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['10:07']);
        });

        it('drops the off-raster entry once another minute is chosen', async () => {
            mountPicker({ modelValue: '09:07' });
            await open();
            option('minute', '15').click();
            await flushPromises();
            expect(optionText('minute')).toEqual(['00', '15', '30', '45']);
        });
    });

    describe('the keyboard', () => {
        it('holds one tab stop between both columns, on the hour in force', async () => {
            mountPicker({ modelValue: '09:30' });
            await open();
            const stops = [...document.querySelectorAll<HTMLElement>('[role="option"]')].filter(
                (o) => o.tabIndex >= 0,
            );
            expect(stops).toHaveLength(1);
            expect(stops[0]).toBe(option('hour', '09'));
            expect(document.activeElement).toBe(option('hour', '09'));
        });

        // The panel has no focus trap, and what Tab does there is the engine's loop: with one tab
        // stop for both columns, Tab and Shift+Tab on it are taken, focus stays on it and the panel
        // stays open. A Tab between two stops is the browser's own move, which jsdom does not make.
        it('keeps Tab and Shift+Tab on the one stop, with the panel open', async () => {
            const wrapper = mountPicker({ modelValue: '09:30' });
            await open();
            const stop = option('hour', '09');
            expect(tab(stop, false)).toBe(false);
            expect(document.activeElement).toBe(stop);
            expect(panel()).not.toBeNull();
            expect(tab(stop, true)).toBe(false);
            expect(document.activeElement).toBe(stop);
            expect(panel()).not.toBeNull();
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it('starts the stop on the morning when nothing is chosen, not on midnight', async () => {
            mountPicker({ modelValue: '' });
            await open();
            const stops = [...document.querySelectorAll<HTMLElement>('[role="option"]')].filter(
                (o) => o.tabIndex >= 0,
            );
            expect(stops).toEqual([option('hour', '08')]);
        });

        it('walks a column with the arrow keys without choosing anything', async () => {
            const wrapper = mountPicker({ modelValue: '09:30' });
            await open();

            key(option('hour', '09'), 'ArrowDown');
            await flushPromises();
            expect(document.activeElement).toBe(option('hour', '10'));
            key(option('hour', '10'), 'ArrowUp');
            key(option('hour', '09'), 'ArrowUp');
            await flushPromises();
            expect(document.activeElement).toBe(option('hour', '08'));
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            // Still exactly one tab stop, and it followed the focus.
            const stops = [...document.querySelectorAll<HTMLElement>('[role="option"]')].filter(
                (o) => o.tabIndex >= 0,
            );
            expect(stops).toEqual([option('hour', '08')]);
        });

        it('stops at the ends of a column, and Home and End jump to them', async () => {
            mountPicker({ modelValue: '00:00' });
            await open();
            key(option('hour', '00'), 'ArrowUp');
            await flushPromises();
            expect(document.activeElement).toBe(option('hour', '00'));
            key(option('hour', '00'), 'End');
            await flushPromises();
            expect(document.activeElement).toBe(option('hour', '23'));
            key(option('hour', '23'), 'Home');
            await flushPromises();
            expect(document.activeElement).toBe(option('hour', '00'));
        });

        it('crosses between the columns with the left and right arrows', async () => {
            mountPicker({ modelValue: '09:30' });
            await open();
            key(option('hour', '09'), 'ArrowRight');
            await flushPromises();
            expect(document.activeElement).toBe(option('minute', '30'));
            key(option('minute', '30'), 'ArrowLeft');
            await flushPromises();
            expect(document.activeElement).toBe(option('hour', '09'));
        });

        it('resets the tab stop on every open, not only the first', async () => {
            mountPicker({ modelValue: '09:30' });
            await open();
            key(option('hour', '09'), 'ArrowRight');
            await flushPromises();
            key(option('minute', '30'), 'ArrowDown');
            await flushPromises();
            expect(option('minute', '45').tabIndex).toBe(0);

            key(option('minute', '45'), 'Escape');
            await flushPromises();
            expect(panel()).toBeNull();

            await open();
            const stops = [...document.querySelectorAll<HTMLElement>('[role="option"]')].filter(
                (o) => o.tabIndex >= 0,
            );
            expect(stops).toEqual([option('hour', '09')]);
        });

        it('closes on Escape and gives the focus back to the trigger', async () => {
            mountPicker({ modelValue: '09:30' });
            await open();
            key(option('hour', '09'), 'Escape');
            await flushPromises();
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(trigger());
        });
    });
});

describe('TimePicker typed forms on Enter and blur', () => {
    it('commits a dotted time on blur', async () => {
        const wrapper = mountPicker({ modelValue: '09:30' });
        await input(wrapper).setValue('14.45');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        await input(wrapper).trigger('blur');
        expect(wrapper.emitted('update:modelValue')).toEqual([['14:45']]);
        expect(input(wrapper).element.value).toBe('14:45');
    });

    it('commits a comma time on Enter', async () => {
        const wrapper = mountPicker({ modelValue: '09:30' });
        await input(wrapper).setValue('14,45');
        await input(wrapper).trigger('keydown', { key: 'Enter' });
        expect(wrapper.emitted('update:modelValue')).toEqual([['14:45']]);
        expect(input(wrapper).element.value).toBe('14:45');
    });

    it('commits a dotted time with a comma on blur', async () => {
        const wrapper = mountPicker({ modelValue: '09:30' });
        await input(wrapper).setValue('14,45');
        await input(wrapper).trigger('blur');
        expect(wrapper.emitted('update:modelValue')).toEqual([['14:45']]);
    });

    it('reads a bare hour on Enter', async () => {
        const wrapper = mountPicker({ modelValue: '09:30' });
        await input(wrapper).setValue('14');
        await input(wrapper).trigger('keydown', { key: 'Enter' });
        expect(wrapper.emitted('update:modelValue')).toEqual([['14:00']]);
        expect(input(wrapper).element.value).toBe('14:00');
    });

    it('pads a one-digit minute on Enter', async () => {
        const wrapper = mountPicker({ modelValue: '09:30' });
        await input(wrapper).setValue('19:7');
        await input(wrapper).trigger('keydown', { key: 'Enter' });
        expect(wrapper.emitted('update:modelValue')).toEqual([['19:07']]);
        expect(input(wrapper).element.value).toBe('19:07');
    });

    it('reads a bare hour or a one-digit minute on blur, as Enter does (#179)', async () => {
        for (const [text, read] of [
            ['8', '08:00'],
            ['19', '19:00'],
            ['9:5', '09:05'],
            ['14:3', '14:03'],
            ['1', '01:00'],
            ['19:7', '19:07'],
            ['1:5', '01:05'],
        ] as const) {
            const wrapper = mountPicker({ modelValue: '14:30' });
            await input(wrapper).setValue(text);
            await input(wrapper).trigger('blur');
            expect(wrapper.emitted('update:modelValue'), text).toEqual([[read]]);
            expect(input(wrapper).element.value, text).toBe(read);
        }
    });

    it('puts the old time back on blur for an hour or a minute out of range', async () => {
        for (const text of ['24', '9:', '25:5', '99']) {
            const wrapper = mountPicker({ modelValue: '14:30' });
            await input(wrapper).setValue(text);
            await input(wrapper).trigger('blur');
            expect(wrapper.emitted('update:modelValue'), text).toBeUndefined();
            expect(input(wrapper).element.value, text).toBe('14:30');
        }
    });

    describe('Enter inside a form (#179)', () => {
        /** Presses Enter on the input as a browser does: a cancelable event; true when not prevented. */
        function pressEnter(wrapper: VueWrapper, init: KeyboardEventInit = {}): boolean {
            const event = new KeyboardEvent('keydown', {
                key: 'Enter',
                bubbles: true,
                cancelable: true,
                ...init,
            });
            return input(wrapper).element.dispatchEvent(event);
        }

        it("confirms a short form and prevents Enter's default", async () => {
            for (const [text, read] of [
                ['8', '08:00'],
                ['9:5', '09:05'],
                ['14,45', '14:45'],
            ] as const) {
                const wrapper = mountPicker({ modelValue: '14:30' });
                await input(wrapper).setValue(text);
                expect(pressEnter(wrapper), text).toBe(false);
                expect(wrapper.emitted('update:modelValue'), text).toEqual([[read]]);
            }
        });

        it("prevents Enter's default for text that is no time", async () => {
            const wrapper = mountPicker({ modelValue: '14:30' });
            await input(wrapper).setValue('noon');
            expect(pressEnter(wrapper)).toBe(false);
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it('leaves Enter to the form when the text stands for the time in force', async () => {
            const wrapper = mountPicker({ modelValue: '14:30' });
            expect(pressEnter(wrapper)).toBe(true);
            // A whole time typing has already committed has nothing left to confirm.
            await input(wrapper).setValue('9:30');
            expect(wrapper.emitted('update:modelValue')).toEqual([['09:30']]);
            expect(pressEnter(wrapper)).toBe(true);
        });

        it('leaves Enter to the form on an empty field with no time', async () => {
            const wrapper = mountPicker({ modelValue: '' });
            expect(pressEnter(wrapper)).toBe(true);
        });

        it("rewrites 14,45 on a field that holds 14:45, prevents Enter's default and emits nothing", async () => {
            const wrapper = mountPicker({ modelValue: '14:45' });
            await input(wrapper).setValue('14,45');
            expect(pressEnter(wrapper)).toBe(false);
            await flushPromises();
            expect(input(wrapper).element.value).toBe('14:45');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it('acts once on a held Enter: a repeat is prevented and does nothing else', async () => {
            const wrapper = mountPicker({ modelValue: '14:30' });
            await input(wrapper).setValue('8');
            expect(pressEnter(wrapper)).toBe(false);
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')).toEqual([['08:00']]);
            // The text now stands for the time in force, where a fresh Enter would submit.
            expect(pressEnter(wrapper, { repeat: true })).toBe(false);
            expect(pressEnter(wrapper, { repeat: true })).toBe(false);
            expect(wrapper.emitted('update:modelValue')).toEqual([['08:00']]);
            // A repeat reads nothing either.
            await input(wrapper).setValue('9');
            expect(pressEnter(wrapper, { repeat: true })).toBe(false);
            expect(wrapper.emitted('update:modelValue')).toEqual([['08:00']]);
        });

        it('leaves an Enter an input method composes with alone', async () => {
            const wrapper = mountPicker({ modelValue: '14:30' });
            await input(wrapper).setValue('8');
            expect(pressEnter(wrapper, { isComposing: true })).toBe(true);
            const legacy = new KeyboardEvent('keydown', {
                key: 'Enter',
                bubbles: true,
                cancelable: true,
            });
            Object.defineProperty(legacy, 'keyCode', { value: 229 });
            expect(input(wrapper).element.dispatchEvent(legacy)).toBe(true);
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(input(wrapper).element.value).toBe('8');
        });

        it("runs a consumer's keydown first and commits after its preventDefault (no veto)", async () => {
            const seen: boolean[] = [];
            const wrapper = mountPicker(
                { modelValue: '14:30' },
                {
                    onKeydown: (event: KeyboardEvent) => {
                        seen.push(event.defaultPrevented);
                        event.preventDefault();
                    },
                },
            );
            await input(wrapper).setValue('9:5');
            pressEnter(wrapper);
            expect(seen).toEqual([false]);
            expect(wrapper.emitted('update:modelValue')).toEqual([['09:05']]);
        });
    });

    it('leaves a whole time as typed on Enter, as before', async () => {
        const wrapper = mountPicker({ modelValue: '09:30' });
        await input(wrapper).setValue('9:30');
        await input(wrapper).trigger('keydown', { key: 'Enter' });
        expect(input(wrapper).element.value).toBe('9:30');
    });

    it('does not commit 19:4 while typing 19:45', async () => {
        const wrapper = mountPicker({ modelValue: '' });
        for (const text of ['1', '19', '19:', '19:4']) {
            await input(wrapper).setValue(text);
        }
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        await input(wrapper).setValue('19:45');
        expect(wrapper.emitted('update:modelValue')).toEqual([['19:45']]);
    });

    it('still puts the old time back for text that is no time', async () => {
        const wrapper = mountPicker({ modelValue: '09:30' });
        await input(wrapper).setValue('noon');
        await input(wrapper).trigger('blur');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(input(wrapper).element.value).toBe('09:30');
        await input(wrapper).setValue('noon');
        await input(wrapper).trigger('keydown', { key: 'Enter' });
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });
    // Stage 3d: Clear and Done, opt-in with `footer`.
    describe('the footer', () => {
        const clear = () =>
            [...panel()!.querySelectorAll<HTMLButtonElement>('button')].find(
                (b) => b.textContent?.trim() === 'Clear',
            );
        const done = () =>
            [...panel()!.querySelectorAll<HTMLButtonElement>('button')].find(
                (b) => b.textContent?.trim() === 'Done',
            );

        it('draws no footer without the prop', async () => {
            mountPicker({ modelValue: '14:30' });
            await open();
            expect(clear()).toBeUndefined();
            expect(done()).toBeUndefined();
            expect(panel()!.querySelectorAll('button:not([role="option"])')).toHaveLength(0);
        });

        // The panel's markup without `footer` is BASE's but for one `<!--v-if-->`, the comment an
        // unrendered `v-if` leaves where the footer would be; a comment is not drawn and no
        // assistive technology reads it.
        it('draws the panel it drew without the prop, beside the empty footer comment', async () => {
            mountPicker({ modelValue: '14:30' });
            await open();
            const html = panel()!.innerHTML;
            expect(html.length).toBeGreaterThan(0);
            expect(html.replace(/>\s*(\d\d)\s*</g, '>$1<').slice(-600)).toMatchInlineSnapshot(
                `" focus-visible:ring-2 focus-visible:ring-inset aria-selected:font-semibold">30</button><button type="button" data-slot="time-picker-option" role="option" data-value="45" aria-selected="false" tabindex="-1" class="text-foreground hover:bg-muted aria-selected:bg-primary aria-selected:text-primary-foreground aria-selected:hover:bg-primary block w-full rounded-[calc(var(--radius)-6px)] px-2 py-[5px] text-left text-sm tabular-nums transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset aria-selected:font-semibold">45</button></div></div></div><!--v-if-->"`,
            );
        });

        it('empties the field with Clear, closes the panel and focuses the input', async () => {
            const wrapper = mountPicker({ footer: true, modelValue: '14:30' });
            await open();
            clear()!.click();
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['']);
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(input(wrapper).element);
        });

        it('emits nothing for Clear on a field that is already empty', async () => {
            const wrapper = mountPicker({ footer: true, modelValue: '' });
            await open();
            clear()!.click();
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(panel()).toBeNull();
        });

        it('wipes a half-typed time with Clear', async () => {
            const wrapper = mountPicker({ footer: true, modelValue: '14:30' });
            await input(wrapper).setValue('9:4');
            await open();
            clear()!.click();
            await flushPromises();
            expect((input(wrapper).element as HTMLInputElement).value).toBe('');
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['']);
        });

        it('closes with Done, focuses the input and emits nothing', async () => {
            const wrapper = mountPicker({ footer: true, modelValue: '14:30' });
            await open();
            done()!.click();
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(input(wrapper).element);
        });

        it('draws no Clear on a required field, and still draws Done', async () => {
            mountPicker({ footer: true, required: true, modelValue: '14:30' });
            await open();
            expect(clear()).toBeUndefined();
            expect(done()).toBeDefined();
        });

        it('puts Clear and Done after the columns in the tab order', async () => {
            mountPicker({ footer: true, modelValue: '14:30' });
            await open();
            const stops = [...panel()!.querySelectorAll<HTMLElement>('button')].filter(
                (b) => b.tabIndex === 0,
            );
            expect(stops.map((b) => b.textContent?.trim())).toEqual(['14', 'Clear', 'Done']);
            // The engine's loop takes Tab on the last stop only now: from the column it is the
            // browser's own move to Clear.
            stops[0]!.focus();
            expect(tab(stops[0]!, false)).toBe(true);
            stops[2]!.focus();
            expect(tab(stops[2]!, false)).toBe(false);
            expect(document.activeElement).toBe(stops[0]);
        });

        it("draws Done in the primary ink and Clear's darkening on hover", async () => {
            mountPicker({ footer: true, modelValue: '14:30' });
            await open();
            expect(done()!.className).toContain('text-primary');
            expect(clear()!.className).toContain('text-muted-foreground');
            expect(clear()!.className).toContain('hover:text-foreground');
            expect(clear()!.className).toContain('focus-visible:ring-inset');
            expect(clear()!.type).toBe('button');
        });

        it('words the footer in German', async () => {
            const de = (await import('@noix-dev/brix-core/catalogues/de.json')).default;
            const Host = defineComponent({
                setup() {
                    provideUiLabels(de);
                    return () => h(TimePicker, { footer: true, modelValue: '14:30' });
                },
            });
            mounted.push(mount(Host, { attachTo: document.body }));
            await open();
            const words = [...panel()!.querySelectorAll('button:not([role="option"])')].map((b) =>
                b.textContent?.trim(),
            );
            expect(words).toEqual(['Leeren', 'Fertig']);
        });
    });
});

describe('TimePicker types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, inputmode or autocomplete, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof TimePicker>['$props']>[] = [
            // @ts-expect-error — the input writes its own `type`
            { type: 'submit' },
            // @ts-expect-error — the input writes its own `inputmode`
            { inputmode: 'text' },
            // @ts-expect-error — the input writes its own `autocomplete`
            { autocomplete: 'on' },
        ];
        expect(written).toHaveLength(3);
    });
});

describe('TimePicker, the required marker', () => {
    // Fails if: a field that draws its own label marks it differently from a `FormField` beside it.
    it("draws the FormField's own required marker", () => {
        const MARKER = '[data-slot="form-field-required"]';
        const own = mount(TimePicker, {
            props: { modelValue: '', label: 'Start time', required: true },
        });
        const field = mount(barrel.FormField, {
            props: { label: 'Start time', required: true },
            slots: { default: '<input />' },
        });
        expect(own.get(`label ${MARKER}`).element.outerHTML).toBe(
            field.get(MARKER).element.outerHTML,
        );
        own.unmount();
        field.unmount();
    });
});
