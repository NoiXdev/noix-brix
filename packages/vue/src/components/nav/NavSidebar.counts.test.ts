import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import NavItem from './NavItem.vue';
import NavSection from './NavSection.vue';
import NavSidebar from './NavSidebar.vue';
import type { NavNode } from './navNode';

const Icon = defineComponent({ render: () => h('svg', { 'data-testid': 'icon' }) });

const PLAIN: NavNode[] = [
    { label: 'Today', to: '/today', icon: Icon },
    {
        section: 'Shelf',
        children: [
            { label: 'Parts', to: '/parts', icon: Icon },
            { label: 'Price list', icon: Icon },
        ],
    },
];

afterEach(() => {
    document.body.innerHTML = '';
});

describe('NavSidebar without the new props', () => {
    // Fails if: a column, a rail or a drawer that passes no count and no brand draws anything
    // other than it did before counts existed.
    it('keeps today’s rows without counts', () => {
        const column = mount(NavSidebar, { props: { items: PLAIN, current: '/today' } });
        expect(column.html()).toMatchInlineSnapshot(`
          "<nav data-slot="nav-sidebar" class="flex w-54 shrink-0 flex-col gap-px overflow-y-auto border-e border-sidebar-border bg-sidebar px-2 pt-2 pb-3"><a href="/today" data-slot="nav-item" aria-current="page" class="relative flex w-full min-w-0 items-center gap-[9px] rounded-md px-2 no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px] cursor-pointer bg-sidebar-accent text-primary-on-wash font-[650] before:absolute before:-start-2 before:inset-y-1.5 before:w-[3px] before:rounded-e-[3px] before:bg-accent-base before:content-[&quot;&quot;]"><span data-slot="nav-icon" class="inline-flex size-[15px] shrink-0 items-center justify-center [&amp;&gt;svg]:size-[15px] opacity-100"><svg data-testid="icon"></svg></span><span class="min-w-0 flex-1 truncate text-start">Today</span></a>
            <div data-slot="nav-section" class="grid shrink-0 grid-cols-[minmax(0,1fr)] gap-px">
              <div data-slot="nav-section-header" class="flex items-center gap-1.5 px-2 pt-[11px] pb-1">
                <!--v-if--><span data-slot="nav-section-title" class="min-w-0 truncate text-[9.5px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">Shelf</span>
              </div><a href="/parts" data-slot="nav-item" class="relative flex w-full min-w-0 items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px] cursor-pointer"><span data-slot="nav-icon" class="inline-flex size-[15px] shrink-0 items-center justify-center [&amp;&gt;svg]:size-[15px] opacity-[0.72]"><svg data-testid="icon"></svg></span><span class="min-w-0 flex-1 truncate text-start">Parts</span></a>
              <div data-slot="nav-item" class="relative flex w-full min-w-0 cursor-default items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px]"><span data-slot="nav-icon" class="inline-flex size-[15px] shrink-0 items-center justify-center [&amp;&gt;svg]:size-[15px] opacity-[0.72]"><svg data-testid="icon"></svg></span><span class="min-w-0 flex-1 truncate text-start">Price list</span></div>
            </div>
            <!--v-if-->
          </nav>"
        `);
        const rail = mount(NavSidebar, { props: { items: PLAIN, collapsed: true } });
        expect(rail.html()).toMatchInlineSnapshot(`
          "<nav data-slot="nav-sidebar" data-rail="" class="flex shrink-0 flex-col gap-px overflow-y-auto border-e border-sidebar-border bg-sidebar pt-2 pb-3 w-14 items-center px-1.5 [&amp;&gt;[data-slot=nav-section]:not([data-slot=nav-section]~[data-slot=nav-section])&gt;[data-slot=nav-section-rail-sep]]:hidden"><a href="/today" data-slot="nav-item" aria-label="Today" title="Today" class="relative flex min-w-0 items-center gap-[9px] rounded-md font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring text-[13px] cursor-pointer h-[34px] w-[38px] justify-center px-0 before:-start-1.5"><span data-slot="nav-icon" class="inline-flex shrink-0 items-center justify-center opacity-[0.72] size-4 [&amp;&gt;svg]:size-4"><svg data-testid="icon"></svg></span>
              <!--v-if-->
            </a>
            <div data-slot="nav-section" class="grid shrink-0 grid-cols-[minmax(0,1fr)] gap-px">
              <div data-slot="nav-section-rail-sep" aria-hidden="true" class="my-1.5 h-px w-[22px] flex-none justify-self-center bg-sidebar-border"></div><span class="sr-only">Shelf</span><a href="/parts" data-slot="nav-item" aria-label="Parts" title="Parts" class="relative flex min-w-0 items-center gap-[9px] rounded-md font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring text-[13px] cursor-pointer h-[34px] w-[38px] justify-center px-0 before:-start-1.5"><span data-slot="nav-icon" class="inline-flex shrink-0 items-center justify-center opacity-[0.72] size-4 [&amp;&gt;svg]:size-4"><svg data-testid="icon"></svg></span>
                <!--v-if-->
              </a>
              <div data-slot="nav-item" title="Price list" class="relative flex min-w-0 cursor-default items-center gap-[9px] rounded-md font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring text-[13px] h-[34px] w-[38px] justify-center px-0 before:-start-1.5"><span data-slot="nav-icon" class="inline-flex shrink-0 items-center justify-center opacity-[0.72] size-4 [&amp;&gt;svg]:size-4"><svg data-testid="icon"></svg></span><span class="sr-only">Price list</span></div>
            </div>
            <!--v-if-->
          </nav>"
        `);
    });

    it('keeps today’s drawer without brand', async () => {
        const wrapper = mount(NavSidebar, {
            props: { drawer: true, open: true, items: PLAIN },
            attrs: { 'aria-label': 'Main' },
            attachTo: document.body,
        });
        await flushPromises();
        const panel = document.querySelector<HTMLElement>('[role="dialog"]')!;
        expect(panel.className).toMatchInlineSnapshot(
            `"fixed z-50 bg-popover text-popover-foreground ring-foreground/10 shadow-xl ring-1 focus:outline-none inset-y-0 start-0 max-h-none rounded-none starting:-translate-x-full rtl:starting:translate-x-full transition-transform duration-200 ease-out motion-reduce:transition-none grid grid-rows-[minmax(0,1fr)_auto] max-w-[85vw] w-54 gap-0 p-0"`,
        );
        expect(panel.querySelector('[data-slot="nav-sidebar"]')!.outerHTML).toMatchInlineSnapshot(
            `"<nav aria-label="Main" data-slot="nav-sidebar" class="flex shrink-0 flex-col gap-px overflow-y-auto border-e border-sidebar-border bg-sidebar px-2 pt-2 pb-3 min-h-full w-full max-w-full"><a href="/today" data-slot="nav-item" class="relative flex w-full min-w-0 items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px] cursor-pointer"><span data-slot="nav-icon" class="inline-flex size-[15px] shrink-0 items-center justify-center [&amp;&gt;svg]:size-[15px] opacity-[0.72]"><svg data-testid="icon"></svg></span><span class="min-w-0 flex-1 truncate text-start">Today</span></a><div data-slot="nav-section" class="grid shrink-0 grid-cols-[minmax(0,1fr)] gap-px"><div data-slot="nav-section-header" class="flex items-center gap-1.5 px-2 pt-[11px] pb-1"><!--v-if--><span data-slot="nav-section-title" class="min-w-0 truncate text-[9.5px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">Shelf</span></div><a href="/parts" data-slot="nav-item" class="relative flex w-full min-w-0 items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px] cursor-pointer"><span data-slot="nav-icon" class="inline-flex size-[15px] shrink-0 items-center justify-center [&amp;&gt;svg]:size-[15px] opacity-[0.72]"><svg data-testid="icon"></svg></span><span class="min-w-0 flex-1 truncate text-start">Parts</span></a><div data-slot="nav-item" class="relative flex w-full min-w-0 cursor-default items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px]"><span data-slot="nav-icon" class="inline-flex size-[15px] shrink-0 items-center justify-center [&amp;&gt;svg]:size-[15px] opacity-[0.72]"><svg data-testid="icon"></svg></span><span class="min-w-0 flex-1 truncate text-start">Price list</span></div></div><!--v-if--></nav>"`,
        );
        wrapper.unmount();
    });

    it('keeps a markup row without a count', () => {
        const wrapper = mount(NavSidebar, {
            slots: {
                default: () =>
                    h(NavSection, { title: 'Bench' }, () => [
                        h(NavItem, { to: '/jobs', current: true }, () => 'Jobs'),
                        h(NavItem, null, () => 'Notes'),
                    ]),
            },
        });
        expect(wrapper.html()).toMatchInlineSnapshot(`
          "<nav data-slot="nav-sidebar" class="flex w-54 shrink-0 flex-col gap-px overflow-y-auto border-e border-sidebar-border bg-sidebar px-2 pt-2 pb-3">
            <div data-slot="nav-section" class="grid shrink-0 grid-cols-[minmax(0,1fr)] gap-px">
              <div data-slot="nav-section-header" class="flex items-center gap-1.5 px-2 pt-[11px] pb-1">
                <!--v-if--><span data-slot="nav-section-title" class="min-w-0 truncate text-[9.5px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">Bench</span>
              </div><a href="/jobs" data-slot="nav-item" aria-current="page" class="relative flex w-full min-w-0 items-center gap-[9px] rounded-md px-2 no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px] cursor-pointer bg-sidebar-accent text-primary-on-wash font-[650] before:absolute before:-start-2 before:inset-y-1.5 before:w-[3px] before:rounded-e-[3px] before:bg-accent-base before:content-[&quot;&quot;]">
                <!--v-if--><span class="min-w-0 flex-1 truncate text-start">Jobs</span>
              </a>
              <div data-slot="nav-item" class="relative flex w-full min-w-0 cursor-default items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px]">
                <!--v-if--><span class="min-w-0 flex-1 truncate text-start">Notes</span>
              </div>
            </div>
            <!--v-if-->
          </nav>"
        `);
    });
});

