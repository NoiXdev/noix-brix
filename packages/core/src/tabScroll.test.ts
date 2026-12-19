import { describe, expect, it } from 'vitest';
import { TAB_SCROLL_INSET, tabScrollTarget } from './tabScroll';

/** A 300px list at x 100 holding 800px of tabs. */
const base = { list: { left: 100, right: 400 }, scrollWidth: 800, clientWidth: 300 };

describe('tabScrollTarget', () => {
    it('keeps the ring room as the inset', () => {
        expect(TAB_SCROLL_INSET).toBe(4);
    });

    it('does nothing when the list does not overflow', () => {
        expect(
            tabScrollTarget({
                list: { left: 0, right: 300 },
                trigger: { left: 500, right: 600 },
                scrollLeft: 0,
                scrollWidth: 300,
                clientWidth: 300,
                rtl: false,
            }),
        ).toBeNull();
    });

    it('does nothing for a trigger already inside the box', () => {
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: 150, right: 250 },
                scrollLeft: 0,
                rtl: false,
            }),
        ).toBeNull();
    });

    it('brings a trigger past the end in by the least distance, with its ring room', () => {
        // Trigger ends 120px past the box's right edge; 4px of room is kept.
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: 420, right: 520 },
                scrollLeft: 0,
                rtl: false,
            }),
        ).toBe(124);
    });

    it('brings a trigger before the start in', () => {
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: 60, right: 160 },
                scrollLeft: 300,
                rtl: false,
            }),
        ).toBe(300 - 44);
    });

    it('clamps to the scroll range, so the first tab shows the list start', () => {
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: 90, right: 190 },
                scrollLeft: 5,
                rtl: false,
            }),
        ).toBe(0);
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: 300, right: 395 },
                scrollLeft: 500,
                rtl: false,
            }),
        ).toBeNull();
    });

    it('clamps a move at the far end to the overflow', () => {
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: 390, right: 490 },
                scrollLeft: 450,
                rtl: false,
            }),
        ).toBe(500);
    });

    it('holds a right-to-left list to minus the overflow through zero', () => {
        // Scrolled to the start (0); the trigger hangs 120px past the left edge.
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: -20, right: 80 },
                scrollLeft: 0,
                rtl: true,
            }),
        ).toBe(-124);
        // Nothing past the far end: -500 is the limit.
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: -5000, right: -4900 },
                scrollLeft: 0,
                rtl: true,
            }),
        ).toBe(-500);
        // A trigger beyond the start edge scrolls back toward 0, never past it.
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: 390, right: 490 },
                scrollLeft: -50,
                rtl: true,
            }),
        ).toBe(0);
    });

    it('shows the start edge of a trigger wider than the box', () => {
        const wide = { left: 500, right: 1000 };
        expect(tabScrollTarget({ ...base, trigger: wide, scrollLeft: 0, rtl: false })).toBe(396);
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: -600, right: -100 },
                scrollLeft: 0,
                rtl: true,
            }),
        ).toBe(-496);
    });

    it('takes an inset of its own, and none when it is 0', () => {
        const input = { ...base, trigger: { left: 420, right: 520 }, scrollLeft: 0, rtl: false };
        expect(tabScrollTarget({ ...input, inset: 0 })).toBe(120);
        expect(tabScrollTarget({ ...input, inset: 10 })).toBe(130);
    });
});
