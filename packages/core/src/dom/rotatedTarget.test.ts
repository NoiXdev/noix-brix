import { computePosition, flip, offset, shift, size } from '@floating-ui/dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerRotatedTarget, rotationOf, turnedClientPoint } from './rotatedTarget';
import { turnedFrameToScreen, type FrameRect, type PortalRotation } from './turnedFrame';

// jsdom lays nothing out, so the page a kiosk draws is stated: a 1920 by 1080 screen, and the
// workshop's portrait frame, 1080 wide and 1920 tall in its own pixels, turned to fill it.
const SCREEN = { width: 1920, height: 1080 };

function stubBox(element: HTMLElement, rect: FrameRect, size = rect): void {
    Object.defineProperty(element, 'getBoundingClientRect', {
        configurable: true,
        value: () => DOMRect.fromRect(rect),
    });
    Object.defineProperty(element, 'offsetWidth', { configurable: true, value: size.width });
    Object.defineProperty(element, 'offsetHeight', { configurable: true, value: size.height });
}

interface Bench {
    anchor: HTMLButtonElement;
    panel: HTMLElement;
}

function bench(rotation: PortalRotation, button: FrameRect): Bench {
    const sideways = rotation === 90 || rotation === 270;
    document.body.innerHTML = `
        <div id="kiosk" style="transform: rotate(${rotation}deg); width: 1080px; height: 1920px">
            <button id="book">Book a slot</button>
            <div id="kiosk-frame">
                <div id="panel" style="position: fixed; left: 0; top: 0; width: 200px; height: 120px"></div>
            </div>
        </div>`;
    const kiosk = document.getElementById('kiosk')!;
    const hull = {
        x: 0,
        y: 0,
        width: sideways ? SCREEN.width : SCREEN.height,
        height: sideways ? SCREEN.height : SCREEN.width,
    };
    stubBox(kiosk, hull, { x: 0, y: 0, width: 1080, height: 1920 });
    const anchor = document.getElementById('book') as HTMLButtonElement;
    stubBox(anchor, turnedFrameToScreen(button, { hull, width: 1080, height: 1920, rotation }));
    const panel = document.getElementById('panel')!;
    stubBox(panel, { x: 0, y: 0, width: 200, height: 120 });
    const root = document.documentElement;
    Object.defineProperty(root, 'clientWidth', { configurable: true, value: hull.width });
    Object.defineProperty(root, 'clientHeight', { configurable: true, value: hull.height });
    return { anchor, panel };
}

const place = ({ anchor, panel }: Bench) =>
    computePosition(anchor, panel, {
        strategy: 'fixed',
        middleware: [offset(4), flip(), shift()],
    });

const unregister: (() => void)[] = [];
const turn = (target: string | HTMLElement | null, rotation: PortalRotation) =>
    unregister.push(
        registerRotatedTarget(
            () => target,
            () => rotation,
        ),
    );

beforeEach(() => {
    unregister.splice(0).forEach((undo) => undo());
});
afterEach(() => {
    unregister.splice(0).forEach((undo) => undo());
    document.body.innerHTML = '';
});

describe('rotationOf', () => {
    it('answers for an element inside a turned target named by a selector or held', () => {
        bench(90, { x: 100, y: 200, width: 160, height: 40 });
        const panel = document.getElementById('panel');
        expect(rotationOf(panel)).toBeNull();
        turn('#kiosk-frame', 90);
        expect(rotationOf(panel)).toBe(90);
        expect(rotationOf(document.getElementById('book'))).toBeNull();
        unregister.splice(0).forEach((undo) => undo());
        turn(document.getElementById('kiosk-frame'), 270);
        expect(rotationOf(panel)).toBe(270);
    });

    it('takes the nearest turned target and ignores an unset one', () => {
        bench(90, { x: 100, y: 200, width: 160, height: 40 });
        turn(null, 90);
        expect(rotationOf(document.getElementById('panel'))).toBeNull();
        turn('#kiosk', 180);
        turn('#kiosk-frame', 0);
        expect(rotationOf(document.getElementById('panel'))).toBe(0);
    });
});

