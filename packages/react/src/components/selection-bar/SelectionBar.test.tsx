import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    ConfirmDialog,
    Dialog,
    LinkDoorProvider,
    SelectionBar,
    UiLabelsProvider,
    type RowMenuAction,
    type SelectionBarProps,
} from '../../index';
import { installDomShims } from '../../test/dom';

installDomShims();

/** The bar's laid-out width, and every button's: jsdom lays nothing out. */
let barWidth = 0;
let buttonWidth = 100;
let phone = false;
const observers = new Set<() => void>();

beforeEach(() => {
    barWidth = 0;
    buttonWidth = 100;
    phone = false;
    observers.clear();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return this.dataset.slot === 'selection-bar-group' ? barWidth : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return this.dataset.slot === 'selection-bar-lead' && barWidth > 0 ? 200 : 0;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const width = this.tagName === 'BUTTON' || this.tagName === 'A' ? buttonWidth : 0;
        return new DOMRect(0, 0, width, 20);
    });
    vi.stubGlobal(
        'ResizeObserver',
        class {
            private readonly run: () => void;
            constructor(run: () => void) {
                this.run = run;
            }
            observe(target: HTMLElement): void {
                if (target.dataset.slot === 'selection-bar-group') observers.add(this.run);
            }
            unobserve(): void {}
            disconnect(): void {
                observers.delete(this.run);
            }
        },
    );
    vi.stubGlobal('matchMedia', (query: string) => ({
        matches: phone && query === '(max-width: 639px)',
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
    }));
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
async function resize(width: number): Promise<void> {
    barWidth = width;
    act(() => observers.forEach((run) => run()));
    await settle();
}
const Glyph = () => <svg data-testid="glyph" />;
const names = ['Share', 'Move', 'Print', 'Archive', 'Delete'];
const five = (handler = vi.fn()): RowMenuAction[] =>
    names.map((label) => ({ label, handler, testid: label.toLowerCase(), icon: Glyph }));

const group = () => screen.queryByRole('group', { name: 'Selection' });
const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const drawn = () =>
    [...document.querySelectorAll('[data-bar-action]')].map(
        (button) => button.getAttribute('aria-label') ?? button.textContent,
    );
const rows = () =>
    [...document.querySelectorAll('[role="menuitem"]')].map((row) => row.textContent);
async function openMore(): Promise<void> {
    fireEvent.pointerDown(byId('selection-bar-more'), { button: 0, pointerType: 'mouse' });
    await settle();
}

/** A list beside the bar, the way a caller composes the two. */
function Page({
    actions = [],
    start = 3,
    ...props
}: Partial<SelectionBarProps> & { start?: number; actions?: RowMenuAction[] }) {
    const [count, setCount] = useState(start);
    const list = useRef<HTMLDivElement>(null);
    return (
        <>
            <SelectionBar
                count={count}
                total={214}
                actions={[
                    ...actions,
                    { label: 'Delete', testid: 'delete', danger: true, handler: () => setCount(0) },
                ]}
                returnFocus={list}
                onClear={() => setCount(0)}
                {...props}
            >
                <button data-testid="tool" onClick={() => setCount(5)}>
                    Select five
                </button>
            </SelectionBar>
            <div ref={list}>
                <button tabIndex={-1}>Box</button>
                <div data-testid="stop" tabIndex={0} />
            </div>
        </>
    );
}

