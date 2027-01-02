import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, useState, type ComponentProps } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { PortalTargetProvider } from '../../portalTarget';
import { AvailabilityGrid } from './AvailabilityGrid';
import {
    AVAILABILITY_BAR_PRESSED,
    AVAILABILITY_BLOCK_BUTTON,
    AVAILABILITY_BLOCK_PLATE,
    AVAILABILITY_BLOCK_PLATE_COLOUR,
    AVAILABILITY_BLOCK_PLATE_PAIR,
    AVAILABILITY_BLOCK_TENTATIVE,
    AVAILABILITY_CLOSURE,
    AVAILABILITY_CONFLICT,
    AVAILABILITY_DAY_CELL_ENTRIES,
    AVAILABILITY_DAY_CELL_OFF,
    AVAILABILITY_DAY_CLOSED,
    AVAILABILITY_HANDLE_INVALID,
    AVAILABILITY_OUT_OF_OFFICE,
} from './availabilityGridClasses';
import type { AvailabilityDraft, AvailabilityRow } from './types';

const at = (time: string, day = '2026-12-10') => `${day}T${time}:00+01:00`;
const ZONE = 'Europe/Berlin';

const rows: AvailabilityRow[] = [
    {
        id: 'jonas',
        name: 'Jonas Weber',
        secondary: 'Mechanic, frames',
        presence: 'meeting',
        blocks: [
            { start: at('09:00'), end: at('10:30') },
            { start: at('15:00'), end: at('15:30'), title: 'Brake bleed #1045' },
        ],
        workingHours: [{ start: at('09:00'), end: at('17:00') }],
    },
    {
        id: 'mara',
        name: 'Mara Linden',
        secondary: 'Mechanic, wheels',
        presence: 'available',
        blocks: [
            { start: at('15:30'), end: at('16:30'), kind: 'tentative', title: 'Wheel truing' },
        ],
    },
    {
        id: 'ida',
        name: 'Ida Roth',
        secondary: 'Front desk',
        blocks: [{ start: at('07:00'), end: at('12:00'), kind: 'out-of-office' }],
    },
    { id: 'nils', name: 'Nils Berg', secondary: 'Apprentice', access: 'no-permission' },
    { id: 'booth', name: 'Paint booth', kind: 'resource', initials: 'PB', blocks: [] },
];

const draft = { start: at('15:00'), end: at('16:00') };

const rect = (left: number, top: number, width: number, height: number) =>
    ({
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height,
        x: left,
        y: top,
        toJSON: () => ({}),
    }) as DOMRect;

let layout: MockInstance;
/** jsdom lays nothing out: every timeline is 672px wide (12 hours at 56px) from x 238. */
beforeEach(() => {
    layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const slot = (this as HTMLElement).dataset?.slot;
        if (slot === 'availability-grid-axis' || slot === 'availability-grid-timeline') {
            return rect(238, 0, 672, 48);
        }
        return rect(0, 0, 0, 0);
    });
});
afterEach(() => {
    cleanup();
    layout.mockRestore();
    vi.useRealTimers();
});

type Props = ComponentProps<typeof AvailabilityGrid>;

function draw(props: Partial<Props> = {}) {
    const onDraftChange = vi.fn();
    const onDateChange = vi.fn();
    const onSuggestionUse = vi.fn();
    const onRetry = vi.fn();
    const all: Props = {
        rows,
        date: '2026-12-10',
        timeZone: ZONE,
        locale: 'en-GB',
        now: at('10:40'),
        draft,
        layout: 'full',
        onDraftChange,
        onDateChange,
        onSuggestionUse,
        onRetry,
        ...props,
    };
    const view = render(
        <StrictMode>
            <AvailabilityGrid {...all} />
        </StrictMode>,
    );
    return { ...view, onDraftChange, onDateChange, onSuggestionUse, onRetry };
}

const $ = (selector: string) => document.querySelector<HTMLElement>(selector);
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const has = (element: Element, value: string) =>
    value.split(' ').every((token) => element.classList.contains(token));
const handle = (which: 'time' | 'length') => $(`[data-slot="availability-grid-draft-${which}"]`)!;
const button = (words: string) =>
    [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === words)!;
/** What a screen reader reads: the text outside every aria-hidden part. */
const read = (node: Node): string =>
    node instanceof HTMLElement && node.getAttribute('aria-hidden') === 'true'
        ? ''
        : node.nodeType === Node.TEXT_NODE
          ? (node.textContent ?? '')
          : [...node.childNodes].map(read).join('');

function pointer(type: string, x: number) {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: 20,
    });
}
const x = (minutes: number) => 238 + minutes * (672 / 720);
const key = (target: Element, init: KeyboardEventInit) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    act(() => {
        target.dispatchEvent(event);
    });
    return event;
};

describe('AvailabilityGrid, the table', () => {
    it('is a table named by its caption, with the two column headers', () => {
        draw();
        const table = $('[role="table"]')!;
        const caption = document.getElementById(table.getAttribute('aria-labelledby')!)!;
        expect(caption.textContent).toBe(
            'Free and busy time, Thursday, 10 December 2026, times in Central European Time',
        );
        expect($$('[role="columnheader"]').map((cell) => cell.textContent?.trim())).toEqual([
            'People and resources',
            expect.stringContaining('Free and busy time'),
        ]);
    });

    it('prints the toolbar: the day, the zone and the three day buttons', () => {
        draw();
        const toolbar = $('[data-slot="availability-grid-toolbar"]')!;
        expect(toolbar.textContent).toContain('Today');
        expect(toolbar.querySelector('h2')!.textContent).toBe('Thursday, 10 December 2026');
        expect(toolbar.textContent).toContain('Times in Central European Time');
        expect(toolbar.querySelector('[aria-label="Previous day"]')).not.toBeNull();
        expect(toolbar.querySelector('[aria-label="Next day"]')).not.toBeNull();
    });

    it('names each row by its name, secondary line and presence word', () => {
        draw();
        const heads = $$('[role="rowheader"]').map((cell) =>
            read(cell).replace(/\s+/g, ' ').trim(),
        );
        expect(heads[0]).toBe('Jonas Weber, Mechanic, frames, In a meeting');
        expect(heads[4]).toBe('Paint booth');
    });

    it("says a row's blocks and hours in time order, and how it stands over the range", () => {
        draw();
        const cells = $$('[role="cell"]').map(
            (cell) => cell.querySelector('.sr-only:last-child')!.textContent,
        );
        expect(cells[0]).toBe(
            'Busy 09:00 to 10:30. Working hours 09:00 to 17:00. Busy 15:00 to 15:30, Brake bleed #1045. Busy during the proposed meeting.',
        );
        expect(cells[1]).toBe(
            'Tentative 15:30 to 16:30, Wheel truing. Tentative during the proposed meeting.',
        );
        expect(cells[3]).toBe('No permission to see this calendar');
        expect(cells[4]).toBe('Free during the proposed meeting.');
    });

    it('draws a busy block in the neutral fill, tentative dashed and out of office in warning', () => {
        draw();
        const blocks = $$('[data-slot="availability-grid-block"]');
        expect(blocks.map((block) => block.dataset.kind)).toEqual([
            'busy',
            'busy',
            'tentative',
            'out-of-office',
        ]);
        expect(has(blocks[0]!, 'bg-muted-foreground text-card')).toBe(true);
        expect(has(blocks[2]!, AVAILABILITY_BLOCK_TENTATIVE)).toBe(true);
        expect(has(blocks[3]!, AVAILABILITY_OUT_OF_OFFICE)).toBe(true);
        expect(blocks[3]!.querySelector('svg')).not.toBeNull();
        expect(blocks[0]!.style.insetInlineStart).toBe(`${(120 / 720) * 100}%`);
        expect(blocks[0]!.textContent).toBe('Busy');
        expect(blocks[1]!.textContent).toBe('');
        // A block is no tab stop and is hidden: its words are the row's cell.
        for (const block of blocks) {
            expect(block.hasAttribute('tabindex')).toBe(false);
            expect(block.getAttribute('aria-hidden')).toBe('true');
        }
    });

    it('draws a state tone a caller gives a block', () => {
        draw({
            rows: [
                {
                    id: 'x',
                    name: 'X',
                    blocks: [{ start: at('09:00'), end: at('11:00'), tone: 'danger' }],
                },
            ],
        });
        expect(
            has(
                $('[data-slot="availability-grid-block"]')!,
                'bg-destructive text-destructive-foreground',
            ),
        ).toBe(true);
    });

    it('draws the time outside working hours under the blocks', () => {
        draw();
        const off = $$('[data-slot="availability-grid-row"]')[0]!.querySelectorAll<HTMLElement>(
            '[data-slot="availability-grid-off-hours"]',
        );
        expect([...off].map((piece) => [piece.style.insetInlineStart, piece.style.width])).toEqual([
            ['0%', `${(120 / 720) * 100}%`],
            [`${(600 / 720) * 100}%`, `${(120 / 720) * 100}%`],
        ]);
    });

    it('draws the rows that show no blocks, and calls onRetry for an error row', () => {
        const { onRetry, onDraftChange } = draw({
            rows: [
                { id: 'a', name: 'A', access: 'no-permission' },
                { id: 'b', name: 'B', access: 'loading' },
                { id: 'c', name: 'C', access: 'error' },
            ],
        });
        expect($$('[data-slot="availability-grid-row"]').map((row) => row.dataset.access)).toEqual([
            'no-permission',
            'loading',
            'error',
        ]);
        expect($$('[data-slot="skeleton"]').length).toBeGreaterThan(0);
        fireEvent.click(button('Try again'));
        expect(onRetry.mock.calls).toEqual([['c']]);
        expect(onDraftChange).not.toHaveBeenCalled();
        expect($('[data-slot="availability-grid-summary"]')!.textContent).toContain(
            '0 free, 0 busy, 0 tentative, 3 not shown',
        );
    });

    it('draws the empty state with no rows, and the empty prop in its place', () => {
        draw({ rows: [] });
        expect($('[data-slot="availability-grid"]')!.textContent).toContain('No one added yet');
        expect($('[role="table"]')).toBeNull();
        cleanup();
        draw({ rows: [], empty: () => <p>Pick someone</p> });
        expect($('[data-slot="availability-grid"]')!.textContent).toContain('Pick someone');
    });

    it('replaces the name lines with the row prop, and keeps the name for a screen reader', () => {
        draw({ row: ({ row }) => <b>{row.name.toUpperCase()}</b> });
        const head = $('[role="rowheader"]')!;
        expect(head.textContent).toContain('JONAS WEBER');
        const name = document.getElementById(head.getAttribute('aria-labelledby')!)!;
        expect(name.hidden).toBe(true);
        expect(name.textContent).toBe('Jonas Weber, Mechanic, frames, In a meeting');
    });

    it.each(['full', 'compact'] as const)(
        'reads a control in the row prop as written, %s',
        (layout) => {
            draw({
                layout,
                row: ({ row }) => <button type="button">Show {row.name}</button>,
            });
            const button = $('[role="rowheader"] button')!;
            expect(button.textContent).toBe('Show Jonas Weber');
            expect(button.closest('[aria-hidden="true"]')).toBeNull();
            expect(button.closest('[hidden]')).toBeNull();
            expect(
                $('[role="rowheader"]')!.querySelector('.sr-only:not(:empty)')!.textContent,
            ).toBe(', In a meeting');
        },
    );

    it('draws the now line in today only', () => {
        const view = draw();
        expect($('[data-slot="availability-grid-now"]')!.style.insetInlineStart).toBe(
            `${(220 / 720) * 100}%`,
        );
        view.rerender(
            <StrictMode>
                <AvailabilityGrid
                    rows={rows}
                    date="2026-12-11"
                    timeZone={ZONE}
                    locale="en-GB"
                    now={at('10:40')}
                    draft={draft}
                    layout="full"
                />
            </StrictMode>,
        );
        expect($('[data-slot="availability-grid-now"]')).toBeNull();
    });
});

