/** Bar and stacked column charts, bars and lines over the same categories, a time-series line chart and a scatter or bubble chart, drawn in the theme's colour roles. */
export { default as BarChart } from './BarChart.vue';
export type { BarChartProps } from './props';
export { default as StackedBarChart } from './StackedBarChart.vue';
export type { StackedBarChartProps } from './props';
export { default as LineChart } from './LineChart.vue';
export type { LineChartProps } from './props';
export type { LineSeries, LineThreshold } from './props';
export { default as ScatterChart } from './ScatterChart.vue';
export type { ScatterChartProps, ScatterPoint, ScatterSeries } from './props';
export { default as ComboChart } from './ComboChart.vue';
export type { ComboChartProps, ComboSeries } from './props';
// The five categorical series roles leave through this door too. A consumer drawing a legend
// swatch beside the canvas, or colouring anything to match a series, otherwise retypes the five
// names one package out — the drift that ruling 23 built a gate against inside this package.
export { SERIES_ROLES } from './chartColor';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from '../../attributes';
