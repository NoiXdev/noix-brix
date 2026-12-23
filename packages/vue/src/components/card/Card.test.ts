import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref, useId } from 'vue';
import type { VNode } from 'vue';
import { provideLinkDoor, type LinkDoor } from '../../linkDoor';
import StatTile from '../stat-tile/StatTile.vue';
import Card from './Card.vue';
import CardAction from './CardAction.vue';
import CardContent from './CardContent.vue';
import CardDescription from './CardDescription.vue';
import CardFooter from './CardFooter.vue';
import CardHeader from './CardHeader.vue';
import CardTitle from './CardTitle.vue';
import {
    CARD_FOOTER_LINKED,
    CARD_LINK,
    CARD_LINK_ARROW,
    CARD_LINK_ARROW_WRAP,
    CARD_LINKED,
} from './cardLink';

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

describe('Card, link', () => {
    // Fails if: a card given neither `to` nor `href` draws anything it did not draw before.
    it('changes nothing without to or href', async () => {
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(Card, () => [
                        h(CardHeader, () => [
                            h(CardTitle, { as: 'h3' }, () => 'Parts on the shelf'),
                            h(CardDescription, () => 'Tubes, chains and brake pads'),
                            h(CardAction, () => 'Edit'),
                        ]),
                        h(CardContent, () => 'Forty items'),
                        h(CardFooter, () => 'Counted Monday'),
                    ]),
            }),
            { attachTo: document.body },
        );
        await nextTick();
        expect(wrapper.html()).toMatchInlineSnapshot(`
          "<div data-slot="card" data-size="default" class="ring-foreground/10 bg-card text-card-foreground gap-4 overflow-hidden rounded-xl py-4 text-sm ring-1 has-data-[slot=card-footer]:pb-0 has-[&gt;img:first-child]:pt-0 data-[size=sm]:gap-3 data-[size=sm]:py-3 data-[size=sm]:has-data-[slot=card-footer]:pb-0 *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl data-flush:gap-0 data-flush:py-0 data-[size=sm]:data-flush:gap-0 data-[size=sm]:data-flush:py-0 group/card flex flex-col">
            <div data-slot="card-header" class="gap-1 rounded-t-xl group-data-flush/card:py-4 group-data-[size=sm]/card:group-data-flush/card:py-3 px-4 group-data-[size=sm]/card:px-3 [.border-b]:pb-4 group-data-[size=sm]/card:[.border-b]:pb-3 group/card-header @container/card-header grid auto-rows-min items-start has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto]">
              <h3 data-slot="card-title" data-size="auto" class="font-heading leading-snug font-medium text-base group-data-[size=sm]/card:text-sm">Parts on the shelf</h3>
              <div data-slot="card-description" class="text-muted-foreground text-sm">Tubes, chains and brake pads</div>
              <div data-slot="card-action" class="col-start-2 row-span-2 row-start-1 self-start justify-self-end">Edit</div>
            </div>
            <div data-slot="card-content" class="px-4 group-data-[size=sm]/card:px-3 group-data-flush/card:pb-4 group-data-flush/card:first:pt-4 group-data-[size=sm]/card:group-data-flush/card:pb-3 group-data-[size=sm]/card:group-data-flush/card:first:pt-3">Forty items</div>
            <div data-slot="card-footer" class="bg-muted/50 rounded-b-xl border-t p-4 group-data-[size=sm]/card:p-3 flex items-center">Counted Monday</div>
          </div>"
        `);
        expect(wrapper.find('[data-slot="card-link"]').exists()).toBe(false);
        wrapper.unmount();
    });

    const tokens = (value: string): string[] => value.split(/\s+/).filter(Boolean);
    const LINK = '[data-slot="card-link"]';

    /** A linked card under an optional door, its title holding `text`. */
    async function linked(
        props: Record<string, unknown>,
        options: { door?: LinkDoor; body?: () => VNode[] } = {},
    ) {
        const body =
            options.body ??
            (() => [
                h(CardHeader, () => [
                    h(CardTitle, { as: 'h3' }, () => 'Parts on the shelf'),
                    h(CardDescription, () => 'Tubes, chains and brake pads'),
                ]),
            ]);
        const wrapper = mount(
            defineComponent({
                setup() {
                    if (options.door) provideLinkDoor(options.door);
                    return () => h(Card, props, body);
                },
            }),
            { attachTo: document.body },
        );
        await nextTick();
        return wrapper;
    }

    // Fails if: an href is drawn anywhere but around the title's words, or the link takes a look.
    it("draws an href as a plain anchor around the title's words", async () => {
        const wrapper = await linked({ href: '/parts' });
        const title = wrapper.get('h3');
        const anchors = title.findAll(LINK);
        expect(anchors).toHaveLength(1);
        const anchor = anchors[0]!.element as HTMLAnchorElement;
        expect(anchor.tagName).toBe('A');
        expect(anchor.getAttribute('href')).toBe('/parts');
        expect(anchor.textContent).toBe('Parts on the shelf');
        expect(title.attributes('data-slot')).toBe('card-title');
        expect(tokens(anchor.className)).toEqual(tokens(CARD_LINK));
        wrapper.unmount();
    });

    // Fails if: an address core refuses is drawn, or its card still takes the linked look.
    it("refuses an href core's rule refuses", async () => {
        const wrapper = await linked({ href: 'javascript:alert(1)' });
        expect(wrapper.find(LINK).exists()).toBe(false);
        const root = tokens(wrapper.element.className);
        for (const token of tokens(CARD_LINKED)) expect(root).not.toContain(token);
        wrapper.unmount();
    });

    // Fails if: a string `to` needs a door or a router to be drawn at all.
    it('draws a string to as an anchor with no door and no router', async () => {
        const wrapper = await linked({ to: '/jobs' });
        expect(wrapper.get(LINK).attributes('href')).toBe('/jobs');
        wrapper.unmount();
    });

    // Fails if: a route object nobody can turn into an address draws a dead link or the look.
    it('draws nothing for a route object no link can be drawn for', async () => {
        const wrapper = await linked({ to: { name: 'jobs' } });
        expect(wrapper.find(LINK).exists()).toBe(false);
        expect(tokens(wrapper.element.className)).not.toContain('relative');
        wrapper.unmount();
    });

    // Fails if: the door's component is not used, or loses the link's slot and classes.
    it("draws to through a door's component", async () => {
        const FakeLink = defineComponent({
            props: { to: { type: String, default: '' } },
            setup:
                (props, { slots }) =>
                () =>
                    h('a', { 'data-to': props.to }, slots.default?.()),
        });
        const wrapper = await linked(
            { to: '/jobs' },
            { door: { component: FakeLink, prop: 'to' } },
        );
        const anchor = wrapper.get(LINK);
        expect(anchor.attributes('data-to')).toBe('/jobs');
        expect(tokens(anchor.classes().join(' '))).toEqual(tokens(CARD_LINK));
        wrapper.unmount();
    });

    // Fails if: a plain press is not routed through the door, or a modified one is.
    it("routes a plain press through a door's navigate, and leaves a modified one", async () => {
        const navigate = vi.fn();
        const wrapper = await linked({ to: '/jobs' }, { door: { navigate } });
        const anchor = wrapper.get(LINK).element;
        const plain = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
        anchor.dispatchEvent(plain);
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate.mock.calls[0]![0]).toBe('/jobs');
        expect(plain.defaultPrevented).toBe(true);
        const modified = new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            button: 0,
            ctrlKey: true,
        });
        // The browser's own follow is stopped here, past the link, so jsdom does not try it.
        wrapper.element.addEventListener('click', (event: Event) => event.preventDefault());
        anchor.dispatchEvent(modified);
        expect(navigate).toHaveBeenCalledTimes(1);
        wrapper.unmount();
    });

    // Fails if: an `href`, which is data, is handed to a door's `navigate` or drawn through its
    // component instead of as a plain anchor the browser follows.
    it("draws an href past a door's navigate and component", async () => {
        const navigate = vi.fn();
        const component = vi.fn(() => h('span', 'never'));
        const wrapper = await linked(
            { href: '/parts' },
            { door: { navigate, component: defineComponent({ setup: () => component }) } },
        );
        const anchor = wrapper.get(LINK).element as HTMLAnchorElement;
        expect(anchor.tagName).toBe('A');
        expect(anchor.getAttribute('href')).toBe('/parts');
        expect(component).not.toHaveBeenCalled();
        let prevented: boolean | undefined;
        wrapper.element.addEventListener('click', (event: Event) => {
            prevented = event.defaultPrevented;
            event.preventDefault();
        });
        anchor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        expect(navigate).not.toHaveBeenCalled();
        expect(prevented).toBe(false);
        wrapper.unmount();
    });

    // Fails if: a route object is not drawn at the address the door's `href` resolver gives it.
    it("draws a route object at the address the door's href gives it", async () => {
        const navigate = vi.fn();
        const resolve = vi.fn((to: unknown) =>
            (to as { name?: string }).name === 'jobs' ? '/jobs' : null,
        );
        const wrapper = await linked(
            { to: { name: 'jobs' } },
            { door: { navigate, href: resolve } },
        );
        const anchor = wrapper.get(LINK).element;
        expect(anchor.getAttribute('href')).toBe('/jobs');
        expect(resolve).toHaveBeenCalledWith({ name: 'jobs' });
        anchor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate.mock.calls[0]![0]).toEqual({ name: 'jobs' });
        wrapper.unmount();
    });

    // Fails if: `href` wins over `to` when both are given.
    it('prefers to over href', async () => {
        const wrapper = await linked({ to: '/jobs', href: '/parts' });
        expect(wrapper.get(LINK).attributes('href')).toBe('/jobs');
        wrapper.unmount();
    });

    // Fails if: the linked card's hover ground drifts from the interactive stat tile's.
    it("takes the stat tile's hover ground and focus ring on a linked root", async () => {
        const wrapper = await linked({ href: '/parts' });
        const root = tokens(wrapper.element.className);
        for (const token of tokens(CARD_LINKED)) expect(root).toContain(token);
        const tile = mount(StatTile, {
            attachTo: document.body,
            props: { label: 'Open jobs', value: 23, to: '/jobs' },
        });
        const hover = (classes: string[]) => classes.filter((token) => token.startsWith('hover:'));
        expect(hover(root)).toEqual(hover(tokens(tile.element.className)));
        expect(hover(root)).toHaveLength(1);
        tile.unmount();
        wrapper.unmount();
    });

    // Fails if: the action is not lifted above the link's cover, or is lifted on a plain card.
    it('lifts the action above the cover only in a linked card', async () => {
        const body = () => [
            h(CardHeader, () => [h(CardTitle, () => 'Parts'), h(CardAction, () => 'Edit')]),
        ];
        const withLink = await linked({ href: '/parts' }, { body });
        expect(withLink.get('[data-slot="card-action"]').classes()).toContain('relative');
        withLink.unmount();
        const without = await linked({}, { body });
        expect(without.get('[data-slot="card-action"]').classes()).not.toContain('relative');
        without.unmount();
    });

    // Fails if: a second title draws a second link once the first has claimed.
    it('draws the link in the first of two titles only, once mounted', async () => {
        const wrapper = await linked(
            { href: '/parts' },
            { body: () => [h(CardTitle, () => 'First'), h(CardTitle, () => 'Second')] },
        );
        await nextTick();
        const anchors = wrapper.findAll(LINK);
        expect(anchors).toHaveLength(1);
        expect(anchors[0]!.text()).toBe('First');
        wrapper.unmount();
    });

    // Fails if: a card whose first title leaves is left with no link.
    it('hands the link to the remaining title when the first is removed', async () => {
        const first = ref(true);
        const wrapper = await linked(
            { href: '/parts' },
            {
                body: () =>
                    [
                        first.value ? h(CardTitle, () => 'First') : null,
                        h(CardTitle, () => 'Second'),
                    ] as VNode[],
            },
        );
        await nextTick();
        first.value = false;
        await nextTick();
        await nextTick();
        const anchors = wrapper.findAll(LINK);
        expect(anchors).toHaveLength(1);
        expect(anchors[0]!.text()).toBe('Second');
        wrapper.unmount();
    });

    // Fails if: an unlinked card inside a linked one takes the outer card's link.
    it("keeps the link out of a nested card's title", async () => {
        const wrapper = await linked(
            { href: '/parts' },
            {
                body: () => [
                    h(CardTitle, () => 'Outer'),
                    h(Card, () => [h(CardTitle, () => 'Inner')]),
                ],
            },
        );
        await nextTick();
        const inner = wrapper.findAll('[data-slot="card"]')[1]!;
        expect(inner.find(LINK).exists()).toBe(false);
        expect(wrapper.findAll(LINK)).toHaveLength(1);
        wrapper.unmount();
    });

    // Fails if: the title that names the region is not the one that holds the link.
    it('names a region by the title that holds the link', async () => {
        const wrapper = await linked({ region: true, href: '/parts' });
        await nextTick();
        const named = document.getElementById(wrapper.attributes('aria-labelledby')!);
        expect(named).not.toBeNull();
        expect(named!.querySelector(LINK)).not.toBeNull();
        wrapper.unmount();
    });

    // Fails if: a linked card's title loses its underline under the pointer or under keyboard
    // focus, the cue that is not colour beside the faint hover ground.
    it("underlines a linked card's title under the pointer and under keyboard focus", async () => {
        for (const token of [
            'hover:underline',
            'focus-visible:underline',
            'underline-offset-4',
            'decoration-from-font',
        ])
            expect(tokens(CARD_LINK)).toContain(token);
        const wrapper = await linked({ href: '/parts' });
        expect(tokens(wrapper.get(LINK).element.className)).toEqual(tokens(CARD_LINK));
        wrapper.unmount();
    });

    const ARROW = '[data-slot="card-link-arrow"]';
    const JOINER = '\u2060';

    // Fails if: a linked card draws an arrow nobody asked for.
    it('draws no arrow without arrow', async () => {
        const wrapper = await linked({ href: '/parts' });
        expect(wrapper.find(ARROW).exists()).toBe(false);
        expect(wrapper.get(LINK).text()).toBe('Parts on the shelf');
        wrapper.unmount();
    });

    // Fails if: the arrow is drawn outside the link, before the words, with no word joiner before
    // it, in a size that does not follow the title, or read out by assistive technology.
    it("draws the arrow inside the link after the title's words", async () => {
        const wrapper = await linked({ href: '/parts', arrow: true });
        const anchor = wrapper.get(LINK).element;
        const hidden = anchor.lastElementChild!;
        expect(hidden.tagName.toLowerCase()).toBe('span');
        expect(hidden.getAttribute('aria-hidden')).toBe('true');
        expect(tokens(hidden.getAttribute('class')!)).toEqual(tokens(CARD_LINK_ARROW_WRAP));
        expect(tokens(CARD_LINK_ARROW_WRAP)).toEqual(['whitespace-nowrap']);
        expect(hidden.firstChild!.nodeType).toBe(Node.TEXT_NODE);
        expect(hidden.firstChild!.textContent).toBe(JOINER);
        const glyph = hidden.lastElementChild!;
        expect(hidden.children).toHaveLength(1);
        expect(glyph.getAttribute('data-slot')).toBe('card-link-arrow');
        expect(glyph.tagName.toLowerCase()).toBe('svg');
        expect(glyph.getAttribute('aria-hidden')).toBe('true');
        expect(glyph.getAttribute('focusable')).toBe('false');
        expect(glyph.getAttribute('stroke')).toBe('currentColor');
        expect(tokens(glyph.getAttribute('class')!).sort()).toEqual(tokens(CARD_LINK_ARROW).sort());
        // The words and the joiner touch, with no space between them.
        expect(anchor.textContent).toBe(`Parts on the shelf${JOINER}`);
        expect(wrapper.findAll(ARROW)).toHaveLength(1);
        wrapper.unmount();
    });

    /**
     * The name a link takes from its content, for markup of text and elements: its text, less any
     * subtree hidden with `aria-hidden`. The package carries no name computer, so this walks the
     * one rule the arrow's markup reaches.
     */
    const nameFromContent = (node: Node): string =>
        node.nodeType === Node.TEXT_NODE
            ? node.textContent!
            : node instanceof Element && node.getAttribute('aria-hidden') === 'true'
              ? ''
              : [...node.childNodes].map(nameFromContent).join('');

    // Fails if: the arrow or its word joiner adds anything to the link's name, which stays the
    // title's words alone.
    it("keeps the link's name to the title's words with an arrow", async () => {
        const wrapper = await linked({ href: '/parts', arrow: true });
        expect(nameFromContent(wrapper.get(LINK).element)).toBe('Parts on the shelf');
        wrapper.unmount();
    });

    // Fails if: `arrow` draws a glyph on a card that is not a link, or in a second title that does
    // not draw the link. A refused address draws no link, so it draws no arrow either.
    it('draws the arrow only in the title that draws the link', async () => {
        const plain = await linked({ arrow: true });
        expect(plain.find(ARROW).exists()).toBe(false);
        plain.unmount();
        const refused = await linked({ href: 'javascript:alert(1)', arrow: true });
        expect(refused.find(LINK).exists()).toBe(false);
        expect(refused.find(ARROW).exists()).toBe(false);
        refused.unmount();
        const two = await linked(
            { href: '/parts', arrow: true },
            { body: () => [h(CardTitle, () => 'First'), h(CardTitle, () => 'Second')] },
        );
        await nextTick();
        const arrows = two.findAll(ARROW);
        expect(arrows).toHaveLength(1);
        expect(arrows[0]!.element.closest(LINK)!.textContent).toBe(`First${JOINER}`);
        two.unmount();
    });

    // Fails if: a card's title reads the arrow of the card around it rather than its own card's.
    it("draws a nested linked card's title by its own card's arrow", async () => {
        const wrapper = await linked(
            { href: '/parts', arrow: true },
            {
                body: () => [
                    h(CardTitle, () => 'Outer'),
                    h(Card, { href: '/inner' }, () => [h(CardTitle, () => 'Inner')]),
                ],
            },
        );
        await nextTick();
        const links = wrapper.findAll(LINK).map((link) => link.element);
        expect(links.map((link) => link.getAttribute('href'))).toEqual(['/parts', '/inner']);
        expect(links[0]!.querySelector(ARROW)).not.toBeNull();
        expect(links[1]!.querySelector(ARROW)).toBeNull();
        expect(links[1]!.textContent).toBe('Inner');
        wrapper.unmount();
    });

    const FOOTER = '[data-slot="card-footer"]';
    const withFooter = (footerClass?: string) => () => [
        h(CardHeader, () => [h(CardTitle, () => 'Parts on the shelf')]),
        h(CardFooter, { class: footerClass }, () => 'Counted Monday'),
    ];

    // Fails if: a linked card's footer stays a translucent wash that composites over the hover
    // ground, where its secondary ink reads under 4.5.
    it("keeps a linked card's footer on its opaque rest ground", async () => {
        const wrapper = await linked({ href: '/parts' }, { body: withFooter() });
        const footer = tokens(wrapper.get(FOOTER).element.className);
        for (const token of tokens(CARD_FOOTER_LINKED)) expect(footer).toContain(token);
        expect(footer).not.toContain('bg-muted/50');
        wrapper.unmount();
    });

    // Fails if: an unlinked card's footer, or one in an unlinked card nested in a linked one,
    // takes the linked ground.
    it("leaves an unlinked card's footer as it was", async () => {
        const plain = await linked({}, { body: withFooter() });
        expect(tokens(plain.get(FOOTER).element.className)).toContain('bg-muted/50');
        plain.unmount();
        const nested = await linked(
            { href: '/parts' },
            {
                body: () => [
                    h(CardTitle, () => 'Outer'),
                    h(Card, () => [h(CardFooter, () => 'Counted Monday')]),
                ],
            },
        );
        const inner = tokens(nested.get(FOOTER).element.className);
        expect(inner).toContain('bg-muted/50');
        for (const token of tokens(CARD_FOOTER_LINKED)) expect(inner).not.toContain(token);
        nested.unmount();
    });

    // Fails if: the family's linked ground outranks a background the caller gave the footer.
    it("lets a caller's background win on a linked card's footer", async () => {
        const wrapper = await linked({ href: '/parts' }, { body: withFooter('bg-transparent') });
        const footer = tokens(wrapper.get(FOOTER).element.className);
        expect(footer).toContain('bg-transparent');
        for (const token of tokens(CARD_FOOTER_LINKED)) expect(footer).not.toContain(token);
        wrapper.unmount();
    });
});
