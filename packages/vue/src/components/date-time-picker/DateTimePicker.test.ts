import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { provideUiLabels } from '@noix-dev/brix-core';
import Dialog from '../dialog/Dialog.vue';
import DateTimePicker from './DateTimePicker.vue';

// The suite reads local wall-clock time, so the zone is pinned: the spring-forward case needs
// one that has a gap.
process.env.TZ = 'Europe/Berlin';

const ERROR_TEXT = 'Enter a valid date (DD.MM.YYYY).';

const mounted: VueWrapper[] = [];

beforeEach(() => {
    // Only Date is faked (see DatePicker.test.ts): reka runs on real timers, and the clock keeps
    // moving. Today is 03.11.2026; the timezone is the one this file pins at its top
    // with process.env.TZ (the config pins none).
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 10, 3, 12));
    document.documentElement.lang = 'en';
});

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.documentElement.lang = '';
});

/** Mounted to the document (reka teleports the panel to <body>), with v-model wired back. */
function mountPicker(
    props: Record<string, unknown> = {},
    attrs: Record<string, unknown> = {},
): VueWrapper {
    const wrapper: VueWrapper = mount(DateTimePicker, {
        props: {
            modelValue: null,
            ...props,
            'onUpdate:modelValue': (value: string | null) =>
                wrapper.setProps({ modelValue: value }),
        },
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

function track(wrapper: VueWrapper): VueWrapper {
    mounted.push(wrapper);
    return wrapper;
}

async function settle(): Promise<void> {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await flushPromises();
}

function input(wrapper: VueWrapper) {
    return wrapper.get<HTMLInputElement>('input');
}

async function type(wrapper: VueWrapper, text: string): Promise<void> {
    await input(wrapper).setValue(text);
    await input(wrapper).trigger('blur');
}

async function open(wrapper: VueWrapper): Promise<void> {
    await wrapper.get('[data-testid="date-field-open"]').trigger('click');
    await settle();
}

function panel(): HTMLElement | null {
    return document.body.querySelector<HTMLElement>('[data-testid="date-picker-panel"]');
}

function find(selector: string): HTMLElement {
    const element = document.body.querySelector<HTMLElement>(selector);
    if (element === null) {
        throw new Error(`nothing matches ${selector}`);
    }
    return element;
}

function day(iso: string): HTMLButtonElement {
    return find(`[data-date="${iso}"]`) as HTMLButtonElement;
}

function time(value: string): HTMLButtonElement {
    return find(`[data-time="${value}"]`) as HTMLButtonElement;
}

function timeList(): HTMLElement {
    return find('[data-testid="date-time-picker-times"]');
}

async function click(element: HTMLElement): Promise<void> {
    element.click();
    await settle();
}

function emitted(wrapper: VueWrapper): unknown[] {
    return (wrapper.emitted('update:modelValue') ?? []).map((args) => args[0]);
}

/** The ISO instant for a local wall-clock time, as the component converts it. */
function isoOf(local: string): string {
    return new Date(local).toISOString();
}

function stubMatchMedia(matches: boolean) {
    const matchMedia = vi.fn((media: string) => ({
        matches,
        media,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
    }));
    vi.stubGlobal('matchMedia', matchMedia);
    return matchMedia;
}

describe('DateTimePicker typing', () => {
    it('shows the model in local time as day.month.year hours:minutes', () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' });
        expect(input(wrapper).element.value).toBe('05.11.2026 14:30');
    });

    it('emits the ISO instant for a typed local time and shows any minute exactly', async () => {
        const wrapper = mountPicker();
        await type(wrapper, '05.11.2026 14:07');

        expect(emitted(wrapper)).toEqual([isoOf('2026-11-05T14:07')]);
        expect(emitted(wrapper)).toEqual(['2026-11-05T13:07:00.000Z']);
        expect(input(wrapper).element.value).toBe('05.11.2026 14:07');
    });

    it('shows a stored 14:07 as 14:07', () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:07:00.000Z' });
        expect(input(wrapper).element.value).toBe('05.11.2026 14:07');
    });

    it('takes a typed date without a time as 09:00', async () => {
        const wrapper = mountPicker();
        await type(wrapper, '5.11.26');

        expect(emitted(wrapper)).toEqual([isoOf('2026-11-05T09:00')]);
        expect(input(wrapper).element.value).toBe('05.11.2026 09:00');
    });

    it('commits a date typed without a time as a whole moment at the declared 09:00', async () => {
        const wrapper = mountPicker();
        await type(wrapper, '12.11.2026');

        // One emission, a full ISO instant with its time part (not a bare date), and the
        // field shows the default time rather than an empty one.
        expect(emitted(wrapper)).toEqual([isoOf('2026-11-12T09:00')]);
        expect(emitted(wrapper)[0]).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
        expect(input(wrapper).element.value).toBe('12.11.2026 09:00');
    });

    it('commits a picked day with no time as a whole moment at 09:00', async () => {
        const wrapper = mountPicker();
        await open(wrapper);
        await click(day('2026-11-20'));

        expect(emitted(wrapper)).toEqual([isoOf('2026-11-20T09:00')]);
        expect(emitted(wrapper)[0]).toMatch(/T\d{2}:\d{2}:00\.000Z$/);
        expect(input(wrapper).element.value).toBe('20.11.2026 09:00');
    });

    it('runs in the zone the suite pins', () => {
        expect(new Date(2026, 10, 5, 14, 30).toISOString()).toBe('2026-11-05T13:30:00.000Z');
    });

    it('keeps unreadable text, shows the error and emits nothing', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' });
        await type(wrapper, '05.11.2026 25:00');

        const error = wrapper.get('[data-testid="date-field-error"]');
        expect(error.text()).toBe(ERROR_TEXT);
        expect(emitted(wrapper)).toEqual([]);
        expect(input(wrapper).element.value).toBe('05.11.2026 25:00');
        expect(input(wrapper).attributes('aria-invalid')).toBe('true');
        expect(input(wrapper).attributes('aria-describedby')).toBe(error.attributes('id'));
        expect(input(wrapper).element.validationMessage).toBe(ERROR_TEXT);
    });

    it('emits null when the text is cleared', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' });
        await type(wrapper, '');

        expect(emitted(wrapper)).toEqual([null]);
    });

    it('does not emit when the text is left unchanged', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' });
        await input(wrapper).trigger('blur');

        expect(emitted(wrapper)).toEqual([]);
    });

    it('does not emit when the typed value equals the stored one', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' });
        await type(wrapper, '5.11.2026 14:30');

        expect(emitted(wrapper)).toEqual([]);
        expect(input(wrapper).element.value).toBe('05.11.2026 14:30');
    });

    it('replaces the text and clears the error when the model changes from outside', async () => {
        const wrapper = mountPicker();
        await type(wrapper, 'nonsense');
        expect(wrapper.find('[data-testid="date-field-error"]').exists()).toBe(true);

        await wrapper.setProps({ modelValue: '2026-11-05T13:30:00.000Z' });

        expect(input(wrapper).element.value).toBe('05.11.2026 14:30');
        expect(wrapper.find('[data-testid="date-field-error"]').exists()).toBe(false);
        expect(input(wrapper).element.validationMessage).toBe('');
    });

    it('commits on Enter before the form submits, without preventing the submit', async () => {
        const submitted: (string | null)[] = [];
        const Harness = defineComponent({
            setup() {
                const value = ref<string | null>(null);
                return () =>
                    h(
                        'form',
                        {
                            onSubmit: (event: Event) => {
                                event.preventDefault();
                                submitted.push(value.value);
                            },
                        },
                        [
                            h(DateTimePicker, {
                                modelValue: value.value,
                                'onUpdate:modelValue': (v: string | null) => (value.value = v),
                            }),
                        ],
                    );
            },
        });
        const wrapper = track(mount(Harness, { attachTo: document.body }));
        const field = wrapper.get<HTMLInputElement>('input');
        await field.setValue('05.11.2026 14:07');

        const enter = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        field.element.dispatchEvent(enter);
        await wrapper.get('form').trigger('submit');

        expect(enter.defaultPrevented).toBe(false);
        expect(submitted).toEqual([isoOf('2026-11-05T14:07')]);
    });
});

