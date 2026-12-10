import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { NAV_FLYOUT_OPEN_DELAY } from './navChain';
import NavGroup from './NavGroup.vue';
import NavItem from './NavItem.vue';
import NavSidebar from './NavSidebar.vue';
import type { NavNode } from './navNode';

const Icon = defineComponent({ render: () => h('svg') });

afterEach(() => {
    document.body.innerHTML = '';
    vi.useRealTimers();
});

// Jobs 4 and Messages 3: 7 waits.
const Drawer = defineComponent({
    components: { NavSidebar, NavItem },
    props: { open: Boolean, jobs: { type: Number, default: 4 } },
    emits: ['waiting'],
    template: `<NavSidebar drawer :open="open" aria-label="Main" @update:waiting="(n) => $emit('waiting', n)">
        <NavItem to="/jobs" :count="jobs">Jobs</NavItem>
        <NavItem to="/messages" :count="3">Messages</NavItem>
        <NavItem to="/today">Today</NavItem>
    </NavSidebar>`,
});

describe('NavSidebar, what it reports as waiting', () => {
    // Fails if: opening a markup drawer reports a 0 (or a partial sum) before its rows have
    // registered, or a reopen reports again a total that did not change.
    it('reports a markup drawer’s total once, when it opens, and only when it changed', async () => {
        const wrapper = mount(Drawer, { props: { open: false }, attachTo: document.body });
        await flushPromises();
        expect(wrapper.emitted('waiting')).toBeUndefined();
        await wrapper.setProps({ open: true });
        await flushPromises();
        expect(wrapper.emitted('waiting')).toEqual([[7]]);
        await wrapper.setProps({ open: false });
        await flushPromises();
        await wrapper.setProps({ open: true });
        await flushPromises();
        expect(wrapper.emitted('waiting')).toEqual([[7]]);
        await wrapper.setProps({ open: false });
        await flushPromises();
        await wrapper.setProps({ jobs: 20 });
        await flushPromises();
        // Shut, the drawer cannot see the change, and says nothing rather than a stale figure.
        expect(wrapper.emitted('waiting')).toEqual([[7]]);
        await wrapper.setProps({ open: true });
        await flushPromises();
        expect(wrapper.emitted('waiting')).toEqual([[7], [23]]);
        wrapper.unmount();
    });

    // Fails if: the object door waits for the drawer to open before it says what waits.
    it('reports the object door’s total from the data while the drawer is shut', async () => {
        const items: NavNode[] = [
            { label: 'Jobs', to: '/jobs', count: 4 },
            { label: 'Messages', to: '/messages', count: 3 },
        ];
        const wrapper = mount(NavSidebar, {
            props: { drawer: true, open: false, items },
            attachTo: document.body,
        });
        expect(wrapper.emitted('update:waiting')).toEqual([[7]]);
        await wrapper.setProps({ items: [{ label: 'Jobs', to: '/jobs', count: 9 }] });
        await flushPromises();
        expect(wrapper.emitted('update:waiting')).toEqual([[7], [9]]);
        await wrapper.setProps({ open: true });
        await flushPromises();
        expect(wrapper.emitted('update:waiting')).toEqual([[7], [9]]);
        wrapper.unmount();
    });

    // Fails if: a rail group handing its rows to its flyout reports the sum without them.
    it('reports nothing when a rail flyout opens', async () => {
        vi.useFakeTimers();
        const wrapper = mount(
            defineComponent({
                components: { NavSidebar, NavGroup, NavItem, Icon },
                emits: ['waiting'],
                template: `<NavSidebar collapsed aria-label="Main" @update:waiting="(n) => $emit('waiting', n)">
                    <NavItem to="/today" :count="6"><template #icon><Icon /></template>Today</NavItem>
                    <NavGroup label="Bench">
                        <template #icon><Icon /></template>
                        <NavItem to="/jobs" :count="30">Jobs</NavItem>
                    </NavGroup>
                </NavSidebar>`,
            }),
            { attachTo: document.body },
        );
        await vi.advanceTimersByTimeAsync(0);
        expect(wrapper.emitted('waiting')).toEqual([[36]]);
        wrapper
            .get('[data-slot="nav-group-trigger"]')
            .element.dispatchEvent(new PointerEvent('pointerenter'));
        await vi.advanceTimersByTimeAsync(NAV_FLYOUT_OPEN_DELAY);
        await vi.advanceTimersByTimeAsync(0);
        await vi.advanceTimersByTimeAsync(0);
        expect(document.querySelector('[data-slot="nav-flyout"]')).not.toBeNull();
        expect(wrapper.emitted('waiting')).toEqual([[36]]);
        wrapper.unmount();
    });

    // Fails if: `v-model:waiting` writes a stray `waiting` attribute on the landmark.
    it('takes `waiting` as the other half of its v-model and writes it nowhere', () => {
        const wrapper = mount(NavSidebar, {
            props: { items: [{ label: 'Jobs', to: '/jobs', count: 4 }], waiting: 7 } as never,
        });
        expect(wrapper.get('nav').attributes('waiting')).toBeUndefined();
    });

    // Fails if: a focusable control in the brand takes the opening focus from the close button.
    it('focuses the close button even when the brand holds a button', async () => {
        const wrapper = mount(NavSidebar, {
            props: { drawer: true, open: true, items: [{ label: 'Jobs', to: '/jobs' }] },
            attrs: { 'aria-label': 'Main' },
            slots: { brand: () => h('button', { type: 'button' }, 'Workshop') },
            attachTo: document.body,
        });
        await flushPromises();
        const close = document.querySelector(
            '[data-slot="nav-sidebar-head"] [aria-label="Close menu"]',
        );
        expect(close).not.toBeNull();
        expect(document.activeElement).toBe(close);
        wrapper.unmount();
    });

    // Fails if: `class` and `style` land on different elements of a column with a footer.
    it('puts `class` and `style` on the column element, with or without a footer', () => {
        const items: NavNode[] = [{ label: 'Jobs', to: '/jobs' }];
        const plain = mount(NavSidebar, {
            props: { items, class: 'mine' },
            attrs: { style: 'height: 100%' },
        });
        expect(plain.get('nav').classes()).toContain('mine');
        expect(plain.get('nav').attributes('style')).toBe('height: 100%;');
        const footed = mount(NavSidebar, {
            props: { items, class: 'mine' },
            attrs: { style: 'height: 100%', id: 'menu' },
            slots: { footer: () => h('b') },
        });
        const column = footed.get('[data-slot="nav-sidebar-column"]');
        expect(column.classes()).toContain('mine');
        expect(column.attributes('style')).toBe('height: 100%;');
        expect(footed.get('nav').attributes('style')).toBeUndefined();
        expect(footed.get('nav').attributes('id')).toBe('menu');
    });
});
