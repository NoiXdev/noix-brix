import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { provideUiLabels } from '../../labels';
import CalendarPanel from '../date-picker/CalendarPanel.vue';
import Dialog from '../dialog/Dialog.vue';
import DateRangePicker from './DateRangePicker.vue';
import { useBreakpoint } from '../../lib/useBreakpoint';

// A transparent spy: every suite below runs the real composable, and the breakpoint case reads
// which query the picker handed it.
vi.mock('../../lib/useBreakpoint', async (actual) => {
    const real = await actual<typeof import('../../lib/useBreakpoint')>();
    return { useBreakpoint: vi.fn(real.useBreakpoint) };
});

const ERROR_TEXT = 'Enter a valid date (DD.MM.YYYY).';

const mounted: VueWrapper[] = [];

beforeEach(() => {
    // Only Date is faked (see DatePicker.test.ts): reka runs on real timers, and the clock keeps
    // moving. Today is 03.11.2026.
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 10, 3, 12));
    document.documentElement.lang = 'en';
});

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.documentElement.lang = '';
});

/** Mounted to the document (reka teleports the panel to <body>), with both v-models wired back. */
function mountPicker(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const wrapper: VueWrapper = mount(DateRangePicker, {
        props: {
            from: '',
            to: '',
            ...props,
            'onUpdate:from': (value: string) => wrapper.setProps({ from: value }),
            'onUpdate:to': (value: string) => wrapper.setProps({ to: value }),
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

async function clickDay(iso: string): Promise<void> {
    day(iso).click();
    await settle();
}

async function clickPrev(): Promise<void> {
    find('button[aria-label="Previous month"]').click();
    await settle();
}

function emitted(
    wrapper: VueWrapper,
    name: 'update:from' | 'update:to' | 'update:range',
): unknown[] {
    return (wrapper.emitted(name) ?? []).map((args) => args[0]);
}

/** Opens an empty picker on October 2026 / November 2026 (today is in November). */
async function openOnOctober(props: Record<string, unknown> = {}) {
    const wrapper = mountPicker(props);
    await open(wrapper);
    await clickPrev();
    return wrapper;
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

describe('DateRangePicker presets', () => {
    it('lists the presets in order', async () => {
        const wrapper = mountPicker();
        await open(wrapper);

        const presets = [...document.body.querySelectorAll('[data-testid^="date-range-preset-"]')];
        expect(presets.map((p) => p.getAttribute('data-testid'))).toEqual([
            'date-range-preset-today',
            'date-range-preset-thisWeek',
            'date-range-preset-thisMonth',
            'date-range-preset-lastMonth',
            'date-range-preset-last30Days',
            'date-range-preset-thisYear',
            'date-range-preset-lastYear',
        ]);
        expect(presets.map((p) => p.textContent?.trim())).toEqual([
            'Today',
            'This week',
            'This month',
            'Last month',
            'Last 30 days',
            'This year',
            'Last year',
        ]);
    });

    it('commits the last month and closes', async () => {
        const wrapper = mountPicker();
        await open(wrapper);
        find('[data-testid="date-range-preset-lastMonth"]').click();
        await settle();

        expect(emitted(wrapper, 'update:from')).toEqual(['2026-10-01']);
        expect(emitted(wrapper, 'update:to')).toEqual(['2026-10-31']);
        expect(input(wrapper).element.value).toBe('01.10.2026 – 31.10.2026');
        expect(panel()).toBeNull();
    });

    it('commits the last 30 days across the month boundary', async () => {
        const wrapper = mountPicker();
        await open(wrapper);
        find('[data-testid="date-range-preset-last30Days"]').click();
        await settle();

        expect(emitted(wrapper, 'update:from')).toEqual(['2026-10-05']);
        expect(emitted(wrapper, 'update:to')).toEqual(['2026-11-03']);
    });

    it('marks the preset that matches the current range', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(wrapper);

        expect(
            find('[data-testid="date-range-preset-lastMonth"]').getAttribute('aria-pressed'),
        ).toBe('true');
        expect(
            find('[data-testid="date-range-preset-thisMonth"]').getAttribute('aria-pressed'),
        ).toBe('false');
    });
});

describe('DateRangePicker picking days', () => {
    it('shows two months side by side with ‹ and › moving both', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(wrapper);

        const titles = () =>
            [...document.body.querySelectorAll('[data-testid="date-picker-month-title"]')].map(
                (el) => el.textContent?.trim(),
            );
        expect(titles()).toEqual(['October 2026', 'November 2026']);
        expect(document.body.querySelectorAll('table')).toHaveLength(2);
        // Plain titles instead of the header selects.
        expect(document.body.querySelector('[data-testid="date-picker-month"]')).toBeNull();

        await clickPrev();
        expect(titles()).toEqual(['September 2026', 'October 2026']);

        find('button[aria-label="Next month"]').click();
        await settle();
        find('button[aria-label="Next month"]').click();
        await settle();
        expect(titles()).toEqual(['November 2026', 'December 2026']);
    });

    it('renders every day once: the days outside a month are blank', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(wrapper);

        const dates = [...document.body.querySelectorAll('[data-date]')].map((el) =>
            el.getAttribute('data-date'),
        );
        expect(dates).toHaveLength(31 + 30);
        expect(new Set(dates).size).toBe(dates.length);
    });

    it('commits start then end, closes and shows the range', async () => {
        const wrapper = await openOnOctober();
        await clickDay('2026-10-05');
        await clickDay('2026-10-20');

        expect(emitted(wrapper, 'update:from').at(-1)).toBe('2026-10-05');
        expect(emitted(wrapper, 'update:to').at(-1)).toBe('2026-10-20');
        expect(input(wrapper).element.value).toBe('05.10.2026 – 20.10.2026');
        expect(panel()).toBeNull();
    });

    it('commits nothing and stays open after the start alone', async () => {
        const wrapper = await openOnOctober();
        await clickDay('2026-10-05');

        expect(wrapper.emitted('update:from')).toBeUndefined();
        expect(wrapper.emitted('update:to')).toBeUndefined();
        expect(panel()).not.toBeNull();
        expect(input(wrapper).element.value).toBe('from 05.10.2026');
        expect(day('2026-10-05').hasAttribute('data-range-start')).toBe(true);
    });

    it('swaps the ends when the second click is earlier', async () => {
        const wrapper = await openOnOctober();
        await clickDay('2026-10-20');
        await clickDay('2026-10-05');

        expect(emitted(wrapper, 'update:from').at(-1)).toBe('2026-10-05');
        expect(emitted(wrapper, 'update:to').at(-1)).toBe('2026-10-20');
    });

    it('takes a second click on the same day as a one-day range', async () => {
        const wrapper = await openOnOctober();
        await clickDay('2026-10-05');
        await clickDay('2026-10-05');

        expect(emitted(wrapper, 'update:from').at(-1)).toBe('2026-10-05');
        expect(emitted(wrapper, 'update:to').at(-1)).toBe('2026-10-05');
        expect(input(wrapper).element.value).toBe('05.10.2026 – 05.10.2026');
    });

    it('starts a new range when a complete one is open and a day is clicked', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(wrapper);
        await clickDay('2026-10-12');

        expect(wrapper.emitted('update:from')).toBeUndefined();
        expect(input(wrapper).element.value).toBe('from 12.10.2026');
        expect(panel()).not.toBeNull();
    });

    it('hints at picking the end while only a start is picked', async () => {
        await openOnOctober();
        expect(panel()!.textContent).not.toContain('Now pick the end date');

        await clickDay('2026-10-05');
        expect(panel()!.textContent).toContain('Now pick the end date');
    });

    it('marks the days between a picked start and end', async () => {
        await openOnOctober({ from: '2026-10-05', to: '2026-10-08' });
        expect(day('2026-10-06').hasAttribute('data-in-range')).toBe(true);
        expect(day('2026-10-05').hasAttribute('data-range-start')).toBe(true);
        expect(day('2026-10-08').hasAttribute('data-range-end')).toBe(true);
    });
});

describe('DateRangePicker at the touch size', () => {
    const root = document.documentElement;
    afterEach(() => root.removeAttribute('data-brix-control-size'));

    const grids = () => document.body.querySelectorAll('table').length;
    const layout = () => panel()?.getAttribute('data-layout');

    // Fails if: the popover keeps two months at the touch size, which with 48px days and the
    // presets is wider than a tablet's screen.
    it('draws one month with the document root at the touch size', async () => {
        root.setAttribute('data-brix-control-size', 'touch');
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(wrapper);
        expect(grids()).toBe(1);
        expect(layout()).toBe('one');
    });

    it('draws two months without it, as before', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(wrapper);
        expect(grids()).toBe(2);
        expect(layout()).toBe('two');
    });

    // Fails if: the size is read once (at setup) rather than as the calendar opens.
    it('follows the size when it changes between two opens', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(wrapper);
        expect(grids()).toBe(2);
        await input(wrapper).trigger('keydown', { key: 'Escape' });
        await settle();
        expect(panel()).toBeNull();

        root.setAttribute('data-brix-control-size', 'touch');
        await open(wrapper);
        expect(grids()).toBe(1);
        expect(layout()).toBe('one');
        await input(wrapper).trigger('keydown', { key: 'Escape' });
        await settle();
        expect(panel()).toBeNull();

        root.removeAttribute('data-brix-control-size');
        await open(wrapper);
        expect(grids()).toBe(2);
    });
});

