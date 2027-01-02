import { act, cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { LinkDoorProvider } from '../../linkDoor';
// The package barrel, not `./RowActions`: the node props below have to be mounted the way a
// consumer mounts them.
import { ConfirmDialog, RowActions, type RowAction, type RowMenuAction } from '../../index';
import * as family from './index';
import { claimRowMenu, pressSwitchesMenu } from '@noix-dev/brix-core';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const actions = (): RowAction[] => [
    { label: 'Rename', handler: vi.fn(), testid: 'rename' },
    { label: 'Revoke', handler: vi.fn(), danger: true, testid: 'revoke' },
];

/** The engine mounts a panel on a layout effect and moves the focus on a zero-delay timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

type Props = Partial<Parameters<typeof RowActions>[0]> & Record<string, unknown>;

async function mountRow(rowActions: RowMenuAction[] = actions(), props: Props = {}) {
    const result = render(
        <RowActions actions={rowActions} {...(props as object)}>
            <span data-testid="row-content">Courier bike</span>
        </RowActions>,
    );
    await settle();
    return {
        ...result,
        row: result.container.querySelector<HTMLElement>('[data-slot="row-actions"]')!,
    };
}

const body = document.body;
const kebabOf = (testid = 'kebab') =>
    body.querySelector<HTMLButtonElement>(`[data-testid="${testid}"]`)!;
const menuOf = () => body.querySelector<HTMLElement>('[role="menu"]');
const itemsOf = () => [...body.querySelectorAll<HTMLElement>('[role="menuitem"]')];
const labels = () => itemsOf().map((row) => row.textContent?.trim() ?? '');
const item = (testid: string) => body.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!;
const focusedTestid = () => (document.activeElement as HTMLElement).dataset.testid;

/** The engine opens on a primary-button pointer down, where the Vue family opens on the click. */
async function openKebab(testid = 'kebab'): Promise<void> {
    fireEvent.pointerDown(kebabOf(testid), { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
}

async function rightClick(row: Element, clientX = 40, clientY = 30): Promise<void> {
    fireEvent.contextMenu(row, { clientX, clientY });
    await settle();
}

/** A key pressed on the element that holds focus, the way a keyboard delivers it. */
async function press(target: Element | null, key: string): Promise<void> {
    if (target) fireEvent.keyDown(target, { key });
    await settle();
}

async function click(target: Element | null): Promise<void> {
    if (target) fireEvent.click(target);
    await settle();
}

const outsidePress = async () => {
    fireEvent.pointerDown(document.body, { button: 0, pointerType: 'mouse' });
    await settle();
};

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

describe('RowActions', () => {
    // React compares keys as strings: an unprefixed key would give the unnamed row at index 0
    // and a row whose testid is "0" one key, where the Vue key keeps 0 and '0' apart.
    it('keys a testid of "0" apart from the unnamed row at index 0', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        await mountRow([
            { label: 'Edit', handler: vi.fn() },
            { label: 'Delete', handler: vi.fn(), testid: '0' },
        ]);
        await openKebab();
        expect(labels()).toEqual(['Edit', 'Delete']);
        expect(error).not.toHaveBeenCalled();
    });

    it('renders the row content with a visible kebab and no open menu', async () => {
        const { container } = await mountRow();
        expect(container.querySelector('[data-testid="row-content"]')).not.toBeNull();
        expect(kebabOf().hidden).toBe(false);
        expect(menuOf()).toBeNull();
    });

    it('names its slot, so a table density can drop the list padding inside a table cell', async () => {
        const { row } = await mountRow();
        expect(row.getAttribute('data-slot')).toBe('row-actions');
        // The density rule reaches the kebab as the row's direct child button.
        expect(kebabOf().parentElement).toBe(row);
    });

    it('names the kebab from the label contract by default', async () => {
        await mountRow();
        expect(kebabOf().getAttribute('aria-label')).toBe('More actions');
    });

    it('takes the kebab label from a host that provides the contract', async () => {
        render(
            <UiLabelsProvider labels={{ moreActions: 'Actions supplémentaires' }}>
                <RowActions actions={actions()} />
            </UiLabelsProvider>,
        );
        await settle();
        expect(kebabOf().getAttribute('aria-label')).toBe('Actions supplémentaires');
    });

    it('renders a caller-supplied menuLabel as the kebab aria-label', async () => {
        await mountRow(actions(), { menuLabel: 'Bike actions' });
        expect(kebabOf().getAttribute('aria-label')).toBe('Bike actions');
    });

    it('marks the kebab as a menu trigger', async () => {
        await mountRow();
        const kebab = kebabOf();
        expect(kebab.getAttribute('aria-haspopup')).toBe('menu');
        expect(kebab.getAttribute('aria-expanded')).toBe('false');
        await openKebab();
        expect(kebab.getAttribute('aria-expanded')).toBe('true');
    });

    it('opens the menu with all actions from the kebab button', async () => {
        await mountRow();
        await openKebab();
        expect(labels()).toEqual(['Rename', 'Revoke']);
    });

    // Where this package differs from the Vue family: the menu engine opens on the pointer going
    // down, not on the click that follows, so a click on its own opens nothing.
    it('opens nothing on a bare click on the kebab, and opens on the press of the pointer', async () => {
        await mountRow();
        await click(kebabOf());
        expect(menuOf()).toBeNull();
        expect(kebabOf().getAttribute('aria-expanded')).toBe('false');
        await openKebab();
        expect(menuOf()).not.toBeNull();
    });

    it('opens the same menu from a right-click on the row', async () => {
        const { row } = await mountRow();
        await rightClick(row);
        expect(labels()).toEqual(['Rename', 'Revoke']);
    });

    it('takes over the browser menu on a right-click', async () => {
        const { row } = await mountRow();
        const event = createEvent.contextMenu(row);
        fireEvent(row, event);
        await settle();
        expect(event.defaultPrevented).toBe(true);
    });

    it('offers identical actions on both triggers (kebab and context menu)', async () => {
        const { row } = await mountRow();
        await openKebab();
        const kebabMenu = labels();
        await press(document.activeElement, 'Escape');
        expect(menuOf()).toBeNull();

        await rightClick(row);
        expect(labels()).toEqual(kebabMenu);
    });

    it('runs the handler and closes the menu when an action is clicked', async () => {
        const handler = vi.fn();
        await mountRow([{ label: 'Delete', handler, danger: true }]);
        await openKebab();
        await click(itemsOf()[0] ?? null);
        expect(handler).toHaveBeenCalledTimes(1);
        expect(menuOf()).toBeNull();
    });

    it('runs the handler of an action chosen from the right-click menu too', async () => {
        const handler = vi.fn();
        const { row } = await mountRow([{ label: 'Delete', handler }]);
        await rightClick(row);
        await click(itemsOf()[0] ?? null);
        expect(handler).toHaveBeenCalledTimes(1);
        expect(menuOf()).toBeNull();
    });

    it('closes the menu on Escape, from either path', async () => {
        const { row } = await mountRow();
        await openKebab();
        expect(menuOf()).not.toBeNull();
        await press(document.activeElement, 'Escape');
        expect(menuOf()).toBeNull();

        await rightClick(row);
        expect(menuOf()).not.toBeNull();
        await press(document.activeElement, 'Escape');
        expect(menuOf()).toBeNull();
    });

    it('closes on an outside click without running anything', async () => {
        const handler = vi.fn();
        await mountRow([{ label: 'Rename', handler }]);
        await openKebab();
        await outsidePress();
        expect(menuOf()).toBeNull();
        expect(handler).not.toHaveBeenCalled();
    });

    it('closes any other open row menu when a second one opens', async () => {
        render(
            <>
                <RowActions actions={actions()} kebabTestid="kebab-a" />
                <RowActions actions={actions()} kebabTestid="kebab-b" />
            </>,
        );
        await settle();
        await openKebab('kebab-a');
        expect(menuOf()).not.toBeNull();
        expect(kebabOf('kebab-a').getAttribute('aria-expanded')).toBe('true');

        // The open menu holds the page inert, so the second row is opened from code, as the Vue
        // case does: a press on its kebab would only dismiss the first.
        act(() => {
            kebabOf('kebab-b').focus();
        });
        await press(kebabOf('kebab-b'), 'ArrowDown');
        expect(body.querySelectorAll('[role="menu"]')).toHaveLength(1);
        expect(kebabOf('kebab-a').getAttribute('aria-expanded')).toBe('false');
        expect(kebabOf('kebab-b').getAttribute('aria-expanded')).toBe('true');
    });

    it('moves focus to the first menu item when the menu opens, by either path', async () => {
        const { row } = await mountRow();
        await openKebab();
        expect(document.activeElement).toBe(itemsOf()[0]);
        await press(document.activeElement, 'Escape');

        await rightClick(row);
        expect(document.activeElement).toBe(itemsOf()[0]);
    });

    it('returns focus to the kebab when the menu closes via Escape', async () => {
        await mountRow();
        await openKebab();
        await press(document.activeElement, 'Escape');
        expect(menuOf()).toBeNull();
        expect(document.activeElement).toBe(kebabOf());
    });

    it('returns focus to the kebab after an action is selected', async () => {
        await mountRow();
        await openKebab();
        await click(itemsOf()[0] ?? null);
        expect(document.activeElement).toBe(kebabOf());
    });

    it('returns focus to the kebab after a right-click menu closes', async () => {
        const { row } = await mountRow();
        await rightClick(row);
        await press(document.activeElement, 'Escape');
        expect(document.activeElement).toBe(kebabOf());
    });

    it('returns focus to the kebab after a left press outside a right-click menu', async () => {
        const { row } = await mountRow();
        await rightClick(row);
        await outsidePress();
        expect(menuOf()).toBeNull();
        expect(document.activeElement).toBe(kebabOf());
    });

    // A modal menu makes the page inert, so a press outside it cannot have put focus anywhere:
    // left where it was, focus would fall to the body with the panel.
    it('returns focus to the kebab after a right press outside a right-click menu', async () => {
        const { row } = await mountRow();
        await rightClick(row);
        fireEvent.pointerDown(document.body, { button: 2, pointerType: 'mouse' });
        await settle();
        expect(menuOf()).toBeNull();
        expect(document.activeElement).toBe(kebabOf());
    });

    it('moves focus between menu items with the arrow keys, and stops at the ends', async () => {
        await mountRow();
        await openKebab();
        const [first, second] = itemsOf();

        await press(first ?? null, 'ArrowDown');
        expect(document.activeElement).toBe(second);

        // Rows + 1 presses, because a count that is a multiple of the rows would land back on
        // the last row after a wrap and hide it.
        for (let i = 0; i < 3; i += 1) {
            await press(document.activeElement, 'ArrowDown');
        }
        expect(document.activeElement).toBe(second);

        for (let i = 0; i < 3; i += 1) {
            await press(document.activeElement, 'ArrowUp');
        }
        expect(document.activeElement).toBe(first);
    });

    describe('by keyboard', () => {
        const three = (): RowAction[] => [
            { label: 'Rename', handler: vi.fn(), testid: 'a' },
            { label: 'Duplicate', handler: vi.fn(), testid: 'b' },
            { label: 'Revoke', handler: vi.fn(), danger: true, testid: 'c' },
        ];

        // Nothing here presses the pointer: the kebab is focused and keys are pressed, because a
        // menu a pointer can open and a keyboard cannot is the failure this describe exists to
        // catch.
        it('reaches every item from the kebab, and Escape returns focus to it', async () => {
            await mountRow(three());
            const kebab = kebabOf();
            act(() => kebab.focus());
            expect(document.activeElement).toBe(kebab);

            await press(kebab, 'ArrowDown');
            expect(menuOf()).not.toBeNull();

            const visited: (string | undefined)[] = [];
            for (const expected of three()) {
                visited.push(focusedTestid());
                expect(focusedTestid(), expected.label).toBe(expected.testid);
                await press(document.activeElement, 'ArrowDown');
            }
            expect(visited).toEqual(['a', 'b', 'c']);

            await press(document.activeElement, 'Escape');
            expect(menuOf()).toBeNull();
            expect(document.activeElement).toBe(kebab);
        });

        it('opens from Enter and from Space as well as the arrow key', async () => {
            for (const key of ['Enter', ' ']) {
                const { unmount } = await mountRow(three());
                const kebab = kebabOf();
                act(() => kebab.focus());
                await press(kebab, key);
                expect(menuOf(), JSON.stringify(key)).not.toBeNull();
                unmount();
                cleanup();
                document.body.innerHTML = '';
                document.body.removeAttribute('style');
            }
        });

        // Containment has three parts, as the Vue case reads them: Tab is held, no item is a tab
        // stop, and there is nowhere outside to go (the modal menu locks the body and marks
        // everything beside the panel hidden). jsdom implements no tab navigation, so
        // `activeElement` after a synthetic Tab would prove nothing.
        it('keeps focus inside the open menu: Tab is held, and no item is a tab stop', async () => {
            const outside = document.createElement('button');
            outside.setAttribute('data-testid', 'outside-the-menu');
            document.body.appendChild(outside);

            await mountRow(three());
            const kebab = kebabOf();
            act(() => kebab.focus());
            await press(kebab, 'ArrowDown');

            expect(itemsOf()).toHaveLength(3);
            // The roving focus writes 0 on the row it last focused and -1 on the others, so the
            // focused row is the one entry that is not -1; the Vue engine writes -1 on all three.
            expect(itemsOf().map((row) => row.tabIndex)).toEqual([0, -1, -1]);

            const tab = createEvent.keyDown(document.activeElement as Element, { key: 'Tab' });
            fireEvent(document.activeElement as Element, tab);
            expect(tab.defaultPrevented).toBe(true);

            expect(document.body.style.pointerEvents).toBe('none');
            expect(outside.getAttribute('aria-hidden')).toBe('true');
            expect(menuOf()?.getAttribute('aria-hidden')).not.toBe('true');
            outside.remove();
        });

        it('chooses the focused item with Enter and hands focus back to the kebab', async () => {
            const handler = vi.fn();
            await mountRow([
                { label: 'Rename', handler: vi.fn(), testid: 'a' },
                { label: 'Duplicate', handler, testid: 'b' },
            ]);
            const kebab = kebabOf();
            act(() => kebab.focus());
            await press(kebab, 'ArrowDown');
            await press(document.activeElement, 'ArrowDown');
            await press(document.activeElement, 'Enter');

            expect(handler).toHaveBeenCalledTimes(1);
            expect(menuOf()).toBeNull();
            expect(document.activeElement).toBe(kebab);
        });
    });

    // The usual delete: a row whose handler opens a confirm. Choosing the row takes it out of the
    // document with its menu, so the dialog falls back to an element the menu held as the row was
    // chosen. The kebab path holds its own trigger, the kebab. The right-click path's trigger is
    // the hidden cursor anchor, which cannot hold the focus, so the family holds the kebab first,
    // and both paths end on the kebab, as the Vue family's single root does.
    describe('a row that opens a dialog', () => {
        function WithConfirm() {
            const [open, setOpen] = useState(false);
            return (
                <div>
                    <RowActions
                        actions={[
                            { label: 'Delete', handler: () => setOpen(true), testid: 'delete' },
                        ]}
                    >
                        <span>Courier bike</span>
                    </RowActions>
                    <ConfirmDialog
                        open={open}
                        onOpenChange={setOpen}
                        title="Delete this bike?"
                        onConfirm={() => setOpen(false)}
                    />
                </div>
            );
        }

        const cancel = () =>
            document.querySelector<HTMLElement>('[data-testid="confirm-dialog-cancel"]');

        it('returns the focus to the kebab after Cancel, from the kebab', async () => {
            render(<WithConfirm />);
            await settle();
            const kebab = kebabOf();
            kebab.focus();
            await press(kebab, 'ArrowDown');
            expect(focusedTestid()).toBe('delete');
            await press(document.activeElement, 'Enter');
            expect(cancel()).not.toBeNull();

            await click(cancel());
            expect(cancel()).toBeNull();
            expect(document.activeElement).toBe(kebab);
        });

        it('returns the focus to the kebab after Cancel, from a right-click', async () => {
            const { container } = render(<WithConfirm />);
            await settle();
            const kebab = kebabOf();
            await rightClick(container.querySelector('[data-slot="row-actions"]')!);
            expect(focusedTestid()).toBe('delete');
            await press(document.activeElement, 'Enter');
            expect(cancel()).not.toBeNull();

            await click(cancel());
            expect(cancel()).toBeNull();
            expect(document.activeElement).toBe(kebab);
        });
    });

    describe('viewport position', () => {
        // jsdom has no layout, so the menu's collision logic is fed one: a 400 x 300 window, a
        // 150 x 80 menu, and an anchor at the cursor. What that proves is that the menu is placed
        // against the cursor and decided by the collision logic; that it also holds in a real
        // window is measured in the playground.
        const MENU = { width: 150, height: 80 };

        function stubViewport(): void {
            vi.stubGlobal('innerWidth', 400);
            vi.stubGlobal('innerHeight', 300);
            Object.defineProperty(document.documentElement, 'clientWidth', {
                configurable: true,
                value: 400,
            });
            Object.defineProperty(document.documentElement, 'clientHeight', {
                configurable: true,
                value: 300,
            });
            const isMenu = (el: HTMLElement): boolean =>
                el.getAttribute('role') === 'menu' ||
                el.hasAttribute('data-radix-popper-content-wrapper');
            vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
                this: HTMLElement,
            ) {
                return isMenu(this) ? MENU.width : 0;
            });
            vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
                this: HTMLElement,
            ) {
                return isMenu(this) ? MENU.height : 0;
            });
            vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
                this: HTMLElement,
            ) {
                const width = isMenu(this) ? MENU.width : 0;
                const height = isMenu(this) ? MENU.height : 0;
                // The anchor of a right-click is the one fixed element: it sits where its style
                // says, and nothing else here has a position.
                const left = this.style.position === 'fixed' ? parseFloat(this.style.left) : 0;
                const top = this.style.position === 'fixed' ? parseFloat(this.style.top) : 0;
                return {
                    x: left,
                    y: top,
                    left,
                    top,
                    right: left + width,
                    bottom: top + height,
                    width,
                    height,
                    toJSON: () => ({}),
                } as DOMRect;
            });
        }

        const landed = () => {
            const wrapperEl = document.body.querySelector<HTMLElement>(
                '[data-radix-popper-content-wrapper]',
            );
            const match = /translate(?:3d)?\(([-\d.]+)px, ?([-\d.]+)px/.exec(
                wrapperEl?.style.transform ?? '',
            );
            return {
                side: menuOf()?.getAttribute('data-side'),
                x: Number(match?.[1]),
                y: Number(match?.[2]),
            };
        };

        it('opens below and right of the cursor when there is room', async () => {
            stubViewport();
            const { row } = await mountRow();
            await rightClick(row, 20, 20);
            await settle();
            expect(landed().side).toBe('bottom');
            expect(landed().x).toBe(20);
        });

        it('flips the menu rather than overflowing the viewport edge', async () => {
            stubViewport();
            const { row } = await mountRow();
            // The cursor sits 10 px from the right and bottom edges of a 400 x 300 window.
            await rightClick(row, 390, 290);
            await settle();

            const { side, x, y } = landed();
            // Flipped: the menu is above the cursor, not below it, and it was pulled left, so
            // its right edge and its bottom edge are inside the window.
            expect(side).toBe('top');
            // Eight pixels from the edge, the default of every menu panel (#373).
            expect(x + MENU.width).toBe(392);
            expect(y + MENU.height).toBeLessThanOrEqual(300);
            expect(x).toBeGreaterThanOrEqual(0);
            expect(y).toBeGreaterThanOrEqual(0);
        });

        it('draws the menu fixed to the viewport, not inside a row that may clip', async () => {
            const host = document.createElement('div');
            host.className = 'overflow-hidden';
            document.body.appendChild(host);
            render(<RowActions actions={actions()} />, { container: host });
            await settle();
            await openKebab();
            expect(menuOf()).not.toBeNull();
            expect(host.contains(menuOf())).toBe(false);
        });

        it('closes when the page scrolls, since it would not follow its row', async () => {
            const { row } = await mountRow();
            await rightClick(row);
            expect(menuOf()).not.toBeNull();

            whileMoved(() =>
                act(() => {
                    window.dispatchEvent(new Event('scroll'));
                }),
            );
            await settle();

            expect(menuOf()).toBeNull();
        });

        // The listener is in the capture phase, so it sees a scroll on any element, the panel
        // included. The panel caps its height and scrolls inside that cap, so closing on its own
        // scroll would put the capped rows out of reach; a scroll on anything else still closes.
        // A box beside the row cannot move it (#191); a box that holds the row still closes it.
        it('stays open for the panel, the row and a box beside it, closes round it', async () => {
            const { row } = await mountRow();
            await rightClick(row);
            const panel = menuOf();
            expect(panel).not.toBeNull();

            act(() => {
                panel?.dispatchEvent(new Event('scroll', { bubbles: false }));
            });
            await settle();
            expect(menuOf()).not.toBeNull();

            // A row inside the panel is still inside the panel.
            act(() => {
                itemsOf()[0]?.dispatchEvent(new Event('scroll', { bubbles: false }));
            });
            await settle();
            expect(menuOf()).not.toBeNull();

            // The row's own scroll, and a box inside it, move what is in the row, not the row.
            act(() => {
                row.dispatchEvent(new Event('scroll', { bubbles: false }));
                row.firstElementChild!.dispatchEvent(new Event('scroll', { bubbles: false }));
            });
            await settle();
            expect(menuOf()).not.toBeNull();

            const elsewhere = document.createElement('div');
            document.body.appendChild(elsewhere);
            act(() => {
                elsewhere.dispatchEvent(new Event('scroll', { bubbles: false }));
            });
            await settle();
            expect(menuOf()).not.toBeNull();
            elsewhere.remove();

            whileMoved(() =>
                act(() => {
                    row.parentElement!.dispatchEvent(new Event('scroll', { bubbles: false }));
                }),
            );
            await settle();
            expect(menuOf()).toBeNull();
        });

        it('anchors the kebab path to the kebab and the right-click path to the cursor', async () => {
            // A kebab at the end of its row, with room for the menu on both sides of it.
            stubViewport();
            const { row } = await mountRow();
            kebabOf('kebab').getBoundingClientRect = () => new DOMRect(300, 100, 20, 20);
            await openKebab();
            expect(menuOf()?.getAttribute('data-align')).toBe('end');
            await press(document.activeElement, 'Escape');

            await rightClick(row);
            expect(menuOf()?.getAttribute('data-align')).toBe('start');
        });
    });

    describe('the actions', () => {
        it('marks danger actions for destructive styling', async () => {
            const { row } = await mountRow();
            await rightClick(row);
            const [rename, revoke] = itemsOf();
            expect(rename?.classList.contains('text-destructive')).toBe(false);
            expect(revoke?.classList.contains('text-destructive')).toBe(true);
            // Highlighted, it takes the shared ink: destructive on the highlight wash is 4.495 in
            // kingfisher light, under 4.5.
            expect([...(revoke?.classList ?? [])]).not.toContain(
                'data-highlighted:text-destructive',
            );
        });

        it('defaults the kebab testid to "kebab" when none is given', async () => {
            const { container } = await mountRow();
            expect(container.querySelector('[data-testid="kebab"]')).not.toBeNull();
        });

        it('renders a custom kebab testid when provided', async () => {
            const { container } = await mountRow(actions(), { kebabTestid: 'row-kebab-42' });
            expect(container.querySelector('[data-testid="row-kebab-42"]')).not.toBeNull();
            expect(container.querySelector('[data-testid="kebab"]')).toBeNull();
        });

        it('renders per-action testids on the menu items when provided', async () => {
            await mountRow([
                { label: 'In progress', handler: vi.fn(), testid: 'transition-1-in-progress' },
                { label: 'Delete', handler: vi.fn(), danger: true },
            ]);
            await openKebab();
            expect(item('transition-1-in-progress').textContent?.trim()).toBe('In progress');
        });

        it('renders a disabled action with its hint and does not fire the handler on click', async () => {
            const handler = vi.fn();
            await mountRow([
                {
                    label: 'Delete',
                    danger: true,
                    disabled: true,
                    hint: 'last admin',
                    handler,
                    testid: 'del',
                },
            ]);
            await openKebab();
            const row = item('del');
            expect(row.getAttribute('aria-disabled')).toBe('true');
            expect(row.textContent).toContain('last admin');

            await click(row);
            expect(handler).not.toHaveBeenCalled();
            // Disabled items don't close the menu either, since nothing ran.
            expect(menuOf()).not.toBeNull();
        });

        // The hint is drawn on the row and `aria-describedby` says it describes the action
        // rather than naming it; a `title` on a row that is never focusable reaches a pointer
        // and nobody else.
        it('draws a disabled action’s reason on the row, described rather than titled', async () => {
            await mountRow([
                {
                    label: 'Delete',
                    disabled: true,
                    hint: 'last admin',
                    handler: vi.fn(),
                    testid: 'del',
                },
            ]);
            await openKebab();
            const row = item('del');

            expect(row.hasAttribute('title')).toBe(false);
            const describedBy = row.getAttribute('aria-describedby');
            expect(describedBy).not.toBeNull();
            const hint = menuOf()?.querySelector(`[id="${describedBy!}"]`);
            expect(hint?.textContent?.trim()).toBe('last admin');
            expect(row.contains(hint ?? null)).toBe(true);

            expect(row.classList.contains('data-disabled:pointer-events-auto')).toBe(false);
            expect(row.classList.contains('data-disabled:pointer-events-none')).toBe(true);
            expect(row.classList.contains('cursor-not-allowed')).toBe(false);
        });

        // The hint is the row's description, so it must not be its name as well: a name taken
        // from the row's content read the label and the hint, and a screen reader then read the
        // hint twice. The row is named by its label (`aria-labelledby`), on command and link rows,
        // enabled and disabled; the name and the description are computed by the DOM library.
        it('names a hinted row by its label alone and describes it by its hint', async () => {
            await mountRow([
                { label: 'Assign mechanic', handler: vi.fn(), hint: 'Two free', testid: 'assign' },
                {
                    label: 'Delete',
                    handler: vi.fn(),
                    disabled: true,
                    hint: 'Closed jobs only',
                    testid: 'del',
                },
                {
                    label: 'Parts supplier',
                    href: 'https://parts.example/1042',
                    target: '_blank',
                    hint: 'New tab',
                    testid: 'supplier',
                },
                {
                    label: 'Archive',
                    href: '/jobs/1042/archive',
                    disabled: true,
                    hint: 'Finish the job first',
                    testid: 'archive',
                },
            ]);
            await openKebab();
            for (const [testid, name, description] of [
                ['assign', 'Assign mechanic', 'Two free'],
                ['del', 'Delete', 'Closed jobs only'],
                ['supplier', 'Parts supplier', 'New tab'],
                ['archive', 'Archive', 'Finish the job first'],
            ] as const) {
                expect(screen.getByRole('menuitem', { name, description }), testid).toBe(
                    item(testid),
                );
            }
        });

        it('leaves a row with no hint named by its content', async () => {
            await mountRow([{ label: 'Delete', handler: vi.fn(), testid: 'del' }]);
            await openKebab();
            expect(item('del').hasAttribute('aria-labelledby')).toBe(false);
            expect(screen.getByRole('menuitem', { name: 'Delete' })).toBe(item('del'));
        });

        it('leaves an action with no hint undescribed', async () => {
            await mountRow([{ label: 'Delete', handler: vi.fn(), disabled: true, testid: 'del' }]);
            await openKebab();
            expect(item('del').hasAttribute('aria-describedby')).toBe(false);
            expect(menuOf()?.querySelectorAll('[id*="-hint-"]')).toHaveLength(0);
        });

        // The recipe is `opacity-50`, every family, every variant. An ink on top of that opacity
        // is a second fade.
        it('takes the shared disabled form and no ink of its own, danger included', async () => {
            await mountRow([
                { label: 'Delete', handler: vi.fn(), danger: true, disabled: true, testid: 'del' },
                { label: 'Rename', handler: vi.fn(), disabled: true, testid: 'ren' },
            ]);
            await openKebab();
            for (const testid of ['del', 'ren']) {
                const classes = item(testid).classList;
                expect(classes.contains('text-muted-foreground'), testid).toBe(false);
                expect(classes.contains('text-destructive'), testid).toBe(false);
                expect(classes.contains('data-disabled:opacity-50'), testid).toBe(true);
            }
        });

        // Two rows labelled the same, in a list that is reordered around them. The key is the
        // testid where one is given and the index where not, so a row keeps its own state.
        it('keeps identically labelled actions apart when the list is reordered', async () => {
            const open = { label: 'Open', handler: vi.fn(), testid: 'open' };
            const close = { label: 'Close', handler: vi.fn(), testid: 'close' };
            const part: RowAction = { label: 'Delete', handler: vi.fn(), testid: 'delete-part' };
            const job: RowAction = {
                label: 'Delete',
                handler: vi.fn(),
                danger: true,
                disabled: true,
                hint: 'the job still has parts',
                testid: 'delete-job',
            };

            const { rerender } = await mountRow([open, part, job, close]);
            await openKebab();
            expect(itemsOf()).toHaveLength(4);

            rerender(<RowActions actions={[close, part, job, open]} />);
            await settle();

            expect(itemsOf()).toHaveLength(4);
            expect(labels()).toEqual(['Close', 'Delete', 'Deletethe job still has parts', 'Open']);
            expect(item('delete-part').hasAttribute('data-disabled')).toBe(false);
            expect(item('delete-part').hasAttribute('aria-describedby')).toBe(false);
            expect(item('delete-job').hasAttribute('data-disabled')).toBe(true);
        });

        it('keeps them apart with no testid to key on', async () => {
            const open = { label: 'Open', handler: vi.fn() };
            const close = { label: 'Close', handler: vi.fn() };
            const part: RowAction = { label: 'Delete', handler: vi.fn() };
            const job: RowAction = {
                label: 'Delete',
                handler: vi.fn(),
                disabled: true,
                hint: 'the job still has parts',
            };

            const { rerender } = await mountRow([open, part, job, close]);
            await openKebab();
            rerender(<RowActions actions={[close, part, job, open]} />);
            await settle();

            expect(itemsOf()).toHaveLength(4);
            expect(itemsOf().filter((row) => row.hasAttribute('data-disabled'))).toHaveLength(1);
        });

        it('does not autofocus a disabled first item when the menu opens', async () => {
            await mountRow([
                { label: 'A', handler: vi.fn(), testid: 'a', disabled: true },
                { label: 'B', handler: vi.fn(), testid: 'b' },
            ]);
            await openKebab();
            expect(document.activeElement).toBe(item('b'));
        });

        it('skips disabled items when moving focus with the arrow keys', async () => {
            await mountRow([
                { label: 'A', handler: vi.fn(), testid: 'a' },
                { label: 'B', handler: vi.fn(), testid: 'b', disabled: true },
                { label: 'C', handler: vi.fn(), testid: 'c' },
            ]);
            await openKebab();
            expect(document.activeElement).toBe(item('a'));

            await press(item('a'), 'ArrowDown');
            expect(document.activeElement).toBe(item('c'));

            await press(item('c'), 'ArrowUp');
            expect(document.activeElement).toBe(item('a'));
        });
    });

    describe('the kebab-icon slot', () => {
        it('draws the character by default, a glyph the package does not draw', async () => {
            await mountRow();
            const kebab = kebabOf();
            expect(kebab.textContent).toBe('⋮');
            expect(kebab.querySelector('svg')).toBeNull();
        });

        it("passes a consumer's own icon through RowActions itself", async () => {
            await mountRow(actions(), { kebabIcon: <b data-testid="mine">v</b> });
            const kebab = kebabOf();
            expect(kebab.querySelector('[data-testid="mine"]')).not.toBeNull();
            expect(kebab.textContent).not.toContain('⋮');
            expect(kebab.getAttribute('aria-label')).toBe('More actions');
        });

        it('falls back to the character for an icon that is nothing', async () => {
            for (const nothing of [null, false, '', '  ']) {
                cleanup();
                await mountRow(actions(), { kebabIcon: nothing as ReactNode });
                expect(kebabOf().textContent, JSON.stringify(nothing)).toBe('⋮');
            }
        });
    });

    describe('what it draws', () => {
        it('marks the menu and its rows, so a page style or a test can find them', async () => {
            await mountRow();
            await openKebab();
            expect(menuOf()?.getAttribute('data-slot')).toBe('menu-content');
            expect(item('rename').getAttribute('data-slot')).toBe('menu-item');
        });

        it('draws the kebab with the control-state recipe', async () => {
            await mountRow();
            const classes = [...kebabOf().classList];
            for (const required of [
                'focus-visible:ring-2',
                'focus-visible:ring-ring',
                'focus-visible:ring-offset-2',
                'focus-visible:ring-offset-background',
            ]) {
                expect(classes, required).toContain(required);
            }
        });
    });
});

