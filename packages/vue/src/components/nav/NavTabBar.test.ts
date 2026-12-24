import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import FrameSidebar from '../frames/FrameSidebar.vue';
import NavTabBar from './NavTabBar.vue';
import type { NavNode } from './navNode';

const Glyph = defineComponent({ render: () => h('svg', { 'data-glyph': '' }) });

const BAR: NavNode[] = [
    { label: 'Bench', to: '/bench', icon: Glyph, count: 12 },
    { label: 'Parts', to: '/parts', icon: Glyph },
    { label: 'Bookings', to: '/bookings', icon: Glyph, count: 3, countTone: 'danger' },
    { label: 'Customers', to: '/customers', icon: Glyph },
];
const MORE: NavNode[] = [
    {
        section: 'Workshop',
        children: [
            { label: 'Vans', to: '/vans' },
            { label: 'Invoices', to: '/invoices', count: 5 },
        ],
    },
    { section: 'Account', children: [{ label: 'Settings', to: '/settings' }] },
];

const TAB = '[data-slot="nav-tab"]';
const MORE_ENTRY = '[data-slot="nav-tab-more"]';
const SHEET = '[data-slot="nav-tab-sheet"]';

function bar(props: Record<string, unknown> = {}, options: Record<string, unknown> = {}) {
    return mount(NavTabBar, {
        props: { label: 'Workshop', items: BAR, ...props },
        attachTo: document.body,
        ...options,
    });
}

