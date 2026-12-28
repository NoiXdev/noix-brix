import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { provideUiLabels } from '../../labels';
import { provideDateFieldGuard } from '../date-picker/dateFieldGuard';
import Dialog from '../dialog/Dialog.vue';
import DateTimePicker from './DateTimePicker.vue';
import { useBreakpoint } from '../../lib/useBreakpoint';

// A transparent spy: every suite below runs the real composable, and the breakpoint case reads
// which query the picker handed it.
vi.mock('../../lib/useBreakpoint', async (actual) => {
    const real = await actual<typeof import('../../lib/useBreakpoint')>();
    return { useBreakpoint: vi.fn(real.useBreakpoint) };
});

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

// #261: the shared typing mask steps aside at the hyphen after an ISO year.
describe('DateTimePicker typing ISO key by key', () => {
    async function pressAll(wrapper: VueWrapper, text: string): Promise<void> {
        const el = input(wrapper).element;
        for (const char of text) {
            el.value += char;
            el.setSelectionRange(el.value.length, el.value.length);
            el.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: char }));
            await flushPromises();
        }
    }

    it.each([[{ format: 'DD.MM.YYYY' }], [{ format: 'locale', locale: 'de-DE' }]])(
        'reads a date and a time with %j',
        async (props) => {
            const wrapper = mountPicker(props);

            await pressAll(wrapper, '2026-12-01 14:07');
            expect(input(wrapper).element.value).toBe('2026-12-01 14:07');
            await input(wrapper).trigger('blur');

            expect(emitted(wrapper)).toEqual([isoOf('2026-12-01T14:07')]);
            expect(input(wrapper).element.value).toBe('01.12.2026 14:07');
        },
    );

    it.each([
        [{ format: 'DD-MM-YYYY' }, '2012-12-01 14:07', '2012-12-01T14:07', '01-12-2012 14:07'],
        [
            { format: 'locale', locale: 'nl-NL' },
            '2012-12-01 14:07',
            '2012-12-01T14:07',
            '01-12-2012 14:07',
        ],
        [{ format: 'MM-DD-YYYY' }, '1231-12-01 14:07', '1231-12-01T14:07', '12-01-1231 14:07'],
        [{ format: 'DD-MM-YYYY' }, '20-12-2026 14:07', '2026-12-20T14:07', '20-12-2026 14:07'],
    ])('reads %j in a hyphen format', async (props, keys, local, shown) => {
        const wrapper = mountPicker(props);

        await pressAll(wrapper, keys);
        expect(input(wrapper).element.value).toBe(keys);
        await input(wrapper).trigger('blur');

        expect(emitted(wrapper)).toEqual([isoOf(local)]);
        expect(input(wrapper).element.value).toBe(shown);
    });

    it('still masks the date typed in the format order', async () => {
        const wrapper = mountPicker({ format: 'DD.MM.YYYY' });

        await pressAll(wrapper, '01122026');
        expect(input(wrapper).element.value).toBe('01.12.2026');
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

describe('DateTimePicker zones, models, limits and defaults', () => {
    // The suite's runtime zone is Berlin (top of the file), so the field's zone is New York: a
    // case that passed by the two being one zone would prove nothing.
    const ZONE = 'America/New_York';

    it("emits an instant in the browser's zone without the new props", async () => {
        const wrapper = mountPicker();
        await type(wrapper, '05.03.2026 14:30');
        expect(emitted(wrapper)).toEqual([isoOf('2026-03-05T14:30')]);
        expect(emitted(wrapper)).toEqual(['2026-03-05T13:30:00.000Z']);
        expect(input(wrapper).attributes('placeholder')).toBe('DD.MM.YYYY HH:MM');
    });

    it('shows and emits in the given zone', async () => {
        const wrapper = mountPicker({ modelValue: '2026-12-10T13:30:00.000Z', timeZone: ZONE });
        expect(input(wrapper).element.value).toBe('10.12.2026 08:30');

        await type(wrapper, '10.12.2026 18:00');
        expect(emitted(wrapper)).toEqual(['2026-12-10T23:00:00.000Z']);
    });

    it("warns once and uses the browser's zone for an unknown zone", async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mountPicker({
            modelValue: '2026-12-10T13:30:00.000Z',
            timeZone: 'Europe/Berlinn',
        });
        expect(input(wrapper).element.value).toBe('10.12.2026 14:30');
        await type(wrapper, '10.12.2026 18:00');
        expect(emitted(wrapper)).toEqual(['2026-12-10T17:00:00.000Z']);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('Europe/Berlinn');
    });

    it('emits a wall value with model wall', async () => {
        const wrapper = mountPicker({ model: 'wall' });
        await type(wrapper, '10.12.2026 18:00');
        expect(emitted(wrapper)).toEqual(['2026-12-10T18:00']);
    });

    it('shows a wall value with seconds and emits nothing until a commit', async () => {
        const wrapper = mountPicker({ model: 'wall', modelValue: '2026-12-10T14:30:00' });
        await settle();
        expect(input(wrapper).element.value).toBe('10.12.2026 14:30');
        expect(emitted(wrapper)).toEqual([]);
    });

    it('ignores the zone in the wall model and warns', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mountPicker({
            model: 'wall',
            timeZone: ZONE,
            modelValue: '2026-12-10T14:30',
        });
        expect(input(wrapper).element.value).toBe('10.12.2026 14:30');
        await type(wrapper, '10.12.2026 18:00');
        expect(emitted(wrapper)).toEqual(['2026-12-10T18:00']);
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('empties to the empty value', async () => {
        const blank = mountPicker({ modelValue: '2026-12-10T13:30:00.000Z', emptyValue: '' });
        await type(blank, '');
        expect(emitted(blank)).toEqual(['']);

        const plain = mountPicker({ modelValue: '2026-12-10T13:30:00.000Z' });
        await type(plain, '');
        expect(emitted(plain)).toEqual([null]);
    });

    it('starts a picked day at the default time', async () => {
        const wrapper = mountPicker({ defaultTime: '18:00' });
        await open(wrapper);
        await click(day('2026-11-12'));
        expect(emitted(wrapper)).toEqual([isoOf('2026-11-12T18:00')]);

        const typed = mountPicker({ defaultTime: '18:00' });
        await type(typed, '12.11.2026');
        expect(emitted(typed)).toEqual([isoOf('2026-11-12T18:00')]);
    });

    it('keeps the time already set on a day pick', async () => {
        const wrapper = mountPicker({
            modelValue: isoOf('2026-11-05T14:15'),
            defaultTime: '18:00',
        });
        await open(wrapper);
        await click(day('2026-11-12'));
        expect(emitted(wrapper)).toEqual([isoOf('2026-11-12T14:15')]);
    });

    it('disables the times outside min on its day', async () => {
        const wrapper = mountPicker({
            modelValue: isoOf('2026-11-05T15:00'),
            min: isoOf('2026-11-05T14:00'),
        });
        await open(wrapper);
        expect(time('13:45').disabled).toBe(true);
        expect(time('13:45').className).toContain('disabled:opacity-50');
        expect(time('13:45').className).toContain('disabled:cursor-not-allowed');
        expect(time('14:00').disabled).toBe(false);

        time('14:15').focus();
        time('14:15').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }),
        );
        expect(document.activeElement).toBe(time('14:00'));
        time('14:00').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }),
        );
        expect(document.activeElement).toBe(time('14:00'));
    });

    it('puts the tab stop on the nearest enabled row', async () => {
        const wrapper = mountPicker({
            modelValue: isoOf('2026-11-05T15:00'),
            max: isoOf('2026-11-05T12:00'),
        });
        await settle();
        // The value is outside max, so its own row is disabled and the stop moves.
        await open(wrapper);
        expect(time('15:00').disabled).toBe(true);
        expect(time('12:00').getAttribute('tabindex')).toBe('0');
        expect(timeList().querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    });

    it('refuses typed text before min', async () => {
        let guard: { ensureValid(): boolean } | undefined;
        const Host = defineComponent({
            setup() {
                guard = provideDateFieldGuard();
                const value = ref<string | null>(null);
                return () =>
                    h(DateTimePicker, {
                        modelValue: value.value,
                        min: isoOf('2026-11-05T14:00'),
                        'onUpdate:modelValue': (next: string | null) => {
                            value.value = next;
                            changes.push(next);
                        },
                    });
            },
        });
        const changes: unknown[] = [];
        const wrapper = track(mount(Host, { attachTo: document.body }));
        await wrapper.get('input').setValue('05.11.2026 13:30');
        await wrapper.get('input').trigger('blur');

        expect(changes).toEqual([]);
        expect(wrapper.get('[data-testid="date-field-error"]').text()).toBe(ERROR_TEXT);
        expect(wrapper.get('input').element.value).toBe('05.11.2026 13:30');
        expect(guard!.ensureValid()).toBe(false);
        expect(document.activeElement).toBe(wrapper.get('input').element);
    });

    it("pulls a picked day's time up to min", async () => {
        const wrapper = mountPicker({
            modelValue: isoOf('2026-11-04T09:00'),
            min: isoOf('2026-11-05T14:00'),
        });
        await open(wrapper);
        await click(day('2026-11-05'));
        expect(emitted(wrapper)).toEqual([isoOf('2026-11-05T14:00')]);
    });

    it('checks a time picked before any day when the day arrives', async () => {
        const wrapper = mountPicker({ max: isoOf('2026-11-05T12:00') });
        await open(wrapper);
        await click(time('16:00'));
        await click(day('2026-11-05'));
        expect(emitted(wrapper)).toEqual([isoOf('2026-11-05T12:00')]);
    });

    it('disables the days outside the bounds', async () => {
        const wrapper = mountPicker({
            min: isoOf('2026-11-05T14:00'),
            max: isoOf('2026-11-20T10:00'),
        });
        await open(wrapper);
        expect(day('2026-11-04').hasAttribute('data-disabled')).toBe(true);
        expect(day('2026-11-05').hasAttribute('data-disabled')).toBe(false);
        expect(day('2026-11-21').hasAttribute('data-disabled')).toBe(true);
    });

    it('runs in the zone the suite set', () => {
        expect(new Date('2026-12-10T13:30:00.000Z').getHours()).toBe(14);
    });

    it("picks today in the field's zone", async () => {
        // 18:30 on the 9th in New York, already the 10th in the suite's Berlin.
        vi.setSystemTime(new Date('2026-12-09T23:30:00Z'));
        const newYork = mountPicker({ timeZone: 'America/New_York' });
        await open(newYork);
        await click(find('[data-testid="date-picker-today"]'));
        expect(emitted(newYork)).toEqual(['2026-12-09T14:00:00.000Z']);
    });

    it("takes a date-only min and max as the whole day in the field's zone", async () => {
        const bounds = { timeZone: 'America/New_York', min: '2026-11-05', max: '2026-11-20' };
        const early = mountPicker(bounds);
        await type(early, '04.11.2026 23:45');
        expect(emitted(early)).toEqual([]);
        await type(early, '05.11.2026 00:00');
        expect(emitted(early)).toEqual(['2026-11-05T05:00:00.000Z']);

        const late = mountPicker(bounds);
        await type(late, '21.11.2026 00:00');
        expect(emitted(late)).toEqual([]);
        await type(late, '20.11.2026 23:59');
        expect(emitted(late)).toEqual(['2026-11-21T04:59:00.000Z']);
    });

    it('takes a date-only min and max as the whole day in the wall model', async () => {
        const bounds = { model: 'wall', min: '2026-11-05', max: '2026-11-20' };
        const early = mountPicker(bounds);
        await type(early, '04.11.2026 23:45');
        expect(emitted(early)).toEqual([]);
        await type(early, '05.11.2026 00:00');
        expect(emitted(early)).toEqual(['2026-11-05T00:00']);

        const late = mountPicker(bounds);
        await type(late, '21.11.2026 00:00');
        expect(emitted(late)).toEqual([]);
        await type(late, '20.11.2026 23:59');
        expect(emitted(late)).toEqual(['2026-11-20T23:59']);
    });

    it('reads a year below 100 in a zone as that year', async () => {
        const wrapper = mountPicker({ timeZone: 'Europe/Berlin' });
        await type(wrapper, '05.03.0026 14:30');
        expect(String(emitted(wrapper)[0])).toMatch(/^0026-03-05T13:/);
        expect(input(wrapper).element.value).toBe('05.03.0026 14:30');
    });

    it('reads a pasted ISO date alone in a hyphen format', async () => {
        const wrapper = mountPicker({ format: 'DD-MM-YYYY' });
        await type(wrapper, '2026-03-05');
        expect(emitted(wrapper)).toEqual([isoOf('2026-03-05T09:00')]);
    });

    it('draws no hover tint on a disabled time row', async () => {
        const wrapper = mountPicker({
            modelValue: isoOf('2026-11-05T15:00'),
            min: isoOf('2026-11-05T14:00'),
        });
        await open(wrapper);
        const tokens = time('13:45').className.split(/\s+/);
        expect(tokens).toContain('enabled:hover:bg-primary/10');
        expect(tokens).not.toContain('hover:bg-primary/10');
    });

    it('reads typed ISO', async () => {
        const wrapper = mountPicker();
        await type(wrapper, '2026-03-05T14:30');
        expect(emitted(wrapper)).toEqual([isoOf('2026-03-05T14:30')]);
    });

    it('shows month first with format MM/DD/YYYY', async () => {
        const wrapper = mountPicker({
            format: 'MM/DD/YYYY',
            modelValue: isoOf('2026-03-05T14:30'),
        });
        expect(input(wrapper).element.value).toBe('03/05/2026 14:30');
        expect(input(wrapper).attributes('placeholder')).toBe('MM/DD/YYYY HH:MM');

        await type(wrapper, '13/05/2026 10:00');
        expect(wrapper.get('[data-testid="date-field-error"]').text()).toBe(
            'Enter a valid date (MM/DD/YYYY).',
        );
    });
});

