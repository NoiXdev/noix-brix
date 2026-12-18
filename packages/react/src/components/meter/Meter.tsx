import { METER_LABELS, formatLabel, meterShares, readMeter } from '@noix-dev/brix-core';
import { useId, type ComponentPropsWithRef } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import type { StateTone } from '../badge';
import {
    METER_BAR_FILL,
    METER_BAR_HEAD,
    METER_BAR_LABEL,
    METER_BAR_READOUT,
    METER_BAR_ROOT,
    METER_BAR_SHARE,
    METER_BAR_SHARE_ALONE,
    meterBarFillClass,
    meterBarTrackClass,
    type MeterBarSize,
} from './meterBarClasses';

export type MeterProps = Omit<ComponentPropsWithRef<'div'>, 'role' | 'children'> & {
    /** The value; below 0 or not finite reads as 0, above `max` is written as it is. */
    value: number;
    /** The maximum; 0 or below draws the empty track and writes no share. */
    max?: number;
    /** The name and the head's start; without it a caller names the meter with `aria-label`. */
    label?: string;
    /** What the head's end shows; the value text always carries both. */
    readout?: 'both' | 'value' | 'share' | 'none';
    /** Written after the value, after a no-break space (`h`). */
    unit?: string;
    /** Turns the value into text; the number in `locale` when not given. `unit` still follows. */
    format?: (value: number) => string;
    /**
     * The locale the value and the share are written in; the provided language
     * (`UiLanguageProvider`) when not given, else the runtime's own.
     */
    locale?: string;
    /** The fill: one of the badge's state tones; `--primary` when not given. */
    tone?: StateTone;
    /** A custom property's name for the fill (`--series-2`); wins over `tone`. */
    role?: string;
    /** `md` draws the track 8px tall, `sm` 4px. */
    size?: MeterBarSize;
};

const ROLE = /^--[\w-]+$/;

/**
 * A meter: one horizontal bar for a value out of a maximum, with a label and a readout of the
 * value and its share, drawn in HTML with the width as an inline percentage.
 *
 * It is output only: it is not a tab stop and has no hover, disabled or invalid state. The share
 * is the value over `max` in tenths of a percent, written with at most one decimal in the locale
 * (`meterShares` and `readMeter` in core); a value above 0 never reads 0% and its fill is never
 * under 4px, and the fill is as long as the share. A value below 0 or not a finite number reads
 * as 0; at 0 no fill is drawn. A `max` of 0 or below draws the empty track and writes no share.
 * Above the maximum the fill stops at the whole track, `aria-valuenow` is clamped to `max`, and
 * the value text and the readout write the true value and share ("44 h, 110%"); the tone stays the
 * caller's. With a `max` of 0 or below the track's `aria-valuemax` is 1 and `aria-valuenow` 0, so
 * the range a reader is given is never empty.
 *
 * The fill is `--primary`, or the badge's dot fill of a state `tone`. `role` names a custom
 * property instead (`--series-2`), wins over `tone`, and is taken only when it is `--` and word
 * characters: anything else is ignored. A role the caller names is theirs to measure against the
 * `--muted` track. Two series roles are under 3:1 there: `--series-1` in graphite dark (2.92) and
 * noix dark (2.99), while kingfisher dark clears it at 3.05, and `--series-5` in every light mode
 * (2.77). The readout writes every value, so the fill is never the only cue for the value. A tone's
 * meaning (that 44 of 40 h is too many, say) is carried by its colour alone, so the caller says it
 * in words, in the label or in the text around the meter.
 *
 * The track is `role="meter"`, named by `label`; without one, a caller's `aria-label` or
 * `aria-labelledby` names the track rather than the root, which takes no ARIA role. A meter needs
 * one of the three: with none it has no accessible name. A `label` wins over a caller's
 * `aria-labelledby`. Without a label the head still holds the readout unless `readout` is `none`. Its
 * `aria-valuetext` is the value and the share (`meterValueText`) whatever `readout` shows, and
 * the visible readout is hidden from assistive technology so nothing is read twice. Nothing moves:
 * a caller who wants a transition puts one on the fill through a class. `className` and every other
 * attribute land on the root.
 */
export function Meter({
    value,
    max = 100,
    label,
    readout = 'both',
    unit,
    format,
    locale,
    tone,
    role,
    size = 'md',
    className,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    ...rest
}: MeterProps) {
    const labels = useFamilyLabels(METER_LABELS);
    const provided = useUiLanguage();
    const labelId = useId();
    const reading = readMeter({
        value,
        max,
        share: meterShares([value], max)[0] ?? null,
        unit,
        format,
        locale: locale ?? provided,
    });
    const spoken =
        reading.shareText === null
            ? reading.valueText
            : formatLabel(labels.meterValueText, {
                  value: reading.valueText,
                  share: reading.shareText,
              });
    const fillRole = role !== undefined && ROLE.test(role) ? role : null;

    return (
        <div {...rest} data-slot="meter" className={cn(METER_BAR_ROOT, className)}>
            {label || readout !== 'none' ? (
                <div data-slot="meter-head" className={METER_BAR_HEAD}>
                    {label ? (
                        <span id={labelId} data-slot="meter-label" className={METER_BAR_LABEL}>
                            {label}
                        </span>
                    ) : null}
                    {readout !== 'none' ? (
                        <span
                            data-slot="meter-readout"
                            aria-hidden="true"
                            className={METER_BAR_READOUT}
                        >
                            {readout === 'both' ? (
                                <>
                                    {reading.valueText}
                                    {reading.shareText !== null ? (
                                        <span className={METER_BAR_SHARE}>{reading.shareText}</span>
                                    ) : null}
                                </>
                            ) : readout === 'value' ? (
                                reading.valueText
                            ) : reading.shareText !== null ? (
                                <span className={METER_BAR_SHARE_ALONE}>{reading.shareText}</span>
                            ) : (
                                reading.valueText
                            )}
                        </span>
                    ) : null}
                </div>
            ) : null}
            <span
                data-slot="meter-track"
                role="meter"
                className={meterBarTrackClass(size)}
                aria-labelledby={label ? labelId : ariaLabelledBy}
                aria-label={ariaLabel}
                aria-valuemin={0}
                aria-valuemax={reading.rangeMax}
                aria-valuenow={reading.now}
                aria-valuetext={spoken}
            >
                {reading.drawn ? (
                    <span
                        data-slot="meter-fill"
                        className={cn(
                            METER_BAR_FILL,
                            fillRole ? undefined : meterBarFillClass(tone),
                        )}
                        style={{
                            width: `${reading.width}%`,
                            backgroundColor: fillRole ? `var(${fillRole})` : undefined,
                        }}
                    />
                ) : null}
            </span>
        </div>
    );
}
