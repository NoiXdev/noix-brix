import {
    formatLabel,
    formatMoney,
    formatMoneyAmount,
    moneyCurrencyName,
    parseMoney,
    resolveDateLocale,
} from '@noix-dev/brix-core';
import { useId, useRef, useState } from 'react';
import type { ChangeEvent, ComponentPropsWithRef, FocusEvent, KeyboardEvent } from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { FIELD_ADORNMENT, FIELD_BOX, FIELD_BOX_INPUT } from './fieldBoxClasses';

export type MoneyFieldProps = Omit<
    ComponentPropsWithRef<'input'>,
    'value' | 'defaultValue' | 'type' | 'min' | 'max' | 'step'
> & {
    /** The amount in minor units, `null` when empty. Give it and the caller owns it. */
    value?: number | null;
    /** The amount the field starts with while it keeps its own. */
    defaultValue?: number | null;
    /** Called with the minor units, or `null`, when a blur or Enter writes a new amount. */
    onValueChange?: (value: number | null) => void;
    /** Called with a refusal's message, and with `null` when the next keystroke clears it. */
    onRefusalChange?: (message: string | null) => void;
    /** The currency, an ISO 4217 code such as `EUR`. */
    currency: string;
    /** A BCP 47 tag, such as `de-DE`; else the document's `lang`. */
    locale?: string;
    /** Takes a negative amount (a credit); refused otherwise. */
    allowNegative?: boolean;
    /** The smallest amount taken, in minor units; a smaller one is refused. */
    min?: number;
    /** The largest amount taken, in minor units; a larger one is refused. */
    max?: number;
};

/**
 * A text field for an amount of money. Its value is an integer of the currency's minor units
 * (cents for euros, yen for yen), or `null` while it is empty (never 0); how many minor digits a
 * currency has comes from `Intl`, never from an assumed 100. It reads either decimal separator and
 * drops grouping, as core's `parseMoney` says, and never rounds: an amount with more minor digits
 * than the currency has is refused.
 *
 * While the field has focus the text is left as typed. On blur and on Enter it is the locale's
 * form (`1.234,50` in de-DE, `1,234.50` in en-GB), with the currency's mark as an adornment on the
 * side the locale puts it, and a negative with a true minus sign and no colour of its own. The
 * name carries the currency: its name from `Intl.DisplayNames` ("Euro"), else its code, hidden,
 * appended to an `aria-labelledby` (a `FormField`'s `attrs` carries one) or else joined to the
 * description.
 *
 * Text it cannot read, a negative without `allowNegative`, and an amount past `max` or under `min`
 * are a refusal: the text stays as typed, the value does not change, the box draws the invalid
 * edge and `onRefusalChange` carries the message, then `null` on the next keystroke. The field
 * never draws the message: hand it to a `FormField`'s `error`.
 *
 * The locale is `locale`, else the document's `lang`, resolved as the date fields
 * resolve theirs (`de` when neither names one). A text input with `inputMode="decimal"`, not
 * `type="number"` and no `spinbutton`. `className` and `style` land on the root; every other prop
 * (`id`, `aria-*`, `disabled`, handlers) on the input, so `{...field.attrs}` from a `FormField`
 * reaches it. A consumer's `onChange`, `onFocus`, `onBlur` and `onKeyDown` run before the field's
 * own.
 */
