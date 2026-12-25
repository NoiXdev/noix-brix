import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Comment, defineComponent, h } from 'vue';
import PageHeader from './PageHeader.vue';

enableAutoUnmount(afterEach);
afterEach(() => vi.restoreAllMocks());

const badges = () => [h('span', { 'data-testid': 'badge' }, 'On the bench')];

describe('PageHeader', () => {
    it('renders a real h1 by default', () => {
        const wrapper = mount(PageHeader, { props: { title: '#1042 Brake service' } });
        const heading = wrapper.get('h1');
        expect(heading.text()).toBe('#1042 Brake service');
        expect(heading.classes()).toEqual(
            expect.arrayContaining([
                'sm:text-[22px]',
                'font-heading',
                'font-bold',
                'text-foreground',
            ]),
        );
    });

    it('renders the level it is given', () => {
        const wrapper = mount(PageHeader, { props: { title: 'Brake service', titleAs: 'h2' } });
        expect(wrapper.find('h1').exists()).toBe(false);
        expect(wrapper.get('h2').text()).toBe('Brake service');
    });

    it('takes a title slot in place of the title', () => {
        const wrapper = mount(PageHeader, {
            slots: { title: () => [h('span', '#1042'), ' Brake service'] },
        });
        expect(wrapper.get('h1').text()).toBe('#1042 Brake service');
    });

    it('keeps the badges out of the heading', () => {
        const wrapper = mount(PageHeader, {
            props: { title: '#1042 Brake service' },
            slots: { badges },
        });
        const heading = wrapper.get('h1');
        expect(heading.element.textContent).toBe('#1042 Brake service');
        const badge = wrapper.get('[data-testid="badge"]');
        expect(heading.element.contains(badge.element)).toBe(false);
        expect(heading.element.parentElement).toBe(badge.element.parentElement);
    });

    it('draws a leading slot before the title block, outside the heading', () => {
        const wrapper = mount(PageHeader, {
            props: { title: 'Mara Linden', backTo: '/customers', backLabel: 'Customers' },
            slots: {
                leading: () => h('span', { 'data-testid': 'disc', 'aria-hidden': 'true' }, 'ML'),
                badges,
            },
        });
        const disc = wrapper.get('[data-testid="disc"]');
        const heading = wrapper.get('h1');
        expect(heading.element.contains(disc.element)).toBe(false);
        expect(heading.text()).toBe('Mara Linden');
        const slot = wrapper.get('[data-slot="page-header-leading"]');
        const row = slot.element.parentElement!;
        expect(row.className).toContain('items-center');
        expect(row.children[0]).toBe(slot.element);
        expect(row.contains(wrapper.get('[data-testid="badge"]').element)).toBe(true);
        expect(row.contains(wrapper.get('[data-slot="page-header-back"]').element)).toBe(false);
    });

    it('draws no leading wrapper without the slot', () => {
        const wrapper = mount(PageHeader, { props: { title: 'Mara Linden' } });
        expect(wrapper.find('[data-slot="page-header-leading"]').exists()).toBe(false);
        const identity = wrapper.get('[data-slot="page-identity"]').element;
        expect(identity.firstElementChild!.className).toContain('flex-wrap');
    });

    it('pins the identity markup without the slot', () => {
        const wrapper = mount(PageHeader, {
            props: {
                title: 'Mara Linden',
                backTo: '/customers',
                backLabel: 'Customers',
                description: 'Customer since 2019',
            },
            slots: { badges },
        });
        expect(wrapper.get('[data-slot="page-identity"]').html()).toMatchInlineSnapshot(`
          "<div data-slot="page-identity" class="min-w-0 grow shrink basis-full sm:basis-[280px]"><a href="/customers" data-slot="page-header-back" class="text-muted-foreground hover:text-foreground mb-1.5 inline-flex items-center gap-1 rounded text-[12.5px] no-underline hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" class="size-3.5">
                <path d="m15 18-6-6 6-6"></path>
              </svg>Customers</a>
            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <h1 class="text-foreground font-heading text-[19px] leading-tight font-bold [overflow-wrap:anywhere] sm:text-[22px] [[data-brix-page-density=compact]_[data-brix-page-shape]_&amp;]:mt-px [[data-brix-page-density=compact]_[data-brix-page-shape]_&amp;]:text-base [[data-brix-page-density=dense]_[data-brix-page-shape]_&amp;]:mt-0 [[data-brix-page-density=dense]_[data-brix-page-shape]_&amp;]:text-[0.9375rem]"><bdi>Mara Linden</bdi></h1><span data-testid="badge">On the bench</span>
            </div>
            <p class="text-muted-foreground mt-1 max-w-[70ch] text-[13.5px]">Customer since 2019</p>
          </div>"
        `);
    });

    it('draws the description beside the disc, in the title block', () => {
        const leading = () => h('span', { 'data-testid': 'disc' }, 'ML');
        const block = (wrapper: ReturnType<typeof mount>) => {
            const disc = wrapper.get('[data-testid="disc"]').element;
            const row = disc.parentElement!.parentElement!;
            expect(row.getAttribute('data-slot')).toBe('page-header-leading-row');
            return row.children[1] as HTMLElement;
        };
        const prop = mount(PageHeader, {
            props: { title: 'Mara Linden', description: 'Customer since 2019' },
            slots: { leading },
        });
        const p = block(prop).querySelector('p')!;
        expect(p.textContent).toBe('Customer since 2019');
        const slot = mount(PageHeader, {
            props: { title: 'Mara Linden' },
            slots: { leading, description: () => h('span', 'Three bikes') },
        });
        const d = block(slot).querySelector('[data-slot="page-description"]')!;
        expect(d.textContent).toBe('Three bikes');
        const none = mount(PageHeader, { props: { title: 'Mara Linden' }, slots: { leading } });
        expect(block(none).children).toHaveLength(1);
        expect(block(none).querySelector('p, [data-slot="page-description"]')).toBeNull();
    });

    it('keeps the density hooks', () => {
        const wrapper = mount(PageHeader, {
            props: { title: '#1042 Brake service', backTo: '/jobs', backLabel: 'Jobs' },
            slots: { actions: () => h('button', { type: 'button' }, 'Print') },
        });
        const head = wrapper.get('[data-slot="page-head"]');
        const identity = head.get('[data-slot="page-identity"]');
        expect(identity.element.parentElement).toBe(head.element);
        expect(identity.find('h1').exists()).toBe(true);
        const actions = [...head.element.children].filter(
            (child) => !child.hasAttribute('data-slot'),
        );
        expect(actions).toHaveLength(1);
        expect(actions[0]!.tagName).toBe('DIV');
        expect(actions[0]!.querySelector(':scope > button')?.textContent).toBe('Print');
        expect(identity.element.firstElementChild?.tagName).toBe('A');
    });

    it('draws the back link through the door, with its words and a caret', () => {
        const wrapper = mount(PageHeader, {
            props: { title: '#1042 Brake service', backTo: '/jobs', backLabel: 'Jobs' },
        });
        const link = wrapper.get('a');
        expect(link.attributes('href')).toBe('/jobs');
        expect(link.text()).toBe('Jobs');
        expect(link.get('svg').attributes('aria-hidden')).toBe('true');
        expect(link.classes()).toEqual(
            expect.arrayContaining(['focus-visible:ring-2', 'focus-visible:ring-offset-2']),
        );
    });

    it("hands the back link to the application's RouterLink", () => {
        const RouterLink = defineComponent({
            props: { to: { type: String, required: true } },
            setup(props, { slots }) {
                return () => h('a', { href: `#router${props.to}` }, slots.default?.());
            },
        });
        const wrapper = mount(PageHeader, {
            props: { title: 'Brake service', backTo: '/jobs', backLabel: 'Jobs' },
            global: { components: { RouterLink } },
        });
        expect(wrapper.get('a').attributes('href')).toBe('#router/jobs');
    });

    it('takes a back slot in place of the drawn link', () => {
        const wrapper = mount(PageHeader, {
            props: { title: 'Brake service', backTo: '/jobs', backLabel: 'Jobs' },
            slots: { back: () => h('a', { href: '/customers' }, 'Customers') },
        });
        expect(wrapper.findAll('a')).toHaveLength(1);
        expect(wrapper.get('a').text()).toBe('Customers');
    });

    it("keeps today's nothing without backTo", () => {
        const wrapper = mount(PageHeader, { props: { title: 'Brake service' } });
        expect(wrapper.find('a').exists()).toBe(false);
        const identity = wrapper.get('[data-slot="page-identity"]');
        expect(identity.element.firstElementChild?.querySelector('h1')).not.toBeNull();
        expect(wrapper.find('[data-slot="page-header-tabs"]').exists()).toBe(false);
        expect(wrapper.get('[data-slot="page-head"]').element.children).toHaveLength(1);
    });

    it('draws the description and the tabs under the head', () => {
        const wrapper = mount(PageHeader, {
            props: { title: 'Brake service', description: 'Mara Linden · city bike' },
            slots: { tabs: () => h('nav', 'Work') },
        });
        expect(wrapper.get('p').text()).toBe('Mara Linden · city bike');
        const root = wrapper.get('[data-slot="page-header"]');
        expect([...root.element.children].map((child) => child.getAttribute('data-slot'))).toEqual([
            'page-head',
            'page-header-tabs',
        ]);
        expect(root.get('[data-slot="page-header-tabs"]').classes()).toEqual(
            expect.arrayContaining(['px-3.5', 'sm:px-[18px]']),
        );
    });

    it('warns in development about a back link with no words', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mount(PageHeader, { props: { title: 'Brake service', backTo: '/jobs' } });
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('backLabel'));
    });
    it('draws the phone form the page draws: 19px, 14px of padding, actions under the identity', () => {
        const wrapper = mount(PageHeader, {
            props: { title: 'Brake service' },
            slots: { actions: () => h('button', 'Mark ready') },
        });
        expect(wrapper.get('h1').classes()).toEqual(
            expect.arrayContaining(['text-[19px]', 'sm:text-[22px]']),
        );
        expect(wrapper.get('[data-slot="page-head"]').classes()).toEqual(
            expect.arrayContaining(['p-3.5', 'sm:px-[18px]', 'sm:py-4']),
        );
        expect(wrapper.get('[data-slot="page-identity"]').classes()).toEqual(
            expect.arrayContaining(['basis-full', 'sm:basis-[280px]', 'grow', 'shrink']),
        );
    });

    it('wraps a long unbroken title and isolates it', () => {
        const wrapper = mount(PageHeader, { props: { title: 'invoice-2026-12-10-final.pdf' } });
        const heading = wrapper.get('h1');
        expect(heading.classes()).toContain('[overflow-wrap:anywhere]');
        expect(heading.get('bdi').text()).toBe('invoice-2026-12-10-final.pdf');
    });

    it('takes the page density at any heading level, and its tabs with it', () => {
        const wrapper = mount(PageHeader, {
            props: { title: 'Brake service', titleAs: 'h2' },
            slots: { tabs: () => h('nav', 'Work') },
        });
        expect(wrapper.get('h2').classes()).toEqual(
            expect.arrayContaining([
                '[[data-brix-page-density=compact]_[data-brix-page-shape]_&]:text-base',
                '[[data-brix-page-density=dense]_[data-brix-page-shape]_&]:text-[0.9375rem]',
            ]),
        );
        expect(wrapper.get('[data-slot="page-header-tabs"]').classes()).toEqual(
            expect.arrayContaining([
                '[[data-brix-page-density=compact]_[data-brix-page-shape]_&]:px-3.5',
                '[[data-brix-page-density=dense]_[data-brix-page-shape]_&]:px-3',
            ]),
        );
    });

    it('warns in development about a header with no title', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mount(PageHeader);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('title'));
        warn.mockClear();
        mount(PageHeader, { slots: { title: () => 'Brake service' } });
        expect(warn).not.toHaveBeenCalled();
    });
});