describe('RowActions: disabled actions emit nothing', () => {
    const guarded = (handler: () => void): RowAction[] => [
        { label: 'Open', handler: vi.fn(), testid: 'open' },
        { label: 'Delete', handler, disabled: true, hint: 'last admin', testid: 'del' },
    ];

    it('by pointer: a press, a click and a pointer up on the row run nothing', async () => {
        const handler = vi.fn();
        await mountRow(guarded(handler));
        await openKebab();
        const row = item('del');
        fireEvent.pointerDown(row, { button: 0, pointerType: 'mouse' });
        fireEvent.pointerUp(row, { button: 0, pointerType: 'mouse' });
        await click(row);
        expect(handler).not.toHaveBeenCalled();
        expect(menuOf()).not.toBeNull();
    });

    it('by keyboard: Enter and Space on the row, and the arrows over it, run nothing', async () => {
        const handler = vi.fn();
        await mountRow(guarded(handler));
        await openKebab();
        const row = item('del');
        await press(row, 'Enter');
        await press(row, ' ');
        await press(item('open'), 'ArrowDown');
        // The arrow stopped at the last enabled row; the disabled one was never focused.
        expect(document.activeElement).toBe(item('open'));
        await press(document.activeElement, 'Enter');
        expect(handler).not.toHaveBeenCalled();
    });

    it('from the right-click menu too', async () => {
        const handler = vi.fn();
        const { row } = await mountRow(guarded(handler));
        await rightClick(row);
        await click(item('del'));
        await press(item('del'), 'Enter');
        expect(handler).not.toHaveBeenCalled();
        expect(menuOf()).not.toBeNull();
    });

    it('runs the enabled neighbour exactly once', async () => {
        const open = vi.fn();
        await mountRow([
            { label: 'Open', handler: open, testid: 'open' },
            { label: 'Delete', handler: vi.fn(), disabled: true, testid: 'del' },
        ]);
        await openKebab();
        await click(item('del'));
        await click(item('open'));
        expect(open).toHaveBeenCalledTimes(1);
    });
});