describe('AvailabilityGrid, the range', () => {
    it('prints the summary and draws the band, the edges and two sliders', () => {
        draw();
        expect(
            $('[data-slot="availability-grid-summary"]')!.textContent?.replace(/\s+/g, ' '),
        ).toContain('15:00–16:00 · 2 free, 1 busy, 1 tentative, 1 not shown');
        expect($('[data-slot="availability-grid-band"]')!.textContent).toBe('15:00–16:00');
        const group = $('[data-slot="availability-grid-draft"]')!;
        expect(group.getAttribute('role')).toBe('group');
        expect(group.getAttribute('aria-label')).toBe('Proposed meeting');
        expect(handle('time').getAttribute('aria-label')).toBe('Meeting time');
        expect(handle('time').getAttribute('aria-valuetext')).toBe(
            '15:00 to 16:00, Thursday 10 December',
        );
        expect(handle('time').getAttribute('aria-valuenow')).toBe('480');
        expect(handle('time').getAttribute('aria-valuemax')).toBe('660');
        expect(handle('length').getAttribute('aria-valuetext')).toBe('Length 1:00, until 16:00');
        expect(handle('length').getAttribute('aria-valuemin')).toBe('15');
        expect(handle('length').getAttribute('aria-valuemax')).toBe('240');
        expect($('[data-slot="availability-grid-start-edge"]')).not.toBeNull();
        expect($('[data-slot="availability-grid-end-edge"]')).not.toBeNull();
    });

    it('draws no range, no handles and no summary without a draft', () => {
        draw({ draft: null });
        expect($('[data-slot="availability-grid-draft"]')).toBeNull();
        expect($('[data-slot="availability-grid-summary"]')).toBeNull();
        cleanup();
        // Neither `draft` nor `defaultDraft`: read-only too.
        draw({ draft: undefined });
        expect($('[data-slot="availability-grid-draft"]')).toBeNull();
    });

    it('moves the whole range with the time handle, one snap per key', () => {
        const { onDraftChange } = draw();
        key(handle('time'), { key: 'ArrowRight' });
        key(handle('time'), { key: 'PageDown' });
        key(handle('time'), { key: 'End' });
        expect(onDraftChange.mock.calls).toEqual([
            [{ start: '2026-12-10T15:15:00+01:00', end: '2026-12-10T16:15:00+01:00' }],
            [{ start: '2026-12-10T14:00:00+01:00', end: '2026-12-10T15:00:00+01:00' }],
            [{ start: '2026-12-10T18:00:00+01:00', end: '2026-12-10T19:00:00+01:00' }],
        ]);
    });

    it('moves the end with the length handle, and leaves a modified key to the browser', () => {
        const { onDraftChange } = draw();
        expect(key(handle('length'), { key: 'ArrowDown' }).defaultPrevented).toBe(true);
        expect(key(handle('length'), { key: 'ArrowLeft', altKey: true }).defaultPrevented).toBe(
            false,
        );
        expect(onDraftChange.mock.calls).toEqual([
            [{ start: '2026-12-10T15:00:00+01:00', end: '2026-12-10T15:45:00+01:00' }],
        ]);
    });

    it('moves nothing at an end', () => {
        const { onDraftChange } = draw({ draft: { start: at('18:00'), end: at('19:00') } });
        key(handle('time'), { key: 'ArrowRight' });
        key(handle('length'), { key: 'End' });
        expect(onDraftChange).not.toHaveBeenCalled();
    });

    it('moves its own range with defaultDraft', () => {
        const { onDraftChange } = draw({ draft: undefined, defaultDraft: draft });
        key(handle('time'), { key: 'ArrowRight' });
        expect(handle('time').getAttribute('aria-valuenow')).toBe('495');
        expect(onDraftChange).toHaveBeenCalledTimes(1);
    });

    it('places the range where a row is pressed, its length kept', () => {
        const { onDraftChange } = draw();
        fireEvent.click($('[data-slot="availability-grid-timeline"]')!, {
            clientX: 238 + 126,
            button: 0,
        });
        expect(onDraftChange.mock.calls).toEqual([
            [{ start: '2026-12-10T09:15:00+01:00', end: '2026-12-10T10:15:00+01:00' }],
        ]);
    });

    it('drags the band, calls once when the drag ends, and draws the move meanwhile', () => {
        const { onDraftChange } = draw();
        act(() => {
            $('[data-slot="availability-grid-band"]')!.dispatchEvent(
                pointer('pointerdown', x(480)),
            );
        });
        act(() => {
            window.dispatchEvent(pointer('pointermove', x(540)));
        });
        expect(onDraftChange).not.toHaveBeenCalled();
        expect(handle('time').getAttribute('aria-valuenow')).toBe('540');
        act(() => {
            window.dispatchEvent(pointer('pointerup', x(540)));
        });
        expect(onDraftChange.mock.calls).toEqual([
            [{ start: '2026-12-10T16:00:00+01:00', end: '2026-12-10T17:00:00+01:00' }],
        ]);
    });

    it('puts the range back on Escape during a drag and calls nothing', () => {
        const { onDraftChange } = draw();
        act(() => {
            handle('length').dispatchEvent(pointer('pointerdown', x(540)));
        });
        act(() => {
            window.dispatchEvent(pointer('pointermove', x(600)));
        });
        expect(handle('length').hasAttribute('data-dragging')).toBe(true);
        key(handle('length'), { key: 'Escape' });
        act(() => {
            window.dispatchEvent(pointer('pointerup', x(600)));
        });
        expect(onDraftChange).not.toHaveBeenCalled();
        expect(handle('length').getAttribute('aria-valuenow')).toBe('60');
    });

    it('drags one edge alone from the rows', () => {
        const { onDraftChange } = draw();
        act(() => {
            $('[data-slot="availability-grid-start-edge"]')!.dispatchEvent(
                pointer('pointerdown', x(480)),
            );
        });
        act(() => {
            window.dispatchEvent(pointer('pointermove', x(420)));
        });
        act(() => {
            window.dispatchEvent(pointer('pointerup', x(420)));
        });
        expect(onDraftChange.mock.calls).toEqual([
            [{ start: '2026-12-10T14:00:00+01:00', end: '2026-12-10T16:00:00+01:00' }],
        ]);
    });

    it('fades a disabled grid and takes nothing', () => {
        const { onDraftChange } = draw({ disabled: true });
        expect(handle('time').hasAttribute('tabindex')).toBe(false);
        expect(handle('time').getAttribute('aria-disabled')).toBe('true');
        key(handle('time'), { key: 'ArrowRight' });
        fireEvent.click($('[data-slot="availability-grid-timeline"]')!, {
            clientX: 300,
            button: 0,
        });
        expect(onDraftChange).not.toHaveBeenCalled();
        expect($('[data-slot="availability-grid-start-edge"]')).toBeNull();
    });

    it('draws the invalid edge on both sliders', () => {
        draw({ invalid: true });
        expect(handle('time').getAttribute('aria-invalid')).toBe('true');
        expect(handle('length').getAttribute('aria-invalid')).toBe('true');
        expect(has(handle('time'), AVAILABILITY_HANDLE_INVALID)).toBe(true);
    });

    it('draws no handles for a range off the shown hours, and still counts it', () => {
        draw({ draft: { start: at('20:00'), end: at('21:00') } });
        expect($('[data-slot="availability-grid-draft"]')).toBeNull();
        expect($('[data-slot="availability-grid-summary"]')!.textContent).toContain('20:00–21:00');
    });

    it('says the summary once the range rests for 500ms', () => {
        vi.useFakeTimers();
        function Host() {
            const [value, setValue] = useState<AvailabilityDraft | null>(draft);
            return (
                <AvailabilityGrid
                    rows={rows}
                    date="2026-12-10"
                    timeZone={ZONE}
                    locale="en-GB"
                    now={at('10:40')}
                    draft={value}
                    onDraftChange={setValue}
                    layout="full"
                />
            );
        }
        render(
            <StrictMode>
                <Host />
            </StrictMode>,
        );
        const status = $('[data-slot="availability-grid-status"]')!;
        act(() => {
            vi.advanceTimersByTime(500);
        });
        // Nothing is said for the range the grid is drawn with, StrictMode's second run included.
        expect(status.textContent).toBe('');
        key(handle('time'), { key: 'Home' });
        act(() => {
            vi.advanceTimersByTime(499);
        });
        expect(status.textContent).toBe('');
        act(() => {
            vi.advanceTimersByTime(1);
        });
        expect(status.textContent).toBe(
            '07:00 to 08:00: 3 free, 1 busy, 0 tentative, 1 not shown. Overlaps Out of office (Ida Roth)',
        );
    });
});

describe('AvailabilityGrid, the toolbar and the suggestion', () => {
    it('turns the day and carries the range with it', () => {
        const { onDateChange, onDraftChange } = draw();
        fireEvent.click($('[aria-label="Next day"]')!);
        expect(onDateChange.mock.calls).toEqual([['2026-12-11']]);
        expect(onDraftChange.mock.calls).toEqual([
            [{ start: '2026-12-11T15:00:00+01:00', end: '2026-12-11T16:00:00+01:00' }],
        ]);
    });

    it('goes to today', () => {
        const { onDateChange } = draw({ date: '2026-12-14' });
        fireEvent.click(button('Today'));
        expect(onDateChange.mock.calls).toEqual([['2026-12-10']]);
    });

    it('draws the suggestion and moves the range there with Use this time', async () => {
        const suggestion = { start: at('13:00'), end: at('14:00') };
        const { onDraftChange, onSuggestionUse } = draw({ suggestion });
        expect($('[data-slot="availability-grid-suggestion"]')!.textContent).toBe(
            'Everyone free: 13:00 to 14:00',
        );
        expect($('[data-slot="availability-grid-suggested"]')!.textContent).toBe('Everyone free');
        fireEvent.click(button('Use this time'));
        await act(async () => {});
        expect(onDraftChange.mock.calls).toEqual([
            [{ start: suggestion.start, end: suggestion.end }],
        ]);
        expect(onSuggestionUse.mock.calls).toEqual([[suggestion]]);
        expect(document.activeElement).toBe(handle('time'));
    });

    it('keeps the suggestion without its button when read-only', () => {
        draw({
            draft: null,
            suggestion: { start: at('13:00'), end: at('14:00'), label: 'Next free hour' },
        });
        expect($('[data-slot="availability-grid-suggestion"]')!.textContent).toBe(
            'Next free hour: 13:00 to 14:00',
        );
        expect(
            [...document.querySelectorAll('button')].some((b) =>
                b.textContent?.includes('Use this time'),
            ),
        ).toBe(false);
    });
});

