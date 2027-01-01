/**
 * Reading and writing an amount of money, the logic of `MoneyField` in both component packages,
 * so that a table cell or a summary formats an amount the way the field does. The amount is an
 * integer of the currency's minor units (cents for euros, yen for yen), never a float: a float
 * cannot hold 0.10 exactly, and a sum of them drifts. How many minor digits a currency has comes
 * from ISO 4217, the standard a stored minor-unit integer is normally defined by, never from an
 * assumed 100 and never from `Intl`, whose data (CLDR) disagrees with the standard for a dozen
 * and a half currencies: HUF has 2 minor digits by ISO 4217 and 0 in `Intl`, so an integer read
 * by `Intl` would be off by a factor of 100. A caller whose backend stores another count says so
 * with `fractionDigits`.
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
    /**
     * How many minor digits the integer carries: what your backend stores. Leave it out for the
     * currency's ISO 4217 count. A whole number from 0 to 20.
     */
    fractionDigits?: number;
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

/**
 * ISO 4217's minor units where they are not 2 (the List One table, amendment 179). Every other
 * code, a fund or a metal code with no minor unit among them, has 2.
 */
const ISO_4217_DIGITS: Readonly<Record<string, number>> = {
    BIF: 0,
    CLP: 0,
    DJF: 0,
    GNF: 0,
    ISK: 0,
    JPY: 0,
    KMF: 0,
    KRW: 0,
    PYG: 0,
    RWF: 0,
    UGX: 0,
    UYI: 0,
    VND: 0,
    VUV: 0,
    XAF: 0,
    XOF: 0,
    XPF: 0,
    BHD: 3,
    IQD: 3,
    JOD: 3,
    KWD: 3,
    LYD: 3,
    OMR: 3,
    TND: 3,
    CLF: 4,
    UYW: 4,
};

/** The characters read as grouping only: spaces, apostrophes and the Arabic thousands mark. */
const GROUPING_ONLY = "    '’ʼ٬";
/** The characters read as either decimal or grouping. */
const DECIMAL_OR_GROUPING = '.,';
/** The Arabic decimal mark: never a grouping mark. */
const DECIMAL_ONLY = '٫';
const MINUS = /^[-−]/;
const TRAILING_MINUS = /[-−]$/;
/** Direction marks a locale writes around a number or a mark, and a paste carries along. */
const BIDI = /[؜‎‏‪-‮⁦-⁩]/g;
const ANY_DIGIT = /\p{Nd}/u;

/** Every decimal digit of every numbering system as its ASCII digit; other characters kept. */
function asciiDigits(text: string): string {
    let out = '';
    for (const char of text) {
        if (char >= '0' && char <= '9') {
            out += char;
        } else if (ANY_DIGIT.test(char)) {
            // Unicode lays every decimal digit out in runs of ten from 0, so a digit's value is
            // its distance from the start of its run, counted in tens.
            const code = char.codePointAt(0)!;
            let start = code;
            while (ANY_DIGIT.test(String.fromCodePoint(start - 1))) start -= 1;
            out += String((code - start) % 10);
        } else {
            out += char;
        }
    }
    return out;
}

const FORMATS = new Map<string, Intl.NumberFormat>();

function numberFormat(o: MoneyFormat): Intl.NumberFormat {
    const digits = moneyFractionDigits(o);
    const key = `${o.locale}|${o.currency}|${digits}`;
    let format = FORMATS.get(key);
    if (!format) {
        format = new Intl.NumberFormat(o.locale, {
            style: 'currency',
            currency: o.currency,
            minimumFractionDigits: digits,
            maximumFractionDigits: digits,
        });
        if (FORMATS.size >= 256) FORMATS.clear();
        FORMATS.set(key, format);
    }
    return format;
}

/**
 * How many minor digits the integer carries: `fractionDigits` when given, else the currency's
 * ISO 4217 minor unit (2 for euros, 0 for yen, 3 for dinars, 4 for CLF; 2 for HUF, where `Intl`
 * says 0). Throws a `RangeError` for a `fractionDigits` that is not a whole number from 0 to 20.
 */
export function moneyFractionDigits(o: MoneyFormat): number {
    if (o.fractionDigits !== undefined) {
        if (!Number.isInteger(o.fractionDigits) || o.fractionDigits < 0 || o.fractionDigits > 20) {
            throw new RangeError(
                `fractionDigits is a whole number from 0 to 20, not ${o.fractionDigits}.`,
            );
        }
        return o.fractionDigits;
    }
    return ISO_4217_DIGITS[o.currency.toUpperCase()] ?? 2;
}

/** Whether the locale writes a negative amount's minus after its digits. */
function minusAtEnd(o: MoneyFormat): boolean {
    const parts = numberFormat(o).formatToParts(-1);
    const minus = parts.findIndex((part) => part.type === 'minusSign');
    return minus > parts.findIndex((part) => part.type === 'integer');
}