describe('RowActions: an empty list', () => {
    // The Vue family draws the kebab and the right-click path whatever the list holds, and an
    // open menu with no rows is an empty panel: no trigger is dropped and none is disabled.
    it('keeps the kebab and opens an empty panel, by the pointer and by the keyboard', async () => {
        await mountRow([]);
        expect(kebabOf().disabled).toBe(false);
        await openKebab();
        expect(menuOf()).not.toBeNull();
        expect(itemsOf()).toHaveLength(0);
        await press(document.activeElement, 'Escape');
        expect(menuOf()).toBeNull();

        act(() => kebabOf().focus());
        await press(kebabOf(), 'ArrowDown');
        expect(menuOf()).not.toBeNull();
        expect(itemsOf()).toHaveLength(0);
    });

    it('opens an empty panel from a right-click and closes it again, nothing thrown', async () => {
        const { row } = await mountRow([]);
        await rightClick(row);
        expect(menuOf()).not.toBeNull();
        expect(itemsOf()).toHaveLength(0);
        await press(document.activeElement, 'Escape');
        expect(menuOf()).toBeNull();
        expect(document.activeElement).toBe(kebabOf());
    });

    it('goes from an empty list to a list and back while open', async () => {
        const { rerender } = await mountRow([]);
        await openKebab();
        rerender(<RowActions actions={actions()} />);
        await settle();
        expect(labels()).toEqual(['Rename', 'Revoke']);
        rerender(<RowActions actions={[]} />);
        await settle();
        expect(itemsOf()).toHaveLength(0);
    });
});