describe('PageHeader description', () => {
    const DESCRIPTION = ['text-muted-foreground', 'mt-1', 'max-w-[70ch]', 'text-[13.5px]'];
    const identity = (wrapper: ReturnType<typeof mount>) =>
        wrapper.get('[data-slot="page-identity"]').element;

    it("draws a string description in today's sentence", () => {
        const wrapper = mount(PageHeader, {
            props: { title: 'Brake service', description: 'Mara Linden · city bike' },
        });
        const line = wrapper.get('p');
        expect(line.text()).toBe('Mara Linden · city bike');
        expect(line.classes()).toEqual(DESCRIPTION);
        expect(line.attributes('data-slot')).toBeUndefined();
        expect(wrapper.find('[data-slot="page-description"]').exists()).toBe(false);
    });

    it('draws a description slot in a plain block, without the sentence', () => {
        const wrapper = mount(PageHeader, {
            props: { title: 'Brake service', description: 'Not drawn' },
            slots: {
                description: () =>
                    h('dl', { 'data-testid': 'meta' }, [h('dt', 'Owner'), h('dd', 'Mara Linden')]),
            },
        });
        const block = wrapper.get('[data-slot="page-description"]');
        expect(block.element.tagName).toBe('DIV');
        expect(block.classes()).toEqual(['mt-1']);
        expect(block.find('[data-testid="meta"]').exists()).toBe(true);
        expect(wrapper.find('p').exists()).toBe(false);
        expect(wrapper.text()).not.toContain('Not drawn');
        expect(identity(wrapper).lastElementChild).toBe(block.element);
    });

    it('draws nothing under the heading without a description', () => {
        const wrapper = mount(PageHeader, { props: { title: 'Brake service' } });
        expect(identity(wrapper).children).toHaveLength(1);
    });

    it('draws nothing for an empty description slot, and falls back to no prop', () => {
        const wrapper = mount(PageHeader, {
            props: { title: 'Brake service' },
            slots: { description: () => [' ', h(Comment, 'none')] },
        });
        expect(identity(wrapper).children).toHaveLength(1);
        expect(wrapper.find('[data-slot="page-description"]').exists()).toBe(false);
    });

    it('falls back to the prop when the slot is empty', () => {
        const wrapper = mount(PageHeader, {
            props: { title: 'Brake service', description: 'Mara Linden · city bike' },
            slots: { description: () => [] },
        });
        expect(wrapper.get('p').text()).toBe('Mara Linden · city bike');
        expect(wrapper.find('[data-slot="page-description"]').exists()).toBe(false);
    });

    it('keeps the actions, badges and tabs where they were beside a node', () => {
        const wrapper = mount(PageHeader, {
            props: { title: 'Brake service' },
            slots: {
                description: () => h('span', 'Mara Linden'),
                badges,
                actions: () => h('button', 'Mark done'),
                tabs: () => h('nav', 'Work'),
            },
        });
        const heading = wrapper.get('h1');
        expect(heading.find('[data-testid="badge"]').exists()).toBe(false);
        expect(
            heading.element.parentElement!.querySelector('[data-testid="badge"]'),
        ).not.toBeNull();
        const head = wrapper.get('[data-slot="page-head"]').element;
        expect(head.children).toHaveLength(2);
        expect(head.children[1]!.textContent).toBe('Mark done');
        const root = wrapper.get('[data-slot="page-header"]').element;
        expect([...root.children].map((child) => child.getAttribute('data-slot'))).toEqual([
            'page-head',
            'page-header-tabs',
        ]);
        expect([...identity(wrapper).children].map((c) => c.getAttribute('data-slot'))).toEqual([
            null,
            'page-description',
        ]);
    });
});
