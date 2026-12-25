import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { DateRangePicker, type DateRangePickerProps } from './DateRangePicker';

installDomShims();

// The reader's zone, where 23:30 UTC on New Year's Eve is still New Year's Eve. Auckland is
// already in the new year at that moment.
process.env.TZ = 'Europe/London';

const RING = 'shadow-[inset_0_0_0_1.5px_var(--brand-alt)]';
// Today on a range's end takes the fill's ink for its ring (the owner's decision of 2026-12-25).
const RING_ON_FILL =
    'shadow-[inset_0_0_0_2px_var(--primary),inset_0_0_0_3.5px_var(--primary-foreground)]';

beforeEach(() => {
    // Only Date is faked (see DateRangePicker.test.tsx), and the clock keeps moving.
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-12-31T23:30:00Z'));
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.restoreAllMocks();
});

type Range = { from: string; to: string };

/** Rendered keeping its own range; `ranges` is every range it reported. */
function renderPicker(props: Partial<DateRangePickerProps> = {}) {
    const ranges: Range[] = [];
    const element = (next: Partial<DateRangePickerProps>) => (
        <DateRangePicker {...next} onRangeChange={(range) => ranges.push(range)} />
    );
    const result = render(element(props));
    const rerender = (next: Partial<DateRangePickerProps>) => result.rerender(element(next));
    return { ...result, ranges, rerender };
}

const panel = () => document.body.querySelector('[data-testid="date-picker-panel"]');

async function open(container: HTMLElement): Promise<void> {
    fireEvent.click(container.querySelector('[data-testid="date-field-open"]')!);
    await waitFor(() => expect(panel()).not.toBeNull());
}

function preset(key: string): HTMLElement {
    return document.body.querySelector<HTMLElement>(`[data-testid="date-range-preset-${key}"]`)!;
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
        const { container, ranges } = renderPicker({ timeZone: 'Pacific/Auckland' });
        await open(container);
        expect(ringed()).toEqual(['2027-01-01']);

        fireEvent.click(preset('thisMonth'));
        expect(ranges).toEqual([{ from: '2027-01-01', to: '2027-01-31' }]);
    });

    it("keeps the reader's today without the prop", async () => {
        const { container, ranges } = renderPicker();
        await open(container);
        expect(ringed()).toEqual(['2026-12-31']);

        fireEvent.click(preset('thisMonth'));
        expect(ranges).toEqual([{ from: '2026-12-01', to: '2026-12-31' }]);
    });

    it("marks the preset the range equals in the zone's month", async () => {
        const inZone = renderPicker({
            timeZone: 'Pacific/Auckland',
            defaultFrom: '2027-01-01',
            defaultTo: '2027-01-31',
        });
        await open(inZone.container);
        expect(preset('thisMonth').getAttribute('aria-pressed')).toBe('true');
        inZone.unmount();

        const local = renderPicker({ defaultFrom: '2027-01-01', defaultTo: '2027-01-31' });
        await open(local.container);
        expect(preset('thisMonth').getAttribute('aria-pressed')).toBe('false');
    });

    it("reads a typed two-digit year against the zone's year", () => {
        const { container, ranges } = renderPicker({ timeZone: 'Pacific/Auckland' });
        const input = container.querySelector('input')!;
        fireEvent.change(input, { target: { value: '1.1.37' } });
        fireEvent.blur(input);
        expect(ranges).toEqual([{ from: '2037-01-01', to: '2037-01-01' }]);
    });

    it('follows the prop when it changes', async () => {
        const props = { defaultFrom: '2027-01-01', defaultTo: '2027-01-31' };
        const { container, rerender } = renderPicker(props);
        await open(container);
        expect(preset('thisMonth').getAttribute('aria-pressed')).toBe('false');

        rerender({ ...props, timeZone: 'Pacific/Auckland' });
        expect(preset('thisMonth').getAttribute('aria-pressed')).toBe('true');
        expect(ringed()).toEqual(['2027-01-01']);
    });

    it("falls back to the reader's today for an unknown zone, and warns once", async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { container, ranges } = renderPicker({ timeZone: 'Atlantis/Lost_City' });
        renderPicker({ timeZone: 'Atlantis/Lost_City' });
        await open(container);
        fireEvent.click(preset('today'));

        expect(ranges).toEqual([{ from: '2026-12-31', to: '2026-12-31' }]);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]![0]).toContain(
            '`DateRangePicker` was given `timeZone="Atlantis/Lost_City"`',
        );
    });
});