describe('RowActions: what the React part adds', () => {
    it('lets a consumer className win through tailwind-merge', async () => {
        const { row } = await mountRow(actions(), { className: 'py-0 gap-1' });
        expect(row.classList.contains('py-0')).toBe(true);
        expect(row.classList.contains('py-2.5')).toBe(false);
        expect(row.classList.contains('gap-1')).toBe(true);
        expect(row.classList.contains('gap-3')).toBe(false);
        expect(row.classList.contains('border-b')).toBe(true);
    });

    it('lands a data attribute and an id on the row, as the Vue fallthrough does', async () => {
        const { row } = await mountRow(actions(), { 'data-testid': 'the-row', id: 'row-1' });
        expect(row.getAttribute('data-testid')).toBe('the-row');
        expect(row.getAttribute('id')).toBe('row-1');
    });

    it('does not let a consumer overwrite data-slot', async () => {
        const { row } = await mountRow(actions(), { 'data-slot': 'mine' });
        expect(row.getAttribute('data-slot')).toBe('row-actions');
    });

    it('lets an undefined consumer prop erase nothing the part writes', async () => {
        const { row } = await mountRow(actions(), {
            className: undefined,
            id: undefined,
            kebabTestid: undefined,
            menuLabel: undefined,
            kebabIcon: undefined,
            'data-slot': undefined,
        });
        expect(row.getAttribute('data-slot')).toBe('row-actions');
        expect(row.classList.contains('border-b')).toBe(true);
        expect(kebabOf().getAttribute('aria-label')).toBe('More actions');
        expect(kebabOf().textContent).toBe('⋮');
    });

    it('runs a consumer onContextMenu first, and still takes the right-click', async () => {
        const seen = vi.fn();
        const { row } = await mountRow(actions(), { onContextMenu: seen });
        await rightClick(row);
        expect(seen).toHaveBeenCalledTimes(1);
        expect(menuOf()).not.toBeNull();
    });

    // The panel is portalled to the body but React events follow the component tree, so a
    // right-click on the open panel bubbles to the row. It must not move or reopen the menu,
    // and must leave the browser's own menu alone, as the DOM-bubbling Vue row does.
    it('ignores a right-click inside its own open panel', async () => {
        const { row } = await mountRow();
        await rightClick(row, 40, 30);
        const anchor = body.querySelector<HTMLElement>('span[aria-haspopup="menu"]');
        expect(anchor?.style.left).toBe('40px');

        const event = createEvent.contextMenu(item('rename'), { clientX: 200, clientY: 200 });
        fireEvent(item('rename'), event);
        await settle();
        expect(event.defaultPrevented).toBe(false);
        expect(menuOf()).not.toBeNull();
        expect(anchor?.style.left).toBe('40px');
    });

    it('keeps the anchor out of the row, under the body, and the kebab expanded meanwhile', async () => {
        const { row } = await mountRow();
        await rightClick(row);
        const anchor = body.querySelector<HTMLElement>('span[aria-haspopup="menu"]');
        expect(anchor).not.toBeNull();
        expect(row.contains(anchor)).toBe(false);
        expect(anchor?.parentElement).toBe(body);
        // Both paths open one menu of this row, so the kebab says it is open on either, as the
        // Vue kebab does, and names the panel that is open.
        expect(kebabOf().getAttribute('aria-expanded')).toBe('true');
        expect(kebabOf().getAttribute('aria-controls')).toBe(menuOf()?.id);
        // Where the two packages still differ: the engine's `data-state` on the kebab is its own
        // root's, which stays closed on the cursor path; the Vue kebab says `open`.
        expect(kebabOf().getAttribute('data-state')).toBe('closed');
    });

    it('adds nothing to the body while it rests, however many rows there are', async () => {
        const host = document.createElement('div');
        body.appendChild(host);
        const before = body.children.length;
        render(
            <>
                {['a', 'b', 'c', 'd', 'e'].map((name) => (
                    <RowActions key={name} actions={actions()} kebabTestid={`kebab-${name}`} />
                ))}
            </>,
            { container: host },
        );
        await settle();
        expect(body.children.length).toBe(before);
        expect(body.querySelector('span[aria-haspopup]')).toBeNull();
    });

    it('opens the cursor menu at the point in one right press', async () => {
        const { row } = await mountRow();
        expect(body.querySelector('span[aria-haspopup]')).toBeNull();
        fireEvent.contextMenu(row, { clientX: 70, clientY: 50 });
        // Before any timer has run: the press itself mounted the root and opened it, so the panel
        // and the anchor are already on the page, and nothing waited for a later interaction.
        expect(menuOf()).not.toBeNull();
        expect(body.querySelector('span[aria-haspopup="menu"]')).not.toBeNull();
        await settle();
        expect(menuOf()).not.toBeNull();
        const anchor = body.querySelector<HTMLElement>('span[aria-haspopup="menu"]');
        expect(anchor?.style.left).toBe('70px');
        expect(anchor?.style.top).toBe('50px');
        expect(anchor?.getAttribute('aria-expanded')).toBe('true');
        expect(focusedTestid()).toBe('rename');
    });

    it('keeps the cursor menu a right press reopened between its close and the engine hand-back', async () => {
        const { row } = await mountRow();
        await rightClick(row, 40, 30);
        // Escape closes the menu, and the right press follows in the same tick, before the
        // engine's zero-delay hand-back that would take the second menu's root away.
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        fireEvent.contextMenu(row, { clientX: 120, clientY: 90 });
        await settle();
        expect(body.querySelectorAll('[role="menu"]')).toHaveLength(1);
        const anchors = body.querySelectorAll<HTMLElement>('span[aria-haspopup]');
        expect(anchors).toHaveLength(1);
        expect(anchors[0]!.style.left).toBe('120px');
        expect(kebabOf().getAttribute('aria-expanded')).toBe('true');
    });

    it('writes nothing to the kebab when the row is drawn again with its menu closed', async () => {
        function Parent() {
            const [n, setN] = useState(0);
            return (
                <>
                    <button data-testid="again" onClick={() => setN(n + 1)}>
                        {n}
                    </button>
                    <RowActions actions={actions()} />
                </>
            );
        }
        render(<Parent />);
        await settle();
        const seen: string[] = [];
        const observer = new MutationObserver((records) =>
            records.forEach((record) => seen.push(record.attributeName ?? '')),
        );
        observer.observe(kebabOf(), { attributes: true });
        fireEvent.click(body.querySelector('[data-testid="again"]')!);
        await settle();
        fireEvent.click(body.querySelector('[data-testid="again"]')!);
        await settle();
        observer.disconnect();
        expect(body.querySelector('[data-testid="again"]')?.textContent).toBe('2');
        expect(seen).toEqual([]);
    });

    it('takes the anchor away once the cursor menu has closed, and the kebab says so', async () => {
        const { row } = await mountRow();
        const before = body.children.length;
        await rightClick(row);
        await press(document.activeElement, 'Escape');
        expect(menuOf()).toBeNull();
        expect(document.activeElement).toBe(kebabOf());
        expect(body.querySelector('span[aria-haspopup]')).toBeNull();
        expect(body.children.length).toBe(before);
        expect(kebabOf().getAttribute('aria-expanded')).toBe('false');
        expect(kebabOf().hasAttribute('aria-controls')).toBe(false);

        // The kebab's own path is the engine's, unchanged, after a cursor menu has been and gone.
        await openKebab();
        expect(kebabOf().getAttribute('aria-expanded')).toBe('true');
        expect(kebabOf().getAttribute('aria-controls')).toBe(menuOf()?.id);
        await press(document.activeElement, 'Escape');
        expect(kebabOf().getAttribute('aria-expanded')).toBe('false');
        expect(kebabOf().hasAttribute('aria-controls')).toBe(false);
    });

    it('takes the anchor away after a left or right press outside and after a chosen row', async () => {
        const { row } = await mountRow();
        await rightClick(row);
        await outsidePress();
        expect(body.querySelector('span[aria-haspopup]')).toBeNull();
        // A right press outside leaves the focus alone, and the anchor goes all the same.
        await rightClick(row);
        fireEvent.pointerDown(document.body, { button: 2, pointerType: 'mouse' });
        await settle();
        expect(menuOf()).toBeNull();
        expect(body.querySelector('span[aria-haspopup]')).toBeNull();
        await rightClick(row);
        await click(item('rename'));
        expect(menuOf()).toBeNull();
        expect(body.querySelector('span[aria-haspopup]')).toBeNull();
        expect(kebabOf().getAttribute('aria-expanded')).toBe('false');
    });

    it('moves the right-click anchor to the new cursor when the menu is opened again', async () => {
        const { row } = await mountRow();
        await rightClick(row, 40, 30);
        await press(document.activeElement, 'Escape');
        await rightClick(row, 120, 90);
        const anchor = body.querySelector<HTMLElement>('span[aria-haspopup="menu"]');
        expect(anchor?.style.left).toBe('120px');
        expect(anchor?.style.top).toBe('90px');
    });

    it('names a right-click panel by the kebab label, as the kebab path does', async () => {
        const { row } = await mountRow(actions(), { menuLabel: 'Bike actions' });
        await rightClick(row);
        const labelledBy = menuOf()?.getAttribute('aria-labelledby');
        expect(labelledBy).toBeTruthy();
        expect(document.getElementById(labelledBy!)?.getAttribute('aria-label')).toBe(
            'Bike actions',
        );
    });

    it('draws and works the same under StrictMode, and stops listening when it unmounts', async () => {
        const add = vi.spyOn(window, 'addEventListener');
        const remove = vi.spyOn(window, 'removeEventListener');
        const handler = vi.fn();
        const { unmount } = render(
            <StrictMode>
                <RowActions actions={[{ label: 'Go', handler, testid: 'go' }]} />
            </StrictMode>,
        );
        await settle();
        await openKebab();
        const scrolls = (spy: typeof add) => spy.mock.calls.filter(([type]) => type === 'scroll');
        expect(scrolls(add).length).toBeGreaterThan(0);
        unmount();
        await settle();
        expect(scrolls(remove)).toHaveLength(scrolls(add).length);
        expect(menuOf()).toBeNull();
    });

    it('exports the part and the type, and nothing else from the family', () => {
        expect(Object.keys(family).sort()).toEqual(['RowActions']);
    });
});

