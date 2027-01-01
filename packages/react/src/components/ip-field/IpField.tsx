import {
    IP_FIELD_LABELS,
    cleanIpText,
    formatIpCount,
    formatLabel,
    ipExamples,
    ipPreview,
    ipRefusalMessage,
    ipSizeChoices,
    readIp,
    resolveDateLocale,
    type IpKind,
    type IpVersion,
} from '@noix-dev/brix-core';
import { Fragment, useId, useRef, useState } from 'react';
import type { ChangeEvent, ComponentPropsWithRef, FocusEvent, KeyboardEvent } from 'react';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useReadField } from '../../lib/useReadField';
import { ChevronDownIcon } from '../icon';
import { MenuContent, MenuRadioGroup, MenuRadioItem, MenuRoot, MenuTrigger } from '../menu';
import {
    IP_FIELD_BOX,
    IP_FIELD_CHANGED,
    IP_FIELD_DETAILS,
    IP_FIELD_ERROR,
    IP_FIELD_INPUT,
    IP_FIELD_NOTE,
    IP_FIELD_SIZE,
    IP_FIELD_SIZE_COUNT,
    IP_FIELD_SIZE_ICON,
    IP_FIELD_SIZE_ROW,
    IP_FIELD_SIZES,
    IP_FIELD_TERM,
    IP_FIELD_VALUE,
    IP_FIELD_VERSION,
} from './ipFieldClasses';

export type IpFieldProps = Omit<
    ComponentPropsWithRef<'input'>,
    'value' | 'defaultValue' | 'type'
> & {
    /**
     * The value as one clean text (`192.0.2.1`, `192.0.2.0/24`, `192.0.2.10-192.0.2.50`), `''`
     * while it is empty or the text cannot be read. Give it and the caller owns it.
     */
    value?: string;
    /** The value the field starts with while it keeps its own. */
    defaultValue?: string;
    /** Called with the clean text when a new value is read, and with `''` when there is none. */
    onValueChange?: (value: string) => void;
    /** Called with a refusal's message, and with `null` when it is gone. */
    onRefusalChange?: (message: string | null) => void;
    /** What the field takes: one address, a network, a range, or several of them. */
    kinds?: readonly IpKind[];
    /** The versions it takes: `4`, `6` or both. */
    versions?: readonly IpVersion[];
    /**
     * What happens to an address inside a network (`192.0.2.37/24`): `mask` makes it the network
     * and says so, `refuse` asks for the network, `keep` keeps the address beside its size.
     */
    hostPart?: 'mask' | 'refuse' | 'keep';
    /** What stands under a value: `line` is its ends and its size, `details` a table, `none` nothing. */
    preview?: 'none' | 'line' | 'details';
    /** Shows the size at the end of the box, which opens a list of sizes. Where networks are taken. */
    prefixMenu?: boolean;
    /** Networks, ranges or addresses the value must lie in, in any one of them. */
    within?: string | readonly string[];
    /** Networks, ranges or addresses the value must not touch. */
    exclude?: string | readonly string[];
    /** The shortest prefix taken, so the largest network; one number, or one per version. */
    minPrefix?: number | Partial<Record<IpVersion, number>>;
    /** The longest prefix taken, so the smallest network; one number, or one per version. */
    maxPrefix?: number | Partial<Record<IpVersion, number>>;
    /**
     * The language the counts are grouped in, a BCP 47 tag; else the provided language, else the
     * document's `lang`.
     */
    locale?: string;
};

const ADDRESS: readonly IpKind[] = ['address'];
const BOTH: readonly IpVersion[] = [4, 6];

/** Puts the focus on the size in use once the list has opened on its first row. */
function startHere(row: HTMLElement | null) {
    const timer = setTimeout(() => row?.closest<HTMLElement>('[role="menuitemradio"]')?.focus());
    return () => clearTimeout(timer);
}

