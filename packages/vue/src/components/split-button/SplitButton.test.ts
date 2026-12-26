import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
// The package barrel, not `./SplitButton.vue`: the slot test below has to mount what a consumer
// mounts. A slot that is tested through an inner file and never reaches the public export is
// the one Critical the previous slice shipped.
import { SplitButton, type SplitButtonItem } from '../../index';

const primary: SplitButtonItem = { value: 'save', label: 'Save' };
const items: SplitButtonItem[] = [
    { value: 'show', label: 'Save and view', hint: 'Detail page' },
    { value: 'edit', label: 'Save and keep editing' },
    { value: 'new', label: 'Save and add another' },
];

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

// Attached to the document: reka-ui portals the open menu to <body>, and focus only moves
// between elements that are in the document.
function mountButton(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const wrapper = mount(SplitButton, {
        props: { primary, items, testid: 'save', ...props },
        slots: slots as Record<string, () => unknown>,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const arrowOf = (wrapper: VueWrapper) =>
    wrapper.get<HTMLButtonElement>('[data-testid="save-menu"]');

async function openMenu(wrapper: VueWrapper): Promise<void> {
    await arrowOf(wrapper).trigger('click');
    await flushPromises();
}

function menuItem(value: string): HTMLElement | null {
    return document.body.querySelector<HTMLElement>(`[data-testid="save-item-${value}"]`);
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

describe('SplitButton', () => {
    it('emits the primary value when the main part is clicked', async () => {
        const wrapper = mountButton();
        await wrapper.get('[data-testid="save"]').trigger('click');
        expect(wrapper.emitted('select')).toEqual([['save']]);
    });

    it('labels the main part with the primary label', () => {
        const wrapper = mountButton();
        expect(wrapper.get('[data-testid="save"]').text()).toBe('Save');
    });

    it('opens a menu with every item from the arrow and offers the hint beside the label', async () => {
        const wrapper = mountButton();
        expect(menuItem('show')).toBeNull();

        await openMenu(wrapper);

        const show = menuItem('show');
        expect(show?.textContent).toContain('Save and view');
        expect(show?.textContent).toContain('Detail page');
        expect(menuItem('edit')?.textContent).toContain('Save and keep editing');
    });

    it('draws a danger entry in the destructive tone at rest, and the others in none', async () => {
        const wrapper = mountButton({
            items: [...items, { value: 'discard', label: 'Discard the quote', danger: true }],
        });
        await openMenu(wrapper);
        expect(menuItem('discard')?.classList.contains('text-destructive')).toBe(true);
        expect(menuItem('discard')?.textContent).toBe('Discard the quote');
        expect(menuItem('edit')?.classList.contains('text-destructive')).toBe(false);
        // The main part ignores it, as it ignores `hint`.
        wrapper.unmount();
        mounted.splice(0);
        const main = mountButton({ primary: { ...primary, danger: true } });
        expect(main.get('[data-testid="save"]').classes()).not.toContain('text-destructive');
    });

    it('marks the arrow as a menu trigger and names it from the label contract', async () => {
        const wrapper = mountButton();
        const arrow = arrowOf(wrapper);
        expect(arrow.attributes('aria-haspopup')).toBe('menu');
        expect(arrow.attributes('aria-label')).toBe('More actions');
        expect(arrow.attributes('aria-expanded')).toBe('false');

        await openMenu(wrapper);
        expect(arrow.attributes('aria-expanded')).toBe('true');
    });

    it('takes the arrow label from menuLabel before the contract', () => {
        const wrapper = mountButton({ menuLabel: 'More save options' });
        expect(arrowOf(wrapper).attributes('aria-label')).toBe('More save options');
    });

    it('takes the arrow label from a host that provides the contract', () => {
        const host = defineComponent({
            setup() {
                provideUiLabels({ moreActions: 'Weitere Aktionen' });
                return () => h(SplitButton, { primary, items, testid: 'save' });
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        mounted.push(wrapper);
        expect(arrowOf(wrapper).attributes('aria-label')).toBe('Weitere Aktionen');
    });

    it('emits the chosen item and closes the menu', async () => {
        const wrapper = mountButton();
        await openMenu(wrapper);

        menuItem('edit')?.click();
        await flushPromises();

        expect(wrapper.emitted('select')).toEqual([['edit']]);
        expect(menuItem('edit')).toBeNull();
        expect(arrowOf(wrapper).attributes('aria-expanded')).toBe('false');
    });

    it('closes on Escape without emitting', async () => {
        const wrapper = mountButton();
        await openMenu(wrapper);
        expect(menuItem('show')).not.toBeNull();

        await press(menuItem('show'), 'Escape');

        expect(menuItem('show')).toBeNull();
        expect(wrapper.emitted('select')).toBeUndefined();
    });

    it('closes on an outside click without emitting', async () => {
        const wrapper = mountButton();
        await openMenu(wrapper);
        expect(menuItem('show')).not.toBeNull();

        // jsdom has no PointerEvent; reka-ui only reads the event's target and type.
        document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
        await flushPromises();

        expect(menuItem('show')).toBeNull();
        expect(wrapper.emitted('select')).toBeUndefined();
    });

    it('renders a single plain button without an arrow when there are no items', () => {
        const wrapper = mountButton({ items: [] });
        expect(wrapper.find('[data-testid="save"]').exists()).toBe(true);
        expect(wrapper.find('[data-testid="save-menu"]').exists()).toBe(false);
    });

    it('still emits the primary value when there are no items', async () => {
        const wrapper = mountButton({ items: [] });
        await wrapper.get('[data-testid="save"]').trigger('click');
        expect(wrapper.emitted('select')).toEqual([['save']]);
    });

    it('closes an open menu at once when it turns disabled, and emits nothing on the change', async () => {
        const wrapper = mountButton();
        arrowOf(wrapper).element.focus();
        await openMenu(wrapper);
        expect(menuItem('show')).not.toBeNull();

        await wrapper.setProps({ disabled: true });
        await afterFocusReturn();

        expect(menuItem('show')).toBeNull();
        expect(document.body.querySelector('[role="menu"]')).toBeNull();
        expect(arrowOf(wrapper).attributes('aria-expanded')).toBe('false');
        expect(wrapper.emitted('select')).toBeUndefined();
        // Reka hands focus back to the arrow, which is disabled by then and cannot take it.
        expect(document.activeElement).toBe(document.body);
    });

    it('opens again after it is enabled again, with nothing left open meanwhile', async () => {
        const wrapper = mountButton();
        await openMenu(wrapper);
        await wrapper.setProps({ disabled: true });
        await afterFocusReturn();
        await wrapper.setProps({ disabled: false });
        await afterFocusReturn();
        expect(menuItem('show')).toBeNull();

        await openMenu(wrapper);
        expect(menuItem('show')).not.toBeNull();
    });

    it('never opens when it is disabled from the start', async () => {
        const wrapper = mountButton({ disabled: true });
        await arrowOf(wrapper).trigger('click');
        await press(arrowOf(wrapper).element, 'ArrowDown');
        await press(arrowOf(wrapper).element, 'Enter');
        expect(menuItem('show')).toBeNull();
        expect(wrapper.emitted('select')).toBeUndefined();
    });

    it('disables both parts and emits nothing when disabled', async () => {
        const wrapper = mountButton({ disabled: true });
        const main = wrapper.get<HTMLButtonElement>('[data-testid="save"]');
        expect(main.element.disabled).toBe(true);
        expect(arrowOf(wrapper).element.disabled).toBe(true);

        await main.trigger('click');
        await openMenu(wrapper);

        expect(wrapper.emitted('select')).toBeUndefined();
        expect(menuItem('show')).toBeNull();
    });

    it('leaves the main part enabled by default', () => {
        const wrapper = mountButton({ items: [] });
        expect(wrapper.get<HTMLButtonElement>('[data-testid="save"]').element.disabled).toBe(false);
    });

    describe('by keyboard', () => {
        // Nothing here clicks: the trigger is focused and keys are pressed, because a menu a
        // pointer can open and a keyboard cannot is the failure this describe exists to catch.
        it('reaches every item from the trigger, and Escape returns focus to it', async () => {
            const wrapper = mountButton();
            const arrow = arrowOf(wrapper).element;
            arrow.focus();
            expect(document.activeElement).toBe(arrow);

            await press(arrow, 'ArrowDown');
            expect(menuItem('show')).not.toBeNull();

            // Opened by keyboard, focus is already on the first item.
            const visited: (string | null)[] = [];
            for (const expected of items) {
                const focused = document.activeElement as HTMLElement | null;
                visited.push(focused?.getAttribute('data-testid') ?? null);
                expect(focused?.getAttribute('data-testid'), expected.value).toBe(
                    `save-item-${expected.value}`,
                );
                await press(focused, 'ArrowDown');
            }
            expect(visited).toEqual(items.map((item) => `save-item-${item.value}`));

            await press(document.activeElement, 'Escape');
            await afterFocusReturn();

            expect(menuItem('show')).toBeNull();
            expect(document.activeElement).toBe(arrow);
            expect(wrapper.emitted('select')).toBeUndefined();
        });

        it('opens from Enter and from Space as well as the arrow key', async () => {
            for (const key of ['Enter', ' ']) {
                const wrapper = mountButton();
                const arrow = arrowOf(wrapper).element;
                arrow.focus();
                await press(arrow, key);
                expect(menuItem('show'), JSON.stringify(key)).not.toBeNull();
                wrapper.unmount();
                mounted.length = 0;
                document.body.innerHTML = '';
            }
        });

        it('stops at the ends of the list rather than wrapping, and walks back with ArrowUp', async () => {
            const wrapper = mountButton();
            const arrow = arrowOf(wrapper).element;
            arrow.focus();
            await press(arrow, 'ArrowDown');

            // Past the last row, and stays on it. The count is rows + 1 on purpose: with three
            // rows a wrapping list ends on the second row after four presses, whereas a count
            // that is a multiple of three would land back on the last row and hide the wrap.
            for (let i = 0; i < items.length + 1; i += 1) {
                await press(document.activeElement, 'ArrowDown');
            }
            expect((document.activeElement as HTMLElement).dataset.testid).toBe('save-item-new');

            // Back to the first, and one more: stays on it.
            for (let i = 0; i < items.length + 1; i += 1) {
                await press(document.activeElement, 'ArrowUp');
            }
            expect((document.activeElement as HTMLElement).dataset.testid).toBe('save-item-show');
        });

        it('chooses the focused item with Enter and hands focus back to the trigger', async () => {
            const wrapper = mountButton();
            const arrow = arrowOf(wrapper).element;
            arrow.focus();
            await press(arrow, 'ArrowDown');
            await press(document.activeElement, 'ArrowDown');
            await press(document.activeElement, 'Enter');
            await afterFocusReturn();

            expect(wrapper.emitted('select')).toEqual([['edit']]);
            expect(menuItem('edit')).toBeNull();
            expect(document.activeElement).toBe(arrow);
        });

        it('keeps focus inside the open menu: Tab is held, and no item is a tab stop', async () => {
            const wrapper = mountButton();
            const arrow = arrowOf(wrapper).element;
            arrow.focus();
            await press(arrow, 'ArrowDown');

            const rows = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
            expect(rows).toHaveLength(items.length);
            // Rows are reached by the arrow keys, never by Tab: every one is -1, the focused
            // one included.
            expect(rows.map((row) => row.tabIndex)).toEqual(rows.map(() => -1));

            const tab = new KeyboardEvent('keydown', {
                key: 'Tab',
                bubbles: true,
                cancelable: true,
            });
            document.activeElement?.dispatchEvent(tab);
            expect(tab.defaultPrevented).toBe(true);
        });
    });

    describe('the trigger-icon slot', () => {
        // Mounts `SplitButton` as the barrel exports it, the way a consumer does.
        it('draws the package glyph by default', () => {
            const wrapper = mountButton();
            const arrow = arrowOf(wrapper);
            expect(arrow.find('svg').exists()).toBe(true);
            expect(arrow.find('svg').attributes('aria-hidden')).toBe('true');
        });

        it("passes a consumer's own icon through SplitButton itself", () => {
            const wrapper = mountButton(
                {},
                { 'trigger-icon': () => h('b', { 'data-testid': 'mine' }, 'v') },
            );
            const arrow = arrowOf(wrapper);
            expect(arrow.find('[data-testid="mine"]').exists()).toBe(true);
            expect(arrow.find('svg').exists()).toBe(false);
            expect(arrow.attributes('aria-label')).toBe('More actions');
        });
    });

    describe('what it draws', () => {
        it('marks its parts, so a page style or a test can find them', async () => {
            const wrapper = mountButton();
            expect(wrapper.attributes('data-slot')).toBe('split-button');
            expect(wrapper.get('[data-testid="save"]').attributes('data-slot')).toBe('button');
            await openMenu(wrapper);
            const panel = document.body.querySelector('[role="menu"]');
            expect(panel?.getAttribute('data-slot')).toBe('menu-content');
            expect(menuItem('show')?.getAttribute('data-slot')).toBe('menu-item');
        });

        it('draws the open menu on the body, outside an ancestor that clips', async () => {
            const host = document.createElement('div');
            host.className = 'overflow-hidden';
            document.body.appendChild(host);
            const wrapper = mount(SplitButton, {
                props: { primary, items, testid: 'save' },
                attachTo: host,
            });
            mounted.push(wrapper);
            await openMenu(wrapper);

            const panel = document.body.querySelector('[role="menu"]');
            expect(panel).not.toBeNull();
            expect(host.contains(panel)).toBe(false);
        });

        it('joins the two parts into one pill: only the outer corners are rounded', () => {
            const wrapper = mountButton();
            const main = wrapper.get('[data-testid="save"]').classes();
            const arrow = arrowOf(wrapper).classes();
            expect(main).toContain('rounded-r-none');
            expect(arrow).toContain('rounded-l-none');
        });

        it('lets both fills reach their own border box, so the pill is one height and the divider sits on the fill', () => {
            const wrapper = mountButton();
            expect(wrapper.get('[data-testid="save"]').classes()).toContain('bg-clip-border');
            expect(arrowOf(wrapper).classes()).toContain('bg-clip-border');
        });

        it('rounds both corners of the main part when there is no arrow beside it', () => {
            const wrapper = mountButton({ items: [] });
            expect(wrapper.get('[data-testid="save"]').classes()).not.toContain('rounded-r-none');
        });

        it('draws the focused item with an inset ring, because it sits in a clipping panel', async () => {
            const wrapper = mountButton();
            await openMenu(wrapper);
            const classes = (menuItem('show') as HTMLElement).className;
            expect(classes).toContain('data-highlighted:ring-2');
            expect(classes).toContain('data-highlighted:ring-inset');
            expect(classes).toContain('data-highlighted:ring-ring');
        });

        it('draws the hint in the quiet ink, and in the highlighted ink on a highlighted row', async () => {
            const wrapper = mountButton();
            await openMenu(wrapper);
            const hint = menuItem('show')?.querySelector('span:nth-child(2)');
            const classes = [...(hint?.classList ?? [])];
            expect(classes).toContain('text-muted-foreground');
            expect(classes).toContain('group-data-highlighted/item:text-accent-foreground');
        });

        it('fades a disabled item to opacity-50', async () => {
            const wrapper = mountButton();
            await openMenu(wrapper);
            expect((menuItem('show') as HTMLElement).className).toContain(
                'data-disabled:opacity-50',
            );
        });
    });

    describe('loading', () => {
        it("keeps today's split button without loading", () => {
            const plain = mountButton();
            const off = mountButton({ loading: false });
            expect(off.html()).toBe(plain.html());
            const main = plain.get('[data-testid="save"]');
            expect(main.attributes('aria-busy')).toBeUndefined();
            expect(main.find('[data-slot="spinner"]').exists()).toBe(false);
            expect(arrowOf(plain).attributes('aria-disabled')).toBeUndefined();
            expect(arrowOf(plain).classes()).not.toContain('opacity-50');
        });

        it('busies the main part', () => {
            const wrapper = mountButton({ loading: true });
            const main = wrapper.get('[data-testid="save"]');
            expect(main.attributes('aria-busy')).toBe('true');
            expect(main.attributes('aria-disabled')).toBe('true');
            expect(main.attributes('disabled')).toBeUndefined();
            expect(main.find('[data-slot="spinner"]').exists()).toBe(true);
            expect(main.text()).toBe('Save');
        });

        it('ignores a press on the busy main part', async () => {
            const wrapper = mountButton({ loading: true });
            await new Promise((resolve) => setTimeout(resolve, 10));
            const main = wrapper.get<HTMLButtonElement>('[data-testid="save"]').element;
            main.focus();
            main.click();
            await press(main, 'Enter');
            main.click();
            expect(wrapper.emitted('select')).toBeUndefined();
            expect(document.activeElement).toBe(main);
        });

        it('shuts the arrow while busy', async () => {
            const wrapper = mountButton({ loading: true });
            const arrow = arrowOf(wrapper);
            expect(arrow.attributes('aria-disabled')).toBe('true');
            expect(arrow.classes()).toContain('opacity-50');
            // Faded but not natively disabled: it keeps its tab stop beside the busy main part.
            expect(arrow.element.disabled).toBe(false);

            await openMenu(wrapper);
            arrow.element.focus();
            for (const key of ['Enter', ' ', 'ArrowDown']) await press(arrow.element, key);
            expect(menuItem('show')).toBeNull();
            expect(document.body.querySelector('[role="menu"]')).toBeNull();
            expect(wrapper.emitted('select')).toBeUndefined();
        });

        it('closes an open menu when it turns busy, and opens again once it is not', async () => {
            const wrapper = mountButton();
            await openMenu(wrapper);
            expect(menuItem('show')).not.toBeNull();
            await wrapper.setProps({ loading: true });
            await afterFocusReturn();
            expect(menuItem('show')).toBeNull();
            await wrapper.setProps({ loading: false });
            await openMenu(wrapper);
            expect(menuItem('show')).not.toBeNull();
            expect(wrapper.emitted('select')).toBeUndefined();
        });
    });
});

describe('SplitButton: disabled with a reason', () => {
    const REASON = 'The job is closed.';
    class Observer {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    }
    beforeEach(() => vi.stubGlobal('ResizeObserver', Observer));
    afterEach(() => vi.unstubAllGlobals());

    // Fails if: the prop, absent or empty, changes the markup.
    it('draws what it drew without a reason, and an empty string is no reason', () => {
        const plain = mountButton().html();
        expect(mountButton({ disabledReason: undefined }).html()).toBe(plain);
        expect(mountButton({ disabledReason: '' }).html()).toBe(plain);
    });

    // Fails if: either part is natively disabled, unfaded, faded whole or not described.
    it('disables both parts with the reason, focusable and described by it', async () => {
        const wrapper = mountButton({ disabledReason: REASON, disabled: true });
        await flushPromises();
        for (const part of [
            wrapper.get<HTMLButtonElement>('[data-testid="save"]'),
            arrowOf(wrapper),
        ]) {
            const el = part.element;
            expect(el.getAttribute('aria-disabled')).toBe('true');
            expect(el.hasAttribute('data-disabled-reason')).toBe(true);
            expect(el.disabled).toBe(false);
            expect(part.classes()).not.toContain('opacity-50');
            expect(part.classes()).toContain('bg-primary/50');
            expect(part.classes()).toContain('cursor-not-allowed');
            const ids = el.getAttribute('aria-describedby')!.split(' ');
            expect(document.getElementById(ids[ids.length - 1]!)?.textContent).toBe(REASON);
            el.focus();
            expect(document.activeElement).toBe(el);
        }
    });

    // Fails if: the arrow's copy of the reason is page text a screen reader reads in browse mode.
    it("hides the arrow's copy of the reason rather than drawing it visually hidden", async () => {
        const wrapper = mountButton({ disabledReason: REASON });
        await flushPromises();
        const ids = arrowOf(wrapper).element.getAttribute('aria-describedby')!.split(' ');
        const note = document.getElementById(ids[ids.length - 1]!)!;
        expect(note.getAttribute('data-slot')).toBe('split-button-reason');
        expect(note.hidden).toBe(true);
        expect(note.classList.contains('sr-only')).toBe(false);
    });

    // Fails if: a press on the main part emits, or the arrow opens its menu.
    it('refuses both parts: the main part emits nothing and the menu does not open', async () => {
        const wrapper = mountButton({ disabledReason: REASON, loading: true });
        await new Promise((resolve) => setTimeout(resolve, 10));
        const mainPart = wrapper.get<HTMLButtonElement>('[data-testid="save"]').element;
        expect(mainPart.hasAttribute('aria-busy')).toBe(false);
        mainPart.click();
        await press(mainPart, 'Enter');
        await openMenu(wrapper);
        const arrow = arrowOf(wrapper).element;
        arrow.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
        arrow.focus();
        for (const key of ['Enter', ' ', 'ArrowDown']) await press(arrow, key);
        expect(menuItem('show')).toBeNull();
        expect(document.body.querySelector('[role="menu"]')).toBeNull();
        expect(wrapper.emitted('select')).toBeUndefined();
    });

    // Fails if: a menu open when the reason arrives stays open.
    it('closes an open menu when a reason arrives', async () => {
        const wrapper = mountButton();
        await openMenu(wrapper);
        expect(menuItem('show')).not.toBeNull();
        await wrapper.setProps({ disabledReason: REASON });
        await afterFocusReturn();
        expect(menuItem('show')).toBeNull();
    });

    // Fails if: a reason arriving or leaving mounts either part again.
    it('keeps both parts mounted and focused while a reason arrives and leaves', async () => {
        const wrapper = mountButton();
        await new Promise((resolve) => setTimeout(resolve, 10));
        const mainPart = wrapper.get('[data-testid="save"]').element as HTMLElement;
        const arrow = arrowOf(wrapper).element;
        for (const part of [mainPart, arrow]) {
            part.focus();
            for (const next of [REASON, undefined]) {
                await wrapper.setProps({ disabledReason: next });
                await new Promise((resolve) => setTimeout(resolve, 10));
                expect(wrapper.get('[data-testid="save"]').element).toBe(mainPart);
                expect(arrowOf(wrapper).element).toBe(arrow);
                expect(document.activeElement).toBe(part);
            }
        }
    });
});
