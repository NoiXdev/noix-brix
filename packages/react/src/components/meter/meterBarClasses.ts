import { stateToneDotClasses, type StateTone } from '../badge';
import { cn } from '../../lib/cn';

/** A bar's root: one column, allowed to shrink inside a grid or a flex row. */
export const METER_BAR_ROOT = 'grid min-w-0';
/** The head above a bar: the label on the start side, the readout on the end side. */
export const METER_BAR_HEAD = 'mb-1.5 flex items-baseline justify-between gap-3 text-[13px]';
/** The label: 13px at 600, the segmented bar's label; it wraps rather than pushing the readout. */
export const METER_BAR_LABEL = 'min-w-0 font-semibold';
/** The readout: the value at 600, tabular, never wrapped, kept on the end side without a label. */
export const METER_BAR_READOUT = 'ms-auto shrink-0 font-semibold whitespace-nowrap tabular-nums';
/** The share after the value: `--muted-foreground` at 400 (the segmented bar's share string). */
export const METER_BAR_SHARE = 'ms-1 font-normal text-muted-foreground';
/** The share drawn without a value before it: the same, without the gap. */
export const METER_BAR_SHARE_ALONE = 'font-normal text-muted-foreground';
/** The track: 8px of `--muted`, the progress bars' track at the meter's height. */
export const METER_BAR_TRACK = 'relative block h-2 overflow-hidden rounded-full bg-muted';
/** `size="sm"`: 4px, the toast's and the confirm dialog's bar. */
export const METER_BAR_TRACK_SM = 'h-1';
/** The fill: from the inline start, never under 4px above 0; its width is an inline percentage. */
export const METER_BAR_FILL = 'block h-full min-w-1 rounded-full';
/** The fill without a tone: `--primary`, the progress bars' and the slider's fill. */
export const METER_BAR_FILL_DEFAULT = 'bg-primary';

/** The two heights a bar is drawn at. */
export type MeterBarSize = 'sm' | 'md';

/** The track's classes at a size (`md` when not given). */
export function meterBarTrackClass(size: MeterBarSize = 'md'): string {
    return cn(METER_BAR_TRACK, size === 'sm' && METER_BAR_TRACK_SM);
}

/**
 * The fill's colour class: the badge's dot fill for a state tone, `--primary` for no tone or for a
 * value that is not one of the five names.
 */
export function meterBarFillClass(tone?: StateTone | null): string {
    return typeof tone === 'string' && Object.hasOwn(stateToneDotClasses, tone)
        ? stateToneDotClasses[tone]
        : METER_BAR_FILL_DEFAULT;
}
