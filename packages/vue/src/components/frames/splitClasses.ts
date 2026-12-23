import type { BreakpointName } from '@noix-dev/brix-core';

/**
 * Per `brandFrom`, the split frame's classes below that width of the frame itself, held apart
 * from the component so that the per-breakpoint table is one literal Tailwind can read:
 * `grid`, the one column the form takes alone; `brand`, the brand region taken out of the
 * layout and out of the accessibility tree while it is not the grid's only child, so a brand-only
 * frame keeps its brand by selector. Restated, not shared, in the other package, as
 * every family's strings are.
 */
export const BRAND_FROM: Readonly<Record<BreakpointName, { grid: string; brand: string }>> = {
    sm: {
        grid: '@max-[640px]/frame-split:grid-cols-1',
        brand: '@max-[640px]/frame-split:not-only:hidden',
    },
    md: {
        grid: '@max-[768px]/frame-split:grid-cols-1',
        brand: '@max-[768px]/frame-split:not-only:hidden',
    },
    lg: {
        grid: '@max-[1024px]/frame-split:grid-cols-1',
        brand: '@max-[1024px]/frame-split:not-only:hidden',
    },
    xl: {
        grid: '@max-[1280px]/frame-split:grid-cols-1',
        brand: '@max-[1280px]/frame-split:not-only:hidden',
    },
    '2xl': {
        grid: '@max-[1536px]/frame-split:grid-cols-1',
        brand: '@max-[1536px]/frame-split:not-only:hidden',
    },
};
