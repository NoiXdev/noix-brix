import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FrameSplit } from './FrameSplit';

afterEach(cleanup);

const BRAND = '[data-slot="frame-brand"]';
const FORM = '[data-slot="frame-form"]';
const ROOT = '[data-slot="frame-split"]';

const gridOf = (container: HTMLElement) =>
    container.querySelector<HTMLElement>(ROOT)!.firstElementChild as HTMLElement;

// Review Focus 2: what a region may be handed that draws nothing.
const EMPTY = [
    ['null', null],
    ['false', false],
    ['an empty string', ''],
    ['whitespace', ' \n '],
    ['an empty fragment', <></>],
    ['an array of nothing', [null, false, '']],
    ['whitespace-only strings', ['  ', '\n']],
] as const;

describe('FrameSplit', () => {
    // The three cases in this group are claims about layout: proportion, stacking and scroll.
    // jsdom resolves no container query, no percentage basis and no overflow, so each of them
    // can only assert that the declaration sits on the right element. That is a class-name
    // assertion, not a measurement, and must not be read as one. What measures the layout is
    // the comparison against the approved record in docs/design/index.html (#split).
    describe('layout declarations', () => {
        it('renders the brand region at 55 and the form at 45 when both regions are filled', () => {
            // Fails if: 55fr_45fr changes to any other pair, or the columns move off the grid
            // that holds both regions.
            const { container } = render(<FrameSplit brand={<p>Brand</p>} form={<p>Form</p>} />);
            const grid = gridOf(container);
            expect(grid.className).toMatch(/(^|\s)grid-cols-\[55fr_45fr\](\s|$)/);
            expect(grid.querySelector(BRAND)?.textContent).toBe('Brand');
            expect(grid.querySelector(FORM)?.textContent).toBe('Form');
            expect(grid.children[0]?.matches(BRAND)).toBe(true);
            expect(grid.children[1]?.matches(FORM)).toBe(true);
        });

        it("stacks on the frame's own width, not the window's", () => {
            // Fails if: the container variant is swapped for a viewport breakpoint
            // (max-sm:, max-xl:, max-[640px]:), the name is dropped from the variant, or the
            // container declaration is removed from the root.
            const { container } = render(<FrameSplit brand={<p>Brand</p>} form={<p>Form</p>} />);
            const root = container.querySelector<HTMLElement>(ROOT)!;
            expect(root.className).toMatch(/(^|\s)@container\/frame-split(\s|$)/);
            const grid = root.firstElementChild as HTMLElement;
            expect(grid.className).toContain('@max-[640px]/frame-split:grid-cols-1');
            expect(grid.className).toContain('@max-[640px]/frame-split:grid-rows-[auto_1fr]');
            // Any viewport max- variant fails, arbitrary ones included; the container form
            // is spelled @max-, which this does not match.
            expect(grid.className).not.toMatch(/(^|[\s:])max-[^\s:]+:/);
            // The arbitrary spelling [@media(max-width:640px)]: puts a ( before max-, which the
            // pattern above misses; the container form contains no "max-width" at all. The same
            // guard runs over the root and the form region, where the stacked overrides live and
            // a viewport variant is likeliest to be added beside them.
            // Fails if: [@media(max-width:640px)]:p-4 is added to the root, grid or form region.
            for (const el of [root, grid, container.querySelector<HTMLElement>(FORM)!]) {
                expect(el.className).not.toMatch(/(^|[\s:])max-[^\s:]+:/);
                expect(el.className).not.toMatch(/max-width/);
            }
        });

        it('gives the form region its own scroll so a long form stays reachable', () => {
            // Fails if: overflow-auto is removed from the form region, or moved to the brand
            // region or the root; min-h-0 or min-w-0 is removed from the brand region.
            const { container } = render(<FrameSplit brand={<p>Brand</p>} form={<p>Form</p>} />);
            expect(container.querySelector(FORM)!.classList).toContain('overflow-auto');
            // The brand region's pair is load-bearing (measured in Chrome 156): without min-w-0
            // the brand column takes its content's width and the 55/45 split collapses; without
            // min-h-0 the brand box grows to its content's height. The form region needs none,
            // because overflow-auto already suppresses a grid item's automatic minimum size.
            const brand = Array.from(container.querySelector(BRAND)!.classList);
            expect(brand).toEqual(expect.arrayContaining(['min-h-0', 'min-w-0']));
            expect(brand).not.toContain('overflow-auto');
            expect(container.querySelector(ROOT)!.classList).not.toContain('overflow-auto');
        });
    });

    // Same limitation as the group above: jsdom has no layout, no container query and no
    // overflow, so these cases assert that the declarations sit on the form region, not that a
    // long form is reachable. The measurement is the comparison against the approved record on
    // the playground's Frames page, in a real browser, at the overflow and stacked demonstrations.
    describe('form region reachability', () => {
        const formOnly = () => render(<FrameSplit form={<p>Form</p>} />);

        it('centres with safe alignment so a long form keeps its top reachable', () => {
            // Fails if: plain items-center / justify-center is used, which clip half the
            // overflow above the top edge where scrolling cannot reach it.
            const classes = Array.from(formOnly().container.querySelector(FORM)!.classList);
            expect(classes).toContain('items-center-safe');
            expect(classes).toContain('justify-center-safe');
            expect(classes).not.toContain('items-center');
            expect(classes).not.toContain('justify-center');
        });

        it('starts at the top and tightens padding when stacked, and pads the region on desktop', () => {
            // Fails if: the stacked items-start override or either padding step is removed.
            const classes = Array.from(formOnly().container.querySelector(FORM)!.classList);
            expect(classes).toContain('@max-[640px]/frame-split:items-start');
            expect(classes).toContain('p-8');
            expect(classes).toContain('@max-[640px]/frame-split:p-6');
        });
    });

    it('renders each region once, not once per presence decision', () => {
        // The Vue frame runs each slot function up to three times per mount (two presence
        // decisions and the render) and its suite forbids growth. A node is a value here, so a
        // component in a region renders exactly once however often the frame asks whether the
        // region has content.
        // Fails if: a region is drawn from something the frame evaluates more than once.
        let brandRenders = 0;
        let formRenders = 0;
        const Brand = () => (brandRenders++, (<p>Brand</p>));
        const Form = () => (formRenders++, (<p>Form</p>));
        render(<FrameSplit brand={<Brand />} form={<Form />} />);
        expect(brandRenders).toBe(1);
        expect(formRenders).toBe(1);
    });

    it('renders a brand-only frame at full width', () => {
        // Fails if: the form region is rendered, or 55/45 is kept with only a brand.
        const { container } = render(<FrameSplit brand={<p>Brand</p>} />);
        expect(gridOf(container).className).toMatch(/(^|\s)grid-cols-1(\s|$)/);
        expect(container.querySelector(FORM)).toBeNull();
    });

    // A declaration check, not a measurement: jsdom paints and clips nothing. What shows the
    // frame clipping is the Frames page in a browser, where a filling taller than the frame is cut.
    it('clips the frame at its own edge, as the record does', () => {
        // Fails if: overflow-hidden is removed from the root.
        const { container } = render(<FrameSplit form={<p>Form</p>} />);
        expect(container.querySelector(ROOT)!.classList).toContain('overflow-hidden');
    });

    it('renders no brand element at all when the brand prop is absent', () => {
        // Fails if: the brand region is rendered unconditionally.
        const { container } = render(<FrameSplit form={<p>Form</p>} />);
        expect(container.querySelector(BRAND)).toBeNull();
        expect(container.querySelector(FORM)).not.toBeNull();
    });

    it.each(EMPTY)('treats a brand that is %s as absent', (_name, empty) => {
        // Review Focus 2. Fails if: presence is decided from the prop's existence instead of
        // what it draws.
        const { container } = render(<FrameSplit brand={empty} form={<p>Form</p>} />);
        expect(container.querySelector(BRAND)).toBeNull();
        expect(container.querySelector(FORM)).not.toBeNull();
        // The column goes with the region: the form takes the whole frame.
        expect(gridOf(container).className).toMatch(/(^|\s)grid-cols-1(\s|$)/);
        expect(gridOf(container).className).not.toContain('55fr_45fr');
    });

    it.each(EMPTY)('treats a form that is %s as absent', (_name, empty) => {
        // Review Focus 2. Fails if: a whitespace or empty value counts as content, or the
        // 55/45 columns are kept for a region that is not drawn.
        const { container } = render(<FrameSplit brand={<p>Brand</p>} form={empty} />);
        expect(container.querySelector(FORM)).toBeNull();
        expect(container.querySelector(BRAND)).not.toBeNull();
        expect(gridOf(container).className).toMatch(/(^|\s)grid-cols-1(\s|$)/);
        expect(gridOf(container).className).not.toContain('55fr_45fr');
    });

    it('treats a brand that is a false condition as absent, the way a caller writes it', () => {
        // Review Focus 2. The shape a caller reaches for: `brand={hasBrand && <BrandPanel />}`,
        // the twin of the Vue case that puts a false v-if inside the brand template.
        const hasBrand = false as boolean;
        const { container } = render(
            <FrameSplit brand={hasBrand && <p>Brand</p>} form={<p>Form</p>} />,
        );
        expect(container.querySelector(BRAND)).toBeNull();
        expect(container.querySelector(FORM)).not.toBeNull();
    });

    it('draws neither region, and no column, when both are empty', () => {
        // Review Focus 2, both at once.
        const { container } = render(<FrameSplit brand={null} form={false} />);
        expect(container.querySelector(BRAND)).toBeNull();
        expect(container.querySelector(FORM)).toBeNull();
        expect(gridOf(container).className).toMatch(/(^|\s)grid-cols-1(\s|$)/);
    });

    it('counts a component that renders nothing as content, as the Vue frame does', () => {
        // Pins the documented limitation, kept from the Vue frame: presence is judged on
        // elements before any component has rendered, so the frame draws an empty region.
        const Empty = () => null;
        const { container } = render(<FrameSplit brand={<Empty />} form={<p>Form</p>} />);
        expect(container.querySelector(BRAND)).not.toBeNull();
        expect(gridOf(container).className).toMatch(/(^|\s)grid-cols-\[55fr_45fr\](\s|$)/);
    });

    it('renders no form element at all when the form prop is absent', () => {
        // Fails if: the form region is rendered unconditionally.
        const { container } = render(<FrameSplit brand={<p>Brand</p>} />);
        expect(container.querySelector(FORM)).toBeNull();
        expect(container.querySelector(BRAND)).not.toBeNull();
    });

    it('lets the remaining region take the whole frame when one prop is absent', () => {
        // Fails if: the 55/45 columns are kept when only one region renders.
        const { container } = render(<FrameSplit form={<p>Form</p>} />);
        expect(gridOf(container).className).toMatch(/(^|\s)grid-cols-1(\s|$)/);
        expect(gridOf(container).className).not.toContain('55fr_45fr');
    });

    it('renders a coherent frame with both props absent', () => {
        // Fails if: the root only exists when a region is filled, or regions are rendered
        // regardless of their props.
        const { container } = render(<FrameSplit />);
        expect(container.querySelector(ROOT)).not.toBeNull();
        expect(container.querySelector(BRAND)).toBeNull();
        expect(container.querySelector(FORM)).toBeNull();
    });

    it('merges a caller class onto the root', () => {
        // Fails if: className is dropped from the cn() call.
        const { container } = render(<FrameSplit className="h-[620px]" />);
        const classes = Array.from(container.querySelector(ROOT)!.classList);
        expect(classes).toContain('h-[620px]');
        // The caller's class must win the conflict, not merely be present.
        expect(classes).not.toContain('h-full');
    });

    it('lands a data attribute on the root and does not let a consumer overwrite the data-slot', () => {
        // Fails if: the rest props are dropped, or spread after the component's own data-slot.
        const { container } = render(<FrameSplit data-testid="host" data-slot="mine" />);
        const root = container.firstElementChild!;
        expect(root.getAttribute('data-testid')).toBe('host');
        expect(root.getAttribute('data-slot')).toBe('frame-split');
    });
});

