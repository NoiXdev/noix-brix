import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AvailabilityGrid from './AvailabilityGrid.vue';
import type { AvailabilityRow } from './types';

// Where the grid opens (#344) and a row whose empty time takes no press (#345).

const at = (time: string, day = '2026-12-10') => `${day}T${time}:00+01:00`;
const NOW = at('09:30');
const rows: AvailabilityRow[] = [
    {
        id: 'notices',
        name: 'Notices',
        kind: 'resource',
        pressable: false,
        dayMarks: [{ day: '2026-12-11', label: 'Stocktaking' }],
        closures: [{ start: at('08:00', '2026-12-12'), end: at('10:00', '2026-12-12') }],
        blocks: [{ id: 'fair', start: at('09:00', '2026-12-13'), end: at('11:00', '2026-12-13') }],
    },
    { id: 'bench', name: 'Bench 1', kind: 'resource' },
];
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const cell = (row: number, column: number) =>
    document.querySelector<HTMLElement>(`[data-row="${row}"][data-column="${column}"]`)!;
const words = (row: number, column: number) => cell(row, column).textContent!.trim();
const stops = () =>
    $$('[role="gridcell"][tabindex="0"]').map((one) => `${one.dataset.row}/${one.dataset.column}`);
const scroller = () => $$('[data-slot="availability-grid-scroller"]')[0]!;

/** jsdom lays nothing out: the names are 220px, a day column 56px and an hour 56px. */
function layOut(): void {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const rect = (left: number, width: number) =>
            ({ left, width, right: left + width, top: 0, bottom: 0, height: 0 }) as DOMRect;
        const scrolled = document.querySelector('[data-slot="availability-grid-scroller"]');
        const moved = scrolled?.scrollLeft ?? 0;
        if (this === scrolled) return rect(0, 1024);
        if (this.getAttribute('data-slot') === 'availability-grid-day-head') {
            const index = [...this.parentElement!.children].indexOf(this) - 1;
            return rect(220 + index * 56 - moved, 56);
        }
        if (this.getAttribute('role') === 'columnheader') return rect(0, 220);
        if (this.parentElement?.getAttribute('role') === 'columnheader') {
            return rect(238 - moved, 7 * 18 * 56);
        }
        return rect(0, 0);
    });
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1024);
}

let wrapper: VueWrapper | undefined;
beforeEach(() =>
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe(): void {}
            unobserve(): void {}
            disconnect(): void {}
        },
    ),
);
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

const given = {
    rows,
    scale: 'days',
    date: '2026-12-10',
    dayColumns: 5,
    timeZone: 'Europe/Berlin',
    locale: 'en-GB',
    layout: 'full',
    now: NOW,
} as const;
async function draw(props: Record<string, unknown> = {}) {
    wrapper?.unmount();
    wrapper = mount(AvailabilityGrid, {
        props: { ...given, ...props } as never,
        attachTo: document.body,
    });
    await flushPromises();
}
async function again(props: Record<string, unknown>) {
    await wrapper!.setProps(props as never);
    await flushPromises();
}
async function press(element: HTMLElement) {
    element.click();
    await flushPromises();
}
async function key(element: HTMLElement, name: string) {
    element.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
    await flushPromises();
}

