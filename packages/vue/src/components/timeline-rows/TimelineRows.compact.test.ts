import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TimelineRows from './TimelineRows.vue';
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

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

function draw(props: Record<string, unknown> = {}) {
    const wrapper = mount(TimelineRows<string>, {
        props: { rows: ROWS, blocks: BLOCKS, ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const labels = (wrapper: VueWrapper) => wrapper.findAll('[data-slot="timeline-rows-label"]');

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
    it('draws the label beside its row on the server and the first frame', () => {
        const wrapper = draw();
        expect(labels(wrapper)[0]!.classes()).toContain('w-40');
        expect(wrapper.find('[data-slot="timeline-rows-head"] > .w-40').exists()).toBe(true);
    });

    it('draws it above its row below compactBelow, once mounted', async () => {
        viewport(false);
        const wrapper = draw();
        await flushPromises();
        const label = labels(wrapper)[0]!;
        expect(label.attributes('class')).toBe(TIMELINE_ROWS_LABEL_ABOVE);
        expect(label.find('span').classes()).toContain('break-words');
        expect(label.find('span').classes()).not.toContain('truncate');
        expect(wrapper.find('[data-slot="timeline-rows-row"]').classes()).toContain('flex-col');
        // The head's corner is not drawn: the axis takes the box's whole width.
        expect(wrapper.find('[data-slot="timeline-rows-head"] > .w-40').exists()).toBe(false);
    });

    it('keeps the label beside its row at compactBelow and wider, and under full', async () => {
        viewport(true);
        const wide = draw();
        await flushPromises();
        expect(labels(wide)[0]!.classes()).toContain('w-40');
        viewport(false);
        const full = draw({ layout: 'full' });
        await flushPromises();
        expect(labels(full)[0]!.classes()).toContain('w-40');
    });

    it('gives one day at least 40px an hour, or the box', () => {
        const wrapper = draw({ layout: 'compact' });
        const content = wrapper.find('[data-slot="timeline-rows-head"]').element.parentElement!;
        // 09:00 to 17:00 is eight hours.
        expect(content.getAttribute('style')).toContain('--brix-timeline-axis-min: 320px');
        expect(content.className).toBe('min-w-[max(100%,var(--brix-timeline-axis-min,0px))]');

        const wider = draw({ layout: 'compact', hourWidth: 60 });
        expect(
            wider
                .find('[data-slot="timeline-rows-head"]')
                .element.parentElement!.getAttribute('style'),
        ).toContain('--brix-timeline-axis-min: 480px');
    });

    it('leaves the axis its height under the label, which flex-1 would replace', () => {
        const axes = (wrapper: VueWrapper) =>
            wrapper.findAll('[data-slot="timeline-rows-axis"]').map((axis) => axis.classes());
        expect(axes(draw({ layout: 'compact' }))[0]).toEqual(['relative']);
        expect(axes(draw())[0]).toEqual(['relative', 'flex-1']);
    });

    it('keeps the names, the ids and the tab stops of the wide layout', async () => {
        const wide = draw({ readonly: true });
        const compact = draw({ readonly: true, layout: 'compact' });
        await flushPromises();
        const named = (wrapper: VueWrapper) =>
            wrapper
                .findAll('[data-slot="timeline-rows-row"]')
                .map((row) => row.attributes('aria-labelledby'));
        const stops = (wrapper: VueWrapper) =>
            wrapper
                .findAll('[tabindex]')
                .map((element) => [
                    element.attributes('data-block'),
                    element.attributes('tabindex'),
                ]);
        expect(named(compact)).toEqual(named(wide));
        expect(stops(compact)).toEqual(stops(wide).filter(([block]) => block !== undefined));
        expect(compact.find('[id$="-row-0"]').text()).toBe(LONG);
    });

    it('sticks the line above over several days, as wide as the box', async () => {
        const measured = vi
            .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
            .mockImplementation(() => 343);
        const wrapper = draw({
            rows: NIGHT_ROWS,
            blocks: NIGHT_BLOCKS,
            timeZone: 'Europe/Berlin',
            locale: 'en-GB',
            layout: 'compact',
        });
        await flushPromises();
        measured.mockRestore();
        const label = labels(wrapper)[0]!;
        expect(label.attributes('class')).toBe(
            `${TIMELINE_ROWS_LABEL_ABOVE} ${TIMELINE_ROWS_NAME_ABOVE}`,
        );
        const content = wrapper.find('[data-slot="timeline-rows-head"]').element.parentElement!;
        expect(content.getAttribute('style')).toContain('--brix-timeline-box: 343px');
        expect(content.parentElement!.className).toBe(TIMELINE_ROWS_DAYS_SCROLL_COMPACT);
        expect(wrapper.find('[data-slot="timeline-rows-head"] > .w-40').exists()).toBe(false);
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

    const hover = (element: Element) =>
        element.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));
    const tip = () => document.querySelector('[data-slot="tooltip"]');

    it('shows the whole label in a tooltip while it is cut', async () => {
        const wrapper = draw();
        await vi.advanceTimersByTimeAsync(0);
        hover(wrapper.find('[id$="-row-0"]').element);
        await vi.advanceTimersByTimeAsync(600);
        expect(tip()?.textContent).toContain(LONG);
    });

    it('shows none while it fits, and never makes the label a tab stop', async () => {
        const wrapper = draw();
        await vi.advanceTimersByTimeAsync(0);
        hover(wrapper.find('[id$="-row-1"]').element);
        await vi.advanceTimersByTimeAsync(600);
        expect(tip()).toBeNull();
        for (const name of wrapper.findAll('[id*="-row-"]')) {
            expect(name.attributes('tabindex')).toBe('-1');
        }
    });
});
