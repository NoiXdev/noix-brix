import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, nextTick, ref } from 'vue';
import NavGroup from './NavGroup.vue';
import NavItem from './NavItem.vue';
import * as navClasses from './navClasses';
import { NAV_COLLAPSED } from './navRegistry';

const TRIGGER = '[data-slot="nav-group-trigger"]';
const KIDS = '[data-slot="nav-group-kids"]';
const HOLDS = '[data-slot="nav-group-holds"]';

// One host for the tests that need a group whose item can be taken away and whose open state the
// test drives. Declared at suite scope, not inside a test.
const Host = defineComponent({
    components: { NavGroup, NavItem },
    props: { open: { type: Boolean, default: false }, show: { type: Boolean, default: true } },
    template: `<NavGroup label="Admin" :open="open">
        <NavItem v-if="show" to="/users" current>Users</NavItem>
    </NavGroup>`,
});

// A tree of `levels` nested groups, every one open, with one item at the bottom.
function nested(levels: number, current = false): VueWrapper {
    let template = `<NavItem to="/leaf" :current="current">Leaf</NavItem>`;
    for (let i = levels; i >= 1; i--) {
        template = `<NavGroup label="Group ${i}" :open="true">${template}</NavGroup>`;
    }
    return mount(
        defineComponent({
            components: { NavGroup, NavItem },
            setup: () => ({ current }),
            template,
        }),
    );
}

const padOf = (el: { classes(): string[] }) => el.classes().find((c) => c.startsWith('ps-'));

