import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, type Slot } from 'vue';
import UserMenu from './UserMenu.vue';
import { AppearancePicker } from '../appearance-picker';
import { Dropdown } from '../dropdown';

const items = [
    { id: 'profile', label: 'Profile', hint: 'G P' },
    { id: 'settings', label: 'Settings' },
];
const leave = { id: 'sign-out', label: 'Sign out' };

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

function mountMenu(slots: Record<string, Slot | string> = {}) {
    const wrapper = mount(UserMenu, {
        props: { name: 'Mara Linden', secondary: 'Front desk', items, leave },
        slots,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const trigger = (wrapper: VueWrapper) =>
    wrapper.get<HTMLButtonElement>('[data-slot="user-menu-trigger"]');
const panel = () => document.body.querySelector<HTMLElement>('[data-slot="menu-content"]');
const region = () => document.body.querySelector<HTMLElement>('[data-slot="user-menu-content"]');
const rowList = () => document.body.querySelector<HTMLElement>('[data-slot="user-menu-rows"]');
const footer = () => document.body.querySelector<HTMLElement>('[data-slot="user-menu-footer"]');
const byId = (id: string) => document.getElementById(id) as HTMLElement;
const row = (id: string) =>
    document.body.querySelector<HTMLElement>(`[data-testid="user-menu-${id}"]`) as HTMLElement;
const active = () =>
    (document.activeElement as HTMLElement | null)?.id ||
    (document.activeElement as HTMLElement | null)?.dataset.testid ||
    (document.activeElement as HTMLElement | null)?.dataset.slot;

/** A key pressed on the element that holds focus, the way a keyboard delivers it. */
async function press(key: string, init: KeyboardEventInit = {}) {
    document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
    );
    await flushPromises();
}

/** Reka hands focus back on a zero-delay timer once the menu is gone. */
async function settle() {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 10));
    await flushPromises();
}

/** A mode group with a roving tab stop, and a second control after it. */
const segment =
    '<div role="radiogroup" aria-label="Mode"><button id="light" role="radio" aria-checked="true" tabindex="0">Light</button><button id="dark" role="radio" aria-checked="false" tabindex="-1">Dark</button></div><button id="again" type="button">Try again</button>';
const FOOTER = 'Version 1.4.2 · Connected';

async function open(wrapper: VueWrapper) {
    await trigger(wrapper).trigger('click');
    await flushPromises();
}

/**
 * The panel's markup with the ids the instance generates, the engine's position and Vue's
 * placeholder comments taken out.
 */
function markup(element: HTMLElement | null): string {
    return (element?.outerHTML ?? '')
        .replace(/ (id|aria-labelledby|aria-describedby|aria-controls)="[^"]*"/g, '')
        .replace(/ style="[^"]*"/g, '')
        .replace(/<!--[\s\S]*?-->/g, '');
}

describe('UserMenu without the slots', () => {
    it('draws the panel it drew before the slots existed', async () => {
        const wrapper = mountMenu();
        await open(wrapper);

        expect(trigger(wrapper).attributes('aria-haspopup')).toBe('menu');
        expect(markup(panel())).toMatchInlineSnapshot(
            `"<div data-dismissable-layer="" tabindex="-1" data-slot="menu-content" class="bg-popover text-popover-foreground ring-foreground/10 z-50 max-h-(--reka-dropdown-menu-content-available-height) min-w-64 overflow-x-hidden overflow-y-auto rounded-lg p-1 shadow-md ring-1 outline-none" data-orientation="vertical" role="menu" aria-orientation="vertical" data-reka-menu-content="" data-state="open" data-side="bottom" data-align="end" dir="ltr"><div data-slot="user-menu-identity" class="flex items-center gap-3 px-2.5 py-2"><div data-testid="record-avatar" data-slot="record-avatar" class="text-primary-foreground flex shrink-0 items-center justify-center overflow-hidden text-sm font-bold rounded-full size-10">ML</div><div class="min-w-0"><div class="text-popover-foreground truncate text-[13px] font-semibold">Mara Linden</div><div data-slot="user-menu-secondary" class="text-muted-foreground truncate text-[11px]">Front desk</div></div></div><div role="separator" aria-orientation="horizontal" data-slot="menu-separator" class="bg-border -mx-1 my-1 h-px"></div><div data-reka-collection-item="" role="menuitem" tabindex="-1" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap" data-testid="user-menu-profile"><span>Profile</span><span data-slot="user-menu-hint" class="text-muted-foreground group-data-highlighted/item:text-accent-foreground text-[11px]">G P</span></div><div data-reka-collection-item="" role="menuitem" tabindex="-1" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap" data-testid="user-menu-settings"><span>Settings</span></div><div role="separator" aria-orientation="horizontal" data-slot="menu-separator" class="bg-border -mx-1 my-1 h-px"></div><div data-reka-collection-item="" role="menuitem" tabindex="-1" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap text-destructive" data-testid="user-menu-sign-out"><span>Sign out</span></div></div>"`,
        );
    });
});

