import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DateRangePicker from './DateRangePicker.vue';

// The reader's zone, where 23:30 UTC on New Year's Eve is still New Year's Eve. Auckland is
// already in the new year at that moment.
process.env.TZ = 'Europe/London';

const RING = 'shadow-[inset_0_0_0_1.5px_var(--brand-alt)]';
// Today on a range's end takes the fill's ink for its ring (the owner's decision of 2026-12-25).
const RING_ON_FILL =
    'shadow-[inset_0_0_0_2px_var(--primary),inset_0_0_0_3.5px_var(--primary-foreground)]';

const mounted: VueWrapper[] = [];

beforeEach(() => {
    // Only Date is faked (see DatePicker.test.ts), and the clock keeps moving.
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-12-31T23:30:00Z'));
});

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.restoreAllMocks();
});

function mountPicker(props: Record<string, unknown> = {}) {
    const wrapper: VueWrapper = mount(DateRangePicker, {
        props: {
            from: '',
            to: '',
            ...props,
            'onUpdate:from': (value: string) => wrapper.setProps({ from: value }),
            'onUpdate:to': (value: string) => wrapper.setProps({ to: value }),
        },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

async function settle(): Promise<void> {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await flushPromises();
}

async function open(wrapper: VueWrapper): Promise<void> {
    await wrapper.get('[data-testid="date-field-open"]').trigger('click');
    await settle();
}

function preset(key: string): HTMLElement {
    return document.body.querySelector<HTMLElement>(`[data-testid="date-range-preset-${key}"]`)!;
}

function ranges(wrapper: VueWrapper): unknown[] {
    return (wrapper.emitted('update:range') ?? []).map((args) => args[0]);
}

function ringed(): string[] {
    return [
        ...new Set(
            [...document.body.querySelectorAll<HTMLElement>('[data-date]')]
                .filter(
                    (cell) =>
                        cell.className.includes(RING) || cell.className.includes(RING_ON_FILL),
                )
                .map((cell) => cell.dataset.date!),
        ),
    ];
}

describe('DateRangePicker takes the zone that decides today', () => {
    it("rings the zone's today, and its presets count from it", async () => {
        const wrapper = mountPicker({ timeZone: 'Pacific/Auckland' });
        await open(wrapper);
        expect(ringed()).toEqual(['2027-01-01']);

        preset('thisMonth').click();
        await settle();
        expect(ranges(wrapper)).toEqual([{ from: '2027-01-01', to: '2027-01-31' }]);
    });

    it("keeps the reader's today without the prop", async () => {
        const wrapper = mountPicker();
        await open(wrapper);
        expect(ringed()).toEqual(['2026-12-31']);

        preset('thisMonth').click();
        await settle();
        expect(ranges(wrapper)).toEqual([{ from: '2026-12-01', to: '2026-12-31' }]);
    });

    it("marks the preset the range equals in the zone's month", async () => {
        const inZone = mountPicker({
            timeZone: 'Pacific/Auckland',
            from: '2027-01-01',
            to: '2027-01-31',
        });
        await open(inZone);
        expect(preset('thisMonth').getAttribute('aria-pressed')).toBe('true');
        inZone.unmount();
        mounted.splice(mounted.indexOf(inZone), 1);
        document.body.innerHTML = '';

        const local = mountPicker({ from: '2027-01-01', to: '2027-01-31' });
        await open(local);
        expect(preset('thisMonth').getAttribute('aria-pressed')).toBe('false');
    });

    it("reads a typed two-digit year against the zone's year", async () => {
        const wrapper = mountPicker({ timeZone: 'Pacific/Auckland' });
        const input = wrapper.get<HTMLInputElement>('input');
        await input.setValue('1.1.37');
        await input.trigger('blur');
        expect(ranges(wrapper)).toEqual([{ from: '2037-01-01', to: '2037-01-01' }]);
    });

    it('follows the prop when it changes', async () => {
        const wrapper = mountPicker({ from: '2027-01-01', to: '2027-01-31' });
        await open(wrapper);
        expect(preset('thisMonth').getAttribute('aria-pressed')).toBe('false');

        await wrapper.setProps({ timeZone: 'Pacific/Auckland' });
        await settle();
        expect(preset('thisMonth').getAttribute('aria-pressed')).toBe('true');
        expect(ringed()).toEqual(['2027-01-01']);
    });

    it("falls back to the reader's today for an unknown zone, and warns once", async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mountPicker({ timeZone: 'Atlantis/Lost_City' });
        mountPicker({ timeZone: 'Atlantis/Lost_City' });
        await open(wrapper);
        preset('today').click();
        await settle();

        expect(ranges(wrapper)).toEqual([{ from: '2026-12-31', to: '2026-12-31' }]);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]![0]).toContain(
            '`DateRangePicker` was given `time-zone="Atlantis/Lost_City"`',
        );
    });
});
