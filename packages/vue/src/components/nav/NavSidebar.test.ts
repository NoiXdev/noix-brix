import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, inject } from 'vue';
import { Dialog } from '../dialog';
import NavGroup from './NavGroup.vue';
import NavItem from './NavItem.vue';
import NavSection from './NavSection.vue';
import NavSidebar from './NavSidebar.vue';
import type { NavNode } from './navNode';
import { NAV_DRAWER } from './navRegistry';

const COLUMN = '[data-slot="nav-sidebar"]';
const ITEM = '[data-slot="nav-item"]';
// The column around the `<nav>` when a footer (or a drawer's header) sits beside it.
const FRAME = '[data-slot="nav-sidebar-column"]';

const Icon = defineComponent({ render: () => h('svg', { 'data-testid': 'icon' }) });

// One menu, twice: as an object and as the markup that object stands for.
const MENU: NavNode[] = [
    {
        section: 'Master data',
        accent: 'teal',
        children: [
            { label: 'Orders', to: '/orders', icon: Icon },
            { label: 'Customers', to: '/customers', icon: Icon },
            {
                label: 'Admin',
                icon: Icon,
                children: [
                    { label: 'Users', to: '/users' },
                    { label: 'Roles', to: '/roles' },
                ],
            },
        ],
    },
    {
        section: 'Settings',
        children: [{ label: 'Profile', to: '/profile' }],
    },
];

const MarkupMenu = defineComponent({
    components: { NavSidebar, NavSection, NavGroup, NavItem, Icon },
    // `open` is the markup door's own state: the object door opens a group that holds the
    // current page, and this group holds none, so it is shut here too.
    template: `<NavSidebar>
        <NavSection title="Master data" accent="teal">
            <NavItem to="/orders" :current="false"><template #icon><Icon /></template>Orders</NavItem>
            <NavItem to="/customers" current><template #icon><Icon /></template>Customers</NavItem>
            <NavGroup label="Admin" :open="false">
                <template #icon><Icon /></template>
                <NavItem to="/users">Users</NavItem>
                <NavItem to="/roles">Roles</NavItem>
            </NavGroup>
        </NavSection>
        <NavSection title="Settings">
            <NavItem to="/profile">Profile</NavItem>
        </NavSection>
    </NavSidebar>`,
});

/** The rendered column with the generated ids (`useId`) removed, which differ per mount. */
const drawn = (w: VueWrapper): string =>
    w
        .get(COLUMN)
        .html()
        .replace(/ (id|aria-controls)="[^"]*"/g, '');

afterEach(() => {
    document.body.innerHTML = '';
});

