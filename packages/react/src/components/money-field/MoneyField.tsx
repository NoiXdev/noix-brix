import {
    MONEY_FIELD_LABELS,
    formatLabel,
    formatMoney,
    formatMoneyAmount,
    moneyCurrencyName,
    parseMoney,
    resolveDateLocale,
} from '@noix-dev/brix-core';
import { useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent, ComponentPropsWithRef, FocusEvent, KeyboardEvent } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { FIELD_ADORNMENT, FIELD_BOX, FIELD_BOX_INPUT } from './fieldBoxClasses';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type MoneyFieldProps = Omit<
    ComponentPropsWithRef<'input'>,
    'value' | 'defaultValue' | 'type' | 'min' | 'max' | 'step' | 'inputMode' | 'autoComplete'
> & {
    /** The amount in whole minor units, `null` when empty. Give it and the caller owns it. */
    value?: number | null;
    /** The amount the field starts with while it keeps its own. */
    defaultValue?: number | null;
    /** Called with the minor units, or `null`, when a blur or Enter writes a new amount. */
    onValueChange?: (value: number | null) => void;
    /** Called with a refusal's message, and with `null` when the next keystroke clears it. */
    onRefusalChange?: (message: string | null) => void;
    /** The currency, an ISO 4217 code such as `EUR`. */
    currency: string;
    /** How many minor digits the value carries: what your backend stores. Else ISO 4217's. */
    fractionDigits?: number;
    /** A BCP 47 tag, such as `de-DE`; else the provided language, else the document's `lang`. */
    locale?: string;
    /** Takes a negative amount (a credit); refused otherwise. */
    allowNegative?: boolean;
    /** The smallest amount taken, in minor units; a smaller one is refused. */
    min?: number;
    /** The largest amount taken, in minor units; a larger one is refused. */
    max?: number;
};

const holdable = (value: number | null | undefined): value is number =>
    typeof value === 'number' && Number.isSafeInteger(value);
/** What the hidden input posts: the minor units as a decimal string, else nothing. */
const posted = (value: number | null | undefined) => (holdable(value) ? String(value) : '');

/**
 * A text field for an amount of money. Its value is a whole number of the currency's minor units
 * (cents for euros, yen for yen), or `null` while it is empty (never 0); how many minor digits a
 * currency has comes from ISO 4217 (core's `moneyFractionDigits`), or from `fractionDigits`, never
 * from an assumed 100. It reads either decimal separator and drops grouping, as core's
 * `parseMoney` says, with the locale breaking the one tie the text cannot (`1,234`), and never
 * rounds: an amount with more minor digits than the currency has is refused.
 *
 * A value that is not a whole number (`19.99 * 100` is not 1999), and a currency `Intl` refuses
 * (an empty code while a record loads), are drawn as an empty field with a development warning
 * naming the prop; the field never throws while it renders.
 *
 * Only an edit writes: a blur or an Enter after the text was typed in reads it, while tabbing
 * through, or a blur of a read-only field, writes, rounds and refuses nothing. A new value from
 * the parent is shown at once, even over typed text and with focus in the field: the typed text
 * is dropped and a blur writes nothing; only an echo of the field's own last write keeps it.
 * While the field has focus the text is otherwise left as typed. On a commit it is
 * the locale's form (`1.234,50` in de-DE, `1,234.50` in en-GB), with the currency's mark as an adornment on the
 * side the locale puts it, and a negative with a true minus sign and no colour of its own. The
 * name carries the currency: its name from `Intl.DisplayNames` ("Euro"), else its code, hidden,
 * appended to an `aria-labelledby` (a `FormField`'s `attrs` carries one) or else joined to the
 * description.
 *
 * Text it cannot read, a negative without `allowNegative`, and an amount past `max` or under `min`
 * are a refusal: the text stays as typed, the value does not change, the box draws the invalid
 * edge and `onRefusalChange` carries the message, then `null` on the next keystroke, on a new
 * value from the parent (which is shown) and on unmount. The field never draws the message: hand
 * it to a `FormField`'s `error`. While it refuses, the input carries the message as its custom
 * validity, so a native submit (Enter, or a press of Save) is blocked rather than posting the old
 * amount. `name` posts the parsed value through a hidden input, the minor units as a decimal
 * string (`2990`) or the empty string, never the text; the visible input carries no `name`, and
 * a `form` attribute goes on both, so a field outside its form posts into it.
 *
 * The locale is `locale`, else the provided language, else the document's `lang` when the field
 * mounts, resolved as the date fields resolve theirs (`de` when none names one). A text input with `inputMode="decimal"`, not
 * `type="number"` and no `spinbutton`. `className` and `style` land on the root; every other prop
 * (`id`, `aria-*`, `disabled`, handlers) on the input, so `{...field.attrs}` from a `FormField`
 * reaches it. A consumer's `onChange`, `onBlur` and `onKeyDown` run before the field's
 * own.
 */
