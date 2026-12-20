import { screenToTurnedFrame, turnedFrameToScreen, type FrameRect } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../test/dom';
import { PortalTargetProvider } from '../portalTarget';
import { Combobox } from '../components/combobox/Combobox';
import { ContextMenu } from '../components/context-menu/ContextMenu';
import { DatePicker } from '../components/date-picker/DatePicker';
import { Dropdown } from '../components/dropdown/Dropdown';
import { PopoverPanel } from '../components/popover-panel/PopoverPanel';
import { Select } from '../components/select/Select';
import { SelectContent } from '../components/select/SelectContent';
import { SelectItem } from '../components/select/SelectItem';
import { SelectTrigger } from '../components/select/SelectTrigger';
import { SelectValue } from '../components/select/SelectValue';
import { TimePicker } from '../components/time-picker/TimePicker';

installDomShims();

// A repair-bench kiosk mounted in portrait: the screen is 1920 by 1080, and the application's
// root (`#kiosk`), 1080 wide and 1920 tall in its own pixels, is turned by 90 degrees to fill it.
// Every overlay is drawn into `#kiosk-frame` inside that root. jsdom lays nothing out, so the
// root's box and every control's box are stated: each control in the bench reports the box of a
// "Book a slot" button at (100, 200), 160 by 40, in the root's own pixels, and an element drawn
// into the frame at a `left` and `top` of its own reports the box those put it at.

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

const HULL: FrameRect = { x: 0, y: 0, width: 1920, height: 1080 };
const FRAME = { hull: HULL, width: 1080, height: 1920, rotation: 90 as const };
const BUTTON: FrameRect = { x: 100, y: 200, width: 160, height: 40 };

let bench: HTMLElement;

beforeEach(() => {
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
    const frame = document.getElementById('kiosk-frame')!;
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
        const style = (this as HTMLElement).style;
        if (frame.contains(this) && style?.position === 'fixed' && style.left !== '') {
            const at = { x: parseFloat(style.left), y: parseFloat(style.top), width: 0, height: 0 };
            return DOMRect.fromRect(turnedFrameToScreen(at, FRAME));
        }
        return new DOMRect();
    });
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    const root = document.documentElement;
    delete (root as { clientWidth?: number }).clientWidth;
    delete (root as { clientHeight?: number }).clientHeight;
    document.body.innerHTML = '';
});

const settle = () =>
    act(async () => {
        for (let round = 0; round < 3; round += 1) {
            await new Promise((resolve) => setTimeout(resolve, 10));
        }
    });

function draw(element: ReactElement, turned = true) {
    const host = document.createElement('div');
    bench.append(host);
    return render(
        turned ? (
            <PortalTargetProvider target="#kiosk-frame" rotation={90}>
                {element}
            </PortalTargetProvider>
        ) : (
            <PortalTargetProvider target="#kiosk-frame">{element}</PortalTargetProvider>
        ),
        { container: host },
    );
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
        '#kiosk-frame [data-radix-popper-content-wrapper]',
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

const popover = (
    <PopoverPanel
        open
        trigger={<button type="button">Book a slot</button>}
        panel="Tuesday, 10:00"
    />
);

describe('a panel anchored inside a target turned by 90 degrees', () => {
    it('PopoverPanel', async () => {
        draw(popover);
        await settle();
        expectBeside(landing(), BUTTON);
    });

    it('is placed away from its anchor when the turn is not said', async () => {
        draw(popover, false);
        await settle();
        expect(() => expectBeside(landing(), BUTTON)).toThrow();
    });

    it('SelectContent, which opens under its trigger there', async () => {
        draw(
            <Select defaultOpen>
                <SelectTrigger>
                    <SelectValue placeholder="Bench" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="one">Bench 1</SelectItem>
                </SelectContent>
            </Select>,
        );
        await settle();
        expect(
            document
                .querySelector('[data-slot="select-content"]')
                ?.getAttribute('data-align-trigger'),
        ).toBe('false');
        expectBeside(landing(), BUTTON);
    });

    it('Combobox, whose list is drawn in place and turns with its field', async () => {
        // The list is the component's own absolutely placed element, not an anchored panel, so
        // the turn carries it under its field with no positioning to map.
        const { container } = draw(
            <Combobox
                value={null}
                onValueChange={() => {}}
                label="Mechanic"
                options={[
                    { id: 1, label: 'Ines Kowalski' },
                    { id: 2, label: 'Tomas Rivera' },
                ]}
            />,
        );
        const input = container.querySelector<HTMLInputElement>('[role="combobox"]')!;
        fireEvent.focus(input);
        fireEvent.click(input);
        await settle();
        const list = container.querySelector('[role="listbox"]');
        expect(list).not.toBeNull();
        expect(bench.contains(list)).toBe(true);
        expect(list!.className).toContain('absolute');
    });

    it('DatePicker', async () => {
        const { container } = draw(<DatePicker value="" onValueChange={() => {}} />);
        fireEvent.click(container.querySelector('[data-testid="date-field-open"]')!);
        await settle();
        expectBeside(landing(), BUTTON);
    });

    it('TimePicker', async () => {
        const { container } = draw(<TimePicker value="" onValueChange={() => {}} />);
        fireEvent.click(container.querySelector('button[aria-expanded]')!);
        await settle();
        expectBeside(landing(), BUTTON);
    });

    it('Dropdown', async () => {
        draw(
            <Dropdown
                open
                label="Job"
                items={[{ kind: 'action', label: 'Close job', handler: () => {} }]}
            />,
        );
        await settle();
        expectBeside(landing(), BUTTON);
    });

    it('ContextMenu, at the pointer', async () => {
        const { container } = draw(
            <ContextMenu actions={[{ label: 'Rename', handler: () => {} }]}>
                <div data-testid="card" tabIndex={0}>
                    Front wheel
                </div>
            </ContextMenu>,
        );
        await settle();
        const point = { x: 1700, y: 150, width: 0, height: 0 };
        fireEvent.contextMenu(container.querySelector('[data-testid="card"]')!, {
            clientX: point.x,
            clientY: point.y,
        });
        await settle();
        expectBeside(landing(), screenToTurnedFrame(point, FRAME));
    });
});