describe('UserMenu with a content slot', () => {
    it.each(['avatar', 'row'] as const)(
        'names the dialog by the person alone, behind the %s trigger',
        async (kind) => {
            const wrapper = mount(UserMenu, {
                props: {
                    name: 'Mara Linden',
                    secondary: 'Front desk',
                    items,
                    leave,
                    trigger: kind,
                },
                slots: { content: segment },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await open(wrapper);

            const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]');
            expect(dialog).toBe(panel());
            expect(dialog?.getAttribute('aria-label')).toBe('Mara Linden');
            // The engine's link to the trigger would name it again by the trigger's text.
            expect(dialog?.hasAttribute('aria-labelledby')).toBe(false);
        },
    );

    it('draws the panel as a dialog named by the person, with the rows in a menu of their own', async () => {
        const wrapper = mountMenu({ content: segment });
        await open(wrapper);

        expect(trigger(wrapper).attributes('aria-haspopup')).toBe('dialog');
        expect(panel()?.getAttribute('role')).toBe('dialog');
        expect(panel()?.getAttribute('aria-label')).toBe('Mara Linden');
        expect(panel()?.hasAttribute('aria-orientation')).toBe(false);
        expect(rowList()?.getAttribute('role')).toBe('menu');
        expect(rowList()?.getAttribute('aria-label')).toBe('Mara Linden');
        expect(
            [...rowList()!.querySelectorAll('[role="menuitem"]')].map((r) => r.textContent),
        ).toEqual(['ProfileG P', 'Settings', 'Sign out']);
        // The slot is no row and sits outside the rows' menu.
        expect(rowList()?.contains(region())).toBe(false);
        expect(region()?.closest('[role="menu"]')).toBe(null);
    });

    it('draws the identity, the slot, the rows and the footer in that order', async () => {
        const wrapper = mountMenu({ content: segment, footer: FOOTER });
        await open(wrapper);

        const parts = [...panel()!.children].map(
            (child) => (child as HTMLElement).dataset.slot ?? child.getAttribute('role'),
        );
        expect(parts).toEqual([
            'user-menu-identity',
            'menu-separator',
            'user-menu-content',
            'user-menu-rows',
            'menu-separator',
            'user-menu-footer',
        ]);
        expect(region()?.className).toBe('px-2.5 pt-1 pb-2');
    });

    it('opens with the focus on the panel, never in the slot', async () => {
        const wrapper = mountMenu({ content: segment });
        await open(wrapper);

        expect(document.activeElement).toBe(panel());
    });

    it('opens onto the first row with ArrowDown on the trigger', async () => {
        const wrapper = mountMenu({ content: segment });
        trigger(wrapper).element.focus();
        await press('ArrowDown');

        expect(active()).toBe('user-menu-profile');
    });

    it('loops Tab between the slot and the rows, which are one stop', async () => {
        const wrapper = mountMenu({ content: segment });
        await open(wrapper);

        await press('Tab');
        expect(active()).toBe('light');
        await press('Tab');
        expect(active()).toBe('again');
        await press('Tab');
        expect(active()).toBe('user-menu-profile');
        await press('Tab');
        expect(active()).toBe('light');
    });

    it('runs the other way with Shift+Tab, from the panel to the rows first', async () => {
        const wrapper = mountMenu({ content: segment });
        await open(wrapper);

        await press('Tab', { shiftKey: true });
        expect(active()).toBe('user-menu-profile');
        await press('Tab', { shiftKey: true });
        expect(active()).toBe('again');
        await press('Tab', { shiftKey: true });
        expect(active()).toBe('light');
        await press('Tab', { shiftKey: true });
        expect(active()).toBe('user-menu-profile');
    });

    it('comes back to the row that last held the focus', async () => {
        const wrapper = mountMenu({ content: segment });
        trigger(wrapper).element.focus();
        await press('ArrowDown');
        await press('ArrowDown');
        expect(active()).toBe('user-menu-settings');

        await press('Tab');
        expect(active()).toBe('light');
        await press('Tab', { shiftKey: true });
        expect(active()).toBe('user-menu-settings');
    });

    it('keeps the arrows inside the rows and stops at their ends', async () => {
        const wrapper = mountMenu({ content: segment });
        trigger(wrapper).element.focus();
        await press('ArrowDown');
        await press('ArrowUp');
        expect(active()).toBe('user-menu-profile');
        await press('End');
        expect(active()).toBe('user-menu-sign-out');
        await press('ArrowDown');
        expect(active()).toBe('user-menu-sign-out');
    });

    it('leaves every key inside the slot to its control, and none reaches a row', async () => {
        const own = vi.fn();
        const wrapper = mountMenu({
            content: () => [h('button', { id: 'light', type: 'button', onKeydown: own }, 'Light')],
        });
        await open(wrapper);
        byId('light').focus();

        await press('ArrowDown');
        await press('End');
        await press('s');
        expect(active()).toBe('light');
        expect(own).toHaveBeenCalledTimes(3);
        expect(panel()).not.toBe(null);
    });

    it('closes on Escape from inside the slot and gives the focus back to the trigger', async () => {
        const wrapper = mountMenu({ content: segment });
        await open(wrapper);
        await press('Tab');
        expect(active()).toBe('light');

        await press('Escape');
        await settle();
        expect(panel()).toBe(null);
        expect(document.activeElement).toBe(trigger(wrapper).element);
    });

    it('stays open on a press inside the slot, and closes on a row chosen', async () => {
        const wrapper = mountMenu({ content: segment });
        await open(wrapper);

        byId('dark').click();
        await settle();
        expect(panel()).not.toBe(null);

        row('settings').click();
        await settle();
        expect(panel()).toBe(null);
        expect(wrapper.emitted('select')).toEqual([['settings']]);
    });

    it('keeps the focus in the slot when the engine would take it to the panel', async () => {
        const wrapper = mountMenu({ content: segment });
        await open(wrapper);
        await press('Tab');
        expect(active()).toBe('light');

        // What the engine does when the pointer leaves a row. Its roving focus would send the
        // focus on to a row: that is cancelled, so no row takes it, even for a moment.
        const reached: string[] = [];
        rowList()!.addEventListener('focusin', (event) =>
            reached.push((event.target as HTMLElement).dataset.testid ?? ''),
        );
        panel()!.focus();
        expect(active()).toBe('light');
        expect(reached).toEqual([]);
    });

    it('lets the pointer take the focus out of the slot onto a row', async () => {
        const wrapper = mountMenu({ content: segment });
        await open(wrapper);
        await press('Tab');
        expect(active()).toBe('light');

        row('settings').dispatchEvent(
            new PointerEvent('pointermove', {
                bubbles: true,
                cancelable: true,
                pointerType: 'mouse',
            }),
        );
        await flushPromises();
        expect(active()).toBe('user-menu-settings');
    });

    it('keeps the focus in the slot when the pointer leaves the row it rested on', async () => {
        const wrapper = mountMenu({ content: segment });
        await open(wrapper);
        const POINTER = { bubbles: true, cancelable: true, pointerType: 'mouse' } as const;
        row('settings').dispatchEvent(new PointerEvent('pointermove', POINTER));
        await flushPromises();
        expect(active()).toBe('user-menu-settings');

        await press('Tab');
        expect(active()).toBe('light');
        row('settings').dispatchEvent(new PointerEvent('pointerleave', POINTER));
        await flushPromises();
        expect(active()).toBe('light');
    });

    it('lets the engine focus the panel when the focus was on a row', async () => {
        const wrapper = mountMenu({ content: segment });
        trigger(wrapper).element.focus();
        await press('ArrowDown');

        panel()!.focus();
        expect(region()!.contains(document.activeElement)).toBe(false);
    });

    it('draws a slot that renders nothing as no slot, its separator and the dialog included', async () => {
        const wrapper = mountMenu({ content: () => [], footer: () => [] });
        await open(wrapper);

        expect(trigger(wrapper).attributes('aria-haspopup')).toBe('menu');
        expect(panel()?.getAttribute('role')).toBe('menu');
        expect(region()).toBe(null);
        expect(rowList()).toBe(null);
        expect(footer()).toBe(null);
    });
});

describe('UserMenu with the appearance segment in its slot', () => {
    const picker = () => [
        h(AppearancePicker, {
            themes: ['kingfisher', 'graphite'],
            storagePrefix: 'slot-test',
            layout: 'segment',
            groups: ['mode'],
        }),
    ];
    const checked = () =>
        region()!.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]');

    it('tabs from the panel into the group, out to the rows and back', async () => {
        const wrapper = mountMenu({ content: picker });
        await open(wrapper);

        await press('Tab');
        expect(document.activeElement).toBe(checked());
        await press('Tab');
        expect(active()).toBe('user-menu-profile');
        await press('Tab');
        expect(document.activeElement).toBe(checked());
        await press('Tab', { shiftKey: true });
        expect(active()).toBe('user-menu-profile');
        await press('Tab', { shiftKey: true });
        expect(document.activeElement).toBe(checked());
    });
});