describe('DateRangePicker closing after only a start', () => {
    it('commits the start alone on Escape', async () => {
        const wrapper = await openOnOctober();
        await clickDay('2026-10-05');
        await input(wrapper).trigger('keydown', { key: 'Escape' });
        await settle();

        expect(emitted(wrapper, 'update:from')).toEqual(['2026-10-05']);
        expect(emitted(wrapper, 'update:to').at(-1)).toBe('');
        expect(input(wrapper).element.value).toBe('from 05.10.2026');
        expect(panel()).toBeNull();
    });

    it('commits the start alone on a click outside', async () => {
        const wrapper = await openOnOctober();
        await clickDay('2026-10-05');
        document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        await settle();

        expect(emitted(wrapper, 'update:from')).toEqual(['2026-10-05']);
        expect(emitted(wrapper, 'update:to').at(-1)).toBe('');
        expect(input(wrapper).element.value).toBe('from 05.10.2026');
        expect(panel()).toBeNull();
    });

    it('drops an old end when the start alone replaces a complete range', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(wrapper);
        await clickDay('2026-10-12');
        await input(wrapper).trigger('keydown', { key: 'Escape' });
        await settle();

        expect(wrapper.props()).toMatchObject({ from: '2026-10-12', to: '' });
    });

    it('commits nothing when it is closed without a pick', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(wrapper);
        await input(wrapper).trigger('keydown', { key: 'Escape' });
        await settle();

        expect(wrapper.emitted('update:from')).toBeUndefined();
        expect(wrapper.emitted('update:to')).toBeUndefined();
    });
});

