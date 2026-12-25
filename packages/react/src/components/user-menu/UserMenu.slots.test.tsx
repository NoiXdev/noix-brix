import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { AppearancePicker, Dropdown, UserMenu } from '../../index';

installDomShims();

const items = [
    { id: 'profile', label: 'Profile', hint: 'G P' },
    { id: 'settings', label: 'Settings' },
];
const leave = { id: 'sign-out', label: 'Sign out' };

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
});

/** The engine mounts a panel on a layout effect and moves the focus on a zero-delay timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

type Props = Partial<Parameters<typeof UserMenu>[0]>;

async function mountMenu(props: Props = {}) {
    const onSelect = vi.fn();
    const result = render(
        <UserMenu
            name="Mara Linden"
            secondary="Front desk"
            items={items}
            leave={leave}
            onSelect={onSelect}
            {...props}
        />,
    );
    await settle();
    return { ...result, onSelect };
}

const body = document.body;
const trigger = () => body.querySelector<HTMLButtonElement>('[data-slot="user-menu-trigger"]')!;
const panel = () => body.querySelector<HTMLElement>('[data-slot="menu-content"]');
const region = () => body.querySelector<HTMLElement>('[data-slot="user-menu-content"]');
const rowList = () => body.querySelector<HTMLElement>('[data-slot="user-menu-rows"]');
const footer = () => body.querySelector<HTMLElement>('[data-slot="user-menu-footer"]');
const byId = (id: string) => document.getElementById(id) as HTMLElement;
const row = (id: string) =>
    body.querySelector<HTMLElement>(`[data-testid="user-menu-${id}"]`) as HTMLElement;
const active = () => {
    const element = document.activeElement as HTMLElement | null;
    return element?.id || element?.dataset.testid || element?.dataset.slot;
};

/** A key pressed on the element that holds focus, the way a keyboard delivers it. */
async function press(key: string, init: { shiftKey?: boolean } = {}): Promise<void> {
    if (document.activeElement) fireEvent.keyDown(document.activeElement, { key, ...init });
    await settle();
}

/** A mode group with a roving tab stop, and a second control after it. */
const segment = (
    <>
        <div role="radiogroup" aria-label="Mode">
            <button id="light" type="button" role="radio" aria-checked="true" tabIndex={0}>
                Light
            </button>
            <button id="dark" type="button" role="radio" aria-checked="false" tabIndex={-1}>
                Dark
            </button>
        </div>
        <button id="again" type="button">
            Try again
        </button>
    </>
);
const FOOTER = 'Version 1.4.2 · Connected';

