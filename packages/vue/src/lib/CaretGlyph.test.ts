import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CaretGlyph from './CaretGlyph.vue';

describe('CaretGlyph', () => {
    // Fails if: a direction draws the other one's path, or the glyph stops hiding from assistive technology.
    it('draws the chevron for its direction and hides itself', () => {
        const down = mount(CaretGlyph, { props: { direction: 'down' } });
        const right = mount(CaretGlyph, { props: { direction: 'right' } });
        expect(down.get('path').attributes('d')).toBe('m6 9 6 6 6-6');
        expect(right.get('path').attributes('d')).toBe('m9 18 6-6-6-6');
        expect(down.attributes('aria-hidden')).toBe('true');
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
});
