import { Chart, registry } from 'chart.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
// The family's module, loaded for its registrations: the filler must not be among them.
import './LineChart.vue';

/** A canvas whose 2D context answers every call and draws nothing, so chart.js can build on it. */
function canvas(): HTMLCanvasElement {
    const element = document.createElement('canvas');
    const context: Record<string | symbol, unknown> = { canvas: element };
    const ctx = new Proxy(context, {
        get: (target, key) =>
            key in target
                ? target[key]
                : key === 'measureText'
                  ? () => ({ width: 0 })
                  : key === 'getLineDash'
                    ? () => []
                    : () => undefined,
        set: (target, key, value) => {
            target[key] = value;
            return true;
        },
    });
    element.getContext = (() => ctx) as unknown as HTMLCanvasElement['getContext'];
    return element;
}

const built: Chart[] = [];
afterEach(() => built.splice(0).forEach((chart) => chart.destroy()));

describe("the line chart's filler", () => {
    it("is registered nowhere, so an application's own line chart does not fill", () => {
        expect(() => registry.getPlugin('filler')).toThrow();
        // chart.js says so itself, of a `fill` with no filler enabled.
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

        const chart = new Chart(canvas(), {
            type: 'line',
            data: { datasets: [{ data: [{ x: 0, y: 1 }], fill: 'origin' }] },
            options: { responsive: false, animation: false, scales: { x: { type: 'linear' } } },
        });
        built.push(chart);

        expect(chart.isPluginEnabled('filler')).toBe(false);
        expect((chart.getDatasetMeta(0) as { $filler?: unknown }).$filler).toBeUndefined();
        expect(warn).toHaveBeenCalledWith(expect.stringContaining("the 'Filler' plugin"));
        warn.mockRestore();
    });
});
