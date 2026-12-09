import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref, useId } from 'vue';
import Card from './Card.vue';
import CardAction from './CardAction.vue';
import CardContent from './CardContent.vue';
import CardDescription from './CardDescription.vue';
import CardFooter from './CardFooter.vue';
import CardHeader from './CardHeader.vue';
import CardTitle from './CardTitle.vue';

describe('Card', () => {
    it('composes header, title, description, action, content, and footer', () => {
        const wrapper = mount({
            components: {
                Card,
                CardHeader,
                CardTitle,
                CardDescription,
                CardAction,
                CardContent,
                CardFooter,
            },
            template: `
                <Card>
                    <CardHeader>
                        <CardTitle>Wheel truing</CardTitle>
                        <CardDescription>Rear wheel, spoke tension</CardDescription>
                        <CardAction>Edit</CardAction>
                    </CardHeader>
                    <CardContent>Due Friday</CardContent>
                    <CardFooter>48.00</CardFooter>
                </Card>`,
        });
        expect(wrapper.text()).toContain('Wheel truing');
        expect(wrapper.text()).toContain('Rear wheel, spoke tension');
        expect(wrapper.text()).toContain('Edit');
        expect(wrapper.text()).toContain('Due Friday');
        expect(wrapper.text()).toContain('48.00');
    });

    // The parts talk to each other through these attributes and nothing else: the header
    // turns into two columns only `has-data-[slot=card-action]`, grows a second row only
    // `has-data-[slot=card-description]`, and the card drops its bottom padding only
    // `has-data-[slot=card-footer]`. A typo in one of them costs the layout and no text.
    it.each([
        ['card', Card],
        ['card-header', CardHeader],
        ['card-title', CardTitle],
        ['card-description', CardDescription],
        ['card-action', CardAction],
        ['card-content', CardContent],
        ['card-footer', CardFooter],
    ])('marks the %s part for the selectors that key off it', (slot, component) => {
        expect(mount(component).attributes('data-slot')).toBe(slot);
    });

    // The card sizes its own title through a group class, and a group class outranks a
    // plain utility handed in through `class` — so a caller who wanted a figure tile (a
    // small card carrying one large number) silently got 14px instead. The `size` prop is
    // the way out, and it works by REPLACING the pair rather than adding to it.
    describe('CardTitle size', () => {
        const title = (cardProps: string, titleProps: string) =>
            mount({
                components: { Card, CardHeader, CardTitle },
                template: `
                    <Card ${cardProps}>
                        <CardHeader><CardTitle ${titleProps}>7</CardTitle></CardHeader>
                    </Card>`,
            }).get('[data-slot="card-title"]');

        /** Every type size on the element, including one carried by a variant. */
        const sizeClasses = (classes: string[]) =>
            classes.filter((name) => /(^|:)text-(xs|sm|base|lg|xl|2xl|3xl)$/.test(name));

        it('lets the card decide by default, and still shrinks on a small card', () => {
            const element = title('size="sm"', '');

            expect(element.attributes('data-size')).toBe('auto');
            expect(element.classes()).toContain('group-data-[size=sm]/card:text-sm');
            expect(element.classes()).toContain('text-base');
        });

        it("drops the card's group class entirely when a size is asked for", () => {
            const element = title('size="sm"', 'size="3xl"');

            expect(element.attributes('data-size')).toBe('3xl');
            expect(element.classes()).not.toContain('group-data-[size=sm]/card:text-sm');
            // One size on the element, and it is the one that was asked for: nothing is
            // left for the cascade to decide.
            expect(sizeClasses(element.classes())).toStrictEqual(['text-3xl']);
        });

        it('takes a size on a default card too, over the base size', () => {
            const element = title('', 'size="lg"');

            expect(sizeClasses(element.classes())).toStrictEqual(['text-lg']);
        });
    });

    describe('CardTitle as', () => {
        const levels = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;
        const base = () => mount(CardTitle, { props: { size: 'lg' }, slots: { default: 'Jobs' } });

        it('is a div by default', () => {
            expect(base().element.tagName).toBe('DIV');
        });

        it.each(levels)('renders %s with the same slot, size and classes as the div', (level) => {
            const plain = base();
            const heading = mount(CardTitle, {
                props: { as: level, size: 'lg', class: 'mine' },
                attrs: { id: 'jobs-title', 'aria-label': 'Jobs' },
                slots: { default: 'Jobs' },
            });

            expect(heading.element.tagName).toBe(level.toUpperCase());
            expect(heading.attributes('data-slot')).toBe('card-title');
            expect(heading.attributes('data-size')).toBe('lg');
            expect(heading.classes()).toStrictEqual([...plain.classes(), 'mine']);
            expect(heading.attributes('id')).toBe('jobs-title');
            expect(heading.attributes('aria-label')).toBe('Jobs');
            expect(heading.text()).toBe('Jobs');
        });

        // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
        it('does not accept an element that is not a div or a heading', () => {
            // @ts-expect-error — `span` is not one of the elements a title can be
            const props: InstanceType<typeof CardTitle>['$props'] = { as: 'span' };

            expect(props).toBeTruthy();
        });
    });
});

