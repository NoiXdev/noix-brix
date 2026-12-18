/**
 * The characters a PIN field takes. Framework-free, so the Vue and React PIN fields judge a
 * typed, pasted or stored character by one rule and build one native `pattern` from it.
 */

/** The characters a PIN field takes: digits only, or ASCII letters and digits. */
export type PinFieldCharset = 'digits' | 'alphanumeric';

/** How a PIN field reads what is typed, pasted or stored. */
export interface PinFieldCharsetOptions {
    /** `'digits'` by default. */
    charset?: PinFieldCharset;
    /** Upper-case the letters that are kept; no effect on digits. `false` by default. */
    uppercase?: boolean;
}

/**
 * Keeps the characters a PIN field takes, in order, closed up, upper-cased if asked. Only ASCII
 * is kept (`0`-`9`, and with `'alphanumeric'` `A`-`Z` and `a`-`z`), so upper-casing never
 * lengthens a character.
 */
export function filterPinFieldText(raw: string, options: PinFieldCharsetOptions = {}): string {
    if (options.charset !== 'alphanumeric') {
        return raw.replace(/[^0-9]/g, '');
    }
    const kept = raw.replace(/[^A-Za-z0-9]/g, '');
    return options.uppercase ? kept.toUpperCase() : kept;
}

/**
 * The native `pattern` for one character of a PIN field (`\d` for digits). With
 * `'alphanumeric'` it is `[A-Za-z0-9]`, or `[A-Z0-9]` with `uppercase`.
 */
export function pinFieldCharacterPattern(options: PinFieldCharsetOptions = {}): string {
    if (options.charset !== 'alphanumeric') {
        return '\\d';
    }
    return options.uppercase ? '[A-Z0-9]' : '[A-Za-z0-9]';
}
