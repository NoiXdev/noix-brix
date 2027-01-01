import {
    WEB_ADDRESS_FIELD_LABELS,
    formatLabel,
    readWebAddress,
    webAddressFieldText,
    webAddressRefusalMessage,
    webSchemeOf,
    type WebScheme,
} from '@noix-dev/brix-core';
import { useId, useRef, useState } from 'react';
import type { ChangeEvent, ComponentPropsWithRef, FocusEvent, KeyboardEvent } from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useReadField } from '../../lib/useReadField';
import { ChevronsUpDownIcon } from '../icon';
import {
    WEB_ADDRESS_BOX,
    WEB_ADDRESS_CHANGED,
    WEB_ADDRESS_ERROR,
    WEB_ADDRESS_INPUT,
    WEB_ADDRESS_NOTE,
    WEB_ADDRESS_SCHEME,
    WEB_ADDRESS_SCHEME_BUTTON,
    WEB_ADDRESS_SCHEME_ICON,
    WEB_ADDRESS_SUFFIX,
} from './webAddressClasses';

export type WebAddressFieldProps = Omit<
    ComponentPropsWithRef<'input'>,
    'value' | 'defaultValue' | 'type'
> & {
    /**
     * The value as one clean text (`shop.example.com`, `https://shop.example.com/parts`), `''`
     * while it is empty or the text cannot be read. Give it and the caller owns it.
     */
    value?: string;
    /** The value the field starts with while it keeps its own. */
    defaultValue?: string;
    /** Called with the clean text when a new value is read, and with `''` when there is none. */
    onValueChange?: (value: string) => void;
    /** Called with a refusal's message, and with `null` when it is gone. */
    onRefusalChange?: (message: string | null) => void;
    /** Takes a `domain` alone or a whole web address (`url`). */
    kind?: 'domain' | 'url';
    /**
     * The schemes of a `url` that are taken, the preferred one first. With both, the scheme in
     * front of the text is a button that changes it.
     */
    schemes?: readonly WebScheme[];
    /**
     * An address with a scheme that is not taken: `change` gives it the first of `schemes` and
     * says so, `refuse` asks for it.
     */
    otherScheme?: 'change' | 'refuse';
    /**
     * A whole address where a domain is asked for: `take` keeps its domain and says so, `refuse`
     * asks for the domain.
     */
    wholeAddress?: 'take' | 'refuse';
    /** The domain the value must be or lie under, such as `example.com`. */
    within?: string;
    /** With `within` and a `domain`: only the part in front of it is typed, and it stands fixed. */
    suffix?: boolean;
    /**
     * Finds the registered domain of a host (`example.co.uk` of `shop.example.co.uk`), for a caller
     * who has the public list of endings. The levels are counted under it where there is no `within`.
     */
    registrable?: (host: string) => string | null | undefined;
    /** The most levels in front of the domain, `0` for none. Needs `within` or `registrable`. */
    maxLevels?: number;
    /** Takes `*.example.com`, where a `domain` is asked for. */
    wildcard?: boolean;
    /** Takes an IP address as the host, an IPv6 one in brackets. */
    allowIp?: boolean;
    /** Takes a host of one part, such as `localhost`. */
    allowShort?: boolean;
    /** Takes a path, a query and a fragment in a `url`. */
    path?: boolean;
    /** Takes a port in a `url`. */
    port?: boolean;
    /**
     * Says the subdomain and its number of levels under the field. On where the field knows the
     * domain, by `within` or `registrable`.
     */
    subdomainLine?: boolean;
};

const HTTPS: readonly WebScheme[] = ['https'];
const BOTH: readonly WebScheme[] = ['https', 'http'];