export function MoneyField({
    value,
    defaultValue = null,
    onValueChange,
    onRefusalChange,
    currency,
    fractionDigits,
    locale,
    allowNegative = false,
    min,
    max,
    disabled,
    readOnly,
    name,
    className,
    style,
    onChange,
    onBlur,
    onKeyDown,
    ...rest
}: MoneyFieldProps) {
    const labels = useFamilyLabels(MONEY_FIELD_LABELS);
    const provided = useUiLanguage();
    const nameId = useId();
    // The document's language when the field mounts, as the Vue field and the date fields read
    // it; nothing on a server.
    const [documentLang] = useState(() =>
        typeof document !== 'undefined' ? document.documentElement.lang : '',
    );
    const format = {
        locale: resolveDateLocale(locale || provided || documentLang),
        currency,
        fractionDigits,
    };
    // Whether `Intl` takes the currency and the digits; an unusable format draws an empty field.
    let usable = true;
    try {
        formatMoney(0, format);
    } catch {
        usable = false;
    }

    const [current, setCurrent] = useControllableState<number | null>({
        value,
        defaultValue,
        onChange: onValueChange,
        latch: true,
    });
    const written = (next: number | null | undefined) =>
        holdable(next) && usable ? formatMoney(next, format).text : '';
    const [text, setText] = useState(() => written(current));
    // Whether the text was typed in since it was last written; only then does a blur read it.
    const [dirty, setDirty] = useState(false);
    // The value the field last wrote, until the parent's next value arrives. Only that next value,
    // when it is this one, is the echo that keeps typed text; any value from the parent clears
    // it, so a later reset to the same number is a reset.
    const [lastWritten, setLastWritten] = useState<{ value: number | null } | null>(null);
    const [refusal, setRefusal] = useState<string | null>(null);
    const boxRef = useRef<HTMLDivElement>(null);
    const hiddenRef = useRef<HTMLInputElement>(null);

    // A new value from the parent shows at once, over typed text too, and clears a refusal: the
    // field wrote nothing since. Only an echo of the field's own last write keeps typed text. A new format shows while the text is neither
    // typed in nor refused. State derived from props, set during render; the refusal's `null`
    // is said in the effect below, never in render.
    const [seenValue, setSeenValue] = useState(current);
    const [cleared, setCleared] = useState(0);
    if (!Object.is(seenValue, current)) {
        setSeenValue(current);
        setLastWritten(null);
        if (refusal) {
            setRefusal(null);
            setDirty(false);
            setText(written(current));
            setCleared((count) => count + 1);
        } else if (!dirty || lastWritten === null || !Object.is(current, lastWritten.value)) {
            setDirty(false);
            setText(written(current));
        }
    }
    const formatKey = `${format.locale}|${currency}|${String(fractionDigits)}`;
    const [seenFormat, setSeenFormat] = useState(formatKey);
    if (seenFormat !== formatKey) {
        setSeenFormat(formatKey);
        if (!dirty && !refusal) setText(written(current));
    }

    // Read and written in handlers and effects only, so a callback runs once per change.
    const said = useRef<string | null>(null);
    const latest = useRef(onRefusalChange);
    useEffect(() => {
        latest.current = onRefusalChange;
    });
    function refuse(message: string | null): void {
        // Set at once, not after a render: the submit an Enter starts reads it in the same task.
        boxRef.current?.querySelector('input')?.setCustomValidity(message ?? '');
        if (said.current === message) return;
        said.current = message;
        setRefusal(message);
        latest.current?.(message);
    }

    useEffect(() => {
        if (cleared === 0 || !said.current) return;
        said.current = null;
        boxRef.current?.querySelector('input')?.setCustomValidity('');
        latest.current?.(null);
    }, [cleared]);
    useEffect(
        () => () => {
            if (said.current) latest.current?.(null);
        },
        [],
    );

    const warned = useRef(new Set<string>());
    useEffect(() => {
        if (process.env.NODE_ENV === 'production') return;
        const problems: string[] = [];
        if (current !== null && current !== undefined && !holdable(current)) {
            problems.push(
                `\`value\` is ${current}, not a whole number of minor units; the field shows it empty.`,
            );
        }
        if (!usable) {
            problems.push(
                `\`currency\` "${currency}"` +
                    (fractionDigits === undefined
                        ? ''
                        : ` with \`fractionDigits\` ${fractionDigits}`) +
                    ' is not one the field can write; it shows the amount empty.',
            );
        }
        for (const problem of problems) {
            if (warned.current.has(problem)) continue;
            warned.current.add(problem);
            console.warn(`Warning: a \`MoneyField\`'s ${problem}`);
        }
    }, [current, usable, currency, fractionDigits]);

    function setValue(next: number | null): void {
        if (current === next) return;
        // Written into the hidden input at once, so a submit in the same task posts it.
        if (hiddenRef.current) hiddenRef.current.value = posted(next);
        setLastWritten({ value: next });
        setCurrent(next);
    }

    /** Reads the typed text and writes it, or refuses it; on blur and on Enter after an edit. */
    function commit(): void {
        if (!dirty || readOnly || !usable) return;
        const reading = parseMoney(text, { ...format, allowNegative });
        if (reading.kind === 'empty') {
            setDirty(false);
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
        setDirty(false);
        refuse(null);
        setText(written(reading.minor));
        setValue(reading.minor);
    }

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        onChange?.(event);
        setText(event.target.value);
        setDirty(true);
        refuse(null);
    };
    const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
        onBlur?.(event);
        commit();
    };
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        onKeyDown?.(event);
        if (event.key === 'Enter') commit();
    };

    const mark = usable ? formatMoney(0, format) : { symbol: '', symbolAt: 'end' as const };
    const given = rest['aria-invalid'];
    const invalid = Boolean(refusal) || given === 'true' || given === true;
    const labelledBy = rest['aria-labelledby'];
    const describedBy =
        [rest['aria-describedby'], labelledBy ? undefined : nameId].filter(Boolean).join(' ') ||
        undefined;

    return (
        <div
            data-slot="money-field"
            className={cn('grid grid-cols-[minmax(0,1fr)] gap-1.5', className)}
            style={style}
        >
            <div
                ref={boxRef}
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
                    readOnly={readOnly}
                    aria-labelledby={labelledBy ? `${labelledBy} ${nameId}` : undefined}
                    aria-describedby={describedBy}
                    aria-invalid={invalid ? 'true' : undefined}
                    className={FIELD_BOX_INPUT}
                    onChange={handleChange}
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
            {name !== undefined ? (
                <input
                    ref={hiddenRef}
                    type="hidden"
                    name={name}
                    form={rest.form}
                    value={posted(current)}
                    disabled={disabled}
                />
            ) : null}
        </div>
    );
}
