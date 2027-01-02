import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
// The package barrel, not `./RowActions.vue`: the slot test below has to mount what a consumer
// mounts. A slot that is tested through an inner file and never reaches the public export is
// the one Critical the previous slice shipped.
import { ConfirmDialog, RowActions, type RowAction, type RowMenuAction } from '../../index';
import { pressSwitchesMenu } from '@noix-dev/brix-core';
import { createLinkDoor, type LinkDoor } from '../../linkDoor';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const actions: RowAction[] = [
    { label: 'Rename', handler: vi.fn(), testid: 'rename' },
    { label: 'Revoke', handler: vi.fn(), danger: true, testid: 'revoke' },
];

// Attached to the document: reka-ui portals the open menu to <body>, and focus only moves
// between elements that are in the document.
function mountRow(rowActions: RowAction[] = actions, props: Record<string, unknown> = {}) {
    const wrapper = mount(RowActions, {
        props: { actions: rowActions, ...props },
        slots: { default: '<span data-testid="row-content">Courier bike</span>' },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const kebabOf = (wrapper: VueWrapper, testid = 'kebab') =>
    wrapper.get<HTMLButtonElement>(`[data-testid="${testid}"]`);

const menuOf = (): HTMLElement | null => document.body.querySelector<HTMLElement>('[role="menu"]');

const itemsOf = (): HTMLElement[] => [
    ...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
];

const labels = (): string[] => itemsOf().map((item) => item.textContent?.trim() ?? '');

const item = (testid: string): HTMLElement =>
    document.body.querySelector<HTMLElement>(`[data-testid="${testid}"]`) as HTMLElement;

async function openKebab(wrapper: VueWrapper): Promise<void> {
    await kebabOf(wrapper).trigger('click');
    await flushPromises();
}

async function rightClick(wrapper: VueWrapper, clientX = 40, clientY = 30): Promise<void> {
    await wrapper.trigger('contextmenu', { clientX, clientY });
    await flushPromises();
}

/** A key pressed on the element that holds focus, the way a keyboard delivers it. */
async function press(target: Element | null, key: string): Promise<void> {
    target?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await flushPromises();
}

/** Reka hands focus back on a zero-delay timer once the menu is gone. */
const afterFocusReturn = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 10));
    await flushPromises();
};