/**
 * A text field for a domain or a whole web address. The value is one clean text: the host in lower
 * case and in its technical form (`xn--…` for letters beyond ASCII, which a line names), with its
 * scheme for a `url`, and the empty string while the field is empty or its text cannot be read. The
 * reading is core's `readWebAddress`, for a form or a server to use as well. No server is asked,
 * so a domain that reads well may not exist.
 *
 * The scheme stands in front of the text: fixed where one is taken (`https` alone by default), a
 * button where both are, and a pasted address loses its own. The text is read when the field is left,
 * or on Enter, and only after an edit.
 *
 * A text it refuses stays, with a sentence under the box that names the rule; the value is then
 * empty, `onRefusalChange` carries the sentence, and the input carries it as its custom validity, so a
 * native submit is blocked. The field draws that sentence itself, so a `FormField` round it
 * needs no `error` for it. An address with a name or a password in it is refused, so that no
 * secret is stored with it. What the field changed on its own (the scheme, or a whole address cut to
 * its domain) is said in a line too, and announced.
 *
 * Subdomains are counted under `within`, or under what `registrable` answers: without either the
 * field cannot know that `shop.co.uk` is a domain of its own, because that takes a large public list.
 *
 * `name` posts the value through a hidden input, never the text. The field is written from left to
 * right in every language. `className` and `style` land on the root; every other prop (`id`,
 * `aria-*`, `disabled`, handlers) on the input, so `{...field.attrs}` from a `FormField` reaches
 * it, and a consumer's handler runs before the field's own.
 */