type Marks = { group: string; decimal: string } | null;
const MARKS = new Map<string, Marks>();

/** The locale's own grouping and decimal marks, as it writes them; `null` where it cannot say. */
function localeMarks(o: MoneyFormat): Marks {
    const key = `${o.locale}|${o.currency}`;
    if (!MARKS.has(key)) {
        if (MARKS.size >= 256) MARKS.clear();
        MARKS.set(key, readMarks(o));
    }
    return MARKS.get(key)!;
}

function readMarks(o: MoneyFormat): Marks {
    if (Intl.NumberFormat.supportedLocalesOf(o.locale).length === 0) return null;
    const parts = new Intl.NumberFormat(o.locale, {
        style: 'currency',
        currency: o.currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).formatToParts(1234567.5);
    const group = parts.find((part) => part.type === 'group')?.value.replace(BIDI, '');
    const decimal = parts.find((part) => part.type === 'decimal')?.value.replace(BIDI, '');
    return group && decimal ? { group, decimal } : null;
}

function escapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The amount's digits and separators, with a currency mark or code at either end taken off. */
function withoutCurrency(text: string, o: MoneyFormat): string {
    const symbol = formatMoney(0, o).symbol.replace(BIDI, '');
    let value = text.trim();
    for (const mark of [symbol, o.currency]) {
        if (!mark) continue;
        const pattern = new RegExp(`^${escapeRegExp(mark)}|${escapeRegExp(mark)}$`, 'i');
        value = value.replace(pattern, '').trim();
    }
    return value;
}

/**
 * Reads an amount typed in any common way into minor units. The rule, in one paragraph: the last
 * `.` or `,` is the decimal mark when one up to the currency's minor digits follow it, every
 * other `.`, `,`, space and apostrophe is grouping, and grouping has to look like grouping (one
 * kind of `.` or `,`, a last group of three, groups of two or three before it, a first group of
 * one to three not starting with 0) — with ONE exception, where the text alone cannot tell a
 * grouped thousand from three decimals: a single `.` or `,` followed by exactly three digits
 * (`1,234`, `1.234`). There the locale breaks the tie. Its grouping mark is read as grouping
 * (`1.234` in de is 1234), its decimal mark as the decimal (`1,234` in de is refused for euros,
 * which have two digits, and read as 1.234 for dinars, which have three), and a mark that is
 * neither, or a locale `Intl` has no data for, is `unreadable` (`1.234` in fr). So `1.234,50` and
 * `1234.5` are 1234.50 euros in every locale, and `1,234` is 1234 euros in en and refused in de.
 *
 * - A trailing separator (`12,`) decides nothing: the text is read as it would be without it,
 *   so `1,234.` is read as `1,234` (1234 in en, refused for euros in de). It is refused after
 *   another mark of its kind or a leading decimal one (`1,5,`, `.5.`).
 * - It never rounds: more minor digits than the currency has is `unreadable` (`0,005` euros).
 * - The digits of every numbering system are read (`١٢٫٥٠`, `１２`), and the Arabic decimal and
 *   thousands marks (U+066B, U+066C), which are never ambiguous; direction marks are dropped.
 * - A leading `-` or `−` is a negative: `negative` unless `allowNegative`, then a negative
 *   amount. `-0` is 0.
 * - The currency's mark or its code at either end is taken off (`12,50 €`, `EUR 12.50`).
 * - Empty or blank text is `empty`, never 0. An amount past `Number.MAX_SAFE_INTEGER` minor
 *   units is `unreadable`, and so is everything else: `12,3,4`, `1.2345`, `1.5` yen, `1e3`.
 */
export function parseMoney(
    text: string,
    o: MoneyFormat & { allowNegative?: boolean },
): MoneyReading {
    if (text.trim() === '') return EMPTY;
    let body = withoutCurrency(asciiDigits(text.replace(BIDI, '')), o);
    let negative = MINUS.test(body);
    if (negative) body = withoutCurrency(body.slice(1), o);
    else if (TRAILING_MINUS.test(body) && minusAtEnd(o)) {
        // Only where the locale itself writes its minus last (`12,00−` in fy).
        negative = true;
        body = withoutCurrency(body.slice(0, -1), o);
    }
    if (body === '') return UNREADABLE;
    const minor = readMinor(body, moneyFractionDigits(o), () => localeMarks(o));
    if (minor === null) return UNREADABLE;
    if (!negative || minor === 0) return { kind: 'amount', minor };
    return o.allowNegative ? { kind: 'amount', minor: -minor } : NEGATIVE;
}

const isSeparator = (char: string) =>
    DECIMAL_OR_GROUPING.includes(char) || GROUPING_ONLY.includes(char) || char === DECIMAL_ONLY;

/** Splits `body` into digit groups and the one separator between each pair; `null` if it is not that. */
function tokens(body: string): { groups: string[]; seps: string[] } | null {
    const groups: string[] = [];
    const seps: string[] = [];
    let digits = '';
    for (const char of body) {
        if (char >= '0' && char <= '9') {
            digits += char;
        } else if (isSeparator(char)) {
            // Two separators in a row, or one before the first digit other than a decimal one.
            if (digits === '' && (groups.length > 0 || GROUPING_ONLY.includes(char))) {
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

/** How the locale reads a single `.` or `,` followed by exactly three digits. */
type TieBreak = () => Marks;

function readMinor(body: string, fractionDigits: number, marks: TieBreak): number | null {
    const split = tokens(body);
    if (!split) return null;
    const { groups, seps } = split;
    // The decimal-only mark is the last separator or it is nothing.
    if (seps.slice(0, -1).includes(DECIMAL_ONLY)) return null;
    // A trailing separator (`12,`) carries nothing and decides nothing: the text is read as it
    // would be without it, the locale's tie-break included (`1,234.` is `1,234`). It is refused
    // after another mark of its kind and after a leading decimal mark (`1,5,`, `.5.`).
    if (groups.at(-1) === '' && seps.length > 0) {
        const trailing = seps.at(-1)!;
        if (GROUPING_ONLY.includes(trailing)) return null;
        if (seps.slice(0, -1).includes(trailing) || groups[0] === '') return null;
        return readMinor(body.slice(0, -1), fractionDigits, marks);
    }
    const last = seps.at(-1);
    const after = groups.at(-1) ?? '';
    let fraction: string | null = null;
    if (last === DECIMAL_ONLY) {
        if (after.length < 1 || after.length > fractionDigits) return null;
        fraction = after;
    } else if (last !== undefined && DECIMAL_OR_GROUPING.includes(last)) {
        const marksBefore = seps.slice(0, -1).filter((sep) => DECIMAL_OR_GROUPING.includes(sep));
        if (after.length === 3 && marksBefore.length === 0) {
            // The one case the text cannot settle: the locale's marks do.
            const locale = marks();
            if (locale?.group === last) fraction = null;
            else if (locale?.decimal === last) {
                if (fractionDigits < 3) return null;
                fraction = after;
            } else return null;
        } else if (
            after.length >= 1 &&
            after.length <= fractionDigits &&
            !marksBefore.includes(last) &&
            (after.length !== 3 || fractionDigits >= 3)
        ) {
            fraction = after;
        }
    }
    if (fraction !== null) {
        groups.pop();
        seps.pop();
        if (groups.length === 1 && groups[0] === '')
            return toMinor([], [], fraction, fractionDigits);
    }
    return toMinor(groups, seps, fraction ?? '', fractionDigits);
}

function toMinor(
    groups: string[],
    seps: string[],
    fraction: string,
    digits: number,
): number | null {
    if (groups.length > 0 && !isGrouped(groups, seps)) return null;
    const whole = groups.join('') || '0';
    const minor =
        BigInt(whole) * 10n ** BigInt(digits) + BigInt(fraction.padEnd(digits, '0') || '0');
    return minor <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(minor) : null;
}

/** Whether the separators between `groups` read as grouping. */
function isGrouped(groups: string[], seps: string[]): boolean {
    if (seps.length === 0) return (groups[0] ?? '') !== '';
    if (seps.includes(DECIMAL_ONLY)) return false;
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
 * a decimal string, never divided as a float, with exactly `moneyFractionDigits` minor digits.
 * The digits are the locale's numbering system (`١٬٢٣٤٫٥٠` in ar-EG), which `parseMoney` reads.
 * Throws a `RangeError` for anything but a safe integer, and for a currency `Intl` refuses.
 */
export function formatMoney(minor: number, o: MoneyFormat): FormattedMoney {
    if (!Number.isSafeInteger(minor)) {
        throw new RangeError(`formatMoney takes whole minor units, not ${minor}.`);
    }
    const format = numberFormat(o);
    const fractionDigits = moneyFractionDigits(o);
    // A decimal string keeps every digit; the typings take only numbers and bigints.
    const parts = format.formatToParts(decimal(minor, fractionDigits) as unknown as number);
    const at = parts.findIndex((part) => part.type === 'currency');
    const firstNumber = parts.findIndex((part) => part.type === 'integer');
    const symbol = at === -1 ? o.currency : parts[at]!.value;
    // The field's text always leads with its minus, whichever side the locale puts it (fy).
    const text =
        (minor < 0 ? '−' : '') +
        parts
            .filter((part) => !['currency', 'literal', 'minusSign'].includes(part.type))
            .map((part) => part.value)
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
    const fractionDigits = moneyFractionDigits(o);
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
