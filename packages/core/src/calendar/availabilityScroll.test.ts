// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { availabilityAxis } from './availabilityGrid';
import {
    availabilityScrollMinute,
    availabilityScrollTarget,
    scrollToInlineStart,
} from './availabilityScroll';

const ZONE = 'Europe/Berlin';
const NOW = Date.parse('2026-12-10T21:20:00+01:00');

describe('availabilityScrollTarget', () => {
    it('reads now, a day and an instant in the zone', () => {
        expect(availabilityScrollTarget('now', NOW, ZONE)).toEqual({ day: '2026-12-10', at: NOW });
        expect(availabilityScrollTarget('2026-12-09', NOW, ZONE)).toEqual({
            day: '2026-12-09',
            at: null,
        });
        const late = Date.parse('2026-12-10T23:30:00Z');
        expect(availabilityScrollTarget('2026-12-10T23:30:00Z', NOW, ZONE)).toEqual({
            day: '2026-12-11',
            at: late,
        });
        expect(availabilityScrollTarget(late, NOW, ZONE)?.day).toBe('2026-12-11');
    });

    it.each([undefined, 'soon', '2026-02-31', NaN, Infinity, 9e15])(
        'gives null for %s',
        (given) => {
            expect(availabilityScrollTarget(given, NOW, ZONE)).toBeNull();
        },
    );
});

describe('availabilityScrollMinute', () => {
    // Monday 7 December and six days on, 06:00 to 24:00: 18 hours a day.
    const axis = availabilityAxis('2026-12-07', 7, [6, 24], ZONE);
    const thursday = 3 * 18 * 60;
    const minute = (given: string, room = 14 * 60) =>
        availabilityScrollMinute(axis, availabilityScrollTarget(given, NOW, ZONE)!, room);

    it("opens on the day's start while the instant is in view from there", () => {
        expect(minute('2026-12-10')).toBe(thursday);
        expect(minute('2026-12-10T09:30:00+01:00')).toBe(thursday);
        expect(minute('2026-12-10T19:00:00+01:00')).toBe(thursday);
    });

    it('opens on the full hour before an instant that would be out of view', () => {
        // 21:20 is 15 hours and 20 minutes into the day: from 20:00.
        expect(minute('now')).toBe(thursday + 14 * 60);
        expect(minute('now', 30)).toBe(thursday + 14 * 60);
        expect(minute('2026-12-10T06:10:00+01:00', 30)).toBe(thursday);
    });

    it("opens on the day's start for an instant outside the shown hours, and nowhere for another day", () => {
        expect(minute('2026-12-10T03:00:00+01:00')).toBe(thursday);
        expect(minute('2026-12-14')).toBeNull();
    });
});

describe('scrollToInlineStart', () => {
    function draw(direction: string, left: number, width: number) {
        const scroller = document.createElement('div');
        const target = document.createElement('div');
        scroller.style.direction = direction;
        document.body.append(scroller);
        const rect = (x: number, w: number) => ({ left: x, right: x + w, width: w }) as DOMRect;
        vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(rect(100, 500));
        vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(rect(left, width));
        return { scroller, target };
    }

    it('moves the scroller by what parts the point from its start edge, in both directions', () => {
        const ltr = draw('ltr', 320, 1000);
        ltr.scroller.scrollLeft = 20;
        scrollToInlineStart(ltr.scroller, ltr.target, 0.5, 220);
        expect(ltr.scroller.scrollLeft).toBe(520);

        // Right to left the target ends at the scroller's inner edge, 380, and runs leftwards.
        const rtl = draw('rtl', -620, 1000);
        scrollToInlineStart(rtl.scroller, rtl.target, 0.5, 220);
        expect(rtl.scroller.scrollLeft).toBe(-500);
    });
});