describe('claimRowMenu', () => {
    it('closes whichever menu held the slot, and not itself', () => {
        const first = vi.fn();
        const second = vi.fn();
        const releaseFirst = claimRowMenu(first);
        const releaseSecond = claimRowMenu(second);
        expect(first).toHaveBeenCalledTimes(1);
        expect(second).not.toHaveBeenCalled();
        claimRowMenu(second);
        expect(second).not.toHaveBeenCalled();
        releaseFirst();
        releaseSecond();
    });

    it('lets a release of a menu that no longer holds the slot change nothing', () => {
        const first = vi.fn();
        const second = vi.fn();
        const releaseFirst = claimRowMenu(first);
        const releaseSecond = claimRowMenu(second);
        releaseFirst();
        const third = vi.fn();
        const releaseThird = claimRowMenu(third);
        expect(second).toHaveBeenCalledTimes(1);
        releaseSecond();
        releaseThird();
    });
});

// ADR 0024: both menus are portalled to the end of `body`, and so is the cursor menu's anchor;
// none of their events reaches the row or anything above it, as in the Vue family.
describe('RowActions: events from inside its portals', () => {
    it('keeps a press and a key in the kebab menu from the row and from a wrapper', async () => {
        const onClick = vi.fn();
        const onKeyDown = vi.fn();
        const wrapper = vi.fn();
        const rowActions = actions();
        render(
            <div onClick={wrapper} onKeyDown={wrapper}>
                <RowActions actions={rowActions} onClick={onClick} onKeyDown={onKeyDown}>
                    <span>Courier bike</span>
                </RowActions>
            </div>,
        );
        await settle();
        await openKebab();
        await press(item('rename'), 'ArrowDown');
        await click(item('rename'));
        expect(rowActions[0]!.handler).toHaveBeenCalledTimes(1);
        expect(onClick).not.toHaveBeenCalled();
        expect(onKeyDown).not.toHaveBeenCalled();
        expect(wrapper).not.toHaveBeenCalled();
    });

    it('hands a right-click inside the open menu neither to the row nor to its consumer', async () => {
        const onContextMenu = vi.fn();
        const { row } = await mountRow(actions(), { onContextMenu });
        await rightClick(row, 40, 30);
        expect(menuOf()).not.toBeNull();
        const anchor = [...body.querySelectorAll<HTMLElement>('span[aria-haspopup]')].find(
            (span) => span.style.position === 'fixed',
        )!;
        expect(anchor.style.left).toBe('40px');
        fireEvent.contextMenu(item('rename'), { clientX: 90, clientY: 70 });
        await settle();
        expect(anchor.style.left).toBe('40px');
        expect(menuOf()).not.toBeNull();
        // The one right-click on the row itself reached it; the one in the panel did not.
        expect(onContextMenu).toHaveBeenCalledTimes(1);
    });

    it('keeps an event on the cursor menu’s anchor from the row', async () => {
        const onClick = vi.fn();
        const { row } = await mountRow(actions(), { onClick });
        // The anchor exists only while the cursor menu is held.
        await rightClick(row);
        const anchor = [...body.querySelectorAll<HTMLElement>('span[aria-haspopup]')].find(
            (span) => span.style.position === 'fixed',
        )!;
        fireEvent.click(anchor);
        expect(onClick).not.toHaveBeenCalled();
    });
});

describe('RowActions link actions', () => {
    const linkActions: RowMenuAction[] = [
        { label: 'Assign mechanic', handler: vi.fn(), testid: 'assign' },
        { label: 'Open job card', href: '/jobs/1042', testid: 'open' },
        {
            label: 'Download invoice',
            href: '/invoices/1042.pdf',
            download: true,
            testid: 'invoice',
        },
        {
            label: 'Parts supplier',
            href: 'https://parts.example/1042',
            target: '_blank',
            testid: 'supplier',
            hint: 'New tab',
        },
        { label: 'Archive', href: '/jobs/1042/archive', disabled: true, testid: 'archive' },
        { label: 'Nowhere', href: '', testid: 'nowhere' },
        { label: 'Delete record', href: '/jobs/1042/delete', danger: true, testid: 'delete' },
    ];

    /** What an application's handler does: cancel the press and route. */
    function navigator() {
        return vi.fn((_to: string, event: { preventDefault: () => void }) =>
            event.preventDefault(),
        );
    }

    function pressOn(testid: string, init: MouseEventInit = {}) {
        const target = item(testid);
        const event = createEvent.click(target, { button: 0, ...init });
        fireEvent(target, event);
        return event;
    }

    // Fails if: a link action stops being a real anchor that is still a menu row.
    it('draws a link action as an anchor menu row', async () => {
        await mountRow(linkActions);
        await openKebab();
        const open = item('open');
        expect(open.tagName).toBe('A');
        expect(open.getAttribute('role')).toBe('menuitem');
        expect(open.getAttribute('href')).toBe('/jobs/1042');
        expect(open.getAttribute('data-slot')).toBe('menu-item');
    });

    // Fails if: a plain press is not handed over exactly once, or leaves the menu open.
    it('routes a plain press on a link row', async () => {
        const onNavigate = navigator();
        await mountRow(linkActions, { onNavigate });
        await openKebab();
        const event = pressOn('open');
        await settle();
        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onNavigate.mock.calls[0]![0]).toBe('/jobs/1042');
        expect(event.defaultPrevented).toBe(true);
        expect(menuOf()).toBeNull();
        expect(document.activeElement).toBe(kebabOf());
    });

    // Fails if: a link row is not routed through the link door, or leaves the menu open.
    it('routes a plain press on a link row through the link door', async () => {
        const navigate = vi.fn((_to: unknown, event: { preventDefault(): void }) =>
            event.preventDefault(),
        );
        render(
            <LinkDoorProvider door={{ navigate }}>
                <RowActions actions={linkActions}>
                    <span>Courier bike</span>
                </RowActions>
            </LinkDoorProvider>,
        );
        await settle();
        await openKebab();
        const event = pressOn('open');
        await settle();
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate.mock.calls[0]![0]).toBe('/jobs/1042');
        expect(event.defaultPrevented).toBe(true);
        expect(menuOf()).toBeNull();
    });

    // Fails if: a modified press is taken from the browser.
    it('leaves a modified press to the browser', async () => {
        const onNavigate = navigator();
        await mountRow(linkActions, { onNavigate });
        await openKebab();
        const event = pressOn('open', { metaKey: true });
        expect(onNavigate).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    // Fails if: an absolute address, a new-tab link or a download is handed to onNavigate.
    it('never routes an external, target or download link', async () => {
        const onNavigate = navigator();
        await mountRow(linkActions, { onNavigate });
        await openKebab();
        expect(item('invoice').getAttribute('download')).toBe('');
        expect(item('supplier').getAttribute('target')).toBe('_blank');
        for (const testid of ['invoice', 'supplier']) {
            if (menuOf() === null) await openKebab();
            expect(pressOn(testid).defaultPrevented, testid).toBe(false);
            await settle();
        }
        expect(onNavigate).not.toHaveBeenCalled();
    });

    // Fails if: a disabled or empty link row keeps an href the browser would follow.
    it('draws a disabled link row without an href', async () => {
        await mountRow(linkActions);
        await openKebab();
        for (const testid of ['archive', 'nowhere']) {
            expect(item(testid).hasAttribute('href'), testid).toBe(false);
            expect(item(testid).getAttribute('aria-disabled'), testid).toBe('true');
        }
    });

    // Fails if: a danger link row that cannot be followed keeps the destructive ink, which only
    // an enabled row draws (`MenuItem`'s tone): it is drawn disabled, and takes the plain fade.
    it('draws a danger link row with an empty or a script href disabled and untoned', async () => {
        await mountRow([
            { label: 'Scrap the frame', href: '', danger: true, testid: 'scrap-empty' },
            {
                label: 'Scrap the wheel',
                href: 'javascript:void(0)',
                danger: true,
                testid: 'scrap-script',
            },
            { label: 'Scrap the fork', href: '/jobs/1042/scrap', danger: true, testid: 'scrap' },
        ]);
        await openKebab();
        for (const testid of ['scrap-empty', 'scrap-script']) {
            expect(item(testid).hasAttribute('href'), testid).toBe(false);
            expect(item(testid).getAttribute('aria-disabled'), testid).toBe('true');
            expect(item(testid).classList.contains('text-destructive'), testid).toBe(false);
        }
        expect(item('scrap').classList.contains('text-destructive')).toBe(true);
    });

    // Fails if: a new-tab link loses rel="noopener".
    it('adds rel="noopener" to a new-tab link', async () => {
        await mountRow(linkActions);
        await openKebab();
        expect(item('supplier').getAttribute('rel')).toBe('noopener');
    });

    // Fails if: a link row loses the hint or the danger ink a command row draws.
    it('gives a link row its hint and danger ink', async () => {
        await mountRow(linkActions);
        await openKebab();
        const hint = document.getElementById(item('supplier').getAttribute('aria-describedby')!);
        expect(hint?.textContent).toBe('New tab');
        expect(item('delete').classList).toContain('text-destructive');
    });
});