describe('DateTimePicker a date typed alone over a value', () => {
    // Fails if: a date typed alone takes default-time over a field that holds a value, so retyping
    // the date of an edit form puts its time back to 09:00 (issue 186).
    it('keeps the time the field holds', async () => {
        const wrapper = mountPicker({ model: 'wall', modelValue: '2026-03-06T18:30' });
        await type(wrapper, '10.03.2026');
        expect(emitted(wrapper)).toEqual(['2026-03-10T18:30']);
        expect(input(wrapper).element.value).toBe('10.03.2026 18:30');
    });

    it('emits nothing for the same date typed alone', async () => {
        const wrapper = mountPicker({ model: 'wall', modelValue: '2026-03-06T18:30' });
        await type(wrapper, '06.03.2026');
        expect(emitted(wrapper)).toEqual([]);
        expect(input(wrapper).element.value).toBe('06.03.2026 18:30');
    });

    it('takes default-time over an empty field', async () => {
        const wrapper = mountPicker({ model: 'wall', defaultTime: '07:15' });
        await type(wrapper, '10.03.2026');
        expect(emitted(wrapper)).toEqual(['2026-03-10T07:15']);
    });

    it('commits a typed time over the one the field holds', async () => {
        const wrapper = mountPicker({ model: 'wall', modelValue: '2026-03-06T18:30' });
        await type(wrapper, '10.03.2026 08:05');
        expect(emitted(wrapper)).toEqual(['2026-03-10T08:05']);
    });

    it('keeps the wall time in the field’s zone', async () => {
        // 18:30 in New York on 6 March; the suite runs in Berlin, so a time read in the runtime's
        // zone would come out six hours off. Both dates are before either zone's summer time.
        const wrapper = mountPicker({
            modelValue: '2026-03-06T23:30:00.000Z',
            timeZone: 'America/New_York',
        });
        expect(input(wrapper).element.value).toBe('06.03.2026 18:30');
        await type(wrapper, '10.03.2026');
        expect(emitted(wrapper)).toEqual(['2026-03-10T22:30:00.000Z']);
    });

    it("moves a kept time onto min on min's day, as a picked day does", async () => {
        const wrapper = mountPicker({
            model: 'wall',
            modelValue: '2026-03-06T08:00',
            min: '2026-03-10T10:00',
        });
        await type(wrapper, '10.03.2026');
        expect(emitted(wrapper)).toEqual(['2026-03-10T10:00']);
    });

    it("pulls default-time up to min on an empty field's typed min day", async () => {
        const wrapper = mountPicker({ model: 'wall', min: '2026-03-10T10:00' });
        await type(wrapper, '10.03.2026');
        expect(emitted(wrapper)).toEqual(['2026-03-10T10:00']);
    });

    it("brings default-time down to max on an empty field's typed max day", async () => {
        const wrapper = mountPicker({
            model: 'wall',
            defaultTime: '23:00',
            max: '2026-03-10T18:00',
        });
        await type(wrapper, '10.03.2026');
        expect(emitted(wrapper)).toEqual(['2026-03-10T18:00']);
    });

    it('takes a time picked before any day when the day is typed', async () => {
        const wrapper = mountPicker({ model: 'wall' });
        await open(wrapper);
        await click(time('14:00'));
        expect(emitted(wrapper)).toEqual([]);
        await type(wrapper, '10.03.2026');
        expect(emitted(wrapper)).toEqual(['2026-03-10T14:00']);
    });

    it('still refuses a date alone outside the bounds', async () => {
        const wrapper = mountPicker({
            model: 'wall',
            modelValue: '2026-03-12T08:00',
            min: '2026-03-10T10:00',
        });
        await type(wrapper, '09.03.2026');
        expect(emitted(wrapper)).toEqual([]);
        expect(wrapper.get('[data-testid="date-field-error"]').text()).toBe(ERROR_TEXT);
    });
});

