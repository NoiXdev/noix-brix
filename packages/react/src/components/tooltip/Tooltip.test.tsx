import { createRef, StrictMode, useState, useSyncExternalStore } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Button } from '../button';
import { Dialog } from '../dialog';
import { Tooltip } from './Tooltip';
import { resetSkipWindow } from './skipWindow';

installDomShims();

// The suite renders the family the way a consumer does: a button in `trigger` and the hint in
// `content`. Time is faked, because the family's delays are the thing under test.

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.useFakeTimers();
    // jsdom has neither observer, and the positioning layer asks for both.
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    cleanup();
    resetSkipWindow();
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

type TipProps = Omit<Parameters<typeof Tooltip>[0], 'trigger' | 'content'>;

function Tip({
    triggerProps = {},
    text = 'Delete job',
    ...props
}: TipProps & { triggerProps?: Record<string, unknown>; text?: ReactNode }) {
    return (
        <div>
            <Tooltip
                {...props}
                trigger={
                    <button type="button" id="trigger" {...triggerProps}>
                        Del
                    </button>
                }
                content={text}
            />
            <button type="button" id="other">
                Other
            </button>
        </div>
    );
}

const trigger = (): HTMLElement => document.getElementById('trigger')!;
const tip = (): HTMLElement | null => document.querySelector('[data-slot="tooltip"]');
const hover = (el: Element = trigger()) => fireEvent.pointerMove(el);
// The pointer leaves the trigger. The tooltip is hoverable, so it closes only once the pointer is
// outside the trigger, the tooltip and the way between them.
const leave = async (el: Element = trigger()) => {
    fireEvent.pointerLeave(el);
    await settle();
};
const unhover = async (el: Element = trigger()) => {
    await leave(el);
    fireEvent.pointerMove(document.body, { clientX: 900, clientY: 900 });
    await settle();
};
const focus = (el: HTMLElement = trigger()) => act(() => el.focus());
const escape = () => fireEvent.keyDown(document, { key: 'Escape' });