// Pinned from the shipped sources before the action icons and the second right-click: a row and
// its panel without any of the new fields render what they rendered. Generated ids are masked.
describe('RowActions without the new fields', () => {
    const mask = (html: string): string =>
        html
            .replace(/ (id|aria-controls|aria-labelledby|aria-describedby)="[^"]*"/g, ' $1="…"')
            .replace(/\s+style="[^"]*"/g, '')
            // Where floating-ui put the panel is layout, not markup, and jsdom's layout leaks.
            .replace(/ data-(side|align)="[^"]*"/g, '');

    const pinned = (): RowMenuAction[] => [
        { label: 'Rename', handler: () => {}, testid: 'rename' },
        { label: 'Open job card', href: 'https://parts.example/1042', target: '_blank' },
        { label: 'Archive', handler: () => {}, disabled: true, hint: 'Closed jobs only' },
        { label: 'Delete', handler: () => {}, danger: true },
    ];

    it("keeps today's menu without icons", async () => {
        const { row } = await mountRow(pinned());
        expect(mask(row.outerHTML)).toMatchInlineSnapshot(
            `"<div data-slot="row-actions" class="border-border relative flex items-center gap-3 border-b py-2.5 last:border-b-0"><span data-testid="row-content">Courier bike</span><button data-slot="row-actions-trigger" data-testid="kebab" aria-label="More actions" class="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded-md px-1.5 py-0.5 text-lg leading-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2" type="button" id="…" aria-haspopup="menu" aria-expanded="false" data-state="closed">⋮</button></div>"`,
        );

        await rightClick(row);
        expect(mask(menuOf()!.outerHTML)).toMatchInlineSnapshot(
            `"<div role="menu" aria-orientation="vertical" data-state="open" data-radix-menu-content="" dir="ltr" id="…" aria-labelledby="…" data-slot="menu-content" class="bg-popover text-popover-foreground ring-foreground/10 z-50 max-h-(--reka-dropdown-menu-content-available-height) overflow-x-hidden overflow-y-auto rounded-lg p-1 shadow-md ring-1 outline-none min-w-36" tabindex="-1" data-orientation="vertical"><div role="menuitem" data-testid="rename" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap" tabindex="0" data-orientation="vertical" data-radix-collection-item="" data-highlighted=""><span>Rename</span></div><a href="https://parts.example/1042" target="_blank" rel="noopener" role="menuitem" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap" tabindex="-1" data-orientation="vertical" data-radix-collection-item=""><span>Open job card</span></a><div role="menuitem" aria-disabled="true" data-disabled="" aria-labelledby="…" aria-describedby="…" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap" tabindex="-1" data-orientation="vertical" data-radix-collection-item=""><span id="…">Archive</span><span id="…" class="text-[11px]">Closed jobs only</span></div><div role="menuitem" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap text-destructive" tabindex="-1" data-orientation="vertical" data-radix-collection-item=""><span>Delete</span></div></div>"`,
        );
    });
});