describe('SelectionBar', () => {
    it('stands in the place of the toolbar, which stays mounted and cannot be reached', () => {
        const { container, rerender } = render(
            <SelectionBar count={0} onClear={() => {}}>
                <input data-testid="term" defaultValue="rim" />
            </SelectionBar>,
        );
        const toolbar = container.querySelector<HTMLElement>(
            '[data-slot="selection-bar-toolbar"]',
        )!;
        const field = byId('term');
        expect(group()).toBeNull();
        expect(toolbar.hasAttribute('inert')).toBe(false);

        rerender(
            <SelectionBar count={3} total={1214} onClear={() => {}}>
                <input data-testid="term" defaultValue="rim" />
            </SelectionBar>,
        );
        expect(group()!.textContent).toContain('Selected: 3 of 1,214');
        expect(byId('term')).toBe(field);
        expect(toolbar.hasAttribute('inert')).toBe(true);
        expect(toolbar.classList).toContain('invisible');
        // One grid cell for both, each at least 44px high, so nothing moves.
        for (const part of [toolbar, group()!]) {
            for (const name of ['col-start-1', 'row-start-1', 'min-h-11']) {
                expect(part.classList).toContain(name);
            }
        }
    });

    it('puts the ref, the class and every other prop on the root, which is always there', () => {
        const ref = { current: null as HTMLDivElement | null };
        render(<SelectionBar ref={ref} id="bar" className="mt-4" count={0} onClear={() => {}} />);
        expect(ref.current!.id).toBe('bar');
        expect(ref.current!.className).toBe('relative grid grid-cols-[minmax(0,1fr)] mt-4');
        expect(ref.current!.querySelector('[data-slot="selection-bar-toolbar"]')).toBeNull();
    });

    it('counts alone without a total, and takes its words from the label contract', () => {
        render(
            <UiLabelsProvider
                labels={{ selectionBarCount: '{count} picked', selectionBarLabel: 'Picked' }}
            >
                <SelectionBar count={3} onClear={() => {}} onSelectAll={() => {}} />
            </UiLabelsProvider>,
        );
        const bar = screen.getByRole('group', { name: 'Picked' });
        expect(bar.textContent).toContain('3 picked');
        expect(byId('selection-bar-select-all').textContent).toBe('Select all');
    });

    it('offers "Select all" only while it is given and not everything is chosen', () => {
        const all = vi.fn();
        const { rerender } = render(<SelectionBar count={3} total={9} onClear={() => {}} />);
        expect(byId('selection-bar-select-all')).toBeNull();
        rerender(<SelectionBar count={3} total={9} onClear={() => {}} onSelectAll={all} />);
        expect(byId('selection-bar-select-all').textContent).toBe('Select all 9');
        fireEvent.click(byId('selection-bar-select-all'));
        expect(all).toHaveBeenCalledOnce();
        rerender(<SelectionBar count={9} total={9} onClear={() => {}} onSelectAll={all} />);
        expect(byId('selection-bar-select-all')).toBeNull();
    });

    describe('what fits', () => {
        it('draws every action while they fit, and no menu button', async () => {
            barWidth = 1000;
            render(<SelectionBar count={3} actions={five()} onClear={() => {}} />);
            await settle();
            expect(drawn()).toEqual(names);
            expect(byId('selection-bar-more')).toBeNull();
        });

        it('folds the last ones first, in the order of the caller, and unfolds again', async () => {
            barWidth = 1000;
            render(<SelectionBar count={3} actions={five()} onClear={() => {}} />);
            await settle();
            // 600 - 200 - 8 = 392: the menu button and two more, with their gaps.
            await resize(600);
            expect(drawn()).toEqual(['Share', 'Move']);
            await openMore();
            expect(rows()).toEqual(['Print', 'Archive', 'Delete']);
            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
            await settle();
            await resize(320);
            expect(drawn()).toEqual([]);
            await resize(1000);
            expect(drawn()).toEqual(names);
        });

        it('measures again when a label grows', async () => {
            barWidth = 900;
            const { rerender } = render(
                <SelectionBar count={3} actions={five()} onClear={() => {}} />,
            );
            await settle();
            expect(drawn()).toHaveLength(5);
            buttonWidth = 200;
            rerender(
                <SelectionBar
                    count={3}
                    actions={five().map((action) => ({ ...action, label: `${action.label} now` }))}
                    onClear={() => {}}
                />,
            );
            await settle();
            expect(drawn()).toEqual(['Share now', 'Move now']);
        });

        it('makes Clear a glyph and "Select all" the first row of the menu when narrow', async () => {
            barWidth = 700;
            const all = vi.fn();
            render(
                <SelectionBar
                    count={3}
                    total={214}
                    actions={five().slice(0, 2)}
                    onClear={() => {}}
                    onSelectAll={all}
                />,
            );
            await settle();
            expect(byId('selection-bar-clear').textContent).toBe('');
            expect(screen.getByRole('button', { name: 'Clear selection' })).toBe(
                byId('selection-bar-clear'),
            );
            expect(byId('selection-bar-select-all')).toBeNull();
            expect(drawn()).toEqual(['Share', 'Move']);
            await openMore();
            expect(rows()).toEqual(['Select all 214']);
            fireEvent.click(byId('selection-bar-select-all'));
            expect(all).toHaveBeenCalledOnce();
        });

        it('stands still while its menu is open', async () => {
            barWidth = 600;
            render(<SelectionBar count={3} actions={five()} onClear={() => {}} />);
            await settle();
            await openMore();
            await resize(1000);
            expect(drawn()).toEqual(['Share', 'Move']);
            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
            await settle();
            expect(drawn()).toEqual(names);
        });

        it('hands the focus of an action that folds to "More actions"', async () => {
            barWidth = 1000;
            render(<SelectionBar count={3} actions={five()} onClear={() => {}} />);
            await settle();
            byId('archive').focus();
            await resize(600);
            expect(document.activeElement).toBe(byId('selection-bar-more'));
        });

        it('leaves one bar under StrictMode', async () => {
            barWidth = 600;
            render(
                <StrictMode>
                    <SelectionBar count={3} actions={five()} onClear={() => {}} />
                </StrictMode>,
            );
            await settle();
            expect(drawn()).toEqual(['Share', 'Move']);
        });
    });

    describe('the actions', () => {
        it('draws a danger, a link, a dead link and a submenu', async () => {
            const child = vi.fn();
            render(
                <LinkDoorProvider door={{ component: 'a', prop: 'href' }}>
                    <SelectionBar
                        count={3}
                        onClear={() => {}}
                        actions={[
                            { label: 'Delete', testid: 'delete', danger: true, handler: () => {} },
                            { label: 'Open', testid: 'open', href: '/jobs/7' },
                            { label: 'Bad', testid: 'bad', href: 'javascript:alert(1)' },
                            {
                                label: 'Move',
                                testid: 'move',
                                children: [{ label: 'Shelf A', testid: 'a', handler: child }],
                            },
                        ]}
                    />
                </LinkDoorProvider>,
            );
            await settle();
            expect(byId('delete').dataset.variant).toBe('destructive');
            expect(byId('open').tagName).toBe('A');
            expect(byId('open').getAttribute('href')).toBe('/jobs/7');
            expect(byId('bad').tagName).toBe('BUTTON');
            expect(byId('bad').hasAttribute('disabled')).toBe(true);
            expect(byId('move').getAttribute('aria-haspopup')).toBe('menu');
            fireEvent.pointerDown(byId('move'), { button: 0, pointerType: 'mouse' });
            await settle();
            fireEvent.click(byId('a'));
            await settle();
            expect(child).toHaveBeenCalledOnce();
            expect(document.activeElement).toBe(byId('move'));
        });

        it('hands a routed press to onNavigate', () => {
            const go = vi.fn((_to: string, event: { preventDefault: () => void }) =>
                event.preventDefault(),
            );
            render(
                <SelectionBar
                    count={3}
                    onClear={() => {}}
                    onNavigate={go}
                    actions={[{ label: 'Open', testid: 'open', href: '/jobs/7' }]}
                />,
            );
            fireEvent.click(byId('open'));
            expect(go.mock.calls[0]![0]).toBe('/jobs/7');
        });

        it('keeps a disabled action with a reason in reach, and refuses it', () => {
            const handler = vi.fn();
            render(
                <SelectionBar
                    count={3}
                    onClear={() => {}}
                    actions={[
                        { label: 'Move', testid: 'move', disabled: true, hint: 'Signed', handler },
                        { label: 'Print', testid: 'print', disabled: true, handler },
                    ]}
                />,
            );
            expect(byId('move').getAttribute('aria-disabled')).toBe('true');
            expect(byId('move').hasAttribute('disabled')).toBe(false);
            expect(screen.getByRole('button', { name: 'Move', description: 'Signed' })).toBe(
                byId('move'),
            );
            fireEvent.click(byId('move'));
            expect(handler).not.toHaveBeenCalled();
            expect(byId('print').hasAttribute('disabled')).toBe(true);
        });

        it('keeps a busy action focused at full strength and refuses it, folded as well', async () => {
            const handler = vi.fn();
            const busy: RowMenuAction[] = [
                { label: 'Share', testid: 'share', busy: true, handler },
                { label: 'Print', testid: 'print', disabled: true, hint: 'No paper', handler },
            ];
            barWidth = 1000;
            render(<SelectionBar count={3} onClear={() => {}} actions={busy} />);
            await settle();
            byId('share').focus();
            fireEvent.click(byId('share'));
            expect(handler).not.toHaveBeenCalled();
            expect(byId('share').getAttribute('aria-busy')).toBe('true');
            expect(byId('share').hasAttribute('disabled')).toBe(false);
            expect(document.activeElement).toBe(byId('share'));
            expect(byId('share').querySelector('[data-slot="spinner"]')).not.toBeNull();

            await resize(310);
            expect(drawn()).toEqual([]);
            const more = byId('selection-bar-more');
            expect(more.querySelector('[data-slot="spinner"]')).not.toBeNull();
            await openMore();
            expect(byId('share').querySelector('[data-slot="spinner"]')).not.toBeNull();
            expect(byId('share').getAttribute('aria-disabled')).toBe('true');
            // The reason is the row's second line.
            expect(byId('print').firstElementChild!.className).toBe('flex flex-col');
            fireEvent.click(byId('share'));
            await settle();
            expect(handler).not.toHaveBeenCalled();
            expect(rows()).toHaveLength(2);
        });
    });

    describe('focus', () => {
        it('never takes it when it appears', () => {
            render(<Page start={0} />);
            byId('stop').focus();
            fireEvent.click(byId('tool'));
            expect(group()).not.toBeNull();
            expect(document.activeElement).toBe(byId('stop'));
        });

        it('takes it from a toolbar control it covers', () => {
            render(<Page start={0} />);
            byId('tool').focus();
            fireEvent.click(byId('tool'));
            expect(document.activeElement).toBe(byId('selection-bar-clear'));
        });

        it('goes to the collection with Clear, and with an action that empties it', async () => {
            const { unmount } = render(<Page />);
            byId('selection-bar-clear').focus();
            fireEvent.click(byId('selection-bar-clear'));
            expect(group()).toBeNull();
            expect(document.activeElement).toBe(byId('stop'));
            unmount();

            render(<Page />);
            byId('delete').focus();
            fireEvent.click(byId('delete'));
            await settle();
            expect(document.activeElement).toBe(byId('stop'));
        });

        it('goes to the collection when a folded action empties it', async () => {
            barWidth = 290;
            render(<Page />);
            await settle();
            await openMore();
            fireEvent.click(byId('delete'));
            await settle();
            expect(group()).toBeNull();
            expect(document.activeElement).toBe(byId('stop'));
        });

        it('stays where it is when the bar leaves without it', () => {
            render(
                <>
                    <Page />
                    <input data-testid="elsewhere" />
                </>,
            );
            byId('elsewhere').focus();
            fireEvent.click(byId('delete'));
            expect(group()).toBeNull();
            expect(document.activeElement).toBe(byId('elsewhere'));
        });

        it('goes to the collection from a dialog whose confirmation empties it', async () => {
            function Confirmed() {
                const [count, setCount] = useState(3);
                const [open, setOpen] = useState(false);
                const list = useRef<HTMLDivElement>(null);
                return (
                    <>
                        <SelectionBar
                            count={count}
                            returnFocus={list}
                            onClear={() => setCount(0)}
                            actions={[
                                { label: 'Delete', testid: 'delete', handler: () => setOpen(true) },
                            ]}
                        />
                        <ConfirmDialog
                            open={open}
                            onOpenChange={setOpen}
                            title="Delete three jobs?"
                            confirmLabel="Delete them"
                            onConfirm={() => {
                                setCount(0);
                                setOpen(false);
                            }}
                        />
                        <div ref={list} data-testid="stop" tabIndex={0} />
                    </>
                );
            }
            render(<Confirmed />);
            byId('delete').focus();
            fireEvent.click(byId('delete'));
            await settle();
            fireEvent.click(screen.getByRole('button', { name: 'Delete them' }));
            await settle();
            expect(group()).toBeNull();
            expect(document.activeElement).toBe(byId('stop'));
        });
    });

    it('clears on Escape inside it, once, and leaves the dialog around it open', async () => {
        const clear = vi.fn();
        const close = vi.fn();
        render(
            <Dialog open onOpenChange={close} title="Parts">
                <SelectionBar count={3} onClear={clear} />
            </Dialog>,
        );
        await settle();
        byId('selection-bar-clear').focus();
        fireEvent.keyDown(byId('selection-bar-clear'), { key: 'Escape' });
        fireEvent.keyDown(byId('selection-bar-clear'), { key: 'Escape', repeat: true });
        expect(clear).toHaveBeenCalledOnce();
        expect(close).not.toHaveBeenCalled();
    });

    it('leaves Escape to an open tooltip', () => {
        const clear = vi.fn();
        render(<SelectionBar count={3} onClear={clear} />);
        const tip = document.createElement('div');
        tip.dataset.slot = 'tooltip';
        document.body.append(tip);
        fireEvent.keyDown(byId('selection-bar-clear'), { key: 'Escape' });
        expect(clear).not.toHaveBeenCalled();
        tip.remove();
        fireEvent.keyDown(byId('selection-bar-clear'), { key: 'Escape' });
        expect(clear).toHaveBeenCalledOnce();
    });

    it('says the count after half a second, not for a new total, and nothing after Clear', () => {
        vi.useFakeTimers();
        const bar = (count: number, total: number) => (
            <SelectionBar count={count} total={total} onClear={() => {}} />
        );
        const { rerender } = render(bar(0, 9));
        const status = screen.getByRole('status');
        const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
        rerender(bar(1, 9));
        wait(300);
        rerender(bar(2, 9));
        wait(499);
        expect(status.textContent).toBe('');
        wait(1);
        expect(status.textContent).toBe('Selected: 2 of 9');
        rerender(bar(2, 60));
        wait(1000);
        expect(status.textContent).toBe('Selected: 2 of 9');
        rerender(bar(0, 60));
        wait(500);
        expect(status.textContent).toBe('');
    });

    describe('on a phone', () => {
        it('stands at the foot of the window in one line, and leaves the toolbar alone', async () => {
            phone = true;
            const { container } = render(
                <SelectionBar
                    count={12}
                    total={214}
                    actions={[{ label: 'Rename', handler: () => {} }, ...five()]}
                    onClear={() => {}}
                    onSelectAll={() => {}}
                >
                    <button>New job</button>
                </SelectionBar>,
            );
            await settle();
            const bar = group()!;
            for (const name of ['fixed', 'bottom-0', 'z-30', 'bg-card']) {
                expect(bar.classList).toContain(name);
            }
            expect(
                container
                    .querySelector('[data-slot="selection-bar-toolbar"]')!
                    .hasAttribute('inert'),
            ).toBe(false);
            expect(
                bar.querySelector('[data-slot="selection-bar-selection-count"]')!.textContent,
            ).toBe('Selected: 12');
            expect(byId('selection-bar-clear').textContent).toBe('');
            // The first two with a glyph; the one without is in the menu, "Select all" first.
            expect(drawn()).toEqual(['', '']);
            expect(screen.getByRole('button', { name: 'Share' })).toBe(byId('share'));
            expect(screen.getByRole('button', { name: 'Move' })).toBe(byId('move'));
            await openMore();
            expect(rows()).toEqual(['Select all 214', 'Rename', 'Print', 'Archive', 'Delete']);
        });

        it('stays in the place of the toolbar with dockBelow false', () => {
            phone = true;
            render(<SelectionBar count={3} dockBelow={false} onClear={() => {}} />);
            expect(group()!.classList).not.toContain('fixed');
        });

        it('stands above a tab bar', () => {
            phone = true;
            const tabs = document.createElement('nav');
            tabs.dataset.slot = 'nav-tab-bar';
            tabs.getBoundingClientRect = () => new DOMRect(0, window.innerHeight - 64, 375, 64);
            document.body.append(tabs);
            render(<SelectionBar count={3} onClear={() => {}} />);
            expect(group()!.style.bottom).toBe('64px');
            expect(group()!.style.paddingBottom).toBe('0.75rem');
        });
    });
});
