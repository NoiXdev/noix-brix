import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { h } from 'vue';
import AvailabilityGrid from './AvailabilityGrid.vue';
import {
    AVAILABILITY_BLOCK_TENTATIVE,
    AVAILABILITY_CLOSURE,
    AVAILABILITY_CONFLICT,
    AVAILABILITY_DAY_CELL_OFF,
    AVAILABILITY_HANDLE_INVALID,
    AVAILABILITY_OUT_OF_OFFICE,
} from './availabilityGridClasses';
import type { AvailabilityRow } from './types';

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

let wrapper: VueWrapper | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    layout.mockRestore();
    vi.useRealTimers();
    document.body.innerHTML = '';
});

function draw(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const given: Record<string, unknown> = {
        rows,
        date: '2026-12-10',
        timeZone: ZONE,
        locale: 'en-GB',
        now: at('10:40'),
        draft,
        // A listener makes the draft controlled: the grid draws what it is given.
        'onUpdate:draft': () => {},
        layout: 'full',
        ...props,
    };
    // A key given as undefined is not given at all (no listener: the draft is the grid's own).
    for (const key of Object.keys(given)) if (given[key] === undefined) delete given[key];
    wrapper = mount(AvailabilityGrid, {
        props: given as never,
        slots: slots as never,
        attachTo: document.body,
    });
    return wrapper;
}

const $ = (selector: string) => document.querySelector<HTMLElement>(selector);
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const has = (element: Element, value: string) =>
    value.split(' ').every((token) => element.classList.contains(token));