describe('Card, region', () => {
    const roots = (el: Element): HTMLElement[] => [
        ...(el.querySelectorAll('[data-slot="card"]') as NodeListOf<HTMLElement>),
    ];
    const titles = (el: Element): HTMLElement[] => [
        ...(el.querySelectorAll('[data-slot="card-title"]') as NodeListOf<HTMLElement>),
    ];

    /** One card, with a title when `title` is given. */
    async function mountCard(
        props: Record<string, unknown>,
        title?: Record<string, unknown> & { text?: string },
    ) {
        const { text = 'Bench 2', ...titleProps } = title ?? {};
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(Card, props, () => [
                        title ? h(CardTitle, titleProps, () => text) : null,
                        h(CardContent, () => 'Two jobs waiting'),
                    ]),
            }),
            { attachTo: document.body },
        );
        await nextTick();
        return wrapper;
    }

    it('changes nothing when no new prop is given', async () => {
        const wrapper = await mountCard({}, {});
        const [card] = roots(wrapper.element.parentElement!);
        expect(card!.hasAttribute('role')).toBe(false);
        expect(card!.hasAttribute('aria-labelledby')).toBe(false);
        expect(titles(card!)[0]!.hasAttribute('id')).toBe(false);
        wrapper.unmount();
    });

    it('is a region named by its title', async () => {
        const wrapper = await mountCard({ region: true }, { as: 'h3' });
        const card = wrapper.element as HTMLElement;
        const title = titles(card)[0]!;
        expect(card.getAttribute('role')).toBe('region');
        expect(document.getElementById(card.getAttribute('aria-labelledby')!)).toBe(title);
        expect(title.tagName).toBe('H3');
        wrapper.unmount();
    });

    it('writes no role or name while no title is mounted, and follows a title that comes and goes', async () => {
        const shown = ref(false);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(Card, { region: true }, () => [
                        shown.value ? h(CardTitle, () => 'Bench 2') : null,
                    ]),
            }),
            { attachTo: document.body },
        );
        const card = wrapper.element as HTMLElement;
        expect(card.hasAttribute('role')).toBe(false);
        expect(card.hasAttribute('aria-labelledby')).toBe(false);
        shown.value = true;
        await nextTick();
        expect(card.getAttribute('role')).toBe('region');
        expect(document.getElementById(card.getAttribute('aria-labelledby')!)?.textContent).toBe(
            'Bench 2',
        );
        shown.value = false;
        await nextTick();
        expect(card.hasAttribute('role')).toBe(false);
        expect(card.hasAttribute('aria-labelledby')).toBe(false);
        wrapper.unmount();
    });

    it('names the title by the id the consumer gives it', async () => {
        const wrapper = await mountCard({ region: true }, { id: 'bench-2-title' });
        const card = wrapper.element as HTMLElement;
        expect(card.getAttribute('aria-labelledby')).toBe('bench-2-title');
        expect(titles(card)[0]!.id).toBe('bench-2-title');
        wrapper.unmount();
    });

    it("lets the consumer's own name win", async () => {
        const labelled = await mountCard({ region: true, 'aria-label': 'Bench two' }, {});
        const card = labelled.element as HTMLElement;
        expect(card.getAttribute('role')).toBe('region');
        expect(card.getAttribute('aria-label')).toBe('Bench two');
        expect(card.hasAttribute('aria-labelledby')).toBe(false);
        labelled.unmount();
        const pointed = await mountCard({ region: true, 'aria-labelledby': 'elsewhere' }, {});
        expect(pointed.element.getAttribute('role')).toBe('region');
        expect(pointed.element.getAttribute('aria-labelledby')).toBe('elsewhere');
        pointed.unmount();
    });

    it('names the first of two titles only', async () => {
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(Card, { region: true }, () => [
                        h(CardTitle, () => 'Bench 2'),
                        h(CardTitle, () => 'Second title'),
                    ]),
            }),
            { attachTo: document.body },
        );
        await nextTick();
        const card = wrapper.element as HTMLElement;
        const [first, second] = titles(card);
        expect(card.getAttribute('aria-labelledby')).toBe(first!.id);
        expect(first!.id).not.toBe('');
        expect(second!.hasAttribute('id')).toBe(false);
        wrapper.unmount();
    });

    it('a nested root without region keeps its title', async () => {
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(Card, { region: true }, () => [
                        h(CardTitle, () => 'Outer'),
                        h(Card, () => [h(CardTitle, () => 'Inner')]),
                    ]),
            }),
            { attachTo: document.body },
        );
        await nextTick();
        const [outer, inner] = roots(wrapper.element.parentElement!);
        const [outerTitle, innerTitle] = titles(outer!);
        expect(outer!.getAttribute('aria-labelledby')).toBe(outerTitle!.id);
        expect(outerTitle!.textContent).toBe('Outer');
        expect(inner!.hasAttribute('aria-labelledby')).toBe(false);
        expect(inner!.hasAttribute('role')).toBe(false);
        expect(innerTitle!.hasAttribute('id')).toBe(false);
        wrapper.unmount();
    });

    it('turns off when region turns off', async () => {
        const on = ref(true);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(Card, { region: on.value }, () => [h(CardTitle, () => 'Bench 2')]),
            }),
            { attachTo: document.body },
        );
        await nextTick();
        const card = wrapper.element as HTMLElement;
        expect(card.getAttribute('role')).toBe('region');
        on.value = false;
        await nextTick();
        expect(card.hasAttribute('role')).toBe(false);
        expect(card.hasAttribute('aria-labelledby')).toBe(false);
        wrapper.unmount();
    });
    it('hands the name to the remaining title when the first is removed', async () => {
        const first = ref(true);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(Card, { region: true }, () => [
                        first.value ? h(CardTitle, () => 'Bench 2') : null,
                        h(CardTitle, () => 'Second title'),
                    ]),
            }),
            { attachTo: document.body },
        );
        await nextTick();
        const card = wrapper.element as HTMLElement;
        first.value = false;
        await nextTick();
        await nextTick();
        const [remaining] = titles(card);
        expect(remaining!.textContent).toBe('Second title');
        expect(card.getAttribute('role')).toBe('region');
        expect(remaining!.id).not.toBe('');
        expect(card.getAttribute('aria-labelledby')).toBe(remaining!.id);
        wrapper.unmount();
    });

    it('leaves the ids the application generates elsewhere where they were', async () => {
        const Probe = defineComponent({ setup: () => () => h('i', { id: useId() }) });
        const probeIds = async (card: boolean): Promise<string[]> => {
            const wrapper = mount(
                defineComponent({
                    setup: () => () =>
                        h('div', [
                            card
                                ? h(Card, () => [h(CardTitle, () => 'Bench 2'), h(Probe)])
                                : h('div', [h('div', 'Bench 2'), h(Probe)]),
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