export function WebAddressField({
    value,
    defaultValue = '',
    onValueChange,
    onRefusalChange,
    kind = 'url',
    schemes = HTTPS,
    otherScheme = 'change',
    wholeAddress = 'take',
    within,
    suffix = false,
    registrable,
    maxLevels,
    wildcard = false,
    allowIp = false,
    allowShort = false,
    path = true,
    port = true,
    subdomainLine,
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
}: WebAddressFieldProps) {
    const labels = useFamilyLabels(WEB_ADDRESS_FIELD_LABELS);
    const errorId = useId();
    const noteId = useId();
    const schemeId = useId();
    const suffixId = useId();
    const fixed = { kind, within, suffix };
    // The scheme while no value has one.
    const [chosen, setChosen] = useState<WebScheme | null>(null);
    // The scheme just pressed, until the text has been read with it.
    const pressed = useRef<WebScheme | null>(null);

    const {
        value: current,
        text,
        dirty,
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
        write: (next) => webAddressFieldText(next, fixed),
        read: (typed) => {
            const now = pressed.current ?? scheme;
            const reading = readWebAddress(typed, {
                ...fixed,
                schemes,
                scheme: schemes.find((each) => each === now),
                otherScheme,
                wholeAddress,
                registrable,
                maxLevels,
                wildcard,
                allowIp,
                allowShort,
                path,
                port,
            });
            // A refused text has no value to keep its scheme for it.
            setChosen(now);
            if (reading.kind === 'refused') {
                return { refusal: webAddressRefusalMessage(reading, labels) };
            }
            if (reading.kind === 'empty') return { value: '', shown: '', note: null };
            if (reading.scheme) setChosen(reading.scheme);
            const change =
                reading.changed === 'scheme'
                    ? labels.webAddressSchemeChanged
                    : labels.webAddressDomainTaken;
            return {
                value: reading.text,
                shown: webAddressFieldText(reading.shown, fixed),
                note:
                    reading.changed === null
                        ? null
                        : formatLabel(change, {
                              scheme: reading.scheme ?? '',
                              typed: typed.trim(),
                          }),
            };
        },
        readOnly,
        onValue: onValueChange,
        onRefusal: onRefusalChange,
    });
    const scheme: WebScheme = webSchemeOf(current) ?? chosen ?? schemes[0] ?? 'https';

    function changeScheme(): void {
        const next = schemes.find((each) => each !== scheme);
        if (next === undefined) return;
        pressed.current = next;
        setChosen(next);
        if (text.trim() !== '') take(webAddressFieldText(text));
        pressed.current = null;
    }

    // The value taken apart, for the lines under the field.
    const reading =
        refusal === null && current !== ''
            ? readWebAddress(current, {
                  kind,
                  schemes: BOTH,
                  within,
                  registrable,
                  wildcard: true,
                  allowIp: true,
                  allowShort: true,
              })
            : null;
    const parts = reading !== null && 'host' in reading ? reading : null;
    const stored =
        parts !== null && !dirty && /[^\0-\x7f]/.test(text)
            ? formatLabel(labels.webAddressStored, { text: parts.host })
            : null;
    let subdomain: string | null = null;
    if (subdomainLine !== false && parts?.domain !== undefined) {
        subdomain = parts.subdomain
            ? formatLabel(labels.webAddressSubdomain, {
                  subdomain: parts.subdomain,
                  domain: within ?? parts.domain,
                  count: String(parts.levels),
              })
            : labels.webAddressPlain;
    }
    const lines = [stored, subdomain].filter((each) => each !== null);

    // The fixed end, unless the value does not lie under it.
    const end =
        kind === 'domain' &&
        suffix &&
        within !== undefined &&
        (current === '' || webAddressFieldText(current, fixed) !== current)
            ? `.${within}`
            : null;

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        onChange?.(event);
        type(event.target.value);
    };
    const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
        onBlur?.(event);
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
        kind === 'url' && schemes.length < 2 ? schemeId : undefined,
        end !== null ? suffixId : undefined,
        refusal !== null ? errorId : undefined,
        note !== null || lines.length > 0 ? noteId : undefined,
    ];

    return (
        <div
            data-slot="web-address-field"
            className={cn('grid grid-cols-[minmax(0,1fr)] gap-1.5', className)}
            style={style}
        >
            <div
                ref={boxRef}
                data-slot="input"
                dir="ltr"
                aria-invalid={invalid ? 'true' : undefined}
                className={WEB_ADDRESS_BOX}
            >
                {kind === 'url' && schemes.length > 1 ? (
                    <button
                        type="button"
                        data-slot="web-address-field-scheme-button"
                        aria-label={`${labels.webAddressSchemeName}, ${scheme}`}
                        disabled={disabled || readOnly}
                        className={WEB_ADDRESS_SCHEME_BUTTON}
                        onClick={changeScheme}
                    >
                        {scheme}://
                        <ChevronsUpDownIcon className={WEB_ADDRESS_SCHEME_ICON} />
                    </button>
                ) : null}
                {kind === 'url' && schemes.length < 2 ? (
                    <span
                        id={schemeId}
                        data-slot="web-address-field-scheme"
                        className={WEB_ADDRESS_SCHEME}
                    >
                        {scheme}://
                    </span>
                ) : null}
                <input
                    dir="ltr"
                    inputMode="url"
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    {...rest}
                    data-slot="web-address-field-input"
                    type="text"
                    value={text}
                    placeholder={placeholder ?? (end === null ? 'example.com' : 'shop')}
                    disabled={disabled}
                    readOnly={readOnly}
                    aria-describedby={describedBy.filter(Boolean).join(' ') || undefined}
                    aria-invalid={invalid ? 'true' : undefined}
                    className={WEB_ADDRESS_INPUT}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    onKeyDown={handleKeyDown}
                />
                {end !== null ? (
                    <span
                        id={suffixId}
                        data-slot="web-address-field-suffix"
                        className={WEB_ADDRESS_SUFFIX}
                    >
                        {end}
                    </span>
                ) : null}
                <span role="status" aria-live="polite" className="sr-only">
                    {refusal ?? note}
                </span>
            </div>
            {refusal !== null ? (
                <p id={errorId} data-slot="web-address-field-error" className={WEB_ADDRESS_ERROR}>
                    {refusal}
                </p>
            ) : null}
            {note !== null || lines.length > 0 ? (
                <div id={noteId}>
                    {note !== null ? (
                        <p data-slot="web-address-field-changed" className={WEB_ADDRESS_CHANGED}>
                            {note}
                        </p>
                    ) : null}
                    {lines.map((each) => (
                        <p
                            key={each}
                            data-slot="web-address-field-line"
                            className={WEB_ADDRESS_NOTE}
                        >
                            {each}
                        </p>
                    ))}
                </div>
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