describe('NavGroup', () => {
    // Fails if: the group owns its open state instead of taking it (ADR 0017).
    it('takes `open` from the consumer and only emits a change', async () => {
        const wrapper = mount(NavGroup, {
            props: { label: 'Catalog', open: false },
            slots: { default: '<div data-testid="kid" />' },
            attachTo: document.body, // `isVisible()` is false for anything detached
        });
        expect(wrapper.get('[data-testid="kid"]').isVisible()).toBe(false);
        await wrapper.get(TRIGGER).trigger('click');
        expect(wrapper.emitted('update:open')).toEqual([[true]]);
        expect(wrapper.get('[data-testid="kid"]').isVisible()).toBe(false); // the consumer decides
        wrapper.unmount();
    });

    // Fails if: an open group stops asking to be shut.
    it('asks to be shut when it is open', async () => {
        const wrapper = mount(NavGroup, { props: { label: 'Catalog', open: true } });
        await wrapper.get(TRIGGER).trigger('click');
        expect(wrapper.emitted('update:open')).toEqual([[false]]);
    });

    // Fails if: the trigger stops saying whether it is open, or stops being a button.
    it('exposes the disclosure to assistive technology', () => {
        const shut = mount(NavGroup, { props: { label: 'Catalog', open: false } }).get(TRIGGER);
        expect(shut.element.tagName).toBe('BUTTON');
        expect(shut.attributes('type')).toBe('button');
        expect(shut.attributes('aria-expanded')).toBe('false');
        const open = mount(NavGroup, { props: { label: 'Catalog', open: true } }).get(TRIGGER);
        expect(open.attributes('aria-expanded')).toBe('true');
    });

    // Fails if: aria-controls stops naming the kids container, which stays mounted while shut.
    it('points aria-controls at the kids container, shut or open', () => {
        for (const open of [true, false]) {
            const wrapper = mount(NavGroup, { props: { label: 'Catalog', open } });
            const id = wrapper.get(TRIGGER).attributes('aria-controls');
            expect(id).toBeTruthy();
            expect(wrapper.get(KIDS).attributes('id')).toBe(id);
        }
    });

    // Fails if: a shut group's kids are left in reach (`v-show` is the one mechanism).
    it('takes the kids out of view while shut, and puts them back when open', async () => {
        const wrapper = mount(NavGroup, {
            props: { label: 'Catalog', open: false },
            slots: { default: '<div data-testid="kid" />' },
            attachTo: document.body,
        });
        expect(wrapper.get('[data-testid="kid"]').isVisible()).toBe(false);
        await wrapper.setProps({ open: true });
        expect(wrapper.get('[data-testid="kid"]').isVisible()).toBe(true);
        wrapper.unmount();
    });

    // Fails if: a shut group stops being drawn as the current row (the record's `.navitem.current`).
    it('draws a shut group that holds the current page as a current row', async () => {
        const wrapper = mount(Host, { props: { open: false } });
        await nextTick();
        const trigger = wrapper.get(TRIGGER);
        // The whole current row, bar included: wash, ink, weight and the accent bar.
        expect(trigger.classes()).toEqual(
            expect.arrayContaining(navClasses.navRowCurrentClass.split(' ')),
        );
        expect(trigger.classes()).toContain('before:bg-accent-base');
        expect(trigger.classes()).not.toContain('text-sidebar-foreground');
        await wrapper.setProps({ open: true });
        expect(wrapper.get(TRIGGER).classes()).not.toContain('bg-sidebar-accent');
    });

    // Fails if: the chevron steps its size with depth. The rendered record draws every chevron at
    // the 15px of the row's icon, whatever the markup's width attribute says.
    it('draws the chevron at 15px at every depth', () => {
        const chevrons = nested(3).findAll('[data-slot="nav-group-chevron"]');
        expect(chevrons).toHaveLength(3);
        for (const chevron of chevrons) expect(chevron.classes()).toContain('size-[15px]');
    });

    // Review Focus 2. Fails if: registrations are a plain array that never withdraws, so a
    // removed item keeps naming the page.
    it('stops naming a current page once that item is gone', async () => {
        const wrapper = mount(Host);
        await nextTick(); // the items register while the group renders, so the label follows
        expect(wrapper.get(HOLDS).text()).toContain('Users');
        await wrapper.setProps({ show: false });
        expect(wrapper.find(HOLDS).exists()).toBe(false);
    });

    // Fails if: the holds label is printed while the group is open (it is the shut state's cue).
    it('names the page it holds only while it is shut', async () => {
        const wrapper = mount(Host, { props: { open: true } });
        await nextTick(); // let the item register first: otherwise nothing is held to be printed
        expect(wrapper.find(HOLDS).exists()).toBe(false);
        await wrapper.setProps({ open: false });
        expect(wrapper.find(HOLDS).exists()).toBe(true);
    });

    // Fails if: a shut group with no current page still prints a holds label.
    it('prints nothing when no item it holds is current', () => {
        const wrapper = mount(NavGroup, {
            props: { label: 'Catalog', open: false },
            slots: { default: '<div />' },
        });
        expect(wrapper.find(HOLDS).exists()).toBe(false);
    });

    // Fails if: a nested group does not announce itself, so a shut ancestor cannot name a page
    // two levels down.
    it('reaches a shut ancestor from a nested group', async () => {
        const wrapper = mount(
            defineComponent({
                components: { NavGroup, NavItem },
                template: `<NavGroup label="Outer" :open="false">
                    <NavGroup label="Inner" :open="true"><NavItem to="/x" current>Deep</NavItem></NavGroup>
                </NavGroup>`,
            }),
        );
        await nextTick();
        expect(wrapper.get(HOLDS).text()).toContain('Deep');
    });

    // Fails if: a shut group stops naming its child while it is itself nested in a shut parent.
    it('prints the held page once, on the shut group that holds it, not on its open parent', async () => {
        const wrapper = mount(
            defineComponent({
                components: { NavGroup, NavItem },
                template: `<NavGroup label="Outer" :open="true">
                    <NavGroup label="Inner" :open="false"><NavItem to="/x" current>Deep</NavItem></NavGroup>
                </NavGroup>`,
            }),
        );
        await nextTick();
        expect(wrapper.findAll(HOLDS)).toHaveLength(1);
    });

    // Fails if: a group stops stepping the depth, so nested rows all draw at level one.
    it('steps the depth it provides for its children', () => {
        const rows = nested(3).findAll('button, a');
        const heights = rows.map((r) => r.classes().find((c) => c.startsWith('h-[')));
        expect(heights).toEqual(['h-[31px]', 'h-[28px]', 'h-[27px]', 'h-[27px]']);
    });

    // Review Focus 3. Fails if: the indent is unclamped and a fifth level leaves no room for a
    // word.
    it('clamps the indent at the third level', () => {
        const kids = nested(5).findAll(KIDS);
        expect(kids.map(padOf)).toEqual([
            'ps-[22px]',
            'ps-[15px]',
            'ps-[13px]',
            'ps-[13px]',
            'ps-[13px]',
        ]);
    });

    // Fails if: the guide line is dropped, or its inset stops following the level.
    it('draws the nesting guide line at the record’s offsets', () => {
        const kids = nested(5).findAll(KIDS);
        expect(kids[0]!.classes()).toEqual(
            expect.arrayContaining([
                'before:start-[14px]',
                'before:w-px',
                'before:bg-sidebar-border',
            ]),
        );
        expect(kids[1]!.classes()).toContain('before:start-[7px]');
        for (const deep of kids.slice(1)) {
            expect(deep.classes()).toContain('before:start-[7px]');
            expect(deep.classes()).not.toContain('before:start-[14px]');
        }
    });

    // Fails if: the trigger row is written out inline instead of built from the row helpers.
    it('builds the trigger row from the navClasses helpers', () => {
        const trigger = nested(1).get(TRIGGER);
        const wanted = [
            // `cursor-default` is the resting row's; the interactive helper's cursor replaces it.
            ...navClasses.navRowClass.split(' ').filter((c) => c !== 'cursor-default'),
            ...navClasses.navRowInteractiveClass.split(' '),
            ...navClasses.navRowDepthClass(0).split(' '),
        ];
        expect(trigger.classes()).toEqual(expect.arrayContaining(wanted));
    });

    // Fails if: the chevron stops turning when the group shuts.
    it('turns the chevron when shut', async () => {
        const wrapper = mount(Host, { props: { open: true } });
        const chevron = () => wrapper.get(`${TRIGGER} [data-slot="nav-group-chevron"]`);
        expect(chevron().classes()).not.toContain('-rotate-90');
        await wrapper.setProps({ open: false });
        expect(chevron().classes()).toContain('-rotate-90');
    });

    // Fails if: the icon slot is not drawn in the trigger.
    it('draws the icon slot in the trigger', () => {
        const wrapper = mount(NavGroup, {
            props: { label: 'Catalog', open: true },
            slots: { icon: '<svg data-testid="ic" />' },
        });
        expect(wrapper.get(TRIGGER).find('[data-testid="ic"]').exists()).toBe(true);
    });

    // Fails if: a consumer class is lost or cannot be merged onto the group.
    it('lets a consumer class land on the group', () => {
        const wrapper = mount(NavGroup, { props: { label: 'C', open: true, class: 'mt-4' } });
        expect(wrapper.classes()).toContain('mt-4');
    });

    // Fails if: a shut group that holds the current page leaves its icon dimmed (the record's
    // `.navitem.current svg { opacity: 1 }`), or an open one takes the current opacity.
    it('draws the icon opaque only while the group holds the current page shut', async () => {
        const wrapper = mount(
            defineComponent({
                components: { NavGroup, NavItem },
                props: { open: { type: Boolean, default: false } },
                template: `<NavGroup label="Admin" :open="open">
                    <template #icon><svg data-testid="ic" /></template>
                    <NavItem to="/users" current>Users</NavItem>
                </NavGroup>`,
            }),
        );
        await nextTick();
        const box = () => wrapper.get(`${TRIGGER} [data-testid="ic"]`).element.parentElement!;
        expect(box().className).toContain('opacity-100');
        expect(box().className).not.toContain('opacity-[0.72]');
        await wrapper.setProps({ open: true });
        expect(box().className).toContain('opacity-[0.72]');
        expect(box().className).not.toContain('opacity-100');
    });

    // Fails if: a consumer attribute can overwrite the root's data-slot, which every selector of
    // the family reads.
    it('keeps its own data-slot against a consumer attribute', () => {
        const wrapper = mount(NavGroup, {
            props: { label: 'C', open: true },
            attrs: { 'data-slot': 'x', 'data-extra': 'y' },
        });
        expect(wrapper.attributes('data-slot')).toBe('nav-group');
        expect(wrapper.attributes('data-extra')).toBe('y');
    });

    describe('in a collapsed rail', () => {
        const rail = (open: boolean, holding: boolean) =>
            mount(
                defineComponent({
                    components: { NavGroup, NavItem },
                    template: `<NavGroup label="Admin" :open="${open}">
                        <template #icon><svg data-testid="ic" /></template>
                        <NavItem to="/users" :current="${holding}">Users</NavItem>
                    </NavGroup>`,
                }),
                { global: { provide: { [NAV_COLLAPSED as symbol]: ref(true) } } },
            );

        // Fails if: the label is dropped with nothing left to name the button.
        it('keeps the name as hidden text and a title, and drops the chevron', () => {
            const trigger = rail(false, false).get(TRIGGER);
            expect(trigger.get('.sr-only').text()).toBe('Admin');
            expect(trigger.attributes('title')).toBe('Admin');
            expect(trigger.find('[data-slot="nav-group-chevron"]').exists()).toBe(false);
        });

        // Fails if: the rail's row geometry is lost.
        it('takes the collapsed row classes', () => {
            const classes = rail(false, false).get(TRIGGER).classes();
            expect(classes).toEqual(
                expect.arrayContaining(navClasses.navRowCollapsedClass.split(' ')),
            );
        });

        // Fails if: the group stops marking the page it holds in the rail, or prints a label there.
        it('marks the held page as current and prints no label', async () => {
            const wrapper = rail(false, true);
            await nextTick();
            const trigger = wrapper.get(TRIGGER);
            // The rail hangs the bar 6px out, so the open column's `-start-2` is replaced.
            const wanted = navClasses.navRowCurrentClass
                .split(' ')
                .filter((c) => c !== 'before:-start-2');
            expect(trigger.classes()).toEqual(expect.arrayContaining(wanted));
            expect(trigger.classes()).toContain('before:-start-1.5');
            expect(wrapper.find(HOLDS).exists()).toBe(false);
            expect(
                wrapper.get(`${TRIGGER} [data-testid="ic"]`).element.parentElement!.className,
            ).toContain('opacity-100');
        });
    });

    // Fails if: the open row has hidden text or a title it should not have outside a rail.
    it('adds no title and no hidden label outside a rail', () => {
        const trigger = mount(NavGroup, { props: { label: 'C', open: true } }).get(TRIGGER);
        expect(trigger.attributes('title')).toBeUndefined();
        expect(trigger.find('.sr-only').exists()).toBe(false);
    });
});