describe('RowActions, the second right-click and the browser menu', () => {
    const fixActions = (): RowAction[] => [
        { label: 'Fit new chain', handler: vi.fn(), testid: 'chain' },
    ];
    const quoteActions = (): RowAction[] => [
        { label: 'Send quote', handler: vi.fn(), testid: 'quote' },
    ];

    function mountTwo(second: ReactNode = <span data-testid="second">Cargo bike</span>) {
        return render(
            <>
                <RowActions actions={fixActions()} data-testid="first-row">
                    <span>Courier bike</span>
                </RowActions>
                <RowActions actions={quoteActions()}>{second}</RowActions>
            </>,
        );
    }

    const contextOn = (target: Element, clientX = 200, clientY = 60): MouseEvent => {
        const event = new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            clientX,
            clientY,
        });
        act(() => {
            target.dispatchEvent(event);
        });
        return event;
    };

    /** The press that comes before a right-click's `contextmenu`; the engine reads the button. */
    const rightPress = (target: Element, clientX = 0, clientY = 0) =>
        fireEvent.pointerDown(target, { button: 2, pointerType: 'mouse', clientX, clientY });

    const anchorLeft = (): string =>
        [...body.querySelectorAll<HTMLElement>('span[aria-hidden="true"]')]
            .filter(
                (span) =>
                    span.style.position === 'fixed' && !span.hasAttribute('data-radix-focus-guard'),
            )
            .map((span) => span.style.left)
            .join(',');

    /** A row's box, where jsdom lays nothing out. */
    const boxAt = (el: Element, left: number, top: number): void => {
        vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
            x: left,
            y: top,
            left,
            top,
            right: left + 400,
            bottom: top + 40,
            width: 400,
            height: 40,
            toJSON: () => ({}),
        } as DOMRect);
    };

    const rows = () => [...body.querySelectorAll<HTMLElement>('[data-slot="row-actions"]')];

    // The modal menu puts `pointer-events: none` on the body, so a browser delivers the second
    // right-click to the root element and the row never hears it: this is the real gesture. The
    // row is found by its box, so no hit test is stubbed.
    it('switches to the second target in one right-click', async () => {
        mountTwo();
        await settle();
        const [first, second] = rows();
        boxAt(first!, 0, 0);
        boxAt(second!, 0, 50);
        await rightClick(first!);
        expect(labels()).toEqual(['Fit new chain']);
        expect(document.body.style.pointerEvents).toBe('none');
        rightPress(document.documentElement, 220, 70);
        const event = contextOn(document.documentElement, 220, 70);
        await settle();

        expect(event.defaultPrevented).toBe(true);
        expect(body.querySelectorAll('[role="menu"]')).toHaveLength(1);
        expect(labels()).toEqual(['Send quote']);
        expect(anchorLeft()).toBe('220px');
        expect(focusedTestid()).toBe('quote');
    });

    // Fails if: the move leaves the held press marked, so the next close drops focus to the body.
    it('returns focus to the kebab after the menu was moved on its own row', async () => {
        const { row } = await mountRow(fixActions(), {});
        boxAt(row, 0, 0);
        await rightClick(row, 40, 30);
        rightPress(document.documentElement, 260, 30);
        contextOn(document.documentElement, 260, 30);
        await settle();
        expect(menuOf()).not.toBeNull();
        await press(document.activeElement, 'Escape');
        await settle();
        expect(document.activeElement).toBe(kebabOf());
    });

    // Fails if: after a switch the second menu's close drops focus to the body.
    it("returns focus to the second row's kebab after a switch", async () => {
        mountTwo();
        await settle();
        const [first, second] = rows();
        boxAt(first!, 0, 0);
        boxAt(second!, 0, 50);
        await rightClick(first!);
        rightPress(document.documentElement, 220, 70);
        contextOn(document.documentElement, 220, 70);
        await settle();
        await press(document.activeElement, 'Escape');
        await settle();
        expect(document.activeElement).toBe(second!.querySelector('[data-testid="kebab"]'));
    });

    // Fails if: a right press outside every row dismisses the menu and leaves focus on the body.
    it('returns focus to the kebab after a right press outside every row', async () => {
        const { row } = await mountRow(fixActions(), {});
        boxAt(row, 0, 0);
        await rightClick(row);
        rightPress(document.documentElement, 500, 500);
        contextOn(document.documentElement, 500, 500);
        await settle();
        expect(menuOf()).toBeNull();
        expect(document.activeElement).toBe(kebabOf());
    });

    // Fails if: ctrl+left outside macOS (an ordinary click there) is held for a contextmenu that
    // never follows, so the open menu stays.
    it('dismisses the menu on a ctrl+left press on another row outside macOS', async () => {
        vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Win32');
        mountTwo();
        await settle();
        const [first, second] = rows();
        boxAt(first!, 0, 0);
        boxAt(second!, 0, 50);
        await rightClick(first!);
        fireEvent.pointerDown(document.documentElement, {
            button: 0,
            ctrlKey: true,
            pointerType: 'mouse',
            clientX: 20,
            clientY: 60,
        });
        await settle();
        expect(menuOf()).toBeNull();
    });

    // Fails if: a consumer's listener on another row can veto the switch: the document's capture
    // listener runs ahead of it and does not read its prevented default (ADR 0025's exception).
    it("switches ahead of a consumer's contextmenu handler on the other row, whatever it vetoes", async () => {
        const heard: boolean[] = [];
        render(
            <>
                <RowActions actions={fixActions()} data-testid="first-row">
                    <span>Courier bike</span>
                </RowActions>
                <RowActions
                    actions={quoteActions()}
                    onContextMenu={(event) => {
                        heard.push(event.defaultPrevented);
                        event.preventDefault();
                    }}
                >
                    <span data-testid="second">Cargo bike</span>
                </RowActions>
            </>,
        );
        await settle();
        await rightClick(body.querySelector('[data-testid="first-row"]')!);
        const inner = body.querySelector('[data-testid="second"]')!;
        rightPress(inner);
        contextOn(inner);
        await settle();
        expect(heard).toEqual([true]);
        expect(labels()).toEqual(['Send quote']);
    });

    it('switches when the second row hears the press itself', async () => {
        mountTwo();
        await settle();
        await rightClick(body.querySelector('[data-testid="first-row"]')!);
        const inner = body.querySelector('[data-testid="second"]')!;
        rightPress(inner);
        const event = contextOn(inner, 200, 60);
        await settle();

        expect(event.defaultPrevented).toBe(true);
        expect(body.querySelectorAll('[role="menu"]')).toHaveLength(1);
        expect(labels()).toEqual(['Send quote']);
    });

    it('moves the open menu on a second right-click on the same row', async () => {
        const { row } = await mountRow(fixActions(), {});
        await rightClick(row, 40, 30);
        const inner = row.querySelector('[data-testid="row-content"]')!;
        rightPress(inner);
        contextOn(inner, 260, 40);
        await settle();

        expect(body.querySelectorAll('[role="menu"]')).toHaveLength(1);
        expect(anchorLeft()).toBe('260px');
    });

    it('holds the menu open only for a right press aimed at a registered target', async () => {
        const { row } = await mountRow();
        const inner = row.querySelector('[data-testid="row-content"]')!;
        const at = (target: Element, init: MouseEventInit) => {
            const original = new MouseEvent('pointerdown', { bubbles: true, ...init });
            target.dispatchEvent(original);
            return new CustomEvent('interact', { detail: { originalEvent: original } });
        };
        expect(pressSwitchesMenu(at(inner, { button: 2 }))).toBe(true);
        vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Win32');
        expect(pressSwitchesMenu(at(inner, { button: 0, ctrlKey: true }))).toBe(false);
        vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
        expect(pressSwitchesMenu(at(inner, { button: 0, ctrlKey: true }))).toBe(true);
        expect(pressSwitchesMenu(at(inner, { button: 0 }))).toBe(false);
        expect(pressSwitchesMenu(at(document.body, { button: 2 }))).toBe(false);
    });

    it("keeps the browser's menu on a link, an image and a selection", async () => {
        render(
            <RowActions actions={fixActions()}>
                <a data-testid="link" href="/jobs/1042">
                    Job 1042
                </a>
                <img data-testid="photo" alt="Front wheel" src="data:," />
                <span data-testid="text">Courier bike</span>
            </RowActions>,
        );
        await settle();
        for (const testid of ['link', 'photo']) {
            const event = contextOn(body.querySelector(`[data-testid="${testid}"]`)!);
            await settle();
            expect(event.defaultPrevented).toBe(false);
            expect(menuOf()).toBeNull();
        }
        const text = body.querySelector('[data-testid="text"]')!;
        // A selection that was there when the right press went down keeps the browser's menu.
        window.getSelection()!.selectAllChildren(text);
        rightPress(text);
        const selected = contextOn(text);
        await settle();
        expect(selected.defaultPrevented).toBe(false);
        expect(menuOf()).toBeNull();
        window.getSelection()!.removeAllRanges();

        rightPress(text);
        const plain = contextOn(text);
        await settle();
        expect(plain.defaultPrevented).toBe(true);
        expect(menuOf()).not.toBeNull();
    });

    // Fails if: the word a right-click selects on macOS (made after the press went down, before
    // the contextmenu) hands the browser's menu to an ordinary right-click on the row's text, or a
    // contextmenu from the keyboard reads a selection and opens nothing.
    it('opens the row menu for a selection the gesture made, or one no press went down in', async () => {
        const { row } = await mountRow(fixActions(), {});
        const text = row.querySelector('[data-testid="row-content"]')!;
        rightPress(text);
        window.getSelection()!.selectAllChildren(text);
        const word = contextOn(text);
        await settle();
        expect(word.defaultPrevented).toBe(true);
        expect(menuOf()).not.toBeNull();
        await press(document.activeElement, 'Escape');
        await settle();

        window.getSelection()!.selectAllChildren(text);
        const fromKey = contextOn(text);
        await settle();
        expect(fromKey.defaultPrevented).toBe(true);
        expect(menuOf()).not.toBeNull();
        window.getSelection()!.removeAllRanges();
    });

    it("keeps the browser's menu in a field inside the row", async () => {
        render(
            <RowActions actions={fixActions()}>
                <input data-testid="field" aria-label="Note" />
                <textarea data-testid="notes" aria-label="Notes" />
            </RowActions>,
        );
        await settle();
        for (const testid of ['field', 'notes']) {
            const event = contextOn(body.querySelector(`[data-testid="${testid}"]`)!);
            await settle();
            expect(event.defaultPrevented).toBe(false);
            expect(menuOf()).toBeNull();
        }
    });

    it("closes the open menu and keeps the browser's on a link in another row", async () => {
        mountTwo(
            <a data-testid="link" href="/q/7">
                Quote 7
            </a>,
        );
        await settle();
        await rightClick(body.querySelector('[data-testid="first-row"]')!);
        const link = body.querySelector('[data-testid="link"]')!;
        rightPress(link);
        const event = contextOn(link);
        await settle();

        expect(event.defaultPrevented).toBe(false);
        expect(menuOf()).toBeNull();
    });

    it("draws an action's icon before its label, hidden from assistive technology", async () => {
        function Wrench({ className, ...rest }: { className?: string }) {
            return <svg data-testid="wrench" viewBox="0 0 24 24" className={className} {...rest} />;
        }
        const { row } = await mountRow([
            { label: 'Service', handler: vi.fn(), icon: Wrench, testid: 'service' },
        ]);
        await rightClick(row);
        const glyph = item('service').querySelector('[data-testid="wrench"]')!;
        expect(glyph.getAttribute('class')).toBe('size-3.5 shrink-0 opacity-80');
        expect(glyph.getAttribute('aria-hidden')).toBe('true');
        expect(glyph.nextElementSibling?.textContent).toBe('Service');
        expect(glyph.parentElement!.className).toBe('flex items-center gap-2.5');
        expect(item('service').textContent).toBe('Service');
    });

    // Fails if: a link row that was live before the address rule (a mail, a call, a file not yet
    // stored) is drawn dead, or one whose scheme runs script is drawn live.
    it('draws a link row with a script address, and only that, as a row with no href', async () => {
        const { row } = await mountRow([
            { label: 'Run', href: 'java\tscript:alert(1)', testid: 'script' },
            { label: 'Page', href: ' data:text/html,<p>x</p>', testid: 'data' },
            { label: 'Old', href: 'VBScript:msgbox(1)', testid: 'vb' },
            { label: 'Mail', href: 'mailto:bench@workshop.example', testid: 'mail' },
            { label: 'Call', href: 'tel:+4930123456', testid: 'call' },
            {
                label: 'Export',
                href: 'blob:https://workshop.example/7f',
                download: 'jobs.csv',
                testid: 'file',
            },
            { label: 'Job card', href: '/jobs/1042', testid: 'path' },
            { label: 'Supplier', href: 'HTTPS://parts.example', testid: 'web' },
        ]);
        await rightClick(row);
        for (const testid of ['script', 'data', 'vb']) {
            expect(item(testid).hasAttribute('href')).toBe(false);
            expect(item(testid).getAttribute('aria-disabled')).toBe('true');
        }
        expect(item('mail').getAttribute('href')).toBe('mailto:bench@workshop.example');
        expect(item('call').getAttribute('href')).toBe('tel:+4930123456');
        expect(item('file').getAttribute('href')).toBe('blob:https://workshop.example/7f');
        expect(item('file').getAttribute('download')).toBe('jobs.csv');
        expect(item('path').getAttribute('href')).toBe('/jobs/1042');
        expect(item('web').getAttribute('href')).toBe('HTTPS://parts.example');
    });

    it("keeps a consumer's ref on the row: an object, a function and one with a cleanup", async () => {
        const object = { current: null as HTMLDivElement | null };
        const calls: (HTMLDivElement | null)[] = [];
        const cleanup = vi.fn();
        const { unmount } = render(
            <>
                <RowActions actions={fixActions()} ref={object} />
                <RowActions actions={fixActions()} ref={(node) => void calls.push(node)} />
                <RowActions
                    actions={fixActions()}
                    ref={(node) => {
                        calls.push(node);
                        return cleanup;
                    }}
                />
            </>,
        );
        await settle();
        expect(object.current?.dataset.slot).toBe('row-actions');
        expect(calls.filter((node) => node !== null)).toHaveLength(2);
        unmount();
        expect(object.current).toBeNull();
        expect(cleanup).toHaveBeenCalledTimes(1);
        expect(calls.at(-1)).toBeNull();
    });
});

// A handler that takes its own row out of the list and then puts focus somewhere itself (a field
// of the page, once the list has redrawn): that focus is the handler's, and the menu's hand-back,
// which runs after the row has gone, leaves it there.
describe('RowActions, a handler that removes its own row and moves focus', () => {
    for (const how of ['in a microtask', 'on a timer'] as const) {
        for (const via of ['the pointer', 'the kebab'] as const) {
            // Fails if: the hand-back after the row left puts focus back where it was before the
            // menu opened, over the focus the handler placed.
            it(`keeps the focus the handler placed ${how}, opened from ${via}`, async () => {
                function Bench() {
                    const [rows, setRows] = useState([1, 2]);
                    return (
                        <div>
                            <input data-testid="field" aria-label="Note" />
                            <button type="button" data-testid="before">
                                Bench
                            </button>
                            {rows.map((id) => (
                                <RowActions
                                    key={id}
                                    data-testid={`row-${id}`}
                                    kebabTestid={`kebab-${id}`}
                                    actions={[
                                        {
                                            label: 'Move to done',
                                            testid: `move-${id}`,
                                            handler: () => {
                                                setRows((now) => now.filter((r) => r !== id));
                                                const focusField = () => item('field').focus();
                                                if (how === 'in a microtask') {
                                                    queueMicrotask(focusField);
                                                } else {
                                                    setTimeout(focusField, 0);
                                                }
                                            },
                                        },
                                    ]}
                                >
                                    <span>Job {id}</span>
                                </RowActions>
                            ))}
                        </div>
                    );
                }
                render(<Bench />);
                await settle();
                act(() => item('before').focus());
                if (via === 'the pointer') {
                    await rightClick(item('row-1'), 20, 20);
                } else {
                    await openKebab('kebab-1');
                }
                await click(item('move-1'));
                await act(() => new Promise<void>((resolve) => setTimeout(resolve, 60)));
                expect(menuOf()).toBeNull();
                expect(document.activeElement).toBe(item('field'));
            });
        }
    }
});

