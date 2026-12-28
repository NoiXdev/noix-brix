/** Bar and stacked column charts, bars and lines over the same categories, a time-series line chart and a scatter or bubble chart, drawn in the theme's colour roles. */
export { BarChart } from './BarChart';
export type { BarChartProps } from './BarChart';
export { StackedBarChart } from './StackedBarChart';
export type { StackedBarChartProps } from './StackedBarChart';
export { LineChart } from './LineChart';
export type { LineChartProps } from './LineChart';
export type { LineSeries, LineThreshold } from './LineChart';
export { ScatterChart } from './ScatterChart';
export type { ScatterChartProps, ScatterPoint, ScatterSeries } from './ScatterChart';
export { ComboChart } from './ComboChart';
export type { ComboChartProps, ComboSeries } from './ComboChart';
// The five categorical series roles leave through this door too. A consumer drawing a legend
// swatch beside the canvas, or colouring anything to match a series, otherwise retypes the five
// names one package out — the drift that ruling 23 built a gate against inside this package.
export { SERIES_ROLES } from './chartColor';
