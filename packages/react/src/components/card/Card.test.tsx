import { cleanup, render } from '@testing-library/react';
import { createRef, StrictMode, useId, type ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { Card } from './Card';
import { CardAction } from './CardAction';
import { CardContent } from './CardContent';
import { CardDescription } from './CardDescription';
import { CardFooter } from './CardFooter';
import { CardHeader } from './CardHeader';
import { CardTitle } from './CardTitle';

afterEach(cleanup);

describe('Card', () => {
    it('composes header, title, description, action, content, and footer', () => {
        const { container } = render(
            <Card>
                <CardHeader>
                    <CardTitle>Wheel truing</CardTitle>
                    <CardDescription>Rear wheel, spoke tension</CardDescription>
                    <CardAction>Edit</CardAction>
                </CardHeader>
                <CardContent>Due Friday</CardContent>
                <CardFooter>48.00</CardFooter>
            </Card>,
        );
        const text = container.textContent ?? '';
        expect(text).toContain('Wheel truing');
        expect(text).toContain('Rear wheel, spoke tension');
        expect(text).toContain('Edit');
        expect(text).toContain('Due Friday');
        expect(text).toContain('48.00');
    });

    // The parts talk to each other through these attributes and nothing else: the header
    // turns into two columns only `has-data-[slot=card-action]`, grows a second row only
    // `has-data-[slot=card-description]`, and the card drops its bottom padding only
    // `has-data-[slot=card-footer]`. A typo in one of them costs the layout and no text.
    it.each<[string, ComponentType]>([
        ['card', Card],
        ['card-header', CardHeader],
        ['card-title', CardTitle],
        ['card-description', CardDescription],
        ['card-action', CardAction],
        ['card-content', CardContent],
        ['card-footer', CardFooter],
    ])('marks the %s part for the selectors that key off it', (slot, Component) => {
        const { container } = render(<Component />);
        expect((container.firstElementChild as HTMLElement).getAttribute('data-slot')).toBe(slot);
    });

    it('takes a size on the card, defaulting to default', () => {
        const { container } = render(
            <>
                <Card />
                <Card size="sm" />
            </>,
        );
        const [plain, small] = Array.from(container.children);
        expect(plain!.getAttribute('data-size')).toBe('default');
        expect(small!.getAttribute('data-size')).toBe('sm');
    });

    it('merges a caller className onto the part and passes DOM props through', () => {
        const { container } = render(
            <Card className="max-w-md" data-testid="card" id="job">
                <CardContent className="grid gap-2" />
            </Card>,
        );
        const card = container.firstElementChild as HTMLElement;
        expect(card.classList.contains('max-w-md')).toBe(true);
        expect(card.classList.contains('overflow-hidden')).toBe(true);
        expect(card.getAttribute('data-testid')).toBe('card');
        expect(card.id).toBe('job');
        expect(card.querySelector('[data-slot="card-content"]')!.classList.contains('grid')).toBe(
            true,
        );
    });

    // The card sizes its own title through a group class, and a group class outranks a
    // plain utility handed in through `className` — so a caller who wanted a figure tile (a
    // small card carrying one large number) silently got 14px instead. The `size` prop is
    // the way out, and it works by REPLACING the pair rather than adding to it.
    describe('CardTitle size', () => {
        const title = (cardSize: 'default' | 'sm', titleSize?: 'lg' | '3xl'): HTMLElement => {
            const { container } = render(
                <Card size={cardSize}>
                    <CardHeader>
                        <CardTitle size={titleSize}>7</CardTitle>
                    </CardHeader>
                </Card>,
            );
            return container.querySelector('[data-slot="card-title"]') as HTMLElement;
        };

        /** Every type size on the element, including one carried by a variant. */
        const sizeClasses = (element: HTMLElement) =>
            Array.from(element.classList).filter((name) =>
                /(^|:)text-(xs|sm|base|lg|xl|2xl|3xl)$/.test(name),
            );

        it('lets the card decide by default, and still shrinks on a small card', () => {
            const element = title('sm');

            expect(element.getAttribute('data-size')).toBe('auto');
            expect(element.classList.contains('group-data-[size=sm]/card:text-sm')).toBe(true);
            expect(element.classList.contains('text-base')).toBe(true);
        });

        it("drops the card's group class entirely when a size is asked for", () => {
            const element = title('sm', '3xl');

            expect(element.getAttribute('data-size')).toBe('3xl');
            expect(element.classList.contains('group-data-[size=sm]/card:text-sm')).toBe(false);
            // One size on the element, and it is the one that was asked for: nothing is
            // left for the cascade to decide.
            expect(sizeClasses(element)).toStrictEqual(['text-3xl']);
        });

        it('takes a size on a default card too, over the base size', () => {
            expect(sizeClasses(title('default', 'lg'))).toStrictEqual(['text-lg']);
        });
    });

    describe('CardTitle as', () => {
        const levels = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;

        it('is a div by default', () => {
            const { getByText } = render(<CardTitle>Jobs</CardTitle>);

            expect(getByText('Jobs').tagName).toBe('DIV');
        });

        it.each(levels)('renders %s with the same slot, size and classes as the div', (level) => {
            const plain = render(<CardTitle size="lg">Plain</CardTitle>).getByText('Plain');
            const heading = render(
                <CardTitle as={level} size="lg" className="mine" id="jobs-title" aria-label="Jobs">
                    Heading
                </CardTitle>,
            ).getByText('Heading');

            expect(heading.tagName).toBe(level.toUpperCase());
            expect(heading.getAttribute('data-slot')).toBe('card-title');
            expect(heading.getAttribute('data-size')).toBe('lg');
            expect(Array.from(heading.classList)).toStrictEqual([
                ...Array.from(plain.classList),
                'mine',
            ]);
            expect(heading.id).toBe('jobs-title');
            expect(heading.getAttribute('aria-label')).toBe('Jobs');
        });

        it('hands a ref the heading element', () => {
            const ref = createRef<HTMLDivElement>();
            render(
                <CardTitle as="h2" ref={ref}>
                    Jobs
                </CardTitle>,
            );

            expect(ref.current?.tagName).toBe('H2');
        });

        // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
        it('does not accept an element that is not a div or a heading', () => {
            // @ts-expect-error — `span` is not one of the elements a title can be
            const element = <CardTitle as="span">Jobs</CardTitle>;

            expect(element).toBeTruthy();
        });
    });
});

describe('Card, region', () => {
    const roots = (): HTMLElement[] => [
        ...(document.querySelectorAll('[data-slot="card"]') as NodeListOf<HTMLElement>),
    ];
    const titles = (el: ParentNode = document): HTMLElement[] => [
        ...(el.querySelectorAll('[data-slot="card-title"]') as NodeListOf<HTMLElement>),
    ];

    it('changes nothing when no new prop is given', () => {
        render(
            <Card>
                <CardTitle>Bench 2</CardTitle>
            </Card>,
        );
        const [card] = roots();
        expect(card!.hasAttribute('role')).toBe(false);
        expect(card!.hasAttribute('aria-labelledby')).toBe(false);
        expect(titles()[0]!.hasAttribute('id')).toBe(false);
    });

    it('is a region named by its title', () => {
        render(
            <Card region>
                <CardTitle as="h3">Bench 2</CardTitle>
            </Card>,
        );
        const [card] = roots();
        const title = titles()[0]!;
        expect(card!.getAttribute('role')).toBe('region');
        expect(document.getElementById(card!.getAttribute('aria-labelledby')!)).toBe(title);
        expect(title.tagName).toBe('H3');
    });

    it('writes no role or name while no title is mounted, and follows a title that comes and goes', () => {
        const view = render(<Card region>{null}</Card>);
        const [card] = roots();
        expect(card!.hasAttribute('role')).toBe(false);
        expect(card!.hasAttribute('aria-labelledby')).toBe(false);
        view.rerender(
            <Card region>
                <CardTitle>Bench 2</CardTitle>
            </Card>,
        );
        expect(card!.getAttribute('role')).toBe('region');
        expect(document.getElementById(card!.getAttribute('aria-labelledby')!)?.textContent).toBe(
            'Bench 2',
        );
        view.rerender(<Card region>{null}</Card>);
        expect(card!.hasAttribute('role')).toBe(false);
        expect(card!.hasAttribute('aria-labelledby')).toBe(false);
    });

    it('names the title by the id the consumer gives it', () => {
        render(
            <Card region>
                <CardTitle id="bench-2-title">Bench 2</CardTitle>
            </Card>,
        );
        expect(roots()[0]!.getAttribute('aria-labelledby')).toBe('bench-2-title');
        expect(titles()[0]!.id).toBe('bench-2-title');
    });

    it("lets the consumer's own name win", () => {
        const view = render(
            <Card region aria-label="Bench two">
                <CardTitle>Bench 2</CardTitle>
            </Card>,
        );
        let card = roots()[0]!;
        expect(card.getAttribute('role')).toBe('region');
        expect(card.getAttribute('aria-label')).toBe('Bench two');
        expect(card.hasAttribute('aria-labelledby')).toBe(false);
        view.unmount();
        render(
            <Card region aria-labelledby="elsewhere">
                <CardTitle>Bench 2</CardTitle>
            </Card>,
        );
        card = roots()[0]!;
        expect(card.getAttribute('role')).toBe('region');
        expect(card.getAttribute('aria-labelledby')).toBe('elsewhere');
    });

    it('names the first of two titles only', () => {
        render(
            <Card region>
                <CardTitle>Bench 2</CardTitle>
                <CardTitle>Second title</CardTitle>
            </Card>,
        );
        const [first, second] = titles();
        expect(first!.id).not.toBe('');
        expect(roots()[0]!.getAttribute('aria-labelledby')).toBe(first!.id);
        expect(second!.hasAttribute('id')).toBe(false);
    });

    it('a nested root without region keeps its title', () => {
        render(
            <Card region>
                <CardTitle>Outer</CardTitle>
                <Card>
                    <CardTitle>Inner</CardTitle>
                </Card>
            </Card>,
        );
        const [outer, inner] = roots();
        const [outerTitle, innerTitle] = titles();
        expect(outer!.getAttribute('aria-labelledby')).toBe(outerTitle!.id);
        expect(inner!.hasAttribute('aria-labelledby')).toBe(false);
        expect(inner!.hasAttribute('role')).toBe(false);
        expect(innerTitle!.hasAttribute('id')).toBe(false);
    });

    it('turns off when region turns off', () => {
        const view = render(
            <Card region>
                <CardTitle>Bench 2</CardTitle>
            </Card>,
        );
        expect(roots()[0]!.getAttribute('role')).toBe('region');
        view.rerender(
            <Card>
                <CardTitle>Bench 2</CardTitle>
            </Card>,
        );
        expect(roots()[0]!.hasAttribute('role')).toBe(false);
        expect(roots()[0]!.hasAttribute('aria-labelledby')).toBe(false);
        expect(titles()[0]!.hasAttribute('id')).toBe(false);
    });

    it('keeps its name through a double mount under StrictMode', () => {
        render(
            <StrictMode>
                <Card region>
                    <CardTitle>Bench 2</CardTitle>
                    <CardTitle>Second title</CardTitle>
                </Card>
            </StrictMode>,
        );
        const [first, second] = titles();
        expect(roots()[0]!.getAttribute('role')).toBe('region');
        expect(roots()[0]!.getAttribute('aria-labelledby')).toBe(first!.id);
        expect(second!.hasAttribute('id')).toBe(false);
    });
    it('hands the name to the remaining title when the first is removed', () => {
        const view = render(
            <Card region>
                <CardTitle key="first">Bench 2</CardTitle>
                <CardTitle key="second">Second title</CardTitle>
            </Card>,
        );
        view.rerender(
            <Card region>
                <CardTitle key="second">Second title</CardTitle>
            </Card>,
        );
        const [remaining] = titles();
        expect(remaining!.textContent).toBe('Second title');
        expect(roots()[0]!.getAttribute('role')).toBe('region');
        expect(remaining!.id).not.toBe('');
        expect(roots()[0]!.getAttribute('aria-labelledby')).toBe(remaining!.id);
    });

    it('leaves the ids React generates elsewhere where they were', () => {
        function Probe() {
            return <i id={useId()} />;
        }
        const withCard = renderToString(
            <div>
                <Card>
                    <CardTitle>Bench 2</CardTitle>
                    <Probe />
                </Card>
                <Probe />
            </div>,
        );
        const without = renderToString(
            <div>
                <div>
                    <div>Bench 2</div>
                    <Probe />
                </div>
                <Probe />
            </div>,
        );
        const ids = (html: string) => [...html.matchAll(/<i id="([^"]+)"/g)].map((m) => m[1]);
        expect(ids(withCard)).toEqual(ids(without));
    });
});