describe('AvailabilityGrid, a long name on a phone', () => {
    const LONG = 'Wheel truing and spoke tension bench, back workshop';
    const bench: AvailabilityRow[] = [
        { id: 'truing', name: LONG, secondary: 'Wheels', kind: 'resource', blocks: [] },
    ];
    /** jsdom lays nothing out: the long name's text overflows its box, every other element fits. */
    const proto = HTMLElement.prototype;
    const KEYS = ['scrollWidth', 'clientWidth'] as const;
    const saved = new Map(KEYS.map((key) => [key, Object.getOwnPropertyDescriptor(proto, key)]));
    let cut = false;
    beforeEach(() => {
        cut = false;
        for (const key of KEYS) {
            Object.defineProperty(proto, key, {
                configurable: true,
                get(this: HTMLElement) {
                    const long = this.childElementCount === 0 && this.textContent === LONG;
                    return key === 'scrollWidth' && long && cut ? 300 : 100;
                },
            });
        }
    });
    afterEach(() => {
        for (const key of KEYS) {
            const descriptor = saved.get(key);
            if (descriptor) Object.defineProperty(proto, key, descriptor);
            else Reflect.deleteProperty(proto, key);
        }
    });
    const name = () =>
        [...$('[role="rowheader"]')!.querySelectorAll<HTMLElement>('span')].find(
            (span) => span.childElementCount === 0 && span.textContent === LONG,
        )!;

    it('replaces the name and its secondary line with the row slot, and keeps them spoken', () => {
        draw({
            rows: bench,
            layout: 'compact',
            row: ({ row }) => <b>{row.name.toUpperCase()}</b>,
        });
        const head = $('[role="rowheader"]')!;
        expect(head.querySelector('b')!.textContent).toBe(LONG.toUpperCase());
        expect(head.querySelector('b')!.closest('[aria-hidden="true"]')).toBeNull();
        const name = document.getElementById(head.getAttribute('aria-labelledby')!)!;
        expect(name.textContent).toBe(`${LONG}, Wheels`);
        expect(head.querySelector('[tabindex]')).toBeNull();
        expect($('[data-slot="tooltip-name"]')).toBeNull();
    });

    it('says nothing more while the name fits', async () => {
        draw({ rows: bench, layout: 'compact' });
        await act(async () => {});
        expect(name().hasAttribute('tabindex')).toBe(false);
        expect(name().getAttribute('aria-labelledby')).toBeNull();
        expect($('[data-slot="tooltip-name"]')).toBeNull();
    });

    it('is a tab stop named by its whole wording while it is cut', async () => {
        cut = true;
        draw({ rows: bench, layout: 'compact' });
        await act(async () => {});
        expect(name().getAttribute('tabindex')).toBe('0');
        const label = document.getElementById(name().getAttribute('aria-labelledby')!);
        expect(label?.dataset.slot).toBe('tooltip-name');
        expect(label?.textContent).toBe(LONG);
    });
});

describe('AvailabilityGrid, stepping several days', () => {
    const named = (label: string) => $(`[aria-label="${label}"]`);
    /** The grid as `draw` gives it, with these props, for a rerender. */
    const again = (props: Partial<Props>) => (
        <StrictMode>
            <AvailabilityGrid
                rows={rows}
                date="2026-12-10"
                timeZone={ZONE}
                locale="en-GB"
                now={at('10:40')}
                draft={draft}
                layout="full"
                {...props}
            />
        </StrictMode>
    );

    it('steps by the three days it shows, and carries the range by as many', () => {
        const { onDateChange, onDraftChange } = draw({ days: 3 });
        fireEvent.click(named('Next days: 3')!);
        fireEvent.click(named('Previous days: 3')!);
        expect(onDateChange.mock.calls).toEqual([['2026-12-13'], ['2026-12-07']]);
        expect(onDraftChange.mock.calls[0]).toEqual([
            { start: '2026-12-13T15:00:00+01:00', end: '2026-12-13T16:00:00+01:00' },
        ]);
    });

    it('names the buttons for one day, seven days and any other count', () => {
        const onDateChange = vi.fn();
        const view = draw();
        expect(named('Previous day')).not.toBeNull();
        expect(named('Next day')).not.toBeNull();
        view.rerender(again({ days: 7, onDateChange }));
        expect(named('Previous week')).not.toBeNull();
        fireEvent.click(named('Next week')!);
        expect(onDateChange.mock.calls).toEqual([['2026-12-17']]);
        view.rerender(again({ days: 4 }));
        expect(named('Previous days: 4')).not.toBeNull();
        expect(named('Next days: 4')).not.toBeNull();
    });

    it('steps a phone by its one day, whatever days says', () => {
        const { onDateChange } = draw({ days: 7, layout: 'compact' });
        expect(named('Previous day')).not.toBeNull();
        fireEvent.click(named('Next day')!);
        expect(onDateChange.mock.calls).toEqual([['2026-12-11']]);
    });
});

describe('AvailabilityGrid, without its toolbar', () => {
    it('draws no toolbar, and the grid is still named and moved by its date', () => {
        const view = draw({ toolbar: false, days: 3 });
        expect($('[data-slot="availability-grid-toolbar"]')).toBeNull();
        expect($('[data-slot="availability-grid-title"]')).toBeNull();
        expect($$('button').some((b) => b.textContent?.trim() === 'Today')).toBe(false);
        const table = $('[role="table"]')!;
        const caption = () => document.getElementById(table.getAttribute('aria-labelledby')!)!;
        expect(caption().textContent).toBe(
            'Free and busy time, Thursday, 10 December 2026 – Saturday, 12 December 2026, ' +
                'times in Central European Time',
        );
        expect($('[data-slot="availability-grid-status"]')!.getAttribute('aria-live')).toBe(
            'polite',
        );
        expect(handle('time').getAttribute('tabindex')).toBe('0');
        view.rerender(
            <StrictMode>
                <AvailabilityGrid
                    rows={rows}
                    date="2026-12-13"
                    days={3}
                    toolbar={false}
                    timeZone={ZONE}
                    locale="en-GB"
                    now={at('10:40')}
                    draft={draft}
                    layout="full"
                />
            </StrictMode>,
        );
        expect(caption().textContent).toContain('Sunday, 13 December 2026');
    });
});

describe('AvailabilityGrid, on a phone', () => {
    it('draws one bar per row and the four buttons under the box', () => {
        const { onDraftChange } = draw({ layout: 'compact' });
        expect($('[data-slot="availability-grid"]')!.dataset.layout).toBe('compact');
        expect($('[data-slot="availability-grid-draft"]')).toBeNull();
        const controls = $('[data-slot="availability-grid-controls"]')!;
        expect([...controls.children].map((part) => part.textContent?.trim())).toEqual([
            'Earlier',
            '15:00–16:00',
            'Later',
            'Shorter',
            '1:00',
            'Longer',
        ]);
        fireEvent.click(button('Later'));
        fireEvent.click(button('Longer'));
        expect(onDraftChange.mock.calls).toEqual([
            [{ start: '2026-12-10T15:15:00+01:00', end: '2026-12-10T16:15:00+01:00' }],
            [{ start: '2026-12-10T15:00:00+01:00', end: '2026-12-10T16:15:00+01:00' }],
        ]);
    });
});

describe('AvailabilityGrid, a release in the same tick', () => {
    it('writes the range the last move proposed when the release follows it at once', () => {
        const { onDraftChange } = draw();
        act(() => {
            $('[data-slot="availability-grid-band"]')!.dispatchEvent(
                pointer('pointerdown', x(480)),
            );
        });
        act(() => {
            window.dispatchEvent(pointer('pointermove', x(510)));
        });
        act(() => {
            window.dispatchEvent(pointer('pointermove', x(540)));
            window.dispatchEvent(pointer('pointerup', x(540)));
        });
        expect(onDraftChange.mock.calls).toEqual([
            [{ start: '2026-12-10T16:00:00+01:00', end: '2026-12-10T17:00:00+01:00' }],
        ]);
    });
});

describe('AvailabilityGrid, its model', () => {
    it('holds a default draft itself and moves it', () => {
        const { onDraftChange } = draw({ draft: undefined, defaultDraft: draft });
        fireEvent.keyDown(handle('time'), { key: 'ArrowRight' });
        fireEvent.keyDown(handle('time'), { key: 'ArrowRight' });
        expect(onDraftChange.mock.calls).toEqual([
            [{ start: '2026-12-10T15:15:00+01:00', end: '2026-12-10T16:15:00+01:00' }],
            [{ start: '2026-12-10T15:30:00+01:00', end: '2026-12-10T16:30:00+01:00' }],
        ]);
    });
});