describe('Tooltip', () => {
    it('shows nothing until the pointer has rested on the trigger for 500 ms', async () => {
        render(<Tip />);
        await settle();
        expect(tip()).toBeNull();
        hover();
        await settle(499);
        expect(tip()).toBeNull();
        await settle(1);
        expect(tip()?.textContent).toContain('Delete job');
    });

    it('takes the hover delay from the delay prop', async () => {
        render(<Tip delay={100} />);
        hover();
        await settle(99);
        expect(tip()).toBeNull();
        await settle(1);
        expect(tip()).not.toBeNull();
    });

    it('shows on keyboard focus with no delay, and closes on blur', async () => {
        render(<Tip />);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        act(() => trigger().blur());
        await settle();
        expect(tip()).toBeNull();
    });

    it('does not open on a press that takes focus with the pointer', async () => {
        render(<Tip />);
        fireEvent.pointerDown(trigger());
        focus();
        await settle();
        expect(tip()).toBeNull();
    });

    it('closes when the pointer leaves, and when the trigger is pressed', async () => {
        render(<Tip />);
        hover();
        await settle(500);
        expect(tip()).not.toBeNull();
        fireEvent.pointerDown(trigger());
        await settle();
        expect(tip()).toBeNull();
        await unhover();
        hover();
        await settle(500);
        expect(tip()).not.toBeNull();
        await unhover();
        await settle(1000);
        expect(tip()).toBeNull();
    });

    it('skips the delay for a neighbour within 300 ms of the last tooltip closing', async () => {
        render(
            <div>
                <Tooltip trigger={<button id="a">A</button>} content="First" />
                <Tooltip trigger={<button id="b">B</button>} content="Second" />
            </div>,
        );
        const a = document.getElementById('a')!;
        const b = document.getElementById('b')!;
        hover(a);
        await settle(500);
        expect(tip()?.textContent).toContain('First');

        // The pointer moves on to the neighbour: no wait for it.
        await unhover(a);
        await settle(100);
        expect(tip()).toBeNull();
        hover(b);
        await settle(1);
        expect(tip()?.textContent).toContain('Second');

        // Once 300 ms have passed since the last close, the delay is back.
        await unhover(b);
        await settle(400);
        expect(tip()).toBeNull();
        hover(a);
        await settle(499);
        expect(tip()).toBeNull();
        await settle(1);
        expect(tip()?.textContent).toContain('First');
    });

    it('closes on Escape', async () => {
        render(<Tip />);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        escape();
        await settle();
        expect(tip()).toBeNull();
    });

    it('closes on Escape without closing the dialog that holds its trigger', async () => {
        const closed: boolean[] = [];
        function Host() {
            const [open, setOpen] = useState(true);
            return (
                <Dialog
                    open={open}
                    onOpenChange={(next) => {
                        closed.push(next);
                        setOpen(next);
                    }}
                    title="Repair job 1042"
                >
                    <Tooltip trigger={<button id="inner">Del</button>} content="Delete job" />
                </Dialog>
            );
        }
        render(<Host />);
        await settle(10);
        // The dialog may have put its first control in focus already; a keyboard user arrives anew.
        act(() => document.getElementById('inner')!.blur());
        focus(document.getElementById('inner')!);
        await settle();
        expect(tip()).not.toBeNull();
        escape();
        await settle();
        expect(tip()).toBeNull();
        expect(closed).toEqual([]);
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        // A second Escape, with no tooltip open, closes the dialog.
        escape();
        await settle();
        expect(closed).toEqual([false]);
    });

    it('draws the inverted look on the top layer, above the dialog it sits in', async () => {
        render(<Tip />);
        focus();
        await settle();
        const classes = tip()!.className.split(/\s+/);
        expect(classes).toContain('z-60');
        expect(classes).toContain('bg-foreground');
        expect(classes).toContain('text-background');
        expect(classes).toContain('rounded-md');
        // The Dialog's own panel is on the layer below.
        expect(classes).not.toContain('z-50');
    });

    it('is portalled to the body, outside every ancestor that could clip it', async () => {
        render(
            <div id="scroller" style={{ overflow: 'auto', height: 20 }}>
                <Tip />
            </div>,
        );
        focus();
        await settle();
        expect(tip()!.closest('#scroller')).toBeNull();
        expect(tip()!.closest('body')).not.toBeNull();
    });

    it('takes the side asked for and draws a pointer', async () => {
        render(<Tip side="bottom" />);
        focus();
        await settle();
        expect(tip()!.getAttribute('data-side')).toBe('bottom');
        expect(tip()!.querySelector('svg')).not.toBeNull();
    });

    it('describes the trigger by default, and only while it is open', async () => {
        render(<Tip />);
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
        focus();
        await settle();
        const id = trigger().getAttribute('aria-describedby')!;
        expect(id).toBeTruthy();
        expect(document.getElementById(id)?.textContent).toBe('Delete job');
        expect(trigger().getAttribute('aria-labelledby')).toBeNull();
    });

    it('names the trigger with as="label", before it is ever opened', async () => {
        render(<Tip as="label" />);
        await settle();
        const id = trigger().getAttribute('aria-labelledby')!;
        expect(id).toBeTruthy();
        expect(document.getElementById(id)?.textContent).toBe('Delete job');
        focus();
        await settle();
        // The open tooltip is not announced a second time as a description.
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
    });

    it('holds nothing a reader could act on', async () => {
        render(<Tip />);
        focus();
        await settle();
        expect(tip()!.querySelector('a, button, input, [tabindex]')).toBeNull();
        expect(tip()!.hasAttribute('tabindex')).toBe(false);
    });

    it('stays open while the pointer is on the tooltip itself', async () => {
        render(<Tip />);
        hover();
        await settle(500);
        expect(tip()).not.toBeNull();
        await leave();
        fireEvent.pointerMove(tip()!);
        await settle(50);
        expect(tip()).not.toBeNull();
    });

    it('does not open for a disabled tooltip, and closes at once when disabled while open', async () => {
        const { unmount } = render(<Tip disabled />);
        hover();
        focus();
        await settle(1000);
        expect(tip()).toBeNull();
        unmount();
        document.body.innerHTML = '';

        const view = render(<Tip />);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        view.rerender(<Tip disabled />);
        await settle();
        expect(tip()).toBeNull();
        expect(document.querySelector('[role="tooltip"]')).toBeNull();
    });

    it('leaves nothing on the screen when the trigger is removed while open', async () => {
        function Host({ shown }: { shown: boolean }) {
            return shown ? <Tip /> : <p>gone</p>;
        }
        const view = render(<Host shown />);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        view.rerender(<Host shown={false} />);
        await settle(1000);
        expect(document.querySelector('[role="tooltip"]')).toBeNull();
        expect(tip()).toBeNull();
        expect(document.body.textContent).not.toContain('Delete job');
    });

    it('reports opening and closing through onOpenChange, and can be driven by open', async () => {
        const seen: boolean[] = [];
        const view = render(<Tip onOpenChange={(value) => seen.push(value)} />);
        focus();
        await settle();
        act(() => trigger().blur());
        await settle();
        expect(seen).toEqual([true, false]);
        view.unmount();
        document.body.innerHTML = '';

        render(<Tip open />);
        await settle();
        expect(tip()).not.toBeNull();
    });

    it("keeps the consumer's own attributes and listeners on the trigger", () => {
        const click = vi.fn();
        render(<Tip triggerProps={{ className: 'mine', 'data-x': '1', onClick: click }} />);
        expect(trigger().className).toBe('mine');
        expect(trigger().dataset.x).toBe('1');
        trigger().click();
        expect(click).toHaveBeenCalledTimes(1);
    });

    it("runs the consumer's focus handler first, and a preventDefault() in it keeps the tooltip shut", async () => {
        const order: string[] = [];
        render(
            <Tip
                triggerProps={{
                    onFocus: (event: Event) => {
                        order.push('consumer');
                        event.preventDefault();
                    },
                }}
            />,
        );
        focus();
        await settle();
        expect(order).toEqual(['consumer']);
        // The library's contract, kept: the vue family runs the consumer first and does not veto.
        expect(tip()).toBeNull();
    });

    it('takes a className for the tooltip, merged over its own', async () => {
        render(<Tip className="max-w-80" />);
        focus();
        await settle();
        const classes = tip()!.className.split(/\s+/);
        expect(classes).toContain('max-w-80');
        expect(classes).not.toContain('max-w-60');
    });

    it('ends React dispatch at the tooltip: a press on it reaches no handler above the family', async () => {
        const above = vi.fn();
        render(
            <div onPointerDown={above}>
                <Tip />
            </div>,
        );
        focus();
        await settle();
        fireEvent.pointerDown(tip()!);
        expect(above).not.toHaveBeenCalled();
    });
    it('stays shut when re-enabled after being disabled while open', async () => {
        const seen: boolean[] = [];
        const view = render(<Tip onOpenChange={(value) => seen.push(value)} />);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        view.rerender(<Tip disabled onOpenChange={(value) => seen.push(value)} />);
        await settle();
        expect(tip()).toBeNull();
        expect(seen).toEqual([true, false]);
        act(() => trigger().blur());
        await settle(1000);
        view.rerender(<Tip onOpenChange={(value) => seen.push(value)} />);
        await settle(1000);
        expect(tip()).toBeNull();
    });

    it("appends the tooltip's id to the trigger's own descriptions, consumer's ids first", async () => {
        render(<Tip triggerProps={{ 'aria-describedby': 'note', 'aria-labelledby': 'lbl' }} />);
        expect(trigger().getAttribute('aria-describedby')).toBe('note');
        focus();
        await settle();
        const ids = trigger().getAttribute('aria-describedby')!.split(' ');
        expect(ids).toHaveLength(2);
        expect(ids[0]).toBe('note');
        expect(document.getElementById(ids[1]!)?.textContent).toBe('Delete job');
        expect(trigger().getAttribute('aria-labelledby')).toBe('lbl');
        act(() => trigger().blur());
        await settle();
        expect(trigger().getAttribute('aria-describedby')).toBe('note');
    });

    it('appends the name to the trigger\'s own labels with as="label", and keeps its descriptions', async () => {
        render(
            <Tip
                as="label"
                triggerProps={{ 'aria-describedby': 'note', 'aria-labelledby': 'lbl' }}
            />,
        );
        const ids = trigger().getAttribute('aria-labelledby')!.split(' ');
        expect(ids).toHaveLength(2);
        expect(ids[0]).toBe('lbl');
        expect(document.getElementById(ids[1]!)?.textContent).toBe('Delete job');
        focus();
        await settle();
        expect(trigger().getAttribute('aria-describedby')).toBe('note');
    });

    it('keeps the wiring right when as switches while the tooltip is open', async () => {
        const view = render(<Tip as="label" />);
        focus();
        await settle();
        expect(trigger().getAttribute('aria-labelledby')).toBeTruthy();
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
        view.rerender(<Tip as="description" />);
        await settle();
        expect(trigger().getAttribute('aria-labelledby')).toBeNull();
        const described = trigger().getAttribute('aria-describedby')!;
        expect(document.getElementById(described)?.textContent).toBe('Delete job');
        view.rerender(<Tip as="label" />);
        await settle();
        expect(trigger().getAttribute('aria-labelledby')).toBeTruthy();
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
    });

    it('keeps the ref of the trigger', async () => {
        let got: unknown;
        render(<Tip triggerProps={{ ref: (el: unknown) => (got = el) }} />);
        await settle();
        expect(got).toBe(trigger());
    });

    it("lets a consumer's preventDefault() in onPointerMove keep the tooltip shut", async () => {
        const order: string[] = [];
        render(
            <Tip
                triggerProps={{
                    onPointerMove: (event: Event) => {
                        order.push('consumer');
                        event.preventDefault();
                    },
                }}
            />,
        );
        hover();
        await settle(1000);
        expect(order).toEqual(['consumer']);
        expect(tip()).toBeNull();
    });

    it('describes each trigger by its own tooltip, with two open at once under StrictMode', async () => {
        render(
            <StrictMode>
                <Tooltip
                    open
                    trigger={
                        <button type="button" id="a">
                            Brake
                        </button>
                    }
                    content="Bleed the brakes"
                />
                <Tooltip
                    trigger={
                        <button type="button" id="b" aria-describedby="note">
                            Chain
                        </button>
                    }
                    content="Oil the chain"
                />
                <p id="note">Every 300 km</p>
            </StrictMode>,
        );
        await settle(10);
        const said = (id: string) =>
            (document.getElementById(id)!.getAttribute('aria-describedby') ?? '')
                .split(' ')
                .filter(Boolean)
                .map((ref) => document.getElementById(ref)?.textContent);
        expect(said('a')).toEqual(['Bleed the brakes']);
        focus(document.getElementById('b')!);
        await settle();
        expect(said('b')).toEqual(['Every 300 km', 'Oil the chain']);
        expect(said('a')).toEqual(['Bleed the brakes']);
    });

    it('keeps the wiring right when as switches while open, with content that is not a string', async () => {
        const text = (
            <>
                Save <kbd>S</kbd>
            </>
        );
        const view = render(<Tip as="label" text={text} />);
        focus();
        await settle();
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
        view.rerender(<Tip as="description" text={text} />);
        await settle();
        const described = trigger().getAttribute('aria-describedby')!;
        expect(described).toBeTruthy();
        expect(document.getElementById(described)?.textContent).toContain('Save S');
        view.rerender(<Tip as="label" text={text} />);
        await settle();
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
    });

    it('mounts shut when it mounts open and disabled, and reports the close', async () => {
        const seen: boolean[] = [];
        function Host({ disabled }: { disabled: boolean }) {
            const [open, setOpen] = useState(true);
            return (
                <Tip
                    open={open}
                    disabled={disabled}
                    onOpenChange={(value) => {
                        seen.push(value);
                        setOpen(value);
                    }}
                />
            );
        }
        const view = render(<Host disabled />);
        await settle(10);
        expect(tip()).toBeNull();
        expect(seen).toEqual([false]);
        view.rerender(<Host disabled={false} />);
        await settle(1000);
        expect(tip()).toBeNull();
    });

    it('adds no id to a trigger, and finds a trigger component that passes its ref but not its id', async () => {
        // Takes an id and does not draw it.
        function Tool(props: ComponentProps<'button'>) {
            return <button type="button" data-testid="tool" {...props} id={undefined} />;
        }
        render(<Tooltip as="label" trigger={<Tool id="tool">Del</Tool>} content="Delete job" />);
        await settle(10);
        const el = document.querySelector<HTMLElement>('[data-testid="tool"]')!;
        expect(el.hasAttribute('id')).toBe(false);
        focus(el);
        await settle();
        expect(tip()).not.toBeNull();
        expect(el.getAttribute('aria-describedby')).toBeNull();
        expect(document.getElementById(el.getAttribute('aria-labelledby')!)?.textContent).toBe(
            'Delete job',
        );
    });

    it('still hands a ref given to the tooltip to the tooltip element', async () => {
        const ref = createRef<HTMLDivElement>();
        render(<Tip ref={ref} />);
        focus();
        await settle();
        expect(ref.current).toBe(tip());
    });
});

