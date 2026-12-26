import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { initialsOf } from '@noix-dev/brix-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { menuItemHintClass } from '../menu';
import UserMenu from './UserMenu.vue';
import type { UserMenuItem } from './userMenuItem';
import { createLinkDoor } from '../../linkDoor';

const items = [
    { id: 'profile', label: 'Profile', hint: 'G P' },
    { id: 'settings', label: 'Settings' },
    { id: 'billing', label: 'Billing', disabled: true },
    { id: 'help', label: 'Help' },
];
const leave = { id: 'sign-out', label: 'Sign out' };

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

// Attached to the document: the open panel is portalled to <body>, and focus only moves
// between elements that are in the document.
function mountMenu(props: Record<string, unknown> = {}) {
    const wrapper = mount(UserMenu, {
        props: { name: 'Noelia Hermann', secondary: 'Workshop lead', items, leave, ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const trigger = (wrapper: VueWrapper) =>
    wrapper.get<HTMLButtonElement>('[data-slot="user-menu-trigger"]');
const panel = () => document.body.querySelector<HTMLElement>('[data-slot="menu-content"]');
const rows = (): HTMLElement[] => [
    ...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
];
const row = (id: string) =>
    document.body.querySelector<HTMLElement>(`[data-testid="user-menu-${id}"]`) as HTMLElement;

async function open(wrapper: VueWrapper) {
    await trigger(wrapper).trigger('click');
    await flushPromises();
}

/** Opened the way a keyboard opens it, which is what puts focus on the first row. */
async function openByKeyboard(wrapper: VueWrapper) {
    trigger(wrapper).element.focus();
    await press(trigger(wrapper).element, 'ArrowDown');
}

/** A key pressed on the element that holds focus, the way a keyboard delivers it. */
async function press(target: Element | null, key: string) {
    target?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await flushPromises();
}

/** Reka hands focus back on a zero-delay timer once the menu is gone. */
async function settle() {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 10));
    await flushPromises();
}

describe('UserMenu', () => {
    describe('the trigger', () => {
        it('is a button named for the person, drawn as their round avatar', () => {
            const wrapper = mountMenu();

            expect(trigger(wrapper).element.tagName).toBe('BUTTON');
            expect(trigger(wrapper).attributes('aria-label')).toBe('Noelia Hermann');
            expect(trigger(wrapper).attributes('aria-haspopup')).toBe('menu');
            const avatar = trigger(wrapper).get('[data-slot="record-avatar"]');
            expect(avatar.classes()).toContain('rounded-full');
            expect(avatar.classes()).not.toContain('rounded-xl');
        });

        // Reddened by dropping `$attrs` from the trigger: the menu root draws no element, so the
        // attributes would land nowhere. (Leaving `inheritAttrs` on beside the bind does not redden
        // it; the option stops the attributes also being offered to a root that cannot draw them.)
        it('puts a consumer class and attributes on the trigger, and warns about nothing', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const wrapper = mount(UserMenu, {
                props: { name: 'Noelia Hermann', items, leave },
                attrs: {
                    id: 'account',
                    class: 'ml-2',
                    'data-testid': 'account-menu',
                    'aria-describedby': 'hint',
                    type: 'submit',
                },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            const button = trigger(wrapper).element;

            expect(button.id).toBe('account');
            expect(button.classList.contains('ml-2')).toBe(true);
            expect(button.classList.contains('rounded-full')).toBe(true);
            expect(button.getAttribute('data-testid')).toBe('account-menu');
            expect(button.getAttribute('aria-describedby')).toBe('hint');
            // What the family owns stays the family's.
            expect(button.getAttribute('type')).toBe('button');
            expect(button.getAttribute('aria-label')).toBe('Noelia Hermann');
            expect(warn).not.toHaveBeenCalled();
            warn.mockRestore();
        });

        it('draws no panel until it is opened', () => {
            mountMenu();

            expect(panel()).toBeNull();
        });
    });

    describe("a consumer's handler on the trigger", () => {
        const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));

        async function mountWith(attrs: Record<string, unknown>) {
            const wrapper = mount(UserMenu, {
                props: { name: 'Noelia Hermann', items, leave },
                attrs,
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await flushPromises();
            await wait();
            return wrapper.get('button').element;
        }

        it.each([
            [
                'click',
                () => new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
            ],
            [
                'keydown',
                () =>
                    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
            ],
        ])(
            'runs before the menu opens on %s, and its preventDefault keeps it shut',
            async (name, make) => {
                const key = `on${name[0]!.toUpperCase()}${name.slice(1)}`;
                const seen: boolean[] = [];
                const plain = await mountWith({ [key]: () => seen.push(panel() === null) });
                plain.dispatchEvent(make());
                await settle();
                expect(seen).toEqual([true]);
                expect(panel()).not.toBeNull();
                mounted.splice(0).forEach((wrapper) => wrapper.unmount());
                document.body.innerHTML = '';

                const vetoed = await mountWith({ [key]: (event: Event) => event.preventDefault() });
                vetoed.dispatchEvent(make());
                await settle();
                expect(panel()).toBeNull();
            },
        );

        it('lets the consumer win every attribute but the three the family owns, as before', async () => {
            const names = [
                'id',
                'role',
                'aria-haspopup',
                'aria-expanded',
                'aria-controls',
                'data-state',
                'data-disabled',
                'aria-disabled',
                'tabindex',
            ];
            const button = await mountWith({
                ...Object.fromEntries(names.map((name) => [name, `mine-${name}`])),
                'data-slot': 'mine',
                'aria-label': 'Mine',
                type: 'submit',
                class: 'ml-2',
            });
            for (const name of names) expect(button.getAttribute(name)).toBe(`mine-${name}`);
            expect(button.getAttribute('data-slot')).toBe('user-menu-trigger');
            expect(button.getAttribute('aria-label')).toBe('Noelia Hermann');
            expect(button.getAttribute('type')).toBe('button');
            // The consumer's class comes first in the list, as it did.
            expect(button.getAttribute('class')).toBe(
                'ml-2 focus-visible:ring-ring focus-visible:ring-offset-background rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
            );
        });
    });

    describe('the identity', () => {
        it('shows the name and the quiet line under it', async () => {
            const wrapper = mountMenu();
            await open(wrapper);

            const identity = document.body.querySelector('[data-slot="user-menu-identity"]');
            expect(identity?.textContent).toContain('Noelia Hermann');
            expect(identity?.textContent).toContain('Workshop lead');
        });

        it('leaves the quiet line out when there is none', async () => {
            const wrapper = mountMenu({ secondary: undefined });
            await open(wrapper);

            expect(document.body.querySelector('[data-slot="user-menu-secondary"]')).toBeNull();
        });

        it('draws initials from the name when there is no image', async () => {
            const wrapper = mountMenu();
            await open(wrapper);

            const avatar = document.body.querySelector(
                '[data-slot="user-menu-identity"] [data-slot="record-avatar"]',
            );
            expect(avatar?.textContent?.trim()).toBe('NH');
            expect(avatar?.querySelector('img')).toBeNull();
            expect(trigger(wrapper).get('[data-slot="record-avatar"]').text()).toBe('NH');
        });

        it('takes the first letter of at most two words, and one letter for one word', async () => {
            const long = mountMenu({ name: 'Anna Maria von Trapp' });
            expect(trigger(long).get('[data-slot="record-avatar"]').text()).toBe('AM');
            const single = mountMenu({ name: 'madonna' });
            expect(trigger(single).get('[data-slot="record-avatar"]').text()).toBe('M');
        });

        it("draws core's initials, the rule the presence family reads too", () => {
            const expected: [string, string][] = [
                ['Nadia Kraus', 'NK'],
                ['Ølga Ñúñez', 'ØÑ'],
                ['𝒜da 😀', '𝒜😀'],
                ['  Teo  van Lindqvist ', 'TV'],
                ['Rike', 'R'],
            ];
            for (const [name, letters] of expected) {
                const wrapper = mountMenu({ name });
                expect(trigger(wrapper).get('[data-slot="record-avatar"]').text()).toBe(letters);
                expect(initialsOf(name)).toBe(letters);
            }
        });

        it('draws the image instead of the initials when there is one', async () => {
            const wrapper = mountMenu({ image: 'https://cdn.test/noelia.jpg' });
            await open(wrapper);

            const identity = document.body.querySelector('[data-slot="user-menu-identity"]');
            expect(identity?.querySelector('img')?.getAttribute('src')).toBe(
                'https://cdn.test/noelia.jpg',
            );
            expect(trigger(wrapper).get('img').attributes('src')).toBe(
                'https://cdn.test/noelia.jpg',
            );
        });

        it('is round in the panel too', async () => {
            const wrapper = mountMenu();
            await open(wrapper);

            const avatar = document.body.querySelector(
                '[data-slot="user-menu-identity"] [data-slot="record-avatar"]',
            );
            expect(avatar?.classList.contains('rounded-full')).toBe(true);
        });
    });

    describe('the rows', () => {
        it('lists the items in order, then the leaving row last', async () => {
            const wrapper = mountMenu();
            await open(wrapper);

            expect(rows().map((r) => r.textContent?.trim())).toEqual([
                'ProfileG P',
                'Settings',
                'Billing',
                'Help',
                'Sign out',
            ]);
        });

        it('reports the id of the chosen row and closes', async () => {
            const wrapper = mountMenu();
            await open(wrapper);
            row('settings').click();
            await settle();

            expect(wrapper.emitted('select')).toEqual([['settings']]);
            expect(panel()).toBeNull();
        });

        it('reports a hint-bearing row by its id, not its text', async () => {
            const wrapper = mountMenu();
            await open(wrapper);
            row('profile').click();
            await settle();

            expect(wrapper.emitted('select')).toEqual([['profile']]);
        });

        it('reports nothing for a disabled row, and stays open', async () => {
            const wrapper = mountMenu();
            await open(wrapper);
            row('billing').click();
            await settle();

            expect(wrapper.emitted('select')).toBeUndefined();
            expect(row('billing').getAttribute('data-disabled')).not.toBeNull();
            expect(panel()).not.toBeNull();
        });

        // Reddened by applying `menuItemHintClass` to every hint again: a disabled row's hint then
        // draws the muted ink under the row's own fade, which the repository measured and rejected.
        it('draws the hint of a disabled row in the row’s own ink, and an enabled one quiet', async () => {
            const wrapper = mountMenu({
                items: [
                    { id: 'profile', label: 'Profile', hint: 'G P' },
                    { id: 'export', label: 'Export', hint: 'Soon', disabled: true },
                ],
            });
            await open(wrapper);

            const enabled = row('profile').querySelector('[data-slot="user-menu-hint"]');
            const disabled = row('export').querySelector('[data-slot="user-menu-hint"]');
            expect(enabled?.className).toBe(menuItemHintClass);
            expect(disabled?.classList.contains('text-muted-foreground')).toBe(false);
            expect(disabled?.classList.contains('text-[11px]')).toBe(true);
            expect(disabled?.textContent).toBe('Soon');
        });

        it('draws the hint beside the label', async () => {
            const wrapper = mountMenu();
            await open(wrapper);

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
                const wrapper = mountMenu({ items: hinted });
                await open(wrapper);

                const hint = row('export').querySelector<HTMLElement>(
                    '[data-slot="user-menu-hint"]',
                );
                expect(hint?.id).not.toBe('');
                expect(row('export').getAttribute('aria-describedby')).toBe(hint?.id);
                expect(document.getElementById(hint?.id ?? '')).toBe(hint);
            });

            // As `RowActions` and `Dropdown` do: the row names its hint whether or not it is disabled.
            it('points an enabled row at its hint too, and a row without one at nothing', async () => {
                const wrapper = mountMenu({ items: hinted });
                await open(wrapper);

                const hint = row('profile').querySelector<HTMLElement>(
                    '[data-slot="user-menu-hint"]',
                );
                expect(row('profile').getAttribute('aria-describedby')).toBe(hint?.id);
                expect(row('help').hasAttribute('aria-describedby')).toBe(false);
            });

            // The hint is the row's description, so it must not be its name as well: a name
            // taken from the content read the label and the hint, and a screen reader read the
            // hint twice. A hinted row is named by its label, and on a link that opens a new tab
            // by the words that say so (`aria-labelledby`). Without a DOM accessibility library in
            // this package, the name is computed by the rule that applies: `aria-labelledby` wins.
            it('names a hinted row by its label alone, on action and link rows', async () => {
                const wrapper = mountMenu({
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
                await open(wrapper);
                const textOf = (ids: string | null) =>
                    (ids ?? '')
                        .split(' ')
                        .map((id) => document.getElementById(id)?.textContent?.trim())
                        .join(' ');
                for (const [id, name, hint] of [
                    ['profile', 'Profile', 'G P'],
                    ['export', 'Export', 'Soon'],
                    // One span holds the label and the hidden new-tab words, so the name
                    // reads as the row's content did, with no space before the comma.
                    ['manual', 'Manual, opens in a new tab', 'PDF'],
                    ['invoice', 'Invoice', 'Not sent yet'],
                ] as const) {
                    expect(row(id).hasAttribute('aria-label'), id).toBe(false);
                    expect(textOf(row(id).getAttribute('aria-labelledby')), id).toBe(name);
                    expect(textOf(row(id).getAttribute('aria-describedby')), id).toBe(hint);
                }
                expect(row('help').hasAttribute('aria-labelledby')).toBe(false);
            });

            it('gives two instances in one app different hint ids', async () => {
                const wrapper = mount(
                    defineComponent({
                        render: () => [
                            h(UserMenu, { name: 'First', items: hinted }),
                            h(UserMenu, { name: 'Second', items: hinted }),
                        ],
                    }),
                    { attachTo: document.body },
                );
                mounted.push(wrapper as unknown as VueWrapper);
                const triggers = wrapper.findAll<HTMLButtonElement>(
                    '[data-slot="user-menu-trigger"]',
                );
                expect(triggers).toHaveLength(2);

                const ids: (string | null)[] = [];
                for (const each of triggers) {
                    await each.trigger('click');
                    await flushPromises();
                    ids.push(row('export').getAttribute('aria-describedby'));
                    await press(panel(), 'Escape');
                    await settle();
                }

                expect(ids[0]).toBeTruthy();
                expect(ids[1]).toBeTruthy();
                expect(ids[0]).not.toBe(ids[1]);
            });
        });
    });

    describe('the leaving row', () => {
        it('is drawn apart from the items, behind a separator', async () => {
            const wrapper = mountMenu();
            await open(wrapper);

            const leaving = row('sign-out');
            expect(leaving.previousElementSibling?.getAttribute('data-slot')).toBe(
                'menu-separator',
            );
        });

        it('is in the destructive ink, and in no fixed colour', async () => {
            const wrapper = mountMenu();
            await open(wrapper);

            const classes = [...row('sign-out').classList];
            expect(classes).toContain('text-destructive');
            expect(classes.filter((c) => /^text-(red|rose)-/.test(c))).toEqual([]);
            expect([...row('settings').classList]).not.toContain('text-destructive');
        });

        it('reports its own id when chosen', async () => {
            const wrapper = mountMenu();
            await open(wrapper);
            row('sign-out').click();
            await settle();

            expect(wrapper.emitted('select')).toEqual([['sign-out']]);
        });

        it('is not drawn when the caller gives none', async () => {
            const wrapper = mountMenu({ leave: undefined });
            await open(wrapper);

            expect(row('sign-out')).toBeNull();
            expect(document.body.querySelectorAll('[data-slot="menu-separator"]').length).toBe(1);
        });

        it('draws no separator in an empty panel with no leaving row', async () => {
            const wrapper = mountMenu({ items: [], leave: undefined });
            await open(wrapper);

            expect(document.body.querySelectorAll('[data-slot="menu-separator"]').length).toBe(0);
        });

        it('draws one separator, the one above the leaving row, when there are no items', async () => {
            const wrapper = mountMenu({ items: [] });
            await open(wrapper);

            const separators = document.body.querySelectorAll('[data-slot="menu-separator"]');
            expect(separators.length).toBe(1);
            expect(row('sign-out').previousElementSibling).toBe(separators[0]);
        });
    });

    describe('the open state', () => {
        it('reports opening and closing', async () => {
            const wrapper = mountMenu();
            await open(wrapper);
            await press(document.activeElement, 'Escape');
            await settle();

            expect(wrapper.emitted('update:open')).toEqual([[true], [false]]);
        });
    });

    // The promise a menu makes to assistive technology is a keyboard contract. The parts
    // supply it; these cases prove it arrives through this family.
    describe('the keyboard', () => {
        it('opens from the trigger with ArrowDown, with focus on the first row', async () => {
            const wrapper = mountMenu();
            await openByKeyboard(wrapper);

            expect(panel()).not.toBeNull();
            expect(document.activeElement).toBe(row('profile'));
        });

        it('moves focus into the panel when a click opens it', async () => {
            const wrapper = mountMenu();
            await open(wrapper);

            expect(panel()?.contains(document.activeElement)).toBe(true);
        });

        it('moves with the arrow keys, skips the disabled row, and stops at the ends', async () => {
            const wrapper = mountMenu();
            await openByKeyboard(wrapper);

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
            const wrapper = mountMenu();
            await openByKeyboard(wrapper);

            await press(document.activeElement, 'End');
            expect(document.activeElement).toBe(row('sign-out'));
            await press(document.activeElement, 'Home');
            expect(document.activeElement).toBe(row('profile'));
        });

        it('chooses the focused row with Enter', async () => {
            const wrapper = mountMenu();
            await openByKeyboard(wrapper);
            await press(document.activeElement, 'ArrowDown');
            await press(document.activeElement, 'Enter');
            await settle();

            expect(wrapper.emitted('select')).toEqual([['settings']]);
        });

        it('returns focus to the trigger when Escape closes it', async () => {
            const wrapper = mountMenu();
            await open(wrapper);
            await press(document.activeElement, 'Escape');
            await settle();

            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(trigger(wrapper).element);
        });
    });

    // The model this family replaces returned focus to the trigger on *every* close, so a
    // click on another control yanked focus back from it. Reka returns it only when the menu
    // was closed from the inside; this holds that line through the family.
    describe('focus when the person clicks elsewhere', () => {
        it('stays on what they clicked, and is not pulled back to the trigger', async () => {
            const host = defineComponent({
                setup() {
                    return () => [
                        h('input', { 'data-testid': 'elsewhere' }),
                        h(UserMenu, { name: 'Noelia Hermann', items, leave }),
                    ];
                },
            });
            const wrapper = mount(host, { attachTo: document.body });
            mounted.push(wrapper);
            const elsewhere = wrapper.get<HTMLInputElement>('[data-testid="elsewhere"]').element;

            await wrapper.get('[data-slot="user-menu-trigger"]').trigger('click');
            await flushPromises();
            expect(document.body.querySelector('[role="menu"]')).not.toBeNull();

            // What a click on another control does: the pointer goes down outside, which
            // dismisses the menu, and the control takes focus.
            elsewhere.dispatchEvent(
                new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }),
            );
            elsewhere.focus();
            await settle();

            expect(document.body.querySelector('[role="menu"]')).toBeNull();
            expect(document.activeElement).toBe(elsewhere);
        });
    });

    describe('side and align, link rows and radio rows', () => {
        // Fails if: a list of rows with no `kind` stops being today's action rows.
        it('keeps today’s rows without a kind', async () => {
            const wrapper = mountMenu();
            await open(wrapper);
            expect(document.querySelectorAll('a[role="menuitem"]')).toHaveLength(0);
            expect(document.querySelectorAll('[role="menuitemradio"]')).toHaveLength(0);
            expect(panel()!.getAttribute('data-side')).toBe('bottom');
            expect(panel()!.getAttribute('data-align')).toBe('end');
        });

        it('opens on the side asked for', async () => {
            const wrapper = mountMenu({ side: 'top', align: 'start' });
            await open(wrapper);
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
            const wrapper = mountMenu({ items: linkItems });
            await open(wrapper);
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

        it('routes a to row through the door', async () => {
            const RouterLink = defineComponent({
                name: 'RouterLink',
                props: { to: { type: String, required: true } },
                setup(props, { slots, attrs }) {
                    return () =>
                        h('a', { ...attrs, href: `#router${props.to}` }, slots.default?.());
                },
            });
            const wrapper = mount(UserMenu, {
                props: { name: 'Noelia Hermann', items: linkItems },
                global: { components: { RouterLink } },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await open(wrapper);
            expect(row('account').getAttribute('href')).toBe('#router/account');
            // `href` is never the router's: it names another origin.
            expect(row('hub').getAttribute('href')).toBe('https://accounts.example.test/security');
        });

        // Fails if: a to row ignores the link door, takes a route object as text, or the door's
        // navigate route skips the select the row emits.
        it('routes a to row through the link door, a route object included', async () => {
            const navigate = vi.fn();
            const wrapper = mount(UserMenu, {
                props: {
                    name: 'Noelia Hermann',
                    items: [
                        ...linkItems,
                        { kind: 'link', id: 'bench', label: 'Bench', to: { name: 'bench' } },
                    ],
                },
                global: {
                    plugins: [
                        createLinkDoor({
                            navigate,
                            href: (to) =>
                                typeof to === 'string' ? `/app${to}` : `/app/${String(to.name)}`,
                        }),
                    ],
                },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await open(wrapper);
            expect(row('account').getAttribute('href')).toBe('/app/account');
            expect(row('bench').getAttribute('href')).toBe('/app/bench');
            expect(row('hub').getAttribute('href')).toBe('https://accounts.example.test/security');
            row('bench').click();
            await flushPromises();
            expect(navigate).toHaveBeenCalledWith({ name: 'bench' }, expect.any(MouseEvent));
            expect(wrapper.emitted('select')).toEqual([['bench']]);
        });

        it('emits select for a link row', async () => {
            const wrapper = mountMenu({ items: linkItems });
            await open(wrapper);
            const stop = (event: Event) => event.preventDefault();
            document.addEventListener('click', stop);
            row('account').click();
            document.removeEventListener('click', stop);
            await settle();
            expect(wrapper.emitted('select')).toEqual([['account']]);
        });

        it('keeps a disabled link from following', async () => {
            const wrapper = mountMenu({ items: linkItems });
            await open(wrapper);
            const archive = row('archive');
            expect(archive.getAttribute('href')).toBeNull();
            expect(archive.getAttribute('data-disabled')).not.toBeNull();
            archive.click();
            await settle();
            expect(wrapper.emitted('select')).toBeUndefined();
        });

        it('draws an address core refuses as a row with no destination', async () => {
            const wrapper = mountMenu({
                items: [
                    { kind: 'link', id: 'script', label: 'Script', href: 'javascript:alert(1)' },
                    { kind: 'link', id: 'page', label: 'Page', href: 'data:text/html,<p>x</p>' },
                    { kind: 'link', id: 'parts', label: 'Parts', href: '/parts' },
                ],
            });
            await open(wrapper);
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
            const wrapper = mountMenu({ items: downloadItems });
            await open(wrapper);
            expect(row('invoices').getAttribute('download')).toBe('invoices.csv');
            expect(row('invoices').getAttribute('href')).toBe('/exports/invoices.csv');
            expect(row('export').getAttribute('download')).toBe('');
            expect(row('blob').getAttribute('href')).toBe('blob:https://workshop.example.test/7');
            expect(row('gone').hasAttribute('download')).toBe(false);
            expect(row('gone').hasAttribute('href')).toBe(false);
        });

        // Fails if: a `to` row that saves a file is handed to the router, which cannot save it.
        it('never routes a to row that downloads', async () => {
            const RouterLink = defineComponent({
                name: 'RouterLink',
                props: { to: { type: String, required: true } },
                setup(props, { slots, attrs }) {
                    return () =>
                        h('a', { ...attrs, href: `#router${props.to}` }, slots.default?.());
                },
            });
            const wrapper = mount(UserMenu, {
                props: { name: 'Noelia Hermann', items: downloadItems },
                global: { components: { RouterLink } },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await open(wrapper);
            expect(row('export').getAttribute('href')).toBe('/export/jobs.csv');
            expect(row('export').getAttribute('download')).toBe('');
        });

        // Fails if: a row without `download` gains the attribute.
        it('draws no download on a link row that does not ask for one', async () => {
            const wrapper = mountMenu({ items: linkItems });
            await open(wrapper);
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
            const wrapper = mountMenu({ items: radioItems });
            await open(wrapper);
            const radios = [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
            expect(radios.map((r) => r.textContent?.trim())).toEqual(['Light', 'Dark', 'System']);
            expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual([
                'true',
                'false',
                'false',
            ]);
            const group = document.querySelector('[data-slot="user-menu-radio"]')!;
            expect(group.textContent).toContain('Colour mode');
        });

        it('emits choose', async () => {
            const wrapper = mountMenu({ items: radioItems });
            await open(wrapper);
            [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')][1]!.click();
            await settle();
            expect(wrapper.emitted('choose')).toEqual([['mode', 'dark']]);
            expect(wrapper.emitted('select')).toBeUndefined();
        });
    });
});

describe('UserMenu link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<InstanceType<typeof UserMenu>['$props']>[] = [
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });

    it("takes no type, which it writes over a consumer's", () => {
        const props: Partial<InstanceType<typeof UserMenu>['$props']> = {
            // @ts-expect-error — the trigger writes its own `type`, `button`
            type: 'submit',
        };
        expect(props).toBeTruthy();
    });
});