/**
 * A text field for an IP address, a network or a range of addresses, in either version of the
 * protocol. The value is one clean text: an IPv6 address in lower case and short
 * (`2001:db8::1`), a network with its prefix (`192.0.2.0/24`), a range with both ends
 * (`192.0.2.10-192.0.2.50`), and the empty string while the field is empty or its text cannot be
 * read. The reading is core's `readIp`, for a form or a server to use as well.
 *
 * The text is read when the field is left, or on Enter, and only after an edit. While typing, a
 * character no address holds is dropped and a comma becomes a dot, because a number pad may have
 * none; a pasted text is left whole. A network takes a prefix or a subnet mask, after a slash or a
 * space, and a range may name only the last number of its end (`192.0.2.10-50`).
 *
 * A text it refuses stays, with a sentence under the box that names the rule; the value is then
 * empty, `onRefusalChange` carries the sentence, and the input carries it as its custom validity,
 * so a native submit is blocked. The field draws that sentence itself, so a `FormField` round it
 * needs no `error` for it. What the field changed on its own (an address made its network) is said
 * in a line too, and announced.
 *
 * Where networks are taken, the end of the box shows the size and opens a list of them, each with
 * its mask and how many addresses a device can take; choosing one rewrites the text. `preview` puts
 * a line, or a table, under a value.
 *
 * `name` posts the value through a hidden input, never the text. The field is written from left to
 * right in every language. `className` and `style` land on the root; every other prop (`id`,
 * `aria-*`, `disabled`, handlers) on the input, so `{...field.attrs}` from a `FormField` reaches
 * it, and a consumer's handler runs before the field's own.
 */
