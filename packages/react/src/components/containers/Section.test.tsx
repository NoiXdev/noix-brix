import { createRef, StrictMode, useId } from 'react';
import { renderToString } from 'react-dom/server';
import { Card } from '../card/Card';
import { CardTitle } from '../card/CardTitle';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Section } from './Section';
import { SectionAction } from './SectionAction';
import { SectionContent } from './SectionContent';
import { SectionDescription } from './SectionDescription';
import { SectionHeader } from './SectionHeader';
import { SectionTitle } from './SectionTitle';

afterEach(cleanup);

function Full({ accent }: { accent?: string }) {
    return (
        <Section accent={accent}>
            <SectionHeader>
                <SectionTitle>Open orders</SectionTitle>
                <SectionDescription>Eleven part groups</SectionDescription>
                <SectionAction>
                    <button>All</button>
                </SectionAction>
            </SectionHeader>
            <SectionContent>
                <p>Rear wheel</p>
            </SectionContent>
        </Section>
    );
}

function Bare() {
    return (
        <Section>
            <SectionHeader>
                <SectionTitle>Open orders</SectionTitle>
            </SectionHeader>
            <SectionContent>
                <p>Rear wheel</p>
            </SectionContent>
        </Section>
    );
}

const slot = (container: HTMLElement, name: string) =>
    container.querySelector<HTMLElement>(`[data-slot="${name}"]`)!;
