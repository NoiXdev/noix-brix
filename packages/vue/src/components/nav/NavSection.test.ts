import { mount } from '@vue/test-utils';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { defineComponent, inject, nextTick, ref } from 'vue';
import NavGroup from './NavGroup.vue';
import NavItem from './NavItem.vue';
import NavSection from './NavSection.vue';
import * as navClasses from './navClasses';
import { NAV_DEPTH, NAV_GROUP } from './navRegistry';

const ROOT = '[data-slot="nav-section"]';
const HEADER = '[data-slot="nav-section-header"]';
const TITLE = '[data-slot="nav-section-title"]';
const DOT = '[data-slot="nav-section-dot"]';

// A section holding one resting and one current row, under an accent. Declared at suite scope.
const WithRows = defineComponent({
    components: { NavSection, NavItem },
    template: `<NavSection title="Master data" accent="amber">
        <NavItem to="/orders">Orders</NavItem>
        <NavItem to="/customers" current>Customers</NavItem>
    </NavSection>`,
});

// Reports what a child placed directly inside a section injects.
const Probe = defineComponent({
    setup() {
        const group = inject(NAV_GROUP, null);
        const depth = inject(NAV_DEPTH, ref(-1));
        return { group, depth };
    },
    template: `<i data-testid="probe" :data-has-group="group !== null" :data-depth="depth" />`,
});

