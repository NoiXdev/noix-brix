import { holdFocusReturn } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createRef, useState, type ComponentProps, type ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FrameInspector } from './FrameInspector';
import { INSPECTOR_WIDE } from './inspectorClasses';

const ROOT = '[data-slot="frame-inspector"]';
const MAIN = '[data-slot="frame-inspector-main"]';
const PANEL = '[data-slot="frame-inspector-panel"]';
const SEPARATOR = '[data-slot="frame-inspector-separator"]';
// The close button is the last control in the panel's head (the button family writes its own slot).
const CLOSE = '[data-slot="frame-pane-head"] > button:last-child';
const SHEET = '[data-slot="frame-inspector-sheet"]';

/** jsdom lays nothing out: the frame is `frame` px wide, and every other element 0. */
let frame = 1200;
let observers: (() => void)[] = [];

beforeEach(() => {
    frame = 1200;
    observers = [];
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const width = this.matches(ROOT) ? frame : 0;
        const box = { left: 0, top: 0, width, height: 600, right: width, bottom: 600 };
        return { ...box, x: 0, y: 0, toJSON: () => box } as DOMRect;
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return this.matches(ROOT) ? frame : 0;
    });
    vi.stubGlobal(
        'ResizeObserver',
        class {
            constructor(private readonly callback: () => void) {}
            observe() {
                observers.push(this.callback);
            }
            disconnect() {
                observers = observers.filter((callback) => callback !== this.callback);
            }
        },
    );
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

/** Resizes the frame and tells its observer. */
function resize(width: number) {
    frame = width;
    act(() => observers.forEach((callback) => callback()));
}

const flush = () => act(async () => new Promise<void>((resolve) => setTimeout(resolve, 0)));

type Props = Partial<ComponentProps<typeof FrameInspector>>;

const MAIN_CONTENT: ReactNode = (
    <>
        <button type="button" data-toggle="">
            Details
        </button>
        <table>
            <tbody>
                <tr>
                    <td>Chain, 11-speed</td>
                </tr>
            </tbody>
        </table>
    </>
);
const PANEL_CONTENT: ReactNode = (
    <>
        <p>In stock: 14</p>
        <button type="button" data-in-panel="">
            Reorder
        </button>
    </>
);

const element = (props: Props = {}) => (
    <FrameInspector panelTitle="Chain, 11-speed" panel={PANEL_CONTENT} {...props}>
        {MAIN_CONTENT}
    </FrameInspector>
);

function frameOf(props: Props = {}) {
    const result = render(element(props));
    const get = (selector: string) => result.container.querySelector<HTMLElement>(selector)!;
    return {
        ...result,
        get,
        setProps: (next: Props) => result.rerender(element({ ...props, ...next })),
    };
}

/** A frame whose `open` lives in a parent. */
function controlled(start: boolean, props: Props = {}) {
    const state: { open: boolean; set: (open: boolean) => void } = { open: start, set: () => {} };
    function Host() {
        const [open, setOpen] = useState(start);
        state.open = open;
        state.set = setOpen;
        return element({ ...props, open, onOpenChange: setOpen });
    }
    const result = render(<Host />);
    const get = (selector: string) => result.container.querySelector<HTMLElement>(selector)!;
    return { ...result, get, state };
}

const width = (get: (selector: string) => HTMLElement) =>
    get(ROOT).style.getPropertyValue('--frame-inspector-width');