function description(element: Element): string {
    return (element.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .filter(Boolean)
        .map((id) => document.getElementById(id)?.textContent?.trim() ?? `#${id}`)
        .join(' ');
}

afterEach(() => {
    document.body.innerHTML = '';
});

describe('NavTabBar', () => {
    // Fails if: the bar is a tab list (its entries go to pages, they switch no panel) or its
    // landmark has no name.
    it('is a named navigation landmark holding a list of links', () => {
        const wrapper = bar();
        const nav = wrapper.get('nav');
        expect(nav.attributes('aria-label')).toBe('Workshop');
        expect(nav.attributes('data-slot')).toBe('nav-tab-bar');
        expect(wrapper.find('[role="tablist"]').exists()).toBe(false);
        const tabs = wrapper.findAll(TAB);
        expect(tabs.map((tab) => tab.element.tagName)).toEqual(['A', 'A', 'A', 'A']);
        expect(tabs.map((tab) => tab.attributes('href'))).toEqual([
            '/bench',
            '/parts',
            '/bookings',
            '/customers',
        ]);
        expect(wrapper.findAll('li')).toHaveLength(4);
    });

    // Fails if: the current mark is the pill alone (1.04 against the bar), or lands on a second
    // entry.
    it('marks the current entry with aria-current, the ink, the pill and the bar', () => {
        const wrapper = bar({ current: '/parts' });
        const [bench, parts] = wrapper.findAll(TAB);
        expect(parts!.attributes('aria-current')).toBe('page');
        expect(parts!.classes()).toEqual(
            expect.arrayContaining([
                'text-primary-on-wash',
                'before:bg-accent-base',
                'before:h-[3px]',
            ]),
        );
        expect(parts!.get('[data-slot="nav-tab-pill"]').classes()).toContain('bg-sidebar-accent');
        expect(bench!.attributes('aria-current')).toBeUndefined();
        expect(bench!.classes()).not.toContain('text-primary-on-wash');
        const restPill = bench!.get('[data-slot="nav-tab-pill"]');
        expect(restPill.classes()).toContain('[&>svg]:opacity-[0.72]');
        expect(restPill.classes()).not.toContain('bg-sidebar-accent');
        expect(wrapper.findAll('[aria-current="page"]')).toHaveLength(1);
    });

    // Fails if: the counts are read as the capped text, or the number is the only name.
    it('draws the column count at the glyph and says it through a hidden span', () => {
        const wrapper = bar({
            items: [
                { label: 'Bench', to: '/bench', count: 120 },
                { label: 'Bookings', to: '/bookings', count: 3, countTone: 'danger' },
                { label: 'Parts', to: '/parts', count: 4, countLabel: '4 on order' },
            ],
            countCap: 99,
        });
        const [bench, bookings, parts] = wrapper.findAll(TAB);
        const pill = bench!.get('[data-slot="nav-tab-count"]');
        expect(pill.attributes('aria-hidden')).toBe('true');
        expect(pill.text()).toBe('99+');
        expect(pill.classes()).toEqual(
            expect.arrayContaining(['bg-muted', 'text-foreground', 'ring-sidebar', 'absolute']),
        );
        expect(bench!.get('.sr-only').text()).toBe('120');
        expect(bookings!.get('[data-slot="nav-tab-count"]').classes()).toEqual(
            expect.arrayContaining(['bg-destructive', 'text-destructive-foreground']),
        );
        expect(parts!.get('.sr-only').text()).toBe('4 on order');
    });

    it('draws no More entry without more', () => {
        expect(bar().find(MORE_ENTRY).exists()).toBe(false);
        expect(bar({ more: [] }).find(MORE_ENTRY).exists()).toBe(false);
    });

    // Fails if: More is not announced as opening a dialog, or what waits in the sheet is unsaid.
    it('draws More as a dialog button described by what waits in its sheet', () => {
        const wrapper = bar({ more: MORE });
        const more = wrapper.get(MORE_ENTRY);
        expect(more.element.tagName).toBe('BUTTON');
        expect(more.attributes('type')).toBe('button');
        expect(more.attributes('aria-haspopup')).toBe('dialog');
        expect(more.attributes('aria-expanded')).toBe('false');
        expect(more.text()).toContain('More');
        expect(description(more.element)).toBe('5 waiting');
        const dot = more.get('[data-slot="nav-tab-more-dot"]');
        expect(dot.attributes('aria-hidden')).toBe('true');
        expect(dot.classes()).toEqual(expect.arrayContaining(['bg-muted-foreground', 'size-2']));
    });

    it('draws More’s dot in the danger tone when any count in the sheet is', () => {
        const more: NavNode[] = [
            { label: 'Vans', to: '/vans', count: 2 },
            { label: 'Recalls', to: '/recalls', count: 1, countTone: 'danger' },
        ];
        const dot = bar({ more }).get('[data-slot="nav-tab-more-dot"]');
        expect(dot.classes()).toContain('bg-destructive');
    });

    it('draws no dot and no description when the sheet holds no count', () => {
        const more = bar({ more: [{ label: 'Vans', to: '/vans' }] }).get(MORE_ENTRY);
        expect(more.attributes('aria-describedby')).toBeUndefined();
        expect(more.find('[data-slot="nav-tab-more-dot"]').exists()).toBe(false);
    });

    // Fails if: the bar and the sheet are matched apart, so a prefix match marks two places.
    it('marks More when the current page is in its sheet, and no bar entry beside it', () => {
        const wrapper = bar({ more: MORE, current: '/invoices/1042', match: 'prefix' });
        const more = wrapper.get(MORE_ENTRY);
        expect(more.attributes('data-current')).toBe('');
        expect(more.classes()).toContain('text-primary-on-wash');
        expect(wrapper.find(`${TAB}[aria-current]`).exists()).toBe(false);
    });

    // Fails if: an entry without a destination is a dead anchor, or tells nobody it was pressed.
    it('draws an entry without to as a button that emits select', async () => {
        const node: NavNode = { label: 'Scan', icon: Glyph };
        const wrapper = bar({ items: [...BAR.slice(0, 2), node] });
        const scan = wrapper.findAll(TAB)[2]!;
        expect(scan.element.tagName).toBe('BUTTON');
        expect(scan.attributes('type')).toBe('button');
        await scan.trigger('click');
        expect(wrapper.emitted('select')).toEqual([[node]]);
    });

    it('does not draw a section or a group in the bar', () => {
        const wrapper = bar({
            items: [
                ...BAR.slice(0, 2),
                { label: 'Stock', children: [{ label: 'Bins', to: '/b' }] },
            ],
        });
        expect(wrapper.findAll(TAB)).toHaveLength(2);
    });

    // Fails if: hideFrom writes a class built from pieces, or null still hides the bar.
    it('hides the bar from md by default, from lg, or at no breakpoint', () => {
        expect(bar().get('nav').classes()).toContain('md:hidden');
        const lg = bar({ hideFrom: 'lg' }).get('nav').classes();
        expect(lg).toContain('lg:hidden');
        expect(lg).not.toContain('md:hidden');
        const never = bar({ hideFrom: null }).get('nav').classes();
        expect(never.filter((name) => name.endsWith(':hidden'))).toEqual([]);
    });

    // Fails if: a bar outside a frame sits in the flow at the end of the page, or a bar in the
    // frame's slot lies over the content region.
    it('is fixed at the foot of the viewport outside a frame and in the flow inside one', () => {
        const outside = bar().get('nav').classes();
        expect(outside).toEqual(expect.arrayContaining(['fixed', 'bottom-0', 'inset-x-0', 'z-30']));
        expect(outside).toEqual(
            expect.arrayContaining([
                'h-[calc(var(--brix-nav-tab-bar-height,3.5rem)+env(safe-area-inset-bottom))]',
                'pb-[env(safe-area-inset-bottom)]',
                'bg-sidebar',
                'border-sidebar-border',
            ]),
        );
        for (const barOver of ['frame', 'content'] as const) {
            const frame = mount(FrameSidebar, {
                props: { barOver },
                slots: {
                    default: () => h('p', 'Twelve jobs waiting.'),
                    footer: () => h('small', 'Spoke and Chain'),
                    'tab-bar': () => h(NavTabBar, { label: 'Workshop', items: BAR }),
                },
            });
            const region = frame.get('[data-slot="frame-tab-bar"]');
            expect(region.classes()).toEqual(['shrink-0']);
            expect(region.element.parentElement!.lastElementChild).toBe(region.element);
            expect(region.element.previousElementSibling!.getAttribute('data-slot')).toBe(
                'frame-footer',
            );
            const inside = region.get('nav').classes();
            expect(inside).not.toContain('fixed');
            expect(inside).toContain('md:hidden');
        }
    });

    it('sticks the frame’s tab bar row to the foot in document scroll', () => {
        const frame = mount(FrameSidebar, {
            props: { scroll: 'document' },
            slots: { 'tab-bar': () => h(NavTabBar, { label: 'Workshop', items: BAR }) },
        });
        expect(frame.get('[data-slot="frame-tab-bar"]').classes()).toEqual(
            expect.arrayContaining(['sticky', 'bottom-0', 'z-30']),
        );
    });

    it('draws no tab bar row without the slot', () => {
        const frame = mount(FrameSidebar, { slots: { default: () => h('p', 'Bench') } });
        expect(frame.find('[data-slot="frame-tab-bar"]').exists()).toBe(false);
    });

    describe('the sheet', () => {
        // Cancelled here so jsdom does not try to follow an anchor; the family reads
        // `defaultPrevented` only after its own handlers.
        const stopFollowing = (event: Event) => event.preventDefault();
        beforeEach(() => document.addEventListener('click', stopFollowing));
        afterEach(() => document.removeEventListener('click', stopFollowing));

        async function opened(props: Record<string, unknown> = {}, slots = {}) {
            const wrapper = bar({ more: MORE, ...props }, { slots });
            const more = wrapper.get(MORE_ENTRY);
            (more.element as HTMLElement).focus();
            await more.trigger('click');
            await flushPromises();
            return wrapper;
        }
        const sheet = () => document.querySelector<HTMLElement>(SHEET);

        // Fails if: the sheet is the popover ground, unnamed, or draws its own close button.
        it('opens the rest of the navigation in a named sheet on the column’s ground', async () => {
            const wrapper = await opened();
            expect(wrapper.get(MORE_ENTRY).attributes('aria-expanded')).toBe('true');
            const panel = sheet()!;
            expect(panel.getAttribute('role')).toBe('dialog');
            expect(panel.getAttribute('aria-label')).toBe('More');
            expect(panel.className).toContain('bg-sidebar');
            expect(panel.querySelector('[data-testid="dialog-close"]')).toBeNull();
            const column = panel.querySelector('[data-slot="nav-sidebar"]')!;
            expect(column.getAttribute('aria-label')).toBe('More');
            expect(column.className).toContain('[&_[data-slot=nav-item]]:min-h-11');
            expect(column.className).not.toContain('w-54');
            expect(
                [...panel.querySelectorAll('[data-slot="nav-item"]')].map((row) => row.textContent),
            ).toEqual(['Vans', 'Invoices55', 'Settings']);
        });

        it('marks the current row in the sheet', async () => {
            await opened({ current: '/vans' });
            const current = sheet()!.querySelector('[aria-current="page"]')!;
            expect(current.textContent).toBe('Vans');
        });

        // Fails if: a followed row leaves the sheet open over the page it opened, or the focus is
        // lost instead of returning to More.
        it('closes on a followed row and gives the focus back to More', async () => {
            const wrapper = await opened();
            const row = [...sheet()!.querySelectorAll<HTMLElement>('[data-slot="nav-item"]')].find(
                (el) => el.textContent === 'Vans',
            )!;
            row.dispatchEvent(
                new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
            );
            await flushPromises();
            await nextTick();
            expect(wrapper.get(MORE_ENTRY).attributes('aria-expanded')).toBe('false');
            await flushPromises();
            expect(document.activeElement).toBe(wrapper.get(MORE_ENTRY).element);
        });

        it('does not close on a modified press', async () => {
            const wrapper = await opened();
            const row = sheet()!.querySelector<HTMLElement>('[data-slot="nav-item"]')!;
            row.dispatchEvent(
                new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true }),
            );
            await flushPromises();
            expect(wrapper.get(MORE_ENTRY).attributes('aria-expanded')).toBe('true');
        });

        it('closes on Escape', async () => {
            const wrapper = await opened();
            sheet()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            await flushPromises();
            expect(wrapper.get(MORE_ENTRY).attributes('aria-expanded')).toBe('false');
        });

        it('pins the sheet footer below the rows', async () => {
            await opened({}, { 'sheet-footer': () => h('b', 'Mara Linden') });
            const footer = sheet()!.querySelector('[data-slot="nav-sidebar-footer"]')!;
            expect(footer.textContent).toBe('Mara Linden');
            expect(sheet()!.querySelector('[data-slot="nav-sidebar-column"]')!.className).toContain(
                'h-full',
            );
        });
    });
});
