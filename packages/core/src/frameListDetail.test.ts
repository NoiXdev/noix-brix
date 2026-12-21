import { describe, expect, it } from 'vitest';
import {
    clampFrameListWidth,
    FRAME_DETAIL_MIN_WIDTH,
    FRAME_LIST_MAX_WIDTH,
    FRAME_LIST_MIN_WIDTH,
    FRAME_LIST_SIZES,
    FRAME_LIST_STEP,
    FRAME_LIST_STEP_LARGE,
    frameListBounds,
    frameSeparatorDrag,
    frameSeparatorStep,
} from './frameListDetail';

// The list-detail frame's pure rules (stage 10's approved page, L2): its named sizes, the range a
// resizable list is held to and the separator's keys.

describe('the list sizes', () => {
    it('names 280, 340 and 400px, and is frozen', () => {
        expect(FRAME_LIST_SIZES).toEqual({ sm: 280, md: 340, lg: 400 });
        expect(Object.isFrozen(FRAME_LIST_SIZES)).toBe(true);
    });

    it('keeps every named size inside the resizable range', () => {
        for (const width of Object.values(FRAME_LIST_SIZES)) {
            expect(width).toBeGreaterThanOrEqual(FRAME_LIST_MIN_WIDTH);
            expect(width).toBeLessThanOrEqual(FRAME_LIST_MAX_WIDTH);
        }
    });
});

describe('frameListBounds', () => {
    it('is 240 to 480 with no frame width, and in a frame with room for both', () => {
        expect(frameListBounds()).toEqual({ min: 240, max: 480 });
        expect(frameListBounds(1200)).toEqual({ min: 240, max: 480 });
        expect(frameListBounds(Number.NaN)).toEqual({ min: 240, max: 480 });
    });

    it('leaves the detail at least 360px', () => {
        expect(FRAME_DETAIL_MIN_WIDTH).toBe(360);
        expect(frameListBounds(800)).toEqual({ min: 240, max: 440 });
        expect(frameListBounds(700.6)).toEqual({ min: 240, max: 340 });
    });

    it('keeps the list its minimum in a frame narrower than both minimums together', () => {
        expect(frameListBounds(600)).toEqual({ min: 240, max: 240 });
        expect(frameListBounds(320)).toEqual({ min: 240, max: 240 });
        expect(frameListBounds(0)).toEqual({ min: 240, max: 240 });
    });
});

describe('clampFrameListWidth', () => {
    it('holds a width into the range and rounds it', () => {
        expect(clampFrameListWidth(100)).toBe(240);
        expect(clampFrameListWidth(900)).toBe(480);
        expect(clampFrameListWidth(372.4)).toBe(372);
        expect(clampFrameListWidth(Number.NaN)).toBe(240);
    });

    it('narrows the upper bound with the frame', () => {
        expect(clampFrameListWidth(480, 760)).toBe(400);
        expect(clampFrameListWidth(480, 500)).toBe(240);
    });
});