const COUNTED: NavNode[] = [
    { label: 'Today', to: '/today', icon: Icon },
    { label: 'Jobs', to: '/jobs', icon: Icon, count: 12 },
    { label: 'Messages', to: '/messages', icon: Icon, count: 3, countTone: 'danger' },
    {
        section: 'Shelf',
        children: [
            {
                label: 'Parts',
                to: '/parts',
                icon: Icon,
                count: 120,
                countTone: 'danger',
                countLabel: '120 to reorder',
            },
            { label: 'Price list', to: '/prices', icon: Icon, count: 0 },
            { label: 'Opening hours', to: '/hours', icon: Icon, count: Number.NaN },
        ],
    },
];

const row = (wrapper: ReturnType<typeof mount>, name: string) =>
    wrapper.findAll('[data-slot="nav-item"]').find((item) => item.text().includes(name))!;

describe('NavSidebar counts', () => {
    // Fails if: a count is not drawn at the row's end, or takes a tone that is not its own.
    it('draws a neutral and a danger count', () => {
        const wrapper = mount(NavSidebar, { props: { items: COUNTED } });
        const jobs = row(wrapper, 'Jobs').get('[aria-hidden="true"]');
        expect(jobs.text()).toBe('12');
        expect(jobs.classes()).toEqual(
            expect.arrayContaining(['bg-muted', 'text-foreground', 'rounded-full', 'ms-auto']),
        );
        const messages = row(wrapper, 'Messages').get('[aria-hidden="true"]');
        expect(messages.classes()).toEqual(
            expect.arrayContaining(['bg-destructive', 'text-destructive-foreground']),
        );
    });

    // Fails if: the cap is applied to what a screen reader hears, so 120 is read as "99+".
    it('reads a capped count in full', () => {
        const wrapper = mount(NavSidebar, { props: { items: COUNTED, countCap: 99 } });
        const parts = row(wrapper, 'Parts');
        expect(parts.get('[aria-hidden="true"]').text()).toBe('99+');
        expect(parts.get('.sr-only').text()).toBe('120 to reorder');
        const jobs = row(wrapper, 'Jobs');
        expect(jobs.get('.sr-only').text()).toBe('12');
    });

    // Fails if: a zero or NaN count draws an empty pill or a stray hidden word.
    it('draws nothing for zero or NaN', () => {
        const wrapper = mount(NavSidebar, { props: { items: COUNTED } });
        for (const name of ['Price list', 'Opening hours']) {
            const item = row(wrapper, name);
            expect(item.find('[aria-hidden="true"]').exists()).toBe(false);
            expect(item.find('.sr-only').exists()).toBe(false);
        }
    });

    // Fails if: the rail draws a pill it has no room for, or a number above nine.
    it('draws a number up to nine and a dot above nine in the rail', () => {
        const wrapper = mount(NavSidebar, { props: { items: COUNTED, collapsed: true } });
        const item = (label: string) =>
            wrapper.get(`[data-slot="nav-item"][title="${label}"]`).get('[aria-hidden="true"]');
        expect(item('Messages').text()).toBe('3');
        expect(item('Messages').classes()).toEqual(
            expect.arrayContaining([
                'bg-destructive',
                'text-destructive-foreground',
                'ring-sidebar',
            ]),
        );
        expect(item('Parts').text()).toBe('');
        expect(item('Parts').classes()).toEqual(
            expect.arrayContaining(['size-2', 'bg-destructive', 'ring-sidebar']),
        );
        expect(item('Jobs').text()).toBe('');
        expect(item('Jobs').classes()).toContain('bg-muted-foreground');
    });

    // Fails if: a rail row's name drops the count, which the rail draws only as a mark.
    it("puts the count in a rail row's name", () => {
        const wrapper = mount(NavSidebar, { props: { items: COUNTED, collapsed: true } });
        expect(wrapper.get('[title="Parts"]').attributes('aria-label')).toBe(
            'Parts, 120 to reorder',
        );
        expect(wrapper.get('[title="Messages"]').attributes('aria-label')).toBe('Messages, 3');
        expect(wrapper.get('[title="Today"]').attributes('aria-label')).toBe('Today');
    });

    // Fails if: the column cannot say what waits in it, from either door.
    it('reports what is waiting', async () => {
        const objects = mount(NavSidebar, {
            props: { items: [{ label: 'Jobs', to: '/jobs', count: 12 }, ...COUNTED.slice(2)] },
        });
        expect(objects.emitted('update:waiting')).toEqual([[135]]);
        const markup = mount(
            defineComponent({
                components: { NavSidebar, NavItem },
                props: { extra: { type: Number, default: 3 } },
                emits: ['waiting'],
                template: `<NavSidebar @update:waiting="(n) => $emit('waiting', n)">
                    <NavItem to="/jobs" :count="12">Jobs</NavItem>
                    <NavItem to="/messages" :count="extra" count-tone="danger">Messages</NavItem>
                    <NavItem to="/today">Today</NavItem>
                </NavSidebar>`,
            }),
        );
        await flushPromises();
        expect(markup.emitted('waiting')).toEqual([[15]]);
        await markup.setProps({ extra: 5 });
        await flushPromises();
        expect(markup.emitted('waiting')).toEqual([[15], [17]]);
    });

    // Fails if: a shut markup drawer reports a 0 it cannot know.
    it('says nothing from a shut markup drawer', async () => {
        const wrapper = mount(NavSidebar, {
            props: { drawer: true, open: false },
            slots: { default: () => h(NavItem, { to: '/jobs', count: 4 }, () => 'Jobs') },
            attachTo: document.body,
        });
        await flushPromises();
        expect(wrapper.emitted('update:waiting')).toBeUndefined();
        wrapper.unmount();
    });
});

