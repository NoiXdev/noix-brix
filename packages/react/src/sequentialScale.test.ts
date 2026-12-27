import { describe, expect, it } from 'vitest';
import { HEATMAP_STEP_FILL, HEATMAP_STEP_SWATCH } from './components/heatmap/heatmapClasses';
import { SANKEY_LINK_LIT } from './components/sankey-chart/sankeyChartClasses';
import { TREEMAP_STEP_FILL } from './components/treemap-chart/treemapChartClasses';

/**
 * The sequential scale is drawn in `--sequential`, an optional role a theme binds when its
 * `--primary` cannot keep the scale's steps apart (#255), and reads as `--primary` where the theme
 * leaves it unbound: a raw value carries that fallback and the last step is the role's utility,
 * whose alias carries it. The contract's `sequential` ramp and its three step indicators measure
 * the same role, so a step that named `--primary` again would draw a colour the gate never read.
 */
describe('the sequential scale', () => {
    const wash = (share: number, property: string): string =>
        `${property}color-mix(in_srgb,var(--sequential,var(--primary))_${share}%,var(--card))]`;

    it('draws every step of the heatmaps and of a treemap by value in --sequential', () => {
        const fills = [
            'fill-muted',
            ...[30, 53, 77].map((s) => wash(s, '[fill:')),
            'fill-sequential',
        ];
        expect([...HEATMAP_STEP_FILL]).toEqual(fills);
        expect([...TREEMAP_STEP_FILL]).toEqual(fills);
        expect([...HEATMAP_STEP_SWATCH]).toEqual([
            'bg-muted',
            ...[30, 53, 77].map((s) => wash(s, 'bg-[')),
            'bg-sequential',
        ]);
    });

    it("lights a sankey link in the scale's first step", () => {
        expect(SANKEY_LINK_LIT).toBe(wash(30, '[fill:'));
    });
});
