import { describe, expect, it } from 'vitest';
import { formatMoney, formatMoneyAmount, parseMoney } from './money';

/**
 * The locale tie-break, pinned as a table, and a round trip over every locale this runtime has
 * number data for. A reading that could be wrong by a power of ten is refused, never guessed.
 */

type Reading = number | 'x' | 'neg';
/** The three currencies every row is read in: two, none and three minor digits. */
type Row = { EUR: Reading; JPY: Reading; KWD: Reading };
const LOCALES = ['de', 'en-US', 'fr', 'de-CH', 'en-IN'] as const;
type Locale = (typeof LOCALES)[number];

const same = (EUR: Reading, JPY: Reading, KWD: Reading): Record<Locale, Row> =>
    Object.fromEntries(LOCALES.map((locale) => [locale, { EUR, JPY, KWD }])) as Record<Locale, Row>;

/** One mark and three digits read as a thousands group: `whole` and the three digits whole. */
const group = (whole: number): Row => ({ EUR: whole * 100, JPY: whole, KWD: whole * 1000 });
/** The same read as a decimal mark: only a currency with three or more minor digits takes it. */
const decimal = (thousandths: number): Row => ({ EUR: 'x', JPY: 'x', KWD: thousandths });
const refused: Row = { EUR: 'x', JPY: 'x', KWD: 'x' };

/** A row whose one `.` and three digits the locale reads: de groups, fr cannot say. */
const dot = (asGroup: Row, asDecimal: Row): Record<Locale, Row> => ({
    de: asGroup,
    'en-US': asDecimal,
    fr: refused,
    'de-CH': asDecimal,
    'en-IN': asDecimal,
});
/** A row whose one `,` and three digits the locale reads: en groups, de-CH cannot say. */
const comma = (asGroup: Row, asDecimal: Row): Record<Locale, Row> => ({
    de: asDecimal,
    'en-US': asGroup,
    fr: asDecimal,
    'de-CH': refused,
    'en-IN': asGroup,
});

const TABLE: [string, Record<Locale, Row>][] = [
    // One mark followed by exactly three digits: the locale breaks the tie.
    ['1.234', dot(group(1234), decimal(1234))],
    ['12.345', dot(group(12345), decimal(12345))],
    ['1.000', dot(group(1000), decimal(1000))],
    ['999.999', dot(group(999999), decimal(999999))],
    ['1,234', comma(group(1234), decimal(1234))],
    ['12,345', comma(group(12345), decimal(12345))],
    ['12,999', comma(group(12999), decimal(12999))],
    ['999,999', comma(group(999999), decimal(999999))],
    ['1234,567', comma(refused, decimal(1234567))],
    ['1234.567', dot(refused, decimal(1234567))],
    ['0,005', comma(refused, decimal(5))],
    ['0.125', dot(refused, decimal(125))],
    [',500', comma(refused, decimal(500))],
    // A trailing mark with nothing after it decides nothing: the text is read as without it.
    ['1,234.', comma(group(1234), decimal(1234))],
    ['12,345.', comma(group(12345), decimal(12345))],
    ['999,999.', comma(group(999999), decimal(999999))],
    ['1.234,', dot(group(1234), decimal(1234))],
    ['12.345,', dot(group(12345), decimal(12345))],
    ['999.999,', dot(group(999999), decimal(999999))],
    ['1234.567,', dot(refused, decimal(1234567))],
    ['0,005.', comma(refused, decimal(5))],
    // Everything else is read the same in every locale.
    ['1.234,50', same(123450, 'x', 1234500)],
    ['1,234.50', same(123450, 'x', 1234500)],
    ['1234.5', same(123450, 'x', 1234500)],
    ['1234,5', same(123450, 'x', 1234500)],
    ['12,5', same(1250, 'x', 12500)],
    ['12.50', same(1250, 'x', 12500)],
    [',50', same(50, 'x', 500)],
    ['0', same(0, 0, 0)],
    ['12', same(1200, 12, 12000)],
    ['12,', same(1200, 12, 12000)],
    ['12.', same(1200, 12, 12000)],
    ['0.', same(0, 0, 0)],
    ['1.23,', same(123, 'x', 1230)],
    ['1,5.', same(150, 'x', 1500)],
    ['1.234.567,', same(123456700, 1234567, 1234567000)],
    ['1,234,567.', same(123456700, 1234567, 1234567000)],
    ['1.234,50.', same('x', 'x', 'x')],
    ['1 234,', same(123400, 1234, 1234000)],
    ['1.234.567', same(123456700, 1234567, 1234567000)],
    ['1,234,567', same(123456700, 1234567, 1234567000)],
    ['1.234,567', same('x', 'x', 1234567)],
    ['1 234', same(123400, 1234, 1234000)],
    ['1 234,50', same(123450, 'x', 1234500)],
    ["1'234.50", same(123450, 'x', 1234500)],
    ['1,23,456.50', same(12345650, 'x', 123456500)],
    ['12,3,4', same('x', 'x', 'x')],
    ['1.2345', same('x', 'x', 'x')],
    ['12,3456', same('x', 'x', 'x')],
    ['1 23', same('x', 'x', 'x')],
    ['.5.', same('x', 'x', 'x')],
    ['1,5,', same('x', 'x', 'x')],
    ['-5,00', same('neg', 'x', 'neg')],
    ['−12', same('neg', 'neg', 'neg')],
    ['-0', same(0, 0, 0)],
    ['twelve', same('x', 'x', 'x')],
    ['1e3', same('x', 'x', 'x')],
    ['(12)', same('x', 'x', 'x')],
    ['+5', same('x', 'x', 'x')],
    ['0x10', same('x', 'x', 'x')],
    ['1_000', same('x', 'x', 'x')],
    // Digits of any numbering system, and the Arabic marks, which are never ambiguous.
    ['１２３', same(12300, 123, 123000)],
    ['١٢٫٥٠', same(1250, 'x', 12500)],
    ['١٬٢٣٤٫٥٠', same(123450, 'x', 1234500)],
    ['١٢٣٫٤٥٦', same('x', 'x', 123456)],
    ['١٬٢٣٤', same(123400, 1234, 1234000)],
];