describe('FrameInspector', () => {
    it('draws the main region alone while closed, and its own scroller', () => {
        const { get, container } = frameOf();
        expect(get(MAIN).className).toContain('overflow-auto');
        expect(get(MAIN).className).toContain('flex-1');
        expect(container.querySelector(PANEL)).toBeNull();
        expect(container.querySelector(SEPARATOR)).toBeNull();
        expect(container.textContent).not.toContain('In stock');
    });

    it('draws the panel at the end as a complementary region named by its title', () => {
        const { get } = frameOf({ defaultOpen: true });
        const panel = get(PANEL);
        expect(get(ROOT).lastElementChild).toBe(panel);
        expect(panel.tagName).toBe('ASIDE');
        const title = panel.querySelector('h2');
        expect(title?.textContent).toBe('Chain, 11-speed');
        expect(panel.getAttribute('aria-labelledby')).toBe(title?.id);
        expect(panel.querySelector('[data-slot="frame-pane-body"]')?.className).toContain(
            'overflow-y-auto',
        );
        expect(panel.className).toContain('border-s');
        expect(panel.className).toContain(INSPECTOR_WIDE.md);
        expect(width(get)).toBe('380px');
        expect(get(CLOSE).getAttribute('aria-label')).toBe('Close');
    });

    it('takes the panel id a toggle names', () => {
        const { get } = frameOf({ open: true, resizable: true, panelId: 'part-details' });
        expect(get(PANEL).id).toBe('part-details');
        expect(get(SEPARATOR).getAttribute('aria-controls')).toBe('part-details');
    });

    it('names its widths by size', () => {
        expect(width(frameOf({ defaultOpen: true, size: 'sm' }).get)).toBe('320px');
        cleanup();
        expect(width(frameOf({ defaultOpen: true, size: 'lg' }).get)).toBe('440px');
    });

    it('draws panelActions between the title and the close button', () => {
        const { get } = frameOf({
            defaultOpen: true,
            panelActions: <button data-action="">Edit</button>,
        });
        const head = get(PANEL).querySelector('[data-slot="frame-pane-head"]');
        const order = [...(head?.children ?? [])].map(
            (child) => child.tagName + (child.hasAttribute('data-action') ? ':action' : ''),
        );
        expect(order).toEqual(['H2', 'BUTTON:action', 'BUTTON']);
    });

    describe('open and close', () => {
        it('closes itself uncontrolled, from its close button, and says so', () => {
            const onOpenChange = vi.fn();
            const { get, container } = frameOf({ defaultOpen: true, onOpenChange });
            fireEvent.click(get(CLOSE));
            expect(onOpenChange).toHaveBeenCalledWith(false);
            expect(container.querySelector(PANEL)).toBeNull();
        });

        it('holds as it is when the parent owns the state and does not take the change', () => {
            const onOpenChange = vi.fn();
            const { get } = frameOf({ open: true, onOpenChange });
            fireEvent.click(get(CLOSE));
            expect(onOpenChange).toHaveBeenCalledWith(false);
            expect(get(PANEL)).not.toBeNull();
        });

        it('follows a parent that owns the state, both ways', () => {
            const { container, get, state } = controlled(false);
            expect(container.querySelector(PANEL)).toBeNull();
            act(() => state.set(true));
            expect(get(PANEL)).not.toBeNull();
            fireEvent.click(get(CLOSE));
            expect(state.open).toBe(false);
            expect(container.querySelector(PANEL)).toBeNull();
        });

        it('moves no focus as it opens beside the main region', () => {
            const { get, state } = controlled(false);
            const toggle = get('[data-toggle]');
            toggle.focus();
            act(() => state.set(true));
            expect(document.activeElement).toBe(toggle);
        });

        it('gives the focus back to the opener when its close button closes it', () => {
            const { get, state } = controlled(false);
            const toggle = get('[data-toggle]');
            toggle.focus();
            act(() => state.set(true));
            get(CLOSE).focus();
            fireEvent.click(get(CLOSE));
            expect(document.activeElement).toBe(toggle);
        });

        it('gives the focus back to what the menu held when its row opened the panel', () => {
            const { get, state } = controlled(false);
            const kebab = get('[data-toggle]');
            const item = document.createElement('button');
            document.body.append(item);
            item.focus();
            act(() => {
                holdFocusReturn(kebab);
                state.set(true);
            });
            item.remove();
            get(CLOSE).focus();
            fireEvent.click(get(CLOSE));
            expect(document.activeElement).toBe(kebab);
        });

        it('gives it to the main region when the opener is in the panel', () => {
            const { get, setProps } = frameOf({ open: true });
            get('[data-in-panel]').focus();
            setProps({ open: false });
            expect(document.activeElement).toBe(get(MAIN));
        });

        it('moves nothing when the panel closes while the focus is elsewhere', () => {
            const outside = document.createElement('button');
            document.body.append(outside);
            const { setProps } = frameOf({ open: true });
            outside.focus();
            setProps({ open: false });
            expect(document.activeElement).toBe(outside);
        });
    });

    describe('the separator', () => {
        it('is a named vertical separator valued in pixels, controlling the panel', () => {
            const { get } = frameOf({ defaultOpen: true, resizable: true, size: 'sm' });
            const separator = get(SEPARATOR);
            expect(separator.getAttribute('role')).toBe('separator');
            expect(separator.getAttribute('aria-orientation')).toBe('vertical');
            expect(separator.getAttribute('tabindex')).toBe('0');
            expect(separator.getAttribute('aria-label')).toBe('Resize the panel');
            expect(separator.getAttribute('aria-controls')).toBe(get(PANEL).id);
            expect(separator.getAttribute('aria-valuenow')).toBe('320');
            expect(separator.getAttribute('aria-valuemin')).toBe('280');
            expect(separator.getAttribute('aria-valuemax')).toBe('560');
            expect(separator.className).toContain(INSPECTOR_WIDE.md);
            expect(get(PANEL).className).not.toContain('border-s');
            expect(separator.nextElementSibling).toBe(get(PANEL));
        });

        it('is drawn only while the panel is open', () => {
            expect(frameOf({ resizable: true }).container.querySelector(SEPARATOR)).toBeNull();
        });

        it('widens the panel with the arrow pointing away from it, by 16 and 64px', () => {
            const onPanelWidthChange = vi.fn();
            const { get } = frameOf({ defaultOpen: true, resizable: true, onPanelWidthChange });
            fireEvent.keyDown(get(SEPARATOR), { key: 'ArrowLeft' });
            fireEvent.keyDown(get(SEPARATOR), { key: 'ArrowRight', shiftKey: true });
            // The width is the frame's own here, so the second press starts from the first's.
            expect(onPanelWidthChange.mock.calls).toEqual([[396], [332]]);
        });

        it('goes to the ends with Home and End, and clamps at the end', () => {
            const onPanelWidthChange = vi.fn();
            const { get } = frameOf({
                defaultOpen: true,
                resizable: true,
                panelWidth: 560,
                onPanelWidthChange,
            });
            fireEvent.keyDown(get(SEPARATOR), { key: 'ArrowLeft' });
            fireEvent.keyDown(get(SEPARATOR), { key: 'Home' });
            expect(onPanelWidthChange.mock.calls).toEqual([[280]]);
        });

        it('follows the reading direction', () => {
            const onPanelWidthChange = vi.fn();
            const { get } = frameOf({
                defaultOpen: true,
                resizable: true,
                style: { direction: 'rtl' },
                onPanelWidthChange,
            });
            fireEvent.keyDown(get(SEPARATOR), { key: 'ArrowRight' });
            expect(onPanelWidthChange.mock.calls).toEqual([[396]]);
        });

        it('leaves a key pressed with Alt, Ctrl or Meta to the browser', () => {
            const onPanelWidthChange = vi.fn();
            const { get } = frameOf({ defaultOpen: true, resizable: true, onPanelWidthChange });
            for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
                const event = new KeyboardEvent('keydown', {
                    key: 'ArrowLeft',
                    [modifier]: true,
                    bubbles: true,
                    cancelable: true,
                });
                get(SEPARATOR).dispatchEvent(event);
                expect(event.defaultPrevented).toBe(false);
            }
            expect(onPanelWidthChange).not.toHaveBeenCalled();
        });

        it('keeps the main region 360px when the frame narrows, and reports nothing', () => {
            const onPanelWidthChange = vi.fn();
            const { get } = frameOf({
                defaultOpen: true,
                resizable: true,
                panelWidth: 520,
                onPanelWidthChange,
            });
            resize(800);
            expect(width(get)).toBe('440px');
            expect(get(SEPARATOR).getAttribute('aria-valuemax')).toBe('440');
            expect(onPanelWidthChange).not.toHaveBeenCalled();
        });

        it('draws a fixed size narrower to leave the main region 360px, never under 280px', () => {
            const { get } = frameOf({ open: true, size: 'lg' });
            resize(780);
            expect(width(get)).toBe('420px');
            resize(1200);
            expect(width(get)).toBe('440px');
        });

        it('puts the size back on a double click', () => {
            const onPanelWidthChange = vi.fn();
            const { get } = frameOf({
                defaultOpen: true,
                resizable: true,
                panelWidth: 500,
                onPanelWidthChange,
            });
            fireEvent.doubleClick(get(SEPARATOR));
            expect(onPanelWidthChange.mock.calls).toEqual([[380]]);
        });

        it('draws the width while a pointer drags it, growing as it travels to the start', async () => {
            const wait = (ms = 5) =>
                act(async () => new Promise<void>((resolve) => setTimeout(resolve, ms)));
            const pointer = (type: string, x: number) =>
                new PointerEvent(type, {
                    bubbles: true,
                    cancelable: true,
                    pointerId: 1,
                    pointerType: 'mouse',
                    isPrimary: true,
                    button: 0,
                    buttons: type === 'pointerup' ? 0 : 1,
                    clientX: x,
                    clientY: 300,
                });
            const onPanelWidthChange = vi.fn();
            const { get } = frameOf({ defaultOpen: true, resizable: true, onPanelWidthChange });
            await wait();
            act(() => {
                get(SEPARATOR).dispatchEvent(pointer('pointerdown', 800));
            });
            act(() => {
                window.dispatchEvent(pointer('pointermove', 795));
                window.dispatchEvent(pointer('pointermove', 740));
            });
            expect(width(get)).toBe('440px');
            act(() => {
                window.dispatchEvent(pointer('pointerup', 740));
            });
            await wait();
            expect(onPanelWidthChange.mock.calls).toEqual([[440]]);
        });
    });

    describe('below its breakpoint', () => {
        it('draws an open panel as a sheet from the end, with the focus in it', async () => {
            // A narrow frame that mounts with the panel open shows the sheet.
            frame = 600;
            const { container } = controlled(true);
            await flush();
            expect(container.querySelector(PANEL)).toBeNull();
            const sheet = document.querySelector<HTMLElement>(SHEET);
            expect(sheet).not.toBeNull();
            expect(sheet?.getAttribute('role')).toBe('dialog');
            expect(sheet?.className).toContain('end-0');
            expect(sheet?.className).toContain('max-w-[380px]');
            expect(document.querySelector('[data-testid="dialog-overlay"]')).not.toBeNull();
            expect(sheet?.textContent).toContain('In stock: 14');
            const name = document.getElementById(sheet?.getAttribute('aria-labelledby') ?? '');
            expect(name?.textContent).toBe('Chain, 11-speed');
            expect(sheet?.contains(document.activeElement)).toBe(true);
        });

        it('is never a sheet under no layout', () => {
            frame = 0;
            const { get } = frameOf({ defaultOpen: true });
            expect(get(PANEL)).not.toBeNull();
            expect(document.querySelector(SHEET)).toBeNull();
        });

        it('closes on Escape and gives the focus back to the opener', async () => {
            frame = 600;
            const { get, state } = controlled(false);
            const toggle = get('[data-toggle]');
            toggle.focus();
            act(() => state.set(true));
            await flush();
            const sheet = document.querySelector<HTMLElement>(SHEET)!;
            expect(sheet.contains(document.activeElement)).toBe(true);
            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
            await flush();
            expect(state.open).toBe(false);
            expect(document.querySelector(SHEET)).toBeNull();
            expect(document.activeElement).toBe(toggle);
        });

        it('closes the panel when the frame narrows with the focus outside it, and moves nothing', async () => {
            const { container, get, state } = controlled(false, { resizable: true });
            const toggle = get('[data-toggle]');
            toggle.focus();
            act(() => state.set(true));
            resize(600);
            await flush();
            expect(state.open).toBe(false);
            expect(document.querySelector(SHEET)).toBeNull();
            expect(container.querySelector(PANEL)).toBeNull();
            expect(document.activeElement).toBe(toggle);
            // The next explicit open draws the sheet.
            act(() => state.set(true));
            await flush();
            expect(document.querySelector(SHEET)).not.toBeNull();
        });

        it('becomes the sheet when the frame narrows with the focus in the panel, and carries it', async () => {
            const { get, state } = controlled(false);
            const toggle = get('[data-toggle]');
            toggle.focus();
            act(() => state.set(true));
            get('[data-in-panel]').focus();
            const focus = vi.spyOn(HTMLElement.prototype, 'focus');
            resize(600);
            await flush();
            expect(state.open).toBe(true);
            const sheet = document.querySelector<HTMLElement>(SHEET)!;
            expect(sheet.contains(document.activeElement)).toBe(true);
            // A layout change scrolls nothing.
            const into = focus.mock.contexts.indexOf(document.activeElement as HTMLElement);
            expect(focus.mock.calls[into]?.[0]).toEqual({ preventScroll: true });
            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
            await flush();
            expect(state.open).toBe(false);
            expect(document.activeElement).toBe(toggle);
        });

        it('gives the focus back to the opener after the frame narrowed with the panel open', async () => {
            const { get, state } = controlled(false);
            const toggle = get('[data-toggle]');
            toggle.focus();
            act(() => state.set(true));
            get('[data-in-panel]').focus();
            resize(600);
            await flush();
            const sheet = document.querySelector<HTMLElement>(SHEET)!;
            expect(sheet.contains(document.activeElement)).toBe(true);
            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
            await flush();
            expect(state.open).toBe(false);
            expect(document.activeElement).toBe(toggle);
        });

        it('gives the focus to the main region when a narrow frame mounted open', async () => {
            frame = 600;
            const { get, state } = controlled(true);
            await flush();
            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
            await flush();
            expect(state.open).toBe(false);
            expect(document.activeElement).toBe(get(MAIN));
        });

        it('closes from its own close button', async () => {
            frame = 600;
            const { state } = controlled(true);
            await flush();
            fireEvent.click(
                document.querySelector<HTMLElement>(
                    `${SHEET} [data-slot="frame-pane-head"] > button:last-child`,
                )!,
            );
            expect(state.open).toBe(false);
        });

        it('draws no separator in the sheet, and the panel beside the main region again when wide', async () => {
            frame = 600;
            const { container, get, state } = controlled(true, { resizable: true });
            await flush();
            expect(container.querySelector(SEPARATOR)).toBeNull();
            expect(document.querySelector(`${SHEET} [role="separator"]`)).toBeNull();
            resize(1200);
            await flush();
            expect(state.open).toBe(true);
            expect(document.querySelector(SHEET)).toBeNull();
            // Focus the sheet held goes to the panel beside the main region, not to an opener.
            expect(document.activeElement).toBe(get(PANEL));
            expect(container.querySelector(PANEL)).not.toBeNull();
            expect(container.querySelector(SEPARATOR)).not.toBeNull();
        });

        it('calls no onOpenChange as it mounts open, narrow or wide', async () => {
            for (const width of [600, 1200]) {
                frame = width;
                const onOpenChange = vi.fn();
                const { unmount } = frameOf({ open: true, onOpenChange });
                await flush();
                expect(onOpenChange).not.toHaveBeenCalled();
                unmount();
            }
        });

        it('reads the fractional width the container query reads', async () => {
            frame = 767.5;
            controlled(true);
            await flush();
            expect(document.querySelector(SHEET)).not.toBeNull();
        });

        it('stays beside the main region at the breakpoint itself', async () => {
            frame = 768;
            const { container } = controlled(true);
            await flush();
            expect(document.querySelector(SHEET)).toBeNull();
            expect(container.querySelector(PANEL)).not.toBeNull();
        });

        it('takes its breakpoint from sheetBelow', async () => {
            frame = 900;
            const { container } = controlled(true, { sheetBelow: 'lg' });
            await flush();
            expect(container.querySelector(PANEL)).toBeNull();
            expect(document.querySelector(SHEET)).not.toBeNull();
        });
    });

    it('renders on a server and hydrates without a mismatch', async () => {
        const tree = element({ defaultOpen: true, resizable: true });
        const html = renderToString(tree);
        expect(html).toContain('data-slot="frame-inspector-panel"');
        expect(html).toContain('--frame-inspector-width:380px');
        const container = document.createElement('div');
        container.innerHTML = html;
        document.body.append(container);
        const recoverable = vi.fn();
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        let root: ReturnType<typeof hydrateRoot> | undefined;
        await act(async () => {
            root = hydrateRoot(container, tree, { onRecoverableError: recoverable });
        });
        expect(recoverable).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
        expect(container.querySelector(PANEL)).not.toBeNull();
        act(() => root!.unmount());
    });

    it('holds the two scrollers and the focus move in its ref', () => {
        const ref = createRef<{ main: HTMLElement; panel: HTMLElement; focusPanel(): void }>();
        const { get } = frameOf({ defaultOpen: true, ref } as Props);
        expect(ref.current?.main).toBe(get(MAIN));
        expect(ref.current?.panel.textContent).toContain('In stock');
        act(() => ref.current?.focusPanel());
        expect(document.activeElement).toBe(get(PANEL));
    });

    it('lands className and the other props on the root and keeps its width beside a style', () => {
        const { get } = frameOf({
            defaultOpen: true,
            className: 'bg-muted',
            'data-testid': 'inspector',
            style: { color: 'red' },
        } as Props);
        const root = get(ROOT);
        expect(root.classList.contains('bg-muted')).toBe(true);
        expect(root.dataset.testid).toBe('inspector');
        expect(root.style.color).toBe('red');
        expect(width(get)).toBe('380px');
    });
});