describe('DateRangePicker typing', () => {
    it('normalises a typed range on blur', async () => {
        const wrapper = mountPicker();
        await type(wrapper, '1.10.26 - 31.10.26');

        expect(emitted(wrapper, 'update:from')).toEqual(['2026-10-01']);
        expect(emitted(wrapper, 'update:to')).toEqual(['2026-10-31']);
        expect(input(wrapper).element.value).toBe('01.10.2026 – 31.10.2026');
    });

    it('takes "until" as an end alone', async () => {
        const wrapper = mountPicker();
        await type(wrapper, 'until 31.10.2026');

        expect(emitted(wrapper, 'update:from')).toEqual(['']);
        expect(emitted(wrapper, 'update:to')).toEqual(['2026-10-31']);
        expect(input(wrapper).element.value).toBe('to 31.10.2026');
    });

    it('takes "from" as a start alone', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await type(wrapper, 'from 05.10.2026');

        expect(emitted(wrapper, 'update:from')).toEqual(['2026-10-05']);
        expect(emitted(wrapper, 'update:to')).toEqual(['']);
    });

    it('takes a single date as a one-day range', async () => {
        const wrapper = mountPicker();
        await type(wrapper, '29.03.2026');

        expect(emitted(wrapper, 'update:from')).toEqual(['2026-03-29']);
        expect(emitted(wrapper, 'update:to')).toEqual(['2026-03-29']);
    });

    it('empties both ends when the text is cleared', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await type(wrapper, '');

        expect(emitted(wrapper, 'update:from')).toEqual(['']);
        expect(emitted(wrapper, 'update:to')).toEqual(['']);
    });

    it('keeps invalid text, shows the error and emits nothing', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await type(wrapper, '31.02.2026 – 03.03.2026');

        const error = wrapper.get('[data-testid="date-field-error"]');
        expect(error.text()).toBe(ERROR_TEXT);
        expect(wrapper.emitted('update:from')).toBeUndefined();
        expect(wrapper.emitted('update:to')).toBeUndefined();
        expect(input(wrapper).element.value).toBe('31.02.2026 – 03.03.2026');
        expect(input(wrapper).attributes('aria-invalid')).toBe('true');
        expect(input(wrapper).attributes('aria-describedby')).toBe(error.attributes('id'));
        expect((input(wrapper).element as HTMLInputElement).validationMessage).toBe(ERROR_TEXT);
    });

    it('commits typed text on Enter without stopping the form submit', async () => {
        const wrapper = mountPicker();
        await input(wrapper).setValue('1.10.2026 – 31.10.2026');
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        input(wrapper).element.dispatchEvent(event);

        expect(emitted(wrapper, 'update:from')).toEqual(['2026-10-01']);
        expect(emitted(wrapper, 'update:to')).toEqual(['2026-10-31']);
        expect(event.defaultPrevented).toBe(false);
    });

    it('leaves a stored range alone when the text is untouched', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await input(wrapper).trigger('blur');

        expect(wrapper.emitted('update:from')).toBeUndefined();
        expect(wrapper.emitted('update:to')).toBeUndefined();
    });

    it('replaces the text and clears the error when the model changes from outside', async () => {
        const wrapper = mountPicker();
        await type(wrapper, 'nonsense');
        expect(wrapper.find('[data-testid="date-field-error"]').exists()).toBe(true);

        await wrapper.setProps({ from: '2026-10-01', to: '2026-10-31' });

        expect(input(wrapper).element.value).toBe('01.10.2026 – 31.10.2026');
        expect(wrapper.find('[data-testid="date-field-error"]').exists()).toBe(false);
        expect(input(wrapper).attributes('aria-invalid')).toBeUndefined();
    });
});

