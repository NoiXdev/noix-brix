import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { turnedFrameToScreen, type FrameRect } from '@noix-dev/brix-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import PopoverPanel from '../components/popover-panel/PopoverPanel.vue';
import { providePortalTarget } from '../portalTarget';

// Kept in a file of its own, so that the positioning platform has not been wrapped by an earlier
// case: a panel open from the start takes its copy of the platform before any mounted hook runs.
//
// A repair-bench kiosk mounted in portrait: the screen is 1920 by 1080, and the application's
// root (`#kiosk`), 1080 wide and 1920 tall in its own pixels, is turned by 90 degrees to fill it.
// Every overlay is drawn into `#kiosk-frame` inside that root. jsdom lays nothing out, so the
// root's box and every control's box are stated: each control in the bench reports the box of a
// "Book a slot" button at (100, 200), 160 by 40, in the root's own pixels.

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

const HULL: FrameRect = { x: 0, y: 0, width: 1920, height: 1080 };
const FRAME = { hull: HULL, width: 1080, height: 1920, rotation: 90 as const };
const BUTTON: FrameRect = { x: 100, y: 200, width: 160, height: 40 };

const mounted: VueWrapper[] = [];
let bench: HTMLElement;

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
    vi.stubGlobal('matchMedia', (media: string) => ({
        matches: false,
        media,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
    }));
    document.body.innerHTML = `
        <div id="kiosk" style="transform: rotate(90deg)">
            <div id="kiosk-bench"></div>
            <div id="kiosk-frame"></div>
        </div>`;
    const kiosk = document.getElementById('kiosk')!;
    bench = document.getElementById('kiosk-bench')!;
    Object.defineProperty(kiosk, 'offsetWidth', { configurable: true, value: 1080 });
    Object.defineProperty(kiosk, 'offsetHeight', { configurable: true, value: 1920 });
    const root = document.documentElement;
    Object.defineProperty(root, 'clientWidth', { configurable: true, value: HULL.width });
    Object.defineProperty(root, 'clientHeight', { configurable: true, value: HULL.height });
    const button = DOMRect.fromRect(turnedFrameToScreen(BUTTON, FRAME));
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        if (this === kiosk) return DOMRect.fromRect(HULL);
        if (bench.contains(this)) return button;
        return new DOMRect();
    });
});

afterEach(() => {
    while (mounted.length > 0) mounted.pop()!.unmount();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    const root = document.documentElement;
    delete (root as { clientWidth?: number }).clientWidth;
    delete (root as { clientHeight?: number }).clientHeight;
    document.body.innerHTML = '';
});

async function settle(): Promise<void> {
    for (let round = 0; round < 3; round += 1) {
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

interface Landing {
    x: number;
    y: number;
    side: string;
    align: string;
}

/** Where the last panel drawn into the frame was placed, in the root's own pixels. */
function landing(): Landing {
    const wrappers = document.querySelectorAll<HTMLElement>(
        '#kiosk-frame [data-reka-popper-content-wrapper]',
    );
    const wrapper = wrappers[wrappers.length - 1];
    if (!wrapper) throw new Error('no panel was drawn into the frame');
    const [, x, y] = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(wrapper.style.transform) ?? [];
    const content = wrapper.firstElementChild as HTMLElement;
    return {
        x: Number(x),
        y: Number(y),
        side: content.dataset.side ?? '',
        align: content.dataset.align ?? '',
    };
}

/**
 * The panel sits on its side of the anchor, within a few pixels of it, and lines up with it on
 * the other axis as its alignment says. jsdom gives the panel no size, so its box is a point.
 */
function expectBeside(at: Landing, anchor: FrameRect): void {
    const gap = {
        bottom: at.y - (anchor.y + anchor.height),
        top: anchor.y - at.y,
        right: at.x - (anchor.x + anchor.width),
        left: anchor.x - at.x,
    }[at.side];
    expect(gap, `${at.side} gap`).toBeGreaterThanOrEqual(0);
    expect(gap, `${at.side} gap`).toBeLessThanOrEqual(12);
    const across = at.side === 'bottom' || at.side === 'top';
    const start = across ? anchor.x : anchor.y;
    const length = across ? anchor.width : anchor.height;
    const expected = { start, center: start + length / 2, end: start + length }[at.align];
    expect(across ? at.x : at.y, `${at.align} edge`).toBe(expected);
}

describe("a panel open from the start, under a subtree's turned target", () => {
    it('is placed under its anchor as the target sees it', async () => {
        const frame = document.getElementById('kiosk-frame')!;
        const host = document.createElement('div');
        bench.append(host);
        const Kiosk = defineComponent({
            setup() {
                providePortalTarget(frame, { rotation: 90 });
                return () =>
                    h(
                        PopoverPanel,
                        { open: true },
                        {
                            trigger: () => h('button', { type: 'button' }, 'Book a slot'),
                            panel: () => 'Tuesday, 10:00',
                        },
                    );
            },
        });
        mounted.push(mount(Kiosk, { attachTo: host }));
        await settle();
        expectBeside(landing(), BUTTON);
    });
});
