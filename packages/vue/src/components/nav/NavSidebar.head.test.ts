import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import NavSidebar from './NavSidebar.vue';
import type { NavNode } from './navNode';

const Icon = defineComponent({ render: () => h('svg', { 'data-testid': 'icon' }) });

const NODES: NavNode[] = [
    { label: 'Repair jobs', to: '/jobs', icon: Icon },
    { label: 'Customers', to: '/customers', icon: Icon },
];

/** The brand draws the mark alone in the rail, the mark and the word in the open column. */
const brand = ({ collapsed }: { collapsed: boolean }) => [
    h('span', { 'data-testid': 'mark' }),
    collapsed ? null : h('span', { 'data-testid': 'word' }, 'Spoke & Chain'),
];

const HEAD =
    '-mx-2 -mt-2 mb-2 flex shrink-0 items-center gap-2.5 border-b border-sidebar-border ps-3.5 pe-2 min-h-[max(46px,var(--brix-frame-bar-height,46px))]';
const RAIL_HEAD =
    '-mt-2 mb-2 flex shrink-0 items-center gap-2.5 border-b border-sidebar-border min-h-[max(46px,var(--brix-frame-bar-height,46px))] -mx-1.5 justify-center self-stretch ps-0 pe-0';

afterEach(() => {
    document.body.innerHTML = '';
});

describe('NavSidebar, the brand at the head of the column', () => {
    // Fails if: `columnBrand` does not draw the brand above the rows outside a drawer, draws it
    // inside the navigation landmark, or gives it a close button.
    it('draws a head row above the rows', () => {
        const wrapper = mount(NavSidebar, {
            props: { items: NODES, columnBrand: true },
            attrs: { 'aria-label': 'Main' },
            slots: { brand },
        });
        const column = wrapper.get('[data-slot="nav-sidebar-column"]');
        const children = [...column.element.children].map((child) =>
            child.getAttribute('data-slot'),
        );
        expect(children).toEqual(['nav-sidebar-head', 'nav-sidebar']);
        const head = wrapper.get('[data-slot="nav-sidebar-head"]');
        expect(head.attributes('class')).toBe(HEAD);
        expect(head.find('[data-testid="mark"]').exists()).toBe(true);
        expect(head.find('[data-testid="word"]').exists()).toBe(true);
        expect(head.find('button').exists()).toBe(false);
        expect(wrapper.get('nav').attributes('aria-label')).toBe('Main');
        expect(wrapper.get('nav').find('[data-testid="mark"]').exists()).toBe(false);
    });

    // Fails if: the rail's head keeps the open column's gutter and padding, or the brand is not
    // told that the column is a rail.
    it('shows what the brand draws for the rail, centred', () => {
        const wrapper = mount(NavSidebar, {
            props: { items: NODES, columnBrand: true, collapsed: true },
            slots: { brand },
        });
        const head = wrapper.get('[data-slot="nav-sidebar-head"]');
        expect(head.attributes('class')).toBe(RAIL_HEAD);
        expect(head.find('[data-testid="mark"]').exists()).toBe(true);
        expect(head.find('[data-testid="word"]').exists()).toBe(false);
        expect(wrapper.get('[data-slot="nav-sidebar-column"]').attributes('data-rail')).toBe('');
    });

    // Fails if: a head is drawn above a footer-less column's rows without changing the rows'
    // scroller, so the head scrolls away with them.
    it('keeps the head outside the rows’ scroller, above a footer', () => {
        const wrapper = mount(NavSidebar, {
            props: { items: NODES, columnBrand: true },
            slots: { brand, footer: () => h('b', { 'data-testid': 'footer' }) },
        });
        const column = wrapper.get('[data-slot="nav-sidebar-column"]');
        expect([...column.element.children].map((c) => c.getAttribute('data-slot'))).toEqual([
            'nav-sidebar-head',
            'nav-sidebar',
            'nav-sidebar-footer',
        ]);
        expect(column.classes()).toContain('overflow-hidden');
        expect(wrapper.get('nav').classes()).toContain('overflow-y-auto');
    });

    // Fails if: `columnBrand` without a brand draws an empty head or a wrapper.
    it('draws nothing new without a brand', () => {
        const plain = mount(NavSidebar, { props: { items: NODES } });
        const asked = mount(NavSidebar, { props: { items: NODES, columnBrand: true } });
        expect(asked.html()).toBe(plain.html());
    });

    // Fails if: `columnBrand` changes the complete drawer, whose head carries the close button.
    it('leaves the complete drawer as it is', async () => {
        const drawn: string[] = [];
        for (const columnBrand of [false, true]) {
            const wrapper = mount(NavSidebar, {
                props: { items: NODES, drawer: true, open: true, columnBrand },
                attrs: { 'aria-label': 'Main' },
                slots: { brand },
                attachTo: document.body,
            });
            await flushPromises();
            const head = document.querySelector('[data-slot="nav-sidebar-head"]')!;
            expect(head.querySelector('button')!.getAttribute('aria-label')).toBe('Close menu');
            expect(head.querySelector('[data-testid="word"]')).not.toBeNull();
            drawn.push(document.querySelector('[role="dialog"]')!.innerHTML);
            wrapper.unmount();
            document.body.innerHTML = '';
        }
        expect(drawn[1]).toBe(drawn[0]);
    });
});
