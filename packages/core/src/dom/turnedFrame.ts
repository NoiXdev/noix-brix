/**
 * How far a portal target's coordinate frame is turned against the screen, clockwise, in
 * degrees: what `transform: rotate(90deg)` on an ancestor of the target does to it. Only quarter
 * turns are offered, because only under them does a rectangle stay a rectangle on the screen.
 */
export type PortalRotation = 0 | 90 | 180 | 270;

/** A rectangle: its top-left corner and its size. */
export interface FrameRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/**
 * An element whose coordinate frame is turned by a quarter turn and scaled evenly: `hull` is the
 * box it covers on the screen (its `getBoundingClientRect()`), `width` and `height` its own CSS
 * border-box size in its own pixels, and `rotation` how far it is turned.
 */
export interface TurnedFrame {
    hull: FrameRect;
    width: number;
    height: number;
    rotation: PortalRotation;
}

/** True for 90 and 270, where the frame's width lies along the screen's vertical axis. */
function sideways(rotation: PortalRotation): boolean {
    return rotation === 90 || rotation === 270;
}

/**
 * The frame's even scale: how many screen pixels one of its own pixels covers. It is read from
 * the hull along the axis the frame's width lies on, and is 1 for a frame with no size.
 */
export function turnedFrameScale(frame: TurnedFrame): number {
    const along = sideways(frame.rotation) ? frame.height : frame.width;
    const scale = frame.hull.width / along;
    return Number.isFinite(scale) && scale > 0 ? scale : 1;
}

/** A point of the frame's own border box, mapped onto the screen. */
function pointToScreen(u: number, v: number, frame: TurnedFrame): [number, number] {
    const s = turnedFrameScale(frame);
    const { x, y, width, height } = frame.hull;
    switch (frame.rotation) {
        case 90:
            return [x + width - s * v, y + s * u];
        case 180:
            return [x + width - s * u, y + height - s * v];
        case 270:
            return [x + s * v, y + height - s * u];
        default:
            return [x + s * u, y + s * v];
    }
}

/** A screen point, mapped into the frame's own border box. */
function pointToFrame(px: number, py: number, frame: TurnedFrame): [number, number] {
    const s = turnedFrameScale(frame);
    const { x, y, width, height } = frame.hull;
    switch (frame.rotation) {
        case 90:
            return [(py - y) / s, (x + width - px) / s];
        case 180:
            return [(x + width - px) / s, (y + height - py) / s];
        case 270:
            return [(y + height - py) / s, (px - x) / s];
        default:
            return [(px - x) / s, (py - y) / s];
    }
}

function spanOf(a: [number, number], b: [number, number]): FrameRect {
    const x = Math.min(a[0], b[0]);
    const y = Math.min(a[1], b[1]);
    return { x, y, width: Math.abs(a[0] - b[0]), height: Math.abs(a[1] - b[1]) };
}

/**
 * A rectangle in the frame's own border box (its CSS pixels, from its top-left corner as the
 * frame itself sees it), mapped onto the screen. A quarter turn keeps it a rectangle.
 */
export function turnedFrameToScreen(rect: FrameRect, frame: TurnedFrame): FrameRect {
    return spanOf(
        pointToScreen(rect.x, rect.y, frame),
        pointToScreen(rect.x + rect.width, rect.y + rect.height, frame),
    );
}

/**
 * A rectangle on the screen (what `getBoundingClientRect()` gives for an element inside the
 * frame), mapped into the frame's own border box: the inverse of `turnedFrameToScreen`.
 */
export function screenToTurnedFrame(rect: FrameRect, frame: TurnedFrame): FrameRect {
    return spanOf(
        pointToFrame(rect.x, rect.y, frame),
        pointToFrame(rect.x + rect.width, rect.y + rect.height, frame),
    );
}

/**
 * Plumbing for the component packages, which read a provider's rotation with it.
 *
 * A rotation as given (a number, a string from an attribute), or `null` when it is not one.
 */
export function readPortalRotation(value: unknown): PortalRotation | null {
    const turn = typeof value === 'string' ? Number(value) : value;
    return turn === 0 || turn === 90 || turn === 180 || turn === 270 ? turn : null;
}