// #261: the range field carries no typing mask, so ISO typed key by key is read at both ends,
// as a paste is. Pinned so that a mask given to it later keeps this.
describe('DateRangePicker typing ISO key by key', () => {
    async function pressAll(wrapper: VueWrapper, text: string): Promise<void> {
        const el = input(wrapper).element;
        for (const char of text) {
            el.value += char;
            el.setSelectionRange(el.value.length, el.value.length);
            el.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: char }));
            await flushPromises();
        }
    }

    it.each([
        [{ format: 'DD.MM.YYYY' }, '01.12.2026 – 31.12.2026'],
        [{ format: 'locale', locale: 'de-DE' }, '01.12.2026 – 31.12.2026'],
        [{ format: 'MM/DD/YYYY' }, '12/01/2026 – 12/31/2026'],
    ])('reads both ends with %j', async (props, shown) => {
        const wrapper = mountPicker(props);

        await pressAll(wrapper, '2026-12-01 - 2026-12-31');
        expect(input(wrapper).element.value).toBe('2026-12-01 - 2026-12-31');
        await input(wrapper).trigger('blur');

        expect(emitted(wrapper, 'update:from')).toEqual(['2026-12-01']);
        expect(emitted(wrapper, 'update:to')).toEqual(['2026-12-31']);
        expect(input(wrapper).element.value).toBe(shown);
    });

    it('reads an ISO end mixed with one in the format, on Enter', async () => {
        const wrapper = mountPicker({ format: 'DD.MM.YYYY' });

        await pressAll(wrapper, '01.12.2026 – 2026-12-31');
        await input(wrapper).trigger('keydown', { key: 'Enter' });

        expect(emitted(wrapper, 'update:from')).toEqual(['2026-12-01']);
        expect(emitted(wrapper, 'update:to')).toEqual(['2026-12-31']);
    });
});

describe('DateRangePicker clearing', () => {
    it('clears both ends from the × button', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await wrapper.get('[data-testid="date-field-clear"]').trigger('click');

        expect(emitted(wrapper, 'update:from')).toEqual(['']);
        expect(emitted(wrapper, 'update:to')).toEqual(['']);
        expect(input(wrapper).element.value).toBe('');
    });

    it('clears both ends and closes from "Clear"', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(wrapper);
        find('[data-testid="date-picker-reset"]').click();
        await settle();

        expect(emitted(wrapper, 'update:from')).toEqual(['']);
        expect(emitted(wrapper, 'update:to')).toEqual(['']);
        expect(panel()).toBeNull();
    });

    it('has no "Today" button: that is a preset here', async () => {
        const wrapper = mountPicker();
        await open(wrapper);

        expect(document.body.querySelector('[data-testid="date-picker-today"]')).toBeNull();
    });
});