describe('Tooltip, onlyWhenTruncated', () => {
    /** The callbacks of every observer made, with what each one watches. */
    const observers: Watcher[] = [];
    class Watcher {
        targets: Element[] = [];
        constructor(public callback: (entries: { target: Element }[]) => void) {
            observers.push(this);
        }
        observe(target: Element): void {
            this.targets.push(target);
        }
        unobserve(): void {}
        disconnect(): void {
            this.targets = [];
        }
    }
    /** The sizes the trigger reports, in place of a layout engine; every other element is 0. */
    const size = { scroll: 100, client: 100, height: 20 };
    const proto = HTMLElement.prototype;
    const KEYS = ['scrollWidth', 'clientWidth', 'scrollHeight', 'clientHeight'] as const;
    const saved = new Map(KEYS.map((key) => [key, Object.getOwnPropertyDescriptor(proto, key)]));

    beforeEach(() => {
        observers.length = 0;
        size.scroll = 100;
        size.client = 100;
        size.height = 20;
        vi.stubGlobal('ResizeObserver', Watcher);
        for (const key of KEYS) {
            Object.defineProperty(proto, key, {
                configurable: true,
                get(this: HTMLElement) {
                    if (this.id !== 'trigger') return 0;
                    if (key === 'scrollWidth') return size.scroll;
                    if (key === 'clientWidth') return size.client;
                    if (key === 'scrollHeight') return size.height;
                    return 20;
                },
            });
        }
    });
    afterEach(() => {
        for (const key of KEYS) {
            const descriptor = saved.get(key);
            if (descriptor) Object.defineProperty(proto, key, descriptor);
            else Reflect.deleteProperty(proto, key);
        }
    });

    const LONG = 'Front wheel truing and spoke tension check';

    /** A tooltip over a span that shows a job title, as a cut text is drawn. */
    function SpanTip({
        text = LONG,
        tag = 'span',
        triggerProps = {},
        ...props
    }: TipProps & { text?: string; tag?: 'span' | 'button'; triggerProps?: object }) {
        const Tag = tag;
        return (
            <Tooltip
                {...props}
                trigger={
                    <Tag id="trigger" className="truncate" {...triggerProps}>
                        {text}
                    </Tag>
                }
                content={text}
            />
        );
    }

    /** Fires the observer that watches the trigger, as a resize of it would. */
    const resize = async (): Promise<void> => {
        for (const observer of observers) {
            if (observer.targets.includes(trigger())) {
                act(() => observer.callback([{ target: trigger() }]));
            }
        }
        await settle();
    };

    it('changes nothing when no new prop is given', async () => {
        render(<Tip />);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        expect(document.body.contains(tip())).toBe(true);
        expect(trigger().hasAttribute('tabindex')).toBe(false);
    });

    it('stays shut and silent while the trigger fits', async () => {
        render(<SpanTip onlyWhenTruncated as="label" />);
        await settle();
        focus();
        hover();
        await settle(600);
        expect(tip()).toBeNull();
        expect(trigger().getAttribute('aria-labelledby')).toBeNull();
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
        expect(document.querySelector('[data-slot="tooltip-name"]')).toBeNull();
        expect(trigger().hasAttribute('tabindex')).toBe(false);
    });

    it('stays shut while a button trigger fits, even on keyboard focus', async () => {
        render(<SpanTip onlyWhenTruncated tag="button" />);
        await settle();
        focus();
        await settle();
        expect(tip()).toBeNull();
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
    });

    it('opens while the trigger is cut, and becomes a tab stop', async () => {
        size.scroll = 240;
        render(<SpanTip onlyWhenTruncated as="label" />);
        await settle();
        expect(trigger().getAttribute('tabindex')).toBe('0');
        const name = document.getElementById(trigger().getAttribute('aria-labelledby')!);
        expect(name?.textContent).toBe(LONG);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
    });

    it('takes a cut in height, as a clamped text is', async () => {
        size.height = 60;
        render(<SpanTip onlyWhenTruncated />);
        await settle();
        expect(trigger().getAttribute('tabindex')).toBe('0');
    });

    it('follows a resize: cut, then fits again', async () => {
        const seen: boolean[] = [];
        render(<SpanTip onlyWhenTruncated onOpenChange={(open) => seen.push(open)} />);
        await settle();
        expect(trigger().hasAttribute('tabindex')).toBe(false);
        size.scroll = 240;
        await resize();
        expect(trigger().getAttribute('tabindex')).toBe('0');
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        size.scroll = 100;
        await resize();
        await settle();
        expect(seen).toEqual([true, false]);
        expect(tip()).toBeNull();
        expect(trigger().hasAttribute('tabindex')).toBe(false);
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
    });

    it('watches only the trigger, and lets go of it on unmount', async () => {
        const view = render(<SpanTip onlyWhenTruncated />);
        await settle();
        const mine = observers.filter((observer) => observer.targets.includes(trigger()));
        expect(mine).toHaveLength(1);
        expect(mine[0]!.targets).toEqual([trigger()]);
        view.unmount();
        expect(mine[0]!.targets).toEqual([]);
    });

    it('keeps one observer under StrictMode', async () => {
        render(
            <StrictMode>
                <SpanTip onlyWhenTruncated />
            </StrictMode>,
        );
        await settle();
        const watching = observers.filter((observer) => observer.targets.includes(trigger()));
        expect(watching).toHaveLength(1);
    });

    it('measures again after the text changes at the same width', async () => {
        size.scroll = 240;
        const view = render(<SpanTip onlyWhenTruncated />);
        await settle();
        expect(trigger().getAttribute('tabindex')).toBe('0');
        size.scroll = 80;
        view.rerender(<SpanTip onlyWhenTruncated text="Bell" />);
        await settle();
        expect(trigger().hasAttribute('tabindex')).toBe(false);
    });

    it("leaves a focusable trigger's tab order alone", async () => {
        size.scroll = 240;
        render(<SpanTip onlyWhenTruncated tag="button" />);
        await settle();
        expect(trigger().hasAttribute('tabindex')).toBe(false);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
    });

    it('keeps a tabIndex the child gives', async () => {
        size.scroll = 240;
        render(<SpanTip onlyWhenTruncated triggerProps={{ tabIndex: -1 }} />);
        await settle();
        expect(trigger().getAttribute('tabindex')).toBe('-1');
    });

    it('stays shut when disabled although cut', async () => {
        size.scroll = 240;
        render(<SpanTip onlyWhenTruncated disabled />);
        await settle();
        hover();
        await settle(600);
        expect(tip()).toBeNull();
    });

    it('is never cut for a trigger it cannot measure', async () => {
        size.scroll = 240;
        render(<Tooltip onlyWhenTruncated defaultOpen trigger="Front wheel" content={LONG} />);
        await settle();
        expect(tip()).toBeNull();
    });

    it('measures at mount without ResizeObserver', async () => {
        vi.stubGlobal('ResizeObserver', undefined);
        size.scroll = 240;
        render(<SpanTip onlyWhenTruncated />);
        await settle();
        expect(observers).toHaveLength(0);
        expect(trigger().getAttribute('tabindex')).toBe('0');
        // The positioning layer needs one to open; the shell measured without it.
        vi.stubGlobal('ResizeObserver', Watcher);
        focus();
        await settle();
        expect(tip()).not.toBeNull();
    });
    it('measures a component trigger by the element it hands its ref', async () => {
        size.scroll = 240;
        render(
            <Tooltip
                onlyWhenTruncated
                trigger={
                    <Button id="trigger" className="truncate">
                        {LONG}
                    </Button>
                }
                content={LONG}
            />,
        );
        await settle();
        focus();
        await settle();
        expect(tip()).not.toBeNull();
    });

    /** A trigger whose text a component inside it owns, so the shell is not rendered again. */
    const inner = { text: 'Bell', listeners: new Set<() => void>() };
    const setInner = (text: string) => {
        inner.text = text;
        inner.listeners.forEach((listener) => listener());
    };
    const subscribe = (listener: () => void) => {
        inner.listeners.add(listener);
        return () => void inner.listeners.delete(listener);
    };
    function Inner() {
        return <>{useSyncExternalStore(subscribe, () => inner.text)}</>;
    }
    function InnerTip({ tag = 'span' }: { tag?: 'span' | 'button' }) {
        const Tag = tag;
        return (
            <Tooltip
                onlyWhenTruncated
                trigger={
                    <Tag id="trigger" className="truncate">
                        <Inner />
                    </Tag>
                }
                content={LONG}
            />
        );
    }

    it('measures again when the pointer enters, for a text changed inside the trigger', async () => {
        inner.text = 'Bell';
        render(<InnerTip />);
        await settle();
        expect(trigger().hasAttribute('tabindex')).toBe(false);
        size.scroll = 240;
        act(() => setInner(LONG));
        await settle();
        act(() => void trigger().dispatchEvent(new MouseEvent('pointerenter')));
        await settle();
        expect(trigger().getAttribute('tabindex')).toBe('0');
        hover();
        await settle(600);
        expect(tip()).not.toBeNull();
    });

    it('measures again when focus arrives, for a text changed inside the trigger', async () => {
        inner.text = 'Bell';
        render(<InnerTip tag="button" />);
        await settle();
        size.scroll = 240;
        act(() => setInner(LONG));
        await settle();
        focus();
        await settle();
        expect(tip()).not.toBeNull();
    });

    it('measures again when the fonts finish loading, and lets go of them on unmount', async () => {
        const fonts = Object.assign(new EventTarget(), { ready: Promise.resolve() });
        const remove = vi.spyOn(fonts, 'removeEventListener');
        Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
        try {
            const view = render(<SpanTip onlyWhenTruncated />);
            await settle();
            expect(trigger().hasAttribute('tabindex')).toBe(false);
            size.scroll = 240;
            act(() => void fonts.dispatchEvent(new Event('loadingdone')));
            await settle();
            expect(trigger().getAttribute('tabindex')).toBe('0');
            view.unmount();
            expect(remove).toHaveBeenCalledWith('loadingdone', expect.any(Function));
        } finally {
            Reflect.deleteProperty(document, 'fonts');
        }
    });

    it('keeps the tab stop when the trigger element is replaced while cut', async () => {
        size.scroll = 240;
        const Keyed = ({ k }: { k: number }) => (
            <Tooltip
                onlyWhenTruncated
                trigger={
                    <span key={k} id="trigger" className="truncate">
                        {LONG}
                    </span>
                }
                content={LONG}
            />
        );
        const view = render(<Keyed k={1} />);
        await settle();
        const first = trigger();
        expect(first.getAttribute('tabindex')).toBe('0');
        view.rerender(<Keyed k={2} />);
        await settle();
        expect(trigger()).not.toBe(first);
        expect(trigger().getAttribute('tabindex')).toBe('0');
    });

    it('does not close an open tooltip when the prop is turned on again over a cut text', async () => {
        size.scroll = 240;
        const seen: boolean[] = [];
        const report = (open: boolean) => seen.push(open);
        const view = render(<SpanTip tag="button" onOpenChange={report} onlyWhenTruncated />);
        await settle();
        focus();
        await settle();
        expect(tip()).not.toBeNull();
        view.rerender(<SpanTip tag="button" onOpenChange={report} />);
        await settle();
        view.rerender(<SpanTip tag="button" onOpenChange={report} onlyWhenTruncated />);
        await settle();
        expect(seen).toEqual([true]);
        expect(tip()).not.toBeNull();
    });
});
