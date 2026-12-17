import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createRef, useState, type ComponentProps, type ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FrameListDetail } from './FrameListDetail';
import { STACK } from './listDetailClasses';

const ROOT = '[data-slot="frame-list-detail"]';
const LIST = '[data-slot="frame-list"]';
const DETAIL = '[data-slot="frame-detail"]';
const SEPARATOR = '[data-slot="frame-list-detail-separator"]';
const BACK = '[data-slot="frame-list-detail-back"]';
const SKIP = '[data-slot="frame-list-detail-skip"]';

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
    // The frame reads its content box (`clientWidth` less padding), as the container query does.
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

type Props = Partial<ComponentProps<typeof FrameListDetail>>;

const rows = (jobs = ['W-1042', 'W-1043', 'W-1044']): ReactNode =>
    jobs.map((job) => (
        <button
            key={job}
            type="button"
            data-job={job}
            aria-current={job === 'W-1043' ? 'true' : undefined}
        >
            {job}
        </button>
    ));

const element = (props: Props = {}) => (
    <FrameListDetail
        listLabel="Repair jobs"
        listHead={<input aria-label="Search jobs" />}
        list={rows()}
        detail={<p>Front brake pads worn</p>}
        {...props}
    />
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

const width = (get: (selector: string) => HTMLElement) =>
    get(ROOT).style.getPropertyValue('--frame-list-width');

describe('FrameListDetail', () => {
    it('draws two named regions, the list first, with a head, a body and no empty foot', () => {
        const { container, get } = frameOf();
        const [list, detail] = [...container.querySelectorAll('section')] as [
            HTMLElement,
            HTMLElement,
        ];
        expect(list.matches(LIST)).toBe(true);
        expect(detail.matches(DETAIL)).toBe(true);
        expect(list.getAttribute('aria-label')).toBe('Repair jobs');
        expect(list.querySelector('[data-slot="frame-pane-head"] input')).not.toBeNull();
        expect(list.querySelector('[data-slot="frame-pane-body"]')!.textContent).toBe(
            'W-1042W-1043W-1044',
        );
        expect(list.querySelector('[data-slot="frame-pane-foot"]')).toBeNull();
        expect(container.querySelector('main')).toBeNull();
        expect(get(SEPARATOR)).toBeNull();
    });

    it('draws no head when given nothing, and a foot when given one', () => {
        const { get } = frameOf({ listHead: null, listFoot: <p>12 jobs</p> });
        expect(get(`${LIST} [data-slot="frame-pane-head"]`)).toBeNull();
        expect(get(`${LIST} [data-slot="frame-pane-foot"]`).textContent).toBe('12 jobs');
    });

    it.each([
        ['sm', '280px'],
        ['md', '340px'],
        ['lg', '400px'],
    ] as const)('gives the list the %s size, %s', (listSize, px) => {
        expect(width(frameOf({ listSize }).get)).toBe(px);
    });

    it('reads no listWidth without resizable, and draws the rule on the list instead', () => {
        const { get } = frameOf({ listWidth: 300 });
        expect(width(get)).toBe('340px');
        expect(get(LIST).classList).toContain('border-e');
    });

    describe('the empty detail', () => {
        it('draws the empty state with an h2 and names the detail by its title', () => {
            const detail = frameOf().get(DETAIL);
            expect(detail.querySelector('h2')!.textContent).toBe('Nothing selected');
            expect(detail.textContent).toContain('Choose an item from the list to see it here.');
            expect(detail.getAttribute('aria-label')).toBe('Nothing selected');
            expect(detail.textContent).not.toContain('Front brake pads worn');
        });

        it('takes its own words, and the empty prop whole', () => {
            const worded = frameOf({ emptyTitle: 'No job chosen', emptyText: 'Choose a job.' });
            expect(worded.get(`${DETAIL} h2`).textContent).toBe('No job chosen');
            expect(worded.get(DETAIL).textContent).toContain('Choose a job.');
            cleanup();
            expect(frameOf({ empty: <p>Pick a bike</p> }).get(DETAIL).textContent).toBe(
                'Pick a bike',
            );
        });

        it.each([{ listBusy: true }, { emptyHidden: true }])(
            'draws none with %o, and names the detail "Details"',
            (props) => {
                const detail = frameOf(props).get(DETAIL);
                expect(detail.querySelector('h2')).toBeNull();
                expect(detail.getAttribute('aria-label')).toBe('Details');
            },
        );

        it('names the detail "Details" when the empty prop replaces the empty state', () => {
            const { get } = frameOf({ empty: <p>Pick a bike</p> });
            expect(get(DETAIL).getAttribute('aria-label')).toBe('Details');
        });
    });

    it('sets aria-busy on the busy pane only', () => {
        const { get } = frameOf({ open: true, detailBusy: true });
        expect(get(DETAIL).getAttribute('aria-busy')).toBe('true');
        expect(get(LIST).hasAttribute('aria-busy')).toBe(false);
    });

    describe('an open item', () => {
        it('draws the detail, its head row and foot, and names it', () => {
            const detail = frameOf({
                open: true,
                detailLabel: 'W-1043, Wheel build',
                detailHead: <h2>W-1043</h2>,
                detailFoot: <p>Add a note</p>,
            }).get(DETAIL);
            expect(detail.getAttribute('aria-label')).toBe('W-1043, Wheel build');
            expect(detail.querySelector('h2')!.textContent).toBe('W-1043');
            expect(detail.querySelector('[data-slot="frame-pane-foot"]')!.textContent).toBe(
                'Add a note',
            );
            expect(detail.textContent).toContain('Front brake pads worn');
        });

        it('names an open detail "Details" without detailLabel', () => {
            expect(frameOf({ open: true }).get(DETAIL).getAttribute('aria-label')).toBe('Details');
        });

        it('draws the skip link first in the list, only side by side, and it moves focus', () => {
            const { get } = frameOf({ open: true, detailLabel: 'W-1043' });
            const skip = get(SKIP);
            expect(get(LIST).firstElementChild).toBe(skip);
            expect(skip.textContent).toBe('Skip to the details');
            expect(skip.getAttribute('href')).toBe(`#${get(DETAIL).id}`);
            expect(skip.className).toContain('sr-only');
            expect(skip.className).toContain(STACK.md.wide);
            fireEvent.click(skip);
            expect(document.activeElement).toBe(get(DETAIL));
            cleanup();
            expect(frameOf().get(SKIP)).toBeNull();
        });

        it('draws the back control as a button that calls onBack, worded by the list label', () => {
            const onBack = vi.fn();
            const { get, setProps } = frameOf({ open: true, onBack });
            const back = get(BACK);
            expect(back.tagName).toBe('BUTTON');
            expect(back.textContent).toBe('Repair jobs');
            expect(back.className).toContain(STACK.md.stacked);
            fireEvent.click(back);
            expect(onBack).toHaveBeenCalledTimes(1);
            setProps({ backLabel: 'All jobs' });
            expect(get(BACK).textContent).toBe('All jobs');
        });

        it('draws the back control as a link with backTo, and hands a plain press to onNavigate', () => {
            const onNavigate = vi.fn((_to: unknown, event: { preventDefault(): void }) =>
                event.preventDefault(),
            );
            const { get } = frameOf({ open: true, backTo: '/jobs', onNavigate });
            const back = get(BACK);
            expect(back.tagName).toBe('A');
            expect(back.getAttribute('href')).toBe('/jobs');
            fireEvent.click(back);
            expect(onNavigate).toHaveBeenCalledWith('/jobs', expect.anything());
        });

        it('draws a button that calls onBack for a backTo the door cannot draw', () => {
            const onBack = vi.fn();
            const { get } = frameOf({ open: true, backTo: { name: 'jobs' }, onBack });
            const back = get(BACK);
            expect(back.tagName).toBe('BUTTON');
            fireEvent.click(back);
            expect(onBack).toHaveBeenCalledTimes(1);
        });

        it('hides the head of a detail with no head row side by side, and shows it stacked', () => {
            const head = frameOf({ open: true }).get(`${DETAIL} [data-slot="frame-pane-head"]`);
            expect(head.classList).toContain('hidden');
            expect(head.classList).toContain('@max-[768px]/frame-list-detail:inline-flex');
        });
    });

    describe('stacking', () => {
        it('hides the list while open and the detail while closed, below the breakpoint only', () => {
            const { get, setProps } = frameOf();
            expect(get(LIST).className).toContain(STACK.md.alone);
            expect(get(DETAIL).className).toContain(STACK.md.hidden);
            setProps({ open: true });
            expect(get(LIST).className).toContain(STACK.md.hidden);
            expect(get(DETAIL).className).not.toContain('invisible');
            expect(get(LIST).querySelectorAll('[data-job]')).toHaveLength(3);
        });

        it('makes the hidden pane inert once it has measured itself stacked, and only then', () => {
            const { get, setProps } = frameOf({ open: true });
            expect(get(LIST).hasAttribute('inert')).toBe(false);
            expect(get(DETAIL).hasAttribute('inert')).toBe(false);
            resize(500);
            expect(get(LIST).hasAttribute('inert')).toBe(true);
            expect(get(DETAIL).hasAttribute('inert')).toBe(false);
            setProps({ open: false });
            expect(get(LIST).hasAttribute('inert')).toBe(false);
            expect(get(DETAIL).hasAttribute('inert')).toBe(true);
            resize(900);
            expect(get(DETAIL).hasAttribute('inert')).toBe(false);
        });

        it("reads the root's content box, as the container query does", () => {
            frame = 800;
            const { get } = frameOf({ open: true, style: { padding: '0 20px' } });
            // 800 less 40px of padding is 760, under the 768px of md.
            expect(get(LIST).hasAttribute('inert')).toBe(true);
        });

        it('keeps its width as a flex item', () => {
            expect(frameOf().get(ROOT).classList).toContain('w-full');
        });

        it.each(['sm', 'lg', 'xl', '2xl'] as const)('stacks below %s when asked', (stackBelow) => {
            const { get } = frameOf({ stackBelow, open: true });
            expect(get(LIST).className).toContain(STACK[stackBelow].hidden);
            expect(get(BACK).className).toContain(STACK[stackBelow].stacked);
        });
    });

    it('hydrates an open, resizable frame with a stored width without a mismatch, then measures', async () => {
        frame = 500;
        const tree = element({ open: true, resizable: true, listWidth: 400 });
        const html = renderToString(tree);
        expect(html).not.toContain('inert');
        const container = document.createElement('div');
        container.innerHTML = html;
        document.body.append(container);
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const recoverable = vi.fn();
        let root: ReturnType<typeof hydrateRoot> | undefined;
        await act(async () => {
            root = hydrateRoot(container, tree, { onRecoverableError: recoverable });
        });
        expect(recoverable).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
        // Measured after hydration: stacked, so the list is inert from now on.
        expect(container.querySelector(LIST)!.hasAttribute('inert')).toBe(true);
        act(() => root!.unmount());
    });

    describe('focus in a stacked frame', () => {
        it('moves nothing on the first render', () => {
            frame = 500;
            const before = document.activeElement;
            frameOf({ open: true });
            expect(document.activeElement).toBe(before);
        });

        it('moves to the back control on open and back to the row on close', () => {
            frame = 500;
            const { get, setProps } = frameOf();
            const row = get('[data-job="W-1044"]');
            act(() => row.focus());
            setProps({ open: true });
            expect(document.activeElement).toBe(get(BACK));
            setProps({ open: false });
            expect(document.activeElement).toBe(row);
        });

        it('falls back to the current row when the row that had focus is gone, then the pane', () => {
            frame = 500;
            const { get, setProps } = frameOf();
            act(() => get('[data-job="W-1044"]').focus());
            setProps({ open: true });
            setProps({ open: false, list: rows(['W-1042', 'W-1043']) });
            expect(document.activeElement).toBe(get('[data-job="W-1043"]'));
            setProps({ open: true, list: rows(['W-1042', 'W-1043']) });
            setProps({ open: false, list: null });
            expect(document.activeElement).toBe(get(LIST));
        });

        it('steals nothing when focus is outside the frame', () => {
            frame = 500;
            const outside = document.createElement('input');
            document.body.append(outside);
            const { setProps } = frameOf();
            act(() => outside.focus());
            setProps({ open: true });
            expect(document.activeElement).toBe(outside);
        });

        it('moves nothing side by side', () => {
            const { get, setProps } = frameOf();
            const row = get('[data-job="W-1042"]');
            act(() => row.focus());
            setProps({ open: true });
            expect(document.activeElement).toBe(row);
        });

        it('moves focus in the list to the back control when the frame narrows with an item open', () => {
            const { get } = frameOf({ open: true });
            const row = get('[data-job="W-1042"]');
            act(() => row.focus());
            resize(900);
            expect(document.activeElement).toBe(row);
            resize(500);
            expect(document.activeElement).toBe(get(BACK));
        });

        it('leaves focus on the page when the frame never held it, as a window resize does', () => {
            const { get } = frameOf({ open: true });
            act(() => (document.activeElement as HTMLElement | null)?.blur());
            resize(500);
            expect(document.activeElement).toBe(document.body);
            expect(get(LIST).hasAttribute('inert')).toBe(true);
        });

        it('puts focus that fell from the frame on the back control, scrolling nothing', () => {
            const { get } = frameOf({ open: true });
            const row = get('[data-job="W-1042"]');
            act(() => row.focus());
            act(() => row.blur());
            const focus = vi.spyOn(HTMLElement.prototype, 'focus');
            resize(500);
            expect(document.activeElement).toBe(get(BACK));
            expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
        });

        it('moves focus in the one frame that held it last, of two on a page', () => {
            const first = frameOf({ open: true });
            const second = frameOf({ open: true });
            const row = second.get('[data-job="W-1043"]');
            act(() => row.focus());
            act(() => row.blur());
            resize(500);
            expect(document.activeElement).toBe(second.get(BACK));
            act(() => first.get('[data-job="W-1042"]').focus());
            act(() => (document.activeElement as HTMLElement).blur());
            resize(900);
            resize(500);
            expect(document.activeElement).toBe(first.get(BACK));
        });

        it('takes its first width above 0 as its first layout, not a change', () => {
            frame = 0;
            const { get } = frameOf({ open: true });
            const row = get('[data-job="W-1042"]');
            act(() => row.focus());
            resize(500);
            expect(document.activeElement).toBe(row);
            resize(900);
            resize(500);
            expect(document.activeElement).toBe(get(BACK));
        });

        it('moves focus as a resize does when stackBelow changes at runtime', () => {
            const { get, setProps } = frameOf({ open: true });
            const row = get('[data-job="W-1042"]');
            act(() => row.focus());
            setProps({ stackBelow: 'xl' });
            expect(document.activeElement).toBe(get(BACK));
            setProps({ stackBelow: 'md' });
            expect(document.activeElement).toBe(get(DETAIL));
        });

        it('moves focus on the back control to the detail pane when the frame widens', () => {
            frame = 500;
            const { get } = frameOf({ open: true });
            act(() => get(BACK).focus());
            resize(900);
            expect(document.activeElement).toBe(get(DETAIL));
        });

        it('moves focus in a drawn empty detail to the list when the frame narrows', () => {
            const { get } = frameOf({
                empty: (
                    <button type="button" data-new="">
                        New job
                    </button>
                ),
            });
            act(() => get('[data-new]').focus());
            resize(500);
            expect(document.activeElement).toBe(get('[data-job="W-1043"]'));
        });
    });

    it('scrolls the detail body to the top when detailScrollKey changes, and the list not', () => {
        const ref = createRef<{ list: HTMLDivElement | null; detail: HTMLDivElement | null }>();
        const { setProps } = frameOf({ open: true, detailScrollKey: 'W-1042', ref: ref as never });
        ref.current!.detail!.scrollTop = 300;
        ref.current!.list!.scrollTop = 200;
        setProps({ detailScrollKey: 'W-1043' });
        expect(ref.current!.detail!.scrollTop).toBe(0);
        expect(ref.current!.list!.scrollTop).toBe(200);
    });

    it('holds the two bodies and the two focus moves on its ref', () => {
        const ref = createRef<{
            list: HTMLDivElement | null;
            detail: HTMLDivElement | null;
            focusList(): void;
            focusDetail(): void;
        }>();
        const { get } = frameOf({ open: true, ref: ref as never });
        expect(ref.current!.list).toBe(get(`${LIST} [data-slot="frame-pane-body"]`));
        expect(ref.current!.detail).toBe(get(`${DETAIL} [data-slot="frame-pane-body"]`));
        act(() => ref.current!.focusDetail());
        expect(document.activeElement).toBe(get(DETAIL));
        act(() => ref.current!.focusList());
        expect(document.activeElement).toBe(get('[data-job="W-1043"]'));
    });

    describe('the separator', () => {
        const press = (get: (selector: string) => HTMLElement, key: string, shiftKey = false) =>
            fireEvent.keyDown(get(SEPARATOR), { key, shiftKey });

        it('is a named vertical separator valued in pixels, controlling the list', () => {
            const { get } = frameOf({ resizable: true, listSize: 'sm' });
            const separator = get(SEPARATOR);
            expect(separator.getAttribute('role')).toBe('separator');
            expect(separator.getAttribute('aria-orientation')).toBe('vertical');
            expect(separator.getAttribute('tabindex')).toBe('0');
            expect(separator.getAttribute('aria-label')).toBe('Resize the list');
            expect(separator.getAttribute('aria-controls')).toBe(get(LIST).id);
            expect(separator.getAttribute('aria-valuenow')).toBe('280');
            expect(separator.getAttribute('aria-valuemin')).toBe('240');
            expect(separator.getAttribute('aria-valuemax')).toBe('480');
            expect(separator.className).toContain(STACK.md.wide);
            expect(separator.className).toContain('z-10');
            expect(get(LIST).classList).not.toContain('border-e');
        });

        it('steps by 16px, by 64px with Shift, to the ends with Home and End, clamped', () => {
            const onListWidthChange = vi.fn();
            const { get } = frameOf({ resizable: true, onListWidthChange });
            press(get, 'ArrowRight');
            press(get, 'ArrowRight', true);
            press(get, 'ArrowLeft');
            press(get, 'End');
            press(get, 'ArrowRight');
            press(get, 'Home');
            press(get, 'ArrowLeft');
            press(get, 'Tab');
            // A key at an end reports nothing: the width did not change.
            expect(onListWidthChange.mock.calls.map(([value]) => value)).toEqual([
                356, 420, 404, 480, 240,
            ]);
            expect(get(SEPARATOR).getAttribute('aria-valuenow')).toBe('240');
            expect(width(get)).toBe('240px');
        });

        it('follows the reading direction', () => {
            const onListWidthChange = vi.fn();
            const { get } = frameOf({
                resizable: true,
                onListWidthChange,
                style: { direction: 'rtl' },
            });
            press(get, 'ArrowLeft');
            expect(onListWidthChange).toHaveBeenCalledWith(356);
        });

        it('clamps to what leaves the detail 360px when the frame narrows, and reports nothing', () => {
            const onListWidthChange = vi.fn();
            const { get } = frameOf({ resizable: true, defaultListWidth: 460, onListWidthChange });
            expect(width(get)).toBe('460px');
            resize(700);
            expect(width(get)).toBe('340px');
            expect(get(SEPARATOR).getAttribute('aria-valuemax')).toBe('340');
            resize(500);
            expect(get(SEPARATOR).getAttribute('aria-valuemax')).toBe('240');
            expect(onListWidthChange).not.toHaveBeenCalled();
        });

        it('shows the parent its value when the parent does not take the change', () => {
            const onListWidthChange = vi.fn();
            const { get } = frameOf({ resizable: true, listWidth: 300, onListWidthChange });
            press(get, 'ArrowRight');
            expect(onListWidthChange).toHaveBeenCalledWith(316);
            expect(width(get)).toBe('300px');
        });

        it('follows a parent that takes the change', () => {
            function Owner() {
                const [listWidth, setListWidth] = useState(300);
                return element({ resizable: true, listWidth, onListWidthChange: setListWidth });
            }
            const { container } = render(<Owner />);
            const separator = container.querySelector<HTMLElement>(SEPARATOR)!;
            fireEvent.keyDown(separator, { key: 'ArrowRight' });
            expect(separator.getAttribute('aria-valuenow')).toBe('316');
        });

        it('puts the size back on a double click', () => {
            const onListWidthChange = vi.fn();
            const { get } = frameOf({
                resizable: true,
                listSize: 'lg',
                listWidth: 300,
                onListWidthChange,
            });
            fireEvent.doubleClick(get(SEPARATOR));
            expect(onListWidthChange).toHaveBeenCalledWith(400);
        });

        it('puts the size back on a double click while the frame draws the stored width clamped', () => {
            const onListWidthChange = vi.fn();
            const { get } = frameOf({ resizable: true, listWidth: 460, onListWidthChange });
            resize(700);
            expect(width(get)).toBe('340px');
            fireEvent.doubleClick(get(SEPARATOR));
            expect(onListWidthChange.mock.calls).toEqual([[340]]);
            cleanup();
            const sized = vi.fn();
            const other = frameOf({ resizable: true, listWidth: 340, onListWidthChange: sized });
            fireEvent.doubleClick(other.get(SEPARATOR));
            expect(sized).not.toHaveBeenCalled();
        });

        it('leaves a key pressed with Alt, Ctrl or Meta to the browser', () => {
            const onListWidthChange = vi.fn();
            const { get } = frameOf({ resizable: true, onListWidthChange });
            for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
                for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End']) {
                    const unhandled = fireEvent.keyDown(get(SEPARATOR), { key, [modifier]: true });
                    expect(unhandled).toBe(true);
                }
            }
            expect(onListWidthChange).not.toHaveBeenCalled();
            expect(width(get)).toBe('340px');
        });

        describe('by pointer', () => {
            const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));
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
            async function dragBy(
                get: (selector: string) => HTMLElement,
                dx: number,
                end: 'up' | 'escape',
            ) {
                await act(() => wait());
                act(() => {
                    get(SEPARATOR).dispatchEvent(pointer('pointerdown', 340));
                });
                act(() => {
                    window.dispatchEvent(pointer('pointermove', 345));
                    window.dispatchEvent(pointer('pointermove', 340 + dx));
                });
                const during = width(get);
                const dragging = get(SEPARATOR).hasAttribute('data-dragging');
                act(() => {
                    if (end === 'up') window.dispatchEvent(pointer('pointerup', 340 + dx));
                    else
                        window.dispatchEvent(
                            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
                        );
                });
                await act(() => wait());
                return { during, dragging };
            }

            it('draws the width while dragging and reports it once at the end, clamped', async () => {
                const onListWidthChange = vi.fn();
                const { get } = frameOf({ resizable: true, onListWidthChange });
                const { during, dragging } = await dragBy(get, 60, 'up');
                expect(dragging).toBe(true);
                expect(during).toBe('400px');
                expect(onListWidthChange.mock.calls).toEqual([[400]]);
                expect(get(SEPARATOR).hasAttribute('data-dragging')).toBe(false);
                cleanup();
                const far = vi.fn();
                await dragBy(frameOf({ resizable: true, onListWidthChange: far }).get, 400, 'up');
                expect(far.mock.calls).toEqual([[480]]);
            });

            it('puts the width back on Escape and reports nothing', async () => {
                const onListWidthChange = vi.fn();
                const { get } = frameOf({ resizable: true, onListWidthChange });
                const { during } = await dragBy(get, -60, 'escape');
                expect(during).toBe('280px');
                expect(width(get)).toBe('340px');
                expect(onListWidthChange).not.toHaveBeenCalled();
            });

            it('guards a separator drawn after mount, and lets it go when it goes', async () => {
                const { get, setProps, container } = frameOf();
                setProps({ resizable: true });
                await act(() => wait());
                const separator = get(SEPARATOR);
                act(() => {
                    separator.dispatchEvent(
                        new PointerEvent('pointerdown', {
                            bubbles: true,
                            cancelable: true,
                            pointerId: 2,
                            pointerType: 'touch',
                            isPrimary: true,
                            button: 0,
                            buttons: 1,
                            clientX: 340,
                            clientY: 300,
                        }),
                    );
                });
                const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
                separator.dispatchEvent(menu);
                // A held touch on the handle opens no menu: the engine's guard is on it.
                expect(menu.defaultPrevented).toBe(true);
                act(() => {
                    window.dispatchEvent(
                        new PointerEvent('pointercancel', { pointerId: 2, pointerType: 'touch' }),
                    );
                });
                setProps({ resizable: false });
                expect(container.querySelector(SEPARATOR)).toBeNull();
            });

            it('drags the other way in a right-to-left frame', async () => {
                const onListWidthChange = vi.fn();
                const { get } = frameOf({
                    resizable: true,
                    onListWidthChange,
                    style: { direction: 'rtl' },
                });
                await dragBy(get, -60, 'up');
                expect(onListWidthChange.mock.calls).toEqual([[400]]);
            });
        });
    });

    it('lands className and props on the root and keeps its own width beside a style', () => {
        const { get } = frameOf({ className: 'border-t', id: 'jobs', style: { color: 'red' } });
        const root = get(ROOT);
        expect(root.id).toBe('jobs');
        expect(root.classList).toContain('border-t');
        expect(root.classList).toContain('@container/frame-list-detail');
        expect(root.style.color).toBe('red');
        expect(width(get)).toBe('340px');
    });

    it('keeps the list mounted when open flips', () => {
        const { get, setProps } = frameOf();
        const input = get('input') as HTMLInputElement;
        input.value = 'brake';
        setProps({ open: true });
        expect(get('input')).toBe(input);
        expect(input.value).toBe('brake');
    });
});
