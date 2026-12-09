import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FrameCentred } from './FrameCentred';

afterEach(cleanup);

const ROOT = '[data-slot="frame-centred"]';
const BAR = '[data-slot="frame-bar"]';
const COLUMN = '[data-slot="frame-content"]';
const FOOTER = '[data-slot="frame-footer"]';

const full = () =>
    render(
        <FrameCentred bar={<p>Bar</p>} footer={<p>Footer</p>}>
            <p>Content</p>
        </FrameCentred>,
    );

const el = (container: HTMLElement, selector: string) =>
    container.querySelector<HTMLElement>(selector)!;

// What a region may be handed that draws nothing. Review Focus 2: each of these, for each
// region, leaves neither the region nor its element behind, exactly as the Vue frame does for a
// slot that renders nothing.
const EMPTY = [
    ['null', null],
    ['false', false],
    ['an empty string', ''],
    ['whitespace', ' \n '],
    ['an empty fragment', <></>],
    ['an array of nothing', [null, false, '']],
] as const;

describe('FrameCentred', () => {
    // Class-name assertions, not measurements: jsdom resolves no sticky, stacking or width.
    it('renders the bar, the column and the footer in order, each with its content', () => {
        // Fails if: a region's outlet is dropped, or the regions are reordered.
        const { container } = full();
        const root = el(container, ROOT);
        expect(root.firstElementChild?.matches(BAR)).toBe(true);
        expect(el(container, BAR).textContent).toBe('Bar');
        expect(el(container, COLUMN).textContent).toBe('Content');
        expect(el(container, FOOTER).textContent).toBe('Footer');
        expect(el(container, BAR).nextElementSibling).toBe(el(container, COLUMN));
        expect(el(container, COLUMN).nextElementSibling).toBe(el(container, FOOTER));
    });

    it('renders no footer element at all when the footer prop is absent', () => {
        // Fails if: the footer wrapper is rendered unconditionally.
        const { container } = render(
            <FrameCentred bar={<p>Bar</p>}>
                <p>Content</p>
            </FrameCentred>,
        );
        expect(container.querySelector(FOOTER)).toBeNull();
        expect(container.querySelector(BAR)).not.toBeNull();
        expect(el(container, COLUMN).textContent).toBe('Content');
    });

    it('renders no column element at all when there are no children', () => {
        // Fails if: the column wrapper is rendered unconditionally, which leaves an empty
        // padded gap between the bar and the footer.
        const { container } = render(<FrameCentred bar={<p>Bar</p>} footer={<p>Footer</p>} />);
        expect(container.querySelector(COLUMN)).toBeNull();
        expect(container.querySelector(BAR)).not.toBeNull();
        expect(container.querySelector(FOOTER)).not.toBeNull();
    });

    it('renders no bar element at all when the bar prop is absent', () => {
        // Fails if: the bar wrapper is rendered unconditionally.
        const { container } = render(
            <FrameCentred footer={<p>Footer</p>}>
                <p>Content</p>
            </FrameCentred>,
        );
        expect(container.querySelector(BAR)).toBeNull();
        expect(container.querySelector(FOOTER)).not.toBeNull();
    });

    it.each(EMPTY)('treats a footer that is %s as absent', (_name, empty) => {
        // Review Focus 2. "Renders nothing" means what React draws as nothing. A component
        // that renders nothing is NOT covered: hasContent judges elements before any component
        // has rendered.
        // Fails if: hasContent(footer) is replaced with a bare check that the prop was passed.
        const { container } = render(
            <FrameCentred bar={<p>Bar</p>} footer={empty}>
                <p>Content</p>
            </FrameCentred>,
        );
        expect(container.querySelector(FOOTER)).toBeNull();
    });

    it.each(EMPTY)('treats a bar that is %s as absent', (_name, empty) => {
        // Review Focus 2. Fails if: hasContent(bar) is replaced with a bare check.
        const { container } = render(
            <FrameCentred bar={empty}>
                <p>Content</p>
            </FrameCentred>,
        );
        expect(container.querySelector(BAR)).toBeNull();
    });

    it.each(EMPTY)('treats children that are %s as absent', (_name, empty) => {
        // Review Focus 2, for the column. Fails if: the column is judged by `children` being
        // passed rather than by what it holds.
        const { container } = render(<FrameCentred footer={<p>Footer</p>}>{empty}</FrameCentred>);
        expect(container.querySelector(COLUMN)).toBeNull();
    });

    it('treats a bar that is a false condition as absent, the way a caller writes it', () => {
        // Review Focus 2. The shape a caller reaches for: `bar={show && <Bar />}`.
        const show = false as boolean;
        const { container } = render(
            <FrameCentred bar={show && <p>Bar</p>}>
                <p>Content</p>
            </FrameCentred>,
        );
        expect(container.querySelector(BAR)).toBeNull();
    });

    it('draws a region whose content is the number zero', () => {
        // React draws 0, so the region is not empty.
        const { container } = render(<FrameCentred bar={0}>x</FrameCentred>);
        expect(el(container, BAR).textContent).toBe('0');
    });

    it('counts a component that renders nothing as content, as the Vue frame does', () => {
        // Pins the documented limitation, kept from the Vue frame: presence is judged on
        // elements before any component has rendered.
        const Empty = () => null;
        const { container } = render(
            <FrameCentred bar={<Empty />}>
                <p>Content</p>
            </FrameCentred>,
        );
        expect(el(container, BAR).childElementCount).toBe(0);
        expect(container.querySelector(BAR)).not.toBeNull();
    });

    it('lets the document scroll: the frame clips nothing and owns no scroll', () => {
        // Fails if: overflow-hidden/overflow-y-auto or a height is added to any region.
        const { container } = full();
        for (const selector of [ROOT, BAR, COLUMN, FOOTER]) {
            const cls = el(container, selector).className;
            expect(cls).not.toMatch(/overflow-/);
            expect(cls).not.toMatch(/(^|[\s:])(h|min-h|max-h)-/);
        }
    });

    it('sticks the bar to the top, on the chrome rung of the stacking scale', () => {
        // Fails if: sticky or top-0 is dropped, or the bar moves off z-30. The scale test
        // accepts any rung on the scale, so this is the only check on the rung itself.
        const bar = el(full().container, BAR);
        expect(bar.className).toMatch(/(^|\s)sticky(\s|$)/);
        expect(bar.className).toMatch(/(^|\s)top-0(\s|$)/);
        expect(bar.className).toMatch(/(^|\s)z-30(\s|$)/);
    });

    it('centres the column with its padding, at the default step when no width is named', () => {
        // Fails if: mx-auto or w-full is dropped, 18/20/24 change, or the step the `width`
        // prop defaults to changes.
        //
        // The 560px half of this assertion only means something BECAUSE the step case below
        // exists: on its own it passes both for a column that reads the step map and for one
        // with 560px written into the class string, since the default step happens to be 560px.
        // The step case is what separates those two, so the two cases are a pair — deleting it
        // leaves this one unable to fail for the reason it names.
        const column = el(full().container, COLUMN);
        expect(column.className).toMatch(/(^|\s)max-w-\[560px\](\s|$)/);
        expect(column.className).toMatch(/(^|\s)mx-auto(\s|$)/);
        expect(column.className).toMatch(/(^|\s)w-full(\s|$)/);
        expect(column.className).toMatch(/(^|\s)pt-\[18px\](\s|$)/);
        expect(column.className).toMatch(/(^|\s)px-5(\s|$)/);
        expect(column.className).toMatch(/(^|\s)pb-6(\s|$)/);
    });

    it('takes the page step, the column of a public page', () => {
        const { container } = render(
            <FrameCentred width="page">
                <p>Content</p>
            </FrameCentred>,
        );
        const className = el(container, COLUMN).className;
        expect(className.match(/max-w-\[\d+px\]/g)).toEqual(['max-w-[1024px]']);
        expect(className).toContain('mx-auto');
    });

    it.each([
        ['narrow', '480px'],
        ['default', '560px'],
        ['wide', '672px'],
        ['page', '1024px'],
    ] as const)('caps the column at the %s step, %s', (width, figure) => {
        // The owner approved these three figures on 2026-12-03 against
        // `docs/design/wave-3-centred-widths.html`; 560px also comes from the first record.
        // Fails if: a figure in COLUMN_WIDTHS changes, a step is dropped, or the column's class
        // is built without reading the width prop.
        const { container } = render(
            <FrameCentred width={width}>
                <p>Content</p>
            </FrameCentred>,
        );
        const className = el(container, COLUMN).className;
        expect(className).toMatch(new RegExp(`(^|\\s)max-w-\\[${figure}\\](\\s|$)`));
        // One step at a time: a merge that left two max-w classes on the element would let the
        // cascade, not the prop, decide the width.
        expect(className.match(/max-w-\[\d+px\]/g)).toHaveLength(1);
    });

    it('gives the footer the record’s top border, ground, padding and type size', () => {
        // Fails if: 9px/14px/11px change, the border or ground role changes, flex is dropped,
        // the 14px gap (gap-3.5) changes, or text-muted-foreground is dropped.
        const footer = el(full().container, FOOTER);
        expect(footer.className).toMatch(/(^|\s)border-t(\s|$)/);
        expect(footer.className).toMatch(/(^|\s)border-border(\s|$)/);
        expect(footer.className).toMatch(/(^|\s)bg-card(\s|$)/);
        expect(footer.className).toMatch(/(^|\s)py-\[9px\](\s|$)/);
        expect(footer.className).toMatch(/(^|\s)px-3\.5(\s|$)/);
        expect(footer.className).toMatch(/(^|\s)text-\[11px\](\s|$)/);
        expect(footer.className).toMatch(/(^|\s)flex(\s|$)/);
        expect(footer.className).toMatch(/(^|\s)gap-3\.5(\s|$)/);
        expect(footer.className).toMatch(/(^|\s)text-muted-foreground(\s|$)/);
    });

    it('uses logical padding and no physical inline edge', () => {
        // Fails if: pl-/pr-/ml-/mr-/left-/right-/border-l/border-r or a text-left/text-right is
        // added to any region. The footer's border-t is a block edge.
        const { container } = full();
        for (const selector of [ROOT, BAR, COLUMN, FOOTER]) {
            expect(el(container, selector).className).not.toMatch(
                /(^|[\s:])(-?)(pl|pr|ml|mr|left|right|border-l|border-r|text-left|text-right)(-|\s|$)/,
            );
        }
    });

    it('merges a consumer class onto the root', () => {
        // Fails if: className is dropped from the root's cn().
        const { container } = render(
            <FrameCentred className="bg-muted">
                <p>Content</p>
            </FrameCentred>,
        );
        expect(el(container, ROOT).className).toMatch(/(^|\s)bg-muted(\s|$)/);
    });

    it('lets a consumer class win a conflict through tailwind-merge', () => {
        // Fails if: the consumer's className is placed before the base classes, or not merged.
        const { container } = render(
            <FrameCentred className="max-w-xs">
                <p>Content</p>
            </FrameCentred>,
        );
        expect(el(container, ROOT).className).toBe('max-w-xs');
    });

    it('lands a data attribute and a ref-less DOM prop on the root', () => {
        // Fails if: the rest props are dropped, or land on a region.
        const { container } = render(
            <FrameCentred data-testid="host" id="page">
                <p>Content</p>
            </FrameCentred>,
        );
        const root = el(container, ROOT);
        expect(root.getAttribute('data-testid')).toBe('host');
        expect(root.id).toBe('page');
    });

    it('does not let a consumer overwrite the data-slot', () => {
        // Fails if: the rest props are spread after the component's own data-slot.
        const { container } = render(
            <FrameCentred data-slot="mine">
                <p>Content</p>
            </FrameCentred>,
        );
        expect(container.firstElementChild?.getAttribute('data-slot')).toBe('frame-centred');
    });

    it('renders the bar, the column and the footer once each, not twice', () => {
        // The Vue frame runs a slot twice (presence, then outlet); a node is a value here, so a
        // component in a region renders once.
        // Fails if: a region is drawn from a function the frame calls more than once.
        let renders = 0;
        const Counter = () => (renders++, (<p>Bar</p>));
        render(
            <FrameCentred bar={<Counter />}>
                <p>Content</p>
            </FrameCentred>,
        );
        expect(renders).toBe(1);
    });
});
