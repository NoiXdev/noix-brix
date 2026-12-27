import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AvailabilityGrid from './AvailabilityGrid.vue';
import {
    AVAILABILITY_BLOCK_TITLE,
    availabilityHourWidth,
    availabilityTitleFits,
} from './availabilityGridClasses';
import type { AvailabilityRow } from './types';

const at = (time: string, day = '2026-12-10') => `${day}T${time}:00+01:00`;

/** One stand, booked for an hour, an hour and a half, half an hour and an hour away. */
const rows: AvailabilityRow[] = [
    {
        id: 'stand',
        name: 'Repair stand 2',
        blocks: [
            { start: at('08:00'), end: at('09:00'), title: 'Brake bleed' },
            { start: at('09:00'), end: at('10:30'), title: 'Wheel truing' },
            { start: at('11:00'), end: at('11:30'), title: 'Chain swap' },
            { start: at('12:00'), end: at('13:00'), kind: 'out-of-office', title: 'Supplier' },
            { start: at('14:00'), end: at('15:30'), kind: 'out-of-office', title: 'Training' },
        ],
    },
];

let wrapper: VueWrapper | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
});

function draw(props: Record<string, unknown> = {}) {
    wrapper = mount(AvailabilityGrid, {
        props: {
            rows,
            date: '2026-12-10',
            timeZone: 'Europe/Berlin',
            locale: 'en-GB',
            now: at('07:30'),
            layout: 'full',
            ...props,
        } as never,
        attachTo: document.body,
    });
    return wrapper;
}

/** The titles the hours print, in the order of the blocks. */
const printed = () =>
    [...document.querySelectorAll('[data-slot="availability-grid-block"]')].map(
        (block) =>
            block.querySelector(`span[class="${AVAILABILITY_BLOCK_TITLE}"]`)?.textContent ?? null,
    );
const axisWidth = () =>
    document.querySelector<HTMLElement>('[data-slot="availability-grid-axis"]')!.style.width;

describe("AvailabilityGrid, a short block's title", () => {
    it('prints from 28px of text room, 17px more with the glyph', () => {
        expect(availabilityTitleFits(40, false)).toBe(true);
        expect(availabilityTitleFits(39.9, false)).toBe(false);
        expect(availabilityTitleFits(57, true)).toBe(true);
        expect(availabilityTitleFits(56, true)).toBe(false);
    });

    it('prints an hour in the day view, at 56px an hour', () => {
        draw();
        // 56px, 84px, 28px, 56px with the glyph, 84px with the glyph.
        expect(printed()).toEqual(['Brake bleed', 'Wheel truing', null, null, 'Training']);
        expect(axisWidth()).toBe(`${12 * 56}px`);
    });

    it('prints an hour in the week view, at 40px an hour', () => {
        draw({ days: 3 });
        // 40px, 60px, 20px, 40px with the glyph, 60px with the glyph.
        expect(printed().slice(0, 5)).toEqual([
            'Brake bleed',
            'Wheel truing',
            null,
            null,
            'Training',
        ]);
    });
});

describe('AvailabilityGrid, hourWidth', () => {
    it('sets the px an hour of the full layout, for one day and for several', () => {
        draw({ hourWidth: 72 });
        expect(axisWidth()).toBe(`${12 * 72}px`);
        wrapper!.unmount();
        draw({ hourWidth: 72, days: 3 });
        expect(axisWidth()).toBe(`${3 * 12 * 72}px`);
        // An hour away is 72px, 43px of room beside its glyph: it prints now; half an hour, 36px, not.
        expect(printed().slice(2, 4)).toEqual([null, 'Supplier']);
    });

    it('is held to at least 24, and unset or not a number keeps 56 and 40', () => {
        expect(availabilityHourWidth(1, 10)).toBe(24);
        expect(availabilityHourWidth(1, undefined)).toBe(56);
        expect(availabilityHourWidth(3, undefined)).toBe(40);
        expect(availabilityHourWidth(3, Number.NaN)).toBe(40);
        draw({ hourWidth: 10 });
        expect(axisWidth()).toBe(`${12 * 24}px`);
    });

    it('leaves the phone and the day columns as they are', () => {
        const phone = draw({ layout: 'compact', hourWidth: 200 }).html();
        wrapper!.unmount();
        const phoneDefault = draw({ layout: 'compact' }).html();
        expect(phone).toBe(phoneDefault);
        wrapper!.unmount();
        const columns = draw({ scale: 'days', dayColumns: 7, hourWidth: 200 }).html();
        wrapper!.unmount();
        expect(columns).toBe(draw({ scale: 'days', dayColumns: 7 }).html());
    });
});

describe('AvailabilityGrid, the range handles at hourWidth 72', () => {
    /** 07:00 to 19:00 at 72px an hour: the timeline is 864px wide, from x 238. */
    const WIDTH = 12 * 72;
    const x = (minutes: number) => 238 + minutes * (WIDTH / 720);
    const pointer = (type: string, at: number) =>
        new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerId: 1,
            pointerType: 'mouse',
            isPrimary: true,
            button: 0,
            buttons: type === 'pointerup' ? 0 : 1,
            clientX: at,
            clientY: 20,
        });
    const handle = (which: 'time' | 'length') =>
        document.querySelector<HTMLElement>(`[data-slot="availability-grid-draft-${which}"]`)!;

    function drawRange() {
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
            this: Element,
        ) {
            const slot = (this as HTMLElement).dataset?.slot;
            const wide = slot === 'availability-grid-axis' || slot === 'availability-grid-timeline';
            return {
                left: wide ? 238 : 0,
                top: 0,
                width: wide ? WIDTH : 0,
                height: wide ? 48 : 0,
                right: wide ? 238 + WIDTH : 0,
                bottom: wide ? 48 : 0,
                x: wide ? 238 : 0,
                y: 0,
                toJSON: () => ({}),
            } as DOMRect;
        });
        return draw({
            hourWidth: 72,
            draft: { start: at('15:00'), end: at('16:00') },
            'onUpdate:draft': () => {},
        });
    }
    afterEach(() => vi.restoreAllMocks());

    it('places the handles on the range, over a layer as wide as the hours', () => {
        drawRange();
        const layer = document.querySelector<HTMLElement>('[data-slot="availability-grid-draft"]')!;
        expect(layer.style.width).toBe(`${WIDTH}px`);
        expect(handle('time').style.insetInlineStart).toBe(`${(480 / 720) * 100}%`);
        expect(handle('time').getAttribute('aria-valuenow')).toBe('480');
        expect(handle('length').getAttribute('aria-valuenow')).toBe('60');
    });

    it('steps one snap per key, whatever the width', () => {
        const w = drawRange();
        handle('time').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
        );
        handle('length').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
        );
        expect(w.emitted('update:draft')).toEqual([
            [{ start: at('15:15'), end: at('16:15') }],
            [{ start: at('15:00'), end: at('16:15') }],
        ]);
    });

    it('drags by the px the given width gives an hour', async () => {
        const w = drawRange();
        document
            .querySelector('[data-slot="availability-grid-band"]')!
            .dispatchEvent(pointer('pointerdown', x(480)));
        await flushPromises();
        // 72px further on is an hour later.
        window.dispatchEvent(pointer('pointermove', x(480) + 72));
        await flushPromises();
        expect(handle('time').getAttribute('aria-valuenow')).toBe('540');
        window.dispatchEvent(pointer('pointerup', x(480) + 72));
        await flushPromises();
        expect(w.emitted('update:draft')).toEqual([[{ start: at('16:00'), end: at('17:00') }]]);
    });
});
