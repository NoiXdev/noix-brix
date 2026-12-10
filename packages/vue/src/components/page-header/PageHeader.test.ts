import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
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
            expect.arrayContaining(['text-[22px]', 'font-heading', 'font-bold', 'text-foreground']),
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
        expect(root.get('[data-slot="page-header-tabs"]').classes()).toEqual(['px-[18px]']);
    });

    it('warns in development about a back link with no words', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mount(PageHeader, { props: { title: 'Brake service', backTo: '/jobs' } });
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('backLabel'));
    });
});