describe('frameSeparatorStep', () => {
    const bounds = { min: 240, max: 480 };

    it('moves 16px per arrow and 64px with Shift, the arrow away from the list widening it', () => {
        expect(FRAME_LIST_STEP).toBe(16);
        expect(FRAME_LIST_STEP_LARGE).toBe(64);
        expect(frameSeparatorStep({ key: 'ArrowRight' }, 340, bounds)).toBe(356);
        expect(frameSeparatorStep({ key: 'ArrowLeft' }, 340, bounds)).toBe(324);
        expect(frameSeparatorStep({ key: 'ArrowRight', shiftKey: true }, 340, bounds)).toBe(404);
        expect(frameSeparatorStep({ key: 'ArrowLeft', shiftKey: true }, 340, bounds)).toBe(276);
    });

    it('leaves a key pressed with Alt, Ctrl or Meta to the browser', () => {
        for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End']) {
            for (const modifier of ['altKey', 'ctrlKey', 'metaKey'] as const) {
                expect(frameSeparatorStep({ key, [modifier]: true }, 340, bounds)).toBeNull();
                expect(
                    frameSeparatorStep({ key, shiftKey: true, [modifier]: true }, 340, bounds),
                ).toBeNull();
            }
        }
    });

    it('follows the reading direction in a right-to-left page', () => {
        expect(frameSeparatorStep({ key: 'ArrowLeft' }, 340, bounds, 'rtl')).toBe(356);
        expect(frameSeparatorStep({ key: 'ArrowRight' }, 340, bounds, 'rtl')).toBe(324);
    });

    it('goes to the ends with Home and End', () => {
        expect(frameSeparatorStep({ key: 'Home' }, 340, bounds)).toBe(240);
        expect(frameSeparatorStep({ key: 'End' }, 340, bounds)).toBe(480);
        expect(frameSeparatorStep({ key: 'End' }, 340, { min: 240, max: 300 })).toBe(300);
    });

    it('clamps at both ends rather than wrapping', () => {
        expect(frameSeparatorStep({ key: 'ArrowRight' }, 470, bounds)).toBe(480);
        expect(frameSeparatorStep({ key: 'ArrowRight' }, 480, bounds)).toBe(480);
        expect(frameSeparatorStep({ key: 'ArrowLeft', shiftKey: true }, 250, bounds)).toBe(240);
        expect(frameSeparatorStep({ key: 'ArrowLeft' }, 240, bounds)).toBe(240);
    });

    it('turns the arrows round for a pane at the end, in both reading directions', () => {
        expect(frameSeparatorStep({ key: 'ArrowLeft' }, 340, bounds, 'ltr', 'end')).toBe(356);
        expect(frameSeparatorStep({ key: 'ArrowRight' }, 340, bounds, 'ltr', 'end')).toBe(324);
        expect(frameSeparatorStep({ key: 'ArrowRight' }, 340, bounds, 'rtl', 'end')).toBe(356);
        expect(frameSeparatorStep({ key: 'ArrowLeft' }, 340, bounds, 'rtl', 'end')).toBe(324);
        expect(frameSeparatorStep({ key: 'Home' }, 340, bounds, 'ltr', 'end')).toBe(240);
        expect(frameSeparatorStep({ key: 'End' }, 340, bounds, 'rtl', 'end')).toBe(480);
        expect(
            frameSeparatorStep({ key: 'ArrowLeft', altKey: true }, 340, bounds, 'ltr', 'end'),
        ).toBeNull();
    });

    it('takes no other key', () => {
        for (const key of ['ArrowUp', 'ArrowDown', 'Enter', ' ', 'PageUp', 'Escape', 'a']) {
            expect(frameSeparatorStep({ key }, 340, bounds)).toBeNull();
        }
    });
});

describe('frameSeparatorDrag', () => {
    const bounds = { min: 240, max: 480 };

    it("moves the drag's start width by the pointer's travel, clamped and rounded", () => {
        expect(frameSeparatorDrag(340, 32.4, bounds)).toBe(372);
        expect(frameSeparatorDrag(340, -500, bounds)).toBe(240);
        expect(frameSeparatorDrag(340, 500, bounds)).toBe(480);
    });

    it('reads the travel the other way in a right-to-left page', () => {
        expect(frameSeparatorDrag(340, -32, bounds, 'rtl')).toBe(372);
        expect(frameSeparatorDrag(340, 32, bounds, 'rtl')).toBe(308);
    });

    it('grows a pane at the end as the pointer travels towards the start', () => {
        expect(frameSeparatorDrag(340, -32, bounds, 'ltr', 'end')).toBe(372);
        expect(frameSeparatorDrag(340, 32, bounds, 'ltr', 'end')).toBe(308);
        expect(frameSeparatorDrag(340, 32, bounds, 'rtl', 'end')).toBe(372);
    });
});
