/** Bar and stacked column charts and a time-series line chart, drawn in the theme's colour roles. */
export { default as BarChart } from './BarChart.vue';
export { default as StackedBarChart } from './StackedBarChart.vue';
export { default as LineChart } from './LineChart.vue';
export type { LineSeries, LineThreshold } from './LineChart.vue';
// The five categorical series roles leave through this door too. A consumer drawing a legend
// swatch beside the canvas, or colouring anything to match a series, otherwise retypes the five
// names one package out — the drift that ruling 23 built a gate against inside this package.
export { SERIES_ROLES } from './chartColor';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from '../../attributes';
