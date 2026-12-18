import {
    PROGRESS_BAR_LABELS,
    announceDue,
    formatLabel,
    formatShare,
    progressPercent,
} from '@noix-dev/brix-core';
import { useEffect, useId, useRef, useState, type ComponentPropsWithRef } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import type { StateTone } from '../badge';
import {
    METER_BAR_FILL,
    METER_BAR_HEAD,
    METER_BAR_LABEL,
    METER_BAR_READOUT,
    METER_BAR_SHARE,
    meterBarFillClass,
    meterBarTrackClass,
    type MeterBarSize,
} from '../meter/meterBarClasses';
import {
    PROGRESS_BAR,
    PROGRESS_BAR_DETAIL,
    PROGRESS_BAR_END_READOUT,
    PROGRESS_BAR_END_ROW,
    PROGRESS_BAR_END_TRACK,
    PROGRESS_BAR_STATUS,
    PROGRESS_BAR_SWEEP,
} from './progressBarClasses';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type ProgressBarProps = Omit<ComponentPropsWithRef<'div'>, 'role' | 'children'> & {
    /** How far the work is, out of `max`; `null` (the default) is indeterminate. */
    value?: number | null;
    /** The amount of the whole work; 0 or below draws the empty track. */
    max?: number;
    /** The name, drawn above the bar; without it name the bar with `aria-label`. */
    label?: string;
    /** The caller's readout (`9.6 MB of 31 MB`); the percent when not given. */
    readout?: string;
    /** Written after the readout in the muted ink (`31%`), and in the value text. */
    share?: string;
    /** Where the readout is shown: after the label, after the bar, or not at all. */
    readoutPosition?: 'head' | 'end' | 'none';
    /** A second line under the bar, cut to one line with its whole text in `title`. */
    detail?: string;
    /** The fill: one of the badge's state tones; `--primary` when not given. */
    tone?: StateTone;
    /** `md` draws the track 8px tall, `sm` 4px. */
    size?: MeterBarSize;
    /** Speaks the progress at each quarter, at most every ten seconds, and at the end. */
    announce?: boolean;
};

/**
 * A progress bar for work that is under way: determinate or indeterminate, named, with a readout
 * the caller formats.
 *
 * The track is `role="progressbar"`, named by `label`; without one, a caller's `aria-label` or
 * `aria-labelledby` names the track rather than the root. It needs one of the three, and warns once
 * in development without. With a `value` it is determinate: `aria-valuenow` is the whole percent
 * (`progressPercent` in core) and the fill is the exact share, never under 4px; at 0, or with a
 * `max` of 0 or below, no fill is drawn. Without a value (`null`, the default) it is indeterminate:
 * no `aria-valuenow`, and a third of the track sweeps across it, standing still in the middle under
 * reduced motion.
 *
 * The readout is the caller's text (`9.6 MB of 31 MB`), and `share` follows it in the muted ink;
 * without a readout a determinate bar writes its percent. `aria-valuetext` is the readout and the
 * share joined by a comma, wherever the readout is shown: above the bar after the label (`head`,
 * which is drawn only with a `label`), after the bar (`end`), or not at all (`none`). The visible
 * readout is hidden from assistive technology, so nothing is read twice. `detail` is a second line,
 * cut to one line with its whole text in `title`, outside the name and the value text.
 *
 * With `announce`, a status line speaks the bar's name and value text at each new quarter, at most
 * every ten seconds, and its name and "done" at the end (`announceDue` in core); nothing is spoken
 * when it mounts, while it is indeterminate, or on a server. `className` and every other attribute
 * land on the root.
 */