const classesOf = (el: Element) => Array.from(el.classList);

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
    // Fails if: SectionTitle/Description/Action/Content drop their children or their data-slot.
    it('renders the title, the description, the action and the content', () => {
        const { container } = render(<Full />);
        expect(slot(container, 'section-title').textContent).toBe('Open orders');
        expect(slot(container, 'section-description').textContent).toBe('Eleven part groups');
        expect(slot(container, 'section-action').textContent).toBe('All');
        expect(slot(container, 'section-content').textContent).toBe('Rear wheel');
    });

    // Fails if: SectionHeader renders a placeholder description element when none is passed.
    it('renders no description element when none is given', () => {
        const { container } = render(<Bare />);
        expect(container.querySelector('[data-slot="section-description"]')).toBeNull();
    });

    // Fails if: SectionHeader renders a placeholder action element when none is passed.
    it('renders no action element when none is given', () => {
        const { container } = render(<Bare />);
        expect(container.querySelector('[data-slot="section-action"]')).toBeNull();
    });

    // Fails if: `has-data-[slot=section-action]:grid-cols-[1fr_auto]` becomes a plain
    // `grid-cols-[1fr_auto]` (a column reserved with no action), or the description's row switch
    // is made unconditional.
    it('does not reserve the action column when there is no action', () => {
        const { container } = render(<Bare />);
        const classes = classesOf(slot(container, 'section-header'));
        expect(classes).toContain('has-data-[slot=section-action]:grid-cols-[1fr_auto]');
        expect(classes).toContain('has-data-[slot=section-description]:grid-rows-[auto_auto]');
        expect(classes).not.toContain('grid-cols-[1fr_auto]');
        expect(classes).not.toContain('grid-rows-[auto_auto]');
        // The switch looks at the section's own slot name, not Card's.
        expect(classes.some((c) => c.includes('card-action'))).toBe(false);
    });

    // jsdom resolves no theme stylesheet, so this cannot read a colour. It asserts the subtree
    // the component sets: the attribute carries the handed string, and the root names no colour.
    // The real reading lives in the contrast walk across the three themes on the playground page.
    // Note what it finds: `--accent-base` is bound to the brand at theme level in all three
    // themes, so the bar is drawn brand-coloured everywhere; only kingfisher ships accent sets, so
    // only there does the NAME change the colour.
    // Fails if: `data-brix-accent` is dropped or renamed, or the root reads a colour from the name
    // (e.g. `bg-accent-base` or a class built from the string).
    it('puts the accent on a data-brix-accent subtree and reads no colour itself', () => {
        const { container } = render(<Full accent="teal" />);
        const root = slot(container, 'section');
        expect(root.getAttribute('data-brix-accent')).toBe('teal');
        expect(classesOf(root).filter((c) => /accent|teal/.test(c))).toEqual([]);
    });

    // Fails if: the bar's classes lose their parent-bound gate (e.g. back to the descendant form
    // `group-data-[accent]/section:before:*`, which leaks into nested sections), or the bar stops
    // using `--accent-base`.
    it('draws the accent bar only under a section that has an accent', () => {
        const { container } = render(<Bare />);
        const bar = classesOf(slot(container, 'section-header')).filter((c) =>
            c.includes('before:'),
        );
        expect(bar).toContain('[[data-slot=section][data-brix-accent]>&]:before:bg-accent-base');
        expect(bar.every((c) => c.startsWith('[[data-slot=section][data-brix-accent]>&]:'))).toBe(
            true,
        );
        expect(slot(container, 'section').hasAttribute('data-brix-accent')).toBe(false);
    });

    // `[[data-slot=section][data-brix-accent]>&]:` compiles to `[data-slot=section][data-brix-accent] > .target`, so this evaluates that very
    // selector against a real nested tree (jsdom has no stylesheet, but it does match selectors).
    // Fails if: the gate becomes a descendant selector (`group-data-[accent]/section:` form) or
    // the inner header stops being a direct child of its own section root.
    it('does not let an accented section’s bar reach an unaccented section nested in it', () => {
        const { container } = render(
            <Section accent="outer">
                <SectionHeader>
                    <SectionTitle>Outer</SectionTitle>
                </SectionHeader>
                <SectionContent>
                    <Section>
                        <SectionHeader>
                            <SectionTitle>Inner</SectionTitle>
                        </SectionHeader>
                    </Section>
                </SectionContent>
            </Section>,
        );
        const [outer, inner] = Array.from(
            container.querySelectorAll('[data-slot="section-header"]'),
        );
        const gate = gateOf(classesOf(outer!));
        expect(outer!.matches(gate)).toBe(true);
        expect(inner!.matches(gate)).toBe(false);
        expect(
            classesOf(inner!).filter((c) =>
                c.startsWith('[[data-slot=section][data-brix-accent]>&]:'),
            ),
        ).not.toEqual([]);
    });

    // Fails if: the bar loses its width (zero-width bar), its absolute positioning, or its vertical
    // inset (so it no longer stretches to the header's height), or loses the left edge anchor.
    it('draws the bar 3px wide, absolutely placed and stretched to the header', () => {
        const { container } = render(<Bare />);
        const classes = classesOf(slot(container, 'section-header'));
        for (const c of ['w-[3px]', 'absolute', 'inset-y-0', 'left-0']) {
            expect(classes).toContain(`[[data-slot=section][data-brix-accent]>&]:before:${c}`);
        }
        // The pseudo-element is positioned against the header.
        expect(classes).toContain('relative');
    });

    // Fails if: the header loses `border-b` (the divider the record draws) or its border colour.
    it('draws the divider under the header', () => {
        const { container } = render(<Bare />);
        const classes = classesOf(slot(container, 'section-header'));
        expect(classes).toContain('border-b');
        expect(classes).toContain('border-border');
    });

    // Fails if: `data-brix-accent={accent?.trim() || undefined}` goes back to passing the raw prop,
    // so an empty name renders `data-brix-accent=""`, which `[data-brix-accent]` matches and turns
    // the bar on.
    it('treats an empty accent as no accent', () => {
        const { container } = render(<Full accent="" />);
        expect(slot(container, 'section').hasAttribute('data-brix-accent')).toBe(false);
    });

    // This pins the runtime only: the string arrives on the attribute unchanged, whatever it is.
    // That the prop is typed `string` and not a union is held by the type check, not by this case:
    // a union would reject every value below at compile time while leaving this case green.
    // Fails if: the value is lower-cased, validated against a list, or remapped.
    it('passes any accent string through to the attribute unchanged', () => {
        for (const name of ['not-a-theme-colour-42', 'Two Words', 'ÄÖ']) {
            const { container, unmount } = render(<Full accent={name} />);
            expect(slot(container, 'section').getAttribute('data-brix-accent')).toBe(name);
            unmount();
        }
    });

    // Fails if: `accent?.trim()` goes back to the raw prop, so a bound value that arrives as blanks
    // renders `data-brix-accent="  "`, which `[data-brix-accent]` matches and turns the bar on.
    it('treats a whitespace-only accent as no accent, and trims a padded one', () => {
        const blank = render(<Full accent="   " />);
        expect(slot(blank.container, 'section').hasAttribute('data-brix-accent')).toBe(false);
        blank.unmount();
        const padded = render(<Full accent=" amber " />);
        expect(slot(padded.container, 'section').getAttribute('data-brix-accent')).toBe('amber');
    });

    // The gate requires the section ROOT, not any accented parent: an application's own
    // `data-brix-accent` wrapper (kingfisher.css documents that) must not sprout a bar on a header
    // placed directly under it. Evaluates the gate's compiled selector against a real tree.
    // Fails if: the gate goes back to `[[data-brix-accent]>&]`, matching any accented parent.
    it('draws no bar for a header whose accented parent is not a section', () => {
        const { container } = render(
            <div data-brix-accent="teal">
                <SectionHeader>
                    <SectionTitle>T</SectionTitle>
                </SectionHeader>
            </div>,
        );
        const header = slot(container, 'section-header');
        expect(header.matches(gateOf(classesOf(header)))).toBe(false);
        // The control: the same tree does match a gate that only asks for an accented parent.
        expect(header.matches('[data-brix-accent] > [data-slot="section-header"]')).toBe(true);
    });

    // The top padding comes from the header when there is one and from the root when there is
    // not. Whether the `has-*` class compiles to a selector that can match is read from the
    // built stylesheet, not from this assertion.
    // Fails if: the root goes back to `pb-4` alone (a headerless section's content sits against the
    // top border), or the switch that drops the top padding for a header is removed.
    it('pads the top of the root unless a direct-child header supplies it', () => {
        const { container } = render(<Bare />);
        const classes = classesOf(slot(container, 'section'));
        expect(classes).toContain('py-4');
        expect(classes).toContain('has-[>[data-slot=section-header]]:pt-0');
        expect(classes).not.toContain('pb-4');
    });

    // Fails if: the content gains a background, border, divider, gap or any other class.
    it('draws nothing inside its content region', () => {
        const { container } = render(<Full />);
        expect(classesOf(slot(container, 'section-content'))).toEqual(['px-4']);
    });

    // Fails if: the root loses `bg-card`/`text-card-foreground`, `rounded-xl` or the border.
    it('carries Card’s surface, radius and the record’s border', () => {
        const { container } = render(<Bare />);
        const classes = classesOf(slot(container, 'section'));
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
        const { container } = render(<Bare />);
        expect(slot(container, 'section').getAttribute('data-slot')).toBe('section');
    });

    it.each([
        ['section', Section, 'rounded-xl', 'rounded-md'],
        ['section-header', SectionHeader, 'p-4', 'p-2'],
        ['section-title', SectionTitle, 'text-base', 'text-xl'],
        ['section-description', SectionDescription, 'text-sm', 'text-xs'],
        ['section-action', SectionAction, 'self-start', 'self-end'],
        ['section-content', SectionContent, 'px-4', 'px-8'],
    ] as const)(
        'lets a consumer className win on %s, lands a data attribute and keeps its data-slot',
        (name, Part, own, wins) => {
            const onClick = vi.fn();
            const { container } = render(
                <Part className={wins} data-testid="x" data-slot="evil" onClick={onClick}>
                    t
                </Part>,
            );
            const el = container.firstElementChild!;
            expect(el.getAttribute('data-slot')).toBe(name);
            expect(el.getAttribute('data-testid')).toBe('x');
            expect(classesOf(el)).toContain(wins);
            expect(classesOf(el)).not.toContain(own);
            fireEvent.click(el);
            expect(onClick).toHaveBeenCalledTimes(1);
        },
    );

    it('keeps its own data-brix-accent against a consumer attribute of the same name', () => {
        const { container } = render(
            <Section accent="teal" {...{ 'data-brix-accent': 'amber' }} />,
        );
        expect(slot(container, 'section').getAttribute('data-brix-accent')).toBe('teal');
    });

    describe('SectionTitle as', () => {
        const levels = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;

        it('is a div by default', () => {
            const { getByText } = render(<SectionTitle>Open orders</SectionTitle>);

            expect(getByText('Open orders').tagName).toBe('DIV');
        });

        it.each(levels)('renders %s with the same slot and classes as the div', (level) => {
            const plain = render(<SectionTitle>Plain</SectionTitle>).getByText('Plain');
            const heading = render(
                <SectionTitle as={level} className="mine" id="orders-title" aria-label="Orders">
                    Heading
                </SectionTitle>,
            ).getByText('Heading');

            expect(heading.tagName).toBe(level.toUpperCase());
            expect(heading.getAttribute('data-slot')).toBe('section-title');
            expect(Array.from(heading.classList)).toStrictEqual([
                ...Array.from(plain.classList),
                'mine',
            ]);
            expect(heading.id).toBe('orders-title');
            expect(heading.getAttribute('aria-label')).toBe('Orders');
        });

        it('hands a ref the heading element', () => {
            const ref = createRef<HTMLDivElement>();
            render(
                <SectionTitle as="h2" ref={ref}>
                    Open orders
                </SectionTitle>,
            );

            expect(ref.current?.tagName).toBe('H2');
        });

        // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
        it('does not accept an element that is not a div or a heading', () => {
            // @ts-expect-error — `span` is not one of the elements a title can be
            const element = <SectionTitle as="span">Orders</SectionTitle>;

            expect(element).toBeTruthy();
        });
    });
});

