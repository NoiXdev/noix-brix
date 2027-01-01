import { describe, expect, it } from 'vitest';
import {
    clampFrameInspectorWidth,
    FRAME_INSPECTOR_MAIN_MIN_WIDTH,
    FRAME_INSPECTOR_MAX_WIDTH,
    FRAME_INSPECTOR_MIN_WIDTH,
    FRAME_INSPECTOR_SIZES,
    frameInspectorBounds,
} from './frameInspector';

// The inspector frame's pure rules (the owner's approved design of 2026-12-22): its named sizes
// and the range a resizable panel is held to. Its separator's keys are the list-detail frame's.

describe('the panel sizes', () => {
    it('names 320, 380 and 440px, and is frozen', () => {
        expect(FRAME_INSPECTOR_SIZES).toEqual({ sm: 320, md: 380, lg: 440 });
        expect(Object.isFrozen(FRAME_INSPECTOR_SIZES)).toBe(true);
    });

    it('keeps every named size inside the resizable range', () => {
        for (const width of Object.values(FRAME_INSPECTOR_SIZES)) {
            expect(width).toBeGreaterThanOrEqual(FRAME_INSPECTOR_MIN_WIDTH);
            expect(width).toBeLessThanOrEqual(FRAME_INSPECTOR_MAX_WIDTH);
        }
    });
});

describe('frameInspectorBounds', () => {
    it('is 280 to 560 with no frame width, and in a frame with room for both', () => {
        expect(frameInspectorBounds()).toEqual({ min: 280, max: 560 });
        expect(frameInspectorBounds(1400)).toEqual({ min: 280, max: 560 });
        expect(frameInspectorBounds(Number.NaN)).toEqual({ min: 280, max: 560 });
    });

    it('leaves the main region at least 360px', () => {
        expect(FRAME_INSPECTOR_MAIN_MIN_WIDTH).toBe(360);
        expect(frameInspectorBounds(800)).toEqual({ min: 280, max: 440 });
        expect(frameInspectorBounds(800.6)).toEqual({ min: 280, max: 440 });
    });

    it('keeps the panel its minimum in a frame narrower than both minimums together', () => {
        expect(frameInspectorBounds(500)).toEqual({ min: 280, max: 280 });
    });
});

describe('clampFrameInspectorWidth', () => {
    it('holds a width into the range and rounds it', () => {
        expect(clampFrameInspectorWidth(400.4)).toBe(400);
        expect(clampFrameInspectorWidth(100)).toBe(280);
        expect(clampFrameInspectorWidth(900)).toBe(560);
        expect(clampFrameInspectorWidth(Number.NaN)).toBe(280);
    });

    it('narrows the upper bound with the frame', () => {
        expect(clampFrameInspectorWidth(560, 800)).toBe(440);
        expect(clampFrameInspectorWidth(560, 500)).toBe(280);
    });
});
