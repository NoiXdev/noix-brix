import type { ChartData, ChartOptions, ChartType, DefaultDataPoint, Plugin } from 'chart.js';
import { Chart } from 'chart.js';
import { type RefObject, useEffect, useRef } from 'react';

/**
 * The lifetime of one chart, shared by every chart of the family and private to it: the door
 * exports neither this hook nor anything it returns. Attach the returned ref to the chart's
 * `<canvas>`. The type is `'bar'` unless `config.type` names another; `config.plugins` are the
 * chart's own plugins, handed over once at construction; `config.onChart` is told the live chart
 * (and `null` once it is gone), for a caller that has to ask it where a value is drawn.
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
export function useChartInstance<TType extends ChartType = 'bar', TData = DefaultDataPoint<TType>>(
    data: ChartData<TType, TData>,
    options: ChartOptions<TType>,
    config: {
        type?: TType;
        plugins?: Plugin<TType>[];
        onChart?: (chart: Chart<TType, TData> | null) => void;
    } = {},
): RefObject<HTMLCanvasElement | null> {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const chartRef = useRef<Chart<TType, TData> | null>(null);
    const appliedRef = useRef<{
        data: ChartData<TType, TData>;
        options: ChartOptions<TType>;
    } | null>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (canvas === null) return;
        const chart = new Chart<TType, TData>(canvas, {
            type: config.type ?? ('bar' as TType),
            data,
            options,
            plugins: config.plugins,
        });
        chartRef.current = chart;
        appliedRef.current = { data, options };
        config.onChart?.(chart);
        return () => {
            chart.destroy();
            if (chartRef.current === chart) {
                chartRef.current = null;
                appliedRef.current = null;
                config.onChart?.(null);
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