describe('DateTimePicker calendar and time list', () => {
    it('picking a day with no time set sets 09:00 and keeps the panel open', async () => {
        const wrapper = mountPicker();
        await open(wrapper);
        await click(day('2026-11-12'));

        expect(emitted(wrapper)).toEqual([isoOf('2026-11-12T09:00')]);
        expect(input(wrapper).element.value).toBe('12.11.2026 09:00');
        expect(panel()).not.toBeNull();
        expect(time('09:00').getAttribute('aria-pressed')).toBe('true');
        // The selected row's fill is --primary, so its focus ring is the fill's own ink.
        expect(time('09:00').className).toContain('focus-visible:ring-primary-foreground');
        expect(time('09:15').className).not.toContain('focus-visible:ring-primary-foreground');
    });

    it('picking a day keeps a time that is already set, and the panel open', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:07:00.000Z' });
        await open(wrapper);
        await click(day('2026-11-12'));

        expect(emitted(wrapper)).toEqual([isoOf('2026-11-12T14:07')]);
        expect(input(wrapper).element.value).toBe('12.11.2026 14:07');
        expect(panel()).not.toBeNull();
    });

    it('picking a time commits and closes', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' });
        await open(wrapper);
        await click(time('14:15'));

        expect(emitted(wrapper)).toEqual([isoOf('2026-11-05T14:15')]);
        expect(input(wrapper).element.value).toBe('05.11.2026 14:15');
        expect(panel()).toBeNull();
    });

    it('a day then a time: two commits, then closed', async () => {
        const wrapper = mountPicker();
        await open(wrapper);
        await click(day('2026-11-12'));
        await click(time('14:15'));

        expect(emitted(wrapper)).toEqual([isoOf('2026-11-12T09:00'), isoOf('2026-11-12T14:15')]);
        expect(panel()).toBeNull();
    });

    it('a time before any day waits for the day, which then commits both and closes', async () => {
        const wrapper = mountPicker();
        await open(wrapper);
        await click(time('14:15'));

        expect(emitted(wrapper)).toEqual([]);
        expect(panel()).not.toBeNull();
        expect(time('14:15').getAttribute('aria-pressed')).toBe('true');

        await click(day('2026-11-12'));

        expect(emitted(wrapper)).toEqual([isoOf('2026-11-12T14:15')]);
        expect(input(wrapper).element.value).toBe('12.11.2026 14:15');
        expect(panel()).toBeNull();
    });

    it('forgets a time picked without a day when the panel closes', async () => {
        const wrapper = mountPicker();
        await open(wrapper);
        await click(time('14:15'));
        await input(wrapper).trigger('keydown', { key: 'Escape' });
        await settle();
        await open(wrapper);
        await click(day('2026-11-12'));

        expect(emitted(wrapper)).toEqual([isoOf('2026-11-12T09:00')]);
        expect(panel()).not.toBeNull();
    });

    it('does not emit when the picked day is the stored one', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' });
        await open(wrapper);
        await click(day('2026-11-05'));

        expect(emitted(wrapper)).toEqual([]);
        expect(panel()).not.toBeNull();
    });

    it('keeps DST days exact', async () => {
        const wrapper = mountPicker({ modelValue: '2026-03-10T08:00:00.000Z' });
        await open(wrapper);
        await click(day('2026-03-29'));
        expect(emitted(wrapper).at(-1)).toBe('2026-03-29T07:00:00.000Z');
        expect(input(wrapper).element.value).toBe('29.03.2026 09:00');

        await type(wrapper, '25.10.2026 09:00');
        expect(emitted(wrapper).at(-1)).toBe('2026-10-25T08:00:00.000Z');
        expect(input(wrapper).element.value).toBe('25.10.2026 09:00');
    });

    it('pins a typed time inside the spring-forward gap: 02:30 emits 01:30Z, shown as 03:30', async () => {
        // 29.03.2026 02:00–03:00 does not exist in Europe/Berlin; Date moves it forward an hour.
        const wrapper = mountPicker();
        await type(wrapper, '29.03.2026 02:30');

        expect(emitted(wrapper)).toEqual(['2026-03-29T01:30:00.000Z']);
        // The parent re-seeds the model (mountPicker wires it back): the field shows 03:30.
        expect(input(wrapper).element.value).toBe('29.03.2026 03:30');
    });

    it('drops a time picked before any day once a full date and time is typed', async () => {
        const wrapper = mountPicker();
        await open(wrapper);
        await click(time('14:15'));
        await type(wrapper, '05.11.2026 10:00');
        expect(emitted(wrapper)).toEqual([isoOf('2026-11-05T10:00')]);
        expect(panel()).not.toBeNull();
        expect(time('14:15').getAttribute('aria-pressed')).toBe('false');
        expect(time('10:00').getAttribute('aria-pressed')).toBe('true');

        await click(day('2026-11-12'));

        expect(emitted(wrapper).at(-1)).toBe(isoOf('2026-11-12T10:00'));
        // No time waited for this day, so the panel stays open for one.
        expect(panel()).not.toBeNull();
    });

    it('lists 96 times from 00:00 to 23:45 under the "Time" heading', async () => {
        const wrapper = mountPicker();
        await open(wrapper);

        const times = [...timeList().querySelectorAll('[data-time]')].map((b) =>
            b.getAttribute('data-time'),
        );
        expect(times).toHaveLength(96);
        expect(times[0]).toBe('00:00');
        expect(times[1]).toBe('00:15');
        expect(times.at(-1)).toBe('23:45');
        expect(timeList().getAttribute('aria-label')).toBe('Time');
        expect(find('[data-testid="date-time-picker-time-heading"]').textContent?.trim()).toBe(
            'Time',
        );
    });

    it('marks only an exact stored time in the list', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:07:00.000Z' });
        await open(wrapper);

        expect(timeList().querySelectorAll('[aria-pressed="true"]')).toHaveLength(0);
    });

    describe('scrolling', () => {
        // jsdom lays nothing out: each time row is 30px high, the list shows 300px.
        beforeEach(() => {
            vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
                this: HTMLElement,
            ) {
                const value = this.dataset.time;
                if (value === undefined) {
                    return 0;
                }
                const [hours, minutes] = value.split(':').map(Number);
                return (hours! * 4 + minutes! / 15) * 30;
            });
            vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(30);
            vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
        });

        /** The scrollTop that centres the row for `value`. */
        function centred(value: string): number {
            const [hours, minutes] = value.split(':').map(Number);
            return (hours! * 4 + minutes! / 15) * 30 - (300 - 30) / 2;
        }

        it('scrolls the selected time into view', async () => {
            const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' });
            await open(wrapper);

            expect(timeList().scrollTop).toBe(centred('14:30'));
        });

        it('scrolls to 08:00 when no time is set', async () => {
            const wrapper = mountPicker();
            await open(wrapper);

            expect(timeList().scrollTop).toBe(centred('08:00'));
        });

        it('scrolls to the quarter hour before a time off the list', async () => {
            const wrapper = mountPicker({ modelValue: '2026-11-05T13:07:00.000Z' });
            await open(wrapper);

            expect(timeList().scrollTop).toBe(centred('14:00'));
        });
    });

    it('is one tab stop: the set time (else 08:00), with ↑ / ↓ moving between times', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' });
        await open(wrapper);

        const stops = [...timeList().querySelectorAll('[tabindex="0"]')];
        expect(stops).toEqual([time('14:30')]);

        time('14:30').focus();
        const down = new KeyboardEvent('keydown', {
            key: 'ArrowDown',
            bubbles: true,
            cancelable: true,
        });
        time('14:30').dispatchEvent(down);
        expect(down.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(time('14:45'));

        time('14:45').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }),
        );
        time('14:30').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }),
        );
        expect(document.activeElement).toBe(time('14:15'));
    });

    it('makes 08:00 the tab stop when no time is set', async () => {
        const wrapper = mountPicker();
        await open(wrapper);

        expect([...timeList().querySelectorAll('[tabindex="0"]')]).toEqual([time('08:00')]);
    });

    it('"Today" picks today like a day: 09:00, still open', async () => {
        const wrapper = mountPicker();
        await open(wrapper);
        await click(find('[data-testid="date-picker-today"]'));

        expect(emitted(wrapper)).toEqual([isoOf('2026-11-03T09:00')]);
        expect(panel()).not.toBeNull();
    });

    it('opens on ArrowDown with focus on the selected day', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' });
        input(wrapper).element.focus();
        await input(wrapper).trigger('keydown', { key: 'ArrowDown' });
        await settle();

        expect(panel()).not.toBeNull();
        expect(document.activeElement).toBe(day('2026-11-05'));
    });
});