describe('DateRangePicker attributes and states', () => {
    it('puts id, name, data-testid, aria-* and required on the inner input', () => {
        const wrapper = mountPicker(
            {},
            {
                id: 'range',
                name: 'range',
                'data-testid': 'filter-date-range',
                'aria-label': 'Period',
                required: true,
                style: 'width: 300px',
            },
        );
        const el = input(wrapper);

        expect(el.attributes('id')).toBe('range');
        expect(el.attributes('name')).toBe('range');
        expect(el.attributes('data-testid')).toBe('filter-date-range');
        expect(el.attributes('aria-label')).toBe('Period');
        // The syntax needs an en dash, a spaced hyphen and words, none of which a number pad has.
        expect(el.attributes('inputmode')).toBe('text');
        expect(el.element.required).toBe(true);
        expect(el.attributes('placeholder')).toBe('Select a period');
        // style goes to the outer element, not the input
        expect(wrapper.attributes('style')).toContain('width: 300px');
        expect(el.attributes('style')).toBeUndefined();
    });

    it('gives a parent aria-invalid the red border only, without error text', () => {
        const wrapper = mountPicker({}, { 'aria-invalid': 'true' });

        expect(input(wrapper).attributes('aria-invalid')).toBe('true');
        expect(wrapper.find('[data-testid="date-field-error"]').exists()).toBe(false);
    });

    it('does not open when disabled', async () => {
        const wrapper = mountPicker({ disabled: true });
        expect(input(wrapper).element.disabled).toBe(true);
        expect(wrapper.get('[data-testid="date-field-open"]').attributes('disabled')).toBeDefined();

        await open(wrapper);
        expect(panel()).toBeNull();
    });

    it('opens on ArrowDown', async () => {
        const wrapper = mountPicker();
        await input(wrapper).trigger('keydown', { key: 'ArrowDown' });
        await settle();

        expect(panel()).not.toBeNull();
    });

    it('takes its strings from the provided labels', async () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({
                    dateRangePlaceholder: 'Pick a period',
                    dateRangeFrom: 'from {date}',
                    datePresetLastMonth: 'Last month',
                });
                return () => h(DateRangePicker, { from: '2026-10-05', to: '' });
            },
        });
        const wrapper = track(mount(Host, { attachTo: document.body }));
        await settle();
        expect(wrapper.get('input').element.value).toBe('from 05.10.2026');

        await wrapper.get('[data-testid="date-field-open"]').trigger('click');
        await settle();
        expect(find('[data-testid="date-range-preset-lastMonth"]').textContent?.trim()).toBe(
            'Last month',
        );
    });
});

