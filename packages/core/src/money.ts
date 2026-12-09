/**
 * Reading and writing an amount of money, the logic of `MoneyField` in both component packages,
 * so that a table cell or a summary formats an amount the way the field does. The amount is an
 * integer of the currency's minor units (cents for euros, yen for yen), never a float: a float
 * cannot hold 0.10 exactly, and a sum of them drifts. How many minor digits a currency has comes
 * from `Intl.NumberFormat`, never from an assumed 100.
 */

/** What `parseMoney` read: nothing, an amount in minor units, unreadable text, or a refused negative. */
export type MoneyReading =
    | { kind: 'empty' }
    | { kind: 'amount'; minor: number }
    | { kind: 'unreadable' }
    | { kind: 'negative' };

/** The locale and the currency an amount is read and written in. */
export interface MoneyFormat {
    /** A BCP 47 tag, such as `de-DE`. */
    locale: string;
    /** An ISO 4217 code, such as `EUR`. */
    currency: string;
}

/** What `formatMoney` writes: the number, and the currency's mark and side, apart. */
export interface FormattedMoney {
    /** The amount as the locale writes it, without the currency mark, a negative with `−`. */
    text: string;
    /** The currency's mark as the locale writes it (`€`, `£`, `CHF`). */
    symbol: string;
    /** Which side of the number the locale puts the mark. */
    symbolAt: 'start' | 'end';
}

const EMPTY: MoneyReading = { kind: 'empty' };
const UNREADABLE: MoneyReading = { kind: 'unreadable' };
const NEGATIVE: MoneyReading = { kind: 'negative' };

/** The characters read as grouping only: space, no-break space, thin spaces, apostrophes. */
const GROUPING_ONLY = "    '’ʼ";
/** The characters read as either decimal or grouping. */
const DECIMAL_OR_GROUPING = '.,';
const MINUS = /^[-−]/;

function numberFormat(o: MoneyFormat): Intl.NumberFormat {
    return new Intl.NumberFormat(o.locale, { style: 'currency', currency: o.currency });
}

/** How many minor digits the currency has in that locale: 2 for euros, 0 for yen, 3 for dinars. */
export function moneyFractionDigits(o: MoneyFormat): number {
    return numberFormat(o).resolvedOptions().maximumFractionDigits ?? 2;
}

function escapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The amount's digits and separators, with a currency mark or code at either end taken off. */
function withoutCurrency(text: string, o: MoneyFormat): string {
    const symbol = formatMoney(0, o).symbol;
    let value = text.trim();
    for (const mark of [symbol, o.currency]) {
        if (!mark) continue;
        const pattern = new RegExp(`^${escapeRegExp(mark)}|${escapeRegExp(mark)}$`, 'i');
        value = value.replace(pattern, '').trim();
    }
    return value;
}

/**
 * Reads an amount typed in any common way, whatever the locale, into minor units. The rules:
 *
 * - Either `,` or `.` may be the decimal separator. The last of them is the decimal separator
 *   when 1 to the currency's minor digits follow it, and not exactly three unless the currency
 *   has three: `1.234,50` and `1234.5` are 1234.50 euros, `1.234` and `1,234` are 1234.00 euros,
 *   and a yen amount has no decimal separator at all (`1.500` is 1500 yen). A trailing separator
 *   (`12,`) is ignored.
 * - Every other `.`, `,`, space, no-break or thin space and apostrophe is grouping and dropped,
 *   but it has to look like grouping: one kind of `.` or `,` for every grouping mark, the last
 *   group three digits, the groups before it two or three (`1,23,456.50` is read), the first one
 *   to three and not starting with 0. Anything else is `unreadable`, never guessed at: `12,3,4` (two possible decimal
 *   separators), `1.2345`, `1.5` yen.
 * - It never rounds. More minor digits than the currency has is grouping when exactly three
 *   (`12,345` euros is 12345.00) and `unreadable` otherwise (`12,3456`).
 * - A leading `-` or `−` is a negative: `negative` unless `allowNegative`, then a negative
 *   amount. `-0` is 0.
 * - The currency's mark or its code at either end is taken off (`12,50 €`, `EUR 12.50`).
 * - Empty or blank text is `empty`, never 0. An amount past `Number.MAX_SAFE_INTEGER` minor
 *   units is `unreadable`.
 */
export function parseMoney(
    text: string,
    o: MoneyFormat & { allowNegative?: boolean },
): MoneyReading {
    if (text.trim() === '') return EMPTY;
    let body = withoutCurrency(text, o);
    const negative = MINUS.test(body);
    if (negative) body = withoutCurrency(body.slice(1), o);
    if (body === '') return UNREADABLE;
    const minor = readMinor(body, moneyFractionDigits(o));
    if (minor === null) return UNREADABLE;
    if (!negative || minor === 0) return { kind: 'amount', minor };
    return o.allowNegative ? { kind: 'amount', minor: -minor } : NEGATIVE;
}

/** Splits `body` into digit groups and the one separator between each pair; `null` if it is not that. */
function tokens(body: string): { groups: string[]; seps: string[] } | null {
    const groups: string[] = [];
    const seps: string[] = [];
    let digits = '';
    for (const char of body) {
        if (char >= '0' && char <= '9') {
            digits += char;
        } else if (DECIMAL_OR_GROUPING.includes(char) || GROUPING_ONLY.includes(char)) {
            // Two separators in a row, or one before the first digit other than a decimal one.
            if (digits === '' && (groups.length > 0 || !DECIMAL_OR_GROUPING.includes(char))) {
                return null;
            }
            groups.push(digits);
            seps.push(char);
            digits = '';
        } else {
            return null;
        }
    }
    groups.push(digits);
    return { groups, seps };
}