const handle = (which: 'time' | 'length') => $(`[data-slot="availability-grid-draft-${which}"]`)!;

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
        expect($('[data-slot="availability-grid-axis"]')!.getAttribute('aria-hidden')).toBe('true');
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
        // What a screen reader reads: the text outside every aria-hidden part.
        const read = (node: Node): string =>
            node instanceof HTMLElement && node.getAttribute('aria-hidden') === 'true'
                ? ''
                : node.nodeType === Node.TEXT_NODE
                  ? (node.textContent ?? '')
                  : [...node.childNodes].map(read).join('');
        const heads = $$('[role="rowheader"]').map((cell) =>
            read(cell).replace(/\s+/g, ' ').trim(),
        );
        expect(heads[0]).toBe('Jonas Weber, Mechanic, frames, In a meeting');
        expect(heads[4]).toBe('Paint booth');
        expect($$('[data-slot="record-avatar"]')).toHaveLength(1);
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
        // 09:00 to 10:30 is 120 to 210 minutes of 720.
        expect(blocks[0]!.style.insetInlineStart).toBe(`${(120 / 720) * 100}%`);
        // A 90-minute block is 84px wide: wide enough for its word; a 30-minute one is not.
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

    it('draws the rows that show no blocks, and calls retry for an error row', async () => {
        const w = draw({
            rows: [
                { id: 'a', name: 'A', access: 'no-permission' },
                { id: 'b', name: 'B', access: 'loading' },
                { id: 'c', name: 'C', access: 'error' },
            ],
        });
        const states = $$('[data-slot="availability-grid-row"]').map((row) => row.dataset.access);
        expect(states).toEqual(['no-permission', 'loading', 'error']);
        expect($('[data-slot="availability-grid-row"]')!.textContent).toContain(
            'No permission to see this calendar',
        );
        expect($$('[data-slot="skeleton"]').length).toBeGreaterThan(0);
        const retry = [...document.querySelectorAll('button')].find(
            (b) => b.textContent?.trim() === 'Try again',
        )!;
        retry.click();
        await flushPromises();
        expect(w.emitted('retry')).toEqual([['c']]);
        expect(w.emitted('update:draft')).toBeUndefined();
        expect($('[data-slot="availability-grid-summary"]')!.textContent).toContain(
            '0 free, 0 busy, 0 tentative, 3 not shown',
        );
    });

    it('draws the empty state with no rows, and the slot in its place', () => {
        draw({ rows: [] });
        expect($('[data-slot="availability-grid"]')!.textContent).toContain('No one added yet');
        expect($('[role="table"]')).toBeNull();
        wrapper?.unmount();
        draw({ rows: [] }, { empty: () => h('p', 'Pick someone') });
        expect($('[data-slot="availability-grid"]')!.textContent).toContain('Pick someone');
    });

    it('replaces the name lines with the row slot, and keeps the name for a screen reader', () => {
        draw({}, { row: ({ row }: { row: AvailabilityRow }) => h('b', row.name.toUpperCase()) });
        const head = $('[role="rowheader"]')!;
        expect(head.textContent).toContain('JONAS WEBER');
        expect(head.querySelector('.sr-only')!.textContent).toBe('Jonas Weber, Mechanic, frames');
    });

    it('draws the now line in today only', async () => {
        draw();
        expect($('[data-slot="availability-grid-now"]')!.style.insetInlineStart).toBe(
            `${(220 / 720) * 100}%`,
        );
        await wrapper!.setProps({ date: '2026-12-11' });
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
        expect(handle('time').getAttribute('role')).toBe('slider');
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
    });

    it('draws no range, no handles and no summary without a draft', () => {
        draw({ draft: null });
        expect($('[data-slot="availability-grid-draft"]')).toBeNull();
        expect($('[data-slot="availability-grid-summary"]')).toBeNull();
        expect($('[data-slot="availability-grid-band"]')).toBeNull();
    });

    it('moves the whole range with the time handle, one snap per key', async () => {
        const w = draw();
        handle('time').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
        );
        handle('time').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }),
        );
        handle('time').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
        expect(w.emitted('update:draft')).toEqual([
            [{ start: '2026-12-10T15:15:00+01:00', end: '2026-12-10T16:15:00+01:00' }],
            [{ start: '2026-12-10T14:00:00+01:00', end: '2026-12-10T15:00:00+01:00' }],
            [{ start: '2026-12-10T18:00:00+01:00', end: '2026-12-10T19:00:00+01:00' }],
        ]);
    });

    it('moves the end with the length handle, and leaves a modified key to the browser', async () => {
        const w = draw();
        const shorter = new KeyboardEvent('keydown', {
            key: 'ArrowDown',
            bubbles: true,
            cancelable: true,
        });
        handle('length').dispatchEvent(shorter);
        expect(shorter.defaultPrevented).toBe(true);
        const alt = new KeyboardEvent('keydown', {
            key: 'ArrowLeft',
            altKey: true,
            bubbles: true,
            cancelable: true,
        });
        handle('length').dispatchEvent(alt);
        expect(alt.defaultPrevented).toBe(false);
        expect(w.emitted('update:draft')).toEqual([
            [{ start: '2026-12-10T15:00:00+01:00', end: '2026-12-10T15:45:00+01:00' }],
        ]);
    });

    it('moves nothing at an end', () => {
        const w = draw({ draft: { start: at('18:00'), end: at('19:00') } });
        handle('time').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
        );
        handle('length').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
        expect(w.emitted('update:draft')).toBeUndefined();
    });

    it('places the range where a row is pressed, its length kept', async () => {
        const w = draw();
        // 238 + 126px is 2h15m into the day: 09:15.
        const timeline = $('[data-slot="availability-grid-timeline"]')!;
        timeline.dispatchEvent(
            new MouseEvent('click', { bubbles: true, clientX: 238 + 126, button: 0 }),
        );
        expect(w.emitted('update:draft')).toEqual([
            [{ start: '2026-12-10T09:15:00+01:00', end: '2026-12-10T10:15:00+01:00' }],
        ]);
    });

    it('drags the band, emits once when the drag ends, and draws the move meanwhile', async () => {
        const w = draw();
        const band = $('[data-slot="availability-grid-band"]')!;
        band.dispatchEvent(pointer('pointerdown', 238 + 480 * (672 / 720)));
        await flushPromises();
        window.dispatchEvent(pointer('pointermove', 238 + 540 * (672 / 720)));
        await flushPromises();
        expect(w.emitted('update:draft')).toBeUndefined();
        expect(handle('time').getAttribute('aria-valuenow')).toBe('540');
        window.dispatchEvent(pointer('pointerup', 238 + 540 * (672 / 720)));
        await flushPromises();
        expect(w.emitted('update:draft')).toEqual([
            [{ start: '2026-12-10T16:00:00+01:00', end: '2026-12-10T17:00:00+01:00' }],
        ]);
    });

    it('puts the range back on Escape during a drag and emits nothing', async () => {
        const w = draw();
        handle('length').dispatchEvent(pointer('pointerdown', 238 + 540 * (672 / 720)));
        await flushPromises();
        window.dispatchEvent(pointer('pointermove', 238 + 600 * (672 / 720)));
        await flushPromises();
        expect(handle('length').hasAttribute('data-dragging')).toBe(true);
        handle('length').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        );
        await flushPromises();
        window.dispatchEvent(pointer('pointerup', 238 + 600 * (672 / 720)));
        await flushPromises();
        expect(w.emitted('update:draft')).toBeUndefined();
        expect(handle('length').getAttribute('aria-valuenow')).toBe('60');
    });

    it('drags one edge alone from the rows', async () => {
        const w = draw();
        const edge = $('[data-slot="availability-grid-start-edge"]')!;
        edge.dispatchEvent(pointer('pointerdown', 238 + 480 * (672 / 720)));
        await flushPromises();
        window.dispatchEvent(pointer('pointermove', 238 + 420 * (672 / 720)));
        await flushPromises();
        window.dispatchEvent(pointer('pointerup', 238 + 420 * (672 / 720)));
        await flushPromises();
        expect(w.emitted('update:draft')).toEqual([
            [{ start: '2026-12-10T14:00:00+01:00', end: '2026-12-10T16:00:00+01:00' }],
        ]);
    });

    it('fades a disabled grid and takes nothing', async () => {
        const w = draw({ disabled: true });
        expect(handle('time').hasAttribute('tabindex')).toBe(false);
        expect(handle('time').getAttribute('aria-disabled')).toBe('true');
        handle('time').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
        );
        $('[data-slot="availability-grid-timeline"]')!.dispatchEvent(
            new MouseEvent('click', { bubbles: true, clientX: 300, button: 0 }),
        );
        expect(w.emitted('update:draft')).toBeUndefined();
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

    it('says the summary once the range rests for 500ms', async () => {
        vi.useFakeTimers();
        draw();
        await wrapper!.setProps({ draft: { start: at('13:00'), end: at('14:00') } });
        const status = $('[data-slot="availability-grid-status"]')!;
        expect(status.textContent).toBe('');
        vi.advanceTimersByTime(500);
        await flushPromises();
        expect(status.textContent).toBe('13:00 to 14:00: 4 free, 0 busy, 0 tentative, 1 not shown');
    });
});