describe('AvailabilityGrid, the head', () => {
    it('lets the pointer through the handles group to the band, the handles taking it', () => {
        draw();
        const group = $('[data-slot="availability-grid-draft"]')!;
        expect(has(group, 'pointer-events-none')).toBe(true);
        expect(has(handle('time'), 'pointer-events-auto')).toBe(true);
        expect(has(handle('length'), 'pointer-events-auto')).toBe(true);
    });

    it("gives several days a taller head, each day's name on a line above its hours", () => {
        draw({ days: 2 });
        expect($('[data-slot="availability-grid"]')!.dataset.days).toBe('several');
        const axis = $('[data-slot="availability-grid-axis"]')!;
        const names = [...axis.querySelectorAll('span')].filter((s) => has(s, 'pt-[3px]'));
        expect(names.map((s) => s.textContent)).toEqual([
            'Thursday 10 December',
            'Friday 11 December',
        ]);
        const hours = [...axis.querySelectorAll('span')].filter((s) => has(s, 'top-[18px]'));
        expect(hours.map((s) => s.textContent).slice(0, 2)).toEqual(['07:00', '08:00']);
        expect(hours).toHaveLength(24);
    });

    /** Each day's name over its hours, and the day's stretch it sticks inside. */
    const days = () =>
        [...$('[data-slot="availability-grid-axis"]')!.querySelectorAll('span')]
            .filter((s) => has(s, 'pt-[3px]'))
            .map((name) => ({ name, day: name.parentElement! }));

    it("keeps each day's name beside the names while its hours scroll, inside its own day", () => {
        // 25 hours and 24: each box is as wide as its own day, and ends where the next one starts.
        draw({ date: '2026-10-25', days: 2, hours: [0, 24], now: undefined, draft: undefined });
        expect(days().map(({ day }) => [day.style.insetInlineStart, day.style.width])).toEqual([
            ['0%', `${(1500 / 2940) * 100}%`],
            [`${(1500 / 2940) * 100}%`, `${(1440 / 2940) * 100}%`],
        ]);
        for (const { name, day } of days()) {
            expect(has(name, 'sticky')).toBe(true);
            expect(has(name, 'start-[220px]')).toBe(true);
            // A box that clipped would be what the name sticks to, in place of the scroller.
            expect(day.className).not.toMatch(/overflow/);
            expect(has(day, 'pointer-events-none')).toBe(true);
            expect(day.closest('[aria-hidden="true"]')).not.toBeNull();
        }
    });

    it("keeps a stacked grid's day names at the scroller's start", () => {
        draw({ days: 2, layout: 'compact', compactLayout: 'stacked' });
        expect(days()).toHaveLength(2);
        for (const { name } of days()) {
            expect(has(name, 'start-0')).toBe(true);
            expect(has(name, 'start-[220px]')).toBe(false);
        }
    });

    it('names no day over the hours of one', () => {
        draw();
        expect(days()).toEqual([]);
    });

    it('labels each hour where it starts on a day the clocks spring forward', () => {
        draw({
            date: '2026-03-29',
            hours: [0, 24],
            now: undefined,
            draft: { start: '2026-03-29T15:00:00+02:00', end: '2026-03-29T16:00:00+02:00' },
        });
        const labels = [...$('[data-slot="availability-grid-axis"]')!.querySelectorAll('span')]
            .filter((s) => !s.dataset.slot)
            .map((s) => [s.textContent, s.style.insetInlineStart]);
        // The day is 23 hours long, so it is drawn an hour narrower and has no empty hour.
        expect(labels.slice(1, 4)).toEqual([
            ['01:00', `${(60 / 1380) * 100}%`],
            ['03:00', `${(120 / 1380) * 100}%`],
            ['04:00', `${(180 / 1380) * 100}%`],
        ]);
        expect(labels).toContainEqual(['23:00', `${(1320 / 1380) * 100}%`]);
        expect(handle('time').getAttribute('aria-valuetext')).toContain('15:00 to 16:00');
    });

    it('draws the day the clocks go back an hour wider, its hour from 02:00 labelled twice', () => {
        draw({
            date: '2026-10-25',
            days: 2,
            hours: [0, 24],
            now: undefined,
            draft: { start: '2026-10-25T02:30:00+02:00', end: '2026-10-25T02:30:00+01:00' },
        });
        const axis = $('[data-slot="availability-grid-axis"]')!;
        // 25 hours and 24, at 40px an hour with several days.
        expect(axis.style.width).toBe(`${49 * 40}px`);
        const hours = [...axis.querySelectorAll('span')].filter((s) => has(s, 'top-[18px]'));
        expect(hours).toHaveLength(49);
        expect(hours.slice(2, 5).map((s) => [s.textContent, s.style.insetInlineStart])).toEqual([
            ['02:00CEST', `${(120 / 2940) * 100}%`],
            ['02:00CET', `${(180 / 2940) * 100}%`],
            ['03:00', `${(240 / 2940) * 100}%`],
        ]);
        expect(hours[2]!.querySelector('br')).not.toBeNull();
        // Monday's name and the day rule stand where Sunday really ends.
        const names = [...axis.querySelectorAll('span')].filter((s) => has(s, 'pt-[3px]'));
        expect(names[1]!.parentElement!.style.insetInlineStart).toBe(`${(1500 / 2940) * 100}%`);
        const rule = $('[data-slot="availability-grid-timeline"] .w-0\\.5')!;
        expect(rule.style.insetInlineStart).toBe(`${(1500 / 2940) * 100}%`);
        // A range in the hour that comes twice says which of its two starts each end is (the
        // zone's short name in British English).
        expect(handle('time').getAttribute('aria-valuetext')).toContain('02:30 CEST to 02:30 CET');
    });
});

describe('AvailabilityGrid, what it says', () => {
    it("names each entry's day with several days, and leaves out what is not drawn", () => {
        draw({
            days: 2,
            rows: [
                {
                    id: 'a',
                    name: 'A',
                    blocks: [
                        { start: at('05:00'), end: at('06:00') },
                        { start: at('09:00', '2026-12-11'), end: at('10:00', '2026-12-11') },
                    ],
                },
            ],
            draft: null,
        });
        const cell = $('[role="cell"]')!.querySelector('.sr-only:last-child')!.textContent;
        expect(cell).toBe('Friday 11 December: Busy 09:00 to 10:00.');
    });

    it('says no presence for a row the viewer may not see', () => {
        draw({ rows: [{ id: 'n', name: 'Nils Berg', presence: 'away', access: 'no-permission' }] });
        const head = read($('[role="rowheader"]')!).replace(/\s+/g, ' ').trim();
        expect(head).toBe('Nils Berg');
    });

    it('counts the dragged range in the summary while it is dragged', () => {
        draw();
        const summary = () => $('[data-slot="availability-grid-summary"]')!.textContent;
        expect(summary()).toContain('2 free, 1 busy, 1 tentative, 1 not shown');
        act(() => {
            $('[data-slot="availability-grid-band"]')!.dispatchEvent(
                pointer('pointerdown', x(480)),
            );
        });
        act(() => {
            window.dispatchEvent(pointer('pointermove', x(540)));
        });
        expect(summary()).toContain('16:00');
        expect(summary()).toContain('3 free, 0 busy, 1 tentative, 1 not shown');
        act(() => {
            window.dispatchEvent(pointer('pointerup', x(540)));
        });
    });

    it('places nothing when a block is pressed', () => {
        const { onDraftChange } = draw();
        fireEvent.click($('[data-slot="availability-grid-block"]')!, {
            clientX: 238 + 126,
            button: 0,
        });
        expect(onDraftChange).not.toHaveBeenCalled();
    });

    it('names no zone in the caption until one can be named', () => {
        // On the server the runtime's zone is the reader's and unknown: the caption names none.
        const html = renderToString(
            <AvailabilityGrid rows={rows} date="2026-12-10" locale="en-GB" layout="full" />,
        );
        expect(html).toContain('Free and busy time, Thursday, 10 December 2026</span>');
        expect(html).not.toMatch(/times in/);
    });

    it('says an error row once on a phone, in the cell words and not twice', () => {
        draw({ layout: 'compact', rows: [{ id: 'c', name: 'C', access: 'error' }] });
        const row = $('[data-slot="availability-grid-row"]')!;
        expect(read(row).split('This calendar could not be loaded.').length - 1).toBe(1);
        expect(row.textContent).toContain('Try again');
    });
});

describe('AvailabilityGrid, in development', () => {
    it('warns once for a date, hours and a snap it cannot read', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { rerender } = draw({ date: '10.12.2026', hours: [19, 7], snap: 7 });
        rerender(
            <StrictMode>
                <AvailabilityGrid
                    rows={rows}
                    date="10.12.2026"
                    hours={[19, 7]}
                    snap={7}
                    locale="de-DE"
                    layout="full"
                />
            </StrictMode>,
        );
        const said = warn.mock.calls.map(([words]) => String(words));
        expect(said.filter((w) => w.includes('the date "10.12.2026"'))).toHaveLength(1);
        expect(said.filter((w) => w.includes('the hours [19,7]'))).toHaveLength(1);
        expect(said.filter((w) => w.includes('snap to 7 minutes'))).toHaveLength(1);
        warn.mockRestore();
    });
});

describe('AvailabilityGrid, a tentative block in a colour', () => {
    it("draws its dashed edge and hatch in the colour's dark mark in dark", () => {
        draw({
            rows: [
                {
                    id: 'a',
                    name: 'A',
                    blocks: [
                        {
                            start: at('09:00'),
                            end: at('10:00'),
                            kind: 'tentative',
                            tone: { colour: '#1d4ed8' },
                        },
                    ],
                },
            ],
        });
        const block = $('[data-slot="availability-grid-block"]')!;
        const light = block.style.getPropertyValue('--brix-block-role');
        const dark = block.style.getPropertyValue('--brix-block-role-dark');
        expect(light).not.toBe('');
        expect(dark).not.toBe('');
        expect(dark).not.toBe(light);
        expect(
            has(
                block,
                'dark:[--brix-block-ink:var(--brix-block-role-dark,var(--brix-block-role,var(--muted-foreground)))]',
            ),
        ).toBe(true);
    });
});

describe('AvailabilityGrid, several days across a clock change', () => {
    it('keeps the real length when a key steps the range past a short day', () => {
        const { onDraftChange } = draw({
            date: '2026-03-28',
            days: 3,
            hours: [0, 24],
            now: undefined,
            draft: { start: '2026-03-29T23:00:00+02:00', end: '2026-03-30T00:00:00+02:00' },
        });
        fireEvent.keyDown(handle('time'), { key: 'ArrowRight' });
        expect(onDraftChange.mock.calls).toEqual([
            [{ start: '2026-03-29T23:15:00+02:00', end: '2026-03-30T00:15:00+02:00' }],
        ]);
    });
});

/** Two benches as rows: one booked, one closed in the morning. */
const benches: AvailabilityRow[] = [
    {
        id: 'bench-1',
        name: 'Bench 1',
        kind: 'resource',
        blocks: [{ start: at('10:00'), end: at('11:00'), title: 'Wheel truing' }],
    },
    {
        id: 'bench-2',
        name: 'Bench 2',
        kind: 'resource',
        blocks: [{ start: at('14:00'), end: at('15:00'), kind: 'tentative' }],
        closures: [{ start: at('07:00'), end: at('09:00'), label: 'Floor cleaning' }],
    },
];

const click = (element: Element, clientX: number) =>
    act(() => {
        element.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX, button: 0 }));
    });

describe('AvailabilityGrid, create on a press', () => {
    it('calls onSlotPress with the row and the snapped instant, and moves no range', () => {
        const onSlotPress = vi.fn();
        const view = draw({ rows: benches, onSlotPress });
        const [, second] = $$('[data-slot="availability-grid-timeline"]');
        // 238 + 150px is 2h40m into the day: 09:40, on the 15-minute grid 09:30.
        click(second!, 238 + 150);
        expect(onSlotPress).toHaveBeenCalledWith({
            rowId: 'bench-2',
            start: '2026-12-10T09:30:00+01:00',
            day: '2026-12-10',
        });
        expect(view.onDraftChange).not.toHaveBeenCalled();
    });

    it('calls it with no draft at all, the grid read-only', () => {
        const onSlotPress = vi.fn();
        draw({ rows: benches, draft: undefined, onDraftChange: undefined, onSlotPress });
        click($('[data-slot="availability-grid-timeline"]')!, 238 + 56 * 5);
        expect(onSlotPress).toHaveBeenCalledWith(
            expect.objectContaining({ rowId: 'bench-1', start: '2026-12-10T12:00:00+01:00' }),
        );
    });

    it('calls nothing for a press on a block or a closure', () => {
        const onSlotPress = vi.fn();
        const view = draw({ rows: benches, onSlotPress });
        click($('[data-slot="availability-grid-block"]')!, 238 + 56 * 3.5);
        click($('[data-slot="availability-grid-closure"]')!, 238 + 30);
        // The closure's time pressed through the timeline itself is no slot either.
        click($$('[data-slot="availability-grid-timeline"]')[1]!, 238 + 30);
        expect(onSlotPress).not.toHaveBeenCalled();
        expect(view.onDraftChange).not.toHaveBeenCalled();
    });

    it('calls nothing on a disabled grid', () => {
        const onSlotPress = vi.fn();
        draw({ rows: benches, onSlotPress, disabled: true });
        click($('[data-slot="availability-grid-timeline"]')!, 238 + 56 * 5);
        expect(onSlotPress).not.toHaveBeenCalled();
    });

    it('calls it from a bar on a phone', () => {
        const onSlotPress = vi.fn();
        layout.mockImplementation(function (this: Element) {
            return (this as HTMLElement).dataset?.slot === 'availability-grid-bar'
                ? rect(0, 0, 500, 22)
                : rect(0, 0, 0, 0);
        });
        draw({ rows: benches, onSlotPress, layout: 'compact' });
        // 08:00 to 18:00 over 500px: 250px is 13:00.
        click($('[data-slot="availability-grid-bar"]')!, 250);
        expect(onSlotPress).toHaveBeenCalledWith(
            expect.objectContaining({ rowId: 'bench-1', start: '2026-12-10T13:00:00+01:00' }),
        );
    });
});

