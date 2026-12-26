/**
 * The date range picker door: a from/to field with presets and two months. Its calendar is the
 * date picker family's and needs the optional peers `react-aria`, `react-stately` and
 * `@internationalized/date`, which is why it is not in the root barrel (ADR 0014).
 */
export { DateRangePicker } from './DateRangePicker';
export type { DateRangePickerProps } from './DateRangePicker';