describe('DateRangePicker inside a dialog', () => {
    it('picking a range does not close the dialog', async () => {
        const dialogOpen = ref(true);
        const from = ref('');
        const to = ref('');
        const Harness = defineComponent({
            setup() {
                return () =>
                    h(
                        Dialog,
                        {
                            open: dialogOpen.value,
                            title: 'Filter the report',
                            'onUpdate:open': (v: boolean) => (dialogOpen.value = v),
                        },
                        {
                            default: () =>
                                h(DateRangePicker, {
                                    from: from.value,
                                    to: to.value,
                                    'onUpdate:from': (v: string) => (from.value = v),
                                    'onUpdate:to': (v: string) => (to.value = v),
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

        find('[data-testid="date-range-preset-lastMonth"]').dispatchEvent(
            new Event('pointerdown', { bubbles: true }),
        );
        find('[data-testid="date-range-preset-lastMonth"]').click();
        await settle();

        expect(from.value).toBe('2026-10-01');
        expect(to.value).toBe('2026-10-31');
        expect(dialogOpen.value).toBe(true);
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
                            title: 'Filter the report',
                            'onUpdate:open': (v: boolean) => (dialogOpen.value = v),
                        },
                        { default: () => h(DateRangePicker, { from: '', to: '' }) },
                    );
            },
        });
        track(mount(Harness, { attachTo: document.body }));
        await settle();
        find('[data-testid="date-field-open"]').click();
        await settle();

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

describe('DateRangePicker on a phone', () => {
    it('opens a bottom sheet with one month and large days', async () => {
        const matchMedia = stubMatchMedia(true);
        // Not "Last month" already: the preset below must change the value to emit.
        const wrapper = mountPicker({ from: '2026-10-05', to: '2026-10-20' });
        await open(wrapper);

        // The two-month popover is about 724px wide, so the sheet starts below 768px.
        expect(matchMedia).toHaveBeenCalledWith('(max-width: 767px)');
        const sheet = find('[data-testid="date-field-sheet"]');
        expect(sheet.contains(panel())).toBe(true);
        expect(document.body.querySelectorAll('table')).toHaveLength(1);
        expect(day('2026-10-15').className).toContain('h-10');

        find('[data-testid="date-range-preset-lastMonth"]').click();
        await settle();
        expect(emitted(wrapper, 'update:to')).toEqual(['2026-10-31']);
        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).toBeNull();
    });
});

describe('DateRangePicker update:range', () => {
    // Filter views apply both sides at once; a commit is exactly one update:range.
    it('emits one range for a preset', async () => {
        const wrapper = mountPicker();
        await open(wrapper);
        find('[data-testid="date-range-preset-lastMonth"]').click();
        await settle();

        expect(emitted(wrapper, 'update:range')).toEqual([
            { from: '2026-10-01', to: '2026-10-31' },
        ]);
    });

    it('emits one range for a typed range', async () => {
        const wrapper = mountPicker();
        await type(wrapper, '1.10.26 - 31.10.26');

        expect(emitted(wrapper, 'update:range')).toEqual([
            { from: '2026-10-01', to: '2026-10-31' },
        ]);
    });

    it('emits one range for a typed end alone', async () => {
        const wrapper = mountPicker();
        await type(wrapper, 'until 31.10.2026');

        expect(emitted(wrapper, 'update:range')).toEqual([{ from: '', to: '2026-10-31' }]);
    });

    it('emits one ordered range when the second click is earlier', async () => {
        const wrapper = await openOnOctober();
        await clickDay('2026-10-20');
        expect(emitted(wrapper, 'update:range')).toEqual([]);
        await clickDay('2026-10-05');

        expect(emitted(wrapper, 'update:range')).toEqual([
            { from: '2026-10-05', to: '2026-10-20' },
        ]);
    });

    it('emits one start-only range when closed after the first click', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(wrapper);
        await clickDay('2026-10-12');
        await input(wrapper).trigger('keydown', { key: 'Escape' });
        await settle();

        expect(emitted(wrapper, 'update:range')).toEqual([{ from: '2026-10-12', to: '' }]);
    });

    it('emits one empty range for "Clear" and for ×', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(wrapper);
        find('[data-testid="date-picker-reset"]').click();
        await settle();
        expect(emitted(wrapper, 'update:range')).toEqual([{ from: '', to: '' }]);

        await wrapper.setProps({ from: '2026-10-01', to: '2026-10-31' });
        await wrapper.get('[data-testid="date-field-clear"]').trigger('click');
        expect(emitted(wrapper, 'update:range')).toEqual([
            { from: '', to: '' },
            { from: '', to: '' },
        ]);
    });

    it('emits update:range before the from/to pair is applied', async () => {
        const order: string[] = [];
        const wrapper = mount(DateRangePicker, {
            props: {
                from: '',
                to: '',
                'onUpdate:range': () => order.push('range'),
                'onUpdate:from': () => order.push('from'),
                'onUpdate:to': () => order.push('to'),
            },
            attachTo: document.body,
        });
        track(wrapper);
        await type(wrapper, '1.10.2026 - 31.10.2026');

        expect(order).toEqual(['range', 'from', 'to']);
    });
});

describe('DateRangePicker never commits a reversed range', () => {
    function everyRange(wrapper: VueWrapper): { from: string; to: string }[] {
        return emitted(wrapper, 'update:range') as { from: string; to: string }[];
    }

    it('orders an end picked before the start, on every event it emits', async () => {
        const wrapper = await openOnOctober();
        await clickDay('2026-10-20');
        await clickDay('2026-10-05');

        const from = emitted(wrapper, 'update:from');
        const to = emitted(wrapper, 'update:to');
        expect(from).toEqual(['2026-10-05']);
        expect(to).toEqual(['2026-10-20']);
        for (const range of everyRange(wrapper)) {
            expect(range.from <= range.to).toBe(true);
        }
    });

    it('orders a typed range whose end comes before its start', async () => {
        const wrapper = mountPicker();
        await type(wrapper, '31.10.2026 – 01.10.2026');

        expect(everyRange(wrapper)).toEqual([{ from: '2026-10-01', to: '2026-10-31' }]);
        expect(input(wrapper).element.value).toBe('01.10.2026 – 31.10.2026');
    });

    it('orders a second typed range that is reversed, replacing an existing one', async () => {
        const wrapper = mountPicker({ from: '2026-10-20', to: '2026-10-25' });
        await type(wrapper, '05.10.2026 – 01.10.2026');

        expect(everyRange(wrapper)).toEqual([{ from: '2026-10-01', to: '2026-10-05' }]);
    });
});

describe('DateRangePicker no-op commits', () => {
    // A commit that equals the shown range emits nothing: a filter view would reload for nothing.
    function events(wrapper: VueWrapper): unknown[] {
        return [
            ...emitted(wrapper, 'update:range'),
            ...emitted(wrapper, 'update:from'),
            ...emitted(wrapper, 'update:to'),
        ];
    }

    it('emits nothing for a preset that is already set, and still closes', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(wrapper);
        find('[data-testid="date-range-preset-lastMonth"]').click();
        await settle();

        expect(events(wrapper)).toEqual([]);
        expect(panel()).toBeNull();
        expect(input(wrapper).element.value).toBe('01.10.2026 – 31.10.2026');
    });

    it('emits nothing for "Clear" on an empty value, and still closes', async () => {
        const wrapper = mountPicker();
        await open(wrapper);
        find('[data-testid="date-picker-reset"]').click();
        await settle();

        expect(events(wrapper)).toEqual([]);
        expect(panel()).toBeNull();
    });

    it('emits nothing for a picked pair equal to the current range', async () => {
        const wrapper = mountPicker({ from: '2026-10-05', to: '2026-10-20' });
        await open(wrapper);
        await clickDay('2026-10-20');
        await clickDay('2026-10-05');

        expect(events(wrapper)).toEqual([]);
        expect(panel()).toBeNull();
        expect(input(wrapper).element.value).toBe('05.10.2026 – 20.10.2026');
    });

    it('emits nothing when a start alone equal to the current one is closed', async () => {
        const wrapper = mountPicker({ from: '2026-10-05', to: '' });
        await open(wrapper);
        await clickDay('2026-10-05');
        await input(wrapper).trigger('keydown', { key: 'Escape' });
        await settle();

        expect(events(wrapper)).toEqual([]);
        expect(input(wrapper).element.value).toBe('from 05.10.2026');
    });

    it('emits nothing for typed text that reads as the current range, and normalises it', async () => {
        const wrapper = mountPicker({ from: '2026-10-01', to: '2026-10-31' });
        await type(wrapper, '1.10.26 - 31.10.26');

        expect(events(wrapper)).toEqual([]);
        expect(input(wrapper).element.value).toBe('01.10.2026 – 31.10.2026');
    });

    it('still emits a pair that differs from the current range', async () => {
        const wrapper = mountPicker({ from: '2026-10-05', to: '2026-10-20' });
        await open(wrapper);
        await clickDay('2026-10-05');
        await clickDay('2026-10-21');

        expect(emitted(wrapper, 'update:range')).toEqual([
            { from: '2026-10-05', to: '2026-10-21' },
        ]);
    });
});

describe('DateRangePicker timezone', () => {
    it.each([
        ['29.03.2026', '2026-03-29'],
        ['25.10.2026', '2026-10-25'],
    ])('keeps the DST day %s as %s when typed as the end', async (text, iso) => {
        const wrapper = mountPicker();
        await type(wrapper, `until ${text}`);

        expect(emitted(wrapper, 'update:to')).toEqual([iso]);
    });
});

describe('CalendarPanel with two months', () => {
    function mountPanel(props: Record<string, unknown>) {
        return track(
            mount(CalendarPanel, { props: { selected: '', ...props }, attachTo: document.body }),
        );
    }

    it('lays the months out with titles, ‹ on the left and › on the right', async () => {
        const wrapper = mountPanel({
            months: 2,
            range: { from: '2026-10-05', to: '' },
        });
        // The document's language (`en`, set above) is read once the panel has mounted.
        await nextTick();
        const titles = wrapper.findAll('[data-testid="date-picker-month-title"]');

        expect(titles.map((t) => t.text())).toEqual(['October 2026', 'November 2026']);
        expect(wrapper.findAll('button[aria-label="Previous month"]')).toHaveLength(1);
        expect(wrapper.findAll('button[aria-label="Next month"]')).toHaveLength(1);
        expect(wrapper.find('[data-testid="date-picker-month"]').exists()).toBe(false);
    });

    it('emits pick for each day clicked, once per date', async () => {
        const wrapper = mountPanel({ months: 2, range: { from: '2026-10-05', to: '' } });
        await wrapper.get('[data-date="2026-10-31"]').trigger('click');
        await wrapper.get('[data-date="2026-11-01"]').trigger('click');

        expect(wrapper.emitted('pick')).toEqual([['2026-10-31'], ['2026-11-01']]);
    });

    it('gives the blank outside days the height of a day, so the panel does not jump', () => {
        const blanks = (props: Record<string, unknown>) =>
            mountPanel({ months: 2, range: { from: '', to: '' }, ...props }).findAll(
                'td[aria-hidden="true"]',
            );

        expect(blanks({}).length).toBeGreaterThan(0);
        expect(blanks({}).every((td) => td.classes('h-8'))).toBe(true);
        expect(blanks({ large: true }).every((td) => td.classes('h-10'))).toBe(true);
    });

    it('shows a hint in the footer instead of "Today" when given', () => {
        const wrapper = mountPanel({
            months: 2,
            range: { from: '2026-10-05', to: '' },
            hint: 'Now pick the end date',
        });

        expect(wrapper.text()).toContain('Now pick the end date');
        expect(wrapper.find('[data-testid="date-picker-today"]').exists()).toBe(false);
    });
});

describe('DateRangePicker locale, format and wording', () => {
    it("keeps today's text and presets without the new props", async () => {
        const wrapper = mountPicker({ from: '2026-11-02', to: '2026-11-08' });
        expect(input(wrapper).element.value).toBe('02.11.2026 – 08.11.2026');
        expect(input(wrapper).attributes('placeholder')).toBe('Select a period');

        await open(wrapper);
        expect(
            find('[data-testid="date-range-preset-thisWeek"]').getAttribute('aria-pressed'),
        ).toBe('true');
    });

    it('reads text worded by the catalogue', async () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({ dateRangeFrom: 'starting {date}' });
                return () =>
                    h(DateRangePicker, {
                        from: '',
                        to: '',
                        'onUpdate:range': (range: unknown) => ranges.push(range),
                    });
            },
        });
        const ranges: unknown[] = [];
        const wrapper = track(mount(Host, { attachTo: document.body }));
        await wrapper.get('input').setValue('starting 05.03.2026');
        await wrapper.get('input').trigger('blur');

        expect(ranges).toEqual([{ from: '2026-03-05', to: '' }]);
        expect(wrapper.find('[data-testid="date-field-error"]').exists()).toBe(false);
        expect(wrapper.get('input').element.value).toBe('starting 05.03.2026');
    });

    it('reads back its own text for labels with no space beside the date', async () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({ dateRangeFrom: '{date}から', dateRangeTo: '≤{date}' });
                return () =>
                    h(DateRangePicker, {
                        from: '2026-03-05',
                        to: '',
                        'onUpdate:range': (range: unknown) => ranges.push(range),
                    });
            },
        });
        const ranges: unknown[] = [];
        const wrapper = track(mount(Host, { attachTo: document.body }));
        expect(wrapper.get('input').element.value).toBe('05.03.2026から');

        await wrapper.get('input').setValue('06.03.2026から');
        await wrapper.get('input').trigger('blur');
        await wrapper.get('input').setValue('≤07.03.2026');
        await wrapper.get('input').trigger('blur');

        expect(ranges).toEqual([
            { from: '2026-03-06', to: '' },
            { from: '', to: '2026-03-07' },
        ]);
        expect(wrapper.find('[data-testid="date-field-error"]').exists()).toBe(false);
    });

    it('shows and reads the range month first', async () => {
        const wrapper = mountPicker({ format: 'MM/DD/YYYY', from: '2026-03-01', to: '2026-03-31' });
        expect(input(wrapper).element.value).toBe('03/01/2026 – 03/31/2026');

        await type(wrapper, '04/01/2026 – 04/30/2026');
        expect(emitted(wrapper, 'update:range')).toEqual([
            { from: '2026-04-01', to: '2026-04-30' },
        ]);

        await type(wrapper, '13/01/2026');
        expect(wrapper.get('[data-testid="date-field-error"]').text()).toBe(
            'Enter a valid date (MM/DD/YYYY).',
        );
    });

    it('marks This week from Sunday for weekStart sun', async () => {
        const wrapper = mountPicker({ weekStart: 'sun', from: '2026-11-01', to: '2026-11-07' });
        await open(wrapper);

        expect(
            find('[data-testid="date-range-preset-thisWeek"]').getAttribute('aria-pressed'),
        ).toBe('true');
        expect(document.body.querySelector('thead th')?.textContent?.trim()).toBe('Sun');
    });

    it('commits This week from Sunday for weekStart locale in en-US', async () => {
        const wrapper = mountPicker({ weekStart: 'locale', locale: 'en-US' });
        await open(wrapper);
        find('[data-testid="date-range-preset-thisWeek"]').click();
        await settle();

        expect(emitted(wrapper, 'update:range')).toEqual([
            { from: '2026-11-01', to: '2026-11-07' },
        ]);
    });
});