export function IpField({
    value,
    defaultValue = '',
    onValueChange,
    onRefusalChange,
    kinds = ADDRESS,
    versions = BOTH,
    hostPart = 'mask',
    preview = 'line',
    prefixMenu = true,
    within,
    exclude,
    minPrefix,
    maxPrefix,
    locale,
    placeholder,
    disabled = false,
    readOnly = false,
    name,
    className,
    style,
    onChange,
    onBlur,
    onKeyDown,
    ...rest
}: IpFieldProps) {
    const labels = useFamilyLabels(IP_FIELD_LABELS);
    const provided = useUiLanguage();
    // The document's language when the field mounts; nothing on a server.
    const [documentLang] = useState(() =>
        typeof document !== 'undefined' ? document.documentElement.lang : '',
    );
    const language = resolveDateLocale(locale || provided || documentLang);
    const errorId = useId();
    const noteId = useId();
    const options = { kinds, versions, hostPart, within, exclude, minPrefix, maxPrefix };

    const {
        value: current,
        text,
        note,
        refusal,
        boxRef,
        hiddenRef,
        type,
        take,
        commit,
    } = useReadField({
        value,
        defaultValue,
        write: (next) => next,
        read: (typed) => {
            const reading = readIp(typed, options);
            if (reading.kind === 'refused') return { refusal: ipRefusalMessage(reading, labels) };
            if (reading.kind === 'empty') return { value: '', shown: '', note: null };
            const note = reading.masked
                ? formatLabel(labels.ipFieldMasked, { network: reading.text, typed: typed.trim() })
                : null;
            return { value: reading.text, shown: reading.text, note };
        },
        readOnly,
        onValue: onValueChange,
        onRefusal: onRefusalChange,
    });

    const shown = refusal === null ? ipPreview(current, labels, language) : null;
    const line = preview === 'line' ? (shown?.line ?? null) : null;
    const details = preview === 'details' ? (shown?.details ?? []) : [];

    const showsSizes = prefixMenu && kinds.includes('network');
    const sizes = showsSizes ? ipSizeChoices(text, options) : null;
    const size = sizes?.prefix == null ? '/' : `/${sizes.prefix}`;
    const [open, setOpen] = useState(false);
    // Read by the button's blur, which the opening list causes before it is drawn.
    const opened = useRef(false);

    function handleOpenChange(next: boolean): void {
        opened.current = next;
        setOpen(next);
        // Closed without a choice: the text the field was left with is read now.
        if (!next) commit();
    }
    function choose(prefix: string): void {
        const choice = sizes?.choices.find((each) => String(each.prefix) === prefix);
        if (choice) take(choice.text);
    }

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        onChange?.(event);
        const input = event.target;
        const typing = event.nativeEvent as InputEvent;
        if (typing.inputType === 'insertText' && !typing.isComposing) {
            const clean = cleanIpText(input.value);
            if (clean !== input.value) {
                const caret = cleanIpText(
                    input.value.slice(0, input.selectionStart ?? input.value.length),
                ).length;
                input.value = clean;
                input.setSelectionRange(caret, caret);
            }
        }
        type(input.value);
    };
    const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
        onBlur?.(event);
        // On the way to the sizes the text is not finished: the size may be what it lacks.
        if (event.currentTarget.parentElement?.contains(event.relatedTarget)) return;
        commit();
    };
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        onKeyDown?.(event);
        if (event.key === 'Enter') commit();
    };

    const given = rest['aria-invalid'];
    const invalid = refusal !== null || given === 'true' || given === true;
    const describedBy = [
        rest['aria-describedby'],
        refusal !== null ? errorId : undefined,
        note !== null || line !== null ? noteId : undefined,
    ];

    return (
        <div
            data-slot="ip-field"
            className={cn('grid grid-cols-[minmax(0,1fr)] gap-1.5', className)}
            style={style}
        >
            <div
                ref={boxRef}
                data-slot="input"
                dir="ltr"
                aria-invalid={invalid ? 'true' : undefined}
                className={IP_FIELD_BOX}
            >
                <input
                    dir="ltr"
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    {...rest}
                    data-slot="ip-field-input"
                    type="text"
                    value={text}
                    placeholder={placeholder ?? ipExamples(options)[0]}
                    disabled={disabled}
                    readOnly={readOnly}
                    aria-describedby={describedBy.filter(Boolean).join(' ') || undefined}
                    aria-invalid={invalid ? 'true' : undefined}
                    className={IP_FIELD_INPUT}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    onKeyDown={handleKeyDown}
                />
                {versions.length > 1 && shown ? (
                    <span data-slot="ip-field-version" className={IP_FIELD_VERSION}>
                        IPv{shown.version}
                    </span>
                ) : null}
                {showsSizes ? (
                    <MenuRoot open={open} onOpenChange={handleOpenChange}>
                        <MenuTrigger asChild>
                            <button
                                type="button"
                                data-slot="ip-field-size"
                                aria-label={`${labels.ipFieldSize}, ${size}`}
                                disabled={disabled || readOnly || sizes === null}
                                className={IP_FIELD_SIZE}
                                onBlur={() => {
                                    if (!opened.current) commit();
                                }}
                            >
                                {size}
                                <ChevronDownIcon className={IP_FIELD_SIZE_ICON} />
                            </button>
                        </MenuTrigger>
                        <MenuContent className={IP_FIELD_SIZES}>
                            <MenuRadioGroup value={String(sizes?.prefix)} onValueChange={choose}>
                                {sizes?.choices.map((choice) => (
                                    <MenuRadioItem
                                        key={choice.prefix}
                                        value={String(choice.prefix)}
                                    >
                                        <span
                                            ref={
                                                choice.prefix === sizes.prefix
                                                    ? startHere
                                                    : undefined
                                            }
                                            data-slot="ip-field-size-row"
                                            dir="ltr"
                                            className={IP_FIELD_SIZE_ROW}
                                        >
                                            <span>/{choice.prefix}</span>
                                            <span>{choice.mask}</span>
                                            <span className={IP_FIELD_SIZE_COUNT}>
                                                {formatIpCount(choice.usable, language)}
                                            </span>
                                        </span>
                                    </MenuRadioItem>
                                ))}
                            </MenuRadioGroup>
                        </MenuContent>
                    </MenuRoot>
                ) : null}
                <span role="status" aria-live="polite" className="sr-only">
                    {refusal ?? note}
                </span>
            </div>
            {refusal !== null ? (
                <p id={errorId} data-slot="ip-field-error" className={IP_FIELD_ERROR}>
                    {refusal}
                </p>
            ) : null}
            {note !== null || line !== null ? (
                <div id={noteId}>
                    {note !== null ? (
                        <p data-slot="ip-field-changed" className={IP_FIELD_CHANGED}>
                            {note}
                        </p>
                    ) : null}
                    {line !== null ? (
                        <p data-slot="ip-field-line" className={IP_FIELD_NOTE}>
                            {line}
                        </p>
                    ) : null}
                </div>
            ) : null}
            {details.length > 0 ? (
                <dl data-slot="ip-field-details" className={IP_FIELD_DETAILS}>
                    {details.map((detail) => (
                        <Fragment key={detail.label}>
                            <dt className={IP_FIELD_TERM}>{detail.label}</dt>
                            <dd className={detail.plain ? undefined : IP_FIELD_VALUE}>
                                {detail.value}
                            </dd>
                        </Fragment>
                    ))}
                </dl>
            ) : null}
            {name !== undefined ? (
                <input
                    ref={hiddenRef}
                    type="hidden"
                    name={name}
                    form={rest.form}
                    value={current}
                    disabled={disabled}
                />
            ) : null}
        </div>
    );
}