describe('FrameSplit brandFrom', () => {
    // Class-name assertions, as the layout group above: jsdom resolves no container query.
    // The width per name is core's BREAKPOINTS, written out literally for Tailwind to read.
    const WIDTHS = { sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 } as const;

    for (const [name, width] of Object.entries(WIDTHS)) {
        it(`drops the brand below ${width}px of the frame with brandFrom="${name}"`, () => {
            // Fails if: brandFrom is not read, a name maps to another width, the query is the
            // window's rather than the frame's, or the brand is hidden in another way.
            const { container } = render(
                <FrameSplit
                    brandFrom={name as keyof typeof WIDTHS}
                    brand={<p>Brand</p>}
                    form={<p>Form</p>}
                />,
            );
            const grid = gridOf(container);
            const brand = container.querySelector<HTMLElement>(BRAND)!;
            expect(grid.className).toMatch(/(^|\s)grid-cols-\[55fr_45fr\](\s|$)/);
            expect(grid.className).toContain(`@max-[${width}px]/frame-split:grid-cols-1`);
            expect(brand.className).toContain(`@max-[${width}px]/frame-split:not-only:hidden`);
            expect(brand.className).toContain('min-h-0');
            expect(brand.className).toContain('min-w-0');
            // The brand stays in the markup: a server draws it and CSS alone hides it.
            expect(brand.textContent).toBe('Brand');
        });
    }

    it('does not stack at 640px once the brand is dropped below a width', () => {
        // Fails if: the 640px stacking rows stay on the grid, where the hidden brand would leave
        // the form in an auto-sized row that neither scrolls nor centres.
        const { container } = render(
            <FrameSplit brandFrom="lg" brand={<p>Brand</p>} form={<p>Form</p>} />,
        );
        const grid = gridOf(container);
        expect(grid.className).not.toContain('grid-rows-[auto_1fr]');
        expect(grid.className).not.toContain('@max-[640px]/frame-split:grid-cols-1');
        expect(container.querySelector(BRAND)!.classList).toContain(
            '@max-[1024px]/frame-split:not-only:hidden',
        );
    });

    it('keeps the brand of a brand-only frame at every width', () => {
        // Fails if: the hiding class loses its not-only: selector, which would leave an empty frame
        // below that width when no form is given, or the brand region is not drawn.
        const { container } = render(<FrameSplit brandFrom="lg" brand={<p>Brand</p>} />);
        const grid = gridOf(container);
        const brand = container.querySelector<HTMLElement>(BRAND)!;
        expect(grid.children).toHaveLength(1);
        expect(grid.firstElementChild).toBe(brand);
        expect(brand.textContent).toBe('Brand');
        expect(grid.className).toContain('grid-cols-1');
        for (const token of brand.classList) {
            if (token.endsWith(':hidden')) expect(token).toContain(':not-only:');
        }
    });

    it("keeps today's stacking without brandFrom", () => {
        // Fails if: an absent brandFrom adds any breakpoint class or drops the 640px band.
        const { container } = render(<FrameSplit brand={<p>Brand</p>} form={<p>Form</p>} />);
        expect(gridOf(container).className).toBe(
            'grid h-full grid-cols-[55fr_45fr] @max-[640px]/frame-split:grid-cols-1 @max-[640px]/frame-split:grid-rows-[auto_1fr]',
        );
        expect(container.querySelector(BRAND)!.className).toBe('min-h-0 min-w-0');
    });

    it('does not land brandFrom on the root as an attribute', () => {
        // Fails if: brandFrom stays in the rest props and is spread onto the div.
        const { container } = render(
            <FrameSplit brandFrom="md" brand={<p>Brand</p>} form={<p>Form</p>} />,
        );
        const root = container.querySelector(ROOT)!;
        expect(root.hasAttribute('brandFrom')).toBe(false);
        expect(root.hasAttribute('brandfrom')).toBe(false);
    });
});
