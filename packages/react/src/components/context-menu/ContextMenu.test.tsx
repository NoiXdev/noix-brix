import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { ContextMenu, Dialog, PopoverPanel, type RowMenuAction } from '../../index';
import * as family from './index';

installDomShims();

afterEach(() => {
    cleanup();
    // Ends a key's held `contextmenu` (core's holdKeyContextmenu), which outlives its test.
    document.dispatchEvent(new Event('pointerdown'));
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
    vi.restoreAllMocks();
});

const rename = vi.fn();
const actions = (): RowMenuAction[] => [
    { label: 'Rename', handler: rename, testid: 'rename' },
    { label: 'Duplicate', handler: vi.fn() },
    { label: 'Remove', handler: vi.fn(), danger: true, testid: 'remove' },
];

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const card = (testid = 'card'): HTMLElement =>
    document.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!;
const panels = (): NodeListOf<HTMLElement> => document.querySelectorAll('[role="menu"]');
const labels = (): string[] =>
    [...document.querySelectorAll('[role="menuitem"]')].map((row) => row.textContent ?? '');

const contextOn = (target: Element, clientX = 60, clientY = 40): boolean =>
    fireEvent.contextMenu(target, { clientX, clientY });
const keyOn = (target: Element, init: KeyboardEventInit): boolean =>
    fireEvent.keyDown(target, init);

/** The cursor anchor the panel is placed against sits at the point it was opened at. */
const landedX = (): number =>
    parseFloat(
        document.body.querySelector<HTMLElement>('span[aria-haspopup="menu"]')?.style.left ?? '',
    );

function boxAt(el: HTMLElement, left: number, top: number): void {
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
        x: left,
        y: top,
        left,
        top,
        right: left + 200,
        bottom: top + 80,
        width: 200,
        height: 80,
        toJSON: () => ({}),
    } as DOMRect);
}

/**
 * Runs `scroll` with every element 40px higher, as a scroll of the page or of a box leaves them. A
 * row menu closes only once its anchor has moved (#371), and jsdom lays nothing out.
 */
function whileMoved(scroll: () => void): void {
    const own = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function (this: Element) {
        const { left, top, width, height } = own.call(this);
        return new DOMRect(left, top - 40, width, height);
    };
    try {
        scroll();
    } finally {
        Element.prototype.getBoundingClientRect = own;
    }
}

