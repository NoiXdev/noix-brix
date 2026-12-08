import type { ChartData, ChartOptions } from 'chart.js';
import { Chart } from 'chart.js';
import { type RefObject, useEffect, useRef } from 'react';

/**
 * The lifetime of one bar chart, shared by both charts of the family and private to it: the
 * door exports neither this hook nor anything it returns. Attach the returned ref to the
 * chart's `<canvas>`.
 *
 * One chart per live mount: it is built in an effect and destroyed in that effect's cleanup, so
 * StrictMode's second run finds the first one gone. It is built from the data and options of the
 * render that mounted it; every later change reaches it through the second effect, which hands
 * the same chart the new data and options and redraws it, as the Vue wrapper does when its props
 * change. A render that hands over the very objects already applied redraws nothing.
 *
 * The caller memoises `data` and `options` and builds them from copies of its arrays: chart.js
 * instruments an array it is given (a `_chartjs` property, patched mutating methods), and an
 * array that is a consumer's own must not come back changed.
 */
export function useChartInstance(
    data: ChartData<'bar'>,
    options: ChartOptions<'bar'>,
): RefObject<HTMLCanvasElement | null> {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const chartRef = useRef<Chart<'bar'> | null>(null);
    const appliedRef = useRef<{ data: ChartData<'bar'>; options: ChartOptions<'bar'> } | null>(
        null,
    );

    useEffect(() => {
        const canvas = canvasRef.current;
        if (canvas === null) return;
        const chart = new Chart(canvas, { type: 'bar', data, options });
        chartRef.current = chart;
        appliedRef.current = { data, options };
        return () => {
            chart.destroy();
            if (chartRef.current === chart) {
                chartRef.current = null;
                appliedRef.current = null;
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- built once per mount; see below
    }, []);

    useEffect(() => {
        const chart = chartRef.current;
        const applied = appliedRef.current;
        if (chart === null) return;
        if (applied?.data === data && applied.options === options) return;
        chart.data = data;
        chart.options = options;
        appliedRef.current = { data, options };
        chart.update();
    }, [data, options]);

    return canvasRef;
}
