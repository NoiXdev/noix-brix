import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref, useId, type VNodeChild } from 'vue';
import Card from '../card/Card.vue';
import CardTitle from '../card/CardTitle.vue';
import Section from './Section.vue';
import SectionAction from './SectionAction.vue';
import SectionContent from './SectionContent.vue';
import SectionDescription from './SectionDescription.vue';
import SectionHeader from './SectionHeader.vue';
import SectionTitle from './SectionTitle.vue';

const Full = {
    components: {
        Section,
        SectionAction,
        SectionContent,
        SectionDescription,
        SectionHeader,
        SectionTitle,
    },
    props: { accent: { type: String, default: undefined } },
    template: `
        <Section :accent="accent">
            <SectionHeader>
                <SectionTitle>Open orders</SectionTitle>
                <SectionDescription>Eleven part groups</SectionDescription>
                <SectionAction><button>All</button></SectionAction>
            </SectionHeader>
            <SectionContent><p>Rear wheel</p></SectionContent>
        </Section>`,
};

const Bare = {
    components: { Section, SectionContent, SectionHeader, SectionTitle },
    template: `
        <Section>
            <SectionHeader><SectionTitle>Open orders</SectionTitle></SectionHeader>
            <SectionContent><p>Rear wheel</p></SectionContent>
        </Section>`,
};

// The selector the bar's classes are gated on, taken from the production class string itself:
// `[[data-slot=section][data-brix-accent]>&]:before:w-[3px]` carries `[data-slot=section][data-brix-accent]>&`,
// and `&` is the header. A test that hard-coded this would pass whatever the component said.
const gateOf = (classes: string[]): string => {
    const bar = classes.find((c) => c.includes(':before:bg-accent-base'));
    const match = bar?.match(/^\[(.+)\]:before:/);
    if (!match?.[1]) throw new Error('the header carries no gated bar class');
    return match[1].replace('&', '[data-slot="section-header"]');
};