describe('DateTimePicker and the shared breakpoint', () => {
    // Fails if: the narrow screen is asked of a media query of the family's own rather than
    // through useBreakpoint, built from core's BREAKPOINTS.sm.
    it('asks the shared breakpoint', async () => {
        stubMatchMedia(true);
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' });
        await open(wrapper);

        expect(vi.mocked(useBreakpoint)).toHaveBeenCalledWith('(max-width: 639px)');
        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).not.toBeNull();
    });

    // Fails if: the default moves, which a bare `!useBreakpoint('sm')` does: it answers false
    // without matchMedia (on the server, in jsdom), and the picker would open its sheet there.
    it("keeps today's popover where matchMedia is absent", async () => {
        vi.unstubAllGlobals();
        expect(typeof window.matchMedia).toBe('undefined');
        const wrapper = mountPicker({ modelValue: '2026-11-05T13:30:00.000Z' });
        await open(wrapper);

        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).toBeNull();
        expect(document.body.querySelector('[data-date="2026-11-05"]')).not.toBeNull();
    });
});

describe('DateTimePicker types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no placeholder, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof DateTimePicker>['$props']>[] = [
            // @ts-expect-error — the field is given the picker's own `placeholder`, the typed format's
            { placeholder: 'Pick a day' },
        ];
        expect(written).toHaveLength(1);
    });
});

/**
 * Issue 178: a container of the application's own that closes on a `document` keydown and skips a
 * cancelled key. An Escape on a day or a time row of the open panel is claimed there and closes
 * the panel alone; the engine's own close runs from the window, after the document.
 */
describe('DateTimePicker Escape in the open panel, under a container on the document', () => {
    let containerClosed = 0;
    const container = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
    };
    beforeEach(() => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
    });
    afterEach(() => document.removeEventListener('keydown', container));

    it.each([
        ['a day', () => day('2027-03-31')],
        ['a time row', () => time('14:30')],
    ])('is claimed on %s and closes the panel alone', async (_name, target) => {
        const wrapper = mountPicker({ modelValue: '2027-03-31T14:30' });
        await open(wrapper);
        target().focus();
        // Vue drops an event no newer than its listener: let real time pass first.
        await new Promise((resolve) => setTimeout(resolve, 20));

        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        target().dispatchEvent(event);
        await settle();
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(input(wrapper).element);
    });
});
