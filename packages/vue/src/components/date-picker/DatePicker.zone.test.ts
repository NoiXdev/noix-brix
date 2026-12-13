import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DatePicker from './DatePicker.vue';
import UntilDatePicker from './UntilDatePicker.vue';

// The reader's zone, where 23:30 UTC on New Year's Eve is still New Year's Eve. Auckland is
// already in the new year at that moment.
process.env.TZ = 'Europe/London';

const RING = 'shadow-[inset_0_0_0_1.5px_var(--brand-alt)]';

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
    const wrapper: VueWrapper = mount(DatePicker, {
        props: {
            modelValue: '',
            ...props,
            'onUpdate:modelValue': (value: string) => wrapper.setProps({ modelValue: value }),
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

async function pressToday(): Promise<void> {
    document.body.querySelector<HTMLElement>('[data-testid="date-picker-today"]')!.click();
    await settle();
}

function emitted(wrapper: VueWrapper): unknown[] {
    return (wrapper.emitted('update:modelValue') ?? []).map((args) => args[0]);
}

function ringed(): string[] {
    return [...document.body.querySelectorAll<HTMLElement>('[data-date]')]
        .filter((cell) => cell.className.includes(RING))
        .map((cell) => cell.dataset.date!);
}

async function type(wrapper: VueWrapper, text: string): Promise<void> {
    const input = wrapper.get<HTMLInputElement>('input');
    await input.setValue(text);
    await input.trigger('blur');
}

describe('DatePicker takes the zone that decides today', () => {
    it("rings and picks the zone's today", async () => {
        const wrapper = mountPicker({ timeZone: 'Pacific/Auckland' });
        await open(wrapper);
        expect(ringed()).toEqual(['2027-01-01']);

        await pressToday();
        expect(emitted(wrapper)).toEqual(['2027-01-01']);
    });

    it("keeps the reader's today without the prop", async () => {
        const wrapper = mountPicker();
        await open(wrapper);
        expect(ringed()).toEqual(['2026-12-31']);

        await pressToday();
        expect(emitted(wrapper)).toEqual(['2026-12-31']);
    });

    it("reads a typed two-digit year against the zone's year", async () => {
        const inZone = mountPicker({ timeZone: 'Pacific/Auckland' });
        await type(inZone, '1.1.37');
        expect(emitted(inZone)).toEqual(['2037-01-01']);

        const local = mountPicker();
        await type(local, '1.1.37');
        expect(emitted(local)).toEqual(['1937-01-01']);
    });

    it('follows the prop when it changes', async () => {
        const wrapper = mountPicker();
        await wrapper.setProps({ timeZone: 'Pacific/Auckland' });
        await open(wrapper);
        expect(ringed()).toEqual(['2027-01-01']);

        await pressToday();
        expect(emitted(wrapper)).toEqual(['2027-01-01']);
    });

    it('moves the ring of an open calendar when the zone changes', async () => {
        const wrapper = mountPicker({ timeZone: 'Pacific/Auckland', modelValue: '2026-12-20' });
        await open(wrapper);
        // December on show, with the first days of January after it.
        expect(ringed()).toEqual(['2027-01-01']);

        await wrapper.setProps({ timeZone: 'America/Los_Angeles' });
        await settle();
        expect(ringed()).toEqual(['2026-12-31']);
    });

    it("falls back to the reader's today for an unknown zone, and warns once", async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mountPicker({ timeZone: 'Atlantis/Lost_City' });
        mountPicker({ timeZone: 'Atlantis/Lost_City' });
        await open(wrapper);
        await pressToday();

        expect(emitted(wrapper)).toEqual(['2026-12-31']);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]![0]).toContain(
            '`DatePicker` was given `time-zone="Atlantis/Lost_City"`',
        );
    });
});

describe('UntilDatePicker takes the zone that decides today', () => {
    function mountUntil(props: Record<string, unknown> = {}) {
        const wrapper: VueWrapper = mount(UntilDatePicker, {
            props: {
                modelValue: '',
                openEnd: false,
                ...props,
                'onUpdate:modelValue': (value: string) => wrapper.setProps({ modelValue: value }),
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        return wrapper;
    }

    it("passes the zone to its field, whose Today picks the zone's today", async () => {
        const wrapper = mountUntil({ timeZone: 'Pacific/Auckland' });
        expect(wrapper.getComponent(DatePicker).props('timeZone')).toBe('Pacific/Auckland');

        await open(wrapper);
        expect(ringed()).toEqual(['2027-01-01']);
        await pressToday();
        expect(emitted(wrapper)).toEqual(['2027-01-01']);
    });

    it('warns once under its own name for an unknown zone, and passes none on', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mountUntil({ timeZone: 'Atlantis/Sunken_Pier' });
        mountUntil({ timeZone: 'Atlantis/Sunken_Pier' });

        expect(wrapper.getComponent(DatePicker).props('timeZone')).toBeUndefined();
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]![0]).toContain(
            '`UntilDatePicker` was given `time-zone="Atlantis/Sunken_Pier"`',
        );
    });
});