describe('UserMenu with a menu inside its slot', () => {
    it('leaves that menu a menu: its panel and its trigger say so', async () => {
        const wrapper = mountMenu({
            content: () => [
                h(Dropdown, {
                    label: 'Bench',
                    items: [{ kind: 'action', label: 'Stand', handler: () => {} }],
                }),
            ],
        });
        await open(wrapper);
        const inner = region()!.querySelector<HTMLElement>('button')!;
        expect(inner.getAttribute('aria-haspopup')).toBe('menu');
        inner.click();
        await flushPromises();
        const panels = [...document.querySelectorAll<HTMLElement>('[data-slot="menu-content"]')];
        expect(panels.map((element) => element.getAttribute('role'))).toEqual(['dialog', 'menu']);
    });

    it('leaves Tab inside that menu to it: the loop does not move the focus', async () => {
        const wrapper = mountMenu({
            content: () => [
                h(Dropdown, {
                    label: 'Bench',
                    items: [
                        { kind: 'action', label: 'Stand', handler: () => {} },
                        { kind: 'action', label: 'Vise', handler: () => {} },
                    ],
                }),
            ],
        });
        await open(wrapper);
        region()!.querySelector<HTMLElement>('button')!.click();
        await flushPromises();
        const nested = [
            ...document.querySelectorAll<HTMLElement>('[data-slot="menu-content"]'),
        ][1]!;
        await press('ArrowDown');
        const before = document.activeElement;
        expect(nested.contains(before)).toBe(true);
        const reached: Element[] = [];
        const outer = panel()!;
        outer.addEventListener('focusin', (event) => reached.push(event.target as Element));

        await press('Tab');
        expect(document.activeElement).toBe(before);
        // Not even for a moment, which a focus trap round that menu would hide.
        expect(reached).toEqual([]);
        expect(nested.isConnected).toBe(true);
    });
});