export function ProgressBar({
    value = null,
    max = 100,
    label,
    readout,
    share,
    readoutPosition = 'head',
    detail,
    tone,
    size = 'md',
    announce = false,
    className,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    ...rest
}: ProgressBarProps) {
    const labels = useFamilyLabels(PROGRESS_BAR_LABELS);
    const language = useUiLanguage();
    const labelId = useId();
    const percent = progressPercent(value, max);
    const width =
        value === null ||
        value === undefined ||
        !Number.isFinite(max) ||
        max <= 0 ||
        !Number.isFinite(value) ||
        value <= 0
            ? null
            : Math.min(value / max, 1) * 100;
    const readoutText =
        readout !== undefined && readout !== ''
            ? readout
            : percent === null
              ? undefined
              : formatShare(percent * 10, language);
    const valueText =
        readoutText === undefined
            ? undefined
            : share !== undefined && share !== ''
              ? `${readoutText}, ${share}`
              : readoutText;
    const headReadout = Boolean(label) && readoutPosition === 'head' && readoutText !== undefined;
    const endReadout = readoutPosition === 'end' && readoutText !== undefined;

    const [spoken, setSpoken] = useState('');
    const previous = useRef<number | null>(null);
    const lastAt = useRef<number | null>(null);
    const latest = useRef({ label, ariaLabel, ariaLabelledBy, valueText, labels });

    // Declared before the effects that read it, so they see this render's values.
    useEffect(() => {
        latest.current = { label, ariaLabel, ariaLabelledBy, valueText, labels };
    });

    useEffect(() => {
        if (process.env.NODE_ENV === 'production') return;
        const { label: named, ariaLabel: given, ariaLabelledBy: by } = latest.current;
        if (!named && !given && !by) {
            console.warn(
                'Warning: `ProgressBar` needs a name: give it `label`, `aria-label` or `aria-labelledby`.',
            );
        }
    }, []);

    useEffect(() => {
        if (!announce) {
            previous.current = null;
            return;
        }
        if (previous.current === null) {
            previous.current = percent ?? 0;
            lastAt.current = null;
            return;
        }
        // A restart (the value falls back under the first quarter, to 0, or goes indeterminate)
        // is a new run, measured from where it went back to. A smaller drop is jitter: it keeps
        // the last announced value and the 10 s window.
        if (percent === null || (percent < 25 && percent < previous.current)) {
            previous.current = percent ?? 0;
            lastAt.current = null;
        }
        const now = Date.now();
        const due = announceDue(previous.current, percent, lastAt.current, now);
        if (due === null || percent === null) return;
        previous.current = percent;
        lastAt.current = now;
        const current = latest.current;
        let name = current.label || current.ariaLabel || '';
        if (!name && current.ariaLabelledBy) {
            name = current.ariaLabelledBy
                .split(/\s+/)
                .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
                .filter(Boolean)
                .join(' ');
        }
        setSpoken(
            due === 'done'
                ? formatLabel(current.labels.progressBarDone, { label: name })
                : formatLabel(current.labels.progressBarAnnounce, {
                      label: name,
                      readout: current.valueText ?? '',
                  }),
        );
    }, [announce, percent]);

    return (
        <div {...rest} data-slot="progress-bar" className={cn(PROGRESS_BAR, className)}>
            {label ? (
                <div data-slot="progress-bar-head" className={METER_BAR_HEAD}>
                    <span id={labelId} data-slot="progress-bar-label" className={METER_BAR_LABEL}>
                        {label}
                    </span>
                    {headReadout ? (
                        <span
                            data-slot="progress-bar-readout"
                            aria-hidden="true"
                            className={METER_BAR_READOUT}
                        >
                            {readoutText}
                            {share ? <span className={METER_BAR_SHARE}>{share}</span> : null}
                        </span>
                    ) : null}
                </div>
            ) : null}
            {endReadout ? (
                <div className={PROGRESS_BAR_END_ROW}>
                    <span
                        data-slot="progress-bar-track"
                        role="progressbar"
                        className={cn(meterBarTrackClass(size), PROGRESS_BAR_END_TRACK)}
                        aria-labelledby={label ? labelId : ariaLabelledBy}
                        aria-label={ariaLabel}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={percent ?? undefined}
                        aria-valuetext={valueText}
                    >
                        {percent === null ? (
                            <span
                                data-slot="progress-bar-fill"
                                className={cn(PROGRESS_BAR_SWEEP, meterBarFillClass(tone))}
                            />
                        ) : width !== null ? (
                            <span
                                data-slot="progress-bar-fill"
                                className={cn(METER_BAR_FILL, meterBarFillClass(tone))}
                                style={{ width: `${width}%` }}
                            />
                        ) : null}
                    </span>
                    <span
                        data-slot="progress-bar-readout"
                        aria-hidden="true"
                        className={PROGRESS_BAR_END_READOUT}
                    >
                        {readoutText}
                        {share ? <span className={METER_BAR_SHARE}>{share}</span> : null}
                    </span>
                </div>
            ) : (
                <span
                    data-slot="progress-bar-track"
                    role="progressbar"
                    className={meterBarTrackClass(size)}
                    aria-labelledby={label ? labelId : ariaLabelledBy}
                    aria-label={ariaLabel}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent ?? undefined}
                    aria-valuetext={valueText}
                >
                    {percent === null ? (
                        <span
                            data-slot="progress-bar-fill"
                            className={cn(PROGRESS_BAR_SWEEP, meterBarFillClass(tone))}
                        />
                    ) : width !== null ? (
                        <span
                            data-slot="progress-bar-fill"
                            className={cn(METER_BAR_FILL, meterBarFillClass(tone))}
                            style={{ width: `${width}%` }}
                        />
                    ) : null}
                </span>
            )}
            {detail ? (
                <p data-slot="progress-bar-detail" title={detail} className={PROGRESS_BAR_DETAIL}>
                    {detail}
                </p>
            ) : null}
            {announce ? (
                <span data-slot="progress-bar-status" role="status" className={PROGRESS_BAR_STATUS}>
                    {spoken}
                </span>
            ) : null}
        </div>
    );
}