describe('placing a panel inside a turned target', () => {
    it('places it under its anchor as the target sees it, at 90 degrees', async () => {
        const kit = bench(90, { x: 100, y: 200, width: 160, height: 40 });
        turn('#kiosk-frame', 90);
        const { x, y } = await place(kit);
        // Centred under the button in the frame's own pixels, 4px below it.
        expect({ x, y }).toEqual({ x: 80, y: 244 });
    });

    it('places it wrongly when the turn is not said', async () => {
        const kit = bench(90, { x: 100, y: 200, width: 160, height: 40 });
        const { x, y } = await place(kit);
        expect({ x, y }).not.toEqual({ x: 80, y: 244 });
    });

    it.each<PortalRotation>([180, 270])('places it under its anchor at %i degrees', async (r) => {
        const kit = bench(r, { x: 100, y: 200, width: 160, height: 40 });
        turn('#kiosk-frame', r);
        const { x, y } = await place(kit);
        expect({ x, y }).toEqual({ x: 80, y: 244 });
    });

    it('leaves an unturned target to the platform as it was', async () => {
        const kit = bench(0, { x: 100, y: 200, width: 160, height: 40 });
        const before = await place(kit);
        turn('#kiosk-frame', 0);
        expect(await place(kit)).toEqual(before);
        expect({ x: before.x, y: before.y }).toEqual({ x: 80, y: 244 });
    });

    it('leaves a panel outside every turned target as it was while one is registered', async () => {
        bench(90, { x: 100, y: 200, width: 160, height: 40 });
        const counter = document.createElement('button');
        const slip = document.createElement('div');
        slip.style.cssText = 'position: fixed; left: 0; top: 0; width: 200px; height: 120px';
        document.body.append(counter, slip);
        stubBox(counter, { x: 300, y: 400, width: 160, height: 40 });
        stubBox(slip, { x: 0, y: 0, width: 200, height: 120 });
        const outside = { anchor: counter, panel: slip };
        const before = await place(outside);
        turn('#kiosk-frame', 90);
        expect(rotationOf(slip)).toBeNull();
        expect(await place(outside)).toEqual(before);
        expect({ x: before.x, y: before.y }).toEqual({ x: 280, y: 444 });
    });

    it('reads a content-box frame with a padding and a border at its border box', async () => {
        // No Preflight: the kiosk is content-box, 1080 by 1920 inside 10px of padding and a 2px
        // border, so its computed size is the content box and its border box 1104 by 1944.
        const border = { width: 1104, height: 1944 };
        const kit = bench(90, { x: 100, y: 200, width: 160, height: 40 });
        const kiosk = document.getElementById('kiosk')!;
        kiosk.style.cssText +=
            '; box-sizing: content-box; padding: 10px; border: 2px solid; width: 1080px; height: 1920px';
        const hull = { x: 0, y: 0, width: border.height, height: border.width };
        stubBox(kiosk, hull, { x: 0, y: 0, ...border });
        Object.defineProperty(kiosk, 'clientLeft', { configurable: true, value: 2 });
        Object.defineProperty(kiosk, 'clientTop', { configurable: true, value: 2 });
        const frame = { hull, ...border, rotation: 90 as const };
        stubBox(kit.anchor, turnedFrameToScreen({ x: 100, y: 200, width: 160, height: 40 }, frame));
        turn('#kiosk-frame', 90);
        const { x, y } = await place(kit);
        // Below the anchor, centred, in border-box pixels: x 100 + 160 / 2 - 200 / 2 = 80 and
        // y 200 + 40 + 4 = 244. The panel's left and top of 0 are the padding box's edge, 2px of
        // border inside the border box, so both come out 2px less: 78 and 242.
        expect({ x, y }).toEqual({ x: 78, y: 242 });
    });

    it("flips it above an anchor at the frame's own bottom edge", async () => {
        // At 90 degrees the frame's bottom is the screen's left edge.
        const kit = bench(90, { x: 100, y: 1850, width: 160, height: 40 });
        turn('#kiosk-frame', 90);
        const { y } = await place(kit);
        // Above its anchor: the frame's own bottom left no room below it.
        expect(y).toBe(1850 - 4 - 120);
    });

    it("shifts it back inside the frame's own right edge", async () => {
        const kit = bench(90, { x: 960, y: 200, width: 100, height: 40 });
        turn('#kiosk-frame', 90);
        const { x } = await place(kit);
        expect(x).toBe(1080 - 200);
    });

    it('measures the room left as the same frame unturned would', async () => {
        const room = async (rotation: PortalRotation) => {
            const kit = bench(rotation, { x: 100, y: 200, width: 160, height: 40 });
            if (rotation) turn('#kiosk-frame', rotation);
            let seen = { width: 0, height: 0 };
            await computePosition(kit.anchor, kit.panel, {
                strategy: 'fixed',
                middleware: [
                    offset(4),
                    size({
                        apply: ({ availableWidth, availableHeight }) => {
                            seen = { width: availableWidth, height: availableHeight };
                        },
                    }),
                ],
            });
            return seen;
        };
        const upright = await room(0);
        expect(upright.height).toBe(1920 - 244);
        expect(await room(90)).toEqual(upright);
    });
});

describe('turnedClientPoint', () => {
    it('is the point itself outside every turned target', () => {
        const { panel } = bench(90, { x: 100, y: 200, width: 160, height: 40 });
        expect(turnedClientPoint(panel, { x: 1700, y: 150 })).toEqual({ x: 1700, y: 150 });
    });

    it("maps a pointer's point into the turned frame the element is placed in", () => {
        const { panel } = bench(90, { x: 100, y: 200, width: 160, height: 40 });
        turn('#kiosk-frame', 90);
        // At 90 degrees the screen's y runs along the frame's x, and the screen's x back from the
        // right edge along the frame's y.
        expect(turnedClientPoint(panel, { x: 1700, y: 150 })).toEqual({ x: 150, y: 220 });
    });
});