describe('AvailabilityGrid, the toolbar and the suggestion', () => {
    it('turns the day and carries the range with it', async () => {
        const w = draw();
        (document.querySelector('[aria-label="Next day"]') as HTMLElement).click();
        await flushPromises();
        expect(w.emitted('update:date')).toEqual([['2026-12-11']]);
        expect(w.emitted('update:draft')).toEqual([
            [{ start: '2026-12-11T15:00:00+01:00', end: '2026-12-11T16:00:00+01:00' }],
        ]);
    });

    it('goes to today', async () => {
        const w = draw({ date: '2026-12-14' });
        const today = [...document.querySelectorAll('button')].find(
            (b) => b.textContent?.trim() === 'Today',
        )!;
        today.click();
        expect(w.emitted('update:date')).toEqual([['2026-12-10']]);
    });

    it('draws the suggestion and moves the range there with Use this time', async () => {
        const suggestion = { start: at('13:00'), end: at('14:00') };
        const w = draw({ suggestion });
        expect($('[data-slot="availability-grid-suggestion"]')!.textContent).toBe(
            'Everyone free: 13:00 to 14:00',
        );
        expect($('[data-slot="availability-grid-suggested"]')!.textContent).toBe('Everyone free');
        const use = [...document.querySelectorAll('button')].find(
            (b) => b.textContent?.trim() === 'Use this time',
        )!;
        use.click();
        await flushPromises();
        expect(w.emitted('update:draft')).toEqual([
            [{ start: suggestion.start, end: suggestion.end }],
        ]);
        expect(w.emitted('suggestion-use')).toEqual([[suggestion]]);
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

describe('AvailabilityGrid, on a phone', () => {
    it('draws one bar per row and the four buttons under the box', async () => {
        const w = draw({ layout: 'compact' });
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
        const later = [...controls.querySelectorAll('button')].find(
            (b) => b.textContent?.trim() === 'Later',
        )!;
        later.click();
        const longer = [...controls.querySelectorAll('button')].find(
            (b) => b.textContent?.trim() === 'Longer',
        )!;
        longer.click();
        expect(w.emitted('update:draft')).toEqual([
            [{ start: '2026-12-10T15:15:00+01:00', end: '2026-12-10T16:15:00+01:00' }],
            [{ start: '2026-12-10T15:00:00+01:00', end: '2026-12-10T16:15:00+01:00' }],
        ]);
    });
});

/** What a screen reader reads: the text outside every aria-hidden part. */
const readable = (node: Node): string =>
    node instanceof HTMLElement && node.getAttribute('aria-hidden') === 'true'
        ? ''
        : node.nodeType === Node.TEXT_NODE
          ? (node.textContent ?? '')
          : [...node.childNodes].map(readable).join('');

describe('AvailabilityGrid, its model', () => {
    it('holds a draft it is given with no listener, and moves it itself', () => {
        const w = draw({ 'onUpdate:draft': undefined });
        const right = () =>
            handle('time').dispatchEvent(
                new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
            );
        right();
        right();
        expect(w.emitted('update:draft')).toEqual([
            [{ start: '2026-12-10T15:15:00+01:00', end: '2026-12-10T16:15:00+01:00' }],
            [{ start: '2026-12-10T15:30:00+01:00', end: '2026-12-10T16:30:00+01:00' }],
        ]);
    });

    it('stays read-only with no draft and no listener', () => {
        const w = draw({ draft: undefined, 'onUpdate:draft': undefined });
        expect($('[data-slot="availability-grid-draft-time"]')).toBeNull();
        $('[data-slot="availability-grid-timeline"]')!.dispatchEvent(
            new MouseEvent('click', { bubbles: true, clientX: 238 + 126, button: 0 }),
        );
        expect(w.emitted('update:draft')).toBeUndefined();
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
        const root = $('[data-slot="availability-grid"]')!;
        expect(root.dataset.days).toBe('several');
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
        expect(names[1]!.style.insetInlineStart).toBe(`${(1500 / 2940) * 100}%`);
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
        draw({
            rows: [{ id: 'n', name: 'Nils Berg', presence: 'away', access: 'no-permission' }],
        });
        const head = readable($('[role="rowheader"]')!).replace(/\s+/g, ' ').trim();
        expect(head).toBe('Nils Berg');
    });

    it('counts the dragged range in the summary while it is dragged', async () => {
        draw();
        const summary = () => $('[data-slot="availability-grid-summary"]')!.textContent;
        expect(summary()).toContain('2 free, 1 busy, 1 tentative, 1 not shown');
        $('[data-slot="availability-grid-band"]')!.dispatchEvent(
            pointer('pointerdown', 238 + 480 * (672 / 720)),
        );
        await flushPromises();
        window.dispatchEvent(pointer('pointermove', 238 + 540 * (672 / 720)));
        await flushPromises();
        expect(summary()).toContain('16:00');
        expect(summary()).toContain('3 free, 0 busy, 1 tentative, 1 not shown');
        window.dispatchEvent(pointer('pointerup', 238 + 540 * (672 / 720)));
        await flushPromises();
    });

    it('places nothing when a block is pressed', () => {
        const w = draw();
        $('[data-slot="availability-grid-block"]')!.dispatchEvent(
            new MouseEvent('click', { bubbles: true, clientX: 238 + 126, button: 0 }),
        );
        expect(w.emitted('update:draft')).toBeUndefined();
    });

    it('names no zone in the caption until one can be named', () => {
        draw({ timeZone: undefined });
        const id = $('[data-slot="availability-grid-table"]')!.getAttribute('aria-labelledby')!;
        expect(document.getElementById(id)!.textContent).not.toMatch(/times in/);
    });

    it('says an error row once on a phone, in the cell words and not twice', () => {
        draw({ layout: 'compact', rows: [{ id: 'c', name: 'C', access: 'error' }] });
        const row = $('[data-slot="availability-grid-row"]')!;
        const said = readable(row).split('This calendar could not be loaded.').length - 1;
        expect(said).toBe(1);
        expect(row.textContent).toContain('Try again');
    });
});

describe('AvailabilityGrid, in development', () => {
    it('warns once for a date, hours and a snap it cannot read', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const w = draw({ date: '10.12.2026', hours: [19, 7], snap: 7 });
        await w.setProps({ locale: 'de-DE' });
        await w.setProps({ date: '10.12.2026', hours: [19, 7], snap: 7, locale: 'en-GB' });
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
        const w = draw({
            date: '2026-03-28',
            days: 3,
            hours: [0, 24],
            now: undefined,
            draft: { start: '2026-03-29T23:00:00+02:00', end: '2026-03-30T00:00:00+02:00' },
        });
        handle('time').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
        );
        expect(w.emitted('update:draft')).toEqual([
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

const click = (element: Element, x: number) =>
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, button: 0 }));

describe('AvailabilityGrid, create on a press', () => {
    it('emits the row and the snapped instant with a listener, and moves no range', () => {
        const onSlotPress = vi.fn();
        const w = draw({ rows: benches, onSlotPress });
        const [, second] = $$('[data-slot="availability-grid-timeline"]');
        // 238 + 150px is 2h40m into the day: 09:40, on the 15-minute grid 09:30.
        click(second!, 238 + 150);
        expect(onSlotPress).toHaveBeenCalledWith({
            rowId: 'bench-2',
            start: '2026-12-10T09:30:00+01:00',
            day: '2026-12-10',
        });
        expect(w.emitted('update:draft')).toBeUndefined();
    });

    it('emits with no draft at all, the grid read-only', () => {
        const onSlotPress = vi.fn();
        draw({ rows: benches, draft: undefined, 'onUpdate:draft': undefined, onSlotPress });
        click($('[data-slot="availability-grid-timeline"]')!, 238 + 56 * 5);
        expect(onSlotPress).toHaveBeenCalledWith(
            expect.objectContaining({ rowId: 'bench-1', start: '2026-12-10T12:00:00+01:00' }),
        );
    });

    it('emits nothing for a press on a block or a closure, nor on a disabled grid', () => {
        const onSlotPress = vi.fn();
        const w = draw({ rows: benches, onSlotPress });
        click($('[data-slot="availability-grid-block"]')!, 238 + 56 * 3.5);
        click($('[data-slot="availability-grid-closure"]')!, 238 + 30);
        // The closure's time pressed through the timeline itself is no slot either.
        click($$('[data-slot="availability-grid-timeline"]')[1]!, 238 + 30);
        expect(onSlotPress).not.toHaveBeenCalled();
        expect(w.emitted('update:draft')).toBeUndefined();
    });

    it('emits nothing on a disabled grid', () => {
        const onSlotPress = vi.fn();
        draw({ rows: benches, onSlotPress, disabled: true });
        click($('[data-slot="availability-grid-timeline"]')!, 238 + 56 * 5);
        expect(onSlotPress).not.toHaveBeenCalled();
    });

    it('emits from a bar on a phone', () => {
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
const keyOn = (element: HTMLElement, key: string, repeat = false) =>
    element.dispatchEvent(
        new KeyboardEvent('keydown', { key, repeat, bubbles: true, cancelable: true }),
    );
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
        const w = draw({ rows: jobs, onBlockPress, onSlotPress });
        blocks()[1]!.click();
        expect(onBlockPress).toHaveBeenCalledTimes(1);
        expect(onBlockPress).toHaveBeenCalledWith({ row: jobs[0], block: jobs[0]!.blocks![0] });
        expect(onBlockPress.mock.calls[0]![0].block.id).toBe('job-1045');
        expect(onSlotPress).not.toHaveBeenCalled();
        expect(w.emitted('update:draft')).toBeUndefined();
    });

    it('moves the stop with the arrows, Home and End, and clamps at the ends', () => {
        draw({ rows: jobs, onBlockPress: vi.fn() });
        const [early, late, tentative, truing] = blocks();
        early!.focus();
        keyOn(early!, 'ArrowRight');
        expect(document.activeElement).toBe(late);
        keyOn(late!, 'ArrowRight');
        expect(document.activeElement).toBe(late);
        keyOn(late!, 'Home');
        expect(document.activeElement).toBe(early);
        // Down skips the row that shows nothing, to the block closest in time.
        keyOn(early!, 'ArrowDown');
        expect(document.activeElement).toBe(tentative);
        keyOn(tentative!, 'End');
        expect(document.activeElement).toBe(truing);
        keyOn(truing!, 'ArrowDown');
        expect(document.activeElement).toBe(truing);
        keyOn(truing!, 'ArrowUp');
        expect(document.activeElement).toBe(late);
    });

    it('presses once on Enter however long it is held', () => {
        const onBlockPress = vi.fn();
        draw({ rows: jobs, onBlockPress });
        const block = blocks()[3]!;
        block.focus();
        keyOn(block, 'Enter');
        keyOn(block, 'Enter', true);
        keyOn(block, 'Enter', true);
        expect(onBlockPress).toHaveBeenCalledTimes(1);
        expect(onBlockPress).toHaveBeenCalledWith({ row: jobs[2], block: jobs[2]!.blocks![1] });
    });

    it('keeps the stop on a disabled grid and presses nothing', () => {
        const onBlockPress = vi.fn();
        draw({ rows: jobs, onBlockPress, disabled: true });
        const block = blocks()[0]!;
        expect(block.getAttribute('aria-disabled')).toBe('true');
        expect(block.tabIndex).toBe(0);
        block.click();
        keyOn(block, 'Enter');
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

    it('keeps the stop on a block by its id when the blocks change order', async () => {
        const w = draw({ rows: jobs, onBlockPress: vi.fn() });
        blocks()[1]!.focus();
        const reversed = [
            { ...jobs[0]!, blocks: [...jobs[0]!.blocks!].reverse() },
            ...jobs.slice(1),
        ];
        await w.setProps({ rows: reversed } as never);
        const stops = blocks().filter((block) => block.tabIndex === 0);
        expect(stops.map((block) => block.dataset.block)).toEqual(['jonas#id:job-1045-0']);
    });

    it('keeps the bars of a phone as they are', () => {
        draw({ rows: jobs, onBlockPress: vi.fn(), layout: 'compact' });
        for (const block of blocks()) expect(block.tagName).toBe('SPAN');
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
        // Under the blocks: drawn before them in the row.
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

    it('names a closure with no label, and a block with no title, by what they are', async () => {
        const plain: AvailabilityRow[] = [
            { id: 'b1', name: 'Bench 1', blocks: [{ start: at('10:00'), end: at('11:00') }] },
            { id: 'b2', name: 'Bench 2', closures: [{ start: at('07:00'), end: at('09:00') }] },
        ];
        const w = draw({ rows: plain, draft: { start: at('10:00'), end: at('10:30') } });
        expect($('[data-slot="availability-grid-conflict"]')!.textContent).toBe(
            'Overlaps busy time (Bench 1)',
        );
        await w.setProps({ draft: { start: at('08:00'), end: at('08:30') } });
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
        const more = [
            ...benches,
            {
                id: 'bench-3',
                name: 'Bench 3',
                blocks: [{ start: at('10:00'), end: at('12:00') }],
            },
        ];
        draw({ rows: more, draft: { start: at('10:30'), end: at('11:30') } });
        expect($('[data-slot="availability-grid-conflict"]')!.textContent).toBe(
            'Overlaps Wheel truing (Bench 1) and more: 1',
        );
    });

    it('says the overlap once the range rests', async () => {
        vi.useFakeTimers();
        draw({ rows: benches, draft: { start: at('10:30'), end: at('11:30') } });
        await w$setDraft({ start: at('10:15'), end: at('11:15') });
        vi.advanceTimersByTime(500);
        await flushPromises();
        expect($('[data-slot="availability-grid-status"]')!.textContent).toContain(
            'Overlaps Wheel truing (Bench 1)',
        );
    });
});

async function w$setDraft(next: { start: string; end: string }) {
    await wrapper!.setProps({ draft: next });
}

describe('AvailabilityGrid, the day columns', () => {
    const month = (props: Record<string, unknown> = {}) =>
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
        const grid = $('[data-slot="availability-grid-table"]')!;
        expect(grid.getAttribute('role')).toBe('grid');
        expect($$('[data-slot="availability-grid-day-head"]')).toHaveLength(31);
        expect($('[data-slot="availability-grid-title"]')!.textContent).toBe('December 2026');
        expect($('[data-slot="availability-grid-draft"]')).toBeNull();
        expect($('[data-slot="availability-grid-summary"]')).toBeNull();
        const row = $$('[data-slot="availability-grid-row"]')[0]!;
        expect(row.querySelectorAll('[role="gridcell"]')).toHaveLength(31);
    });

    it('fills a day as far as it is taken, hatches a closed one and grounds an off one', () => {
        month();
        const rowsDrawn = $$('[data-slot="availability-grid-row"]');
        const tenth = rowsDrawn[0]!.querySelectorAll<HTMLElement>('[role="gridcell"]')[9]!;
        expect(tenth.dataset.state).toBe('partial');
        // An hour of the 12 shown.
        expect(
            tenth.querySelector<HTMLElement>('[data-slot="availability-grid-day-fill"]')!.style
                .height,
        ).toContain(String(1 / 12));
        expect(tenth.textContent).toContain(
            'Thursday 10 December: Partly busy, 1 hour of 12 hours',
        );
        const third = rowsDrawn[2]!.querySelectorAll<HTMLElement>('[role="gridcell"]');
        expect(third[9]!.dataset.state).toBe('free');
        expect(third[10]!.dataset.state).toBe('off');
        expect(has(third[10]!, AVAILABILITY_DAY_CELL_OFF)).toBe(true);
        expect(third[11]!.dataset.state).toBe('off');
        const error = rowsDrawn[3]!.querySelectorAll<HTMLElement>('[role="gridcell"]')[0]!;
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

    it('is one tab stop the arrows, Home and End move, clamped at the edges', async () => {
        month();
        const stops = $$('[role="gridcell"]').filter((cell) => cell.tabIndex === 0);
        expect(stops).toHaveLength(1);
        // Today, 10 December, of the first row.
        expect(stops[0]!.dataset.column).toBe('9');
        stops[0]!.focus();
        const key = async (name: string) => {
            document.activeElement!.dispatchEvent(
                new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
            );
            await flushPromises();
        };
        await key('ArrowRight');
        await key('ArrowDown');
        expect((document.activeElement as HTMLElement).dataset).toMatchObject({
            row: '1',
            column: '10',
        });
        await key('End');
        expect((document.activeElement as HTMLElement).dataset.column).toBe('30');
        await key('ArrowRight');
        expect((document.activeElement as HTMLElement).dataset.column).toBe('30');
        await key('Home');
        await key('ArrowUp');
        await key('ArrowUp');
        expect((document.activeElement as HTMLElement).dataset).toMatchObject({
            row: '0',
            column: '0',
        });
        expect($$('[role="gridcell"]').filter((cell) => cell.tabIndex === 0)).toEqual([
            document.activeElement,
        ]);
    });

    it("emits a day's press with its first shown hour, never on a busy or closed day", async () => {
        const onSlotPress = vi.fn();
        month({ onSlotPress });
        const rowsDrawn = $$('[data-slot="availability-grid-row"]');
        rowsDrawn[0]!.querySelectorAll<HTMLElement>('[role="gridcell"]')[9]!.click();
        expect(onSlotPress).toHaveBeenLastCalledWith({
            rowId: 'bench-1',
            start: '2026-12-10T07:00:00+01:00',
            day: '2026-12-10',
        });
        const cell = rowsDrawn[1]!.querySelectorAll<HTMLElement>('[role="gridcell"]')[3]!;
        cell.focus();
        cell.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        expect(onSlotPress).toHaveBeenLastCalledWith(
            expect.objectContaining({ rowId: 'bench-2', day: '2026-12-04' }),
        );
        expect(onSlotPress).toHaveBeenCalledTimes(2);
        rowsDrawn[3]!.querySelectorAll<HTMLElement>('[role="gridcell"]')[0]!.click();
        expect(onSlotPress).toHaveBeenCalledTimes(2);
    });

    it('moves a month with Previous and Next, or the count of days', async () => {
        const w = month();
        expect($('[aria-label="Previous month"]')).not.toBeNull();
        $('[aria-label="Next month"]')!.click();
        expect(w.emitted('update:date')).toEqual([['2027-01-01']]);
        await w.setProps({ dayColumns: 7 });
        expect($$('[data-slot="availability-grid-day-head"]')).toHaveLength(7);
        expect($('[data-slot="availability-grid-title"]')!.textContent).toBe(
            'Thursday, 10 December 2026 – Wednesday, 16 December 2026',
        );
        $('[aria-label="Earlier days"]')!.click();
        expect(w.emitted('update:date')!.at(-1)).toEqual(['2026-12-03']);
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
    const month = (props: Record<string, unknown> = {}) =>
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
        days[9]!.click();
        expect(onSlotPress).toHaveBeenLastCalledWith({
            rowId: 'bench-2',
            start: '2026-12-10T10:00:00+01:00',
            day: '2026-12-10',
        });
        expect(days[10]!.getAttribute('aria-disabled')).toBe('true');
        expect(days[11]!.getAttribute('aria-disabled')).toBe('true');
        expect(days[9]!.hasAttribute('aria-disabled')).toBe(false);
        days[10]!.focus();
        days[10]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        expect(onSlotPress).toHaveBeenCalledTimes(1);
    });

    it('presses once for a held Enter or Space', () => {
        const onSlotPress = vi.fn();
        month({ onSlotPress });
        const day = $$('[role="gridcell"]')[9]!;
        day.focus();
        for (const key of ['Enter', ' ']) {
            day.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
            day.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, repeat: true }));
        }
        expect(onSlotPress).toHaveBeenCalledTimes(2);
    });

    it('follows a listener given after it is drawn', async () => {
        const w = month();
        const day = $$('[role="gridcell"]')[9]!;
        expect(day.hasAttribute('aria-disabled')).toBe(false);
        expect(day.classList.contains('cursor-pointer')).toBe(false);
        const onSlotPress = vi.fn();
        await w.setProps({ onSlotPress });
        expect(day.classList.contains('cursor-pointer')).toBe(true);
        expect($$('[role="gridcell"]')[10]!.getAttribute('aria-disabled')).toBe('true');
        day.click();
        expect(onSlotPress).toHaveBeenCalledTimes(1);
    });
});
