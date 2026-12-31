import {
    CRON_FIELD_LABELS,
    BREAKPOINTS,
    CRON_FIELD_RANGES,
    CRON_PRESET_KINDS,
    CRON_PREVIEW_MAX,
    CRON_SEARCH_YEARS,
    checkCronField,
    cronFieldName,
    cronFromPreset,
    cronPresetOf,
    cronValidity,
    describeCron,
    describeCronError,
    formatCronRun,
    formatLabel,
    isTimeZone,
    nextCronRuns,
    parseCron,
    type CronPreset,
    type CronValidity,
} from '@noix-dev/brix-core';
import { useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent, ComponentPropsWithRef, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useControllableState } from '../../lib/useControllableState';
import { Button } from '../button';
import { Chip, ChipGroup } from '../chip';
import { Dialog } from '../dialog';
import { FormField } from '../form-field';
import { ClockIcon } from '../icon';
import { Input } from '../input';
import { SegmentedChoice } from '../segmented-choice';
import { SelectField } from '../select';
import {
    CRON_BUILDER_EXPRESSION,
    CRON_BUILDER_ROW,
    CRON_FIELD_BOX,
    CRON_FIELD_BUILDER_BUTTON,
    CRON_FIELD_ERROR,
    CRON_FIELD_INPUT,
    CRON_FIELD_NOTE,
    CRON_FIELD_RUNS,
} from './cronFieldClasses';

export type CronFieldProps = Omit<
    ComponentPropsWithRef<'input'>,
    | 'value'
    | 'defaultValue'
    | 'type'
    | 'children'
    | 'autoComplete'
    | 'autoCapitalize'
    | 'spellCheck'
> & {
    /** The expression as typed. Give it and the caller owns it. */
    value?: string;
    /** The expression the field starts with while it keeps its own. */
    defaultValue?: string;
    /** Called with the text on every edit, and with the normalised expression the builder applies. */
    onValueChange?: (value: string) => void;
    /** Called with `{ valid, error?, normalized? }` for every text the field validates. */
    onValidity?: (validity: CronValidity) => void;
    /**
     * Reads a `?` alone in the day of the month or the day of the week as `*`, for a server that
     * stores it so; the text keeps it. Refused without this, and in every other field.
     */
    allowAny?: boolean;
    /** Draws the builder button and its dialog. */
    builder?: boolean;
    /** Draws the schedule in plain words under the box. */
    describe?: boolean;
    /** Lists the next runs under the box. */
    preview?: boolean;
    /** How many runs the preview lists: 5, at most `CRON_PREVIEW_MAX`. */
    previewCount?: number;
    /** The zone the schedule runs in and the preview is drawn in; the environment's when not given. */
    timeZone?: string;
    /** The language of names and times; when not given, the provided one, else the document's. */
    locale?: string;
    /** The moment the preview counts from; the moment of the render when not given. */
    now?: Date;
    /** The glyph on the builder button, in place of the package's clock. */
    builderIcon?: ReactNode;
};

type Kind = (typeof CRON_PRESET_KINDS)[number];

const pad = (value: number) => String(value).padStart(2, '0');
const numbers = (from: number, to: number, label: (value: number) => string) =>
    Array.from({ length: to - from + 1 }, (_, index) => ({
        value: String(from + index),
        label: label(from + index),
    }));
const MINUTE_OPTIONS = numbers(0, 59, pad);
const HOUR_OPTIONS = numbers(0, 23, pad);
const DAY_OPTIONS = numbers(1, 31, String);

function tokensOf(expression: string, allowAny: boolean): string[] | null {
    const reading = parseCron(expression, { allowAny });
    if (reading.ok) return [...reading.schedule.fields];
    const tokens = expression.trim().split(/\s+/);
    return tokens.length === 5 ? tokens : null;
}