describe('Section', () => {
    // Fails if: SectionTitle/Description/Action/Content drop their <slot /> or their data-slot.
    it('renders the title, the description, the action and the content', () => {
        const wrapper = mount(Full);
        expect(wrapper.get('[data-slot="section-title"]').text()).toBe('Open orders');
        expect(wrapper.get('[data-slot="section-description"]').text()).toBe('Eleven part groups');
        expect(wrapper.get('[data-slot="section-action"]').text()).toBe('All');
        expect(wrapper.get('[data-slot="section-content"]').text()).toBe('Rear wheel');
    });

    // Fails if: SectionHeader renders a placeholder description element when none is passed.
    it('renders no description element when none is given', () => {
        const wrapper = mount(Bare);
        expect(wrapper.find('[data-slot="section-description"]').exists()).toBe(false);
    });

    // Fails if: SectionHeader renders a placeholder action element when none is passed.
    it('renders no action element when none is given', () => {
        const wrapper = mount(Bare);
        expect(wrapper.find('[data-slot="section-action"]').exists()).toBe(false);
    });

    // Fails if: `has-data-[slot=section-action]:grid-cols-[1fr_auto]` becomes a plain
    // `grid-cols-[1fr_auto]` (a column reserved with no action), or the description's row switch
    // is made unconditional.
    it('does not reserve the action column when there is no action', () => {
        const classes = mount(Bare).get('[data-slot="section-header"]').classes();
        expect(classes).toContain('has-data-[slot=section-action]:grid-cols-[1fr_auto]');
        expect(classes).toContain('has-data-[slot=section-description]:grid-rows-[auto_auto]');
        expect(classes).not.toContain('grid-cols-[1fr_auto]');
        expect(classes).not.toContain('grid-rows-[auto_auto]');
        // The switch looks at the section's own slot name, not Card's.
        expect(classes.some((c) => c.includes('card-action'))).toBe(false);
    });

    // jsdom resolves no theme stylesheet, so this cannot read a colour. It asserts the subtree
    // the component sets: the attribute carries the handed string, and the root names no colour.
    // The real reading lives in the contrast walk across the three themes on the playground page
    // (task 3). Note what it will find: `--accent-base` is bound to the brand at theme level in all
    // three themes, so the bar is drawn brand-coloured everywhere; only kingfisher ships accent
    // sets, so only there does the NAME change the colour.
    // Fails if: `data-brix-accent` is dropped or renamed, or the root reads a colour from the name
    // (e.g. `bg-accent-base` or a class built from the string).
    it('puts the accent on a data-brix-accent subtree and reads no colour itself', () => {
        const wrapper = mount(Full, { props: { accent: 'teal' } });
        expect(wrapper.get('[data-slot="section"]').attributes('data-brix-accent')).toBe('teal');
        const rootClasses = wrapper.get('[data-slot="section"]').classes();
        expect(rootClasses.filter((c) => /accent|teal/.test(c))).toEqual([]);
    });

    // Fails if: the bar's classes lose their parent-bound gate (e.g. back to the descendant form
    // `group-data-[accent]/section:before:*`, which leaks into nested sections), or the bar stops
    // using `--accent-base`.
    it('draws the accent bar only under a section that has an accent', () => {
        const header = mount(Bare).get('[data-slot="section-header"]').classes();
        const bar = header.filter((c) => c.includes('before:'));
        expect(bar).toContain('[[data-slot=section][data-brix-accent]>&]:before:bg-accent-base');
        expect(bar.every((c) => c.startsWith('[[data-slot=section][data-brix-accent]>&]:'))).toBe(
            true,
        );
        expect(
            mount(Bare).get('[data-slot="section"]').attributes('data-brix-accent'),
        ).toBeUndefined();
    });

    // `[[data-slot=section][data-brix-accent]>&]:` compiles to `[data-slot=section][data-brix-accent] > .target`, so this evaluates that very
    // selector against a real nested tree (jsdom has no stylesheet, but it does match selectors).
    // Verified in a browser: before the fix the inner header drew a 3px bar, after it none.
    // Fails if: the gate becomes a descendant selector (`group-data-[accent]/section:` form) or
    // the inner header stops being a direct child of its own section root.
    it('does not let an accented section’s bar reach an unaccented section nested in it', () => {
        const Nested = {
            components: { Section, SectionContent, SectionHeader, SectionTitle },
            template: `
                <Section accent="outer">
                    <SectionHeader><SectionTitle>Outer</SectionTitle></SectionHeader>
                    <SectionContent>
                        <Section>
                            <SectionHeader><SectionTitle>Inner</SectionTitle></SectionHeader>
                        </Section>
                    </SectionContent>
                </Section>`,
        };
        const [outer, inner] = mount(Nested).findAll('[data-slot="section-header"]');
        const gate = gateOf(outer!.classes());
        expect(outer!.element.matches(gate)).toBe(true);
        expect(inner!.element.matches(gate)).toBe(false);
        expect(
            inner!
                .classes()
                .filter((c) => c.startsWith('[[data-slot=section][data-brix-accent]>&]:')),
        ).not.toEqual([]);
    });

    // Fails if: the bar loses its width (zero-width bar), its absolute positioning, or its vertical
    // inset (so it no longer stretches to the header's height), or loses the left edge anchor.
    it('draws the bar 3px wide, absolutely placed and stretched to the header', () => {
        const classes = mount(Bare).get('[data-slot="section-header"]').classes();
        for (const c of ['w-[3px]', 'absolute', 'inset-y-0', 'left-0']) {
            expect(classes).toContain(`[[data-slot=section][data-brix-accent]>&]:before:${c}`);
        }
        // The pseudo-element is positioned against the header.
        expect(classes).toContain('relative');
    });

    // Fails if: the header loses `border-b` (the divider the record draws) or its border colour.
    it('draws the divider under the header', () => {
        const classes = mount(Bare).get('[data-slot="section-header"]').classes();
        expect(classes).toContain('border-b');
        expect(classes).toContain('border-border');
    });

    // Fails if: `:data-brix-accent="props.accent || undefined"` goes back to passing the raw prop, so
    // an empty name renders `data-brix-accent=""`, which `[data-brix-accent]` matches and turns the bar on.
    it('treats an empty accent as no accent', () => {
        const wrapper = mount(Full, { props: { accent: '' } });
        expect(wrapper.get('[data-slot="section"]').attributes('data-brix-accent')).toBeUndefined();
        expect(wrapper.get('[data-slot="section"]').element.hasAttribute('data-brix-accent')).toBe(
            false,
        );
    });

    // This pins the runtime only: the string arrives on the attribute unchanged, whatever it is.
    // That the prop is typed `string` and not a union is a type-level guarantee that is NOT tested
    // here (a union compiles to `{ type: String }` in Vue and would leave this green).
    // Fails if: the value is lower-cased, validated against a list, or remapped.
    it('passes any accent string through to the attribute unchanged', () => {
        for (const name of ['not-a-theme-colour-42', 'Two Words', 'ÄÖ']) {
            const wrapper = mount(Full, { props: { accent: name } });
            expect(wrapper.get('[data-slot="section"]').attributes('data-brix-accent')).toBe(name);
        }
    });

    // Fails if: `props.accent?.trim()` goes back to the raw prop, so a bound value that arrives as
    // blanks renders `data-brix-accent="  "`, which `[data-brix-accent]` matches and turns the bar on.
    it('treats a whitespace-only accent as no accent, and trims a padded one', () => {
        const blank = mount(Full, { props: { accent: '   ' } }).get('[data-slot="section"]');
        expect(blank.element.hasAttribute('data-brix-accent')).toBe(false);
        const padded = mount(Full, { props: { accent: ' amber ' } }).get('[data-slot="section"]');
        expect(padded.attributes('data-brix-accent')).toBe('amber');
    });

    // The gate requires the section ROOT, not any accented parent: an application's own
    // `data-brix-accent` wrapper (kingfisher.css documents that) must not sprout a bar on a header
    // placed directly under it. Evaluates the gate's compiled selector against a real tree.
    // Fails if: the gate goes back to `[[data-brix-accent]>&]`, matching any accented parent.
    it('draws no bar for a header whose accented parent is not a section', () => {
        const Wrapped = {
            components: { SectionHeader, SectionTitle },
            template: `<div data-brix-accent="teal"><SectionHeader><SectionTitle>T</SectionTitle></SectionHeader></div>`,
        };
        const header = mount(Wrapped).get('[data-slot="section-header"]');
        expect(header.element.matches(gateOf(header.classes()))).toBe(false);
        // The control: the same tree does match a gate that only asks for an accented parent.
        expect(header.element.matches('[data-brix-accent] > [data-slot="section-header"]')).toBe(
            true,
        );
    });

    // The top padding comes from the header when there is one and from the root when there is
    // not. Whether the `has-*` class compiles to a selector that can match is read from the
    // built stylesheet (task 3 fix wave), not from this assertion.
    // Fails if: the root goes back to `pb-4` alone (a headerless section's content sits against the
    // top border), or the switch that drops the top padding for a header is removed.
    it('pads the top of the root unless a direct-child header supplies it', () => {
        const classes = mount(Bare).get('[data-slot="section"]').classes();
        expect(classes).toContain('py-4');
        expect(classes).toContain('has-[>[data-slot=section-header]]:pt-0');
        expect(classes).not.toContain('pb-4');
    });

    // Fails if: the content gains a background, border, divider, gap or any other class.
    it('draws nothing inside its content region', () => {
        const content = mount(Full).get('[data-slot="section-content"]');
        expect(content.classes()).toEqual(['px-4']);
    });

    // Fails if: the root loses `bg-card`/`text-card-foreground`, `rounded-xl` or the border.
    it('carries Card’s surface, radius and the record’s border', () => {
        const classes = mount(Bare).get('[data-slot="section"]').classes();
        for (const c of [
            'bg-card',
            'text-card-foreground',
            'rounded-xl',
            'border',
            'border-border',
        ]) {
            expect(classes).toContain(c);
        }
    });

    // Fails if: the root's data-slot becomes `form-section` (or any other name). One exact
    // assertion also excludes every reserved name.
    it('does not claim the form-section slot', () => {
        expect(mount(Bare).get('[data-slot="section"]').attributes('data-slot')).toBe('section');
    });

    describe('SectionTitle as', () => {
        const levels = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;

        it('is a div by default', () => {
            expect(mount(SectionTitle, { slots: { default: 'Open orders' } }).element.tagName).toBe(
                'DIV',
            );
        });

        it.each(levels)('renders %s with the same slot and classes as the div', (level) => {
            const plain = mount(SectionTitle, { slots: { default: 'Open orders' } });
            const heading = mount(SectionTitle, {
                props: { as: level, class: 'mine' },
                attrs: { id: 'orders-title', 'aria-label': 'Orders' },
                slots: { default: 'Open orders' },
            });

            expect(heading.element.tagName).toBe(level.toUpperCase());
            expect(heading.attributes('data-slot')).toBe('section-title');
            expect(heading.classes()).toStrictEqual([...plain.classes(), 'mine']);
            expect(heading.attributes('id')).toBe('orders-title');
            expect(heading.attributes('aria-label')).toBe('Orders');
            expect(heading.text()).toBe('Open orders');
        });

        // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
        it('does not accept an element that is not a div or a heading', () => {
            // @ts-expect-error — `span` is not one of the elements a title can be
            const props: InstanceType<typeof SectionTitle>['$props'] = { as: 'span' };

            expect(props).toBeTruthy();
        });
    });
});