describe('RowActions: the kebab tooltip', () => {
    /** The accessible name: `aria-labelledby`, else `aria-label`, else the text. */
    function nameOf(el: Element): string {
        const ids = el.getAttribute('aria-labelledby');
        if (ids) {
            return ids
                .split(/\s+/)
                .map((id) => document.getElementById(id)?.textContent ?? '')
                .join(' ')
                .replace(/\s+/g, ' ')
                .trim();
        }
        return el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '';
    }

    // Pinned before the tooltip: a row that does not ask for one draws exactly this.
    it('draws what it drew without `kebabTooltip`', async () => {
        const { container } = await mountRow();
        const mask = (html: string): string => html.replace(/ id="[^"]*"/g, ' id="…"');
        expect(mask(container.innerHTML)).toMatchInlineSnapshot(
            `"<div data-slot="row-actions" class="border-border relative flex items-center gap-3 border-b py-2.5 last:border-b-0"><span data-testid="row-content">Courier bike</span><button data-slot="row-actions-trigger" data-testid="kebab" aria-label="More actions" class="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded-md px-1.5 py-0.5 text-lg leading-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2" type="button" id="…" aria-haspopup="menu" aria-expanded="false" data-state="closed">⋮</button></div>"`,
        );
    });

    // Fails if: the tooltip names the kebab a second time, or describes it with its own name.
    it('names the kebab once, from its own name, and does not describe it', async () => {
        await mountRow(actions(), { kebabTooltip: true, menuLabel: 'Job actions' });
        const kebab = kebabOf();
        expect(kebab.hasAttribute('aria-label')).toBe(false);
        expect(nameOf(kebab)).toBe('Job actions');
        act(() => kebab.focus());
        await settle();
        expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toContain(
            'Job actions',
        );
        expect(kebab.hasAttribute('aria-describedby')).toBe(false);
    });

    // Fails if: the contract's word stops naming a kebab with no `menuLabel`.
    it("takes the contract's word when no menuLabel is given", async () => {
        await mountRow(actions(), { kebabTooltip: true });
        expect(nameOf(kebabOf())).toBe('More actions');
    });

    // Fails if: the tooltip wraps the kebab in an element, so the density and touch rules'
    // `[data-slot='row-actions'] > [data-slot='row-actions-trigger']` no longer reach it.
    it('keeps the kebab a direct child of the row', async () => {
        const { row } = await mountRow(actions(), { kebabTooltip: true });
        expect(kebabOf().parentElement).toBe(row);
        expect(
            row.querySelector(':scope > [data-slot="row-actions-trigger"][data-testid="kebab"]'),
        ).toBe(kebabOf());
    });

    // Fails if: the kebab under a tooltip stops opening its menu.
    it('still opens the menu', async () => {
        await mountRow(actions(), { kebabTooltip: true });
        await openKebab();
        expect(labels()).toEqual(['Rename', 'Revoke']);
        expect(kebabOf().getAttribute('aria-expanded')).toBe('true');
    });
});

describe('RowActions: a submenu row', () => {
    const submenu = (toBench: () => void): RowMenuAction[] => [
        { label: 'Rename', handler: () => {}, testid: 'rename' },
        {
            label: 'Move to',
            testid: 'move-to',
            children: [
                { label: 'Bench one', handler: toBench, testid: 'bench-one' },
                { label: 'Bench two', handler: () => {}, testid: 'bench-two', disabled: true },
            ],
        },
        { label: 'Nowhere', testid: 'nowhere', children: [] },
    ];

    it('opens its rows with ArrowRight, runs the chosen one and hands the focus back', async () => {
        const toBench = vi.fn();
        await mountRow(submenu(toBench));
        await openKebab();
        const trigger = item('move-to');
        expect(trigger.dataset.slot).toBe('menu-sub-trigger');
        expect(body.querySelector('[data-testid="bench-one"]')).toBeNull();
        trigger.focus();
        await press(trigger, 'ArrowRight');
        expect(body.querySelector('[data-slot="menu-sub-content"]')).not.toBeNull();
        expect(item('bench-two').hasAttribute('data-disabled')).toBe(true);
        await click(item('bench-one'));
        expect(toBench).toHaveBeenCalledTimes(1);
        expect(menuOf()).toBeNull();
        expect(focusedTestid()).toBe('kebab');
    });

    // Fails if: a submenu's row loses `danger`, which is `MenuItem`'s destructive tone on an
    // enabled row and the plain fade on a disabled one, as at the top level.
    it('draws a danger row of a submenu in the destructive tone, and a disabled one untoned', async () => {
        await mountRow([
            {
                label: 'Move to',
                testid: 'move-to',
                children: [
                    { label: 'Scrap bin', handler: () => {}, danger: true, testid: 'scrap' },
                    {
                        label: 'Old scrap bin',
                        handler: () => {},
                        danger: true,
                        disabled: true,
                        testid: 'old-scrap',
                    },
                    { label: 'Bench one', handler: () => {}, testid: 'bench-one' },
                ],
            },
        ]);
        await openKebab();
        item('move-to').focus();
        await press(item('move-to'), 'ArrowRight');
        expect(item('scrap').classList.contains('text-destructive')).toBe(true);
        expect(item('scrap').textContent).toBe('Scrap bin');
        expect(item('old-scrap').classList.contains('text-destructive')).toBe(false);
        expect(item('old-scrap').hasAttribute('data-disabled')).toBe(true);
        expect(item('bench-one').classList.contains('text-destructive')).toBe(false);
    });

    it('draws a submenu with no rows as disabled', async () => {
        await mountRow(submenu(() => {}));
        await openKebab();
        expect(item('nowhere').hasAttribute('data-disabled')).toBe(true);
    });

    it('closes the sub-panel with ArrowLeft and puts the focus back on its row', async () => {
        await mountRow(submenu(() => {}));
        await openKebab();
        item('move-to').focus();
        await press(item('move-to'), 'ArrowRight');
        expect(document.activeElement).toBe(item('bench-one'));
        await press(item('bench-one'), 'ArrowLeft');
        await settle();
        expect(body.querySelector('[data-slot="menu-sub-content"]')).toBeNull();
        expect(menuOf()).not.toBeNull();
        expect(focusedTestid()).toBe('move-to');
    });

    it('follows a right-to-left page: ArrowLeft opens the sub-panel and ArrowRight closes it', async () => {
        body.setAttribute('dir', 'rtl');
        try {
            await mountRow(submenu(() => {}));
            await openKebab();
            item('move-to').focus();
            await press(item('move-to'), 'ArrowRight');
            expect(body.querySelector('[data-slot="menu-sub-content"]')).toBeNull();
            await press(item('move-to'), 'ArrowLeft');
            expect(document.activeElement).toBe(item('bench-one'));
            await press(item('bench-one'), 'ArrowRight');
            await settle();
            expect(body.querySelector('[data-slot="menu-sub-content"]')).toBeNull();
            expect(focusedTestid()).toBe('move-to');
        } finally {
            body.removeAttribute('dir');
        }
    });

    it('draws a command that carries children as a command, and leaves a link out of a submenu', async () => {
        const run = vi.fn();
        const odd = [
            { label: 'Rename', handler: run, testid: 'rename', children: [] },
            {
                label: 'Move to',
                testid: 'move-to',
                children: [{ label: 'The shop page', href: '/shop', testid: 'shop' }],
            },
        ] as unknown as RowMenuAction[];
        await mountRow(odd);
        await openKebab();
        expect(item('rename').dataset.slot).toBe('menu-item');
        await click(item('rename'));
        expect(run).toHaveBeenCalledOnce();
        await openKebab();
        // Its one row is a link, which a submenu does not draw, so it has no rows and is disabled.
        expect(item('move-to').hasAttribute('data-disabled')).toBe(true);
        expect(body.querySelector('[data-testid="shop"]')).toBeNull();
    });
});

describe('a busy row', () => {
    const Glyph = () => <svg data-testid="glyph" />;
    const spinner = (testid: string) => item(testid).querySelector('[data-slot="spinner"]');

    it('shows a spinner for its glyph, stays in the path of the arrows and is refused', async () => {
        const handler = vi.fn();
        await mountRow([
            { label: 'Print', testid: 'print', busy: true, icon: Glyph, handler },
            { label: 'Rename', testid: 'rename', handler },
        ]);
        await openKebab();
        expect(focusedTestid()).toBe('print');
        expect(item('print').getAttribute('aria-busy')).toBe('true');
        expect(item('print').getAttribute('aria-disabled')).toBe('true');
        expect(item('print').hasAttribute('data-disabled')).toBe(false);
        expect(spinner('print')).not.toBeNull();
        expect(item('print').querySelector('[data-testid="glyph"]')).toBeNull();
        expect(spinner('rename')).toBeNull();

        await click(item('print'));
        await press(item('print'), 'Enter');
        expect(handler).not.toHaveBeenCalled();
        expect(menuOf()).not.toBeNull();
    });

    it('is an ordinary row again once it is done, and disabled wins over it', async () => {
        const handler = vi.fn();
        const row = (busy: boolean): RowMenuAction[] => [
            { label: 'Print', testid: 'print', busy, handler },
            { label: 'Delete', testid: 'delete', busy: true, disabled: true, handler },
        ];
        const { rerender } = await mountRow(row(true));
        await openKebab();
        expect(spinner('delete')).toBeNull();
        expect(item('delete').hasAttribute('data-disabled')).toBe(true);
        rerender(<RowActions actions={row(false)}>Courier bike</RowActions>);
        expect(item('print').hasAttribute('aria-disabled')).toBe(false);
        expect(item('print').hasAttribute('aria-busy')).toBe(false);
        await click(item('print'));
        expect(handler).toHaveBeenCalledOnce();
    });

    it('shows on the row of the submenu that holds it, which still opens', async () => {
        await mountRow([
            {
                label: 'Move',
                testid: 'move',
                children: [{ label: 'Shelf A', testid: 'a', busy: true, handler: vi.fn() }],
            },
        ]);
        await openKebab();
        expect(spinner('move')).not.toBeNull();
        expect(item('move').hasAttribute('aria-disabled')).toBe(false);
        await press(item('move'), 'ArrowRight');
        expect(item('a').getAttribute('aria-disabled')).toBe('true');
    });
});
