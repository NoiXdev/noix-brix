import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { DatePicker, type DatePickerProps } from './DatePicker';
import { UntilDatePicker, type UntilDatePickerProps } from './UntilDatePicker';

installDomShims();

// The reader's zone, where 23:30 UTC on New Year's Eve is still New Year's Eve. Auckland is
// already in the new year at that moment.
process.env.TZ = 'Europe/London';

const RING = 'shadow-[inset_0_0_0_1.5px_var(--brand-alt)]';

beforeEach(() => {
    // Only Date is faked (see DatePicker.test.tsx), and the clock keeps moving.
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-12-31T23:30:00Z'));
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.restoreAllMocks();
});

const panel = () => document.body.querySelector('[data-testid="date-picker-panel"]');

/** Rendered keeping its own value; `emitted` is every value it reported. */
function renderPicker(props: Partial<DatePickerProps> = {}) {
    const emitted: string[] = [];
    const element = (next: Partial<DatePickerProps>) => (
        <DatePicker {...next} onValueChange={(value) => emitted.push(value)} />
    );
    const result = render(element(props));
    const rerender = (next: Partial<DatePickerProps>) => result.rerender(element(next));
    return { ...result, emitted, rerender };
}

async function open(container: HTMLElement): Promise<void> {
    fireEvent.click(container.querySelector('[data-testid="date-field-open"]')!);
    await waitFor(() => expect(panel()).not.toBeNull());
}

function pressToday(): void {
    fireEvent.click(document.body.querySelector('[data-testid="date-picker-today"]')!);
}

function ringed(): string[] {
    return [...document.body.querySelectorAll<HTMLElement>('[data-date]')]
        .filter((cell) => cell.className.includes(RING))
        .map((cell) => cell.dataset.date!);
}

function type(container: HTMLElement, text: string): void {
    const input = container.querySelector('input')!;
    fireEvent.change(input, { target: { value: text } });
    fireEvent.blur(input);
}

describe('DatePicker takes the zone that decides today', () => {
    it("rings and picks the zone's today", async () => {
        const { container, emitted } = renderPicker({ timeZone: 'Pacific/Auckland' });
        await open(container);
        expect(ringed()).toEqual(['2027-01-01']);

        pressToday();
        expect(emitted).toEqual(['2027-01-01']);
    });

    it("keeps the reader's today without the prop", async () => {
        const { container, emitted } = renderPicker();
        await open(container);
        expect(ringed()).toEqual(['2026-12-31']);

        pressToday();
        expect(emitted).toEqual(['2026-12-31']);
    });

    it("reads a typed two-digit year against the zone's year", () => {
        const inZone = renderPicker({ timeZone: 'Pacific/Auckland' });
        type(inZone.container, '1.1.37');
        expect(inZone.emitted).toEqual(['2037-01-01']);

        const local = renderPicker();
        type(local.container, '1.1.37');
        expect(local.emitted).toEqual(['1937-01-01']);
    });

    it('follows the prop when it changes', async () => {
        const { container, emitted, rerender } = renderPicker();
        rerender({ timeZone: 'Pacific/Auckland' });
        await open(container);
        expect(ringed()).toEqual(['2027-01-01']);

        pressToday();
        expect(emitted).toEqual(['2027-01-01']);
    });

    it('moves the ring of an open calendar when the zone changes', async () => {
        const { container, rerender } = renderPicker({
            timeZone: 'Pacific/Auckland',
            defaultValue: '2026-12-20',
        });
        await open(container);
        // December on show, with the first days of January after it.
        expect(ringed()).toEqual(['2027-01-01']);

        act(() => rerender({ timeZone: 'America/Los_Angeles', defaultValue: '2026-12-20' }));
        expect(ringed()).toEqual(['2026-12-31']);
    });

    it("falls back to the reader's today for an unknown zone, and warns once", async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { container, emitted } = renderPicker({ timeZone: 'Atlantis/Lost_City' });
        renderPicker({ timeZone: 'Atlantis/Lost_City' });
        await open(container);
        pressToday();

        expect(emitted).toEqual(['2026-12-31']);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]![0]).toContain(
            '`DatePicker` was given `timeZone="Atlantis/Lost_City"`',
        );
    });
});

describe('UntilDatePicker takes the zone that decides today', () => {
    function renderUntil(props: Partial<UntilDatePickerProps> = {}) {
        const emitted: string[] = [];
        const result = render(
            <UntilDatePicker {...props} onValueChange={(value) => emitted.push(value)} />,
        );
        return { ...result, emitted };
    }

    it("passes the zone to its field, whose Today picks the zone's today", async () => {
        const { container, emitted } = renderUntil({ timeZone: 'Pacific/Auckland' });
        await open(container);
        expect(ringed()).toEqual(['2027-01-01']);

        pressToday();
        expect(emitted).toEqual(['2027-01-01']);
    });

    it('warns once under its own name for an unknown zone, and passes none on', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { container, emitted } = renderUntil({ timeZone: 'Atlantis/Sunken_Pier' });
        renderUntil({ timeZone: 'Atlantis/Sunken_Pier' });
        await open(container);
        pressToday();

        expect(emitted).toEqual(['2026-12-31']);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]![0]).toContain(
            '`UntilDatePicker` was given `timeZone="Atlantis/Sunken_Pier"`',
        );
    });
});