describe('DateRangePicker and the shared breakpoint', () => {
    // Fails if: the narrow screen is asked of a media query of the family's own rather than
    // through useBreakpoint, built from core's BREAKPOINTS.md.
    it('asks the shared breakpoint', async () => {
        stubMatchMedia(true);
        const wrapper = mountPicker({ from: '2026-10-05', to: '2026-10-20' });
        await open(wrapper);

        expect(vi.mocked(useBreakpoint)).toHaveBeenCalledWith('(max-width: 767px)');
        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).not.toBeNull();
    });

    // Fails if: the default moves, which a bare `!useBreakpoint('md')` does: it answers false
    // without matchMedia (on the server, in jsdom), and the picker would open its sheet there.
    it("keeps today's popover where matchMedia is absent", async () => {
        vi.unstubAllGlobals();
        expect(typeof window.matchMedia).toBe('undefined');
        const wrapper = mountPicker({ from: '2026-10-05', to: '2026-10-20' });
        await open(wrapper);

        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).toBeNull();
        expect(document.body.querySelector('[data-date="2026-10-15"]')).not.toBeNull();
    });
});

describe('DateRangePicker types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no placeholder, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof DateRangePicker>['$props']>[] = [
            // @ts-expect-error — the field is given the picker's own `placeholder`
            { placeholder: 'Pick a day' },
        ];
        expect(written).toHaveLength(1);
    });
});
