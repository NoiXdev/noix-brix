import { mount } from '@vue/test-utils';
import { h } from 'vue';
import { describe, expect, it } from 'vitest';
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
            const take = (): unknown =>
                // @ts-expect-error — `span` is not one of the elements a title can be
                h(CardTitle, { as: 'span' });

            expect(take).toBeTypeOf('function');
        });
    });
});
