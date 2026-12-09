import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CaretGlyph } from './CaretGlyph';

afterEach(cleanup);

describe('CaretGlyph', () => {
    // Fails if: a direction draws the other one's path, or the glyph stops hiding from assistive technology.
    it('draws the chevron for its direction and hides itself', () => {
        const down = render(<CaretGlyph direction="down" />).container;
        const right = render(<CaretGlyph direction="right" />).container;
        expect(down.querySelector('path')!.getAttribute('d')).toBe('m6 9 6 6 6-6');
        expect(right.querySelector('path')!.getAttribute('d')).toBe('m9 18 6-6-6-6');
        expect(down.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
    });

    // Fails if: the caller's props stop reaching the svg, or a caller's stroke width is dropped.
    it('lets the caller own size, weight and slot', () => {
        const svg = render(
            <CaretGlyph direction="down" className="size-3" strokeWidth="3" data-slot="x" />,
        ).container.querySelector('svg')!;
        expect(svg.getAttribute('class')).toBe('size-3');
        expect(svg.getAttribute('stroke-width')).toBe('3');
        expect(svg.getAttribute('data-slot')).toBe('x');
    });
});