describe('AvailabilityGrid, where it opens', () => {
    beforeEach(layOut);
    const week = { scale: 'hours', date: '2026-12-07', days: 7, hours: [6, 24] } as const;
    const thursday = 3 * 18 * 56;
    /** The hours, the day columns and the stacked hours, each with its today out of view. */
    const VIEWS = [
        { ...week },
        { date: '2026-12-01', dayColumns: 'month' },
        { ...week, layout: 'compact', compactLayout: 'stacked' },
    ] as const;

    it('stays at its start without the prop, and for a day it does not show', async () => {
        await draw({ ...week });
        expect(scroller().scrollLeft).toBe(0);
        await draw({ ...week, initialScroll: '2026-12-20' });
        expect(scroller().scrollLeft).toBe(0);
    });

    it("opens the hours on today's start, and before an hour that would be out of view", async () => {
        await draw({ ...week, initialScroll: 'now' });
        expect(scroller().scrollLeft).toBe(thursday);
        await draw({ ...week, initialScroll: at('21:20') });
        expect(scroller().scrollLeft).toBe(thursday + 14 * 56);
    });

    it('opens the day columns on the day, and takes no focus', async () => {
        await draw({ date: '2026-12-01', dayColumns: 'month', initialScroll: 'now' });
        expect(scroller().scrollLeft).toBe(9 * 56);
        expect(document.activeElement).toBe(document.body);
    });

    it("leaves a reader's scrolling alone until other days are shown", async () => {
        const month = { dayColumns: 'month', initialScroll: 'now' } as const;
        await draw({ ...month, date: '2026-12-01' });
        scroller().scrollLeft = 7;
        await again({ ...month, date: '2026-12-15', now: at('10:30') });
        expect(scroller().scrollLeft).toBe(7);
        await again({ ...month, date: '2026-11-01' });
        expect(scroller().scrollLeft).toBe(7);
        await again({ ...month, date: '2026-12-01' });
        expect(scroller().scrollLeft).toBe(9 * 56);
    });

    it('opens once the rows arrive, for days that were set before them', async () => {
        for (const view of VIEWS) {
            await draw({ ...view, initialScroll: 'now' });
            const opened = scroller().scrollLeft;
            expect(opened).toBeGreaterThan(0);
            // Mounted without rows.
            await draw({ ...view, initialScroll: 'now', rows: [] });
            expect(scroller()).toBeUndefined();
            await again({ ...view, initialScroll: 'now', rows });
            expect(scroller().scrollLeft).toBe(opened);
            // The days change while there are no rows.
            await draw({ ...view, initialScroll: 'now', date: '2026-11-01' });
            await again({ ...view, initialScroll: 'now', date: '2026-11-01', rows: [] });
            await again({ ...view, initialScroll: 'now', rows: [] });
            await again({ ...view, initialScroll: 'now', rows });
            expect(scroller().scrollLeft).toBe(opened);
        }
    });

    it('moves nothing for later rows, and opens again once all were gone', async () => {
        for (const view of VIEWS) {
            const shown = { ...view, initialScroll: 'now' } as const;
            await draw({ ...shown, rows: rows.slice(1) });
            const opened = scroller().scrollLeft;
            scroller().scrollLeft = 7;
            await again({ ...shown, rows });
            await again({ ...shown, rows: rows.slice(0, 1) });
            await again({ ...shown, rows: [{ id: 'stand', name: 'Stand 2' }] });
            expect(scroller().scrollLeft).toBe(7);
            await again({ ...shown, rows: [] });
            await again({ ...shown, rows });
            expect(scroller().scrollLeft).toBe(opened);
        }
    });
});

describe('AvailabilityGrid, a row without a press', () => {
    it('takes no press on its days, shows no pointer and says no "free"', async () => {
        const onSlotPress = vi.fn();
        await draw({ onSlotPress });
        await press(cell(0, 0));
        await key(cell(0, 0), 'Enter');
        expect(onSlotPress).not.toHaveBeenCalled();
        expect(cell(0, 0).classList.contains('cursor-pointer')).toBe(false);
        expect(cell(0, 0).hasAttribute('aria-disabled')).toBe(false);
        expect(words(0, 0)).toBe('Thursday 10 December');
        expect(words(0, 1)).toContain('Friday 11 December: Stocktaking');
        expect(words(0, 2)).toMatch(/^Saturday 12 December: Partly busy/);
        await press(cell(1, 0));
        expect(onSlotPress).toHaveBeenCalledTimes(1);
        expect(words(1, 0)).toBe('Thursday 10 December: Free');
    });

    it('starts the tab stop in the first row that takes a press, and the arrows still reach it', async () => {
        await draw({ onSlotPress: vi.fn() });
        expect(stops()).toEqual(['1/0']);
        await key(cell(1, 0), 'ArrowUp');
        expect(stops()).toEqual(['0/0']);
        await draw({ rows: rows.slice(0, 1), onSlotPress: vi.fn() });
        expect(stops()).toEqual(['0/0']);
    });

    it('takes no press on its hours, and its blocks are pressed as before', async () => {
        const onSlotPress = vi.fn();
        const onBlockPress = vi.fn();
        await draw({
            scale: 'hours',
            date: '2026-12-13',
            days: 1,
            hours: [8, 18],
            onSlotPress,
            onBlockPress,
        });
        layOut();
        for (const line of $$('[data-slot="availability-grid-timeline"]')) {
            vi.spyOn(line, 'getBoundingClientRect').mockReturnValue({
                left: 0,
                right: 600,
                width: 600,
            } as DOMRect);
        }
        const [notices, bench] = $$('[data-slot="availability-grid-timeline"]');
        await press(notices!);
        expect(onSlotPress).not.toHaveBeenCalled();
        await press(bench!);
        expect(onSlotPress).toHaveBeenCalledTimes(1);
        await press($$('[data-slot="availability-grid-block"]')[0]!);
        expect(onBlockPress).toHaveBeenCalledTimes(1);
    });
});
