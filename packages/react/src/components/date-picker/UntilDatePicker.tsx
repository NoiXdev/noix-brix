import { DATE_PICKER_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { CheckIcon } from '../icon';
import { DatePicker, type DatePickerProps } from './DatePicker';
import { useTodayZone } from './todayZone';

export type UntilDatePickerProps = DatePickerProps & {
    /**
     * Whether the period has no end: the field shows the `dateToday` label and the date stays
     * empty.
     */
    openEnd?: boolean;
    /** The open-end button was pressed: the new state of the switch. */
    onOpenEndChange?: (value: boolean) => void;
    /** Whether the period starts open while the field keeps its own switch. */
    defaultOpenEnd?: boolean;
    /** Overrides the `dateOpenEnd` label. */
    openEndLabel?: string;
};

/**
 * The end of a period that may still be running: a date field with an open-end button
 * attached to its right. Pressed, the period has no end date: the date is emptied and the
 * field shows the `dateToday` label until the button is pressed again. Only the button
 * switches, never the row around it. The button's text is the `dateOpenEnd` label;
 * `openEndLabel` overrides it.
 *
 * Values: `value`, `onValueChange` and `defaultValue` are the ISO date ('' when empty), and
 * `openEnd`, `onOpenEndChange` and `defaultOpenEnd` the switch. Opening the end reports the
 * switch first and then, only when a date was set, `''`. Like `DatePicker`, id, name, style,
 * `data-testid` and `aria-*` land on the inner date field (its text input, or for `style` its
 * outer element); the button gets the `data-testid` with `-open-end`, the `dateToday` box with
 * `-today`. `className` lands on the row.
 *
 * Published on `@noix-dev/brix-react/date-picker` with `DatePicker`, for the same reason (ADR
 * 0014). `locale`, `format`, `weekStart` and `timeZone` are passed to the field (see
 * `DatePicker`); a zone the browser does not know is warned about under this name and not passed.
 */
export function UntilDatePicker({
    value,
    onValueChange,
    defaultValue = '',
    openEnd,
    onOpenEndChange,
    defaultOpenEnd = false,
    openEndLabel,
    min = '',
    max = '',
    disabled = false,
    timeZone,
    className,
    ...rest
}: UntilDatePickerProps) {
    const labels = useFamilyLabels(DATE_PICKER_LABELS);
    const zone = useTodayZone('UntilDatePicker', timeZone);

    const [date, setDate] = useControllableState({
        value,
        defaultValue,
        onChange: onValueChange,
        keepOnRelease: true,
    });
    const [ended, setEnded] = useControllableState({
        value: openEnd,
        defaultValue: defaultOpenEnd,
        onChange: onOpenEndChange,
    });

    const testId = (rest as { 'data-testid'?: string })['data-testid'];
    const buttonLabel = openEndLabel ?? labels.dateOpenEnd;

    function toggle(): void {
        const next = !ended;
        setEnded(next);
        if (next && date !== '') {
            setDate('');
        }
    }

    return (
        <div data-slot="until-date-picker" className={cn('flex w-full min-w-0', className)}>
            {ended ? (
                <div
                    data-slot="until-date-picker-label"
                    data-testid={testId ? `${testId}-today` : undefined}
                    className="border-input bg-input/50 dark:bg-input/80 text-primary flex h-8 min-w-0 flex-1 items-center rounded-l-lg border px-2.5 text-sm font-semibold"
                >
                    {labels.dateToday}
                </div>
            ) : (
                <DatePicker
                    {...rest}
                    className="min-w-0 flex-1 [&>div]:rounded-r-none"
                    value={date}
                    min={min}
                    max={max}
                    disabled={disabled}
                    timeZone={zone}
                    onValueChange={setDate}
                />
            )}
            <button
                type="button"
                data-slot="until-date-picker-toggle"
                data-testid={testId ? `${testId}-open-end` : undefined}
                aria-pressed={ended ? 'true' : 'false'}
                disabled={disabled}
                className={cn(
                    'flex h-8 shrink-0 items-center gap-1 rounded-r-lg border border-l-0 px-2.5 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-50',
                    ended
                        ? 'border-primary bg-primary text-primary-foreground focus-visible:ring-primary-foreground hover:opacity-90'
                        : 'border-input bg-muted/50 text-foreground hover:bg-muted',
                )}
                onClick={toggle}
            >
                {ended ? <CheckIcon aria-hidden="true" className="size-3.5" /> : null}
                {buttonLabel}
            </button>
        </div>
    );
}
