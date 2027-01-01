import { describe, expect, it } from 'vitest';
import {
    readPortalRotation,
    screenToTurnedFrame,
    turnedFrameScale,
    turnedFrameToScreen,
    type PortalRotation,
    type TurnedFrame,
} from './turnedFrame';

// A kiosk's portrait frame, 1080 wide and 1920 tall in its own pixels, turned to fill a 1920 by
// 1080 screen. Turned by 0 or 180 the same frame lies as it is.
function kiosk(rotation: PortalRotation, scale = 1): TurnedFrame {
    const sideways = rotation === 90 || rotation === 270;
    return {
        hull: {
            x: 10,
            y: 20,
            width: (sideways ? 1920 : 1080) * scale,
            height: (sideways ? 1080 : 1920) * scale,
        },
        width: 1080,
        height: 1920,
        rotation,
    };
}

// The repair bench's "Book a slot" button, in the frame's own pixels.
const button = { x: 100, y: 200, width: 160, height: 40 };

describe('turnedFrameScale', () => {
    it('reads the even scale along the axis the frame lies on', () => {
        expect(turnedFrameScale(kiosk(0))).toBe(1);
        expect(turnedFrameScale(kiosk(90))).toBe(1);
        expect(turnedFrameScale(kiosk(90, 0.5))).toBe(0.5);
        expect(turnedFrameScale(kiosk(270, 2))).toBe(2);
    });

    it('is 1 for a frame with no size', () => {
        expect(turnedFrameScale({ ...kiosk(90), width: 0, height: 0 })).toBe(1);
    });
});

describe('turnedFrameToScreen', () => {
    it('moves an unturned frame by its hull', () => {
        expect(turnedFrameToScreen(button, kiosk(0))).toEqual({
            x: 110,
            y: 220,
            width: 160,
            height: 40,
        });
    });

    it("lays the frame's x along the screen's y at 90 degrees, from the hull's right edge", () => {
        // The frame's top-left corner sits at the hull's top-right; its x runs down the screen and
        // its y runs to the left.
        expect(turnedFrameToScreen(button, kiosk(90))).toEqual({
            x: 10 + 1920 - 240,
            y: 20 + 100,
            width: 40,
            height: 160,
        });
    });

    it('mirrors both axes at 180 degrees', () => {
        expect(turnedFrameToScreen(button, kiosk(180))).toEqual({
            x: 10 + 1080 - 260,
            y: 20 + 1920 - 240,
            width: 160,
            height: 40,
        });
    });

    it("lays the frame's x up the screen at 270 degrees, from the hull's bottom edge", () => {
        expect(turnedFrameToScreen(button, kiosk(270))).toEqual({
            x: 10 + 200,
            y: 20 + 1080 - 260,
            width: 40,
            height: 160,
        });
    });

    it('scales evenly with the frame', () => {
        expect(turnedFrameToScreen(button, kiosk(90, 0.5))).toEqual({
            x: 10 + 960 - 120,
            y: 20 + 50,
            width: 20,
            height: 80,
        });
    });
});

describe('screenToTurnedFrame', () => {
    it.each<PortalRotation>([0, 90, 180, 270])(
        'undoes turnedFrameToScreen at %i degrees',
        (turn) => {
            for (const scale of [1, 0.75, 1.5]) {
                const frame = kiosk(turn, scale);
                const back = screenToTurnedFrame(turnedFrameToScreen(button, frame), frame);
                expect(back.x).toBeCloseTo(button.x);
                expect(back.y).toBeCloseTo(button.y);
                expect(back.width).toBeCloseTo(button.width);
                expect(back.height).toBeCloseTo(button.height);
            }
        },
    );

    it("maps the screen's viewport onto the whole frame when the frame fills it", () => {
        expect(screenToTurnedFrame({ x: 10, y: 20, width: 1920, height: 1080 }, kiosk(90))).toEqual(
            { x: 0, y: 0, width: 1080, height: 1920 },
        );
    });
});

describe('readPortalRotation', () => {
    it('takes the four quarter turns, as numbers and as strings', () => {
        expect([0, 90, 180, 270, '90'].map(readPortalRotation)).toEqual([0, 90, 180, 270, 90]);
    });

    it('refuses anything else', () => {
        expect([45, -90, 360, 'ninety', undefined, null].map(readPortalRotation)).toEqual([
            null,
            null,
            null,
            null,
            null,
            null,
        ]);
    });
});
