import { initialsOf } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { LinkDoorProvider } from '../../linkDoor';
// The package barrel, not `./UserMenu`: the family has to mount the way a consumer mounts it.
import { UserMenu, menuItemHintClass } from '../../index';
import * as family from './index';
import type { LinkNavigate } from '../../lib/linkPress';
import type { UserMenuItem } from './index';

installDomShims();

const items = [
    { id: 'profile', label: 'Profile', hint: 'G P' },
    { id: 'settings', label: 'Settings' },
    { id: 'billing', label: 'Billing', disabled: true },
    { id: 'help', label: 'Help' },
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
    const onOpenChange = vi.fn();
    const result = render(
        <UserMenu
            name="Noelia Hermann"
            secondary="Workshop lead"
            items={items}
            leave={leave}
            onSelect={onSelect}
            onOpenChange={onOpenChange}
            {...props}
        />,
    );
    await settle();
    return { ...result, onSelect, onOpenChange };
}

const body = document.body;
const trigger = () => body.querySelector<HTMLButtonElement>('[data-slot="user-menu-trigger"]')!;
const panel = () => body.querySelector<HTMLElement>('[data-slot="menu-content"]');
const rows = (): HTMLElement[] => [...body.querySelectorAll<HTMLElement>('[role="menuitem"]')];
const row = (id: string) =>
    body.querySelector<HTMLElement>(`[data-testid="user-menu-${id}"]`) as HTMLElement;
const separators = () => body.querySelectorAll('[data-slot="menu-separator"]');
const identity = () => body.querySelector('[data-slot="user-menu-identity"]');