function readMinor(body: string, fractionDigits: number): number | null {
    const split = tokens(body);
    if (!split) return null;
    const { groups, seps } = split;
    // A trailing separator (`12,`) carries nothing.
    if (groups.at(-1) === '' && seps.length > 0) {
        if (!DECIMAL_OR_GROUPING.includes(seps.at(-1)!)) return null;
        groups.pop();
        seps.pop();
    }
    let fraction = '';
    const last = seps.at(-1);
    const after = groups.at(-1) ?? '';
    if (
        last !== undefined &&
        DECIMAL_OR_GROUPING.includes(last) &&
        after.length >= 1 &&
        after.length <= fractionDigits &&
        (after.length !== 3 || fractionDigits === 3)
    ) {
        fraction = after;
        groups.pop();
        seps.pop();
        // The decimal separator is the only one of its kind.
        if (seps.includes(last)) return null;
    }
    if (groups.length === 1 && groups[0] === '') {
        // `,50`: a decimal separator with no whole part before it.
        if (!fraction) return null;
    } else if (!isGrouped(groups, seps)) {
        return null;
    }
    const whole = groups.join('') || '0';
    const minor =
        BigInt(whole) * 10n ** BigInt(fractionDigits) +
        BigInt(fraction.padEnd(fractionDigits, '0') || '0');
    return minor <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(minor) : null;
}

/** Whether the separators between `groups` read as grouping. */
function isGrouped(groups: string[], seps: string[]): boolean {
    if (seps.length === 0) return (groups[0] ?? '') !== '';
    const marks = new Set(seps.filter((sep) => DECIMAL_OR_GROUPING.includes(sep)));
    if (marks.size > 1) return false;
    const [first, ...rest] = groups;
    // A grouped number never starts with a zero: `0,005` is no thousand-separated 5.
    if (!first || first.length > 3 || first.startsWith('0')) return false;
    return rest.every((group, index) =>
        index === rest.length - 1 ? group.length === 3 : group.length === 2 || group.length === 3,
    );
}

/** `minor` as a decimal string of major units, exactly: `123450` at 2 digits is `'1234.50'`. */
function decimal(minor: number, fractionDigits: number): string {
    const digits = String(Math.abs(minor)).padStart(fractionDigits + 1, '0');
    const sign = minor < 0 ? '-' : '';
    if (fractionDigits === 0) return `${sign}${digits}`;
    return `${sign}${digits.slice(0, -fractionDigits)}.${digits.slice(-fractionDigits)}`;
}

/**
 * Writes an amount of minor units as the locale writes it, with the currency's mark apart, so a
 * field can draw the mark as an adornment on the side the locale puts it: de-DE writes `1.234,50`
 * with `€` at the end, en-GB `1,234.50` with `£` at the start. A negative takes a true minus
 * sign (U+2212). The digits are exact for every safe integer: the amount is handed to `Intl` as
 * a decimal string, never divided as a float. Throws a `RangeError` for anything but a safe
 * integer.
 */
export function formatMoney(minor: number, o: MoneyFormat): FormattedMoney {
    if (!Number.isSafeInteger(minor)) {
        throw new RangeError(`formatMoney takes whole minor units, not ${minor}.`);
    }
    const format = numberFormat(o);
    const fractionDigits = format.resolvedOptions().maximumFractionDigits ?? 2;
    // A decimal string keeps every digit; the typings take only numbers and bigints.
    const parts = format.formatToParts(decimal(minor, fractionDigits) as unknown as number);
    const at = parts.findIndex((part) => part.type === 'currency');
    const firstNumber = parts.findIndex((part) => part.type === 'integer');
    const symbol = at === -1 ? o.currency : parts[at]!.value;
    const text = parts
        .filter((part) => part.type !== 'currency' && part.type !== 'literal')
        .map((part) => (part.type === 'minusSign' ? '−' : part.value))
        .join('');
    return { text, symbol, symbolAt: at !== -1 && at < firstNumber ? 'start' : 'end' };
}

/**
 * An amount as the locale writes it whole, the currency's mark included and on its side:
 * `formatMoneyAmount(50000, { locale: 'de-DE', currency: 'EUR' })` is `'500,00 €'`. The digits and
 * the minus sign are `formatMoney`'s; the spacing between the number and the mark is the locale's.
 */
export function formatMoneyAmount(minor: number, o: MoneyFormat): string {
    const format = numberFormat(o);
    const fractionDigits = format.resolvedOptions().maximumFractionDigits ?? 2;
    formatMoney(minor, o); // the same refusal of anything but a safe integer
    return format
        .formatToParts(decimal(minor, fractionDigits) as unknown as number)
        .map((part) => (part.type === 'minusSign' ? '−' : part.value))
        .join('');
}

/**
 * The currency's name in the locale's language, from `Intl.DisplayNames` (`'Euro'` for `EUR` in
 * `en`, `'Euro'` in `de`), or the code itself where the runtime has no name for it.
 */
export function moneyCurrencyName(o: MoneyFormat): string {
    try {
        return new Intl.DisplayNames(o.locale, { type: 'currency' }).of(o.currency) ?? o.currency;
    } catch {
        return o.currency;
    }
}