describe('NavSidebar, the complete drawer', () => {
    const brand = () => h('span', { 'data-testid': 'brand' }, 'Spoke & Chain');

    // Fails if: the brand's close button is not the first thing focused, or does not close.
    it('focuses the close button of a complete drawer', async () => {
        const wrapper = mount(NavSidebar, {
            props: { drawer: true, open: true, items: PLAIN },
            attrs: { 'aria-label': 'Main' },
            slots: { brand },
            attachTo: document.body,
        });
        await flushPromises();
        const close = document.querySelector<HTMLButtonElement>(
            '[data-slot="nav-sidebar-head"] button',
        )!;
        expect(close.getAttribute('aria-label')).toBe('Close menu');
        expect(close.getAttribute('type')).toBe('button');
        expect(document.activeElement).toBe(close);
        expect(
            document.querySelector('[data-slot="nav-sidebar-head"] [data-testid="brand"]'),
        ).not.toBeNull();
        close.click();
        expect(wrapper.emitted('update:open')).toEqual([[false]]);
        wrapper.unmount();
    });

    // Fails if: the complete drawer keeps the column's narrow width, or every drawer widens.
    it('widens only a drawer with a brand', async () => {
        const wrapper = mount(NavSidebar, {
            props: { drawer: true, open: true, items: PLAIN },
            attrs: { 'aria-label': 'Main' },
            slots: { brand },
            attachTo: document.body,
        });
        await flushPromises();
        const classes = document.querySelector('[role="dialog"]')!.className.split(/\s+/);
        expect(classes).toEqual(expect.arrayContaining(['w-[min(85vw,288px)]', 'max-w-none']));
        expect(classes).not.toContain('w-54');
        expect(classes).not.toContain('max-w-[85vw]');
        wrapper.unmount();
    });

    // Fails if: the header or the footer is drawn inside the navigation landmark.
    it('puts the header and the footer beside the nav, not in it', async () => {
        const wrapper = mount(NavSidebar, {
            props: { drawer: true, open: true, items: PLAIN },
            attrs: { 'aria-label': 'Main' },
            slots: { brand, footer: () => h('b', { 'data-testid': 'footer' }) },
            attachTo: document.body,
        });
        await flushPromises();
        const column = document.querySelector('[data-slot="nav-sidebar-column"]')!;
        const children = [...column.children].map((child) => child.getAttribute('data-slot'));
        expect(children).toEqual(['nav-sidebar-head', 'nav-sidebar', 'nav-sidebar-footer']);
        expect(column.querySelector('nav')!.getAttribute('aria-label')).toBe('Main');
        wrapper.unmount();
    });

    // Fails if: a brand given to a column in the page draws a drawer's header there.
    it('draws no header outside a drawer', () => {
        const wrapper = mount(NavSidebar, { props: { items: PLAIN }, slots: { brand } });
        expect(wrapper.find('[data-testid="brand"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="nav-sidebar-column"]').exists()).toBe(false);
    });
});
