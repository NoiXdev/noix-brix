import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TimelineRows } from './TimelineRows';
import {
    TIMELINE_ROWS_DAYS_SCROLL_COMPACT,
    TIMELINE_ROWS_LABEL_ABOVE,
    TIMELINE_ROWS_NAME_ABOVE,
} from './timelineRowsClasses';
import type { TimelineBlock, TimelineRow } from './types';

const LONG = 'Front wheel truing and spoke tension bench';
const ROWS: TimelineRow[] = [
    { id: 'bench-1', label: LONG, window: { start: '09:00', end: '15:00' } },
    { id: 'bench-2', label: 'Bench 2', window: { start: '13:00', end: '17:00' } },
];
const BLOCKS: TimelineBlock[] = [
    { id: 'truing', rowId: 'bench-1', start: '09:00', end: '10:30', title: 'Wheel truing' },
    { id: 'fork', rowId: 'bench-2', start: '14:00', end: '15:00', title: 'Fork service' },
];
const NIGHT_ROWS: TimelineRow[] = [
    {
        id: 'rig',
        label: 'Test rig',
        window: { start: '2027-10-22T18:00:00+02:00', end: '2027-10-23T08:00:00+02:00' },
    },
];
const NIGHT_BLOCKS: TimelineBlock[] = [
    {
        id: 'test',
        rowId: 'rig',
        title: 'Brake endurance test',
        start: '2027-10-22T20:00:00+02:00',
        end: '2027-10-23T06:00:00+02:00',
    },
];

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

type Props = Partial<Parameters<typeof TimelineRows>[0]>;
function draw(props: Props = {}) {
    return render(<TimelineRows rows={ROWS} blocks={BLOCKS} {...props} />).container;
}

const labels = (root: Element) => [...root.querySelectorAll('[data-slot="timeline-rows-label"]')];
const corner = (root: Element) => root.querySelector('[data-slot="timeline-rows-head"] > .w-40');

/** A viewport that answers every query with `matches`, as a phone answers `(min-width: 640px)`. */
function viewport(matches: boolean): void {
    vi.stubGlobal(
        'matchMedia',
        (query: string) =>
            ({
                matches,
                media: query,
                addEventListener: () => {},
                removeEventListener: () => {},
            }) as unknown as MediaQueryList,
    );
}

