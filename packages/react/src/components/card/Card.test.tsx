import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef, StrictMode, useId, type ComponentType, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LinkDoorProvider, type LinkDoor } from '../../linkDoor';
import { StatTile } from '../stat-tile/StatTile';
import { Card } from './Card';
import { CardAction } from './CardAction';
import { CardContent } from './CardContent';
import { CardDescription } from './CardDescription';
import { CardFooter } from './CardFooter';
import { CardHeader } from './CardHeader';
import { CardTitle } from './CardTitle';
import {
    CARD_FOOTER_LINKED,
    CARD_LINK,
    CARD_LINK_ARROW,
    CARD_LINK_ARROW_WRAP,
    CARD_LINKED,
} from './cardLink';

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

describe('Card, link', () => {
    // Fails if: a card given neither `to` nor `href` draws anything it did not draw before.
    it('changes nothing without to or href', () => {
        const { container } = render(
            <Card>
                <CardHeader>
                    <CardTitle as="h3">Parts on the shelf</CardTitle>
                    <CardDescription>Tubes, chains and brake pads</CardDescription>
                    <CardAction>Edit</CardAction>
                </CardHeader>
                <CardContent>Forty items</CardContent>
                <CardFooter>Counted Monday</CardFooter>
            </Card>,
        );
        expect(container.innerHTML).toMatchInlineSnapshot(
            `"<div data-slot="card" data-size="default" class="ring-foreground/10 bg-card text-card-foreground gap-4 overflow-hidden rounded-xl py-4 text-sm ring-1 has-data-[slot=card-footer]:pb-0 has-[&gt;img:first-child]:pt-0 data-[size=sm]:gap-3 data-[size=sm]:py-3 data-[size=sm]:has-data-[slot=card-footer]:pb-0 *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl data-flush:gap-0 data-flush:py-0 data-[size=sm]:data-flush:gap-0 data-[size=sm]:data-flush:py-0 group/card flex flex-col"><div data-slot="card-header" class="gap-1 rounded-t-xl group-data-flush/card:py-4 group-data-[size=sm]/card:group-data-flush/card:py-3 px-4 group-data-[size=sm]/card:px-3 [.border-b]:pb-4 group-data-[size=sm]/card:[.border-b]:pb-3 group/card-header @container/card-header grid auto-rows-min items-start has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto]"><h3 data-slot="card-title" data-size="auto" class="font-heading leading-snug font-medium text-base group-data-[size=sm]/card:text-sm">Parts on the shelf</h3><div data-slot="card-description" class="text-muted-foreground text-sm">Tubes, chains and brake pads</div><div data-slot="card-action" class="col-start-2 row-span-2 row-start-1 self-start justify-self-end">Edit</div></div><div data-slot="card-content" class="px-4 group-data-[size=sm]/card:px-3 group-data-flush/card:pb-4 group-data-flush/card:first:pt-4 group-data-[size=sm]/card:group-data-flush/card:pb-3 group-data-[size=sm]/card:group-data-flush/card:first:pt-3">Forty items</div><div data-slot="card-footer" class="bg-muted/50 rounded-b-xl border-t p-4 group-data-[size=sm]/card:p-3 flex items-center">Counted Monday</div></div>"`,
        );
        expect(container.querySelector('[data-slot="card-link"]')).toBeNull();
    });

    const tokens = (value: string): string[] => value.split(/\s+/).filter(Boolean);
    const LINK = '[data-slot="card-link"]';
    const rootOf = (container: Element) => container.querySelector('[data-slot="card"]')!;

    /** A linked card, under a door when one is given, its title holding the shelf's words. */
    function linked(
        props: Record<string, unknown>,
        options: { door?: LinkDoor; body?: ReactNode } = {},
    ) {
        const body = options.body ?? (
            <CardHeader>
                <CardTitle as="h3">Parts on the shelf</CardTitle>
                <CardDescription>Tubes, chains and brake pads</CardDescription>
            </CardHeader>
        );
        const card = <Card {...props}>{body}</Card>;
        const drawn = render(
            options.door ? <LinkDoorProvider door={options.door}>{card}</LinkDoorProvider> : card,
        );
        // A press the link leaves to the browser is stopped past the card, so jsdom does not try
        // to follow it; a case reads `defaultPrevented` on the card, before this runs.
        drawn.container.addEventListener('click', (event) => event.preventDefault());
        return drawn;
    }

    // Fails if: an href is drawn anywhere but around the title's words, or the link takes a look.
    it("draws an href as a plain anchor around the title's words", () => {
        const { container } = linked({ href: '/parts' });
        const title = container.querySelector('h3')!;
        const anchors = title.querySelectorAll(LINK);
        expect(anchors).toHaveLength(1);
        const anchor = anchors[0]!;
        expect(anchor.tagName).toBe('A');
        expect(anchor.getAttribute('href')).toBe('/parts');
        expect(anchor.textContent).toBe('Parts on the shelf');
        expect(title.getAttribute('data-slot')).toBe('card-title');
        expect(tokens(anchor.className)).toEqual(tokens(CARD_LINK));
    });

    // Fails if: an address core refuses is drawn, or its card still takes the linked look.
    it("refuses an href core's rule refuses", () => {
        const { container } = linked({ href: 'javascript:alert(1)' });
        expect(container.querySelector(LINK)).toBeNull();
        const root = tokens(rootOf(container).className);
        for (const token of tokens(CARD_LINKED)) expect(root).not.toContain(token);
    });

    // Fails if: a string `to` needs a door to be drawn at all.
    it('draws a string to as an anchor with no door', () => {
        const { container } = linked({ to: '/jobs' });
        expect(container.querySelector(LINK)!.getAttribute('href')).toBe('/jobs');
    });

    // Fails if: a route object nobody can turn into an address draws a dead link or the look.
    it('draws nothing for a route object no link can be drawn for', () => {
        const { container } = linked({ to: { name: 'jobs' } });
        expect(container.querySelector(LINK)).toBeNull();
        expect(tokens(rootOf(container).className)).not.toContain('relative');
    });

    // Fails if: the door's component is not used, or loses the link's slot and classes.
    it("draws to through a door's component", () => {
        const FakeLink = ({ to, ...rest }: { to: string; [key: string]: unknown }) => (
            <a data-to={to} {...rest} />
        );
        const { container } = linked(
            { to: '/jobs' },
            { door: { component: FakeLink, prop: 'to' } },
        );
        const anchor = container.querySelector(LINK)!;
        expect(anchor.getAttribute('data-to')).toBe('/jobs');
        expect(tokens(anchor.className)).toEqual(tokens(CARD_LINK));
    });

    // Fails if: a plain press is not routed through the door, or a modified one is.
    it("routes a plain press through a door's navigate, and leaves a modified one", () => {
        const navigate = vi.fn();
        const { container } = linked({ to: '/jobs' }, { door: { navigate } });
        const anchor = container.querySelector(LINK)!;
        const plain = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
        fireEvent(anchor, plain);
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate.mock.calls[0]![0]).toBe('/jobs');
        expect(plain.defaultPrevented).toBe(true);
        fireEvent.click(anchor, { button: 0, ctrlKey: true });
        expect(navigate).toHaveBeenCalledTimes(1);
    });

    // Fails if: an `href`, which is data, is handed to a door's `navigate` or drawn through its
    // component instead of as a plain anchor the browser follows.
    it("draws an href past a door's navigate and component", () => {
        const navigate = vi.fn();
        const component = vi.fn(() => <span>never</span>);
        const { container } = linked({ href: '/parts' }, { door: { navigate, component } });
        const anchor = container.querySelector(LINK)!;
        expect(anchor.tagName).toBe('A');
        expect(anchor.getAttribute('href')).toBe('/parts');
        expect(component).not.toHaveBeenCalled();
        let prevented: boolean | undefined;
        rootOf(container).addEventListener('click', (event) => {
            prevented = event.defaultPrevented;
        });
        fireEvent.click(anchor, { button: 0 });
        expect(navigate).not.toHaveBeenCalled();
        expect(prevented).toBe(false);
    });

    // Fails if: a route object is not drawn at the address the door's `href` resolver gives it.
    it("draws a route object at the address the door's href gives it", () => {
        const navigate = vi.fn();
        const resolve = vi.fn((to: unknown) =>
            (to as { name?: string }).name === 'jobs' ? '/jobs' : null,
        );
        const { container } = linked(
            { to: { name: 'jobs' } },
            { door: { navigate, href: resolve } },
        );
        const anchor = container.querySelector(LINK)!;
        expect(anchor.getAttribute('href')).toBe('/jobs');
        expect(resolve).toHaveBeenCalledWith({ name: 'jobs' });
        fireEvent.click(anchor, { button: 0 });
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate.mock.calls[0]![0]).toEqual({ name: 'jobs' });
    });

    // Fails if: `href` wins over `to` when both are given.
    it('prefers to over href', () => {
        const { container } = linked({ to: '/jobs', href: '/parts' });
        expect(container.querySelector(LINK)!.getAttribute('href')).toBe('/jobs');
    });

    // Fails if: the linked card's hover ground drifts from the interactive stat tile's.
    it("takes the stat tile's hover ground and focus ring on a linked root", () => {
        const { container } = linked({ href: '/parts' });
        const root = tokens(rootOf(container).className);
        for (const token of tokens(CARD_LINKED)) expect(root).toContain(token);
        const tile = render(<StatTile label="Open jobs" value={23} to="/jobs" />);
        const tileRoot = tile.container.querySelector('[data-slot="stat-tile"]')!;
        const hover = (classes: string[]) => classes.filter((token) => token.startsWith('hover:'));
        expect(hover(root)).toEqual(hover(tokens(tileRoot.className)));
        expect(hover(root)).toHaveLength(1);
    });

    // Fails if: the action is not lifted above the link's cover, or is lifted on a plain card.
    it('lifts the action above the cover only in a linked card', () => {
        const body = (
            <CardHeader>
                <CardTitle>Parts</CardTitle>
                <CardAction>Edit</CardAction>
            </CardHeader>
        );
        const action = (container: Element) =>
            tokens(container.querySelector('[data-slot="card-action"]')!.className);
        expect(action(linked({ href: '/parts' }, { body }).container)).toContain('relative');
        cleanup();
        expect(action(linked({}, { body }).container)).not.toContain('relative');
    });

    // Fails if: a second title draws a second link once the first has claimed.
    it('draws the link in the first of two titles only, once mounted', () => {
        const { container } = linked(
            { href: '/parts' },
            {
                body: (
                    <>
                        <CardTitle>First</CardTitle>
                        <CardTitle>Second</CardTitle>
                    </>
                ),
            },
        );
        const anchors = container.querySelectorAll(LINK);
        expect(anchors).toHaveLength(1);
        expect(anchors[0]!.textContent).toBe('First');
    });

    // Fails if: a card whose first title leaves is left with no link.
    it('hands the link to the remaining title when the first is removed', () => {
        const body = (first: boolean) => (
            <Card href="/parts">
                {first ? <CardTitle>First</CardTitle> : null}
                <CardTitle>Second</CardTitle>
            </Card>
        );
        const { container, rerender } = render(body(true));
        rerender(body(false));
        const anchors = container.querySelectorAll(LINK);
        expect(anchors).toHaveLength(1);
        expect(anchors[0]!.textContent).toBe('Second');
    });

    // Fails if: an unlinked card inside a linked one takes the outer card's link.
    it("keeps the link out of a nested card's title", () => {
        const { container } = linked(
            { href: '/parts' },
            {
                body: (
                    <>
                        <CardTitle>Outer</CardTitle>
                        <Card>
                            <CardTitle>Inner</CardTitle>
                        </Card>
                    </>
                ),
            },
        );
        const inner = container.querySelectorAll('[data-slot="card"]')[1]!;
        expect(inner.querySelector(LINK)).toBeNull();
        expect(container.querySelectorAll(LINK)).toHaveLength(1);
    });

    // Fails if: the title that names the region is not the one that holds the link.
    it('names a region by the title that holds the link', () => {
        const { container } = linked({ region: true, href: '/parts' });
        const named = document.getElementById(rootOf(container).getAttribute('aria-labelledby')!);
        expect(named).not.toBeNull();
        expect(named!.querySelector(LINK)).not.toBeNull();
    });

    // Fails if: the link is missing from the markup a server would send.
    it('draws the link in a server render', () => {
        const html = renderToString(
            <Card href="/parts">
                <CardTitle>Parts on the shelf</CardTitle>
            </Card>,
        );
        expect(html).toContain('data-slot="card-link"');
        expect(html).toContain('href="/parts"');
    });

    // Fails if: `onNavigate` misses a plain press, takes a modified one, or loses to the door.
    it('hands a plain press on a string to to onNavigate', () => {
        const onNavigate = vi.fn();
        const navigate = vi.fn();
        const { container } = linked({ to: '/jobs', onNavigate }, { door: { navigate } });
        const anchor = container.querySelector(LINK)!;
        fireEvent.click(anchor, { button: 0 });
        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onNavigate.mock.calls[0]![0]).toBe('/jobs');
        expect(onNavigate.mock.calls[0]![1]).toHaveProperty('type', 'click');
        fireEvent.click(anchor, { button: 0, metaKey: true });
        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(navigate).not.toHaveBeenCalled();
    });

    // Fails if: an href is ever handed to `onNavigate`.
    it('never hands an href to onNavigate', () => {
        const onNavigate = vi.fn();
        const { container } = linked({ href: '/parts', onNavigate });
        fireEvent.click(container.querySelector(LINK)!, { button: 0 });
        expect(onNavigate).not.toHaveBeenCalled();
    });

    // Fails if: `onNavigate` lands on the root div as an unknown attribute.
    it('keeps onNavigate off the root', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const { container } = linked({ to: '/jobs', onNavigate: () => undefined });
        expect(rootOf(container).hasAttribute('onnavigate')).toBe(false);
        expect(error).not.toHaveBeenCalled();
        error.mockRestore();
    });

    // Fails if: a consumer's click on the card runs before the link has acted.
    it("runs a consumer's onClick on the card after the link has acted", () => {
        const order: string[] = [];
        const { container } = linked({
            to: '/jobs',
            onNavigate: () => order.push('navigate'),
            onClick: () => order.push('click'),
        });
        fireEvent.click(container.querySelector(LINK)!, { button: 0 });
        expect(order).toEqual(['navigate', 'click']);
    });

    // Fails if: a linked card's title loses its underline under the pointer or under keyboard
    // focus, the cue that is not colour beside the faint hover ground.
    it("underlines a linked card's title under the pointer and under keyboard focus", () => {
        for (const token of [
            'hover:underline',
            'focus-visible:underline',
            'underline-offset-4',
            'decoration-from-font',
        ])
            expect(tokens(CARD_LINK)).toContain(token);
        const { container } = linked({ href: '/parts' });
        expect(tokens(container.querySelector(LINK)!.className)).toEqual(tokens(CARD_LINK));
    });

    const ARROW = '[data-slot="card-link-arrow"]';
    const JOINER = '\u2060';

    // Fails if: a linked card draws an arrow nobody asked for.
    it('draws no arrow without arrow', () => {
        const { container } = linked({ href: '/parts' });
        expect(container.querySelector(ARROW)).toBeNull();
        expect(container.querySelector(LINK)!.textContent).toBe('Parts on the shelf');
    });

    // Fails if: the arrow is drawn outside the link, before the words, with no word joiner before
    // it, in a size that does not follow the title, or read out by assistive technology.
    it("draws the arrow inside the link after the title's words", () => {
        const { container } = linked({ href: '/parts', arrow: true });
        const anchor = container.querySelector(LINK)!;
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
        expect(container.querySelectorAll(ARROW)).toHaveLength(1);
    });

    // Fails if: the arrow or its word joiner adds anything to the link's name, which stays the
    // title's words alone.
    it("keeps the link's name to the title's words with an arrow", () => {
        render(
            <Card href="/parts" arrow>
                <CardTitle>Parts on the shelf</CardTitle>
            </Card>,
        );
        const link = screen.getByRole('link', { name: 'Parts on the shelf' });
        expect(link.getAttribute('data-slot')).toBe('card-link');
        expect(link.querySelector(ARROW)).not.toBeNull();
    });

    // Fails if: `arrow` draws a glyph on a card that is not a link, or in a second title that does
    // not draw the link. A refused address draws no link, so it draws no arrow either.
    it('draws the arrow only in the title that draws the link', () => {
        expect(linked({ arrow: true }).container.querySelector(ARROW)).toBeNull();
        cleanup();
        const refused = linked({ href: 'javascript:alert(1)', arrow: true });
        expect(refused.container.querySelector(LINK)).toBeNull();
        expect(refused.container.querySelector(ARROW)).toBeNull();
        cleanup();
        const body = (
            <>
                <CardTitle>First</CardTitle>
                <CardTitle>Second</CardTitle>
            </>
        );
        const { container } = linked({ href: '/parts', arrow: true }, { body });
        const arrows = container.querySelectorAll(ARROW);
        expect(arrows).toHaveLength(1);
        expect(arrows[0]!.closest(LINK)!.textContent).toBe(`First${JOINER}`);
    });

    // Fails if: a card's title reads the arrow of the card around it rather than its own card's.
    it("draws a nested linked card's title by its own card's arrow", () => {
        // A link inside a link is invalid markup, and React says so; the case is about the context.
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const body = (
            <>
                <CardTitle>Outer</CardTitle>
                <Card href="/inner">
                    <CardTitle>Inner</CardTitle>
                </Card>
            </>
        );
        const { container } = linked({ href: '/parts', arrow: true }, { body });
        error.mockRestore();
        const links = [...container.querySelectorAll(LINK)];
        expect(links.map((link) => link.getAttribute('href'))).toEqual(['/parts', '/inner']);
        expect(links[0]!.querySelector(ARROW)).not.toBeNull();
        expect(links[1]!.querySelector(ARROW)).toBeNull();
        expect(links[1]!.textContent).toBe('Inner');
    });

    // Fails if: the arrow or its word joiner is missing from the markup a server would send.
    it('draws the arrow and its word joiner in a server render', () => {
        const html = renderToString(
            <Card href="/parts" arrow>
                <CardTitle>Parts on the shelf</CardTitle>
            </Card>,
        );
        expect(html).toContain('data-slot="card-link-arrow"');
        expect(html).toContain('Parts on the shelf');
        // The joiner opens the arrow's hidden wrapper, which does not wrap.
        expect(html).toMatch(
            /<span (?=[^>]*aria-hidden="true")(?=[^>]*class="whitespace-nowrap")[^>]*>\u2060<svg[^>]*data-slot="card-link-arrow"/,
        );
    });

    const FOOTER = '[data-slot="card-footer"]';
    const footerOf = (container: Element) => tokens(container.querySelector(FOOTER)!.className);
    const withFooter = (footerClass?: string) => (
        <>
            <CardHeader>
                <CardTitle>Parts on the shelf</CardTitle>
            </CardHeader>
            <CardFooter className={footerClass}>Counted Monday</CardFooter>
        </>
    );

    // Fails if: a linked card's footer stays a translucent wash that composites over the hover
    // ground, where its secondary ink reads under 4.5.
    it("keeps a linked card's footer on its opaque rest ground", () => {
        const footer = footerOf(linked({ href: '/parts' }, { body: withFooter() }).container);
        for (const token of tokens(CARD_FOOTER_LINKED)) expect(footer).toContain(token);
        expect(footer).not.toContain('bg-muted/50');
    });

    // Fails if: an unlinked card's footer, or one in an unlinked card nested in a linked one,
    // takes the linked ground.
    it("leaves an unlinked card's footer as it was", () => {
        expect(footerOf(linked({}, { body: withFooter() }).container)).toContain('bg-muted/50');
        cleanup();
        const body = (
            <>
                <CardTitle>Outer</CardTitle>
                <Card>
                    <CardFooter>Counted Monday</CardFooter>
                </Card>
            </>
        );
        const inner = footerOf(linked({ href: '/parts' }, { body }).container);
        expect(inner).toContain('bg-muted/50');
        for (const token of tokens(CARD_FOOTER_LINKED)) expect(inner).not.toContain(token);
    });

    // Fails if: the family's linked ground outranks a background the caller gave the footer.
    it("lets a caller's background win on a linked card's footer", () => {
        const { container } = linked({ href: '/parts' }, { body: withFooter('bg-transparent') });
        const footer = footerOf(container);
        expect(footer).toContain('bg-transparent');
        for (const token of tokens(CARD_FOOTER_LINKED)) expect(footer).not.toContain(token);
    });
});