describe('NavSidebar', () => {
    // Fails if: either door's RENDERING drifts from the other's, in any row, band, group or class,
    // for this one menu. The markup fixture is written to match the object door's policies
    // (`:current`, `:open`), so this cannot catch a door whose policy is wrong; those are pinned by
    // the current-row and open-group tests below. It compares what is drawn, not what is
    // interactive: a markup group's open state is the consumer's and an object group's is
    // internal (see NavSidebar's docblock).
    it('renders the same menu from markup and from an object', () => {
        const fromMarkup = mount(MarkupMenu);
        const fromObject = mount(NavSidebar, { props: { items: MENU, current: '/customers' } });
        const rows = (w: VueWrapper) =>
            w.findAll(ITEM).map((r) => [r.text(), r.attributes('aria-current')]);
        expect(rows(fromObject)).toEqual(rows(fromMarkup));
        expect(rows(fromObject).length).toBe(5);
        expect(drawn(fromObject)).toBe(drawn(fromMarkup));
    });

    // Fails if: the object door stops matching `current` by key, so an app driving it has no
    // current row at all, or marks a prefix match.
    it('marks the object door’s current row by matching `to`', () => {
        const wrapper = mount(NavSidebar, { props: { items: MENU, current: '/customers' } });
        const current = wrapper.findAll('[aria-current="page"]');
        expect(current).toHaveLength(1);
        expect(current[0]!.text()).toBe('Customers');
        const none = mount(NavSidebar, { props: { items: MENU, current: '/custom' } });
        expect(none.findAll('[aria-current]')).toHaveLength(0);
    });

    // Fails if: a group in the rail draws its kids IN THE COLUMN, 22px of indent in a 56px one.
    // The rail hides that container whatever `open` says, because a rail group's children are
    // drawn in a flyout instead; they stay mounted in it so the row can still name the page it
    // holds. `NavFlyout.test.ts` holds the other half, that the panel is where they then appear.
    it('hides a group’s kids in the rail even when the group is open', () => {
        const kids = (collapsed: boolean) =>
            mount(NavSidebar, {
                props: { collapsed },
                slots: {
                    default:
                        '<NavGroup label="G" :open="true"><NavItem to="/a">A</NavItem></NavGroup>',
                },
                global: { components: { NavGroup, NavItem } },
                attachTo: document.body,
            }).get('[data-slot="nav-group-kids"]');
        expect(kids(false).isVisible()).toBe(true);
        expect(kids(true).isVisible()).toBe(false);
    });

    // Fails if: a group stops opening for the current page it holds, or opens for every group.
    it('opens the object door’s group that holds the current page, and presses toggle it', async () => {
        const wrapper = mount(NavSidebar, {
            props: { items: MENU, current: '/roles' },
            attachTo: document.body,
        });
        const trigger = wrapper.get('[data-slot="nav-group-trigger"]');
        expect(trigger.attributes('aria-expanded')).toBe('true');
        await trigger.trigger('click');
        expect(trigger.attributes('aria-expanded')).toBe('false');

        const shut = mount(NavSidebar, {
            props: { items: MENU, current: '/orders' },
            attachTo: document.body,
        });
        const t = shut.get('[data-slot="nav-group-trigger"]');
        expect(t.attributes('aria-expanded')).toBe('false');
        await t.trigger('click');
        expect(t.attributes('aria-expanded')).toBe('true');
    });

    // Fails if: `items` stops replacing the default slot, so a menu is drawn twice.
    it('draws the object and not the slot when `items` is given', () => {
        const wrapper = mount(NavSidebar, {
            props: { items: [{ label: 'A', to: '/a' }] },
            slots: { default: '<a data-testid="slotted">B</a>' },
        });
        expect(wrapper.findAll(ITEM)).toHaveLength(1);
        expect(wrapper.find('[data-testid="slotted"]').exists()).toBe(false);
    });

    // Fails if: a width stops following the record (216px expanded, 56px rail). A class name is
    // not a drawn width (jsdom has no cascade); the browser reading is the playground's.
    it('draws the record’s two in-page widths', () => {
        const open = mount(NavSidebar).get(COLUMN).classes();
        expect(open).toContain('w-54');
        expect(open).not.toContain('w-14');
        const rail = mount(NavSidebar, { props: { collapsed: true } })
            .get(COLUMN)
            .classes();
        expect(rail).toContain('w-14');
        expect(rail).not.toContain('w-54');
        expect(rail).toContain('px-1.5');
    });

    // Fails if: the rail state stops reaching the rows, so a collapsed column still prints labels.
    it('tells its rows they are in a rail', () => {
        const wrapper = mount(NavSidebar, {
            props: { collapsed: true, items: MENU, current: '/customers' },
        });
        const row = wrapper.findAll(ITEM).find((r) => r.attributes('href') === '/customers')!;
        expect(row.attributes('aria-label')).toBe('Customers');
        expect(row.text()).not.toContain('Customers');
        // The record's `.railicon`: 38 by 34 with a 16px icon, whatever the row's depth.
        expect(row.classes()).toEqual(expect.arrayContaining(['h-[34px]', 'w-[38px]']));
        expect(row.classes()).not.toContain('h-[31px]');
        // The record sizes the svg itself (`.railicon svg`), so the wrapper sizes its svg child.
        // Classes only; the drawn size is measured in the browser.
        expect(row.get('[data-testid="icon"]').element.parentElement!.className).toContain(
            '[&>svg]:size-4',
        );
        const nested = wrapper.findAll(ITEM).find((r) => r.attributes('href') === '/users')!;
        expect(nested.classes()).toContain('h-[34px]');
    });

    // Fails if: the rail keeps a band's header, or the open column loses it. The rule that the first
    // band's separator is hidden is a CSS selector jsdom cannot evaluate, so it is measured in the
    // browser by task 7 (with and without a `#top`), not here. Until then nothing
    // here notices the `:not(...)` clause being deleted from `navSidebarRailClass`; that gap is deliberate.
    it('draws a band as a separator in the rail and as a header in the column', () => {
        const rail = mount(NavSidebar, { props: { collapsed: true, items: MENU } });
        expect(rail.findAll('[data-slot="nav-section-header"]')).toHaveLength(0);
        expect(rail.findAll('[data-slot="nav-section-rail-sep"]')).toHaveLength(2);
        const open = mount(NavSidebar, { props: { items: MENU } });
        expect(open.findAll('[data-slot="nav-section-header"]')).toHaveLength(2);
        expect(open.findAll('[data-slot="nav-section-rail-sep"]')).toHaveLength(0);
    });

    // Fails if: the separator loses the record's `.railsep` figures (22 by 1px, 6px above and
    // below) or its centring in the band's grid. Classes only: the drawn position is measured.
    it('gives the rail separator the record’s figures', () => {
        const sep = mount(NavSidebar, { props: { collapsed: true, items: MENU } }).get(
            '[data-slot="nav-section-rail-sep"]',
        );
        expect(sep.classes()).toEqual(
            expect.arrayContaining(['w-[22px]', 'h-px', 'my-1.5', 'justify-self-center']),
        );
    });

    // Fails if: the column can shrink below the record's `flex: 0 0 216px` / 56px basis. A class
    // is not a measurement; the flex-row reading is in the report.
    it('never shrinks, in either width', () => {
        expect(mount(NavSidebar).get(COLUMN).classes()).toContain('shrink-0');
        expect(
            mount(NavSidebar, { props: { collapsed: true } })
                .get(COLUMN)
                .classes(),
        ).toContain('shrink-0');
    });

    // Fails if: a rail group announces a disclosure over a region that is not there. It keeps
    // `aria-expanded`, because its flyout is a real disclosure, and names the panel only while
    // the panel stands open — shut, there is nothing in the document to name. This test used to
    // hold that a rail trigger dropped BOTH attributes, which was the honest answer while a rail
    // group's kids were hidden and nothing ever opened; `NavFlyout.test.ts` carries the open half.
    it('keeps a rail group’s disclosure and names nothing while its flyout is shut', () => {
        const trigger = (collapsed: boolean) =>
            mount(NavSidebar, { props: { collapsed, items: MENU, current: '/roles' } }).get(
                '[data-slot="nav-group-trigger"]',
            );
        expect(trigger(false).attributes('aria-expanded')).toBe('true');
        expect(trigger(false).attributes('aria-controls')).toBeDefined();
        expect(trigger(true).attributes('aria-expanded')).toBe('false');
        expect(trigger(true).attributes('aria-controls')).toBeUndefined();
    });

    // Fails if: the `#top` slot loses its scope, so a consumer's search field cannot shrink with
    // the rail. The host mounts the slot, since a host that omits it asserts nothing.
    it('hands the collapsed state to the #top slot', () => {
        let seen: unknown;
        const render = (collapsed: boolean) =>
            mount(NavSidebar, {
                props: { collapsed },
                slots: {
                    top: (scope: { collapsed: boolean }) => {
                        seen = scope.collapsed;
                        return h('i', { 'data-testid': 'top' });
                    },
                },
            });
        const rail = render(true);
        expect(rail.find('[data-testid="top"]').exists()).toBe(true);
        expect(seen).toBe(true);
        render(false);
        expect(seen).toBe(false);
    });

    // Fails if: `overflow-y-auto` leaves `navSidebarClass`, so a column shorter than its content
    // spills out of its host instead of scrolling.
    it('scrolls its own overflow', () => {
        const root = mount(NavSidebar, { attrs: { 'aria-label': 'Main' } }).get(COLUMN);
        expect(root.element.className).toMatch(/(^|\s)overflow-y-auto(\s|$)/);
    });

    // Fails if: the drawer's `min-h-full` displaces the scroll in the merge.
    it('keeps the scroll in a drawer too, where the column fills the panel', async () => {
        const drawer = mount(NavSidebar, {
            props: { drawer: true, open: true },
            attrs: { 'aria-label': 'Main' },
            attachTo: document.body,
        });
        await flushPromises();
        const root = document.querySelector(COLUMN) as HTMLElement;
        expect(root.className).toMatch(/(^|\s)overflow-y-auto(\s|$)/);
        expect(root.className).toMatch(/(^|\s)min-h-full(\s|$)/);
        drawer.unmount();
    });

    // Fails if: the drawer column keeps `w-54` inside a wider (branded) panel, which leaves a strip.
    it('fills the panel in a drawer, branded or not, and keeps w-54 outside one', async () => {
        const plain = mount(NavSidebar, { attrs: { 'aria-label': 'Main' } });
        const column = plain.get(COLUMN).element;
        expect(column.className).toMatch(/(^|\s)w-54(\s|$)/);
        expect(column.className).not.toMatch(/(^|\s)w-full(\s|$)/);
        plain.unmount();
        for (const branded of [false, true]) {
            const drawer = mount(NavSidebar, {
                props: { drawer: true, open: true },
                attrs: { 'aria-label': 'Main' },
                slots: branded ? { brand: () => 'Brand' } : {},
                attachTo: document.body,
            });
            await flushPromises();
            const root = document.querySelector(branded ? FRAME : COLUMN) as HTMLElement;
            expect(root.className).toMatch(/(^|\s)w-full(\s|$)/);
            expect(root.className).not.toMatch(/(^|\s)w-54(\s|$)/);
            drawer.unmount();
        }
    });

    // Fix wave, I7. Fails if: the DEFAULT slot loses its scope. The three components in it read
    // the rail through an injection key the barrel does not export, so a consumer's own row — a
    // separator carrying a count, a live status line, the rows the spec names as the reason to
    // prefer this door over `items` — had no way to learn that the column had narrowed. In a
    // drawer it is false, because a drawer is always the expanded column.
    it('hands the collapsed state to the default slot', async () => {
        let seen: unknown;
        const render = (props: Record<string, unknown>) =>
            mount(NavSidebar, {
                props,
                attrs: { 'aria-label': 'Main' },
                attachTo: document.body,
                slots: {
                    default: (scope: { collapsed: boolean }) => {
                        seen = scope.collapsed;
                        return h('i', { 'data-testid': 'own-row' });
                    },
                },
            });
        const rail = render({ collapsed: true });
        expect(rail.find('[data-testid="own-row"]').exists()).toBe(true);
        expect(seen).toBe(true);
        render({ collapsed: false }).unmount();
        expect(seen).toBe(false);
        rail.unmount();

        const drawer = render({ drawer: true, open: true, collapsed: true });
        await flushPromises();
        expect(document.querySelector('[data-testid="own-row"]')).not.toBeNull();
        expect(seen).toBe(false);
        drawer.unmount();
    });

    // Fails if: the column's contents cannot tell a drawer from the column. The tree navigation
    // takes no drop in a drawer and reads it here; the rail is not a drawer either.
    it('tells its contents whether the column is a drawer', async () => {
        let seen: unknown;
        const Probe = defineComponent({
            setup() {
                const drawer = inject(NAV_DRAWER);
                return () => {
                    seen = drawer?.value;
                    return h('i', { 'data-testid': 'probe' });
                };
            },
        });
        const render = (props: Record<string, unknown>) =>
            mount(NavSidebar, {
                props,
                attrs: { 'aria-label': 'Main' },
                attachTo: document.body,
                slots: { default: () => h(Probe) },
            });
        render({}).unmount();
        expect(seen).toBe(false);
        render({ collapsed: true }).unmount();
        expect(seen).toBe(false);
        const drawer = render({ drawer: true, open: true });
        await flushPromises();
        expect(document.querySelector('[data-testid="probe"]')).not.toBeNull();
        expect(seen).toBe(true);
        drawer.unmount();
    });

    // Fails if: `update:collapsed` has no way out, so the emit is declared and nothing sends it.
    it('asks for the opposite rail state through the slot’s `toggle`', () => {
        const wrapper = mount(NavSidebar, {
            props: { collapsed: true },
            slots: {
                top: (scope: { toggle: () => void }) =>
                    h('button', { 'data-testid': 'btn', onClick: scope.toggle }),
            },
        });
        wrapper.get('[data-testid="btn"]').trigger('click');
        expect(wrapper.emitted('update:collapsed')).toEqual([[false]]);
    });

    // Fails if: the column stops being a landmark, or the consumer's name cannot reach it, or a
    // consumer attribute can overwrite the selector anchor.
    it('is a navigation landmark that takes its name from the consumer', () => {
        const wrapper = mount(NavSidebar, {
            props: { class: 'mine' },
            attrs: { 'aria-label': 'Main', 'data-slot': 'other', id: 'x' },
        });
        const nav = wrapper.get('#x');
        expect(nav.element.tagName).toBe('NAV');
        expect(nav.attributes('aria-label')).toBe('Main');
        expect(nav.attributes('data-slot')).toBe('nav-sidebar');
        expect(nav.classes()).toContain('mine');
    });

    // Fails if: the drawer grows a second scrim, focus trap or dismissal of its own, or stops
    // being the shipped edge dialog.
    it('draws the drawer with the shipped edge dialog and nothing of its own', async () => {
        const wrapper = mount(NavSidebar, {
            props: { drawer: true, open: true, items: MENU },
            attrs: { 'aria-label': 'Main' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(wrapper.findComponent(Dialog).props()).toMatchObject({ open: true });
        expect(wrapper.findComponent(Dialog).props('edge')).toBe('start');
        expect(document.querySelectorAll('[data-slot="nav-scrim"]')).toHaveLength(0);
        expect(document.querySelectorAll('[data-testid="dialog-overlay"]')).toHaveLength(1);
        // The drawer has no close button of its own; the scrim and Escape dismiss it.
        expect(document.querySelector('[data-testid="dialog-close"]')).toBeNull();
        // The dialog is named by the consumer's `aria-label`, drawn as the dialog's hidden title.
        const dialog = document.querySelector('[role="dialog"]')!;
        const titleId = dialog.getAttribute('aria-labelledby')!;
        expect(document.getElementById(titleId)?.textContent).toBe('Main');
        const nav = document.querySelector('[role="dialog"] nav[data-slot="nav-sidebar"]');
        expect(nav).not.toBeNull();
        expect(nav!.getAttribute('aria-label')).toBe('Main');
        // The column stays inside a panel narrower than 216px and fills its height.
        expect(nav!.className.split(/\s+/)).toEqual(
            expect.arrayContaining(['min-h-full', 'max-w-full']),
        );
        const page = mount(NavSidebar).get(COLUMN).classes();
        expect(page).not.toContain('min-h-full');
        expect(page).not.toContain('max-w-full');
        wrapper.unmount();
    });

    // Fails if: a drawer named with `aria-labelledby` has no accessible name.
    it('names the drawer’s dialog from an aria-labelledby element', async () => {
        const heading = document.createElement('h2');
        heading.id = 'menu-heading';
        heading.textContent = 'Site menu';
        document.body.append(heading);
        const wrapper = mount(NavSidebar, {
            props: { drawer: true, open: true },
            attrs: { 'aria-labelledby': 'menu-heading' },
            attachTo: document.body,
        });
        await flushPromises();
        const dialog = document.querySelector('[role="dialog"]')!;
        expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent).toBe(
            'Site menu',
        );
        wrapper.unmount();
    });

    // Fails if: a drawer named with `aria-labelledby` throws in a server render, where there is no
    // document to read the name from.
    it('renders a labelledby drawer on the server without a document', async () => {
        const { renderToString } = await import('vue/server-renderer');
        const { createSSRApp, h } = await import('vue');
        vi.stubGlobal('document', undefined);
        try {
            const app = createSSRApp({
                render: () =>
                    h(NavSidebar, { drawer: true, open: true, 'aria-labelledby': 'nowhere' }),
            });
            await expect(renderToString(app)).resolves.toBeTypeOf('string');
        } finally {
            vi.unstubAllGlobals();
        }
    });

    // Fails if: the drawer is drawn while closed, or `open` stops reaching the dialog.
    it('draws nothing of the column while the drawer is shut', async () => {
        const wrapper = mount(NavSidebar, {
            props: { drawer: true, open: false, items: MENU },
            attrs: { 'aria-label': 'Main' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(document.querySelector(COLUMN)).toBeNull();
        wrapper.unmount();
    });

    // Fails if: the drawer forwards its dismissal nowhere, so Escape closes nothing for the consumer.
    it('emits the drawer’s close instead of owning it', async () => {
        const wrapper = mount(NavSidebar, {
            props: { drawer: true, open: true },
            attrs: { 'aria-label': 'Main' },
            attachTo: document.body,
        });
        await flushPromises();
        document.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        expect(wrapper.emitted('update:open')).toEqual([[false]]);
        wrapper.unmount();
    });

    // Fails if: the drawer panel loses the record's menu width and spreads to the dialog's 95vw.
    // This reads the panel the dialog actually drew, so it sees the `cn` merge and not only the
    // class we handed over; it is still classes, not a measured width (jsdom has no cascade).
    it('holds the drawer panel at the menu’s own width', async () => {
        const wrapper = mount(NavSidebar, {
            props: { drawer: true, open: true },
            attrs: { 'aria-label': 'Main' },
            attachTo: document.body,
        });
        await flushPromises();
        const panel = document.querySelector<HTMLElement>('[role="dialog"]')!;
        const classes = panel.className.split(/\s+/);
        expect(classes).toEqual(expect.arrayContaining(['w-54', 'max-w-[85vw]', 'p-0']));
        expect(classes).not.toContain('w-[95vw]');
        expect(classes).not.toContain('max-w-2xl');
        wrapper.unmount();
    });

    // Fails if: a drawer opened with `collapsed` set draws the rail, which has no room for labels
    // in a panel the menu's own width.
    it('is always the expanded column in a drawer', async () => {
        const wrapper = mount(NavSidebar, {
            props: {
                drawer: true,
                open: true,
                collapsed: true,
                items: MENU,
                current: '/customers',
            },
            attrs: { 'aria-label': 'Main' },
            attachTo: document.body,
        });
        await flushPromises();
        const nav = document.querySelector(COLUMN)!;
        expect(nav.className).toContain('w-full');
        expect(nav.className).not.toContain('w-54');
        expect(nav.className).not.toContain('w-14');
        expect(nav.textContent).toContain('Customers');
        wrapper.unmount();
    });

    describe('the footer', () => {
        // Fails if: a column without a footer changes shape: the `<nav>` stops being the scroller
        // or the rows move into a wrapper nobody asked for.
        it('keeps today’s column without a footer', () => {
            const nav = mount(NavSidebar, { props: { items: MENU } }).get(COLUMN);
            expect(nav.classes()).toContain('overflow-y-auto');
            expect(nav.classes()).not.toContain('overflow-hidden');
            expect(nav.find('[data-slot="nav-sidebar-rows"]').exists()).toBe(false);
            expect(nav.find('[data-slot="nav-sidebar-footer"]').exists()).toBe(false);
            const children = [...nav.element.children].map((el) => el.getAttribute('data-slot'));
            expect(children).toEqual(['nav-section', 'nav-section']);
        });

        // Fails if: the footer scrolls with the rows, or the rows stop scrolling, or the footer
        // (a user menu, a sign-out row: not navigation) is drawn inside the `<nav>`.
        it('pins a footer below the rows, after the nav', () => {
            const nav = mount(NavSidebar, {
                props: { items: MENU },
                slots: {
                    top: () => h('i', { 'data-testid': 'search' }),
                    footer: () => h('b', { 'data-testid': 'sign-out' }, 'Sign out'),
                },
            }).get(FRAME);
            expect(nav.classes()).toContain('overflow-hidden');
            expect(nav.classes()).not.toContain('overflow-y-auto');
            const children = [...nav.element.children].map((el) => el.getAttribute('data-slot'));
            expect(children).toEqual(['nav-sidebar', 'nav-sidebar-footer']);
            const rows = nav.get(COLUMN);
            expect(rows.element.tagName).toBe('NAV');
            expect(rows.classes()).toEqual(
                expect.arrayContaining(['min-h-0', 'flex-1', 'overflow-y-auto']),
            );
            expect(rows.find('[data-testid="search"]').exists()).toBe(true);
            expect(rows.findAll('[data-slot="nav-section"]')).toHaveLength(2);
            const footer = nav.get('[data-slot="nav-sidebar-footer"]');
            expect(footer.classes()).toContain('shrink-0');
            expect(footer.find('[data-testid="sign-out"]').exists()).toBe(true);
            expect(rows.find('[data-testid="sign-out"]').exists()).toBe(false);
        });

        // Fails if: the footer cannot learn that the column has narrowed to its rail.
        it('hands the footer the rail', () => {
            const seen: boolean[] = [];
            const footer = (scope: { collapsed: boolean }) => {
                seen.push(scope.collapsed);
                return h('i');
            };
            mount(NavSidebar, { props: { collapsed: true }, slots: { footer } });
            mount(NavSidebar, { props: { collapsed: false }, slots: { footer } });
            expect(seen).toEqual([true, false]);
        });

        // Fails if: the rail's first-band rule stays addressed to the column's children, which
        // the sections no longer are once a footer moves them into the scroller. Classes only:
        // jsdom cannot evaluate the selector, which is read in the browser.
        it('hides the first separator in a rail with a footer', () => {
            const nav = mount(NavSidebar, {
                props: { collapsed: true, items: MENU },
                slots: { footer: () => h('i') },
            }).get(FRAME);
            const rows = nav.get(COLUMN);
            expect(rows.classes()).toContain(
                '[&>[data-slot=nav-section]:not([data-slot=nav-section]~[data-slot=nav-section])>[data-slot=nav-section-rail-sep]]:hidden',
            );
            expect(rows.classes()).toEqual(expect.arrayContaining(['-mx-1.5', 'px-1.5']));
        });

        it('draws the footer in the drawer', async () => {
            const wrapper = mount(NavSidebar, {
                props: { drawer: true, open: true, items: MENU },
                attrs: { 'aria-label': 'Main' },
                slots: { footer: () => h('b', { 'data-testid': 'sign-out' }) },
                attachTo: document.body,
            });
            await flushPromises();
            const footer = document.querySelector(
                '[role="dialog"] [data-slot="nav-sidebar-footer"]',
            );
            expect(footer).not.toBeNull();
            expect(footer!.querySelector('[data-testid="sign-out"]')).not.toBeNull();
            wrapper.unmount();
        });

        // Fails if: a drawer's column with a footer keeps an auto height, so it grows with its rows
        // inside the dialog's scrolling body and the footer scrolls away with them. Classes only:
        // jsdom lays nothing out, so the pinning itself is read in a browser.
        it('bounds the drawer column’s height when there is a footer, and only then', async () => {
            const footered = mount(NavSidebar, {
                props: { drawer: true, open: true, items: MENU },
                attrs: { 'aria-label': 'Main' },
                slots: { footer: () => h('b') },
                attachTo: document.body,
            });
            await flushPromises();
            expect(document.querySelector(FRAME)!.classList.contains('h-full')).toBe(true);
            footered.unmount();

            const plain = mount(NavSidebar, {
                props: { drawer: true, open: true, items: MENU },
                attrs: { 'aria-label': 'Main' },
                attachTo: document.body,
            });
            await flushPromises();
            const column = document.querySelector(COLUMN)!;
            expect(column.classList.contains('h-full')).toBe(false);
            expect(column.classList.contains('min-h-full')).toBe(true);
            plain.unmount();
            const inPage = mount(NavSidebar, {
                props: { items: MENU },
                slots: { footer: () => h('b') },
            }).get(FRAME);
            expect(inPage.classes()).not.toContain('h-full');
        });

        // Fails if: the scroller starts at the column's top padding, so an outset focus ring on a
        // control in `#top` (2px and its 2px gap) is clipped by the scroller on its top side.
        it('gives a control in the top slot the room its focus ring needs', () => {
            for (const collapsed of [false, true]) {
                const rows = mount(NavSidebar, {
                    props: { items: MENU, collapsed },
                    slots: { top: () => h('i'), footer: () => h('b') },
                }).get(COLUMN);
                expect(rows.classes()).toEqual(expect.arrayContaining(['-mt-2', 'pt-2']));
            }
        });
    });

    describe('closing the drawer', () => {
        const drawer = async (props: Record<string, unknown>) => {
            const wrapper = mount(NavSidebar, {
                props: { drawer: true, open: true, items: MENU, ...props },
                attrs: { 'aria-label': 'Main' },
                attachTo: document.body,
            });
            await flushPromises();
            return wrapper;
        };
        const row = (name: string) =>
            [...document.querySelectorAll<HTMLElement>(ITEM)].find((el) =>
                el.textContent?.includes(name),
            )!;
        // Cancelled here so jsdom does not try to follow the anchor; the family reads
        // `defaultPrevented` only after the consumer's handlers, so the press below is
        // prevented by nobody until the listener on the document, which runs last.
        const press = (el: HTMLElement, init: MouseEventInit = {}) =>
            el.dispatchEvent(
                new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init }),
            );
        const stopFollowing = (event: Event) => event.preventDefault();
        beforeEach(() => document.addEventListener('click', stopFollowing));
        afterEach(() => document.removeEventListener('click', stopFollowing));

        it('closes the drawer on navigation', async () => {
            const wrapper = await drawer({ closeOnNavigate: true });
            press(row('Customers'));
            expect(wrapper.emitted('update:open')).toEqual([[false]]);
            wrapper.unmount();
        });

        it('does not close on a modified press or a new-tab target', async () => {
            const wrapper = await drawer({ closeOnNavigate: true });
            press(row('Customers'), { metaKey: true });
            press(row('Customers'), { button: 1 });
            row('Profile').setAttribute('target', '_blank');
            press(row('Profile'));
            expect(wrapper.emitted('update:open')).toBeUndefined();
            wrapper.unmount();
        });

        it('does not close on a press the consumer prevented', async () => {
            const wrapper = mount(
                defineComponent({
                    components: { NavSidebar, NavItem },
                    emits: ['open'],
                    template: `<NavSidebar drawer open close-on-navigate aria-label="Main"
                        @update:open="$emit('open', $event)">
                        <NavItem to="/jobs" @click="(e) => e.preventDefault()">Repair jobs</NavItem>
                    </NavSidebar>`,
                }),
                { attachTo: document.body },
            );
            await flushPromises();
            press(row('Repair jobs'));
            expect(wrapper.emitted('open')).toBeUndefined();
            wrapper.unmount();
        });

        // The router cancels the press it follows, so a router row cannot be told apart from a
        // vetoed one by `defaultPrevented`; it is followed, and the drawer closes.
        it('closes after a router link has followed the row', async () => {
            const RouterLink = defineComponent({
                name: 'RouterLink',
                props: { to: { type: String, required: true } },
                setup(props, { slots }) {
                    return () =>
                        h(
                            'a',
                            {
                                href: props.to,
                                onClick: (event: MouseEvent) => {
                                    if (!event.defaultPrevented) event.preventDefault();
                                },
                            },
                            slots.default?.(),
                        );
                },
            });
            const wrapper = mount(NavSidebar, {
                props: { drawer: true, open: true, items: MENU, closeOnNavigate: true },
                attrs: { 'aria-label': 'Main' },
                global: { components: { RouterLink } },
                attachTo: document.body,
            });
            await flushPromises();
            press(row('Customers'));
            expect(wrapper.emitted('update:open')).toEqual([[false]]);
            wrapper.unmount();
        });

        it('does not close without closeOnNavigate', async () => {
            const wrapper = await drawer({});
            press(row('Customers'));
            expect(wrapper.emitted('update:open')).toBeUndefined();
            wrapper.unmount();
        });

        // Fails if: a row in the page (not a drawer) asks for a close nobody is showing.
        it('asks nothing of a column in the page', () => {
            const wrapper = mount(NavSidebar, {
                props: { items: MENU, closeOnNavigate: true },
                attachTo: document.body,
            });
            press(row('Customers'));
            expect(wrapper.emitted('update:open')).toBeUndefined();
            wrapper.unmount();
        });

        describe('above a breakpoint', () => {
            /** A `matchMedia` whose one answer the test flips, telling every listener. */
            const stubMatchMedia = () => {
                const state = { matches: false };
                const listeners = new Set<() => void>();
                const matchMedia = vi.fn((media: string) => ({
                    get matches() {
                        return state.matches;
                    },
                    media,
                    addEventListener: (_type: string, listener: () => void) =>
                        listeners.add(listener),
                    removeEventListener: (_type: string, listener: () => void) =>
                        listeners.delete(listener),
                }));
                vi.stubGlobal('matchMedia', matchMedia);
                const widen = () => {
                    state.matches = true;
                    for (const listener of [...listeners]) listener();
                };
                return { matchMedia, widen, state, listening: () => listeners.size };
            };
            afterEach(() => vi.unstubAllGlobals());

            // Fails if: closeAbove is not read, or reads a breakpoint of its own.
            it('closes the drawer above the breakpoint', async () => {
                const media = stubMatchMedia();
                const wrapper = await drawer({ closeAbove: 'md' });
                expect(media.matchMedia).toHaveBeenCalledWith('(min-width: 768px)');
                media.widen();
                await flushPromises();
                expect(wrapper.emitted('update:open')).toEqual([[false]]);
                wrapper.unmount();
                expect(media.listening()).toBe(0);
            });

            it('leaves a closed drawer alone above the breakpoint', async () => {
                const media = stubMatchMedia();
                const wrapper = await drawer({ closeAbove: 'md', open: false });
                media.widen();
                await flushPromises();
                expect(wrapper.emitted('update:open')).toBeUndefined();
                wrapper.unmount();
            });

            // Fails if: a column that is not asked to close above a breakpoint asks a query.
            it("keeps today's drawer without closeAbove", async () => {
                const media = stubMatchMedia();
                const wrapper = await drawer({});
                media.widen();
                await flushPromises();
                expect(media.matchMedia).not.toHaveBeenCalled();
                expect(wrapper.emitted('update:open')).toBeUndefined();
                wrapper.unmount();
            });

            // A new target is a fresh baseline: the old target's listener is released and the
            // new one asks again from its own answer.
            it('starts a fresh baseline when closeAbove changes', async () => {
                const media = stubMatchMedia();
                const wrapper = await drawer({ closeAbove: 'xl' });
                expect(media.listening()).toBe(1);
                // The window is wide for the new target already, and nobody told the old one.
                media.state.matches = true;
                await wrapper.setProps({ closeAbove: 'md' });
                await flushPromises();
                expect(media.listening()).toBe(1);
                expect(wrapper.emitted('update:open')).toBeUndefined();
                wrapper.unmount();
                expect(media.listening()).toBe(0);
            });

            describe('focus', () => {
                const mountWith = async (hideOpener: boolean) => {
                    const media = stubMatchMedia();
                    const opener = document.createElement('button');
                    opener.textContent = 'Menu';
                    const outside = document.createElement('input');
                    document.body.append(opener, outside);
                    opener.focus();
                    const wrapper = mount(NavSidebar, {
                        props: {
                            drawer: true,
                            open: false,
                            items: MENU,
                            closeAbove: 'md' as const,
                            'onUpdate:open': (value: boolean) => wrapper.setProps({ open: value }),
                        },
                        attrs: { 'aria-label': 'Main' },
                        attachTo: document.body,
                    });
                    await wrapper.setProps({ open: true });
                    await flushPromises();
                    if (hideOpener) opener.style.display = 'none';
                    return { media, wrapper, opener, outside };
                };
                const settle = async () => {
                    await flushPromises();
                    await new Promise((resolve) => setTimeout(resolve, 30));
                };
                const cleanUp = (ctx: Awaited<ReturnType<typeof mountWith>>) => {
                    ctx.wrapper.unmount();
                    ctx.opener.remove();
                    ctx.outside.remove();
                };

                // Fails if: a drawer closed by closeAbove while focus is inside it leaves the
                // focus on body although the opener is still there to take it.
                it('returns focus to the opener when focus was inside the drawer', async () => {
                    const ctx = await mountWith(false);
                    (document.querySelector(ITEM) as HTMLElement).focus();
                    ctx.media.widen();
                    await settle();
                    expect(document.querySelector(COLUMN)).toBeNull();
                    expect(document.activeElement).toBe(ctx.opener);
                    cleanUp(ctx);
                });

                // The consumer who hides the opener at the breakpoint places the focus itself.
                it('leaves focus to the browser when the opener is hidden', async () => {
                    const ctx = await mountWith(true);
                    (document.querySelector(ITEM) as HTMLElement).focus();
                    ctx.media.widen();
                    await settle();
                    expect(document.activeElement).toBe(document.body);
                    cleanUp(ctx);
                });

                // Fails if: closing moves focus that was never in the drawer.
                it('moves nothing when focus was outside the drawer', async () => {
                    const ctx = await mountWith(false);
                    (document.activeElement as HTMLElement).blur();
                    expect(document.activeElement).toBe(document.body);
                    ctx.media.widen();
                    await settle();
                    expect(document.activeElement).toBe(document.body);
                    cleanUp(ctx);
                });
            });

            it('asks nothing of a column in the page', async () => {
                const media = stubMatchMedia();
                const wrapper = mount(NavSidebar, { props: { items: MENU, closeAbove: 'md' } });
                media.widen();
                await flushPromises();
                expect(media.matchMedia).not.toHaveBeenCalled();
                expect(wrapper.emitted('update:open')).toBeUndefined();
                wrapper.unmount();
            });
        });
    });

    // Fails if: NavSidebar.vue's or NavNodes.ts's own source carries a colour utility, inline or
    // inside an arbitrary variant. Every colour of this family lives in navClasses. Pattern copied
    // from NavSection.test.ts, where it was verified against thirteen forms a colour can arrive in.
    // Comments are stripped first; the source is read as written, not as rendered.
    // The pattern is deliberately over-broad ("a false hit is the safe side"), and NavGroup's
    // chevron svg carries two geometry attributes it matches. They name no colour; they are pinned
    // here by value so a third hit, or a changed one, is still red.
    const SVG_GEOMETRY: Record<string, string[]> = {
        'NavGroup.vue': ['stroke-width="2.5"'],
    };
    it('carries no colour utility in its own source', () => {
        const dir = dirname(fileURLToPath(import.meta.url));
        for (const file of ['NavSidebar.vue', 'NavNodes.ts', 'NavItem.vue', 'NavGroup.vue']) {
            const source = readFileSync(join(dir, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
            const hits =
                source.match(
                    /(?<![\w-])(?:bg|text|border|ring|fill|stroke|outline|divide|decoration|accent|caret|placeholder|shadow|from|via|to)-[\w[#(]\S*/g,
                ) ?? [];
            expect({ file, hits }).toEqual({ file, hits: SVG_GEOMETRY[file] ?? [] });
        }
    });
});