/**
 * A text field for a cron expression: the classic five fields (minute, hour, day of the month,
 * month, day of the week) or a shorthand such as `@daily`, read by core's `parseCron`. Its value
 * is the text as typed: the field never rewrites it, except that applying the builder writes the
 * normalised expression.
 *
 * VALIDATION runs while typing, and from the first render when a value is given (an empty field
 * says nothing until something is typed into it). A refusal draws the invalid edge and an error
 * line under the box naming the field and the reason, from the label contract (`Hour: 25 is
 * outside 0 to 23.`), joined to the input's description and said through a polite live region
 * once the typing pauses for 700 ms. `onValidity` receives `{ valid, error?, normalized? }` for
 * every text the field validates. Seconds, a year field, `L`, `W`, `#`, `?` and `@reboot` are
 * refused with reasons of their own.
 *
 * `allowAny` is for a server that takes `?` as an alias of `*` in the day of the month and the day of
 * the week: standing alone there it is read as a star by every part of the field, and kept as
 * written, in the text and through the builder. Anywhere else it is still refused.
 *
 * THREE OPT-IN PARTS, all off by default, which leaves a validated text field:
 * - `describe` draws the schedule in plain words under the box (`describeCron`), joined to the
 *   input's description;
 * - `preview` lists the next `previewCount` runs (5, at most `CRON_PREVIEW_MAX`) in `timeZone`
 *   (the environment's when not given) and `locale`, the zone named in the heading. They are read
 *   from `now` (the moment of the render when not given) and computed again when the expression
 *   changes, never on a timer. A run in another year than `now`, in that zone, names its year;
 * - `builder` draws a button at the end of the box that opens a dialog: a choice of preset (every
 *   minute, hourly, daily, weekly, monthly, custom), each with only its own inputs, custom with one
 *   row per field, its range as the hint and its own error; the expression and its description
 *   live under them, and the next runs with `preview`. Apply writes the normalised expression and
 *   closes, Cancel drops the draft, and Apply is disabled while the draft is refused. An
 *   expression no preset fits opens on custom with its five rows filled. The focus returns to the
 *   button. Below `md` the dialog is the bottom sheet.
 *
 * `disabled` fades the box and its button; `readOnly` keeps the text and draws no builder button.
 * `className` and `style` land on the root; every other prop (`id`, `aria-*`, handlers) on the
 * input, so `{...field.attrs}` from a `FormField` reaches it, and the builder button is named by
 * its own words and the field's label. A consumer's `onChange` runs before the field's own.
 *
 * Wording is the label contract's (`cron*`, with `cancel` for the dialog's other button); the
 * language of the weekday and month names and of the times is `locale`, else the provided language,
 * else the document's.
 */
