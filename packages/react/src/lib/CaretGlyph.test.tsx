import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CaretGlyph } from './CaretGlyph';

afterEach(cleanup);

const PATHS = {
    down: 'm6 9 6 6 6-6',
    right: 'm9 18 6-6-6-6',
    left: 'm15 18-6-6 6-6',
    up: 'm18 15-6-6-6 6',
} as const;

const svgOf = (node: ReturnType<typeof render>) => node.container.querySelector('svg')!;

describe('CaretGlyph', () => {
    // Fails if: a direction draws another one's path, or a direction is dropped.
    it.each(Object.entries(PATHS))('draws the %s chevron', (direction, d) => {
        const svg = svgOf(render(<CaretGlyph direction={direction as keyof typeof PATHS} />));
        expect(svg.querySelectorAll('path')).toHaveLength(1);
        expect(svg.querySelector('path')!.getAttribute('d')).toBe(d);
    });

    // Fails if: the glyph's geometry moves, or it stops hiding from assistive technology.
    it('owns the box, the outline, the cap and a default weight of 2, and hides itself', () => {
        const svg = svgOf(render(<CaretGlyph direction="down" />));
        expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
        expect(svg.getAttribute('fill')).toBe('none');
        expect(svg.getAttribute('stroke')).toBe('currentColor');
        expect(svg.getAttribute('stroke-linecap')).toBe('round');
        expect(svg.getAttribute('stroke-width')).toBe('2');
        expect(svg.getAttribute('aria-hidden')).toBe('true');
    });

    // Fails if: the caller's props stop reaching the svg, or a caller's stroke width is dropped.
    it('lets the caller own size, weight and slot', () => {
        const svg = svgOf(
            render(
                <CaretGlyph direction="down" className="size-3" strokeWidth="3" data-slot="x" />,
            ),
        );
        expect(svg.getAttribute('class')).toBe('size-3');
        expect(svg.getAttribute('stroke-width')).toBe('3');
        expect(svg.getAttribute('data-slot')).toBe('x');
    });

    // Fails if: the navigation group's heavier chevron loses its own weight to the default.
    it("keeps the navigation group's weight of 2.5, and the data table's explicit 2", () => {
        const nav = svgOf(render(<CaretGlyph direction="down" strokeWidth="2.5" />));
        expect(nav.outerHTML).toBe(
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2.5"><path d="m6 9 6 6 6-6"></path></svg>',
        );
        const table = svgOf(render(<CaretGlyph direction="right" strokeWidth="2" />));
        expect(table.getAttribute('stroke-width')).toBe('2');
    });
});