/** The engine opens on a primary-button pointer down, where the Vue family opens on the click. */
async function open(): Promise<void> {
    fireEvent.pointerDown(trigger(), { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
}

/** The panel's markup with the ids the instance generates and the engine's position taken out. */
function markup(element: HTMLElement | null): string {
    return (element?.outerHTML ?? '')
        .replace(/ (id|aria-labelledby|aria-describedby|aria-controls)="[^"]*"/g, '')
        .replace(/ style="[^"]*"/g, '');
}

describe('UserMenu without the slots', () => {
    it('draws the panel it drew before the slots existed', async () => {
        await mountMenu();
        await open();

        expect(trigger().getAttribute('aria-haspopup')).toBe('menu');
        expect(markup(panel())).toMatchInlineSnapshot(
            `"<div data-side="bottom" data-align="end" role="menu" aria-orientation="vertical" data-state="open" data-radix-menu-content="" dir="ltr" data-slot="menu-content" class="bg-popover text-popover-foreground ring-foreground/10 z-50 max-h-(--reka-dropdown-menu-content-available-height) min-w-64 overflow-x-hidden overflow-y-auto rounded-lg p-1 shadow-md ring-1 outline-none" tabindex="-1" data-orientation="vertical"><div data-slot="user-menu-identity" class="flex items-center gap-3 px-2.5 py-2"><div data-testid="record-avatar" data-slot="record-avatar" class="text-primary-foreground flex shrink-0 items-center justify-center overflow-hidden text-sm font-bold rounded-full size-10">ML</div><div class="min-w-0"><div class="text-popover-foreground truncate text-[13px] font-semibold">Mara Linden</div><div data-slot="user-menu-secondary" class="text-muted-foreground truncate text-[11px]">Front desk</div></div></div><div role="separator" aria-orientation="horizontal" data-slot="menu-separator" class="bg-border -mx-1 my-1 h-px"></div><div role="menuitem" data-testid="user-menu-profile" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap" tabindex="-1" data-orientation="vertical" data-radix-collection-item=""><span>Profile</span><span data-slot="user-menu-hint" class="text-muted-foreground group-data-highlighted/item:text-accent-foreground text-[11px]">G P</span></div><div role="menuitem" data-testid="user-menu-settings" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap" tabindex="-1" data-orientation="vertical" data-radix-collection-item=""><span>Settings</span></div><div role="separator" aria-orientation="horizontal" data-slot="menu-separator" class="bg-border -mx-1 my-1 h-px"></div><div role="menuitem" data-testid="user-menu-sign-out" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap text-destructive" tabindex="-1" data-orientation="vertical" data-radix-collection-item=""><span>Sign out</span></div></div>"`,
        );
    });
});

describe('UserMenu with a content slot', () => {
    it.each(['avatar', 'row'] as const)(
        'names the dialog by the person alone, behind the %s trigger',
        async (kind) => {
            await mountMenu({ content: segment, trigger: kind });
            await open();

            expect(screen.getByRole('dialog', { name: 'Mara Linden' })).toBe(panel());
            // The engine's link to the trigger would name it again by the trigger's text.
            expect(panel()?.hasAttribute('aria-labelledby')).toBe(false);
        },
    );

    it('draws the panel as a dialog named by the person, with the rows in a menu of their own', async () => {
        await mountMenu({ content: segment });
        await open();

        expect(trigger().getAttribute('aria-haspopup')).toBe('dialog');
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
        await mountMenu({ content: segment, footer: FOOTER });
        await open();

        const parts = [...panel()!.children].map((child) => (child as HTMLElement).dataset.slot);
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

    it('takes content off the trigger, where React would draw it as an attribute', async () => {
        await mountMenu({ content: segment });
        expect(trigger().hasAttribute('content')).toBe(false);
    });

    it('opens with the focus on the panel, never in the slot', async () => {
        await mountMenu({ content: segment });
        await open();

        expect(document.activeElement).toBe(panel());
    });

    it('opens onto the first row with ArrowDown on the trigger', async () => {
        await mountMenu({ content: segment });
        trigger().focus();
        await press('ArrowDown');

        expect(active()).toBe('user-menu-profile');
    });

    it('loops Tab between the slot and the rows, which are one stop', async () => {
        await mountMenu({ content: segment });
        await open();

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
        await mountMenu({ content: segment });
        await open();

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
        await mountMenu({ content: segment });
        trigger().focus();
        await press('ArrowDown');
        await press('ArrowDown');
        expect(active()).toBe('user-menu-settings');

        await press('Tab');
        expect(active()).toBe('light');
        await press('Tab', { shiftKey: true });
        expect(active()).toBe('user-menu-settings');
    });

    it('keeps the arrows inside the rows and stops at their ends', async () => {
        await mountMenu({ content: segment });
        trigger().focus();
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
        await mountMenu({
            content: (
                <button id="light" type="button" onKeyDown={own}>
                    Light
                </button>
            ),
        });
        await open();
        byId('light').focus();

        await press('ArrowDown');
        await press('End');
        await press('s');
        expect(active()).toBe('light');
        expect(own).toHaveBeenCalledTimes(3);
        expect(panel()).not.toBe(null);
    });

    it('lets a key from the slot go on to the document', async () => {
        await mountMenu({ content: segment });
        await open();
        byId('again').focus();
        const heard: string[] = [];
        const listen = (event: Event) => heard.push((event as globalThis.KeyboardEvent).key);
        document.addEventListener('keydown', listen);
        try {
            await press('ArrowDown');
            await press('s');
        } finally {
            document.removeEventListener('keydown', listen);
        }
        expect(heard).toEqual(['ArrowDown', 's']);
        expect(active()).toBe('again');
    });

    it('closes on Escape from inside the slot and gives the focus back to the trigger', async () => {
        await mountMenu({ content: segment });
        await open();
        await press('Tab');
        expect(active()).toBe('light');

        await press('Escape');
        expect(panel()).toBe(null);
        expect(document.activeElement).toBe(trigger());
    });

    it('stays open on a press inside the slot, and closes on a row chosen', async () => {
        const { onSelect } = await mountMenu({ content: segment });
        await open();

        fireEvent.click(byId('dark'));
        await settle();
        expect(panel()).not.toBe(null);

        fireEvent.click(row('settings'));
        await settle();
        expect(panel()).toBe(null);
        expect(onSelect).toHaveBeenCalledWith('settings');
    });

    it('keeps the focus in the slot when the engine would take it to the panel', async () => {
        await mountMenu({ content: segment });
        await open();
        await press('Tab');
        expect(active()).toBe('light');

        // What the engine does when the pointer leaves a row. Its roving focus would send the
        // focus on to a row: that is cancelled, so no row takes it, even for a moment.
        const reached: string[] = [];
        rowList()!.addEventListener('focusin', (event) =>
            reached.push((event.target as HTMLElement).dataset.testid ?? ''),
        );
        act(() => panel()!.focus());
        expect(active()).toBe('light');
        expect(reached).toEqual([]);
    });

    it('lets the pointer take the focus out of the slot onto a row', async () => {
        await mountMenu({ content: segment });
        await open();
        await press('Tab');
        expect(active()).toBe('light');

        fireEvent.pointerMove(row('settings'), { pointerType: 'mouse' });
        await settle();
        expect(active()).toBe('user-menu-settings');
    });

    it('keeps the focus in the slot when the pointer leaves the row it rested on', async () => {
        await mountMenu({ content: segment });
        await open();
        fireEvent.pointerMove(row('settings'), { pointerType: 'mouse' });
        await settle();
        expect(active()).toBe('user-menu-settings');

        await press('Tab');
        expect(active()).toBe('light');
        fireEvent.pointerLeave(row('settings'), { pointerType: 'mouse' });
        await settle();
        expect(active()).toBe('light');
    });

    it('lets the engine focus the panel when the focus was on a row', async () => {
        await mountMenu({ content: segment });
        trigger().focus();
        await press('ArrowDown');

        act(() => panel()!.focus());
        expect(region()!.contains(document.activeElement)).toBe(false);
    });

    it('draws a prop that renders nothing as no slot, its separator and the dialog included', async () => {
        await mountMenu({ content: false, footer: null });
        await open();

        expect(trigger().getAttribute('aria-haspopup')).toBe('menu');
        expect(panel()?.getAttribute('role')).toBe('menu');
        expect(region()).toBe(null);
        expect(rowList()).toBe(null);
        expect(footer()).toBe(null);
    });
});

describe('UserMenu with the appearance segment in its slot', () => {
    const checked = () =>
        region()!.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]');

    it('tabs from the panel into the group, out to the rows and back', async () => {
        await mountMenu({
            content: (
                <AppearancePicker
                    themes={['kingfisher', 'graphite']}
                    storagePrefix="slot-test"
                    layout="segment"
                    groups={['mode']}
                />
            ),
        });
        await open();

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
        await mountMenu({
            content: (
                <Dropdown
                    label="Bench"
                    items={[{ kind: 'action', label: 'Stand', handler: () => {} }]}
                />
            ),
        });
        await open();
        const inner = region()!.querySelector<HTMLElement>('button')!;
        expect(inner.getAttribute('aria-haspopup')).toBe('menu');
        fireEvent.pointerDown(inner, { button: 0, ctrlKey: false, pointerType: 'mouse' });
        await settle();
        const panels = [...document.querySelectorAll<HTMLElement>('[data-slot="menu-content"]')];
        expect(panels.map((element) => element.getAttribute('role'))).toEqual(['dialog', 'menu']);
    });

    it('leaves Tab inside that menu to it: the loop does not move the focus', async () => {
        await mountMenu({
            content: (
                <Dropdown
                    label="Bench"
                    items={[
                        { kind: 'action', label: 'Stand', handler: () => {} },
                        { kind: 'action', label: 'Vise', handler: () => {} },
                    ]}
                />
            ),
        });
        await open();
        const inner = region()!.querySelector<HTMLElement>('button')!;
        fireEvent.pointerDown(inner, { button: 0, ctrlKey: false, pointerType: 'mouse' });
        await settle();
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

describe('UserMenu with a footer alone', () => {
    it('keeps the menu panel and draws a quiet line under the leaving row', async () => {
        await mountMenu({ footer: FOOTER });
        await open();

        expect(trigger().getAttribute('aria-haspopup')).toBe('menu');
        expect(panel()?.getAttribute('role')).toBe('menu');
        expect(rowList()).toBe(null);
        expect(footer()?.textContent).toBe(FOOTER);
        expect(footer()?.className).toBe(
            'text-muted-foreground px-2.5 pt-1.5 pb-1 text-[11px] leading-[1.4]',
        );
        const before = footer()?.previousElementSibling;
        expect(before?.getAttribute('data-slot')).toBe('menu-separator');
        expect(before?.previousElementSibling).toBe(row('sign-out'));
    });

    it('takes no focus: the arrows never land on it', async () => {
        await mountMenu({ footer: FOOTER });
        trigger().focus();
        await press('ArrowDown');
        await press('End');
        await press('ArrowDown');
        expect(active()).toBe('user-menu-sign-out');
        expect(footer()?.querySelector('[tabindex]')).toBe(null);
        expect(footer()?.hasAttribute('tabindex')).toBe(false);
    });
});