describe('DateTimePicker clearing', () => {
    it('clears from the × button', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' });
        await wrapper.get('[data-testid="date-field-clear"]').trigger('click');

        expect(emitted(wrapper)).toEqual([null]);
        expect(input(wrapper).element.value).toBe('');
    });

    it('clears and closes from "Clear"', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' });
        await open(wrapper);
        await click(find('[data-testid="date-picker-reset"]'));

        expect(emitted(wrapper)).toEqual([null]);
        expect(input(wrapper).element.value).toBe('');
        expect(panel()).toBeNull();
    });
});

describe('DateTimePicker attributes', () => {
    it('puts id, data-testid, required and aria-invalid on the inner input', () => {
        const wrapper = mountPicker(
            { id: 'remind-at' },
            { 'data-testid': 'reminder-field', required: true, 'aria-invalid': 'true' },
        );
        const field = input(wrapper);

        expect(field.attributes('id')).toBe('remind-at');
        expect(field.attributes('data-testid')).toBe('reminder-field');
        expect(field.element.required).toBe(true);
        expect(field.attributes('aria-invalid')).toBe('true');
        expect(field.attributes('type')).toBe('text');
        // Not the number pad: iOS has no '.', space or ':' there (Ruling Y).
        expect(field.attributes('inputmode')).toBe('text');
        expect(field.attributes('placeholder')).toBe('DD.MM.YYYY HH:MM');
        expect(wrapper.attributes('id')).toBeUndefined();
        expect(wrapper.attributes('data-slot')).toBe('date-time-picker');
        expect(wrapper.find('[data-testid="date-field-error"]').exists()).toBe(false);
    });

    it('keeps the text keyboard over a forwarded inputmode', () => {
        const wrapper = mountPicker({}, { inputmode: 'numeric' });
        expect(input(wrapper).attributes('inputmode')).toBe('text');
    });

    it('puts a caller class on the outer element', () => {
        const wrapper = mountPicker({ class: 'w-56' });
        expect(wrapper.classes()).toContain('w-56');
        expect(input(wrapper).classes()).not.toContain('w-56');
    });

    it('disables the input and both buttons for a disabled attribute', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' }, { disabled: true });

        expect(input(wrapper).element.disabled).toBe(true);
        expect(
            wrapper.get<HTMLButtonElement>('[data-testid="date-field-open"]').element.disabled,
        ).toBe(true);
        expect(
            wrapper.get<HTMLButtonElement>('[data-testid="date-field-clear"]').element.disabled,
        ).toBe(true);
        // Positive control: the same key opens an enabled picker.
        const enabled = mountPicker();
        await input(enabled).trigger('keydown', { key: 'ArrowDown' });
        await settle();
        expect(panel()).not.toBeNull();
        enabled.unmount();
        await settle();
        expect(panel()).toBeNull();

        await input(wrapper).trigger('keydown', { key: 'ArrowDown' });
        await settle();
        expect(panel()).toBeNull();
    });

    it('takes the placeholder and the time heading from the ui labels', async () => {
        const Harness = defineComponent({
            setup() {
                provideUiLabels({ dateTimePlaceholder: 'Pick a moment', dateTime: 'Clock' });
                return () => h(DateTimePicker, { modelValue: null });
            },
        });
        const wrapper = track(mount(Harness, { attachTo: document.body }));
        expect(wrapper.get('input').attributes('placeholder')).toBe('Pick a moment');

        await wrapper.get('[data-testid="date-field-open"]').trigger('click');
        await settle();
        expect(timeList().getAttribute('aria-label')).toBe('Clock');
    });
});