describe('TimelineRows, a label above its row', () => {
    it('draws the label beside its row where no viewport can be asked', () => {
        const root = draw();
        expect(labels(root)[0]!.classList).toContain('w-40');
        expect(corner(root)).not.toBeNull();
    });

    it('draws it above its row below compactBelow', () => {
        viewport(false);
        const root = draw();
        const label = labels(root)[0]!;
        expect(label.className).toBe(TIMELINE_ROWS_LABEL_ABOVE);
        expect(label.querySelector('span')!.classList).toContain('break-words');
        expect(label.querySelector('span')!.classList).not.toContain('truncate');
        expect(root.querySelector('[data-slot="timeline-rows-row"]')!.classList).toContain(
            'flex-col',
        );
        // The head's corner is not drawn: the axis takes the box's whole width.
        expect(corner(root)).toBeNull();
    });

    it('keeps the label beside its row at compactBelow and wider, and under full', () => {
        viewport(true);
        expect(labels(draw())[0]!.classList).toContain('w-40');
        cleanup();
        viewport(false);
        expect(labels(draw({ layout: 'full' }))[0]!.classList).toContain('w-40');
    });

    it('gives one day at least 40px an hour, or the box', () => {
        const root = draw({ layout: 'compact' });
        const content = root.querySelector('[data-slot="timeline-rows-head"]')!.parentElement!;
        // 09:00 to 17:00 is eight hours.
        expect(content.getAttribute('style')).toContain('--brix-timeline-axis-min: 320px');
        expect(content.className).toBe('min-w-[max(100%,var(--brix-timeline-axis-min,0px))]');

        cleanup();
        const wider = draw({ layout: 'compact', hourWidth: 60 });
        expect(
            wider
                .querySelector('[data-slot="timeline-rows-head"]')!
                .parentElement!.getAttribute('style'),
        ).toContain('--brix-timeline-axis-min: 480px');
    });

    it('leaves the axis its height under the label, which flex-1 would replace', () => {
        const axis = (root: Element) =>
            root.querySelector('[data-slot="timeline-rows-axis"]')!.className;
        expect(axis(draw({ layout: 'compact' }))).toBe('relative');
        cleanup();
        expect(axis(draw())).toBe('relative flex-1');
    });

    it('keeps the names, the ids and the tab stops of the wide layout', () => {
        const wide = draw({ readonly: true });
        const compact = draw({ readonly: true, layout: 'compact' });
        const named = (root: Element) =>
            [...root.querySelectorAll('[data-slot="timeline-rows-row"]')].map((row) =>
                row
                    .getAttribute('aria-labelledby')!
                    .split(' ')
                    .map((id) => id.replace(/^.*-(row|window)-/, '$1-')),
            );
        const stops = (root: Element) =>
            [...root.querySelectorAll('[tabindex]')].map((element) => [
                element.getAttribute('data-block'),
                element.getAttribute('tabindex'),
            ]);
        expect(named(compact)).toEqual(named(wide));
        expect(stops(compact)).toEqual(stops(wide).filter(([block]) => block !== null));
        expect(compact.querySelector('[id$="-row-0"]')!.textContent).toBe(LONG);
    });

    it('sticks the line above over several days, as wide as the box', () => {
        const measured = vi
            .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
            .mockImplementation(() => 343);
        const root = draw({
            rows: NIGHT_ROWS,
            blocks: NIGHT_BLOCKS,
            timeZone: 'Europe/Berlin',
            locale: 'en-GB',
            layout: 'compact',
        });
        measured.mockRestore();
        expect(labels(root)[0]!.className).toBe(
            `${TIMELINE_ROWS_LABEL_ABOVE} ${TIMELINE_ROWS_NAME_ABOVE}`,
        );
        const content = root.querySelector('[data-slot="timeline-rows-head"]')!.parentElement!;
        expect(content.getAttribute('style')).toContain('--brix-timeline-box: 343px');
        expect(content.parentElement!.className).toBe(TIMELINE_ROWS_DAYS_SCROLL_COMPACT);
        expect(corner(root)).toBeNull();
    });
});

describe('TimelineRows, a label cut short', () => {
    const KEYS = ['scrollWidth', 'clientWidth'] as const;
    const proto = HTMLElement.prototype;
    const saved = new Map(KEYS.map((key) => [key, Object.getOwnPropertyDescriptor(proto, key)]));
    beforeEach(() => {
        vi.useFakeTimers();
        // The open tooltip's pointer measures itself, which jsdom cannot.
        vi.stubGlobal(
            'ResizeObserver',
            class {
                observe(): void {}
                unobserve(): void {}
                disconnect(): void {}
            },
        );
        for (const key of KEYS) {
            Object.defineProperty(proto, key, {
                configurable: true,
                get(this: HTMLElement) {
                    // The long label is wider than its column; every other element fits.
                    if (this.textContent === LONG && this.id.endsWith('-row-0')) {
                        return key === 'scrollWidth' ? 300 : 136;
                    }
                    return 0;
                },
            });
        }
    });
    afterEach(() => {
        vi.useRealTimers();
        for (const key of KEYS) {
            const descriptor = saved.get(key);
            if (descriptor) Object.defineProperty(proto, key, descriptor);
            else Reflect.deleteProperty(proto, key);
        }
    });

    const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
    const tip = () => document.querySelector('[data-slot="tooltip"]');

    it('shows the whole label in a tooltip while it is cut', async () => {
        const root = draw();
        await settle();
        fireEvent.pointerMove(root.querySelector('[id$="-row-0"]')!);
        await settle(600);
        expect(tip()?.textContent).toContain(LONG);
    });

    it('shows none while it fits, and never makes the label a tab stop', async () => {
        const root = draw();
        await settle();
        fireEvent.pointerMove(root.querySelector('[id$="-row-1"]')!);
        await settle(600);
        expect(tip()).toBeNull();
        for (const name of root.querySelectorAll('[id*="-row-"]')) {
            expect(name.getAttribute('tabindex')).toBe('-1');
        }
    });
});