const jobs: AvailabilityRow[] = [
    {
        id: 'jonas',
        name: 'Jonas Weber',
        blocks: [
            { id: 'job-1045', start: at('15:00'), end: at('15:30'), title: 'Brake bleed #1045' },
            { start: at('09:00'), end: at('10:30') },
        ],
    },
    { id: 'nils', name: 'Nils Berg', access: 'no-permission' },
    {
        id: 'mara',
        name: 'Mara Linden',
        blocks: [
            {
                id: 'job-1046',
                start: at('11:00'),
                end: at('12:00'),
                kind: 'tentative',
                title: 'Spoke check',
            },
            { id: 'job-1047', start: at('16:00'), end: at('17:00'), title: 'Wheel truing' },
        ],
    },
];

const blocks = () => $$('[data-slot="availability-grid-block"]');
/** The name `aria-labelledby` gives an element. */
const labelOf = (element: HTMLElement) =>
    (element.getAttribute('aria-labelledby') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent ?? '')
        .join(' ')
        .trim();

describe('AvailabilityGrid, pressing a block', () => {
    // A focused block opens its tooltip, which places itself with an observer jsdom does not have.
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
    afterEach(() => vi.unstubAllGlobals());

    it('draws blocks as before without a listener: hidden, no button and no tab stop', () => {
        draw({ rows: jobs });
        expect(blocks()).toHaveLength(4);
        for (const block of blocks()) {
            expect(block.tagName).toBe('SPAN');
            expect(block.getAttribute('aria-hidden')).toBe('true');
            expect(block.hasAttribute('tabindex')).toBe(false);
        }
    });

    it('draws each block as a named button with a listener, one of them the tab stop', () => {
        draw({ rows: jobs, onBlockPress: vi.fn() });
        const drawn = blocks();
        expect(drawn).toHaveLength(4);
        for (const block of drawn) {
            expect(block.tagName).toBe('BUTTON');
            expect(block.getAttribute('type')).toBe('button');
            expect(block.hasAttribute('aria-hidden')).toBe(false);
        }
        // In time order, each named as the row's cell would say it, the overlap included.
        expect(labelOf(drawn[0]!)).toBe('Jonas Weber, Busy 09:00 to 10:30');
        expect(labelOf(drawn[1]!)).toBe(
            'Jonas Weber, Busy 15:00 to 15:30, Brake bleed #1045. Overlaps Brake bleed #1045 (Jonas Weber)',
        );
        // A titled tentative block keeps its kind.
        expect(labelOf(drawn[2]!)).toBe('Mara Linden, Tentative 11:00 to 12:00, Spoke check');
        expect(labelOf(drawn[3]!)).toBe('Mara Linden, Busy 16:00 to 17:00, Wheel truing');
        // The earliest block of the first row that has one holds the stop.
        expect(drawn.filter((block) => block.tabIndex === 0)).toEqual([drawn[0]]);
    });

    it('calls the listener with the row and the block, its id included, and no slot press', () => {
        const onBlockPress = vi.fn();
        const onSlotPress = vi.fn();
        const { onDraftChange } = draw({ rows: jobs, onBlockPress, onSlotPress });
        fireEvent.click(blocks()[1]!);
        expect(onBlockPress).toHaveBeenCalledTimes(1);
        expect(onBlockPress).toHaveBeenCalledWith({ row: jobs[0], block: jobs[0]!.blocks![0] });
        expect(onBlockPress.mock.calls[0]![0].block.id).toBe('job-1045');
        expect(onSlotPress).not.toHaveBeenCalled();
        expect(onDraftChange).not.toHaveBeenCalled();
    });

    it('moves the stop with the arrows, Home and End, and clamps at the ends', () => {
        draw({ rows: jobs, onBlockPress: vi.fn() });
        const [early, late, tentative, truing] = blocks();
        act(() => early!.focus());
        fireEvent.keyDown(early!, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(late);
        fireEvent.keyDown(late!, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(late);
        fireEvent.keyDown(late!, { key: 'Home' });
        expect(document.activeElement).toBe(early);
        // Down skips the row that shows nothing, to the block closest in time.
        fireEvent.keyDown(early!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(tentative);
        fireEvent.keyDown(tentative!, { key: 'End' });
        expect(document.activeElement).toBe(truing);
        fireEvent.keyDown(truing!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(truing);
        fireEvent.keyDown(truing!, { key: 'ArrowUp' });
        expect(document.activeElement).toBe(late);
        expect(blocks().filter((block) => block.tabIndex === 0)).toEqual([late]);
    });

    it('presses once on Enter however long it is held', () => {
        const onBlockPress = vi.fn();
        draw({ rows: jobs, onBlockPress });
        const block = blocks()[3]!;
        act(() => block.focus());
        fireEvent.keyDown(block, { key: 'Enter' });
        fireEvent.keyDown(block, { key: 'Enter', repeat: true });
        fireEvent.keyDown(block, { key: 'Enter', repeat: true });
        expect(onBlockPress).toHaveBeenCalledTimes(1);
        expect(onBlockPress).toHaveBeenCalledWith({ row: jobs[2], block: jobs[2]!.blocks![1] });
    });

    it('keeps the stop on a disabled grid and presses nothing', () => {
        const onBlockPress = vi.fn();
        draw({ rows: jobs, onBlockPress, disabled: true });
        const block = blocks()[0]!;
        expect(block.getAttribute('aria-disabled')).toBe('true');
        expect(block.tabIndex).toBe(0);
        fireEvent.click(block);
        fireEvent.keyDown(block, { key: 'Enter' });
        expect(onBlockPress).not.toHaveBeenCalled();
    });

    it('leaves the blocks out of the cell words, keeping the closures and the range line', () => {
        draw({
            rows: [{ ...jobs[0]!, closures: [{ start: at('12:00'), end: at('13:00') }] }],
            onBlockPress: vi.fn(),
        });
        const words = $('[data-slot="availability-grid-timeline"]')!.lastElementChild!.textContent;
        expect(words).toBe('Closed 12:00 to 13:00. Busy during the proposed meeting.');
    });

    it('keeps the stop on a block by its id when the blocks change order', () => {
        const grid = (given: AvailabilityRow[]) => (
            <AvailabilityGrid
                rows={given}
                date="2026-12-10"
                timeZone={ZONE}
                locale="en-GB"
                now={at('10:40')}
                draft={draft}
                layout="full"
                onBlockPress={() => {}}
            />
        );
        const view = render(grid(jobs));
        act(() => blocks()[1]!.focus());
        const reversed = [
            { ...jobs[0]!, blocks: [...jobs[0]!.blocks!].reverse() },
            ...jobs.slice(1),
        ];
        view.rerender(grid(reversed));
        const stops = blocks().filter((block) => block.tabIndex === 0);
        expect(stops.map((block) => block.dataset.block)).toEqual(['jonas#id:job-1045-0']);
    });

    it('keeps the bars of a phone hidden and clipped without a listener', () => {
        draw({ rows: jobs, layout: 'compact' });
        for (const block of blocks()) expect(block.tagName).toBe('SPAN');
        for (const bar of $$('[data-slot="availability-grid-bar"]')) {
            expect(bar.getAttribute('aria-hidden')).toBe('true');
            expect(bar.classList.contains('overflow-hidden')).toBe(true);
        }
    });
});

/** Bench 2 on a phone: 08:00 to 18:00 over a 304px bar, 30.4px an hour. */
const phoneRows: AvailabilityRow[] = [
    {
        id: 'bench-2',
        name: 'Bench 2',
        blocks: [
            { id: 'tyres', start: at('08:30'), end: at('10:00'), title: 'Tyre change #1060' },
            { id: 'bleed', start: at('15:00'), end: at('15:30'), title: 'Brake bleed' },
            { id: 'open-day', start: at('16:00'), end: at('17:30'), title: 'Open day' },
        ],
    },
    {
        id: 'bench-1',
        name: 'Bench 1',
        blocks: [{ id: 'frame', start: at('09:00'), end: at('10:30'), title: 'Frame alignment' }],
    },
];

const stubObserver = () =>
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe(): void {}
            unobserve(): void {}
            disconnect(): void {}
        },
    );

describe('AvailabilityGrid, pressing a block on a phone', () => {
    beforeEach(() => {
        stubObserver();
        layout.mockImplementation(function (this: Element) {
            return (this as HTMLElement).dataset?.slot === 'availability-grid-bar'
                ? rect(0, 0, 304, 22)
                : rect(0, 0, 0, 0);
        });
    });
    afterEach(() => vi.unstubAllGlobals());
    const bar = () => $('[data-slot="availability-grid-bar"]')!;
    const hour = (h: number) => (h - 8) * 30.4;

    it('draws the bars as buttons in one roving stop, the bar neither hidden nor clipped', () => {
        draw({ rows: phoneRows, onBlockPress: vi.fn(), layout: 'compact' });
        const drawn = blocks();
        expect(drawn.map((block) => block.tagName)).toEqual(Array(4).fill('BUTTON'));
        expect(drawn.filter((block) => block.tabIndex === 0)).toEqual([drawn[0]]);
        // The range overlaps it, and its name says so.
        expect(labelOf(drawn[1]!)).toBe(
            'Bench 2, Busy 15:00 to 15:30, Brake bleed. Overlaps Brake bleed (Bench 2)',
        );
        expect(bar().hasAttribute('aria-hidden')).toBe(false);
        expect(bar().classList.contains('overflow-hidden')).toBe(false);
        for (const part of bar().querySelectorAll('[data-slot="availability-grid-off-hours"]')) {
            expect(part.getAttribute('aria-hidden')).toBe('true');
        }
        act(() => drawn[0]!.focus());
        fireEvent.keyDown(drawn[0]!, { key: 'End' });
        expect(document.activeElement).toBe(blocks()[2]);
        fireEvent.keyDown(blocks()[2]!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(blocks()[3]);
    });

    it('takes the block under the finger, then the nearest edge within its slop', () => {
        const onBlockPress = vi.fn();
        const onSlotPress = vi.fn();
        draw({ rows: phoneRows, onBlockPress, onSlotPress, layout: 'compact' });
        const pressed = () =>
            onBlockPress.mock.calls.map(([press]) => (press as { block: { id: string } }).block.id);
        fireEvent.click(blocks()[1]!);
        // 5px past the half-hour's end, inside a third of the 15.2px gap: the earlier block.
        click(bar(), hour(15.5) + 5);
        // 5px before the next block's start: that block.
        click(bar(), hour(16) - 5);
        // 19px past the first block, where the gap is wide.
        click(bar(), hour(10) + 19);
        expect(pressed()).toEqual(['bleed', 'bleed', 'open-day', 'tyres']);
        expect(onSlotPress).not.toHaveBeenCalled();
        // The middle third of the gap still books.
        click(bar(), hour(15.5) + 7.6);
        expect(onSlotPress).toHaveBeenCalledTimes(1);
        expect(onBlockPress).toHaveBeenCalledTimes(4);
    });

    it('reaches across a closure beside a block with the slop, and presses nothing beyond it', () => {
        const onBlockPress = vi.fn();
        const onSlotPress = vi.fn();
        const closed: AvailabilityRow[] = [
            {
                ...phoneRows[0]!,
                closures: [{ start: at('10:00'), end: at('12:00'), label: 'Floor cleaning' }],
            },
        ];
        draw({ rows: closed, onBlockPress, onSlotPress, layout: 'compact' });
        const closure = $('[data-slot="availability-grid-closure"]')!;
        // 5px into the closure, which starts where the tyre change ends: the tyre change.
        click(closure, hour(10) + 5);
        expect(onBlockPress.mock.calls.map(([press]) => press.block.id)).toEqual(['tyres']);
        // Past the slop the closure is no bookable time: nothing is pressed.
        click(closure, hour(11));
        expect(onBlockPress).toHaveBeenCalledTimes(1);
        expect(onSlotPress).not.toHaveBeenCalled();
    });

    it('rings the block a tap across a closure takes while the finger is down', () => {
        const closed: AvailabilityRow[] = [
            {
                ...phoneRows[0]!,
                closures: [{ start: at('10:00'), end: at('12:00'), label: 'Floor cleaning' }],
            },
        ];
        draw({ rows: closed, onBlockPress: vi.fn(), layout: 'compact' });
        const closure = $('[data-slot="availability-grid-closure"]')!;
        fireEvent.pointerDown(closure, { button: 0, clientX: hour(10) + 5 });
        const tyres = blocks()[0]!;
        expect(tyres.hasAttribute('data-pressed')).toBe(true);
        expect(has(tyres, AVAILABILITY_BAR_PRESSED)).toBe(true);
        fireEvent.pointerUp(bar());
        expect(tyres.hasAttribute('data-pressed')).toBe(false);
    });

    it('rings the block a tap took while the finger is down', () => {
        draw({ rows: phoneRows, onBlockPress: vi.fn(), layout: 'compact' });
        fireEvent.pointerDown(bar(), { button: 0, clientX: hour(15.5) + 4 });
        const bleed = blocks()[1]!;
        expect(bleed.hasAttribute('data-pressed')).toBe(true);
        expect(has(bleed, AVAILABILITY_BAR_PRESSED)).toBe(true);
        fireEvent.pointerUp(bar());
        expect(bleed.hasAttribute('data-pressed')).toBe(false);
        fireEvent.pointerDown(bar(), { button: 0, clientX: hour(15.5) + 4 });
        fireEvent.pointerCancel(bar());
        expect(blocks().some((block) => block.hasAttribute('data-pressed'))).toBe(false);
    });

    it('keeps the tap on empty time without a block listener', () => {
        const onSlotPress = vi.fn();
        draw({ rows: phoneRows, onSlotPress, layout: 'compact' });
        click(bar(), hour(15.5) + 5);
        expect(onSlotPress).toHaveBeenCalledWith(
            expect.objectContaining({ rowId: 'bench-2', start: '2026-12-10T15:30:00+01:00' }),
        );
    });
});

/** A month of Bench 1: three jobs on the 9th, one on the 10th, a closed 12th. */
const monthRows: AvailabilityRow[] = [
    {
        id: 'bench-1',
        name: 'Bench 1',
        workingHours: [
            { start: at('08:00', '2026-12-09'), end: at('18:00', '2026-12-09') },
            { start: at('08:00'), end: at('18:00') },
        ],
        blocks: [
            { id: 'brake', start: at('14:30', '2026-12-09'), end: at('17:00', '2026-12-09') },
            {
                id: 'chain',
                start: at('08:00', '2026-12-09'),
                end: at('11:00', '2026-12-09'),
                title: 'Chain and cassette #1050',
                tone: 'info',
            },
            {
                id: 'ebike',
                start: at('11:00', '2026-12-09'),
                end: at('14:00', '2026-12-09'),
                title: 'E-bike service #1052',
                tone: { colour: '#0000ff' },
            },
            { id: 'service', start: at('09:00'), end: at('12:00'), title: 'E-bike service #1055' },
        ],
        closures: [
            {
                start: at('00:00', '2026-12-12'),
                end: at('00:00', '2026-12-13'),
                label: 'Stocktaking',
            },
        ],
    },
];

describe('AvailabilityGrid, pressing a block in the day columns', () => {
    beforeEach(stubObserver);
    afterEach(() => vi.unstubAllGlobals());
    const month = (props: Partial<Props> = {}) =>
        draw({ rows: monthRows, scale: 'days', date: '2026-12-10', ...props });
    const day = (column: number) => $$('[role="gridcell"]')[column]!;
    const entries = (cell: HTMLElement) => [
        ...cell.querySelectorAll<HTMLElement>('[data-slot="availability-grid-day-entry"]'),
    ];
    const more = (cell: HTMLElement) =>
        cell.querySelector<HTMLElement>('[data-slot="availability-grid-day-more"]');
    const idOf = (call: unknown[]) => (call[0] as { block: { id: string } }).block.id;

    it('draws the share bar as before without a listener', () => {
        month();
        expect(entries(day(9))).toHaveLength(0);
        expect(day(9).querySelector('[data-slot="availability-grid-day-fill"]')).not.toBeNull();
    });

    it("draws a day's blocks as entries in place of the share bar, a crowded day's first and +n", () => {
        month({ onBlockPress: vi.fn() });
        const tenth = day(9);
        expect(tenth.querySelector('[data-slot="availability-grid-day-fill"]')).toBeNull();
        expect(entries(tenth)).toHaveLength(1);
        expect(labelOf(entries(tenth)[0]!)).toBe(
            'Bench 1, Thursday 10 December: Busy 09:00 to 12:00, E-bike service #1055',
        );
        const ninth = day(8);
        expect(entries(ninth)).toHaveLength(1);
        expect(labelOf(entries(ninth)[0]!)).toContain('Chain and cassette #1050');
        expect(more(ninth)!.textContent!.trim()).toBe('+2');
        expect(more(ninth)!.getAttribute('aria-label')).toBe('2 more on Wednesday 9 December');
        // A closed day with no booking draws no entry; the cell's words keep the day and its share.
        expect(entries(day(11))).toHaveLength(0);
        expect(tenth.textContent).toContain(
            'Thursday 10 December: Partly busy, 3 hours of 10 hours',
        );
        expect(has(tenth, AVAILABILITY_DAY_CELL_ENTRIES)).toBe(true);
        expect(has(entries(tenth)[0]!, AVAILABILITY_BLOCK_BUTTON)).toBe(true);
    });

    it('calls only block-press for an entry, and slot-press for the rest of the cell', () => {
        const onBlockPress = vi.fn();
        const onSlotPress = vi.fn();
        month({ onBlockPress, onSlotPress });
        fireEvent.click(entries(day(9))[0]!);
        expect(onBlockPress).toHaveBeenCalledTimes(1);
        expect(idOf(onBlockPress.mock.calls[0]!)).toBe('service');
        expect(onSlotPress).not.toHaveBeenCalled();
        fireEvent.click(more(day(8))!);
        expect(onSlotPress).not.toHaveBeenCalled();
        expect(onBlockPress).toHaveBeenCalledTimes(1);
        fireEvent.click(day(9));
        expect(onSlotPress).toHaveBeenCalledTimes(1);
        expect(onSlotPress).toHaveBeenCalledWith(expect.objectContaining({ day: '2026-12-10' }));
    });

    it('opens the day list with +n, each row a block-press that closes it', () => {
        const onBlockPress = vi.fn();
        const onSlotPress = vi.fn();
        month({ onBlockPress, onSlotPress });
        const rowsShown = () => $$('[data-slot="availability-grid-day-row"]');
        fireEvent.click(more(day(8))!);
        expect(rowsShown()).toHaveLength(3);
        expect(document.body.textContent).toContain('Bench 1, Wednesday 9 December');
        expect(rowsShown().map((row) => row.textContent!.replace(/\s+/g, ' ').trim())).toEqual([
            '08:00–11:00Chain and cassette #1050',
            '11:00–14:00E-bike service #1052',
            '14:30–17:00Busy',
        ]);
        act(() => rowsShown()[0]!.focus());
        fireEvent.keyDown(rowsShown()[0]!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(rowsShown()[1]);
        // A held Enter presses nothing more; the press closes the list.
        fireEvent.keyDown(rowsShown()[1]!, { key: 'Enter', repeat: true });
        expect(onBlockPress).not.toHaveBeenCalled();
        fireEvent.keyDown(rowsShown()[1]!, { key: 'Enter' });
        expect(idOf(onBlockPress.mock.calls[0]!)).toBe('ebike');
        expect(rowsShown()).toHaveLength(0);
        fireEvent.click(more(day(8))!);
        fireEvent.click(rowsShown()[2]!);
        expect(idOf(onBlockPress.mock.calls[1]!)).toBe('brake');
        expect(rowsShown()).toHaveLength(0);
        expect(onSlotPress).not.toHaveBeenCalled();
    });

    it('renders the entries and the phone bars to a string, and hydrates them', () => {
        for (const [props, drawn] of [
            [{ scale: 'days', layout: 'full' }, 'availability-grid-day-entry'],
            [{ layout: 'compact' }, 'availability-grid-block'],
        ] as const) {
            const element = (
                <AvailabilityGrid
                    rows={monthRows}
                    date="2026-12-10"
                    timeZone={ZONE}
                    locale="en-GB"
                    now={at('10:40')}
                    onBlockPress={() => {}}
                    {...props}
                />
            );
            const html = renderToString(element);
            expect(html).toMatch(new RegExp(`<button[^>]*data-slot="${drawn}"`));
            const host = document.createElement('div');
            host.innerHTML = html;
            document.body.append(host);
            const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
            let root: ReturnType<typeof hydrateRoot> | undefined;
            try {
                act(() => {
                    root = hydrateRoot(host, element);
                });
                expect(errors).not.toHaveBeenCalled();
            } finally {
                act(() => root?.unmount());
                errors.mockRestore();
                host.remove();
            }
        }
    });

    it('keeps a list drawn in place out of the day press', async () => {
        const onBlockPress = vi.fn();
        const onSlotPress = vi.fn();
        render(
            <PortalTargetProvider target={null}>
                <AvailabilityGrid
                    rows={monthRows}
                    scale="days"
                    date="2026-12-10"
                    timeZone={ZONE}
                    locale="en-GB"
                    layout="full"
                    onBlockPress={onBlockPress}
                    onSlotPress={onSlotPress}
                />
            </PortalTargetProvider>,
        );
        fireEvent.click(more(day(8))!);
        const rowsShown = $$('[data-slot="availability-grid-day-row"]');
        expect(day(8).contains(rowsShown[0]!)).toBe(true);
        fireEvent.click(day(8).querySelector<HTMLElement>('[data-slot="popover-panel"]')!);
        fireEvent.click(rowsShown[0]!);
        expect(onBlockPress).toHaveBeenCalledTimes(1);
        expect(onSlotPress).not.toHaveBeenCalled();
        // Escape in the list returns to +n, not to the day around it.
        act(() => more(day(8))!.focus());
        fireEvent.click(more(day(8))!);
        const row = $('[data-slot="availability-grid-day-row"]')!;
        act(() => row.focus());
        fireEvent.keyDown(row, { key: 'Escape' });
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        expect($('[data-slot="availability-grid-day-row"]')).toBeNull();
        expect(document.activeElement).toBe(more(day(8)));
    });

    it('moves the stop to the day whose entry or +n takes the focus', () => {
        month({ onBlockPress: vi.fn() });
        act(() => entries(day(8))[0]!.focus());
        expect(day(8).tabIndex).toBe(0);
        expect(day(9).tabIndex).toBe(-1);
        expect(more(day(8))!.tabIndex).toBe(0);
        act(() => entries(day(9))[0]!.focus());
        expect(day(9).tabIndex).toBe(0);
        act(() => more(day(8))!.focus());
        expect(day(8).tabIndex).toBe(0);
        expect(entries(day(9))[0]!.tabIndex).toBe(-1);
    });

    it("draws a closed day's bookings over its hatch", () => {
        const booked: AvailabilityRow[] = [
            {
                ...monthRows[0]!,
                workingHours: [
                    ...monthRows[0]!.workingHours!,
                    { start: at('08:00', '2026-12-12'), end: at('18:00', '2026-12-12') },
                ],
                blocks: [
                    ...monthRows[0]!.blocks!,
                    {
                        id: 'truing',
                        start: at('10:00', '2026-12-12'),
                        end: at('11:00', '2026-12-12'),
                        title: 'Wheel truing #1057',
                    },
                ],
            },
        ];
        month({ onBlockPress: vi.fn(), rows: booked });
        const twelfth = day(11);
        expect(twelfth.dataset.state).toBe('closed');
        const parts = [...twelfth.children];
        const hatch = parts.findIndex((part) => has(part, AVAILABILITY_DAY_CLOSED));
        expect(hatch).toBeGreaterThanOrEqual(0);
        expect(entries(twelfth)).toHaveLength(1);
        expect(labelOf(entries(twelfth)[0]!)).toContain('Wheel truing #1057');
        expect(twelfth.querySelector('[data-slot="availability-grid-day-closed"]')).toBeNull();
    });

    it("puts the active day's entries and +n in the Tab sequence, Escape back to the day", () => {
        const onBlockPress = vi.fn();
        month({ onBlockPress });
        const grid = $('[data-slot="availability-grid-table"]')!;
        const tabbable = () =>
            [...grid.querySelectorAll<HTMLElement>('[tabindex]')].filter((el) => el.tabIndex === 0);
        expect(tabbable()).toEqual([day(9), entries(day(9))[0]]);
        expect(entries(day(8))[0]!.tabIndex).toBe(-1);
        act(() => day(9).focus());
        fireEvent.keyDown(day(9), { key: 'ArrowLeft' });
        expect(tabbable()).toEqual([day(8), entries(day(8))[0], more(day(8))]);
        const entry = entries(day(8))[0]!;
        act(() => entry.focus());
        fireEvent.keyDown(entry, { key: 'Escape' });
        expect(document.activeElement).toBe(day(8));
        act(() => entry.focus());
        fireEvent.keyDown(entry, { key: 'Enter' });
        fireEvent.keyDown(entry, { key: 'Enter', repeat: true });
        fireEvent.keyDown(entry, { key: 'ArrowRight' });
        expect(onBlockPress).toHaveBeenCalledTimes(1);
        expect(document.activeElement).toBe(entry);
    });

    it('keeps the entries pressable on a day with no free time, and presses nothing disabled', () => {
        const onBlockPress = vi.fn();
        const full: AvailabilityRow[] = [
            { ...monthRows[0]!, blocks: [{ id: 'all', start: at('08:00'), end: at('18:00') }] },
        ];
        const view = month({ onBlockPress, onSlotPress: vi.fn(), rows: full });
        expect(day(9).getAttribute('aria-disabled')).toBe('true');
        fireEvent.click(entries(day(9))[0]!);
        expect(onBlockPress).toHaveBeenCalledTimes(1);
        view.unmount();
        month({ onBlockPress, rows: full, disabled: true });
        const entry = entries(day(9))[0]!;
        expect(entry.getAttribute('aria-disabled')).toBe('true');
        fireEvent.click(entry);
        expect(onBlockPress).toHaveBeenCalledTimes(1);
    });
});

describe('AvailabilityGrid, a title on a colour and on a pair', () => {
    const toned: AvailabilityRow[] = [
        {
            id: 'bench-1',
            name: 'Bench 1',
            blocks: [
                {
                    start: at('09:00'),
                    end: at('12:00'),
                    title: 'E-bike service #1055',
                    tone: { colour: '#0000ff' },
                },
                {
                    start: at('13:00'),
                    end: at('15:00'),
                    title: 'Workshop open day',
                    tone: { wash: '--success', ink: '--success-on-wash' },
                },
            ],
        },
    ];

    it('draws the title on the plate in the derived ink, outlined in the mark', () => {
        draw({ rows: toned });
        const [colour, pair] = blocks();
        expect(colour!.textContent).toContain('E-bike service #1055');
        expect(has(colour!, AVAILABILITY_BLOCK_PLATE)).toBe(true);
        expect(has(colour!, AVAILABILITY_BLOCK_PLATE_COLOUR)).toBe(true);
        expect(colour!.style.getPropertyValue('--brix-tone-ink')).not.toBe('');
        expect(colour!.style.getPropertyValue('--brix-tone-mark')).not.toBe('');
        expect(pair!.textContent).toContain('Workshop open day');
        expect(has(pair!, AVAILABILITY_BLOCK_PLATE)).toBe(true);
        expect(has(pair!, AVAILABILITY_BLOCK_PLATE_PAIR)).toBe(true);
        expect(pair!.style.getPropertyValue('--brix-tone-ink')).toBe('var(--success-on-wash)');
        expect(pair!.style.getPropertyValue('--brix-tone-plate')).toMatch(
            /^color-mix\(in srgb, var\(--success\) 10%, var\(--card\)\)$/,
        );
        expect(colour!.style.getPropertyValue('--brix-tone-plate')).toMatch(
            /^color-mix\(in srgb, /,
        );
    });

    it("keeps the solid mark where nothing is written: a phone's bar", () => {
        layout.mockImplementation(() => rect(0, 0, 304, 22));
        draw({ rows: toned, layout: 'compact' });
        const [colour, pair] = blocks();
        expect(has(colour!, AVAILABILITY_BLOCK_PLATE)).toBe(false);
        expect(colour!.textContent).toBe('');
        expect(pair!.classList.contains('bg-(color:--brix-tone-wash)')).toBe(true);
    });
});

describe('AvailabilityGrid, closures', () => {
    it('draws a closure as a hatched band with no words, under the blocks, and says it', () => {
        draw({ rows: benches });
        const band = $('[data-slot="availability-grid-closure"]')!;
        expect(has(band, AVAILABILITY_CLOSURE)).toBe(true);
        expect(band.textContent).toBe('');
        expect(band.style.insetInlineStart).toBe('0%');
        const row = $$('[data-slot="availability-grid-row"]')[1]!;
        expect(row.textContent).toContain('Closed 07:00 to 09:00, Floor cleaning.');
        const parts = [...row.querySelectorAll('[data-slot]')].map((el) =>
            el.getAttribute('data-slot'),
        );
        expect(parts.indexOf('availability-grid-closure')).toBeLessThan(
            parts.indexOf('availability-grid-block'),
        );
    });

    it('counts a row whose closure the range overlaps as busy, and rings the band only', () => {
        draw({ rows: benches, draft: { start: at('07:30'), end: at('08:30') } });
        expect($('[data-slot="availability-grid-summary"]')!.textContent).toContain(
            '1 free, 1 busy',
        );
        expect($('[data-slot="availability-grid-conflict"]')!.textContent).toBe(
            'Overlaps Closed: Floor cleaning (Bench 2)',
        );
        expect(has($('[data-slot="availability-grid-band"]')!, AVAILABILITY_CONFLICT)).toBe(true);
        expect($('[data-slot="availability-grid-closure"]')!.hasAttribute('data-conflict')).toBe(
            false,
        );
        expect($$('[data-slot="availability-grid-block"][data-conflict]')).toHaveLength(0);
    });

    it('names a closure with no label, and a block with no title, by what they are', () => {
        const plain: AvailabilityRow[] = [
            { id: 'b1', name: 'Bench 1', blocks: [{ start: at('10:00'), end: at('11:00') }] },
            { id: 'b2', name: 'Bench 2', closures: [{ start: at('07:00'), end: at('09:00') }] },
        ];
        draw({ rows: plain, draft: { start: at('10:00'), end: at('10:30') } });
        expect($('[data-slot="availability-grid-conflict"]')!.textContent).toBe(
            'Overlaps busy time (Bench 1)',
        );
        cleanup();
        draw({ rows: plain, draft: { start: at('08:00'), end: at('08:30') } });
        expect($('[data-slot="availability-grid-conflict"]')!.textContent).toBe(
            'Overlaps a closure (Bench 2)',
        );
    });
});

describe('AvailabilityGrid, overlaps', () => {
    it('rings an overlapped block and the range, and names it in the summary', () => {
        draw({ rows: benches, draft: { start: at('10:30'), end: at('11:30') } });
        const [booked] = $$('[data-slot="availability-grid-block"]');
        expect(booked!.hasAttribute('data-conflict')).toBe(true);
        expect(has(booked!, AVAILABILITY_CONFLICT)).toBe(true);
        expect(has($('[data-slot="availability-grid-band"]')!, AVAILABILITY_CONFLICT)).toBe(true);
        expect($('[data-slot="availability-grid-conflict"]')!.textContent).toBe(
            'Overlaps Wheel truing (Bench 1)',
        );
    });

    it('marks no tentative block, and nothing without an overlap', () => {
        draw({ rows: benches, draft: { start: at('14:00'), end: at('14:30') } });
        expect($$('[data-conflict]')).toHaveLength(0);
        expect($('[data-slot="availability-grid-conflict"]')).toBeNull();
    });

    it('counts the others when the range overlaps several', () => {
        const more: AvailabilityRow[] = [
            ...benches,
            { id: 'bench-3', name: 'Bench 3', blocks: [{ start: at('10:00'), end: at('12:00') }] },
        ];
        draw({ rows: more, draft: { start: at('10:30'), end: at('11:30') } });
        expect($('[data-slot="availability-grid-conflict"]')!.textContent).toBe(
            'Overlaps Wheel truing (Bench 1) and more: 1',
        );
    });

    it('says the overlap once the range rests', () => {
        vi.useFakeTimers();
        const view = draw({ rows: benches, draft: { start: at('10:30'), end: at('11:30') } });
        view.rerender(
            <StrictMode>
                <AvailabilityGrid
                    rows={benches}
                    date="2026-12-10"
                    timeZone={ZONE}
                    locale="en-GB"
                    now={at('10:40')}
                    layout="full"
                    draft={{ start: at('10:15'), end: at('11:15') }}
                    onDraftChange={() => {}}
                />
            </StrictMode>,
        );
        act(() => {
            vi.advanceTimersByTime(500);
        });
        expect($('[data-slot="availability-grid-status"]')!.textContent).toContain(
            'Overlaps Wheel truing (Bench 1)',
        );
    });
});

describe('AvailabilityGrid, the day columns', () => {
    const month = (props: Partial<Props> = {}) =>
        draw({
            rows: [
                ...benches,
                {
                    id: 'bench-3',
                    name: 'Bench 3',
                    workingHours: [{ start: at('08:00'), end: at('18:00') }],
                    blocks: [{ start: at('08:00', '2026-12-11'), end: at('20:00', '2026-12-11') }],
                },
                { id: 'bench-4', name: 'Bench 4', access: 'error' },
            ],
            scale: 'days',
            date: '2026-12-10',
            ...props,
        });

    it('draws a grid of one column per day of the month, named by the month', () => {
        month();
        expect($('[data-slot="availability-grid-table"]')!.getAttribute('role')).toBe('grid');
        expect($$('[data-slot="availability-grid-day-head"]')).toHaveLength(31);
        expect($('[data-slot="availability-grid-title"]')!.textContent).toBe('December 2026');
        expect($('[data-slot="availability-grid-draft"]')).toBeNull();
        expect($('[data-slot="availability-grid-summary"]')).toBeNull();
        const row = $$('[data-slot="availability-grid-row"]')[0]!;
        expect(row.querySelectorAll('[role="gridcell"]')).toHaveLength(31);
    });

    it('fills a day as far as it is taken, hatches a closed one and grounds an off one', () => {
        month();
        const drawn = $$('[data-slot="availability-grid-row"]');
        const tenth = drawn[0]!.querySelectorAll<HTMLElement>('[role="gridcell"]')[9]!;
        expect(tenth.dataset.state).toBe('partial');
        expect(
            tenth.querySelector<HTMLElement>('[data-slot="availability-grid-day-fill"]')!.style
                .height,
        ).toContain(String(1 / 12));
        expect(tenth.textContent).toContain(
            'Thursday 10 December: Partly busy, 1 hour of 12 hours',
        );
        const third = drawn[2]!.querySelectorAll<HTMLElement>('[role="gridcell"]');
        expect(third[9]!.dataset.state).toBe('free');
        expect(third[10]!.dataset.state).toBe('off');
        expect(has(third[10]!, AVAILABILITY_DAY_CELL_OFF)).toBe(true);
        const error = drawn[3]!.querySelectorAll<HTMLElement>('[role="gridcell"]')[0]!;
        expect(error.dataset.state).toBe('hidden');
        expect(error.textContent).toContain('This calendar could not be loaded.');
    });

    it('marks a closed day, and keeps its label in its words', () => {
        month({
            rows: [
                {
                    id: 'bench-1',
                    name: 'Bench 1',
                    closures: [
                        {
                            start: at('00:00', '2026-12-24'),
                            end: at('00:00', '2026-12-25'),
                            label: 'Holiday',
                        },
                    ],
                },
            ],
        });
        const day = $$('[role="gridcell"]')[23]!;
        expect(day.dataset.state).toBe('closed');
        expect(day.textContent).toContain('Closed, Holiday');
    });

    it('is one tab stop the arrows, Home and End move, clamped at the edges', () => {
        month();
        const stops = $$('[role="gridcell"]').filter((cell) => cell.tabIndex === 0);
        expect(stops).toHaveLength(1);
        expect(stops[0]!.dataset.column).toBe('9');
        act(() => stops[0]!.focus());
        const press = (name: string) => fireEvent.keyDown(document.activeElement!, { key: name });
        press('ArrowRight');
        press('ArrowDown');
        expect((document.activeElement as HTMLElement).dataset).toMatchObject({
            row: '1',
            column: '10',
        });
        press('End');
        expect((document.activeElement as HTMLElement).dataset.column).toBe('30');
        press('ArrowRight');
        expect((document.activeElement as HTMLElement).dataset.column).toBe('30');
        press('Home');
        press('ArrowUp');
        press('ArrowUp');
        expect((document.activeElement as HTMLElement).dataset).toMatchObject({
            row: '0',
            column: '0',
        });
        expect($$('[role="gridcell"]').filter((cell) => cell.tabIndex === 0)).toEqual([
            document.activeElement,
        ]);
    });

    it("calls onSlotPress with a day's first shown hour, never on a busy or closed day", () => {
        const onSlotPress = vi.fn();
        month({ onSlotPress });
        const drawn = $$('[data-slot="availability-grid-row"]');
        fireEvent.click(drawn[0]!.querySelectorAll<HTMLElement>('[role="gridcell"]')[9]!);
        expect(onSlotPress).toHaveBeenLastCalledWith({
            rowId: 'bench-1',
            start: '2026-12-10T07:00:00+01:00',
            day: '2026-12-10',
        });
        const cell = drawn[1]!.querySelectorAll<HTMLElement>('[role="gridcell"]')[3]!;
        act(() => cell.focus());
        fireEvent.keyDown(cell, { key: 'Enter' });
        expect(onSlotPress).toHaveBeenLastCalledWith(
            expect.objectContaining({ rowId: 'bench-2', day: '2026-12-04' }),
        );
        expect(onSlotPress).toHaveBeenCalledTimes(2);
        fireEvent.click(drawn[3]!.querySelectorAll<HTMLElement>('[role="gridcell"]')[0]!);
        expect(onSlotPress).toHaveBeenCalledTimes(2);
    });

    it('moves a month with Previous and Next, or the count of days', () => {
        const view = month();
        fireEvent.click($('[aria-label="Next month"]')!);
        expect(view.onDateChange).toHaveBeenLastCalledWith('2027-01-01');
        cleanup();
        const days = month({ dayColumns: 7 });
        expect($$('[data-slot="availability-grid-day-head"]')).toHaveLength(7);
        expect($('[data-slot="availability-grid-title"]')!.textContent).toBe(
            'Thursday, 10 December 2026 – Wednesday, 16 December 2026',
        );
        fireEvent.click($('[aria-label="Earlier days"]')!);
        expect(days.onDateChange).toHaveBeenLastCalledWith('2026-12-03');
    });

    it('keeps the hours on a phone', () => {
        month({ layout: 'compact' });
        expect($('[role="grid"]')).toBeNull();
        expect($('[data-slot="availability-grid-bar"]')).not.toBeNull();
    });
});

describe('AvailabilityGrid, the day columns, closures and presses', () => {
    const closedMorning: AvailabilityRow[] = [
        {
            id: 'bench-2',
            name: 'Bench 2',
            workingHours: [
                { start: at('08:00'), end: at('18:00') },
                { start: at('08:00', '2026-12-11'), end: at('18:00', '2026-12-11') },
            ],
            blocks: [
                { start: at('11:00'), end: at('12:00') },
                { start: at('08:00', '2026-12-11'), end: at('18:00', '2026-12-11') },
            ],
            closures: [
                { start: at('08:00'), end: at('10:00'), label: 'Floor cleaning' },
                {
                    start: at('09:00', '2026-12-12'),
                    end: at('12:00', '2026-12-12'),
                    label: 'Inventory',
                },
            ],
        },
    ];
    const month = (props: Partial<Props> = {}) =>
        draw({ rows: closedMorning, scale: 'days', date: '2026-12-10', ...props });

    it('stacks the closed share as the hatch on the busy share', () => {
        month();
        const day = $$('[role="gridcell"]')[9]!;
        const fill = day.querySelector<HTMLElement>('[data-slot="availability-grid-day-fill"]')!;
        const closed = day.querySelector<HTMLElement>(
            '[data-slot="availability-grid-day-closed"]',
        )!;
        expect(fill.style.height).toContain(String(1 / 10));
        expect(closed.style.height).toContain(String(2 / 10));
        expect(closed.style.bottom).toContain(String(1 / 10));
        expect(day.textContent).toContain(
            'Partly busy, 3 hours of 10 hours. Closed, Floor cleaning',
        );
    });

    it('keeps the hatch and the label of a closure on a day with no working hours', () => {
        month();
        const day = $$('[role="gridcell"]')[11]!;
        expect(day.dataset.state).toBe('off');
        expect(day.querySelector('[data-slot="availability-grid-day-closed"]')).not.toBeNull();
        expect(day.textContent).toContain('No working hours. Closed, Inventory');
    });

    it("presses at the day's first free working instant, and marks a day with none", () => {
        const onSlotPress = vi.fn();
        month({ onSlotPress });
        const days = $$('[role="gridcell"]');
        fireEvent.click(days[9]!);
        expect(onSlotPress).toHaveBeenLastCalledWith({
            rowId: 'bench-2',
            start: '2026-12-10T10:00:00+01:00',
            day: '2026-12-10',
        });
        expect(days[10]!.getAttribute('aria-disabled')).toBe('true');
        expect(days[11]!.getAttribute('aria-disabled')).toBe('true');
        expect(days[9]!.hasAttribute('aria-disabled')).toBe(false);
        act(() => days[10]!.focus());
        fireEvent.keyDown(days[10]!, { key: 'Enter' });
        expect(onSlotPress).toHaveBeenCalledTimes(1);
    });

    it('presses a day its bookings cover with pressCoveredDays, never a closed or an off day', () => {
        const onSlotPress = vi.fn();
        month({ onSlotPress, pressCoveredDays: true });
        const days = $$('[role="gridcell"]');
        expect(days[10]!.dataset.state).toBe('busy');
        expect(days[10]!.hasAttribute('aria-disabled')).toBe(false);
        fireEvent.click(days[10]!);
        expect(onSlotPress).toHaveBeenLastCalledWith({
            rowId: 'bench-2',
            start: '2026-12-11T08:00:00+01:00',
            day: '2026-12-11',
        });
        expect(days[11]!.getAttribute('aria-disabled')).toBe('true');
        fireEvent.click(days[11]!);
        expect(onSlotPress).toHaveBeenCalledTimes(1);
    });

    it('presses once for a held Enter or Space', () => {
        const onSlotPress = vi.fn();
        month({ onSlotPress });
        const day = $$('[role="gridcell"]')[9]!;
        act(() => day.focus());
        for (const name of ['Enter', ' ']) {
            fireEvent.keyDown(day, { key: name });
            fireEvent.keyDown(day, { key: name, repeat: true });
        }
        expect(onSlotPress).toHaveBeenCalledTimes(2);
    });
});