describe('ContextMenu', () => {
    it('exports the family', () => {
        expect(Object.keys(family)).toEqual(['ContextMenu']);
    });

    it('draws no element of its own and keeps the child as written', async () => {
        const { container } = render(
            <ContextMenu actions={actions()}>
                <div data-testid="card" id="wheel-7" className="rounded-lg">
                    Front wheel
                </div>
            </ContextMenu>,
        );
        await settle();
        expect(container.innerHTML).toBe(
            '<div data-testid="card" id="wheel-7" class="rounded-lg">Front wheel</div>',
        );
    });

    it('opens at the pointer on a right-click', async () => {
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card">Front wheel</div>
            </ContextMenu>,
        );
        await settle();
        const allowed = contextOn(card(), 140, 60);
        await settle();
        expect(allowed).toBe(false);
        expect(labels()).toEqual(['Rename', 'Duplicate', 'Remove']);
        expect(landedX()).toBe(140);
        expect((document.activeElement as HTMLElement).dataset.testid).toBe('rename');
        // Named by the cursor anchor it is opened from, the trigger of the cursor path.
        const by = panels()[0]!.getAttribute('aria-labelledby');
        expect(document.getElementById(by ?? '')?.getAttribute('aria-label')).toBe('Actions');
    });

    it("keeps the browser's menu on a link inside the target", async () => {
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card">
                    Front wheel{' '}
                    <a data-testid="link" href="/parts/7">
                        spec sheet
                    </a>
                </div>
            </ContextMenu>,
        );
        await settle();
        expect(contextOn(card('link'))).toBe(true);
        await settle();
        expect(panels()).toHaveLength(0);
    });

    it("opens from the keyboard at the target's start, and focus returns there", async () => {
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card" tabIndex={0}>
                    Rear wheel
                </div>
            </ContextMenu>,
        );
        await settle();
        boxAt(card(), 30, 12);
        act(() => card().focus());
        expect(keyOn(card(), { key: 'F10', shiftKey: true })).toBe(false);
        await settle();
        expect(panels()).toHaveLength(1);
        expect(landedX()).toBe(30);
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.activeElement).toBe(card());
        keyOn(card(), { key: 'ContextMenu' });
        await settle();
        expect(panels()).toHaveLength(1);
    });

    it('opens at the end edge of a right-to-left target', async () => {
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card" tabIndex={0} style={{ direction: 'rtl' }}>
                    Rear wheel
                </div>
            </ContextMenu>,
        );
        await settle();
        boxAt(card(), 30, 12);
        keyOn(card(), { key: 'ContextMenu' });
        await settle();
        expect(landedX()).toBe(230);
    });

    it('opens once for a held key, and not from a key on an element inside', async () => {
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card" tabIndex={0}>
                    <button data-testid="inner" type="button">
                        Edit
                    </button>
                </div>
            </ContextMenu>,
        );
        await settle();
        expect(keyOn(card(), { key: 'ContextMenu', repeat: true })).toBe(false);
        keyOn(card('inner'), { key: 'ContextMenu' });
        await settle();
        expect(panels()).toHaveLength(0);
    });

    it('marks the target while open', async () => {
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card">Front wheel</div>
            </ContextMenu>,
        );
        await settle();
        contextOn(card());
        await settle();
        expect(card().getAttribute('data-menu-open')).toBe('');
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(card().hasAttribute('data-menu-open')).toBe(false);
    });

    it('returns focus to the element that held it, for a target that cannot take it', async () => {
        const before = document.createElement('button');
        before.type = 'button';
        document.body.append(before);
        before.focus();
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card">Front wheel</div>
            </ContextMenu>,
        );
        await settle();
        contextOn(card());
        await settle();
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(document.activeElement).toBe(before);
    });

    it('opens nothing for an empty list', async () => {
        render(
            <ContextMenu actions={[]}>
                <div data-testid="card" tabIndex={0}>
                    Front wheel
                </div>
            </ContextMenu>,
        );
        await settle();
        expect(contextOn(card())).toBe(true);
        expect(keyOn(card(), { key: 'ContextMenu' })).toBe(true);
        await settle();
        expect(panels()).toHaveLength(0);
    });

    /** A second right-click on a page a modal menu made inert, at a point a target's box holds. */
    const secondRightClick = async (x: number, y: number): Promise<boolean> => {
        fireEvent.pointerDown(document.documentElement, { button: 2, clientX: x, clientY: y });
        const allowed = contextOn(document.documentElement, x, y);
        await settle();
        return allowed;
    };

    it('switches between two targets', async () => {
        render(
            <>
                <ContextMenu actions={actions()}>
                    <div data-testid="card">Front wheel</div>
                </ContextMenu>
                <ContextMenu actions={[{ label: 'Order more', handler: vi.fn(), testid: 'order' }]}>
                    <div data-testid="tube">Spare tube</div>
                </ContextMenu>
            </>,
        );
        await settle();
        boxAt(card(), 0, 0);
        boxAt(card('tube'), 0, 100);
        contextOn(card());
        await settle();
        const allowed = await secondRightClick(150, 150);
        expect(allowed).toBe(false);
        expect(panels()).toHaveLength(1);
        expect(labels()).toEqual(['Order more']);
        expect(card('tube').getAttribute('data-menu-open')).toBe('');
        expect(card().hasAttribute('data-menu-open')).toBe(false);
    });

    // Fails if: the move leaves the held press marked, so Escape drops focus to the body.
    it('returns focus to the target after a second right-click on it moved the menu', async () => {
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card" tabIndex={0}>
                    Rear wheel
                </div>
            </ContextMenu>,
        );
        await settle();
        boxAt(card(), 0, 0);
        act(() => card().focus());
        contextOn(card(), 20, 20);
        await settle();
        await secondRightClick(150, 40);
        expect(panels()).toHaveLength(1);
        expect(landedX()).toBe(150);
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(document.activeElement).toBe(card());
    });

    // Fails if: after a switch, Escape drops focus to the body.
    it.each([
        ['a focusable target', true],
        ['the element that held focus, for targets that cannot take it', false],
    ])('returns focus after a switch to %s', async (_name, focusable) => {
        const tab = focusable ? { tabIndex: 0 } : {};
        render(
            <>
                <button type="button" data-testid="before">
                    Parts
                </button>
                <ContextMenu actions={actions()}>
                    <div data-testid="card" {...tab}>
                        Front wheel
                    </div>
                </ContextMenu>
                <ContextMenu actions={actions()}>
                    <div data-testid="tube" {...tab}>
                        Spare tube
                    </div>
                </ContextMenu>
            </>,
        );
        await settle();
        boxAt(card(), 0, 0);
        boxAt(card('tube'), 0, 100);
        act(() => card('before').focus());
        contextOn(card());
        await settle();
        await secondRightClick(40, 120);
        expect(card('tube').getAttribute('data-menu-open')).toBe('');
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(document.activeElement).toBe(focusable ? card('tube') : card('before'));
    });

    // Fails if: a target inside a dialog cannot take the second right-click (the dialog's panel
    // is inert too while the menu is open), or a target behind the dialog's scrim can.
    it('switches between targets in a dialog, and not to one behind it', async () => {
        function Host() {
            const [open, setOpen] = useState(true);
            return (
                <>
                    <ContextMenu
                        actions={[{ label: 'Page action', handler: vi.fn(), testid: 'p' }]}
                    >
                        <div data-testid="page">Workshop</div>
                    </ContextMenu>
                    <Dialog open={open} onOpenChange={setOpen} title="Parts">
                        <ContextMenu actions={actions()}>
                            <div data-testid="card">Front wheel</div>
                        </ContextMenu>
                        <ContextMenu
                            actions={[{ label: 'Order more', handler: vi.fn(), testid: 'order' }]}
                        >
                            <div data-testid="tube">Spare tube</div>
                        </ContextMenu>
                    </Dialog>
                </>
            );
        }
        render(<Host />);
        await settle();
        vi.spyOn(card('page'), 'getBoundingClientRect').mockReturnValue({
            x: 0,
            y: 0,
            left: 0,
            top: 0,
            right: 2000,
            bottom: 2000,
            width: 2000,
            height: 2000,
            toJSON: () => ({}),
        } as DOMRect);
        boxAt(card(), 300, 300);
        boxAt(card('tube'), 300, 400);
        contextOn(card(), 320, 320);
        await settle();
        expect(panels()).toHaveLength(1);
        await secondRightClick(320, 420);
        expect(labels()).toEqual(['Order more']);
        expect(card('tube').getAttribute('data-menu-open')).toBe('');

        const allowed = await secondRightClick(50, 50);
        expect(allowed).toBe(true);
        expect(card('page').hasAttribute('data-menu-open')).toBe(false);
        expect(labels()).not.toContain('Page action');
    });

    // Fails if: a target inside a popover panel cannot take the second right-click.
    it('switches between targets in a popover panel', async () => {
        render(
            <PopoverPanel
                defaultOpen
                trigger={<button type="button">Parts</button>}
                panel={
                    <>
                        <ContextMenu actions={actions()}>
                            <div data-testid="card">Front wheel</div>
                        </ContextMenu>
                        <ContextMenu
                            actions={[{ label: 'Order more', handler: vi.fn(), testid: 'order' }]}
                        >
                            <div data-testid="tube">Spare tube</div>
                        </ContextMenu>
                    </>
                }
            />,
        );
        await settle();
        boxAt(card(), 300, 300);
        boxAt(card('tube'), 300, 400);
        contextOn(card(), 320, 320);
        await settle();
        expect(panels()).toHaveLength(1);
        await secondRightClick(320, 420);
        expect(labels()).toEqual(['Order more']);
        expect(card('tube').getAttribute('data-menu-open')).toBe('');
    });

    // Where the platform hit-tests, the second right-click goes to what the browser draws at the
    // point, never to a target whose box merely lies under it. jsdom has no hit test, so each
    // case says what a browser finds there.
    describe('asked of the browser', () => {
        afterEach(() => {
            delete (document as { elementsFromPoint?: unknown }).elementsFromPoint;
        });

        const findsAt = (hits: () => Element[]): void => {
            Object.defineProperty(document, 'elementsFromPoint', {
                configurable: true,
                value: hits,
            });
        };

        function overlay(testid: string, text: string): HTMLElement {
            const el = document.createElement('div');
            el.dataset.testid = testid;
            el.textContent = text;
            document.body.append(el);
            return el;
        }

        const twoCards = (second: RowMenuAction[] = actions()) =>
            render(
                <>
                    <ContextMenu actions={actions()}>
                        <div data-testid="card">Front wheel</div>
                    </ContextMenu>
                    <ContextMenu actions={second}>
                        <div data-testid="tube">Spare tube</div>
                    </ContextMenu>
                    <ContextMenu actions={actions()}>
                        <div data-testid="rim">Rim tape</div>
                    </ContextMenu>
                </>,
            );

        // Fails if: a card scrolled out of view under a toolbar opens its menu from a right-click
        // on the toolbar, and takes the browser's menu from it.
        it('opens nothing from a toolbar over a target scrolled out of view', async () => {
            twoCards();
            await settle();
            const toolbar = overlay('toolbar', 'Bench');
            boxAt(card(), 0, 0);
            boxAt(card('tube'), 0, 100);
            contextOn(card('tube'), 20, 120);
            await settle();
            findsAt(() => [toolbar, document.body]);
            const allowed = await secondRightClick(40, 40);
            expect(allowed).toBe(true);
            expect(panels()).toHaveLength(0);
            expect(card().hasAttribute('data-menu-open')).toBe(false);
        });

        // Fails if: a target under a sticky header is found through the header.
        it('opens nothing from a sticky header over a target', async () => {
            twoCards();
            await settle();
            const header = overlay('header', 'Customer');
            boxAt(card(), 0, 0);
            boxAt(card('tube'), 0, 100);
            contextOn(card('tube'), 20, 120);
            await settle();
            findsAt(() => [header, document.body]);
            const allowed = await secondRightClick(40, 10);
            expect(allowed).toBe(true);
            expect(panels()).toHaveLength(0);
            expect(card().hasAttribute('data-menu-open')).toBe(false);
        });

        // Fails if: of two targets whose boxes hold the point, the one registered first wins
        // over the one the browser draws on top.
        it('opens the topmost of two overlapping targets', async () => {
            twoCards([{ label: 'Order more', handler: vi.fn(), testid: 'order' }]);
            await settle();
            boxAt(card(), 0, 0);
            boxAt(card('tube'), 0, 0);
            boxAt(card('rim'), 0, 200);
            contextOn(card('rim'), 20, 220);
            await settle();
            findsAt(() => [card('tube'), document.body]);
            const allowed = await secondRightClick(40, 40);
            expect(allowed).toBe(false);
            expect(labels()).toEqual(['Order more']);
            expect(card('tube').getAttribute('data-menu-open')).toBe('');
            expect(card().hasAttribute('data-menu-open')).toBe(false);
        });
    });

    // Fails if: a target nothing can focus gets no word in development, or a focusable one, or
    // one whose caller says the actions are reachable elsewhere, gets one.
    it('warns once in development when the target cannot take focus', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const view = render(
            <ContextMenu actions={actions()}>
                <div data-testid="card">Front wheel</div>
            </ContextMenu>,
        );
        await settle();
        view.rerender(
            <ContextMenu actions={actions()} label="Part actions">
                <div data-testid="card">Front wheel</div>
            </ContextMenu>,
        );
        await settle();
        const focus = () => warn.mock.calls.filter(([text]) => String(text).includes('focus'));
        expect(focus()).toHaveLength(1);
        warn.mockClear();
        render(
            <>
                <ContextMenu actions={actions()}>
                    <div tabIndex={0}>Rear wheel</div>
                </ContextMenu>
                <ContextMenu actions={actions()} actionsElsewhere>
                    <div>Spare tube</div>
                </ContextMenu>
                <ContextMenu actions={actions()}>
                    <button type="button">Spare tube</button>
                </ContextMenu>
            </>,
        );
        await settle();
        expect(focus()).toHaveLength(0);
    });

    // Fails if: a key held down after it opened the menu opens it again.
    it('opens once for a key that is pressed and then held', async () => {
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card" tabIndex={0}>
                    Rear wheel
                </div>
            </ContextMenu>,
        );
        await settle();
        act(() => card().focus());
        keyOn(card(), { key: 'ContextMenu' });
        await settle();
        expect(panels()).toHaveLength(1);
        const first = document.activeElement;
        const allowed = keyOn(card(), { key: 'ContextMenu', repeat: true });
        await settle();
        expect(allowed).toBe(false);
        expect(panels()).toHaveLength(1);
        expect(document.activeElement).toBe(first);
    });

    it('reports the chosen command after its handler', async () => {
        const seen: string[] = [];
        rename.mockImplementation(() => seen.push('handler'));
        render(
            <ContextMenu actions={actions()} onSelect={(id) => seen.push(`select ${id}`)}>
                <div data-testid="card">Front wheel</div>
            </ContextMenu>,
        );
        await settle();
        contextOn(card());
        await settle();
        act(() => card('rename').click());
        await settle();
        expect(seen).toEqual(['handler', 'select rename']);
    });

    it('reports a submenu row through onSelect, after its handler', async () => {
        const seen: string[] = [];
        const moves: RowMenuAction[] = [
            {
                label: 'Move to',
                testid: 'move-to',
                children: [
                    {
                        label: 'Bench one',
                        testid: 'bench-one',
                        handler: () => seen.push('handler'),
                    },
                ],
            },
        ];
        render(
            <ContextMenu actions={moves} onSelect={(id) => seen.push(`select ${id}`)}>
                <div data-testid="card">Front wheel</div>
            </ContextMenu>,
        );
        await settle();
        contextOn(card());
        await settle();
        const trigger = card('move-to');
        act(() => trigger.focus());
        act(() => {
            keyOn(trigger, { key: 'ArrowRight' });
        });
        await settle();
        act(() => card('bench-one').click());
        await settle();
        expect(seen).toEqual(['handler', 'select bench-one']);
    });

    it('opens a submenu with ArrowLeft inside a right-to-left container, the page left to right', async () => {
        const moves: RowMenuAction[] = [
            {
                label: 'Move to',
                testid: 'move-to',
                children: [{ label: 'Bench one', testid: 'bench-one', handler: () => {} }],
            },
        ];
        render(
            <div dir="rtl">
                <ContextMenu actions={moves}>
                    <div data-testid="card" tabIndex={0}>
                        Front wheel
                    </div>
                </ContextMenu>
            </div>,
        );
        await settle();
        expect(document.body.hasAttribute('dir')).toBe(false);
        contextOn(card());
        await settle();
        const trigger = card('move-to');
        act(() => trigger.focus());
        act(() => {
            keyOn(trigger, { key: 'ArrowRight' });
        });
        await settle();
        expect(document.querySelector('[data-slot="menu-sub-content"]')).toBeNull();
        act(() => {
            keyOn(trigger, { key: 'ArrowLeft' });
        });
        await settle();
        expect(document.querySelector('[data-slot="menu-sub-content"]')).not.toBeNull();
    });

    it("runs the child's handlers first, and the menu still opens after a veto", async () => {
        const seen: boolean[] = [];
        render(
            <ContextMenu actions={actions()}>
                <div
                    data-testid="card"
                    onContextMenu={(event) => {
                        seen.push(event.defaultPrevented);
                        event.preventDefault();
                    }}
                >
                    Front wheel
                </div>
            </ContextMenu>,
        );
        await settle();
        contextOn(card());
        await settle();
        expect(seen).toEqual([false]);
        expect(panels()).toHaveLength(1);
    });

    it("keeps the child's ref: an object, a function and one that returns a cleanup", async () => {
        const object = { current: null as HTMLDivElement | null };
        const fn = vi.fn();
        const cleanupFn = vi.fn();
        const withCleanup = vi.fn(() => cleanupFn);
        const { unmount } = render(
            <>
                <ContextMenu actions={actions()}>
                    <div data-testid="a" ref={object} />
                </ContextMenu>
                <ContextMenu actions={actions()}>
                    <div data-testid="b" ref={fn} />
                </ContextMenu>
                <ContextMenu actions={actions()}>
                    <div data-testid="c" ref={withCleanup} />
                </ContextMenu>
            </>,
        );
        await settle();
        expect(object.current).toBe(card('a'));
        expect(fn).toHaveBeenCalledWith(card('b'));
        expect(withCleanup).toHaveBeenCalledWith(card('c'));
        unmount();
        expect(cleanupFn).toHaveBeenCalledTimes(1);
    });

    it('closes one layer per Escape inside a dialog', async () => {
        function Host() {
            const [open, setOpen] = useState(true);
            return (
                <Dialog open={open} onOpenChange={setOpen} title="Parts">
                    <ContextMenu actions={actions()}>
                        <div data-testid="card" tabIndex={0}>
                            Rear wheel
                        </div>
                    </ContextMenu>
                </Dialog>
            );
        }
        render(
            <StrictMode>
                <Host />
            </StrictMode>,
        );
        await settle();
        contextOn(card());
        await settle();
        expect(panels()).toHaveLength(1);
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        expect(document.activeElement).toBe(card());
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it('warns in development when it is given more than one element', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        render(
            // @ts-expect-error -- two children is the case the warning is for.
            <ContextMenu actions={actions()}>
                <div>Front wheel</div>
                <div>Rear wheel</div>
            </ContextMenu>,
        );
        await settle();
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('one element'));
    });
});