export function CronField({
    value,
    defaultValue = '',
    onValueChange,
    onValidity,
    allowAny = false,
    builder = false,
    describe = false,
    preview = false,
    previewCount = 5,
    timeZone,
    locale: localeProp,
    now,
    builderIcon,
    placeholder,
    disabled = false,
    readOnly = false,
    className,
    style,
    onChange,
    ...rest
}: CronFieldProps) {
    const labels = useFamilyLabels(CRON_FIELD_LABELS);
    const errorId = useId();
    const describeId = useId();
    const buttonWordsId = useId();
    const atId = useId();
    const onId = useId();
    const expressionId = useId();

    const [current, setCurrent] = useControllableState<string>({
        value,
        defaultValue,
        onChange: onValueChange,
        latch: true,
    });
    const [text, setText] = useState(current ?? '');
    // Whether the field shows its verdict: from a given value, or from the first edit.
    const [touched, setTouched] = useState(text !== '');
    const [announcement, setAnnouncement] = useState('');
    const pause = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    // A new value from the parent shows at once. State derived from a prop, set during render.
    const [seen, setSeen] = useState(current);
    if (!Object.is(seen, current)) {
        setSeen(current);
        const next = current ?? '';
        if (next !== text) {
            setText(next);
            if (next !== '') setTouched(true);
        }
    }

    useEffect(() => () => clearTimeout(pause.current), []);

    const parsed = parseCron(text, { allowAny });
    const shownError = touched && !parsed.ok ? parsed.error : null;
    const errorFor = (expression: string) => {
        const reading = parseCron(expression, { allowAny });
        return reading.ok ? '' : describeCronError(reading.error, { labels });
    };
    const errorText = shownError ? describeCronError(shownError, { labels }) : '';

    // Read and written in effects only, so a text is reported once, and again when it is read by
    // another rule.
    const reported = useRef<{ text: string; allowAny: boolean } | null>(null);
    const latestValidity = useRef(onValidity);
    useEffect(() => {
        latestValidity.current = onValidity;
    });
    useEffect(() => {
        const last = reported.current;
        if (!touched || (last?.text === text && last.allowAny === allowAny)) return;
        reported.current = { text, allowAny };
        latestValidity.current?.(cronValidity(text, { allowAny }));
    }, [text, touched, allowAny]);

    const provided = useUiLanguage();
    const locale =
        localeProp ||
        provided ||
        (typeof document !== 'undefined' ? document.documentElement.lang : '') ||
        undefined;
    const zone =
        timeZone && isTimeZone(timeZone)
            ? timeZone
            : Intl.DateTimeFormat().resolvedOptions().timeZone;
    const count = Math.max(1, Math.min(CRON_PREVIEW_MAX, Math.floor(previewCount) || 1));

    const describeText = (expression: string): string | null => {
        const reading = parseCron(expression, { allowAny });
        return reading.ok ? describeCron(reading.schedule, { locale, labels }) : null;
    };
    const runsOf = (expression: string) => {
        const reading = parseCron(expression, { allowAny });
        if (!reading.ok) return [];
        const from = now ?? new Date();
        return nextCronRuns(reading.schedule, {
            from,
            count,
            timeZone: zone,
        }).map((date) => ({
            iso: date.toISOString(),
            text: formatCronRun(date, { locale, timeZone: zone, from }),
        }));
    };

    const description = describe && parsed.ok ? describeText(text) : null;
    const runs = preview && parsed.ok ? runsOf(text) : null;
    const runsHeading = formatLabel(labels.cronFieldNextRuns, { zone });
    const noRuns = formatLabel(labels.cronFieldNoRuns, { years: CRON_SEARCH_YEARS });

    const write = (next: string) => {
        setText(next);
        setTouched(true);
        setCurrent(next);
    };

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        onChange?.(event);
        const typed = event.target.value;
        write(typed);
        setAnnouncement('');
        clearTimeout(pause.current);
        pause.current = setTimeout(() => setAnnouncement(errorFor(typed)), 700);
    };

    const showsBuilder = builder && !readOnly;
    const given = rest['aria-invalid'];
    const invalid = Boolean(shownError) || given === 'true' || given === true;
    const describedBy =
        [
            rest['aria-describedby'],
            shownError ? errorId : undefined,
            description ? describeId : undefined,
        ]
            .filter(Boolean)
            .join(' ') || undefined;
    const fieldLabel = rest['aria-labelledby'];
    const buttonLabelledBy = fieldLabel ? `${buttonWordsId} ${fieldLabel}` : buttonWordsId;

    // --- The builder. ---

    const narrow = useBreakpoint(`(max-width: ${BREAKPOINTS.md - 1}px)`);
    const [open, setOpen] = useState(false);
    const builderButton = useRef<HTMLButtonElement>(null);
    const [kind, setKind] = useState<Kind>('daily');
    const [minute, setMinute] = useState(0);
    const [hour, setHour] = useState(0);
    const [day, setDay] = useState(1);
    const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);
    const [fields, setFields] = useState<string[]>(['0', '0', '*', '*', '*']);
    // The fields the builder opened on, so that a preset keeps their `?`.
    const [like, setLike] = useState<string[] | undefined>(undefined);

    function openBuilder(): void {
        if (disabled) return;
        const reading = parseCron(text, { allowAny });
        const preset: CronPreset = reading.ok
            ? cronPresetOf(reading.schedule)
            : text.trim() === ''
              ? { kind: 'daily', hour: 0, minute: 0 }
              : { kind: 'custom' };
        setKind(preset.kind);
        setMinute('minute' in preset ? preset.minute : 0);
        setHour('hour' in preset ? preset.hour : 0);
        setDay(preset.kind === 'monthly' ? preset.day : 1);
        setWeekdays(preset.kind === 'weekly' ? [...preset.weekdays] : [1, 2, 3, 4, 5]);
        setFields(tokensOf(text, allowAny) ?? ['0', '0', '*', '*', '*']);
        setLike(reading.ok ? [...reading.schedule.fields] : undefined);
        setOpen(true);
    }

    let draft: string;
    switch (kind) {
        case 'minutely':
            draft = cronFromPreset({ kind: 'minutely' }, { like });
            break;
        case 'hourly':
            draft = cronFromPreset({ kind: 'hourly', minute }, { like });
            break;
        case 'daily':
            draft = cronFromPreset({ kind: 'daily', hour, minute }, { like });
            break;
        case 'weekly':
            draft = cronFromPreset({ kind: 'weekly', weekdays, hour, minute }, { like });
            break;
        case 'monthly':
            draft = cronFromPreset({ kind: 'monthly', day, hour, minute }, { like });
            break;
        default:
            draft = fields.map((field) => field.trim()).join(' ');
    }

    function chooseKind(next: string): void {
        // The custom rows start from the draft as it stands, so switching to them loses nothing.
        if (next === 'custom' && kind !== 'custom') {
            setFields(tokensOf(draft, allowAny) ?? fields);
        }
        setKind(next as Kind);
    }

    const rowErrors = fields.map((field, index) => {
        const error = checkCronField(index, field, { allowAny });
        return error ? describeCronError(error, { labels }) : undefined;
    });
    const noDay = kind === 'weekly' && weekdays.length === 0;
    const draftParsed = parseCron(draft, { allowAny });
    let draftError: string | null = null;
    if (noDay) draftError = labels.cronBuilderNoDay;
    // A custom row names its own refusal beside it; this line takes what no row can.
    else if (!draftParsed.ok && !(kind === 'custom' && rowErrors.some(Boolean))) {
        draftError = describeCronError(draftParsed.error, { labels });
    }
    const draftDescription = noDay ? null : describeText(draft);
    const draftRuns = open && preview && !noDay ? runsOf(draft) : null;
    const canApply = draftParsed.ok && !noDay;

    function apply(): void {
        if (!draftParsed.ok || noDay) return;
        write(draftParsed.normalized);
        setOpen(false);
    }

    function returnFocus(event: Event): void {
        event.preventDefault();
        builderButton.current?.focus();
    }

    const words: Record<Kind, string> = {
        minutely: labels.cronPresetMinutely,
        hourly: labels.cronPresetHourly,
        daily: labels.cronPresetDaily,
        weekly: labels.cronPresetWeekly,
        monthly: labels.cronPresetMonthly,
        custom: labels.cronPresetCustom,
    };
    const presetOptions = CRON_PRESET_KINDS.map((option) => ({
        value: option,
        label: words[option],
    }));

    // The days of the week, Monday first, by their short names in the field's language.
    let weekdayFormat: Intl.DateTimeFormat;
    try {
        weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
    } catch {
        weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' });
    }
    const weekdayChips = [1, 2, 3, 4, 5, 6, 0].map((entry) => ({
        value: entry,
        label: weekdayFormat.format(new Date(Date.UTC(2001, 0, 7 + entry))),
    }));

    function toggleWeekday(entry: number, pressed: boolean): void {
        setWeekdays((previous) => {
            const others = previous.filter((other) => other !== entry);
            return pressed ? [...others, entry].sort((a, b) => a - b) : others;
        });
    }

    function rangeHint(index: number): string {
        const range = CRON_FIELD_RANGES[index]!;
        return formatLabel(labels.cronBuilderRange, { min: range.min, max: range.max });
    }

    const timeRow = (
        <div
            role="group"
            aria-labelledby={atId}
            data-slot="cron-field-time"
            className={CRON_BUILDER_ROW}
        >
            <span id={atId}>{labels.cronBuilderAt}</span>
            <SelectField
                value={String(hour)}
                options={HOUR_OPTIONS}
                aria-label={labels.cronFieldHour}
                className="w-20"
                onValueChange={(next) => setHour(Number(next))}
            />
            <span aria-hidden="true">:</span>
            <SelectField
                value={String(minute)}
                options={MINUTE_OPTIONS}
                aria-label={labels.cronFieldMinute}
                className="w-20"
                onValueChange={(next) => setMinute(Number(next))}
            />
        </div>
    );

    return (
        <div
            data-slot="cron-field"
            className={cn('grid grid-cols-[minmax(0,1fr)] gap-1.5', className)}
            style={style}
        >
            <div
                data-slot="input"
                aria-invalid={invalid ? 'true' : undefined}
                className={CRON_FIELD_BOX}
            >
                <input
                    {...rest}
                    data-slot="cron-field-input"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    value={text}
                    placeholder={placeholder}
                    disabled={disabled}
                    readOnly={readOnly}
                    aria-describedby={describedBy}
                    aria-invalid={invalid ? 'true' : undefined}
                    className={CRON_FIELD_INPUT}
                    onChange={handleChange}
                />
                {showsBuilder ? (
                    <>
                        <span id={buttonWordsId} className="sr-only">
                            {labels.cronFieldBuilder}
                        </span>
                        <button
                            ref={builderButton}
                            type="button"
                            data-slot="cron-field-builder"
                            aria-haspopup="dialog"
                            aria-expanded={open ? 'true' : 'false'}
                            aria-labelledby={buttonLabelledBy}
                            disabled={disabled}
                            className={CRON_FIELD_BUILDER_BUTTON}
                            onClick={openBuilder}
                        >
                            {nodeOr(builderIcon, <ClockIcon />)}
                        </button>
                    </>
                ) : null}
                <span role="status" aria-live="polite" className="sr-only">
                    {announcement}
                </span>
            </div>
            {shownError ? (
                <p id={errorId} data-slot="cron-field-error" className={CRON_FIELD_ERROR}>
                    {errorText}
                </p>
            ) : null}
            {description ? (
                <p id={describeId} data-slot="cron-field-description" className={CRON_FIELD_NOTE}>
                    {description}
                </p>
            ) : null}
            {runs ? (
                <div data-slot="cron-field-preview" className={CRON_FIELD_NOTE}>
                    <p>{runsHeading}</p>
                    {runs.length > 0 ? (
                        <ul className={CRON_FIELD_RUNS}>
                            {runs.map((run) => (
                                <li key={run.iso}>
                                    <time dateTime={run.iso}>{run.text}</time>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p>{noRuns}</p>
                    )}
                </div>
            ) : null}

            {showsBuilder ? (
                <Dialog
                    open={open}
                    onOpenChange={setOpen}
                    title={labels.cronFieldBuilderTitle}
                    size="md"
                    sheet={narrow}
                    onCloseAutoFocus={returnFocus}
                    footer={
                        <>
                            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                                {labels.cancel}
                            </Button>
                            <Button
                                type="button"
                                data-testid="cron-field-apply"
                                disabled={!canApply}
                                onClick={apply}
                            >
                                {labels.cronFieldApply}
                            </Button>
                        </>
                    }
                >
                    <div data-slot="cron-field-builder-body" className="grid gap-4">
                        <SegmentedChoice
                            value={kind}
                            options={presetOptions}
                            groupLabel={labels.cronPresetGroup}
                            testidPrefix="cron-preset"
                            onValueChange={chooseKind}
                        />

                        {kind === 'hourly' ? (
                            <FormField label={labels.cronBuilderAtMinute}>
                                {({ attrs: field }) => (
                                    <SelectField
                                        {...field}
                                        value={String(minute)}
                                        options={MINUTE_OPTIONS}
                                        className="w-24"
                                        onValueChange={(next) => setMinute(Number(next))}
                                    />
                                )}
                            </FormField>
                        ) : null}

                        {kind === 'weekly' ? (
                            <div data-slot="cron-field-weekdays" className={CRON_BUILDER_ROW}>
                                <span id={onId}>{labels.cronBuilderOn}</span>
                                <ChipGroup aria-labelledby={onId}>
                                    {weekdayChips.map((chip) => (
                                        <Chip
                                            key={chip.value}
                                            kind="toggle"
                                            label={chip.label}
                                            pressed={weekdays.includes(chip.value)}
                                            data-weekday={chip.value}
                                            onPressedChange={(pressed) =>
                                                toggleWeekday(chip.value, pressed)
                                            }
                                        />
                                    ))}
                                </ChipGroup>
                            </div>
                        ) : null}

                        {kind === 'monthly' ? (
                            <FormField label={labels.cronBuilderOnDay}>
                                {({ attrs: field }) => (
                                    <SelectField
                                        {...field}
                                        value={String(day)}
                                        options={DAY_OPTIONS}
                                        className="w-24"
                                        onValueChange={(next) => setDay(Number(next))}
                                    />
                                )}
                            </FormField>
                        ) : null}

                        {kind === 'daily' || kind === 'weekly' || kind === 'monthly'
                            ? timeRow
                            : null}

                        {kind === 'custom' ? (
                            <div data-slot="cron-field-rows" className="grid gap-3">
                                {fields.map((field, index) => (
                                    <FormField
                                        key={`row:${index}`}
                                        label={cronFieldName(index, labels)}
                                        hint={rangeHint(index)}
                                        error={rowErrors[index]}
                                        data-field={index}
                                    >
                                        {({ attrs: wiring }) => (
                                            <Input
                                                {...wiring}
                                                className="font-mono"
                                                autoComplete="off"
                                                spellCheck={false}
                                                value={field}
                                                onValueChange={(next) =>
                                                    setFields((previous) =>
                                                        previous.map((entry, at) =>
                                                            at === index ? next : entry,
                                                        ),
                                                    )
                                                }
                                            />
                                        )}
                                    </FormField>
                                ))}
                            </div>
                        ) : null}

                        <div
                            data-slot="cron-field-draft"
                            className="border-border grid gap-1.5 border-t pt-3"
                        >
                            <span id={expressionId} className="sr-only">
                                {labels.cronBuilderExpression}
                            </span>
                            <output
                                aria-labelledby={expressionId}
                                data-slot="cron-field-draft-expression"
                                className={CRON_BUILDER_EXPRESSION}
                            >
                                {draft}
                            </output>
                            {draftError ? (
                                <p data-slot="cron-field-draft-error" className={CRON_FIELD_ERROR}>
                                    {draftError}
                                </p>
                            ) : draftDescription ? (
                                <p
                                    data-slot="cron-field-draft-description"
                                    className={CRON_FIELD_NOTE}
                                >
                                    {draftDescription}
                                </p>
                            ) : null}
                            {draftRuns && draftRuns.length > 0 ? (
                                <div className={CRON_FIELD_NOTE}>
                                    <p>{runsHeading}</p>
                                    <ul className={CRON_FIELD_RUNS}>
                                        {draftRuns.map((run) => (
                                            <li key={run.iso}>
                                                <time dateTime={run.iso}>{run.text}</time>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ) : null}
                        </div>
                    </div>
                </Dialog>
            ) : null}
        </div>
    );
}