describe('DateTimePicker inside a dialog', () => {
    it('picking a day and a time does not close the dialog', async () => {
        const dialogOpen = ref(true);
        const value = ref<string | null>(null);
        const Harness = defineComponent({
            setup() {
                return () =>
                    h(
                        Dialog,
                        {
                            open: dialogOpen.value,
                            title: 'Reminder',
                            'onUpdate:open': (v: boolean) => (dialogOpen.value = v),
                        },
                        {
                            default: () =>
                                h(DateTimePicker, {
                                    modelValue: value.value,
                                    'onUpdate:modelValue': (v: string | null) => (value.value = v),
                                }),
                        },
                    );
            },
        });
        track(mount(Harness, { attachTo: document.body }));
        await settle();

        find('[data-testid="date-field-open"]').click();
        await settle();
        expect(document.body.querySelector('[role="dialog"]')!.contains(panel())).toBe(false);

        for (const target of [day('2026-11-12'), time('14:15')]) {
            target.dispatchEvent(new Event('pointerdown', { bubbles: true }));
            target.click();
            await settle();
        }

        expect(value.value).toBe(isoOf('2026-11-12T14:15'));
        expect(dialogOpen.value).toBe(true);
        expect(panel()).toBeNull();
    });

    it('closes only the popover on Escape and claims the key', async () => {
        const dialogOpen = ref(true);
        const Harness = defineComponent({
            setup() {
                return () =>
                    h(
                        Dialog,
                        {
                            open: dialogOpen.value,
                            title: 'Reminder',
                            'onUpdate:open': (v: boolean) => (dialogOpen.value = v),
                        },
                        { default: () => h(DateTimePicker, { modelValue: null }) },
                    );
            },
        });
        track(mount(Harness, { attachTo: document.body }));
        await settle();
        find('[data-testid="date-field-open"]').click();
        await settle();
        expect(panel()).not.toBeNull();

        const escape = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        document.body.querySelector('input')!.dispatchEvent(escape);
        await settle();

        expect(escape.defaultPrevented).toBe(true);
        expect(panel()).toBeNull();
        expect(dialogOpen.value).toBe(true);
    });
});

describe('DateTimePicker on a phone', () => {
    it('opens a bottom sheet with large days and the time list below 640px', async () => {
        const matchMedia = stubMatchMedia(true);
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' });
        await open(wrapper);

        expect(matchMedia).toHaveBeenCalledWith('(max-width: 639px)');
        const sheet = find('[data-testid="date-field-sheet"]');
        expect(sheet.contains(panel())).toBe(true);
        expect(sheet.contains(timeList())).toBe(true);
        expect(day('2026-11-05').className).toContain('h-10');

        await click(time('16:00'));
        expect(emitted(wrapper)).toEqual([isoOf('2026-11-05T16:00')]);
        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).toBeNull();
    });
});