describe('UserMenu with a footer slot alone', () => {
    it('keeps the menu panel and draws a quiet line under the leaving row', async () => {
        const wrapper = mountMenu({ footer: FOOTER });
        await open(wrapper);

        expect(trigger(wrapper).attributes('aria-haspopup')).toBe('menu');
        expect(panel()?.getAttribute('role')).toBe('menu');
        expect(rowList()).toBe(null);
        expect(footer()?.textContent?.trim()).toBe(FOOTER);
        expect(footer()?.className).toBe(
            'text-muted-foreground px-2.5 pt-1.5 pb-1 text-[11px] leading-[1.4]',
        );
        const before = footer()?.previousElementSibling;
        expect(before?.getAttribute('data-slot')).toBe('menu-separator');
        expect(before?.previousElementSibling).toBe(row('sign-out'));
    });

    it('takes no focus: the arrows and Tab never land on it', async () => {
        const wrapper = mountMenu({ footer: FOOTER });
        trigger(wrapper).element.focus();
        await press('ArrowDown');
        await press('End');
        await press('ArrowDown');
        expect(active()).toBe('user-menu-sign-out');
        expect(footer()?.querySelector('[tabindex]')).toBe(null);
        expect(footer()?.hasAttribute('tabindex')).toBe(false);
    });
});