describe('ContextMenu on a scroll (#191)', () => {
    function renderInBox() {
        const field = document.createElement('input');
        field.value = 'a value far wider than the field it is typed into';
        const box = document.createElement('div');
        document.body.append(field, box);
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card" tabIndex={0}>
                    Front wheel
                </div>
            </ContextMenu>,
            { container: box },
        );
        return { field, box };
    }

    const scrollOn = (target: EventTarget) =>
        act(() => {
            target.dispatchEvent(new Event('scroll'));
        });

    // Fails if: a field beside the target that resets its scroll as the right-click takes its
    // focus closes the menu that click had just opened.
    it('stays open when a field outside the target scrolls after it opens', async () => {
        const { field } = renderInBox();
        await settle();
        field.focus();
        contextOn(card());
        await settle();
        expect(panels()).toHaveLength(1);
        scrollOn(field);
        await settle();
        expect(panels()).toHaveLength(1);
    });

    // Fails if: a scroll inside the target, which cannot move it, closes the menu.
    it('stays open for a scroll inside the target', async () => {
        renderInBox();
        await settle();
        contextOn(card());
        await settle();
        scrollOn(card());
        await settle();
        expect(panels()).toHaveLength(1);
    });

    // Fails if: a scroll container round the target, or the page, stops closing the menu.
    it.each(['box', 'window'] as const)('closes for a scroll of the %s', async (which) => {
        const { box } = renderInBox();
        await settle();
        contextOn(card());
        await settle();
        expect(panels()).toHaveLength(1);
        whileMoved(() => scrollOn(which === 'box' ? box : window));
        await settle();
        expect(panels()).toHaveLength(0);
    });
});
