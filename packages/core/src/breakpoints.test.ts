// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { breakpointQuery, BREAKPOINTS } from './breakpoints';

describe('breakpoints', () => {
    it("holds Tailwind's default breakpoints, frozen", () => {
        expect(BREAKPOINTS).toEqual({ sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 });
        expect(Object.isFrozen(BREAKPOINTS)).toBe(true);
    });

    it('turns a name into a mobile-first query', () => {
        expect(breakpointQuery('sm')).toBe('(min-width: 640px)');
        expect(breakpointQuery('md')).toBe('(min-width: 768px)');
        expect(breakpointQuery('2xl')).toBe('(min-width: 1536px)');
    });

    it('returns a media query as given', () => {
        expect(breakpointQuery('(orientation: portrait)')).toBe('(orientation: portrait)');
        expect(breakpointQuery('(max-width: 639px)')).toBe('(max-width: 639px)');
    });

    it('throws on anything else, naming the accepted names', () => {
        expect(() => breakpointQuery('tablet')).toThrow(TypeError);
        expect(() => breakpointQuery('tablet')).toThrow(/sm, md, lg, xl, 2xl/);
        expect(() => breakpointQuery('')).toThrow(TypeError);
        // A name inherited from the object prototype is not a breakpoint.
        expect(() => breakpointQuery('toString')).toThrow(TypeError);
    });

    it('runs without a window or a document', () => {
        expect(typeof window).toBe('undefined');
        expect(breakpointQuery('lg')).toBe('(min-width: 1024px)');
    });
});