function read(text: string, locale: string, currency: string): Reading {
    const reading = parseMoney(text, { locale, currency });
    if (reading.kind === 'amount') return reading.minor;
    if (reading.kind === 'negative') return 'neg';
    return 'x';
}

describe('parseMoney, the locale tie-break', () => {
    it('pins at least 40 inputs', () => {
        expect(TABLE.length).toBeGreaterThanOrEqual(40);
    });

    for (const [text, byLocale] of TABLE) {
        it(`reads ${JSON.stringify(text)}`, () => {
            const got = Object.fromEntries(
                LOCALES.map((locale) => [
                    locale,
                    {
                        EUR: read(text, locale, 'EUR'),
                        JPY: read(text, locale, 'JPY'),
                        KWD: read(text, locale, 'KWD'),
                    },
                ]),
            );
            expect(got).toEqual(byLocale);
        });
    }

    it('cannot say in a locale it has no data for', () => {
        expect(read('1.234', 'zz', 'EUR')).toBe('x');
        expect(read('1,234', 'zz', 'EUR')).toBe('x');
        expect(read('1.234,50', 'zz', 'EUR')).toBe(123450);
    });
});

/**
 * The locales this pool reaches that the runtime has number data for: every two-letter language,
 * ten longer tags, and each one's likely form and 31 regional forms. Three-letter languages and
 * scripts beyond those are not in it (`docs/residuals.md` names three that refuse their own text).
 */
function everyLocale(): string[] {
    const letters = 'abcdefghijklmnopqrstuvwxyz';
    const pool = new Set<string>();
    for (const a of letters) for (const b of letters) pool.add(`${a}${b}`);
    for (const tag of ['ckb', 'fil', 'haw', 'yue', 'chr', 'kok', 'mai', 'sat', 'brx', 'mni'])
        pool.add(tag);
    const languages = Intl.NumberFormat.supportedLocalesOf([...pool]);
    const regions =
        'AE AR AT AU BE BR CA CH CL CN CO DE DZ EG ES FR GB HK IN IR IT JP KR MA MX NL PT SA SE TW US'.split(
            ' ',
        );
    const tags = new Set(languages);
    for (const language of languages) {
        tags.add(new Intl.Locale(language).maximize().toString());
        for (const region of regions) tags.add(`${language}-${region}`);
    }
    return Intl.NumberFormat.supportedLocalesOf([...tags]);
}

describe('parseMoney reads the digits of every numbering system', () => {
    it('as their ASCII digits', () => {
        let systems = 0;
        for (const system of Intl.supportedValuesOf('numberingSystem')) {
            const written = new Intl.NumberFormat(`en-u-nu-${system}`, {
                useGrouping: false,
            }).format(9876543210);
            if (!/^\p{Nd}{10}$/u.test(written)) continue; // an algorithmic system, such as roman
            systems += 1;
            expect(parseMoney(written, { locale: 'en', currency: 'JPY' }), system).toEqual({
                kind: 'amount',
                minor: 9876543210,
            });
        }
        expect(systems).toBeGreaterThan(50);
    });
});

describe('parseMoney reads what formatMoney writes', () => {
    const amounts = [0, 5, 999, 1000, 1250, 123450, 1234567, -1200, 100000000, 9007199254740991];
    const currencies = ['EUR', 'JPY', 'KWD', 'CLF', 'HUF', 'USD', 'INR'];
    const locales = everyLocale();

    it('in every locale of the pool: two-letter languages, ten longer tags, their regions', () => {
        expect(locales.length).toBeGreaterThan(500);
        const failed: string[] = [];
        let cases = 0;
        for (const locale of locales) {
            for (const currency of currencies) {
                const o = { locale, currency, allowNegative: true };
                for (const minor of amounts) {
                    for (const text of [formatMoney(minor, o).text, formatMoneyAmount(minor, o)]) {
                        cases += 1;
                        const reading = parseMoney(text, o);
                        if (reading.kind !== 'amount' || reading.minor !== minor)
                            failed.push(`${locale} ${currency} ${minor} ${JSON.stringify(text)}`);
                    }
                }
            }
        }
        expect(failed.slice(0, 20)).toEqual([]);
        expect(cases).toBe(locales.length * currencies.length * amounts.length * 2);
    }, 120000);
});