export function MoneyField({
    value,
    defaultValue = null,
    onValueChange,
    onRefusalChange,
    currency,
    locale,
    allowNegative = false,
    min,
    max,
    disabled,
    className,
    style,
    onChange,
    onFocus,
    onBlur,
    onKeyDown,
    ...rest
}: MoneyFieldProps) {
    const labels = useUiLabels();
    const nameId = useId();
    // The document's language, read as the date fields read it; nothing on a server.
    const documentLang = typeof document !== 'undefined' ? document.documentElement.lang : '';
    const format = { locale: resolveDateLocale(locale || documentLang), currency };

    const [current, setCurrent] = useControllableState<number | null>({
        value,
        defaultValue,
        onChange: onValueChange,
        latch: true,
    });
    const written = (next: number | null | undefined) =>
        next === null || next === undefined ? '' : formatMoney(next, format).text;
    const [text, setText] = useState(() => written(current));
    const [focused, setFocused] = useState(false);
    const [refusal, setRefusal] = useState<string | null>(null);

    // A value or a format that changes shows while the field is neither typed in nor refused, as
    // the Vue field's watch does. State derived from props, set during render.
    const key = `${current}|${format.locale}|${currency}`;
    const [seen, setSeen] = useState(key);
    if (seen !== key) {
        setSeen(key);
        if (!focused && !refusal) setText(written(current));
    }

    // Read and written in handlers only, so the callback runs once per change, never in render.
    const said = useRef<string | null>(null);
    function refuse(message: string | null): void {
        if (said.current === message) return;
        said.current = message;
        setRefusal(message);
        onRefusalChange?.(message);
    }

    function setValue(next: number | null): void {
        if (current === next) return;
        setCurrent(next);
    }

    /** Reads the text and writes it, or refuses it; on blur and on Enter. */
    function commit(): void {
        const reading = parseMoney(text, { ...format, allowNegative });
        if (reading.kind === 'empty') {
            setText('');
            refuse(null);
            setValue(null);
            return;
        }
        if (reading.kind === 'unreadable') {
            const example = formatMoney(1250, format).text;
            refuse(formatLabel(labels.moneyFieldUnreadable, { example }));
            return;
        }
        if (reading.kind === 'negative') {
            refuse(labels.moneyFieldNegative);
            return;
        }
        if (max !== undefined && reading.minor > max) {
            const amount = formatMoneyAmount(max, format);
            refuse(formatLabel(labels.moneyFieldAtMost, { amount }));
            return;
        }
        if (min !== undefined && reading.minor < min) {
            const amount = formatMoneyAmount(min, format);
            refuse(formatLabel(labels.moneyFieldAtLeast, { amount }));
            return;
        }
        refuse(null);
        setText(written(reading.minor));
        setValue(reading.minor);
    }

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        onChange?.(event);
        setText(event.target.value);
        refuse(null);
    };
    const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
        onFocus?.(event);
        setFocused(true);
    };
    const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
        onBlur?.(event);
        setFocused(false);
        commit();
    };
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        onKeyDown?.(event);
        if (event.key === 'Enter') commit();
    };

    const mark = formatMoney(0, format);
    const given = rest['aria-invalid'];
    const invalid = Boolean(refusal) || given === 'true' || given === true;
    const labelledBy = rest['aria-labelledby'];
    const describedBy =
        [rest['aria-describedby'], labelledBy ? undefined : nameId].filter(Boolean).join(' ') ||
        undefined;

    return (
        <div data-slot="money-field" className={cn('grid gap-1.5', className)} style={style}>
            <div
                data-slot="input"
                aria-invalid={invalid ? 'true' : undefined}
                className={FIELD_BOX}
            >
                {mark.symbolAt === 'start' ? (
                    <span
                        data-slot="money-field-symbol"
                        aria-hidden="true"
                        className={FIELD_ADORNMENT}
                    >
                        {mark.symbol}
                    </span>
                ) : null}
                <input
                    {...rest}
                    data-slot="money-field-input"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={text}
                    disabled={disabled}
                    aria-labelledby={labelledBy ? `${labelledBy} ${nameId}` : undefined}
                    aria-describedby={describedBy}
                    aria-invalid={invalid ? 'true' : undefined}
                    className={FIELD_BOX_INPUT}
                    onChange={handleChange}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    onKeyDown={handleKeyDown}
                />
                {mark.symbolAt === 'end' ? (
                    <span
                        data-slot="money-field-symbol"
                        aria-hidden="true"
                        className={FIELD_ADORNMENT}
                    >
                        {mark.symbol}
                    </span>
                ) : null}
                <span id={nameId} className="sr-only">
                    {moneyCurrencyName(format)}
                </span>
            </div>
        </div>
    );
}