/** The engine opens on a primary-button pointer down, where the Vue family opens on the click. */
async function open(): Promise<void> {
    fireEvent.pointerDown(trigger(), { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
}

/** Opened the way a keyboard opens it, which is what puts focus on the first row. */
async function openByKeyboard(): Promise<void> {
    trigger().focus();
    await press(trigger(), 'ArrowDown');
}

async function press(target: Element | null, key: string): Promise<void> {
    if (target) fireEvent.keyDown(target, { key });
    await settle();
}

async function click(target: Element | null): Promise<void> {
    if (target) fireEvent.click(target);
    await settle();
}

describe('UserMenu', () => {
    it('exports exactly what the Vue family exports', () => {
        expect(Object.keys(family).sort()).toEqual(['UserMenu']);
    });

    describe('the trigger', () => {
        it('is a button named for the person, drawn as their round avatar', async () => {
            await mountMenu();

            expect(trigger().tagName).toBe('BUTTON');
            expect(trigger().getAttribute('aria-label')).toBe('Noelia Hermann');
            expect(trigger().getAttribute('aria-haspopup')).toBe('menu');
            const avatar = trigger().querySelector('[data-slot="record-avatar"]')!;
            expect(avatar.classList.contains('rounded-full')).toBe(true);
            expect(avatar.classList.contains('rounded-xl')).toBe(false);
        });

        it('draws the focus recipe and the round shape on the button', async () => {
            await mountMenu();
            for (const name of [
                'rounded-full',
                'outline-none',
                'focus-visible:ring-2',
                'focus-visible:ring-ring',
                'focus-visible:ring-offset-2',
                'focus-visible:ring-offset-background',
            ]) {
                expect(trigger().classList.contains(name), name).toBe(true);
            }
        });

        it('puts a consumer class and attributes on the trigger', async () => {
            await mountMenu({
                id: 'account',
                className: 'ml-2',
                'data-testid': 'account-menu',
                'aria-describedby': 'hint',
            } as Props);

            expect(trigger().id).toBe('account');
            expect(trigger().classList.contains('ml-2')).toBe(true);
            expect(trigger().classList.contains('rounded-full')).toBe(true);
            expect(trigger().getAttribute('data-testid')).toBe('account-menu');
            expect(trigger().getAttribute('aria-describedby')).toBe('hint');
        });

        it('lets a consumer class win over the family classes through tailwind-merge', async () => {
            await mountMenu({ className: 'rounded-md' });
            expect(trigger().classList.contains('rounded-md')).toBe(true);
            expect(trigger().classList.contains('rounded-full')).toBe(false);
        });

        it('keeps what the family owns: type, data-slot and the accessible name', async () => {
            await mountMenu({
                'data-slot': 'mine',
                'aria-label': 'Mine',
                type: 'submit',
            } as Props);

            expect(trigger().getAttribute('type')).toBe('button');
            expect(trigger().getAttribute('data-slot')).toBe('user-menu-trigger');
            expect(trigger().getAttribute('aria-label')).toBe('Noelia Hermann');
        });

        it('erases nothing the family writes when a consumer prop is undefined', async () => {
            await mountMenu({
                id: undefined,
                className: undefined,
                'aria-label': undefined,
                'aria-haspopup': undefined,
                'aria-expanded': undefined,
                'data-slot': undefined,
                'data-state': undefined,
            } as Props);

            expect(trigger().getAttribute('aria-label')).toBe('Noelia Hermann');
            expect(trigger().getAttribute('aria-haspopup')).toBe('menu');
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().getAttribute('data-slot')).toBe('user-menu-trigger');
            expect(trigger().getAttribute('data-state')).toBe('closed');
            expect(trigger().classList.contains('rounded-full')).toBe(true);
        });

        it('owns the state attributes: a consumer value for them is dropped', async () => {
            await mountMenu({ 'aria-expanded': true, 'data-state': 'open' } as Props);
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().getAttribute('data-state')).toBe('closed');
        });

        it('draws no panel until it is opened', async () => {
            await mountMenu();
            expect(panel()).toBeNull();
        });

        it('does not open on a bare click, only on the press', async () => {
            await mountMenu();
            await click(trigger());
            expect(panel()).toBeNull();
        });
    });

    describe('the identity', () => {
        it('shows the name and the quiet line under it', async () => {
            await mountMenu();
            await open();

            expect(identity()?.textContent).toContain('Noelia Hermann');
            expect(identity()?.textContent).toContain('Workshop lead');
        });

        it('leaves the quiet line out when there is none', async () => {
            await mountMenu({ secondary: undefined });
            await open();
            expect(body.querySelector('[data-slot="user-menu-secondary"]')).toBeNull();
        });

        it('draws initials from the name when there is no image', async () => {
            await mountMenu();
            await open();

            const avatar = body.querySelector(
                '[data-slot="user-menu-identity"] [data-slot="record-avatar"]',
            );
            expect(avatar?.textContent?.trim()).toBe('NH');
            expect(avatar?.querySelector('img')).toBeNull();
            expect(trigger().querySelector('[data-slot="record-avatar"]')?.textContent).toBe('NH');
        });

        it('takes the first letter of at most two words, and one letter for one word', async () => {
            const long = await mountMenu({ name: 'Anna Maria von Trapp' });
            expect(trigger().textContent).toBe('AM');
            long.unmount();
            await mountMenu({ name: 'madonna' });
            expect(trigger().textContent).toBe('M');
        });

        it("draws core's initials, the rule the presence family reads too", async () => {
            const expected: [string, string][] = [
                ['Nadia Kraus', 'NK'],
                ['Ølga Ñúñez', 'ØÑ'],
                ['𝒜da 😀', '𝒜😀'],
                ['  Teo  van Lindqvist ', 'TV'],
                ['Rike', 'R'],
            ];
            for (const [name, letters] of expected) {
                const drawn = await mountMenu({ name });
                expect(trigger().textContent).toBe(letters);
                expect(initialsOf(name)).toBe(letters);
                drawn.unmount();
            }
        });

        it('draws the image instead of the initials when there is one', async () => {
            await mountMenu({ image: 'https://cdn.test/noelia.jpg' });
            await open();

            expect(identity()?.querySelector('img')?.getAttribute('src')).toBe(
                'https://cdn.test/noelia.jpg',
            );
            expect(trigger().querySelector('img')?.getAttribute('src')).toBe(
                'https://cdn.test/noelia.jpg',
            );
        });

        it('is round in the panel too', async () => {
            await mountMenu();
            await open();
            const avatar = body.querySelector(
                '[data-slot="user-menu-identity"] [data-slot="record-avatar"]',
            );
            expect(avatar?.classList.contains('rounded-full')).toBe(true);
        });

        // Review Focus 4: a missing user field renders as the Vue family does and nothing throws.
        it('renders a name with no letters, no line and no picture without throwing', async () => {
            await mountMenu({ name: '', secondary: undefined, image: undefined });
            expect(trigger().getAttribute('aria-label')).toBe('');
            expect(trigger().textContent).toBe('');
            await open();
            expect(identity()).not.toBeNull();
            expect(identity()?.querySelector('img')).toBeNull();
            expect(body.querySelector('[data-slot="user-menu-secondary"]')).toBeNull();
        });

        it('treats a name of only spaces as no initials', async () => {
            await mountMenu({ name: '   ' });
            expect(trigger().textContent).toBe('');
        });

        it('draws an empty image as initials, and an empty quiet line as none', async () => {
            await mountMenu({ image: '', secondary: '' });
            await open();
            expect(identity()?.querySelector('img')).toBeNull();
            expect(trigger().textContent).toBe('NH');
            expect(body.querySelector('[data-slot="user-menu-secondary"]')).toBeNull();
        });
    });

    describe('the rows', () => {
        it('lists the items in order, then the leaving row last', async () => {
            await mountMenu();
            await open();

            expect(rows().map((r) => r.textContent?.trim())).toEqual([
                'ProfileG P',
                'Settings',
                'Billing',
                'Help',
                'Sign out',
            ]);
        });

        it('reports the id of the chosen row and closes', async () => {
            const { onSelect } = await mountMenu();
            await open();
            await click(row('settings'));

            expect(onSelect.mock.calls).toEqual([['settings']]);
            expect(panel()).toBeNull();
        });

        it('reports a hint-bearing row by its id, not its text', async () => {
            const { onSelect } = await mountMenu();
            await open();
            await click(row('profile'));
            expect(onSelect.mock.calls).toEqual([['profile']]);
        });

        it('reports nothing for a disabled row by the pointer, and stays open', async () => {
            const { onSelect } = await mountMenu();
            await open();
            // The whole press, as a pointer delivers it: the engine's rows answer the pointer
            // going up as well as the click.
            fireEvent.pointerMove(row('billing'), { pointerType: 'mouse' });
            fireEvent.pointerDown(row('billing'), { button: 0, pointerType: 'mouse' });
            fireEvent.pointerUp(row('billing'), { button: 0, pointerType: 'mouse' });
            await click(row('billing'));

            expect(onSelect).not.toHaveBeenCalled();
            expect(row('billing').getAttribute('data-disabled')).not.toBeNull();
            expect(panel()).not.toBeNull();
        });

        it('reports nothing for a disabled row by a key, which cannot reach it', async () => {
            const { onSelect } = await mountMenu();
            await openByKeyboard();
            await press(document.activeElement, 'ArrowDown');
            await press(document.activeElement, 'ArrowDown');
            // The arrows skip the disabled row; Enter and Space on it directly do nothing.
            expect(document.activeElement).toBe(row('help'));
            await press(row('billing'), 'Enter');
            await press(row('billing'), ' ');

            expect(onSelect.mock.calls).toEqual([]);
            expect(panel()).not.toBeNull();
        });

        // Reddened by applying `menuItemHintClass` to every hint again: a disabled row's hint then
        // draws the muted ink under the row's own fade, which the repository measured and rejected.
        it('draws the hint of a disabled row in the row’s own ink, and an enabled one quiet', async () => {
            await mountMenu({
                items: [
                    { id: 'profile', label: 'Profile', hint: 'G P' },
                    { id: 'export', label: 'Export', hint: 'Soon', disabled: true },
                ],
            });
            await open();

            const enabled = row('profile').querySelector('[data-slot="user-menu-hint"]');
            const disabled = row('export').querySelector('[data-slot="user-menu-hint"]');
            expect(enabled?.className).toBe(menuItemHintClass);
            expect(disabled?.classList.contains('text-muted-foreground')).toBe(false);
            expect(disabled?.classList.contains('text-[11px]')).toBe(true);
            expect(disabled?.textContent).toBe('Soon');
        });

        it('draws the hint beside the label', async () => {
            await mountMenu();
            await open();

            const hint = row('profile').querySelector('[data-slot="user-menu-hint"]');
            expect(hint?.textContent).toBe('G P');
            expect(row('settings').querySelector('[data-slot="user-menu-hint"]')).toBeNull();
        });

        describe('naming the hint', () => {
            const hinted = [
                { id: 'profile', label: 'Profile', hint: 'G P' },
                { id: 'export', label: 'Export', hint: 'Soon', disabled: true },
                { id: 'help', label: 'Help' },
            ];

            it('points a disabled row at its hint by id', async () => {
                await mountMenu({ items: hinted });
                await open();

                const hint = row('export').querySelector<HTMLElement>(
                    '[data-slot="user-menu-hint"]',
                );
                expect(hint?.id).not.toBe('');
                expect(row('export').getAttribute('aria-describedby')).toBe(hint?.id);
                expect(document.getElementById(hint?.id ?? '')).toBe(hint);
            });

            // As `RowActions` and `Dropdown` do: the row names its hint whether or not it is disabled.
            it('points an enabled row at its hint too, and a row without one at nothing', async () => {
                await mountMenu({ items: hinted });
                await open();

                const hint = row('profile').querySelector<HTMLElement>(
                    '[data-slot="user-menu-hint"]',
                );
                expect(row('profile').getAttribute('aria-describedby')).toBe(hint?.id);
                expect(row('help').hasAttribute('aria-describedby')).toBe(false);
            });

            // The hint is the row's description, so it must not be its name as well: a name
            // taken from the content read the label and the hint, and a screen reader read the
            // hint twice. A hinted row is named by its label, and on a link that opens a new tab
            // by the words that say so (`aria-labelledby`); the DOM library computes the name.
            it('names a hinted row by its label alone, on action and link rows', async () => {
                await mountMenu({
                    items: [
                        { id: 'profile', label: 'Profile', hint: 'G P' },
                        { id: 'export', label: 'Export', hint: 'Soon', disabled: true },
                        {
                            kind: 'link',
                            id: 'manual',
                            label: 'Manual',
                            href: 'https://parts.example/manual',
                            target: '_blank',
                            hint: 'PDF',
                        },
                        {
                            kind: 'link',
                            id: 'invoice',
                            label: 'Invoice',
                            href: 'https://parts.example/invoice',
                            disabled: true,
                            hint: 'Not sent yet',
                        },
                        { id: 'help', label: 'Help' },
                    ],
                });
                await open();
                for (const [id, name, description] of [
                    ['profile', 'Profile', 'G P'],
                    ['export', 'Export', 'Soon'],
                    // One span holds the label and the hidden new-tab words, so the name
                    // reads as the row's content did, with no space before the comma.
                    ['manual', 'Manual, opens in a new tab', 'PDF'],
                    ['invoice', 'Invoice', 'Not sent yet'],
                ] as const) {
                    expect(screen.getByRole('menuitem', { name, description }), id).toBe(row(id));
                }
                expect(row('help').hasAttribute('aria-labelledby')).toBe(false);
                expect(screen.getByRole('menuitem', { name: 'Help' })).toBe(row('help'));
            });

            it('gives two instances on one page different hint ids', async () => {
                render(
                    <>
                        <UserMenu name="First" items={hinted} />
                        <UserMenu name="Second" items={hinted} />
                    </>,
                );
                await settle();
                const triggers = [
                    ...body.querySelectorAll<HTMLButtonElement>('[data-slot="user-menu-trigger"]'),
                ];
                expect(triggers).toHaveLength(2);

                const ids: (string | null)[] = [];
                for (const each of triggers) {
                    fireEvent.pointerDown(each, {
                        button: 0,
                        ctrlKey: false,
                        pointerType: 'mouse',
                    });
                    await settle();
                    ids.push(row('export').getAttribute('aria-describedby'));
                    await press(panel(), 'Escape');
                }

                expect(ids[0]).toBeTruthy();
                expect(ids[1]).toBeTruthy();
                expect(ids[0]).not.toBe(ids[1]);
            });
        });
    });

    describe('the leaving row', () => {
        it('is drawn apart from the items, behind a separator', async () => {
            await mountMenu();
            await open();
            expect(row('sign-out').previousElementSibling?.getAttribute('data-slot')).toBe(
                'menu-separator',
            );
        });

        it('is in the destructive ink, and in no fixed colour', async () => {
            await mountMenu();
            await open();

            const classes = [...row('sign-out').classList];
            expect(classes).toContain('text-destructive');
            expect(classes.filter((c) => /^text-(red|rose)-/.test(c))).toEqual([]);
            expect([...row('settings').classList]).not.toContain('text-destructive');
        });

        it('reports its own id when chosen', async () => {
            const { onSelect } = await mountMenu();
            await open();
            await click(row('sign-out'));
            expect(onSelect.mock.calls).toEqual([['sign-out']]);
        });

        it('is not drawn when the caller gives none', async () => {
            await mountMenu({ leave: undefined });
            await open();

            expect(row('sign-out')).toBeNull();
            expect(separators().length).toBe(1);
        });

        // Review Focus 4: an empty list draws what the Vue family draws.
        it('draws no separator in an empty panel with no leaving row', async () => {
            await mountMenu({ items: [], leave: undefined });
            await open();

            expect(panel()).not.toBeNull();
            expect(identity()).not.toBeNull();
            expect(rows()).toEqual([]);
            expect(separators().length).toBe(0);
        });

        it('draws one separator, the one above the leaving row, when there are no items', async () => {
            await mountMenu({ items: [] });
            await open();

            expect(separators().length).toBe(1);
            expect(row('sign-out').previousElementSibling).toBe(separators()[0]);
        });

        it('opens the empty panel from the keyboard without throwing', async () => {
            await mountMenu({ items: [], leave: undefined });
            await openByKeyboard();
            await press(document.activeElement, 'ArrowDown');
            await press(document.activeElement, 'End');
            expect(panel()).not.toBeNull();
        });
    });

    describe('the open state', () => {
        it('reports opening and closing', async () => {
            const { onOpenChange } = await mountMenu();
            await open();
            await press(document.activeElement, 'Escape');

            expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
        });

        it('reports a close caused by choosing a row', async () => {
            const { onOpenChange } = await mountMenu();
            await open();
            await click(row('help'));
            expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
        });

        it('is not controlled: it takes no open prop and keeps its own state', async () => {
            await mountMenu({ open: true } as Props);
            expect(panel()).toBeNull();
        });
    });

    // The promise a menu makes to assistive technology is a keyboard contract. The parts
    // supply it; these cases prove it arrives through this family.
    describe('the keyboard', () => {
        it('opens from the trigger with ArrowDown, with focus on the first row', async () => {
            await mountMenu();
            await openByKeyboard();

            expect(panel()).not.toBeNull();
            expect(document.activeElement).toBe(row('profile'));
        });

        it.each([
            ['Enter', 'Enter'],
            ['Space', ' '],
        ])('opens from the trigger with %s, with focus on the first row', async (_name, key) => {
            await mountMenu();
            trigger().focus();
            await press(trigger(), key);

            expect(panel()).not.toBeNull();
            expect(document.activeElement).toBe(row('profile'));
        });

        it('moves focus into the panel when a press opens it', async () => {
            await mountMenu();
            await open();
            expect(panel()?.contains(document.activeElement)).toBe(true);
        });

        it('moves with the arrow keys, skips the disabled row, and stops at the ends', async () => {
            await mountMenu();
            await openByKeyboard();

            await press(document.activeElement, 'ArrowDown');
            expect(document.activeElement).toBe(row('settings'));
            await press(document.activeElement, 'ArrowDown');
            expect(document.activeElement).toBe(row('help'));
            await press(document.activeElement, 'ArrowDown');
            expect(document.activeElement).toBe(row('sign-out'));
            await press(document.activeElement, 'ArrowDown');
            expect(document.activeElement).toBe(row('sign-out'));
            await press(document.activeElement, 'ArrowUp');
            expect(document.activeElement).toBe(row('help'));
        });

        it('jumps to the last row with End and the first with Home', async () => {
            await mountMenu();
            await openByKeyboard();

            await press(document.activeElement, 'End');
            expect(document.activeElement).toBe(row('sign-out'));
            await press(document.activeElement, 'Home');
            expect(document.activeElement).toBe(row('profile'));
        });

        it('chooses the focused row with Enter', async () => {
            const { onSelect } = await mountMenu();
            await openByKeyboard();
            await press(document.activeElement, 'ArrowDown');
            await press(document.activeElement, 'Enter');

            expect(onSelect.mock.calls).toEqual([['settings']]);
        });

        it('chooses the focused row with Space', async () => {
            const { onSelect } = await mountMenu();
            await openByKeyboard();
            await press(document.activeElement, ' ');
            expect(onSelect.mock.calls).toEqual([['profile']]);
        });

        it('returns focus to the trigger when Escape closes it', async () => {
            await mountMenu();
            await open();
            await press(document.activeElement, 'Escape');

            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(trigger());
        });
    });

    // The model this family replaces returned focus to the trigger on every close, so a click on
    // another control yanked focus back from it. The root is not modal, which holds that line.
    describe('focus when the person clicks elsewhere', () => {
        it('stays on what they clicked, and is not pulled back to the trigger', async () => {
            render(
                <>
                    <input data-testid="elsewhere" />
                    <UserMenu name="Noelia Hermann" items={items} leave={leave} />
                </>,
            );
            await settle();
            const elsewhere = body.querySelector<HTMLInputElement>('[data-testid="elsewhere"]')!;

            await open();
            expect(body.querySelector('[role="menu"]')).not.toBeNull();

            fireEvent.pointerDown(elsewhere, { pointerType: 'mouse', button: 0 });
            elsewhere.focus();
            await settle();

            expect(body.querySelector('[role="menu"]')).toBeNull();
            expect(document.activeElement).toBe(elsewhere);
        });

        it('leaves the page behind the open panel scrollable, because the menu is not modal', async () => {
            await mountMenu();
            await open();
            expect(body.style.pointerEvents).not.toBe('none');
        });
    });

    it('opens and closes under StrictMode', async () => {
        render(
            <StrictMode>
                <UserMenu name="Noelia Hermann" items={items} leave={leave} />
            </StrictMode>,
        );
        await settle();
        await open();
        expect(rows().length).toBe(5);
        await press(document.activeElement, 'Escape');
        expect(panel()).toBeNull();
    });
});