describe('Section, region', () => {
    const roots = (): HTMLElement[] => [
        ...(document.querySelectorAll('[data-slot="section"]') as NodeListOf<HTMLElement>),
    ];
    const titles = (el: ParentNode = document): HTMLElement[] => [
        ...(el.querySelectorAll('[data-slot="section-title"]') as NodeListOf<HTMLElement>),
    ];
    /** A section with its title inside `SectionHeader`, as the family is composed. */
    const header = (title: Record<string, unknown> = {}, text = 'Jobs'): VNodeChild =>
        h(SectionHeader, () => [h(SectionTitle, title, () => text)]);

    async function mountSection(render: () => VNodeChild) {
        const wrapper = mount(defineComponent({ setup: () => render }), {
            attachTo: document.body,
        });
        await nextTick();
        return wrapper;
    }

    it('changes nothing when no new prop is given', async () => {
        const wrapper = await mountSection(() => h(Section, () => [header()]));
        const [section] = roots();
        expect(section!.hasAttribute('role')).toBe(false);
        expect(section!.hasAttribute('aria-labelledby')).toBe(false);
        expect(titles()[0]!.hasAttribute('id')).toBe(false);
        wrapper.unmount();
    });

    it('is a region named by its title', async () => {
        const wrapper = await mountSection(() =>
            h(Section, { region: true }, () => [header({ as: 'h2' })]),
        );
        const [section] = roots();
        expect(section!.getAttribute('role')).toBe('region');
        expect(document.getElementById(section!.getAttribute('aria-labelledby')!)).toBe(
            titles()[0],
        );
        expect(titles()[0]!.tagName).toBe('H2');
        wrapper.unmount();
    });

    it('writes no role or name while no title is mounted, and follows a title that comes and goes', async () => {
        const shown = ref(false);
        const wrapper = await mountSection(() =>
            h(Section, { region: true }, () => [shown.value ? header() : null]),
        );
        const [section] = roots();
        expect(section!.hasAttribute('role')).toBe(false);
        shown.value = true;
        await nextTick();
        expect(section!.getAttribute('role')).toBe('region');
        expect(
            document.getElementById(section!.getAttribute('aria-labelledby')!)?.textContent,
        ).toBe('Jobs');
        shown.value = false;
        await nextTick();
        expect(section!.hasAttribute('role')).toBe(false);
        expect(section!.hasAttribute('aria-labelledby')).toBe(false);
        wrapper.unmount();
    });

    it('names the title by the id the consumer gives it', async () => {
        const wrapper = await mountSection(() =>
            h(Section, { region: true }, () => [header({ id: 'jobs-title' })]),
        );
        expect(roots()[0]!.getAttribute('aria-labelledby')).toBe('jobs-title');
        wrapper.unmount();
    });

    it("lets the consumer's own name win", async () => {
        const wrapper = await mountSection(() =>
            h(Section, { region: true, 'aria-label': 'Open jobs' }, () => [header()]),
        );
        const [section] = roots();
        expect(section!.getAttribute('role')).toBe('region');
        expect(section!.hasAttribute('aria-labelledby')).toBe(false);
        wrapper.unmount();
    });

    it('names the first of two titles only', async () => {
        const wrapper = await mountSection(() =>
            h(Section, { region: true }, () => [
                h(SectionHeader, () => [
                    h(SectionTitle, () => 'Jobs'),
                    h(SectionTitle, () => 'Second title'),
                ]),
            ]),
        );
        const [first, second] = titles();
        expect(roots()[0]!.getAttribute('aria-labelledby')).toBe(first!.id);
        expect(second!.hasAttribute('id')).toBe(false);
        wrapper.unmount();
    });

    it('a nested root without region keeps its title', async () => {
        const wrapper = await mountSection(() =>
            h(Section, { region: true }, () => [
                header({}, 'Outer'),
                h(SectionContent, () => [h(Section, () => [header({}, 'Inner')])]),
            ]),
        );
        const [outer, inner] = roots();
        const [outerTitle, innerTitle] = titles();
        expect(outer!.getAttribute('aria-labelledby')).toBe(outerTitle!.id);
        expect(inner!.hasAttribute('aria-labelledby')).toBe(false);
        expect(innerTitle!.hasAttribute('id')).toBe(false);
        wrapper.unmount();
    });

    it("a card's title never names the section", async () => {
        const wrapper = await mountSection(() =>
            h(Section, { region: true }, () => [
                header(),
                h(SectionContent, () => [h(Card, () => [h(CardTitle, () => 'Bench 2')])]),
            ]),
        );
        const [section] = roots();
        expect(
            document.getElementById(section!.getAttribute('aria-labelledby')!)?.textContent,
        ).toBe('Jobs');
        wrapper.unmount();
    });

    it('keeps the accent and its bar with region on', async () => {
        const wrapper = await mountSection(() =>
            h(Section, { region: true, accent: 'amber' }, () => [header()]),
        );
        const [section] = roots();
        expect(section!.getAttribute('data-brix-accent')).toBe('amber');
        expect(section!.getAttribute('role')).toBe('region');
        wrapper.unmount();
    });

    it('turns off when region turns off', async () => {
        const on = ref(true);
        const wrapper = await mountSection(() =>
            h(Section, { region: on.value }, () => [header()]),
        );
        expect(roots()[0]!.getAttribute('role')).toBe('region');
        on.value = false;
        await nextTick();
        expect(roots()[0]!.hasAttribute('role')).toBe(false);
        expect(roots()[0]!.hasAttribute('aria-labelledby')).toBe(false);
        expect(titles()[0]!.hasAttribute('id')).toBe(false);
        wrapper.unmount();
    });
    it('hands the name to the remaining title when the first is removed', async () => {
        const first = ref(true);
        const wrapper = await mountSection(() =>
            h(Section, { region: true }, () => [
                h(SectionHeader, () => [
                    first.value ? h(SectionTitle, () => 'Jobs') : null,
                    h(SectionTitle, () => 'Second title'),
                ]),
            ]),
        );
        first.value = false;
        await nextTick();
        await nextTick();
        const [remaining] = titles();
        expect(remaining!.textContent).toBe('Second title');
        expect(roots()[0]!.getAttribute('role')).toBe('region');
        expect(remaining!.id).not.toBe('');
        expect(roots()[0]!.getAttribute('aria-labelledby')).toBe(remaining!.id);
        wrapper.unmount();
    });

    it('leaves the ids the application generates elsewhere where they were', async () => {
        const Probe = defineComponent({ setup: () => () => h('i', { id: useId() }) });
        const probeIds = async (section: boolean): Promise<string[]> => {
            const wrapper = mount(
                defineComponent({
                    setup: () => () =>
                        h('div', [
                            section
                                ? h(Section, () => [header({}, 'Jobs'), h(Probe)])
                                : h('div', [h('div', 'Jobs'), h(Probe)]),
                            h(Probe),
                        ]),
                }),
            );
            await nextTick();
            const ids = [...wrapper.element.querySelectorAll('i')].map((el) => el.id);
            wrapper.unmount();
            return ids;
        };
        expect(await probeIds(true)).toEqual(await probeIds(false));
    });
});