const focusedTestid = (): string | undefined =>
    (document.activeElement as HTMLElement).dataset.testid;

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
    it('renders the row content with a visible kebab and no open menu', () => {
        const wrapper = mountRow();
        expect(wrapper.find('[data-testid="row-content"]').exists()).toBe(true);
        expect(kebabOf(wrapper).isVisible()).toBe(true);
        expect(menuOf()).toBeNull();
    });

    it('names its slot, so a table density can drop the list padding inside a table cell', () => {
        const wrapper = mountRow();
        expect(wrapper.attributes('data-slot')).toBe('row-actions');
        // The density rule reaches the kebab as the row's direct child button.
        expect(kebabOf(wrapper).element.parentElement).toBe(wrapper.element);
    });

    it('names the kebab from the label contract by default', () => {
        const wrapper = mountRow();
        expect(kebabOf(wrapper).attributes('aria-label')).toBe('More actions');
    });

    it('takes the kebab label from a host that provides the contract', () => {
        const host = defineComponent({
            setup() {
                provideUiLabels({ moreActions: 'Actions supplémentaires' });
                return () => h(RowActions, { actions });
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        mounted.push(wrapper);
        expect(kebabOf(wrapper).attributes('aria-label')).toBe('Actions supplémentaires');
    });

    it('renders a caller-supplied menuLabel as the kebab aria-label', () => {
        const wrapper = mountRow(actions, { menuLabel: 'Bike actions' });
        expect(kebabOf(wrapper).attributes('aria-label')).toBe('Bike actions');
    });

    it('marks the kebab as a menu trigger', async () => {
        const wrapper = mountRow();
        const kebab = kebabOf(wrapper);
        expect(kebab.attributes('aria-haspopup')).toBe('menu');
        expect(kebab.attributes('aria-expanded')).toBe('false');
        await openKebab(wrapper);
        expect(kebab.attributes('aria-expanded')).toBe('true');
    });

    it('opens the menu with all actions from the kebab button', async () => {
        const wrapper = mountRow();
        await openKebab(wrapper);
        expect(labels()).toEqual(['Rename', 'Revoke']);
    });

    it('opens the same menu from a right-click on the row', async () => {
        const wrapper = mountRow();
        await rightClick(wrapper);
        expect(labels()).toEqual(['Rename', 'Revoke']);
    });

    it('takes over the browser menu on a right-click', async () => {
        const wrapper = mountRow();
        const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        wrapper.element.dispatchEvent(event);
        await flushPromises();
        expect(event.defaultPrevented).toBe(true);
    });

    it('offers identical actions on both triggers (kebab and context menu)', async () => {
        const wrapper = mountRow();
        await openKebab(wrapper);
        const kebabMenu = labels();
        await openKebab(wrapper);
        await afterFocusReturn();
        expect(menuOf()).toBeNull();

        await rightClick(wrapper);
        expect(labels()).toEqual(kebabMenu);
    });

    it('runs the handler and closes the menu when an action is clicked', async () => {
        const handler = vi.fn();
        const wrapper = mountRow([{ label: 'Delete', handler, danger: true }]);
        await openKebab(wrapper);
        itemsOf()[0]?.click();
        await flushPromises();
        expect(handler).toHaveBeenCalledOnce();
        expect(menuOf()).toBeNull();
    });

    it('runs the handler of an action chosen from the right-click menu too', async () => {
        const handler = vi.fn();
        const wrapper = mountRow([{ label: 'Delete', handler }]);
        await rightClick(wrapper);
        itemsOf()[0]?.click();
        await flushPromises();
        expect(handler).toHaveBeenCalledOnce();
        expect(menuOf()).toBeNull();
    });

    it('closes the menu on Escape, from either path', async () => {
        const wrapper = mountRow();
        await openKebab(wrapper);
        expect(menuOf()).not.toBeNull();
        await press(document.activeElement, 'Escape');
        await afterFocusReturn();
        expect(menuOf()).toBeNull();

        await rightClick(wrapper);
        expect(menuOf()).not.toBeNull();
        await press(document.activeElement, 'Escape');
        await afterFocusReturn();
        expect(menuOf()).toBeNull();
    });

    it('closes on an outside click without running anything', async () => {
        const handler = vi.fn();
        const wrapper = mountRow([{ label: 'Rename', handler }]);
        await openKebab(wrapper);
        // jsdom has no PointerEvent; reka-ui only reads the event's target and type.
        document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
        await flushPromises();
        expect(menuOf()).toBeNull();
        expect(handler).not.toHaveBeenCalled();
    });

    it('closes any other open row menu when a second one opens', async () => {
        const rowA = mountRow();
        const rowB = mountRow();
        await openKebab(rowA);
        expect(menuOf()).not.toBeNull();
        expect(kebabOf(rowA).attributes('aria-expanded')).toBe('true');

        await openKebab(rowB);
        expect(document.body.querySelectorAll('[role="menu"]')).toHaveLength(1);
        expect(kebabOf(rowA).attributes('aria-expanded')).toBe('false');
        expect(kebabOf(rowB).attributes('aria-expanded')).toBe('true');
    });

    it('moves focus to the first menu item when the menu opens, by either path', async () => {
        const wrapper = mountRow();
        await openKebab(wrapper);
        expect(document.activeElement).toBe(itemsOf()[0]);
        await press(document.activeElement, 'Escape');
        await afterFocusReturn();

        await rightClick(wrapper);
        expect(document.activeElement).toBe(itemsOf()[0]);
    });

    it('returns focus to the kebab when the menu closes via Escape', async () => {
        const wrapper = mountRow();
        await openKebab(wrapper);
        await press(document.activeElement, 'Escape');
        await afterFocusReturn();
        expect(menuOf()).toBeNull();
        expect(document.activeElement).toBe(kebabOf(wrapper).element);
    });

    it('returns focus to the kebab after an action is selected', async () => {
        const wrapper = mountRow();
        await openKebab(wrapper);
        itemsOf()[0]?.click();
        await afterFocusReturn();
        expect(document.activeElement).toBe(kebabOf(wrapper).element);
    });

    it('returns focus to the kebab after a right-click menu closes', async () => {
        const wrapper = mountRow();
        await rightClick(wrapper);
        await press(document.activeElement, 'Escape');
        await afterFocusReturn();
        expect(document.activeElement).toBe(kebabOf(wrapper).element);
    });

    it('moves focus between menu items with the arrow keys, and stops at the ends', async () => {
        const wrapper = mountRow();
        await openKebab(wrapper);
        const [first, second] = itemsOf();

        await press(first ?? null, 'ArrowDown');
        expect(document.activeElement).toBe(second);

        // The source wrapped from the last row to the first. A menu is the listbox shape in
        // CLAUDE.md's "Keyboard ends", and the split button's menu clamps: past the last row
        // the focus stays. Rows + 1 presses, because a count that is a multiple of the rows
        // would land back on the last row after a wrap and hide it.
        for (let i = 0; i < actions.length + 1; i += 1) {
            await press(document.activeElement, 'ArrowDown');
        }
        expect(document.activeElement).toBe(second);

        for (let i = 0; i < actions.length + 1; i += 1) {
            await press(document.activeElement, 'ArrowUp');
        }
        expect(document.activeElement).toBe(first);
    });

    describe('by keyboard', () => {
        const three: RowAction[] = [
            { label: 'Rename', handler: vi.fn(), testid: 'a' },
            { label: 'Duplicate', handler: vi.fn(), testid: 'b' },
            { label: 'Revoke', handler: vi.fn(), danger: true, testid: 'c' },
        ];

        // Nothing here clicks: the kebab is focused and keys are pressed, because a menu a
        // pointer can open and a keyboard cannot is the failure this describe exists to catch.
        it('reaches every item from the kebab, and Escape returns focus to it', async () => {
            const wrapper = mountRow(three);
            const kebab = kebabOf(wrapper).element;
            kebab.focus();
            expect(document.activeElement).toBe(kebab);

            await press(kebab, 'ArrowDown');
            expect(menuOf()).not.toBeNull();

            // Opened by keyboard, focus is already on the first item.
            const visited: (string | undefined)[] = [];
            for (const expected of three) {
                visited.push(focusedTestid());
                expect(focusedTestid(), expected.label).toBe(expected.testid);
                await press(document.activeElement, 'ArrowDown');
            }
            expect(visited).toEqual(['a', 'b', 'c']);

            await press(document.activeElement, 'Escape');
            await afterFocusReturn();
            expect(menuOf()).toBeNull();
            expect(document.activeElement).toBe(kebab);
        });

        it('opens from Enter and from Space as well as the arrow key', async () => {
            for (const key of ['Enter', ' ']) {
                const wrapper = mountRow(three);
                const kebab = kebabOf(wrapper).element;
                kebab.focus();
                await press(kebab, key);
                expect(menuOf(), JSON.stringify(key)).not.toBeNull();
                wrapper.unmount();
                mounted.length = 0;
                document.body.innerHTML = '';
            }
        });

        // Containment has three parts and this case used to assert one. `defaultPrevented` on the
        // Tab keydown is the mechanism, not the outcome: it says reka asked the browser not to
        // move focus, and `docs/design/README.md` cited that single assertion as the gate that
        // would go red if the menu were made non-modal. The outcome is that there is nowhere
        // outside to go — the modal menu locks the body and marks everything outside the panel
        // `aria-hidden` — and that is what the two blocks below read. Asserting `activeElement`
        // after a synthetic Tab would prove nothing: jsdom implements no tab navigation, so the
        // focus never moves whatever the component does.
        it('keeps focus inside the open menu: Tab is held, and no item is a tab stop', async () => {
            const outside = document.createElement('button');
            outside.setAttribute('data-testid', 'outside-the-menu');
            document.body.appendChild(outside);

            const wrapper = mountRow(three);
            const kebab = kebabOf(wrapper).element;
            kebab.focus();
            await press(kebab, 'ArrowDown');

            // The source drew plain buttons, every one a tab stop. The ARIA menu pattern the
            // port follows is arrows, not Tab: every row is -1, the focused one included.
            expect(itemsOf()).toHaveLength(three.length);
            expect(itemsOf().map((row) => row.tabIndex)).toEqual([-1, -1, -1]);

            const tab = new KeyboardEvent('keydown', {
                key: 'Tab',
                bubbles: true,
                cancelable: true,
            });
            document.activeElement?.dispatchEvent(tab);
            expect(tab.defaultPrevented).toBe(true);

            // And the page outside the panel is not somewhere focus could land: the menu is
            // reka's modal one, so the body takes `pointer-events: none` and everything beside
            // the panel is hidden from assistive technology. The pager's menu, which is
            // `:modal="false"`, asserts the opposite of both.
            expect(document.body.style.pointerEvents).toBe('none');
            expect(outside.getAttribute('aria-hidden')).toBe('true');
            expect(menuOf()?.getAttribute('aria-hidden')).not.toBe('true');
            outside.remove();
        });

        it('chooses the focused item with Enter and hands focus back to the kebab', async () => {
            const handler = vi.fn();
            const wrapper = mountRow([
                { label: 'Rename', handler: vi.fn(), testid: 'a' },
                { label: 'Duplicate', handler, testid: 'b' },
            ]);
            const kebab = kebabOf(wrapper).element;
            kebab.focus();
            await press(kebab, 'ArrowDown');
            await press(document.activeElement, 'ArrowDown');
            await press(document.activeElement, 'Enter');
            await afterFocusReturn();

            expect(handler).toHaveBeenCalledOnce();
            expect(menuOf()).toBeNull();
            expect(document.activeElement).toBe(kebab);
        });
    });

    // The usual delete: a row whose handler opens a confirm. Choosing the row takes it out of the
    // document with its menu, so the dialog falls back to the menu's trigger as it closes, which
    // is the kebab on both paths: the right-click path anchors the same root to the cursor.
    describe('a row that opens a dialog', () => {
        function mountWithConfirm() {
            const host = defineComponent({
                setup() {
                    const open = ref(false);
                    return () =>
                        h('div', [
                            h(RowActions, {
                                actions: [
                                    {
                                        label: 'Delete',
                                        handler: () => (open.value = true),
                                        testid: 'delete',
                                    },
                                ],
                            }),
                            h(ConfirmDialog, {
                                open: open.value,
                                title: 'Delete this bike?',
                                'onUpdate:open': (v: boolean) => (open.value = v),
                                onConfirm: () => (open.value = false),
                            }),
                        ]);
                },
            });
            const wrapper = mount(host, { attachTo: document.body });
            mounted.push(wrapper);
            return wrapper;
        }

        const cancel = (): HTMLElement | null =>
            document.querySelector<HTMLElement>('[data-testid="confirm-dialog-cancel"]');

        it('returns the focus to the kebab after Cancel, from the kebab', async () => {
            const wrapper = mountWithConfirm();
            const kebab = kebabOf(wrapper).element;
            kebab.focus();
            await press(kebab, 'ArrowDown');
            await press(document.activeElement, 'Enter');
            await afterFocusReturn();
            expect(cancel()).not.toBeNull();

            cancel()!.click();
            await afterFocusReturn();
            expect(cancel()).toBeNull();
            expect(document.activeElement).toBe(kebab);
        });

        it('returns the focus to the kebab after Cancel, from a right-click', async () => {
            const wrapper = mountWithConfirm();
            const kebab = kebabOf(wrapper).element;
            await wrapper.get('[data-slot="row-actions"]').trigger('contextmenu', {
                clientX: 40,
                clientY: 30,
            });
            await flushPromises();
            await press(document.activeElement, 'Enter');
            await afterFocusReturn();
            expect(cancel()).not.toBeNull();

            cancel()!.click();
            await afterFocusReturn();
            expect(cancel()).toBeNull();
            expect(document.activeElement).toBe(kebab);
        });
    });

    describe('viewport position', () => {
        // The one the Review Focus names. jsdom has no layout, so the menu's collision logic is
        // fed a layout: a 400 x 300 window, a 150 x 80 menu, and a cursor in the corner. What
        // that proves is that the menu is placed against the cursor and decided by the
        // collision logic; that it also holds in a real window is measured in the playground.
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
            // floating-ui sizes the floating element from its offset size, and the anchor
            // from its bounding box; jsdom answers zero to both.
            const isMenu = (el: HTMLElement): boolean =>
                el.getAttribute('role') === 'menu' ||
                el.hasAttribute('data-reka-popper-content-wrapper');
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
                return {
                    x: 0,
                    y: 0,
                    left: 0,
                    top: 0,
                    right: width,
                    bottom: height,
                    width,
                    height,
                    toJSON: () => ({}),
                } as DOMRect;
            });
        }

        const landed = () => {
            const wrapperEl = document.body.querySelector<HTMLElement>(
                '[data-reka-popper-content-wrapper]',
            );
            const match = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(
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
            const wrapper = mountRow();
            await rightClick(wrapper, 20, 20);
            await new Promise((resolve) => setTimeout(resolve, 20));
            expect(landed().side).toBe('bottom');
            expect(landed().x).toBe(20);
        });

        it('flips the menu rather than overflowing the viewport edge', async () => {
            stubViewport();
            const wrapper = mountRow();
            // The cursor sits 10 px from the right and bottom edges of a 400 x 300 window.
            await rightClick(wrapper, 390, 290);
            await new Promise((resolve) => setTimeout(resolve, 20));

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
            const wrapper = mount(RowActions, {
                props: { actions },
                attachTo: host,
            });
            mounted.push(wrapper);
            await openKebab(wrapper);
            expect(menuOf()).not.toBeNull();
            expect(host.contains(menuOf())).toBe(false);
        });

        it('closes when the page scrolls, since it would not follow its row', async () => {
            const wrapper = mountRow();
            await rightClick(wrapper);
            expect(menuOf()).not.toBeNull();

            whileMoved(() => window.dispatchEvent(new Event('scroll')));
            await flushPromises();
            await afterFocusReturn();

            expect(menuOf()).toBeNull();
        });

        // The listener above is in the capture phase, so it sees a scroll on any element — the
        // panel included. Since the panel caps its height and scrolls inside that cap, closing on
        // its own scroll puts the capped rows back out of reach: measured in a browser, the first
        // ArrowDown past the cap dismissed the menu. A box beside the row cannot move it either
        // (#191); a box that holds the row still closes it.
        it('stays open for the panel, the row and a box beside it, closes round it', async () => {
            const wrapper = mountRow();
            await rightClick(wrapper);
            const panel = menuOf();
            expect(panel).not.toBeNull();

            panel?.dispatchEvent(new Event('scroll', { bubbles: false }));
            await flushPromises();
            expect(menuOf()).not.toBeNull();

            // A row inside the panel is still inside the panel.
            itemsOf()[0]?.dispatchEvent(new Event('scroll', { bubbles: false }));
            await flushPromises();
            expect(menuOf()).not.toBeNull();

            // The row's own scroll, and a box inside it, move what is in the row, not the row.
            wrapper.element.dispatchEvent(new Event('scroll', { bubbles: false }));
            wrapper
                .get('[data-testid="row-content"]')
                .element.dispatchEvent(new Event('scroll', { bubbles: false }));
            await flushPromises();
            expect(menuOf()).not.toBeNull();

            const elsewhere = document.createElement('div');
            document.body.appendChild(elsewhere);
            elsewhere.dispatchEvent(new Event('scroll', { bubbles: false }));
            await flushPromises();
            expect(menuOf()).not.toBeNull();
            elsewhere.remove();

            whileMoved(() =>
                wrapper.element.parentElement!.dispatchEvent(
                    new Event('scroll', { bubbles: false }),
                ),
            );
            await flushPromises();
            await afterFocusReturn();
            expect(menuOf()).toBeNull();
        });

        it('anchors the kebab path to the kebab and the right-click path to the cursor', async () => {
            // A kebab at the end of its row, with room for the menu on both sides of it.
            stubViewport();
            // The engine watches a reference that has a place with one, which jsdom does not have.
            vi.stubGlobal(
                'IntersectionObserver',
                class {
                    observe(): void {}
                    disconnect(): void {}
                },
            );
            const wrapper = mountRow();
            kebabOf(wrapper).element.getBoundingClientRect = () => new DOMRect(300, 100, 20, 20);
            await openKebab(wrapper);
            expect(menuOf()?.getAttribute('data-align')).toBe('end');
            await press(document.activeElement, 'Escape');
            await afterFocusReturn();

            await rightClick(wrapper);
            expect(menuOf()?.getAttribute('data-align')).toBe('start');
        });
    });

    describe('the actions', () => {
        it('marks danger actions for destructive styling', async () => {
            const wrapper = mountRow();
            await rightClick(wrapper);
            const [rename, revoke] = itemsOf();
            expect(rename?.classList.contains('text-destructive')).toBe(false);
            expect(revoke?.classList.contains('text-destructive')).toBe(true);
            // Highlighted, it takes the shared ink: destructive on the highlight wash is 4.495 in
            // kingfisher light, under 4.5.
            expect([...(revoke?.classList ?? [])]).not.toContain(
                'data-highlighted:text-destructive',
            );
        });

        it('defaults the kebab testid to "kebab" when none is given', () => {
            expect(mountRow().find('[data-testid="kebab"]').exists()).toBe(true);
        });

        it('renders a custom kebab testid when provided', () => {
            const wrapper = mountRow(actions, { kebabTestid: 'row-kebab-42' });
            expect(wrapper.find('[data-testid="row-kebab-42"]').exists()).toBe(true);
            expect(wrapper.find('[data-testid="kebab"]').exists()).toBe(false);
        });

        it('renders per-action testids on the menu items when provided', async () => {
            const wrapper = mountRow([
                { label: 'In progress', handler: vi.fn(), testid: 'transition-1-in-progress' },
                { label: 'Delete', handler: vi.fn(), danger: true },
            ]);
            await openKebab(wrapper);
            expect(item('transition-1-in-progress').textContent?.trim()).toBe('In progress');
        });

        it('renders a disabled action with its hint and does not fire the handler on click', async () => {
            const handler = vi.fn();
            const wrapper = mountRow([
                {
                    label: 'Delete',
                    danger: true,
                    disabled: true,
                    hint: 'last admin',
                    handler,
                    testid: 'del',
                },
            ]);
            await openKebab(wrapper);
            const row = item('del');
            expect(row.getAttribute('aria-disabled')).toBe('true');
            expect(row.textContent).toContain('last admin');

            row.click();
            await flushPromises();
            expect(handler).not.toHaveBeenCalled();
            // Disabled items don't close the menu either, since nothing ran.
            expect(menuOf()).not.toBeNull();
        });

        // The hint was a `title`. Reka marks a disabled row `aria-disabled` and skips it in arrow
        // navigation, so it is never focusable and a tooltip on it reaches a pointer and nobody
        // else — on exactly the rows whose reason matters. It is drawn on the row now, and
        // `aria-describedby` says it describes the action rather than naming it.
        it('draws a disabled action’s reason on the row, described rather than titled', async () => {
            const wrapper = mountRow([
                {
                    label: 'Delete',
                    disabled: true,
                    hint: 'last admin',
                    handler: vi.fn(),
                    testid: 'del',
                },
            ]);
            await openKebab(wrapper);
            const row = item('del');

            expect(row.hasAttribute('title')).toBe(false);
            const describedBy = row.getAttribute('aria-describedby');
            expect(describedBy).not.toBeNull();
            const hint = menuOf()?.querySelector(`[id="${describedBy!}"]`);
            expect(hint?.textContent?.trim()).toBe('last admin');
            expect(row.contains(hint ?? null)).toBe(true);

            // The pointer override went with the tooltip: the shared row's own
            // `pointer-events-none` is what a disabled row takes now.
            expect(row.classList.contains('data-disabled:pointer-events-auto')).toBe(false);
            expect(row.classList.contains('data-disabled:pointer-events-none')).toBe(true);
            expect(row.classList.contains('cursor-not-allowed')).toBe(false);
        });

        // The hint is the row's description, so it must not be its name as well: a name taken
        // from the row's content read the label and the hint, and a screen reader then read the
        // hint twice. The row is named by its label (`aria-labelledby`), on command and link rows,
        // enabled and disabled. Without a DOM accessibility library in this package, the name is
        // computed here by the rule that applies: `aria-labelledby` wins over the content.
        it('names a hinted row by its label alone and describes it by its hint', async () => {
            const wrapper = mountRow([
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
            ] as RowAction[]);
            await openKebab(wrapper);
            const textOf = (ids: string | null) =>
                (ids ?? '')
                    .split(' ')
                    .map((id) => document.getElementById(id)?.textContent?.trim())
                    .join(' ');
            for (const [testid, name, hint] of [
                ['assign', 'Assign mechanic', 'Two free'],
                ['del', 'Delete', 'Closed jobs only'],
                ['supplier', 'Parts supplier', 'New tab'],
                ['archive', 'Archive', 'Finish the job first'],
            ] as const) {
                const row = item(testid);
                expect(row.hasAttribute('aria-label'), testid).toBe(false);
                expect(textOf(row.getAttribute('aria-labelledby')), testid).toBe(name);
                expect(textOf(row.getAttribute('aria-describedby')), testid).toBe(hint);
                const label = document.getElementById(row.getAttribute('aria-labelledby')!)!;
                expect(row.contains(label), testid).toBe(true);
            }
        });

        it('leaves a row with no hint named by its content', async () => {
            const wrapper = mountRow([{ label: 'Delete', handler: vi.fn(), testid: 'del' }]);
            await openKebab(wrapper);
            expect(item('del').hasAttribute('aria-labelledby')).toBe(false);
            expect(menuOf()?.querySelectorAll('[id*="-label-"]')).toHaveLength(0);
        });

        it('leaves an action with no hint undescribed', async () => {
            const wrapper = mountRow([
                { label: 'Delete', handler: vi.fn(), disabled: true, testid: 'del' },
            ]);
            await openKebab(wrapper);
            expect(item('del').hasAttribute('aria-describedby')).toBe(false);
            expect(menuOf()?.querySelectorAll('[id*="-hint-"]')).toHaveLength(0);
        });

        // CLAUDE.md's recipe: `opacity-50`, every family, every variant. An ink on top of that
        // opacity is a second fade, and it halved a disabled label against the panel — 1.96-2.92
        // where the shared form reads 3.33-5.12 over the six theme/mode pairs. `portability.test.ts`
        // checks the opacity token and cannot see an ink change, which is how it shipped.
        it('takes the shared disabled form and no ink of its own, danger included', async () => {
            const wrapper = mountRow([
                { label: 'Delete', handler: vi.fn(), danger: true, disabled: true, testid: 'del' },
                { label: 'Rename', handler: vi.fn(), disabled: true, testid: 'ren' },
            ]);
            await openKebab(wrapper);
            for (const testid of ['del', 'ren']) {
                const classes = item(testid).classList;
                expect(classes.contains('text-muted-foreground'), testid).toBe(false);
                expect(classes.contains('text-destructive'), testid).toBe(false);
                expect(classes.contains('data-disabled:opacity-50'), testid).toBe(true);
            }
        });

        // Two rows labelled the same — an ordinary "Delete" in two groups — collided on the
        // render key, which was `action.label`. A fresh mount does not show it: Vue patches the
        // rows in place and every attribute is bound, so the first shape this was written with
        // passed with the defect present. What shows it is a list that is *reordered* around the
        // duplicates, where reka's keyed patch maps both old rows onto one new index: measured
        // here, reversing the outer two rows of a four-action list rendered **five** rows, the
        // disabled one appearing twice. Whether a reorder closes the menu is not the point —
        // the row count and the states are.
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

            const wrapper = mountRow([open, part, job, close]);
            await openKebab(wrapper);
            expect(itemsOf()).toHaveLength(4);

            await wrapper.setProps({ actions: [close, part, job, open] });
            await flushPromises();

            expect(itemsOf()).toHaveLength(4);
            expect(labels()).toEqual(['Close', 'Delete', 'Deletethe job still has parts', 'Open']);
            expect(item('delete-part').hasAttribute('data-disabled')).toBe(false);
            expect(item('delete-part').hasAttribute('aria-describedby')).toBe(false);
            expect(item('delete-job').hasAttribute('data-disabled')).toBe(true);
        });

        // The same reordering with no `testid` anywhere, which is the index fallback. It renders
        // five rows keyed by label too.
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

            const wrapper = mountRow([open, part, job, close]);
            await openKebab(wrapper);
            await wrapper.setProps({ actions: [close, part, job, open] });
            await flushPromises();

            expect(itemsOf()).toHaveLength(4);
            expect(itemsOf().filter((row) => row.hasAttribute('data-disabled'))).toHaveLength(1);
        });

        it('does not autofocus a disabled first item when the menu opens', async () => {
            const wrapper = mountRow([
                { label: 'A', handler: vi.fn(), testid: 'a', disabled: true },
                { label: 'B', handler: vi.fn(), testid: 'b' },
            ]);
            await openKebab(wrapper);
            expect(document.activeElement).toBe(item('b'));
        });

        it('skips disabled items when moving focus with the arrow keys', async () => {
            const wrapper = mountRow([
                { label: 'A', handler: vi.fn(), testid: 'a' },
                { label: 'B', handler: vi.fn(), testid: 'b', disabled: true },
                { label: 'C', handler: vi.fn(), testid: 'c' },
            ]);
            await openKebab(wrapper);
            expect(document.activeElement).toBe(item('a'));

            await press(item('a'), 'ArrowDown');
            expect(document.activeElement).toBe(item('c'));

            await press(item('c'), 'ArrowUp');
            expect(document.activeElement).toBe(item('a'));
        });
    });

    describe('the kebab-icon slot', () => {
        // Mounts `RowActions` as the barrel exports it, the way a consumer does.
        it('draws the character by default, a glyph the package does not draw', () => {
            const wrapper = mountRow();
            const kebab = kebabOf(wrapper);
            expect(kebab.text()).toBe('⋮');
            expect(kebab.find('svg').exists()).toBe(false);
        });

        it("passes a consumer's own icon through RowActions itself", () => {
            const wrapper = mount(RowActions, {
                props: { actions },
                slots: { 'kebab-icon': () => h('b', { 'data-testid': 'mine' }, 'v') },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            const kebab = kebabOf(wrapper);
            expect(kebab.find('[data-testid="mine"]').exists()).toBe(true);
            expect(kebab.text()).not.toContain('⋮');
            expect(kebab.attributes('aria-label')).toBe('More actions');
        });
    });

    describe('what it draws', () => {
        it('marks the menu and its rows, so a page style or a test can find them', async () => {
            const wrapper = mountRow();
            await openKebab(wrapper);
            expect(menuOf()?.getAttribute('data-slot')).toBe('menu-content');
            expect(item('rename').getAttribute('data-slot')).toBe('menu-item');
        });

        it('draws the kebab with the control-state recipe', () => {
            const classes = kebabOf(mountRow()).classes();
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

    describe("a consumer's attributes and handlers", () => {
        const rightClick = () =>
            new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 5 });

        it("runs a consumer's contextmenu handler before the row's own, on one element", async () => {
            const seen: boolean[] = [];
            const wrapper = mountRow(actions, {
                onContextmenu: (event: Event) => seen.push(event.defaultPrevented),
            });

            const event = rightClick();
            wrapper.element.dispatchEvent(event);
            await flushPromises();

            expect(seen).toEqual([false]);
            expect(event.defaultPrevented).toBe(true);
            expect(menuOf()).not.toBeNull();
        });

        it('still opens the menu after the consumer prevented the default', async () => {
            const wrapper = mountRow(actions, {
                onContextmenu: (event: Event) => event.preventDefault(),
            });

            wrapper.element.dispatchEvent(rightClick());
            await flushPromises();

            expect(menuOf()).not.toBeNull();
        });

        it('puts a consumer id and class on the row', () => {
            const wrapper = mountRow(actions, { id: 'job-1', class: 'extra' });

            expect(wrapper.attributes('id')).toBe('job-1');
            expect(wrapper.classes()).toContain('extra');
            expect(wrapper.attributes('data-slot')).toBe('row-actions');
        });
    });
});

describe('RowActions link actions', () => {
    const push = vi.fn();
    // vue-router's RouterLink, as far as a press goes: it routes a plain primary press and
    // cancels it, and leaves a modified one to the browser.
    const RouterLink = defineComponent({
        props: { to: { type: String, required: true } },
        setup(props, { slots }) {
            return () =>
                h(
                    'a',
                    {
                        href: props.to,
                        onClick: (event: MouseEvent) => {
                            if (
                                event.defaultPrevented ||
                                event.button !== 0 ||
                                event.metaKey ||
                                event.ctrlKey ||
                                event.shiftKey ||
                                event.altKey
                            ) {
                                return;
                            }
                            event.preventDefault();
                            push(props.to);
                        },
                    },
                    slots.default?.(),
                );
        },
    });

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

    function mountLinks(withRouter = true, door?: LinkDoor) {
        push.mockClear();
        const wrapper = mount(RowActions, {
            props: { actions: linkActions },
            slots: { default: '<span>Job 1042</span>' },
            attachTo: document.body,
            global: {
                ...(withRouter ? { components: { RouterLink } } : {}),
                plugins: door ? [createLinkDoor(door)] : [],
            },
        });
        mounted.push(wrapper);
        return wrapper;
    }

    const click = (testid: string, init: MouseEventInit = {}): MouseEvent => {
        const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
        item(testid).dispatchEvent(event);
        return event;
    };

    // Fails if: a link row ignores the application's link door, or the menu stays open after it.
    it('routes an in-app row through the link door and closes the menu', async () => {
        const navigate = vi.fn();
        const wrapper = mountLinks(true, { navigate, href: (to) => `/bench${String(to)}` });
        await openKebab(wrapper);
        expect(item('open').getAttribute('href')).toBe('/bench/jobs/1042');
        expect(item('supplier').getAttribute('href')).toBe('https://parts.example/1042');
        const event = click('open');
        await afterFocusReturn();
        expect(navigate).toHaveBeenCalledWith('/jobs/1042', event);
        expect(event.defaultPrevented).toBe(true);
        expect(push).not.toHaveBeenCalled();
        expect(menuOf()).toBeNull();
    });

    // Fails if: a link action stops being a real anchor that is still a menu row.
    it('draws a link action as an anchor menu row', async () => {
        await openKebab(mountLinks());
        const open = item('open');
        expect(open.tagName).toBe('A');
        expect(open.getAttribute('role')).toBe('menuitem');
        expect(open.getAttribute('href')).toBe('/jobs/1042');
        expect(open.getAttribute('data-slot')).toBe('menu-item');
    });

    // Fails if: a plain press is not routed exactly once, or leaves the menu open.
    it('routes a plain press on a link row', async () => {
        const wrapper = mountLinks();
        await openKebab(wrapper);
        const event = click('open');
        await afterFocusReturn();
        expect(push).toHaveBeenCalledTimes(1);
        expect(push).toHaveBeenCalledWith('/jobs/1042');
        expect(event.defaultPrevented).toBe(true);
        expect(menuOf()).toBeNull();
        expect(document.activeElement).toBe(kebabOf(wrapper).element);
    });

    // Fails if: a modified press is taken from the browser.
    it('leaves a modified press to the browser', async () => {
        await openKebab(mountLinks());
        const event = click('open', { metaKey: true });
        await flushPromises();
        expect(push).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    // Fails if: an absolute address, a new-tab link or a download is handed to the router.
    it('never routes an external, target or download link', async () => {
        await openKebab(mountLinks());
        expect(item('invoice').getAttribute('href')).toBe('/invoices/1042.pdf');
        expect(item('invoice').getAttribute('download')).toBe('');
        expect(item('supplier').getAttribute('target')).toBe('_blank');
        // A plain anchor, not the router's: a press on it is the browser's.
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        item('supplier').dispatchEvent(event);
        expect(push).not.toHaveBeenCalled();
    });

    // Fails if: a disabled or empty link row keeps an href the browser would follow.
    it('draws a disabled link row without an href', async () => {
        await openKebab(mountLinks());
        for (const testid of ['archive', 'nowhere']) {
            expect(item(testid).hasAttribute('href'), testid).toBe(false);
            expect(item(testid).getAttribute('aria-disabled'), testid).toBe('true');
        }
    });

    // Fails if: a danger link row that cannot be followed keeps the destructive ink, which only
    // an enabled row draws (`MenuItem`'s tone): it is drawn disabled, and takes the plain fade.
    it('draws a danger link row with an empty or a script href disabled and untoned', async () => {
        const wrapper = mount(RowActions, {
            props: {
                actions: [
                    { label: 'Scrap the frame', href: '', danger: true, testid: 'scrap-empty' },
                    {
                        label: 'Scrap the wheel',
                        href: 'javascript:void(0)',
                        danger: true,
                        testid: 'scrap-script',
                    },
                    {
                        label: 'Scrap the fork',
                        href: '/jobs/1042/scrap',
                        danger: true,
                        testid: 'scrap',
                    },
                ] satisfies RowMenuAction[],
            },
            slots: { default: '<span>Job 1042</span>' },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await openKebab(wrapper);
        for (const testid of ['scrap-empty', 'scrap-script']) {
            expect(item(testid).hasAttribute('href'), testid).toBe(false);
            expect(item(testid).getAttribute('aria-disabled'), testid).toBe('true');
            expect(item(testid).classList.contains('text-destructive'), testid).toBe(false);
        }
        expect(item('scrap').classList.contains('text-destructive')).toBe(true);
    });

    // Fails if: a new-tab link loses rel="noopener".
    it('adds rel="noopener" to a new-tab link', async () => {
        await openKebab(mountLinks());
        expect(item('supplier').getAttribute('rel')).toBe('noopener');
    });

    // Fails if: a link row loses the hint or the danger ink a command row draws.
    it('gives a link row its hint and danger ink', async () => {
        await openKebab(mountLinks());
        const supplier = item('supplier');
        const hint = document.getElementById(supplier.getAttribute('aria-describedby') ?? '');
        expect(hint?.textContent).toBe('New tab');
        expect(item('delete').classList).toContain('text-destructive');
    });

    // Fails if: without a router an in-app link stops being a plain anchor.
    it('draws a plain anchor for an in-app link where no router is registered', async () => {
        await openKebab(mountLinks(false));
        expect(item('open').getAttribute('href')).toBe('/jobs/1042');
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

    const pinned: RowMenuAction[] = [
        { label: 'Rename', handler: () => {}, testid: 'rename' },
        { label: 'Open job card', href: 'https://parts.example/1042', target: '_blank' },
        { label: 'Archive', handler: () => {}, disabled: true, hint: 'Closed jobs only' },
        { label: 'Delete', handler: () => {}, danger: true },
    ];

    it("keeps today's menu without icons", async () => {
        const wrapper = mountRow(pinned as RowAction[]);
        expect(mask(wrapper.html())).toMatchInlineSnapshot(`
          "<div data-slot="row-actions" class="border-border relative flex items-center gap-3 border-b py-2.5 last:border-b-0"><span data-testid="row-content">Courier bike</span><button id="…" type="button" aria-haspopup="menu" aria-expanded="false" data-state="closed" data-slot="row-actions-trigger" data-testid="kebab" aria-label="More actions" class="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded-md px-1.5 py-0.5 text-lg leading-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2">⋮</button>
            <!--v-if-->
          </div>"
        `);

        await rightClick(wrapper);
        expect(mask(menuOf()!.outerHTML)).toMatchInlineSnapshot(
            `"<div data-dismissable-layer="" tabindex="-1" id="…" aria-labelledby="…" data-slot="menu-content" class="bg-popover text-popover-foreground ring-foreground/10 z-50 max-h-(--reka-dropdown-menu-content-available-height) overflow-x-hidden overflow-y-auto rounded-lg p-1 shadow-md ring-1 outline-none min-w-36" data-orientation="vertical" role="menu" aria-orientation="vertical" data-reka-menu-content="" data-state="open" dir="ltr"><div data-reka-collection-item="" role="menuitem" tabindex="-1" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap" data-testid="rename" data-highlighted=""><span>Rename</span><!--v-if--></div><a data-reka-collection-item="" role="menuitem" tabindex="-1" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap" href="https://parts.example/1042" target="_blank" rel="noopener"><span>Open job card</span><!--v-if--></a><div data-reka-collection-item="" role="menuitem" tabindex="-1" aria-disabled="true" data-disabled="" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap" aria-labelledby="…" aria-describedby="…"><span id="…">Archive</span><span id="…" class="text-[11px]">Closed jobs only</span></div><div data-reka-collection-item="" role="menuitem" tabindex="-1" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap text-destructive"><span>Delete</span><!--v-if--></div></div>"`,
        );
    });
});

describe('RowActions, the second right-click and the browser menu', () => {
    const fixActions: RowAction[] = [{ label: 'Fit new chain', handler: vi.fn(), testid: 'chain' }];
    const quoteActions: RowAction[] = [{ label: 'Send quote', handler: vi.fn(), testid: 'quote' }];

    function mountWith(rowActions: RowMenuAction[], content: string) {
        const wrapper = mount(RowActions, {
            props: { actions: rowActions },
            slots: { default: content },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        return wrapper;
    }

    const contextOn = (target: Element, clientX = 200, clientY = 60): MouseEvent => {
        const event = new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            clientX,
            clientY,
        });
        target.dispatchEvent(event);
        return event;
    };

    /** The press that comes before a right-click's `contextmenu`; reka reads the button. */
    const rightPress = (target: Element, clientX = 0, clientY = 0): void => {
        target.dispatchEvent(
            new MouseEvent('pointerdown', { bubbles: true, button: 2, clientX, clientY }),
        );
    };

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

    const landedX = (): number => {
        const wrapperEl = document.body.querySelector<HTMLElement>(
            '[data-reka-popper-content-wrapper]',
        );
        return Number(/translate\(([-\d.]+)px/.exec(wrapperEl?.style.transform ?? '')?.[1]);
    };

    it('switches when the second row hears the press itself', async () => {
        const first = mountWith(fixActions, '<span>Courier bike</span>');
        const second = mountWith(quoteActions, '<span data-testid="second">Cargo bike</span>');
        await rightClick(first);
        expect(labels()).toEqual(['Fit new chain']);

        const inner = second.get('[data-testid="second"]').element;
        rightPress(inner);
        await flushPromises();
        const event = contextOn(inner, 200, 60);
        await afterFocusReturn();

        expect(event.defaultPrevented).toBe(true);
        expect(document.body.querySelectorAll('[role="menu"]')).toHaveLength(1);
        expect(labels()).toEqual(['Send quote']);
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(landedX()).toBe(200);
        expect(focusedTestid()).toBe('quote');
    });

    // The modal menu puts `pointer-events: none` on the body, so a browser delivers the second
    // right-click to the root element and the row never hears it: this is the real gesture. The
    // row is found by its box, so no hit test is stubbed.
    it('switches to the second target in one right-click', async () => {
        const first = mountWith(fixActions, '<span>Courier bike</span>');
        const second = mountWith(quoteActions, '<span data-testid="second">Cargo bike</span>');
        boxAt(first.element, 0, 0);
        boxAt(second.element, 0, 50);
        await rightClick(first);
        expect(document.body.style.pointerEvents).toBe('none');
        rightPress(document.documentElement, 220, 70);
        await flushPromises();
        expect(menuOf()).not.toBeNull();
        const event = contextOn(document.documentElement, 220, 70);
        await afterFocusReturn();

        expect(event.defaultPrevented).toBe(true);
        expect(labels()).toEqual(['Send quote']);
        expect(focusedTestid()).toBe('quote');
    });

    // Fails if: the move leaves the held press marked, so the next close drops focus to the body.
    it('returns focus to the kebab after the menu was moved on its own row', async () => {
        const row = mountWith(fixActions, '<span data-testid="inner">Courier bike</span>');
        boxAt(row.element, 0, 0);
        await rightClick(row, 40, 30);
        rightPress(document.documentElement, 260, 30);
        await flushPromises();
        contextOn(document.documentElement, 260, 30);
        await afterFocusReturn();
        expect(menuOf()).not.toBeNull();
        await press(document.activeElement, 'Escape');
        await afterFocusReturn();
        expect(document.activeElement).toBe(row.get('[data-testid="kebab"]').element);
    });

    // Fails if: after a switch the second menu's close drops focus to the body.
    it("returns focus to the second row's kebab after a switch", async () => {
        const first = mountWith(fixActions, '<span>Courier bike</span>');
        const second = mountWith(quoteActions, '<span>Cargo bike</span>');
        boxAt(first.element, 0, 0);
        boxAt(second.element, 0, 50);
        await rightClick(first);
        rightPress(document.documentElement, 220, 70);
        await flushPromises();
        contextOn(document.documentElement, 220, 70);
        await afterFocusReturn();
        await press(document.activeElement, 'Escape');
        await afterFocusReturn();
        expect(document.activeElement).toBe(second.get('[data-testid="kebab"]').element);
    });

    // Fails if: a right press outside every row dismisses the menu and leaves focus on the body.
    it('returns focus to the kebab after a right press outside every row', async () => {
        const row = mountWith(fixActions, '<span>Courier bike</span>');
        boxAt(row.element, 0, 0);
        await rightClick(row);
        rightPress(document.documentElement, 500, 500);
        await flushPromises();
        contextOn(document.documentElement, 500, 500);
        await afterFocusReturn();
        expect(menuOf()).toBeNull();
        expect(document.activeElement).toBe(row.get('[data-testid="kebab"]').element);
    });

    // Fails if: ctrl+left outside macOS (an ordinary click there) is held for a contextmenu that
    // never follows, so the open menu stays.
    it('dismisses the menu on a ctrl+left press on another row outside macOS', async () => {
        vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Win32');
        const first = mountWith(fixActions, '<span>Courier bike</span>');
        const second = mountWith(quoteActions, '<span>Cargo bike</span>');
        boxAt(first.element, 0, 0);
        boxAt(second.element, 0, 50);
        await rightClick(first);
        document.documentElement.dispatchEvent(
            new MouseEvent('pointerdown', {
                bubbles: true,
                button: 0,
                ctrlKey: true,
                clientX: 20,
                clientY: 60,
            }),
        );
        await afterFocusReturn();
        expect(menuOf()).toBeNull();
    });

    it('moves the open menu on a second right-click on the same row', async () => {
        const row = mountWith(fixActions, '<span data-testid="inner">Courier bike</span>');
        await rightClick(row, 40, 30);
        const inner = row.get('[data-testid="inner"]').element;
        rightPress(inner);
        await flushPromises();
        contextOn(inner, 260, 40);
        await afterFocusReturn();
        await new Promise((resolve) => setTimeout(resolve, 20));

        expect(document.body.querySelectorAll('[role="menu"]')).toHaveLength(1);
        expect(landedX()).toBe(260);
    });

    it('holds the menu open only for a right press aimed at a registered target', async () => {
        const row = mountWith(fixActions, '<span data-testid="inner">Courier bike</span>');
        const inner = row.get('[data-testid="inner"]').element;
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
        const row = mountWith(
            fixActions,
            '<a data-testid="link" href="/jobs/1042">Job 1042</a><img data-testid="photo" alt="Front wheel" src="data:," /><span data-testid="text">Courier bike</span>',
        );
        for (const testid of ['link', 'photo']) {
            const event = contextOn(row.get(`[data-testid="${testid}"]`).element);
            await flushPromises();
            expect(event.defaultPrevented).toBe(false);
            expect(menuOf()).toBeNull();
        }
        const text = row.get('[data-testid="text"]').element;
        // A selection that was there when the right press went down keeps the browser's menu.
        window.getSelection()!.selectAllChildren(text);
        rightPress(text);
        const selected = contextOn(text);
        await flushPromises();
        expect(selected.defaultPrevented).toBe(false);
        expect(menuOf()).toBeNull();
        window.getSelection()!.removeAllRanges();

        rightPress(text);
        const plain = contextOn(text);
        await flushPromises();
        expect(plain.defaultPrevented).toBe(true);
        expect(menuOf()).not.toBeNull();
    });

    // Fails if: the word a right-click selects on macOS (made after the press went down, before
    // the contextmenu) hands the browser's menu to an ordinary right-click on the row's text, or a
    // contextmenu from the keyboard reads a selection and opens nothing.
    it('opens the row menu for a selection the gesture made, or one no press went down in', async () => {
        const row = mountWith(fixActions, '<span data-testid="text">Courier bike</span>');
        const text = row.get('[data-testid="text"]').element;
        rightPress(text);
        window.getSelection()!.selectAllChildren(text);
        const word = contextOn(text);
        await flushPromises();
        expect(word.defaultPrevented).toBe(true);
        expect(menuOf()).not.toBeNull();
        await press(document.activeElement, 'Escape');
        await afterFocusReturn();

        window.getSelection()!.selectAllChildren(text);
        const fromKey = contextOn(text);
        await flushPromises();
        expect(fromKey.defaultPrevented).toBe(true);
        expect(menuOf()).not.toBeNull();
    });

    it("keeps the browser's menu in a field inside the row", async () => {
        const row = mountWith(
            fixActions,
            '<input data-testid="field" aria-label="Note"><textarea data-testid="notes" aria-label="Notes"></textarea>',
        );
        for (const testid of ['field', 'notes']) {
            const event = contextOn(row.get(`[data-testid="${testid}"]`).element);
            await flushPromises();
            expect(event.defaultPrevented).toBe(false);
            expect(menuOf()).toBeNull();
        }
    });

    it("closes the open menu and keeps the browser's on a link in another row", async () => {
        const first = mountWith(fixActions, '<span>Courier bike</span>');
        const second = mountWith(quoteActions, '<a data-testid="link" href="/q/7">Quote 7</a>');
        await rightClick(first);
        const link = second.get('[data-testid="link"]').element;
        rightPress(link);
        await flushPromises();
        const event = contextOn(link);
        await afterFocusReturn();

        expect(event.defaultPrevented).toBe(false);
        expect(menuOf()).toBeNull();
    });

    it("draws an action's icon before its label, hidden from assistive technology", async () => {
        const Wrench = defineComponent({
            setup: () => () => h('svg', { 'data-testid': 'wrench', viewBox: '0 0 24 24' }),
        });
        const row = mountWith(
            [{ label: 'Service', handler: vi.fn(), icon: Wrench, testid: 'service' }],
            '<span>Courier bike</span>',
        );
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
        const row = mountWith(
            [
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
            ],
            '<span>Courier bike</span>',
        );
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
                const rows = ref([1, 2]);
                const field = (): HTMLElement => item('field');
                const Bench = defineComponent({
                    setup: () => () =>
                        h('div', [
                            h('input', { 'data-testid': 'field', 'aria-label': 'Note' }),
                            h('button', { type: 'button', 'data-testid': 'before' }, 'Bench'),
                            ...rows.value.map((id) =>
                                h(
                                    RowActions,
                                    {
                                        key: id,
                                        'data-testid': `row-${id}`,
                                        kebabTestid: `kebab-${id}`,
                                        actions: [
                                            {
                                                label: 'Move to done',
                                                testid: `move-${id}`,
                                                handler: () => {
                                                    rows.value = rows.value.filter((r) => r !== id);
                                                    if (how === 'in a microtask') {
                                                        queueMicrotask(() => field().focus());
                                                    } else {
                                                        setTimeout(() => field().focus(), 0);
                                                    }
                                                },
                                            },
                                        ],
                                    },
                                    () => h('span', `Job ${id}`),
                                ),
                            ),
                        ]),
                });
                mounted.push(mount(Bench, { attachTo: document.body }));
                await afterFocusReturn();
                item('before').focus();
                if (via === 'the pointer') {
                    item('row-1').dispatchEvent(
                        new MouseEvent('contextmenu', {
                            bubbles: true,
                            cancelable: true,
                            clientX: 20,
                            clientY: 20,
                        }),
                    );
                } else {
                    item('kebab-1').click();
                }
                await afterFocusReturn();
                item('move-1').click();
                await afterFocusReturn();
                await new Promise((resolve) => setTimeout(resolve, 60));
                expect(menuOf()).toBeNull();
                expect(document.activeElement).toBe(field());
            });
        }
    }
});

describe('RowActions: the kebab tooltip', () => {
    class Observer {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    }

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
    const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 20));

    // Pinned before the tooltip: a row that does not ask for one draws exactly this.
    it('draws what it drew without `kebab-tooltip`', () => {
        const mask = (html: string): string => html.replace(/ id="[^"]*"/g, ' id="…"');
        expect(mask(mountRow().html())).toMatchInlineSnapshot(`
          "<div data-slot="row-actions" class="border-border relative flex items-center gap-3 border-b py-2.5 last:border-b-0"><span data-testid="row-content">Courier bike</span><button id="…" type="button" aria-haspopup="menu" aria-expanded="false" data-state="closed" data-slot="row-actions-trigger" data-testid="kebab" aria-label="More actions" class="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded-md px-1.5 py-0.5 text-lg leading-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2">⋮</button>
            <!--v-if-->
          </div>"
        `);
    });

    // Fails if: the tooltip names the kebab a second time, or describes it with its own name.
    it('names the kebab once, from its own name, and does not describe it', async () => {
        vi.stubGlobal('ResizeObserver', Observer);
        const wrapper = mountRow(actions, { kebabTooltip: true, menuLabel: 'Job actions' });
        const kebab = kebabOf(wrapper).element;
        expect(kebab.hasAttribute('aria-label')).toBe(false);
        expect(nameOf(kebab)).toBe('Job actions');
        kebab.focus();
        await settle();
        expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toContain(
            'Job actions',
        );
        expect(kebab.hasAttribute('aria-describedby')).toBe(false);
    });

    // Fails if: the contract's word stops naming a kebab with no `menuLabel`.
    it("takes the contract's word when no menuLabel is given", () => {
        vi.stubGlobal('ResizeObserver', Observer);
        const wrapper = mountRow(actions, { kebabTooltip: true });
        expect(nameOf(kebabOf(wrapper).element)).toBe('More actions');
    });

    // Fails if: the tooltip wraps the kebab in an element, so the density and touch rules'
    // `[data-slot='row-actions'] > [data-slot='row-actions-trigger']` no longer reach it.
    it('keeps the kebab a direct child of the row', () => {
        vi.stubGlobal('ResizeObserver', Observer);
        const wrapper = mountRow(actions, { kebabTooltip: true });
        expect(kebabOf(wrapper).element.parentElement).toBe(wrapper.element);
        expect(
            wrapper.element.querySelector(
                ':scope > [data-slot="row-actions-trigger"][data-testid="kebab"]',
            ),
        ).toBe(kebabOf(wrapper).element);
    });

    // Fails if: the kebab under a tooltip stops opening its menu.
    it('still opens the menu', async () => {
        vi.stubGlobal('ResizeObserver', Observer);
        const wrapper = mountRow(actions, { kebabTooltip: true });
        await openKebab(wrapper);
        expect(labels()).toEqual(['Rename', 'Revoke']);
        expect(kebabOf(wrapper).attributes('aria-expanded')).toBe('true');
    });
});

describe('RowActions: a submenu row', () => {
    const toBench = vi.fn();
    const submenu: RowMenuAction[] = [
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
        const wrapper = mountRow(submenu as RowAction[]);
        await openKebab(wrapper);
        const trigger = item('move-to');
        expect(trigger.getAttribute('data-slot')).toBe('menu-sub-trigger');
        expect(item('bench-one')).toBeNull();
        trigger.focus();
        await press(trigger, 'ArrowRight');
        expect(document.body.querySelector('[data-slot="menu-sub-content"]')).not.toBeNull();
        expect(item('bench-two').hasAttribute('data-disabled')).toBe(true);
        item('bench-one').click();
        await afterFocusReturn();
        expect(toBench).toHaveBeenCalledTimes(1);
        expect(menuOf()).toBeNull();
        expect(focusedTestid()).toBe('kebab');
    });

    // Fails if: a submenu's row loses `danger`, which is `MenuItem`'s destructive tone on an
    // enabled row and the plain fade on a disabled one, as at the top level.
    it('draws a danger row of a submenu in the destructive tone, and a disabled one untoned', async () => {
        const rows: RowMenuAction[] = [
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
        ];
        const wrapper = mountRow(rows as RowAction[]);
        await openKebab(wrapper);
        item('move-to').focus();
        await press(item('move-to'), 'ArrowRight');
        expect(item('scrap').classList.contains('text-destructive')).toBe(true);
        expect(item('scrap').textContent).toBe('Scrap bin');
        expect(item('old-scrap').classList.contains('text-destructive')).toBe(false);
        expect(item('old-scrap').hasAttribute('data-disabled')).toBe(true);
        expect(item('bench-one').classList.contains('text-destructive')).toBe(false);
    });

    it('draws a submenu with no rows as disabled', async () => {
        const wrapper = mountRow(submenu as RowAction[]);
        await openKebab(wrapper);
        expect(item('nowhere').hasAttribute('data-disabled')).toBe(true);
    });

    it('closes the sub-panel with ArrowLeft and puts the focus back on its row', async () => {
        const wrapper = mountRow(submenu as RowAction[]);
        await openKebab(wrapper);
        item('move-to').focus();
        await press(item('move-to'), 'ArrowRight');
        expect(document.activeElement).toBe(item('bench-one'));
        await press(item('bench-one'), 'ArrowLeft');
        await afterFocusReturn();
        expect(document.body.querySelector('[data-slot="menu-sub-content"]')).toBeNull();
        expect(menuOf()).not.toBeNull();
        expect(focusedTestid()).toBe('move-to');
    });

    it('follows a right-to-left page: ArrowLeft opens the sub-panel and ArrowRight closes it', async () => {
        document.body.setAttribute('dir', 'rtl');
        try {
            const wrapper = mountRow(submenu as RowAction[]);
            await openKebab(wrapper);
            item('move-to').focus();
            await press(item('move-to'), 'ArrowRight');
            expect(document.body.querySelector('[data-slot="menu-sub-content"]')).toBeNull();
            await press(item('move-to'), 'ArrowLeft');
            expect(document.activeElement).toBe(item('bench-one'));
            await press(item('bench-one'), 'ArrowRight');
            await afterFocusReturn();
            expect(document.body.querySelector('[data-slot="menu-sub-content"]')).toBeNull();
            expect(focusedTestid()).toBe('move-to');
        } finally {
            document.body.removeAttribute('dir');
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
        ] as unknown as RowAction[];
        const wrapper = mountRow(odd);
        await openKebab(wrapper);
        expect(item('rename').getAttribute('data-slot')).toBe('menu-item');
        item('rename').click();
        expect(run).toHaveBeenCalledOnce();
        await afterFocusReturn();
        await openKebab(wrapper);
        // Its one row is a link, which a submenu does not draw, so it has no rows and is disabled.
        expect(item('move-to').hasAttribute('data-disabled')).toBe(true);
        expect(item('shop')).toBeNull();
    });
});

describe('a busy row', () => {
    const Glyph = defineComponent({ render: () => h('svg', { 'data-testid': 'glyph' }) });
    const spinner = (testid: string) => item(testid).querySelector('[data-slot="spinner"]');
    const click = async (testid: string): Promise<void> => {
        item(testid).click();
        await flushPromises();
    };

    it('shows a spinner for its glyph, stays in the path of the arrows and is refused', async () => {
        const handler = vi.fn();
        const wrapper = mountRow([
            { label: 'Print', testid: 'print', busy: true, icon: Glyph, handler },
            { label: 'Rename', testid: 'rename', handler },
        ]);
        await openKebab(wrapper);
        await afterFocusReturn();
        expect(focusedTestid()).toBe('print');
        expect(item('print').getAttribute('aria-busy')).toBe('true');
        expect(item('print').getAttribute('aria-disabled')).toBe('true');
        expect(item('print').hasAttribute('data-disabled')).toBe(false);
        expect(spinner('print')).not.toBeNull();
        expect(item('print').querySelector('[data-testid="glyph"]')).toBeNull();
        expect(spinner('rename')).toBeNull();

        await click('print');
        await press(item('print'), 'Enter');
        expect(handler).not.toHaveBeenCalled();
        expect(menuOf()).not.toBeNull();
        // The engine renders the row again as the highlight moves; the attribute stays.
        await press(item('print'), 'ArrowDown');
        expect(item('print').getAttribute('aria-disabled')).toBe('true');
    });

    it('is an ordinary row again once it is done, and disabled wins over it', async () => {
        const handler = vi.fn();
        const row = (busy: boolean): RowAction[] => [
            { label: 'Print', testid: 'print', busy, handler },
            { label: 'Delete', testid: 'delete', busy: true, disabled: true, handler },
        ];
        const wrapper = mountRow(row(true));
        await openKebab(wrapper);
        expect(spinner('delete')).toBeNull();
        expect(item('delete').hasAttribute('data-disabled')).toBe(true);
        await wrapper.setProps({ actions: row(false) });
        expect(item('print').hasAttribute('aria-disabled')).toBe(false);
        expect(item('print').hasAttribute('aria-busy')).toBe(false);
        await click('print');
        expect(handler).toHaveBeenCalledOnce();
    });

    it('shows on the row of the submenu that holds it, which still opens', async () => {
        const wrapper = mountRow([
            {
                label: 'Move',
                testid: 'move',
                children: [{ label: 'Shelf A', testid: 'a', busy: true, handler: vi.fn() }],
            },
        ] as unknown as RowAction[]);
        await openKebab(wrapper);
        expect(spinner('move')).not.toBeNull();
        expect(item('move').hasAttribute('aria-disabled')).toBe(false);
        await press(item('move'), 'ArrowRight');
        await afterFocusReturn();
        expect(item('a').getAttribute('aria-disabled')).toBe('true');
    });
});