describe('side and align, link rows and radio rows', () => {
    // Fails if: a list of rows with no `kind` stops being today's action rows.
    it('keeps today’s rows without a kind', async () => {
        await mountMenu();
        await open();
        expect(body.querySelectorAll('a[role="menuitem"]')).toHaveLength(0);
        expect(body.querySelectorAll('[role="menuitemradio"]')).toHaveLength(0);
        expect(panel()!.getAttribute('data-side')).toBe('bottom');
        expect(panel()!.getAttribute('data-align')).toBe('end');
    });

    it('opens on the side asked for', async () => {
        await mountMenu({ side: 'top', align: 'start' });
        await open();
        expect(panel()!.getAttribute('data-side')).toBe('top');
        expect(panel()!.getAttribute('data-align')).toBe('start');
    });

    const linkItems: UserMenuItem[] = [
        { kind: 'link', id: 'account', label: 'Account', to: '/account' },
        {
            kind: 'link',
            id: 'hub',
            label: 'Workshop hub',
            href: 'https://accounts.example.test/security',
            target: '_blank',
        },
        { kind: 'link', id: 'archive', label: 'Archive', to: '/archive', disabled: true },
    ];

    it('draws a link row over an anchor', async () => {
        await mountMenu({ items: linkItems });
        await open();
        const hub = row('hub');
        expect(hub.tagName).toBe('A');
        expect(hub.getAttribute('role')).toBe('menuitem');
        expect(hub.getAttribute('href')).toBe('https://accounts.example.test/security');
        expect(hub.getAttribute('target')).toBe('_blank');
        expect(hub.getAttribute('rel')).toBe('noopener noreferrer');
        // A link row is a menu row like any other: it carries the row's own slot.
        expect(hub.getAttribute('data-slot')).toBe('menu-item');
        expect(row('account').getAttribute('href')).toBe('/account');
        expect(row('account').getAttribute('rel')).toBeNull();
    });

    // Fails if: a `to` row, a route object included, is not routed through the link door, or a
    // routed row stops calling onSelect and closing the menu.
    it('routes a to row through the link door, a route object included', async () => {
        const navigate = vi.fn((_to: unknown, event: { preventDefault(): void }) =>
            event.preventDefault(),
        );
        const onSelect = vi.fn();
        const onOpenChange = vi.fn();
        const objectItems: UserMenuItem[] = [
            { kind: 'link', id: 'account', label: 'Account', to: { name: 'account' } },
        ];
        render(
            <LinkDoorProvider
                door={{ navigate, href: (to) => (typeof to === 'string' ? to : '/account') }}
            >
                <UserMenu
                    name="Noelia Hermann"
                    items={objectItems}
                    onSelect={onSelect}
                    onOpenChange={onOpenChange}
                />
            </LinkDoorProvider>,
        );
        await open();
        expect(row('account').getAttribute('href')).toBe('/account');
        await click(row('account'));
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate.mock.calls[0]![0]).toEqual({ name: 'account' });
        expect(onSelect).toHaveBeenCalledWith('account');
        expect(onOpenChange).toHaveBeenLastCalledWith(false);
    });

    it('routes a to row through the door', async () => {
        const onNavigate = vi.fn<LinkNavigate>((_to, event) => event.preventDefault());
        await mountMenu({ items: linkItems, onNavigate });
        await open();
        await click(row('account'));
        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onNavigate.mock.calls[0]![0]).toBe('/account');
        expect(onNavigate.mock.calls[0]![1].type).toBe('click');
        cleanup();

        // `href` is never routed: it names another origin.
        const second = vi.fn();
        await mountMenu({ items: linkItems, onNavigate: second });
        await open();
        const hub = row('hub');
        hub.removeAttribute('target');
        await click(hub);
        expect(second).not.toHaveBeenCalled();
    });

    // Fails if: a routed row, whose press onNavigate cancels as its contract says, leaves the
    // menu open and reports no choice (the library skips its select on a cancelled click).
    it('selects and closes after a routed row, by a click and by Enter', async () => {
        const onNavigate = vi.fn<LinkNavigate>((_to, event) => event.preventDefault());
        const { onSelect, onOpenChange } = await mountMenu({ items: linkItems, onNavigate });
        await open();
        row('account').focus();
        await click(row('account'));
        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onSelect.mock.calls).toEqual([['account']]);
        expect(panel()).toBeNull();
        expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
        expect(document.activeElement).toBe(trigger());

        await openByKeyboard();
        row('account').focus();
        await press(row('account'), 'Enter');
        expect(onNavigate).toHaveBeenCalledTimes(2);
        expect(onSelect.mock.calls).toEqual([['account'], ['account']]);
        expect(panel()).toBeNull();
    });

    // Fails if: the routed close also reports a row the library selects by itself twice.
    it('selects once when onNavigate does not cancel', async () => {
        const onNavigate = vi.fn();
        const { onSelect } = await mountMenu({ items: linkItems, onNavigate });
        await open();
        const stop = (event: Event) => event.preventDefault();
        window.addEventListener('click', stop);
        await click(row('account'));
        window.removeEventListener('click', stop);
        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onSelect.mock.calls).toEqual([['account']]);
        expect(panel()).toBeNull();
    });

    it('emits select for a link row', async () => {
        const { onSelect } = await mountMenu({ items: linkItems });
        await open();
        const stop = (event: Event) => event.preventDefault();
        window.addEventListener('click', stop);
        await click(row('account'));
        window.removeEventListener('click', stop);
        expect(onSelect.mock.calls).toEqual([['account']]);
    });

    it('keeps a disabled link from following', async () => {
        const onNavigate = vi.fn();
        const { onSelect } = await mountMenu({ items: linkItems, onNavigate });
        await open();
        const archive = row('archive');
        expect(archive.getAttribute('href')).toBeNull();
        expect(archive.getAttribute('data-disabled')).not.toBeNull();
        await click(archive);
        expect(onSelect).not.toHaveBeenCalled();
        expect(onNavigate).not.toHaveBeenCalled();
    });

    it('draws an address core refuses as a row with no destination', async () => {
        await mountMenu({
            items: [
                { kind: 'link', id: 'script', label: 'Script', href: 'javascript:alert(1)' },
                { kind: 'link', id: 'page', label: 'Page', href: 'data:text/html,<p>x</p>' },
                { kind: 'link', id: 'parts', label: 'Parts', href: '/parts' },
            ],
        });
        await open();
        expect(row('script').getAttribute('href')).toBeNull();
        expect(row('page').getAttribute('href')).toBeNull();
        expect(row('parts').getAttribute('href')).toBe('/parts');
    });

    const downloadItems: UserMenuItem[] = [
        {
            kind: 'link',
            id: 'invoices',
            label: 'All invoices',
            href: '/exports/invoices.csv',
            download: 'invoices.csv',
        },
        { kind: 'link', id: 'export', label: 'Export', to: '/export/jobs.csv', download: true },
        {
            kind: 'link',
            id: 'blob',
            label: 'This report',
            href: 'blob:https://workshop.example.test/7',
            download: true,
        },
        {
            kind: 'link',
            id: 'gone',
            label: 'Old export',
            href: '/exports/old.csv',
            download: true,
            disabled: true,
        },
    ];

    // Fails if: a link row drops `download`, or draws it on a row nothing can follow.
    it('draws download on a link row, and none on a disabled one', async () => {
        await mountMenu({ items: downloadItems });
        await open();
        expect(row('invoices').getAttribute('download')).toBe('invoices.csv');
        expect(row('invoices').getAttribute('href')).toBe('/exports/invoices.csv');
        expect(row('export').getAttribute('download')).toBe('');
        expect(row('blob').getAttribute('href')).toBe('blob:https://workshop.example.test/7');
        expect(row('gone').hasAttribute('download')).toBe(false);
        expect(row('gone').hasAttribute('href')).toBe(false);
    });

    // Fails if: a `to` row that saves a file is handed to onNavigate, which cannot save it.
    it('never hands a to row that downloads to onNavigate', async () => {
        const onNavigate = vi.fn<LinkNavigate>((_to, event) => event.preventDefault());
        await mountMenu({ items: downloadItems, onNavigate });
        await open();
        const stop = (event: Event) => event.preventDefault();
        window.addEventListener('click', stop);
        await click(row('export'));
        window.removeEventListener('click', stop);
        expect(onNavigate).not.toHaveBeenCalled();
    });

    // Fails if: a row without `download` gains the attribute.
    it('draws no download on a link row that does not ask for one', async () => {
        await mountMenu({ items: linkItems });
        await open();
        for (const id of ['account', 'hub', 'archive']) {
            expect(row(id).hasAttribute('download'), id).toBe(false);
        }
    });

    const radioItems: UserMenuItem[] = [
        { id: 'profile', label: 'Profile' },
        {
            kind: 'radio',
            id: 'mode',
            label: 'Colour mode',
            value: 'light',
            options: [
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
                { value: 'system', label: 'System' },
            ],
        },
    ];

    it('draws a radio group', async () => {
        await mountMenu({ items: radioItems });
        await open();
        const radios = [...body.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
        expect(radios.map((r) => r.textContent?.trim())).toEqual(['Light', 'Dark', 'System']);
        expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual([
            'true',
            'false',
            'false',
        ]);
        expect(body.querySelector('[data-slot="user-menu-radio"]')!.textContent).toContain(
            'Colour mode',
        );
    });

    it('emits choose', async () => {
        const onChoose = vi.fn();
        const { onSelect } = await mountMenu({ items: radioItems, onChoose });
        await open();
        await click([...body.querySelectorAll<HTMLElement>('[role="menuitemradio"]')][1]!);
        expect(onChoose.mock.calls).toEqual([['mode', 'dark']]);
        expect(onSelect).not.toHaveBeenCalled();
    });
});
