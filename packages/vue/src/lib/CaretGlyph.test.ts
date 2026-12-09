import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CaretGlyph from './CaretGlyph.vue';

const PATHS = {
    down: 'm6 9 6 6 6-6',
    right: 'm9 18 6-6-6-6',
    left: 'm15 18-6-6 6-6',
    up: 'm18 15-6-6-6 6',
} as const;

describe('CaretGlyph', () => {
    // Fails if: a direction draws another one's path, or a direction is dropped.
    it.each(Object.entries(PATHS))('draws the %s chevron', (direction, d) => {
        const w = mount(CaretGlyph, { props: { direction: direction as keyof typeof PATHS } });
        expect(w.findAll('path')).toHaveLength(1);
        expect(w.get('path').attributes('d')).toBe(d);
    });

    // Fails if: the glyph's geometry moves, or it stops hiding from assistive technology.
    it('owns the box, the outline, the cap and a default weight of 2, and hides itself', () => {
        const svg = mount(CaretGlyph, { props: { direction: 'down' } });
        expect(svg.attributes('viewBox')).toBe('0 0 24 24');
        expect(svg.attributes('fill')).toBe('none');
        expect(svg.attributes('stroke')).toBe('currentColor');
        expect(svg.attributes('stroke-linecap')).toBe('round');
        expect(svg.attributes('stroke-width')).toBe('2');
        expect(svg.attributes('aria-hidden')).toBe('true');
    });

    // Fails if: the caller's attributes stop reaching the svg, or a caller's stroke width is dropped.
    it('lets the caller own size, weight and slot', () => {
        const w = mount(CaretGlyph, {
            props: { direction: 'down' },
            attrs: { class: 'size-3', 'stroke-width': '3', 'data-slot': 'x' },
        });
        expect(w.classes()).toContain('size-3');
        expect(w.attributes('stroke-width')).toBe('3');
        expect(w.attributes('data-slot')).toBe('x');
    });

    // Fails if: the navigation group's heavier chevron loses its own weight to the default.
    it("keeps the navigation group's weight of 2.5, and the data table's explicit 2", () => {
        const nav = mount(CaretGlyph, {
            props: { direction: 'down' },
            attrs: { 'stroke-width': '2.5' },
        });
        expect(nav.html()).toBe(
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2.5">\n  <path d="m6 9 6 6 6-6"></path>\n</svg>',
        );
        const table = mount(CaretGlyph, {
            props: { direction: 'right' },
            attrs: { 'stroke-width': '2' },
        });
        expect(table.attributes('stroke-width')).toBe('2');
    });
});