describe('NavSection', () => {
    // Fails if: `shrink-0` leaves `navSectionClass`, so a column shorter than its content squashes
    // the sections and, with them, the rows they hold.
    it('does not shrink inside the column, so its rows keep their height', () => {
        const root = mount(NavSection, { props: { title: 'Master data' } }).get(ROOT);
        expect(root.element.className).toMatch(/(^|\s)shrink-0(\s|$)/);
    });

    // Fails if: the accent name is read as a colour instead of opening a subtree.
    it('puts the accent on a data-brix-accent subtree and reads no colour itself', () => {
        const root = mount(NavSection, { props: { title: 'Master data', accent: 'teal' } }).get(
            ROOT,
        );
        expect(root.attributes('data-brix-accent')).toBe('teal');
        expect(root.classes().filter((c) => /accent|teal/.test(c))).toEqual([]);
    });

    // Fails if: `props.accent?.trim() || undefined` goes back to the raw prop, so a blank name
    // renders `data-brix-accent=""` and `[data-brix-accent]` turns the dot on.
    it('treats an empty or whitespace-only accent as no accent, and trims a padded one', () => {
        for (const blank of ['', '   ', '\t\n']) {
            const wrapper = mount(NavSection, { props: { title: 'T', accent: blank } });
            expect(wrapper.get(ROOT).attributes('data-brix-accent')).toBeUndefined();
            expect(wrapper.find(DOT).exists()).toBe(false);
        }
        const padded = mount(NavSection, { props: { title: 'T', accent: ' teal ' } });
        expect(padded.get(ROOT).attributes('data-brix-accent')).toBe('teal');
        expect(padded.find(DOT).exists()).toBe(true);
    });

    // Fails if: the dot is drawn without an accent, or stops reading --accent-base.
    it('draws the section dot only under an accent', () => {
        const accented = mount(NavSection, { props: { title: 'T', accent: 'teal' } });
        expect(accented.find(DOT).exists()).toBe(true);
        expect(accented.get(DOT).classes()).toEqual(
            expect.arrayContaining(['bg-accent-base', 'size-[7px]', 'rounded-[2px]', 'flex-none']),
        );
        expect(
            mount(NavSection, { props: { title: 'T' } })
                .find(DOT)
                .exists(),
        ).toBe(false);
    });

    // Review Focus 5. Fails if: the current row's only cue is the bar, so an accent set whose bar
    // is under 3:1 leaves the row unmarked. The ink is the second cue and it is gated at 4.5:1.
    // jsdom cannot see the cascade: this pins the classes the row is rendered with, and that the
    // two roles are different ones. That the roles resolve to different colours in every theme
    // and mode is measured elsewhere (packages/tokens), not here.
    it('says “current” with the row’s ink and not only with the bar', () => {
        const rows = mount(WithRows).findAll('[data-slot="nav-item"]');
        const current = rows.find((r) => r.attributes('aria-current') === 'page')!;
        const resting = rows.find((r) => r.attributes('aria-current') === undefined)!;
        expect(current.classes()).toContain('text-primary-on-wash');
        expect(current.classes()).not.toContain('text-sidebar-foreground');
        expect(resting.classes()).toContain('text-sidebar-foreground');
        expect(resting.classes()).not.toContain('text-primary-on-wash');
        // The bar is still there: the ink is a second cue, not a replacement.
        expect(current.classes()).toContain('before:bg-accent-base');
    });

    // Fails if: the header's ink, size, weight or tracking drifts from the record.
    it('draws the header at the record’s scale', () => {
        const wrapper = mount(NavSection, { props: { title: 'Master data' } });
        expect(wrapper.get(TITLE).classes()).toEqual(
            expect.arrayContaining([
                'text-[9.5px]',
                'font-extrabold',
                'tracking-[0.08em]',
                'uppercase',
                'text-muted-foreground',
            ]),
        );
        expect(wrapper.get(HEADER).classes()).toEqual(
            expect.arrayContaining([
                'pt-[11px]',
                'px-2',
                'pb-1',
                'flex',
                'items-center',
                'gap-1.5',
            ]),
        );
        expect(wrapper.get(TITLE).text()).toBe('Master data');
    });

    // Fails if: a section with no title renders an empty header box.
    it('renders no header element when there is no title', () => {
        const wrapper = mount(NavSection, { slots: { default: '<div data-testid="kid" />' } });
        expect(wrapper.find(HEADER).exists()).toBe(false);
        expect(wrapper.find(TITLE).exists()).toBe(false);
        expect(wrapper.find('[data-testid="kid"]').exists()).toBe(true);
    });

    // Fails if: the #title slot stops replacing the prop, or a slot-only title gets no header.
    it('takes a title from the #title slot, which wins over the prop', () => {
        const slotOnly = mount(NavSection, { slots: { title: '<b>Slot</b>' } });
        expect(slotOnly.get(TITLE).html()).toContain('<b>Slot</b>');
        const both = mount(NavSection, { props: { title: 'Prop' }, slots: { title: 'Slot' } });
        expect(both.get(TITLE).text()).toBe('Slot');
    });

    // Fails if: a blank title (empty or whitespace only) is treated as a title.
    it('renders no header for an empty or whitespace-only title', () => {
        for (const title of ['', '   ']) {
            expect(mount(NavSection, { props: { title } }).find(HEADER).exists()).toBe(false);
        }
    });

    // Fails if: `v-bind="$attrs"` moves after `data-slot`, so a consumer attribute overwrites it
    // and every selector in the family stops matching.
    it('keeps its own data-slot against a consumer attribute, and merges class', () => {
        const wrapper = mount(NavSection, {
            props: { title: 'T', class: 'mine' },
            attrs: { 'data-slot': 'other', id: 'x' },
        });
        const root = wrapper.get('#x');
        expect(root.attributes('data-slot')).toBe('nav-section');
        expect(root.classes()).toContain('mine');
    });

    // Fails if: the section intercepts registration (provides its own NAV_GROUP), so a shut group
    // goes silent about a current page it holds because a section sits between them.
    it('lets a current row inside it be named by a shut group around it', async () => {
        const Around = defineComponent({
            components: { NavGroup, NavSection, NavItem },
            template: `<NavGroup label="Admin" :open="false"><NavSection title="S"><NavItem to="/users" current>Users</NavItem></NavSection></NavGroup>`,
        });
        const wrapper = mount(Around);
        await nextTick();
        expect(wrapper.get('[data-slot="nav-group-holds"]').text()).toContain('Users');
    });

    // Fails if: the section stops resetting depth (a row inside a group's section reads 1 or more),
    // or starts providing a registry (see the test above for why it must not).
    it('provides depth 0, even inside a group, and no registry of its own', () => {
        const direct = mount(NavSection, { slots: { default: Probe } }).get(
            '[data-testid="probe"]',
        );
        expect(direct.attributes('data-has-group')).toBe('false');
        expect(direct.attributes('data-depth')).toBe('0');

        const Inside = defineComponent({
            components: { NavGroup, NavSection, Probe },
            template: `<NavGroup label="G" :open="true"><NavSection><Probe /></NavSection></NavGroup>`,
        });
        const nested = mount(Inside).get('[data-testid="probe"]');
        expect(nested.attributes('data-depth')).toBe('0');
    });

    // Fails if: NavSection.vue's own source carries a colour utility, inline or inside an
    // arbitrary variant. A descendant rule such as `[&_[data-slot=nav-item]]:text-foreground` on
    // the root would recolour every row's ink and no class assertion on a row would see it.
    // `(` admits Tailwind 4's `text-(--foo)`; the prefix list is every utility family that carries
    // colour, not only those this component uses. A false hit such as `text-sm` is the safe side.
    // Comments are stripped first; the source is read as written, not as rendered.
    it('carries no colour utility in its own source', () => {
        const source = readFileSync(
            join(dirname(fileURLToPath(import.meta.url)), 'NavSection.vue'),
            'utf8',
        ).replace(/\/\*[\s\S]*?\*\//g, '');
        const hits =
            source.match(
                /(?<![\w-])(?:bg|text|border|ring|fill|stroke|outline|divide|decoration|accent|caret|placeholder|shadow|from|via|to)-[\w[#(]\S*/g,
            ) ?? [];
        expect(hits).toEqual([]);
    });

    // Fails if: the rendered header, title or dot drift from the strings navClasses exports. It does
    // NOT catch inlining: an identical inline copy passes. The source scan above guards that.
    it('renders the class strings navClasses exports', () => {
        const wrapper = mount(NavSection, { props: { title: 'T', accent: 'teal' } });
        expect(wrapper.get(TITLE).classes()).toEqual(
            expect.arrayContaining(navClasses.navSectionTitleClass.split(' ')),
        );
        expect(wrapper.get(DOT).classes()).toEqual(
            expect.arrayContaining(navClasses.navSectionDotClass.split(' ')),
        );
        expect(wrapper.get(HEADER).classes()).toEqual(
            expect.arrayContaining(navClasses.navSectionHeadClass.split(' ')),
        );
    });
});
