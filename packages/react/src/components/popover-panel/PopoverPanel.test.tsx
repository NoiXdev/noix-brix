import { useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { PopoverPanel } from './PopoverPanel';
import { Tooltip } from '../tooltip';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

// The suite mounts the shell the way a family or a consumer does, with a button in `trigger`
// and content in `panel`, beside a button outside it.

type ShellProps = Omit<Parameters<typeof PopoverPanel>[0], 'trigger' | 'panel'>;

function Harness({
    onOpen,
    ...props
}: ShellProps & { trigger?: ReactNode; onOpen?: (open: boolean) => void }) {
    const [open, setOpen] = useState(Boolean(props.open));
    return (
        <div>
            <PopoverPanel
                {...props}
                open={open}
                onOpenChange={(next) => {
                    onOpen?.(next);
                    setOpen(next);
                }}
                trigger={
                    'trigger' in props ? (
                        props.trigger
                    ) : (
                        <button type="button" id="trigger">
                            Choose a thing
                        </button>
                    )
                }
                panel={
                    <>
                        <div id="grid" tabIndex={0}>
                            grid
                        </div>
                        <button type="button" id="inside">
                            inside
                        </button>
                    </>
                }
            />
            <button type="button" id="after">
                after
            </button>
        </div>
    );
}

const trigger = () => document.getElementById('trigger') as HTMLButtonElement;
const panel = () => document.querySelector<HTMLElement>('[data-slot="popover-panel"]');
const press = (el: Element) => fireEvent.click(el);
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

describe('PopoverPanel', () => {
    it('opens on the trigger, is portalled to the body and closes on Escape', async () => {
        const seen: boolean[] = [];
        const { container } = render(<Harness onOpen={(o) => seen.push(o)} />);
        expect(panel()).toBeNull();

        press(trigger());
        await settle();
        expect(seen).toEqual([true]);
        expect(panel()?.textContent).toContain('grid');
        expect(container.contains(panel())).toBe(false);
        expect(panel()?.closest('body')).toBe(document.body);

        fireEvent.keyDown(panel() as HTMLElement, { key: 'Escape' });
        await settle();
        expect(seen).toEqual([true, false]);
        expect(panel()).toBeNull();
    });

    it('returns focus to the trigger when Escape closes it from inside the panel', async () => {
        render(<Harness />);
        press(trigger());
        await settle();
        const inside = document.getElementById('inside') as HTMLElement;
        act(() => inside.focus());
        expect(document.activeElement).toBe(inside);

        fireEvent.keyDown(inside, { key: 'Escape' });
        await settle();
        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    it('closes on an outside press', async () => {
        const seen: boolean[] = [];
        render(<Harness onOpen={(o) => seen.push(o)} />);
        press(trigger());
        await settle();
        expect(seen).toEqual([true]);

        // The library dismisses on the click that completes the press (it is deferred, so a
        // press that turns into a drag or a scroll does not close the panel).
        const after = document.getElementById('after') as Element;
        fireEvent.pointerDown(after, { pointerType: 'mouse', button: 0 });
        fireEvent.click(after);
        await settle();
        expect(seen).toEqual([true, false]);
        expect(panel()).toBeNull();
    });

    it('ties the trigger to the panel with aria-controls, and drops it when closed', async () => {
        render(<Harness />);
        // Closed: absent, not a dangling reference.
        expect(trigger().hasAttribute('aria-controls')).toBe(false);

        press(trigger());
        await settle();
        const id = trigger().getAttribute('aria-controls');
        expect(id).toBeTruthy();
        expect(document.getElementById(id as string)).toBe(panel());

        press(trigger());
        await settle();
        expect(panel()).toBeNull();
        expect(trigger().hasAttribute('aria-controls')).toBe(false);
    });

    it('adds no tab stop of its own and makes nothing outside inert', async () => {
        render(<Harness />);
        press(trigger());
        await settle();

        // Structure only (jsdom does not move focus on Tab): the panel is a focus target
        // (`-1`), not a stop, and the only stops inside it are the ones the family put there.
        const content = panel() as HTMLElement;
        expect(content.getAttribute('tabindex')).toBe('-1');
        expect(
            [...content.querySelectorAll('*')]
                .filter((el) => el.matches('a[href], button, input, select, textarea, [tabindex]'))
                .map((el) => el.id),
        ).toEqual(['grid', 'inside']);
        expect(
            document.getElementById('after')?.closest('[inert],[aria-hidden="true"]'),
        ).toBeNull();
        expect(document.body.style.pointerEvents).not.toBe('none');
    });

    it('is a non-modal dialog named by its trigger', async () => {
        render(<Harness />);
        press(trigger());
        await settle();

        const content = panel() as HTMLElement;
        expect(content.getAttribute('role')).toBe('dialog');
        expect(content.hasAttribute('aria-modal')).toBe(false);
        expect(content.getAttribute('aria-labelledby')).toBe('trigger');
        expect(content.hasAttribute('aria-label')).toBe(false);
        expect(
            document.getElementById(content.getAttribute('aria-labelledby') as string)?.textContent,
        ).toBe('Choose a thing');
    });

    it('names the panel by a trigger that has no id of its own, with an id the shell gives it', async () => {
        render(
            <Harness
                trigger={
                    <button type="button" data-testid="bare">
                        Bare
                    </button>
                }
            />,
        );
        const bare = document.querySelector('[data-testid="bare"]') as HTMLElement;
        press(bare);
        await settle();
        const id = bare.getAttribute('id');
        expect(id).toBeTruthy();
        expect(panel()?.getAttribute('aria-labelledby')).toBe(id);
    });

    it('takes its layer, look and roles from its own class string', async () => {
        render(<Harness />);
        press(trigger());
        await settle();
        const classes = [...(panel()?.classList ?? [])];
        for (const name of [
            'z-50',
            'bg-popover',
            'text-popover-foreground',
            'border-border',
            'p-2',
        ]) {
            expect(classes).toContain(name);
        }
        expect(classes).toContain('max-h-(--reka-popover-content-available-height)');
        expect(classes).toContain('max-w-(--reka-popover-content-available-width)');
    });

    it("aliases the two custom properties its class string reads onto the library's own", async () => {
        render(<Harness style={{ color: 'red' }} />);
        press(trigger());
        await settle();
        const style = panel()?.style as CSSStyleDeclaration;
        expect(style.getPropertyValue('--reka-popover-content-available-height')).toBe(
            'var(--radix-popover-content-available-height)',
        );
        expect(style.getPropertyValue('--reka-popover-content-available-width')).toBe(
            'var(--radix-popover-content-available-width)',
        );
        // A consumer style is merged in, not swapped for the aliases.
        expect(style.color).toBe('red');
    });

    // Reddened by letting the consumer's string ride in beside the panel's own: both `p-*`
    // classes are then on the element and the stylesheet's order decides which one draws.
    it("takes a consumer's className over its own padding and caps, not beside them", async () => {
        render(<Harness className="max-w-none p-0" />);
        press(trigger());
        await settle();

        const classes = [...(panel()?.classList ?? [])];
        expect(classes).toContain('p-0');
        expect(classes).not.toContain('p-2');
        expect(classes).toContain('max-w-none');
        expect(classes).not.toContain('max-w-(--reka-popover-content-available-width)');
        // What a consumer class does not take away: the roles are the shell's own.
        expect(classes).toContain('bg-popover');
        expect(classes).toContain('text-popover-foreground');
    });

    it('aligns to the start of its trigger, and takes a side and an alignment from the caller', async () => {
        render(<Harness />);
        press(trigger());
        await settle();
        expect(panel()?.getAttribute('data-align')).toBe('start');
        expect(panel()?.getAttribute('data-side')).toBe('bottom');
        cleanup();

        render(<Harness align="end" side="right" />);
        press(trigger());
        await settle();
        expect(panel()?.getAttribute('data-align')).toBe('end');
        expect(panel()?.getAttribute('data-side')).toBe('right');
    });

    it('passes what it does not declare on to the panel, handlers included', async () => {
        const focused: string[] = [];
        render(
            <Harness
                aria-describedby="note"
                data-extra="yes"
                onOpenAutoFocus={(event: Event) => {
                    event.preventDefault();
                    focused.push('mine');
                    document.getElementById('inside')?.focus();
                }}
            />,
        );
        press(trigger());
        await settle();

        expect(panel()?.getAttribute('aria-describedby')).toBe('note');
        expect(panel()?.getAttribute('data-extra')).toBe('yes');
        expect(focused).toEqual(['mine']);
        expect(document.activeElement?.id).toBe('inside');
    });

    it("does not let a consumer overwrite the data-slot or the library's state on the panel", async () => {
        render(
            <Harness
                {...({
                    'data-slot': 'mine',
                    'data-state': 'closed',
                    role: 'region',
                    id: 'mine',
                    'aria-labelledby': 'after',
                } as object)}
            />,
        );
        press(trigger());
        await settle();

        const content = panel() as HTMLElement;
        expect(content.getAttribute('data-slot')).toBe('popover-panel');
        expect(content.getAttribute('data-state')).toBe('open');
        expect(content.getAttribute('role')).toBe('dialog');
        expect(content.getAttribute('aria-labelledby')).toBe('trigger');
        expect(content.id).not.toBe('mine');
        expect(trigger().getAttribute('aria-controls')).toBe(content.id);
    });

    // An optional prop is written `prop={cond ? value : undefined}`, and a key whose value is
    // `undefined` still overrides in a spread: the engine's value must stand.
    it('keeps what the engine writes on the panel when a consumer passes it as undefined', async () => {
        render(
            <Harness
                {...({
                    role: undefined,
                    id: undefined,
                    'data-state': undefined,
                    'aria-labelledby': undefined,
                    'data-side': undefined,
                    'data-align': undefined,
                } as object)}
            />,
        );
        press(trigger());
        await settle();

        const content = panel() as HTMLElement;
        expect(content.getAttribute('role')).toBe('dialog');
        expect(content.getAttribute('data-state')).toBe('open');
        expect(content.getAttribute('aria-labelledby')).toBe('trigger');
        expect(content.id).not.toBe('');
        expect(trigger().getAttribute('aria-controls')).toBe(content.id);
        expect(content.getAttribute('data-side')).toBe('bottom');
        expect(content.getAttribute('data-align')).toBe('start');
    });

    it("does not let a consumer overwrite the panel's side and alignment", async () => {
        render(<Harness {...({ 'data-side': 'top', 'data-align': 'end' } as object)} />);
        press(trigger());
        await settle();
        expect(panel()?.getAttribute('data-side')).toBe('bottom');
        expect(panel()?.getAttribute('data-align')).toBe('start');
    });

    // The engine's focus scope writes `tabindex="-1"` on the panel so that it can take the focus
    // without becoming a stop in the tab sequence; a consumer's must not make it one.
    it('does not let a consumer overwrite the tabindex the engine gives the panel', async () => {
        render(<Harness {...({ tabIndex: 0 } as object)} />);
        press(trigger());
        await settle();
        expect(panel()?.getAttribute('tabindex')).toBe('-1');
    });

    it('does not open while disabled', async () => {
        const seen: boolean[] = [];
        render(<Harness disabled onOpen={(o) => seen.push(o)} />);
        expect(trigger().disabled).toBe(true);
        press(trigger());
        await settle();
        expect(seen).toEqual([]);
        expect(panel()).toBeNull();
    });

    it('stays shut when the open state is driven on while disabled', async () => {
        render(<Harness disabled open />);
        await settle();
        expect(panel()).toBeNull();
    });

    it('keeps its own open state when none is given, and starts open from defaultOpen', async () => {
        const seen: boolean[] = [];
        const { rerender } = render(
            <PopoverPanel
                defaultOpen
                onOpenChange={(o) => seen.push(o)}
                trigger={
                    <button type="button" id="trigger">
                        T
                    </button>
                }
                panel={<p>hello</p>}
            />,
        );
        await settle();
        expect(panel()?.textContent).toBe('hello');
        press(trigger());
        await settle();
        expect(seen).toEqual([false]);
        expect(panel()).toBeNull();
        rerender(
            <PopoverPanel
                defaultOpen
                trigger={
                    <button type="button" id="trigger">
                        T
                    </button>
                }
                panel={<p>hello</p>}
            />,
        );
        press(trigger());
        await settle();
        expect(panel()).not.toBeNull();
    });

    // Review Focus 2. In Vue, and in the library's own `asChild`, the child's attribute wins
    // and a trigger can say it is shut while its panel stands open. Here the shell takes the
    // three names off the child first. Reddened by passing the child through untouched.
    describe("a consumer cannot overwrite the trigger's state attributes", () => {
        const liar = (
            <button
                type="button"
                id="trigger"
                aria-expanded="false"
                aria-controls="nowhere"
                data-state="closed"
            >
                Liar
            </button>
        );

        it('while the panel is closed', () => {
            render(<Harness trigger={liar} />);
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().getAttribute('data-state')).toBe('closed');
            expect(trigger().hasAttribute('aria-controls')).toBe(false);
        });

        it('while the panel is open', async () => {
            render(
                <Harness
                    trigger={
                        <button
                            type="button"
                            id="trigger"
                            aria-expanded="false"
                            aria-controls="nowhere"
                            data-state="closed"
                        >
                            Liar
                        </button>
                    }
                />,
            );
            press(trigger());
            await settle();
            expect(panel()).not.toBeNull();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(trigger().getAttribute('data-state')).toBe('open');
            expect(trigger().getAttribute('aria-controls')).toBe(panel()?.id);
        });

        it('and keeps the rest of what the child passes', async () => {
            const clicks: string[] = [];
            render(
                <Harness
                    trigger={
                        <button
                            type="button"
                            id="trigger"
                            className="mine"
                            aria-label="Open, Things"
                            aria-expanded="false"
                            onClick={() => clicks.push('child')}
                            data-keep="yes"
                        >
                            T
                        </button>
                    }
                />,
            );
            press(trigger());
            await settle();
            expect(clicks).toEqual(['child']);
            expect(trigger().id).toBe('trigger');
            expect(trigger().className).toBe('mine');
            expect(trigger().getAttribute('aria-label')).toBe('Open, Things');
            expect(trigger().getAttribute('data-keep')).toBe('yes');
            expect(panel()).not.toBeNull();
        });

        // The library merges the child's props over its own, so a child's `undefined` would
        // erase what the engine writes: a `type={undefined}` makes the trigger a submit button.
        it('nor erase them, or the type and popup kind, with an undefined', async () => {
            render(
                <Harness
                    trigger={
                        <button
                            data-testid="bare"
                            type={undefined}
                            id={undefined}
                            aria-haspopup={undefined}
                            aria-expanded={undefined}
                            aria-controls={undefined}
                            data-state={undefined}
                            onClick={undefined}
                        >
                            Bare
                        </button>
                    }
                />,
            );
            const bare = () => document.querySelector('[data-testid="bare"]') as HTMLElement;
            expect(bare().getAttribute('type')).toBe('button');
            expect(bare().getAttribute('aria-haspopup')).toBe('dialog');
            expect(bare().getAttribute('aria-expanded')).toBe('false');
            expect(bare().getAttribute('data-state')).toBe('closed');
            expect(bare().id).not.toBe('');
            press(bare());
            await settle();
            expect(bare().getAttribute('aria-expanded')).toBe('true');
            expect(bare().getAttribute('aria-controls')).toBe(panel()?.id);
            expect(panel()?.getAttribute('aria-labelledby')).toBe(bare().id);
        });

        // The trigger is rebuilt, and a child with no key must be rebuilt with none: React turns
        // a `key: null` into the key "null", so a child keyed "null" would pass for the same
        // element and keep the first one's state.
        it('gives a child with no key no key, so it is not the child keyed "null"', () => {
            function Counted(props: Record<string, unknown>) {
                const [count, setCount] = useState(0);
                return (
                    <button
                        {...props}
                        type="button"
                        data-count={count}
                        onDoubleClick={() => setCount((n) => n + 1)}
                    />
                );
            }
            const { rerender } = render(<Harness trigger={<Counted id="trigger" />} />);
            fireEvent.doubleClick(trigger());
            expect(trigger().getAttribute('data-count')).toBe('1');
            rerender(<Harness trigger={<Counted key="null" id="trigger" />} />);
            expect(trigger().getAttribute('data-count')).toBe('0');
        });

        it("and keeps the child's own ref and a disabled it sets itself", () => {
            const ref = { current: null as HTMLButtonElement | null };
            render(
                <Harness
                    trigger={
                        <button type="button" id="trigger" ref={ref} disabled>
                            T
                        </button>
                    }
                />,
            );
            expect(ref.current).toBe(trigger());
            expect(trigger().disabled).toBe(true);
        });
    });

    it("runs a consumer handler on the trigger first and the shell's own after it", async () => {
        const order: string[] = [];
        render(
            <Harness
                onOpen={() => order.push('shell')}
                trigger={
                    <button type="button" id="trigger" onClick={() => order.push('child')}>
                        T
                    </button>
                }
            />,
        );
        press(trigger());
        await settle();
        expect(order).toEqual(['child', 'shell']);
        expect(panel()).not.toBeNull();
    });

    // The library's own contract (ADR 0023, and the ruling on the seven Radix families): a
    // consumer handler that prevents the default keeps the part's own handler from running.
    it("lets a child's onClick that prevents the default veto the opening", async () => {
        render(
            <Harness
                trigger={
                    <button type="button" id="trigger" onClick={(event) => event.preventDefault()}>
                        T
                    </button>
                }
            />,
        );
        press(trigger());
        await settle();
        expect(panel()).toBeNull();
    });

    it("lets a consumer handler on the panel veto the shell's own dismissal", async () => {
        render(<Harness onEscapeKeyDown={(event: KeyboardEvent) => event.preventDefault()} />);
        press(trigger());
        await settle();
        fireEvent.keyDown(panel() as HTMLElement, { key: 'Escape' });
        await settle();
        expect(panel()).not.toBeNull();
    });

    describe('a trigger that is not a single element', () => {
        it.each([
            ['a string', 'plain text'],
            ['null', null],
            [
                'a fragment',
                <>
                    <button type="button" id="a">
                        A
                    </button>
                </>,
            ],
        ])('renders %s without crashing and wires nothing', async (_name, node) => {
            const seen: boolean[] = [];
            const { container } = render(<Harness trigger={node} onOpen={(o) => seen.push(o)} />);
            if (typeof node === 'string') expect(container.textContent).toContain(node);
            expect(container.querySelector('[aria-expanded]')).toBeNull();
            expect(container.querySelector('[data-state]')).toBeNull();
            const a = document.getElementById('a');
            if (a) press(a);
            await settle();
            expect(seen).toEqual([]);
            expect(panel()).toBeNull();
        });

        it('still shows the panel when the open state says so', async () => {
            render(<Harness trigger="plain text" open />);
            await settle();
            expect(panel()?.textContent).toContain('grid');
            expect(panel()?.hasAttribute('aria-labelledby')).toBe(false);
        });
    });

    it('positions the panel against the trigger it is given, four pixels below its start edge', async () => {
        // Red if the shell anchored to anything but the element in its `trigger`: the wrapper's
        // offset follows the rect of the consumer's own button. jsdom has no layout, so the
        // rect is given; the panel's own size stays zero, which keeps the sum plain. The second
        // row is the `sideOffset` prop, the only one of the three whose effect is a number.
        const rect = {
            x: 120,
            y: 40,
            left: 120,
            top: 40,
            right: 220,
            bottom: 70,
            width: 100,
            height: 30,
            toJSON: () => ({}),
        } as DOMRect;
        class Observer {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
        vi.stubGlobal('IntersectionObserver', Observer);
        vi.stubGlobal('ResizeObserver', Observer);
        // jsdom's viewport is 0 by 0, which makes the panel flip above the trigger.
        vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024);
        vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(768);
        const original = HTMLElement.prototype.getBoundingClientRect;
        HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
            return this.id === 'trigger' ? rect : original.call(this);
        };
        try {
            for (const [props, y] of [
                [{}, 74],
                [{ sideOffset: 12 }, 82],
            ] as const) {
                render(<Harness {...props} />);
                press(trigger());
                await settle();
                await waitFor(() => {
                    const wrapper = panel()?.parentElement as HTMLElement;
                    expect(wrapper.hasAttribute('data-radix-popper-content-wrapper')).toBe(true);
                    expect(wrapper.style.transform, `side offset ${y - 70}`).toBe(
                        `translate(120px, ${y}px)`,
                    );
                });
                cleanup();
                document.body.innerHTML = '';
            }
        } finally {
            HTMLElement.prototype.getBoundingClientRect = original;
        }
    });
});

// ADR 0024: the panel is portalled to the end of `body`, and React would hand its events to
// every component above the shell all the same. The shell stops them at the panel, as the Vue
// shell's teleported panel is outside those elements for its listeners too.
describe('PopoverPanel, events from inside the open panel', () => {
    function Wrapped({
        outer,
        shell = {},
    }: {
        outer: Record<string, unknown>;
        shell?: Partial<ShellProps>;
    }) {
        return (
            <div data-testid="wrapper" {...outer}>
                <PopoverPanel
                    {...shell}
                    trigger={
                        <button type="button" id="trigger">
                            Choose a thing
                        </button>
                    }
                    panel={
                        <button type="button" id="inside">
                            inside
                        </button>
                    }
                />
            </div>
        );
    }

    it('reach no React ancestor outside the portal', async () => {
        const outer = {
            onClick: vi.fn(),
            onKeyDown: vi.fn(),
            onPointerDown: vi.fn(),
            onFocus: vi.fn(),
        };
        render(<Wrapped outer={outer} />);
        press(trigger());
        await settle();
        // The trigger is not portalled: its own press reaches the wrapper as before.
        expect(outer.onClick).toHaveBeenCalledTimes(1);
        outer.onFocus.mockClear();

        const inside = document.getElementById('inside')!;
        fireEvent.pointerDown(inside, { button: 0, pointerType: 'mouse' });
        fireEvent.click(inside);
        fireEvent.keyDown(inside, { key: 'a' });
        inside.focus();
        expect(outer.onClick).toHaveBeenCalledTimes(1);
        expect(outer.onKeyDown).not.toHaveBeenCalled();
        expect(outer.onPointerDown).not.toHaveBeenCalled();
        expect(outer.onFocus).not.toHaveBeenCalled();
    });

    it('still reach a handler given to the panel itself', async () => {
        const onClick = vi.fn();
        const onKeyDown = vi.fn();
        render(<Wrapped outer={{}} shell={{ onClick, onKeyDown }} />);
        press(trigger());
        await settle();
        const inside = document.getElementById('inside')!;
        fireEvent.click(inside);
        fireEvent.keyDown(inside, { key: 'a' });
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(onKeyDown).toHaveBeenCalledTimes(1);
        expect(onKeyDown.mock.calls[0]?.[0].key).toBe('a');
    });

    it('keep a copy, a legacy key press and an animation end from an ancestor, not from the panel', async () => {
        const outer = { onCopy: vi.fn(), onKeyPress: vi.fn(), onAnimationEnd: vi.fn() };
        const own = { onCopy: vi.fn(), onKeyPress: vi.fn(), onAnimationEnd: vi.fn() };
        // The engine's presence logic hears `animationend` natively on the panel, which the
        // boundary leaves alone, and reads it through `CSS.escape`, which jsdom lacks.
        const escape = vi.fn((name: string) => name);
        vi.stubGlobal('CSS', { escape });
        render(<Wrapped outer={outer} shell={own} />);
        press(trigger());
        await settle();
        const inside = document.getElementById('inside')!;
        fireEvent.copy(inside);
        fireEvent.keyPress(inside, { key: 'a', charCode: 97 });
        fireEvent.animationEnd(panel()!);
        expect(outer.onCopy).not.toHaveBeenCalled();
        expect(outer.onKeyPress).not.toHaveBeenCalled();
        expect(outer.onAnimationEnd).not.toHaveBeenCalled();
        expect(own.onCopy).toHaveBeenCalledTimes(1);
        expect(own.onKeyPress).toHaveBeenCalledTimes(1);
        expect(own.onAnimationEnd).toHaveBeenCalledTimes(1);
        expect(escape).toHaveBeenCalled();
        expect(panel()).not.toBeNull();
    });

    it('still closes on a press outside after a press inside', async () => {
        const outsideEl = document.createElement('button');
        document.body.appendChild(outsideEl);
        render(<Wrapped outer={{}} />);
        press(trigger());
        await settle();
        const inside = document.getElementById('inside')!;
        fireEvent.pointerDown(inside, { button: 0, pointerType: 'mouse' });
        fireEvent.click(inside, { button: 0 });
        await settle();
        expect(panel()).not.toBeNull();
        fireEvent.pointerDown(outsideEl, { button: 0, pointerType: 'mouse' });
        fireEvent.click(outsideEl, { button: 0 });
        await settle();
        expect(panel()).toBeNull();
    });
});

describe('PopoverPanel types', () => {
    it('takes none of the keys the engine writes and the shell removes', () => {
        const written: Partial<ComponentProps<typeof PopoverPanel>>[] = [
            { lang: 'en' },
            // @ts-expect-error — the engine writes the panel's `id`, which the trigger names
            { id: 'filters' },
            // @ts-expect-error — the engine writes the panel's `tabIndex`
            { tabIndex: 0 },
            // @ts-expect-error — the engine names the panel by its trigger
            { 'aria-labelledby': 'filters-trigger' },
            // @ts-expect-error — the engine writes `role="dialog"` on the panel
            { role: 'region' },
        ];
        expect(written).toHaveLength(5);
    });
});

/**
 * Issue 178: a container of the application's own that closes on a `document` keydown and skips a
 * cancelled key. The engine claims Escape from the document's capture phase, ahead of any bubble
 * listener, so the React shell needs no claim of its own; this holds that it stays so.
 */
describe('an Escape inside the open panel, under a container that listens on the document', () => {
    let containerClosed = 0;
    const container = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
    };
    const inside = () => document.getElementById('inside') as HTMLButtonElement;
    const escape = (from: Element) => {
        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        act(() => void from.dispatchEvent(event));
        return event;
    };

    // A held key's hold ends on its keyup: released here, so a failed case cannot leak one.
    afterEach(() => {
        document.removeEventListener('keydown', container);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
    });

    async function openShell(props: ShellProps = {}) {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        render(<Harness {...props} />);
        press(trigger());
        await settle();
        act(() => inside().focus());
    }

    it('is claimed and closes the panel alone, with focus back on the trigger', async () => {
        await openShell();
        const event = escape(inside());
        await waitFor(() => expect(panel()).toBeNull());
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(document.activeElement).toBe(trigger());
    });

    it("keeps the panel open when the consumer's onEscapeKeyDown cancels the key", async () => {
        await openShell({ onEscapeKeyDown: (event) => event.preventDefault() });
        escape(inside());
        await settle();
        expect(panel()).not.toBeNull();
        expect(containerClosed).toBe(0);
    });

    it('swallows the repeats of a held Escape that closed it, until the key is up', async () => {
        await openShell();
        escape(inside());
        await waitFor(() => expect(panel()).toBeNull());
        const repeat = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
            repeat: true,
        });
        act(() => void trigger().dispatchEvent(repeat));
        expect(repeat.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
        const fresh = escape(trigger());
        expect(fresh.defaultPrevented).toBe(false);
        expect(containerClosed).toBe(1);
    });

    /**
     * Two layers above the panel: a tooltip on a control in it, portalled to the body, and a
     * second panel drawn in place inside it. Each is the topmost layer and takes the Escape alone.
     */
    function Nested({ tip, inner }: { tip: boolean; inner: boolean }) {
        const [outer, setOuter] = useState(true);
        const [tipOpen, setTipOpen] = useState(false);
        const [innerOpen, setInnerOpen] = useState(false);
        // Opened after the panel, as a person opens them: the engine stacks layers in that order.
        const [asked, setAsked] = useState({ tip: false, inner: false });
        if (asked.tip !== tip || asked.inner !== inner) {
            setAsked({ tip, inner });
            if (asked.tip !== tip) setTipOpen(tip);
            if (asked.inner !== inner) setInnerOpen(inner);
        }
        return (
            <PopoverPanel
                open={outer}
                onOpenChange={setOuter}
                data-testid="outer-panel"
                trigger={
                    <button type="button" id="trigger">
                        Open
                    </button>
                }
                panel={
                    <>
                        <Tooltip
                            open={tipOpen}
                            onOpenChange={setTipOpen}
                            trigger={
                                <button type="button" id="tipped">
                                    Brakes
                                </button>
                            }
                            content="Adjust the brakes"
                        />
                        <PopoverPanel
                            open={innerOpen}
                            onOpenChange={setInnerOpen}
                            portalTarget={null}
                            trigger={
                                <button type="button" id="inner-trigger">
                                    More
                                </button>
                            }
                            panel={
                                <button type="button" id="deep">
                                    Deep
                                </button>
                            }
                        />
                    </>
                }
            />
        );
    }
    const outerPanel = () => document.querySelector('[data-testid="outer-panel"]');

    it('leaves the Escape to a tooltip portalled from a control inside it', async () => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        const view = render(<Nested tip={false} inner={false} />);
        await settle();
        view.rerender(<Nested tip inner={false} />);
        await settle();
        const tooltip = document.querySelector('[data-slot="tooltip"]');
        expect(tooltip).not.toBeNull();
        expect(outerPanel()?.contains(tooltip)).toBe(false);
        act(() => document.getElementById('tipped')!.focus());

        escape(document.getElementById('tipped')!);
        await settle();
        expect(document.querySelector('[data-slot="tooltip"]')).toBeNull();
        expect(outerPanel()).not.toBeNull();
    });

    it('leaves the Escape to a layer drawn in place inside it', async () => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        const view = render(<Nested tip={false} inner={false} />);
        await settle();
        view.rerender(<Nested tip={false} inner />);
        await settle();
        const deep = document.getElementById('deep')!;
        expect(outerPanel()?.contains(deep)).toBe(true);
        act(() => deep.focus());

        const event = escape(deep);
        await settle();
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(document.getElementById('deep')).toBeNull();
        expect(outerPanel()).not.toBeNull();
    });

    it('leaves Escape to the container while the panel is shut', () => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        render(<Harness />);
        const event = escape(trigger());
        expect(event.defaultPrevented).toBe(false);
        expect(containerClosed).toBe(1);
    });
});