describe('Section, region', () => {
    const roots = (): HTMLElement[] => [
        ...(document.querySelectorAll('[data-slot="section"]') as NodeListOf<HTMLElement>),
    ];
    const titles = (): HTMLElement[] => [
        ...(document.querySelectorAll('[data-slot="section-title"]') as NodeListOf<HTMLElement>),
    ];

    it('changes nothing when no new prop is given', () => {
        render(
            <Section>
                <SectionHeader>
                    <SectionTitle>Jobs</SectionTitle>
                </SectionHeader>
            </Section>,
        );
        expect(roots()[0]!.hasAttribute('role')).toBe(false);
        expect(roots()[0]!.hasAttribute('aria-labelledby')).toBe(false);
        expect(titles()[0]!.hasAttribute('id')).toBe(false);
    });

    it('is a region named by its title', () => {
        render(
            <Section region>
                <SectionHeader>
                    <SectionTitle as="h2">Jobs</SectionTitle>
                </SectionHeader>
            </Section>,
        );
        const section = roots()[0]!;
        expect(section.getAttribute('role')).toBe('region');
        expect(document.getElementById(section.getAttribute('aria-labelledby')!)).toBe(titles()[0]);
        expect(titles()[0]!.tagName).toBe('H2');
    });

    it('writes no role or name while no title is mounted, and follows a title that comes and goes', () => {
        const view = render(<Section region>{null}</Section>);
        expect(roots()[0]!.hasAttribute('role')).toBe(false);
        view.rerender(
            <Section region>
                <SectionHeader>
                    <SectionTitle>Jobs</SectionTitle>
                </SectionHeader>
            </Section>,
        );
        const section = roots()[0]!;
        expect(section.getAttribute('role')).toBe('region');
        expect(document.getElementById(section.getAttribute('aria-labelledby')!)?.textContent).toBe(
            'Jobs',
        );
        view.rerender(<Section region>{null}</Section>);
        expect(section.hasAttribute('role')).toBe(false);
        expect(section.hasAttribute('aria-labelledby')).toBe(false);
    });

    it('names the title by the id the consumer gives it', () => {
        render(
            <Section region>
                <SectionHeader>
                    <SectionTitle id="jobs-title">Jobs</SectionTitle>
                </SectionHeader>
            </Section>,
        );
        expect(roots()[0]!.getAttribute('aria-labelledby')).toBe('jobs-title');
    });

    it("lets the consumer's own name win", () => {
        render(
            <Section region aria-label="Open jobs">
                <SectionHeader>
                    <SectionTitle>Jobs</SectionTitle>
                </SectionHeader>
            </Section>,
        );
        expect(roots()[0]!.getAttribute('role')).toBe('region');
        expect(roots()[0]!.hasAttribute('aria-labelledby')).toBe(false);
    });

    it('names the first of two titles only', () => {
        render(
            <Section region>
                <SectionHeader>
                    <SectionTitle>Jobs</SectionTitle>
                    <SectionTitle>Second title</SectionTitle>
                </SectionHeader>
            </Section>,
        );
        const [first, second] = titles();
        expect(roots()[0]!.getAttribute('aria-labelledby')).toBe(first!.id);
        expect(second!.hasAttribute('id')).toBe(false);
    });

    it('a nested root without region keeps its title', () => {
        render(
            <Section region>
                <SectionHeader>
                    <SectionTitle>Outer</SectionTitle>
                </SectionHeader>
                <SectionContent>
                    <Section>
                        <SectionHeader>
                            <SectionTitle>Inner</SectionTitle>
                        </SectionHeader>
                    </Section>
                </SectionContent>
            </Section>,
        );
        const [outer, inner] = roots();
        const [outerTitle, innerTitle] = titles();
        expect(outer!.getAttribute('aria-labelledby')).toBe(outerTitle!.id);
        expect(inner!.hasAttribute('aria-labelledby')).toBe(false);
        expect(innerTitle!.hasAttribute('id')).toBe(false);
    });

    it("a card's title never names the section", () => {
        render(
            <Section region>
                <SectionHeader>
                    <SectionTitle>Jobs</SectionTitle>
                </SectionHeader>
                <SectionContent>
                    <Card>
                        <CardTitle>Bench 2</CardTitle>
                    </Card>
                </SectionContent>
            </Section>,
        );
        const section = roots()[0]!;
        expect(document.getElementById(section.getAttribute('aria-labelledby')!)?.textContent).toBe(
            'Jobs',
        );
    });

    it('keeps the accent and its bar with region on', () => {
        render(
            <Section region accent="amber">
                <SectionHeader>
                    <SectionTitle>Jobs</SectionTitle>
                </SectionHeader>
            </Section>,
        );
        expect(roots()[0]!.getAttribute('data-brix-accent')).toBe('amber');
        expect(roots()[0]!.getAttribute('role')).toBe('region');
    });

    it('turns off when region turns off', () => {
        const parts = (
            <SectionHeader>
                <SectionTitle>Jobs</SectionTitle>
            </SectionHeader>
        );
        const view = render(<Section region>{parts}</Section>);
        expect(roots()[0]!.getAttribute('role')).toBe('region');
        view.rerender(<Section>{parts}</Section>);
        expect(roots()[0]!.hasAttribute('role')).toBe(false);
        expect(roots()[0]!.hasAttribute('aria-labelledby')).toBe(false);
        expect(titles()[0]!.hasAttribute('id')).toBe(false);
    });

    it('keeps its name through a double mount under StrictMode', () => {
        render(
            <StrictMode>
                <Section region>
                    <SectionHeader>
                        <SectionTitle>Jobs</SectionTitle>
                        <SectionTitle>Second title</SectionTitle>
                    </SectionHeader>
                </Section>
            </StrictMode>,
        );
        const [first, second] = titles();
        expect(roots()[0]!.getAttribute('aria-labelledby')).toBe(first!.id);
        expect(second!.hasAttribute('id')).toBe(false);
    });
    it('hands the name to the remaining title when the first is removed', () => {
        const view = render(
            <Section region>
                <SectionHeader>
                    <SectionTitle key="first">Jobs</SectionTitle>
                    <SectionTitle key="second">Second title</SectionTitle>
                </SectionHeader>
            </Section>,
        );
        view.rerender(
            <Section region>
                <SectionHeader>
                    <SectionTitle key="second">Second title</SectionTitle>
                </SectionHeader>
            </Section>,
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
        const withSection = renderToString(
            <div>
                <Section>
                    <SectionTitle>Jobs</SectionTitle>
                    <Probe />
                </Section>
                <Probe />
            </div>,
        );
        const without = renderToString(
            <div>
                <div>
                    <div>Jobs</div>
                    <Probe />
                </div>
                <Probe />
            </div>,
        );
        const ids = (html: string) => [...html.matchAll(/<i id="([^"]+)"/g)].map((m) => m[1]);
        expect(ids(withSection)).toEqual(ids(without));
    });
});
