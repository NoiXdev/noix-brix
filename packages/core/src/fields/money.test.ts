import { describe, expect, it } from 'vitest';
import {
    formatMoney,
    formatMoneyAmount,
    moneyCurrencyName,
    moneyFractionDigits,
    parseMoney,
} from './money';

const de = { locale: 'de-DE', currency: 'EUR' };
const gb = { locale: 'en-GB', currency: 'GBP' };
const yen = { locale: 'ja-JP', currency: 'JPY' };
const dinar = { locale: 'en-GB', currency: 'KWD' };
const amount = (minor: number) => ({ kind: 'amount', minor });
const unreadable = { kind: 'unreadable' };

describe('parseMoney', () => {
    it('reads either decimal separator, whatever the locale', () => {
        expect(parseMoney('1.234,50', de)).toEqual(amount(123450));
        expect(parseMoney('1234.5', de)).toEqual(amount(123450));
        expect(parseMoney('1,234.50', de)).toEqual(amount(123450));
        expect(parseMoney('1234,5', gb)).toEqual(amount(123450));
        expect(parseMoney('12,5', de)).toEqual(amount(1250));
        expect(parseMoney(',50', de)).toEqual(amount(50));
    });

    it('reads one mark and three digits by the locale: its grouping mark, else its decimal mark', () => {
        expect(parseMoney('1.234', de)).toEqual(amount(123400));
        expect(parseMoney('1,234', gb)).toEqual(amount(123400));
        expect(parseMoney('12,345', de)).toEqual(unreadable);
        expect(parseMoney('1.234', gb)).toEqual(unreadable);
        expect(parseMoney('1.234.567', de)).toEqual(amount(123456700));
    });

    it('refuses two possible decimal separators and a group that is no group', () => {
        expect(parseMoney('12,3,4', de)).toEqual(unreadable);
        expect(parseMoney('1.23.45', de)).toEqual(unreadable);
        expect(parseMoney('1,234,5.6', de)).toEqual(unreadable);
        expect(parseMoney('1.2345', de)).toEqual(unreadable);
        expect(parseMoney('12,3456', de)).toEqual(unreadable);
        expect(parseMoney('1234.567,50', de)).toEqual(unreadable);
        expect(parseMoney('1.234,567', de)).toEqual(unreadable);
        expect(parseMoney('1,,5', de)).toEqual(unreadable);
    });

    it('drops spaces and apostrophes as grouping', () => {
        expect(parseMoney('1 234,50', de)).toEqual(amount(123450));
        expect(parseMoney('1 234,50', de)).toEqual(amount(123450));
        expect(parseMoney("1'234.50", { locale: 'de-CH', currency: 'CHF' })).toEqual(
            amount(123450),
        );
        expect(parseMoney('1’234.50', { locale: 'de-CH', currency: 'CHF' })).toEqual(
            amount(123450),
        );
        expect(parseMoney('1 23', de)).toEqual(unreadable);
    });

    it('reads an Indian grouping', () => {
        expect(parseMoney('1,23,456.50', { locale: 'en-IN', currency: 'INR' })).toEqual(
            amount(12345650),
        );
    });

    it('ignores a trailing separator', () => {
        expect(parseMoney('12,', de)).toEqual(amount(1200));
        expect(parseMoney('1.234,', de)).toEqual(amount(123400));
    });

    it('refuses a trailing separator after a decimal one', () => {
        expect(parseMoney('.5.', de)).toEqual(unreadable);
        expect(parseMoney('1,5,', de)).toEqual(unreadable);
        expect(parseMoney('1.234.', de)).toEqual(unreadable);
    });

    it('takes the minor digits from the currency, never 100', () => {
        expect(moneyFractionDigits(de)).toBe(2);
        expect(moneyFractionDigits(yen)).toBe(0);
        expect(moneyFractionDigits(dinar)).toBe(3);
        expect(parseMoney('1500', yen)).toEqual(amount(1500));
        expect(parseMoney('1,500', yen)).toEqual(amount(1500));
        expect(parseMoney('1.500', yen)).toEqual(unreadable);
        expect(parseMoney('1.5', yen)).toEqual(unreadable);
        expect(parseMoney('1.234', dinar)).toEqual(amount(1234));
        expect(parseMoney('1,5', dinar)).toEqual(amount(1500));
    });

    it('never rounds', () => {
        expect(parseMoney('0,005', de)).toEqual(unreadable);
        expect(parseMoney('12,999', de)).toEqual(unreadable);
    });

    it('refuses a negative unless allowed', () => {
        expect(parseMoney('-5,00', de)).toEqual({ kind: 'negative' });
        expect(parseMoney('−12,00', de)).toEqual({ kind: 'negative' });
        expect(parseMoney('−12,00', { ...de, allowNegative: true })).toEqual(amount(-1200));
        expect(parseMoney('-0', de)).toEqual(amount(0));
        expect(parseMoney('-', de)).toEqual(unreadable);
        expect(parseMoney('--5', { ...de, allowNegative: true })).toEqual(unreadable);
        expect(parseMoney('-x', de)).toEqual(unreadable);
        expect(parseMoney('5-', de)).toEqual(unreadable);
        const fy = { locale: 'fy', currency: 'EUR', allowNegative: true };
        expect(parseMoney('12,00−', fy)).toEqual(amount(-1200));
        expect(formatMoney(-1200, fy).text).toBe('−12,00');
    });

    it('takes the currency mark or code off either end', () => {
        expect(parseMoney('12,50 €', de)).toEqual(amount(1250));
        expect(parseMoney('€12.50', de)).toEqual(amount(1250));
        expect(parseMoney('EUR 12,50', de)).toEqual(amount(1250));
        expect(parseMoney('£1,234.50', gb)).toEqual(amount(123450));
        expect(parseMoney('-£12.00', { ...gb, allowNegative: true })).toEqual(amount(-1200));
        expect(parseMoney('12 $', de)).toEqual(unreadable);
    });

    it('reads blank text as empty, never as 0', () => {
        expect(parseMoney('', de)).toEqual({ kind: 'empty' });
        expect(parseMoney('   ', de)).toEqual({ kind: 'empty' });
    });

    it('refuses an amount past the safe integer range', () => {
        expect(parseMoney('90071992547409,91', de)).toEqual(amount(Number.MAX_SAFE_INTEGER));
        expect(parseMoney('90071992547409,92', de)).toEqual(unreadable);
    });

    it('refuses letters and other marks', () => {
        for (const text of ['twelve', '12a', '1e3', '12%', '(12)'])
            expect(parseMoney(text, de), text).toEqual(unreadable);
    });
});

describe('formatMoney', () => {
    it('writes the locale form with the mark apart', () => {
        expect(formatMoney(123450, de)).toEqual({ text: '1.234,50', symbol: '€', symbolAt: 'end' });
        expect(formatMoney(123450, gb)).toEqual({
            text: '1,234.50',
            symbol: '£',
            symbolAt: 'start',
        });
    });

    it('writes a negative with a true minus sign', () => {
        expect(formatMoney(-1200, de).text).toBe('−12,00');
        expect(formatMoney(-1200, gb)).toEqual({ text: '−12.00', symbol: '£', symbolAt: 'start' });
    });

    it('writes an apostrophe-grouped amount', () => {
        const chf = formatMoney(123450, { locale: 'de-CH', currency: 'CHF' });
        expect(chf.text).toMatch(/^1[’']234\.50$/);
        expect(chf.symbol).toBe('CHF');
        expect(parseMoney(chf.text, { locale: 'de-CH', currency: 'CHF' })).toEqual(amount(123450));
    });

    it('writes a currency with no and with three minor digits', () => {
        expect(formatMoney(1500, yen).text).toBe('1,500');
        expect(formatMoney(1234, dinar).text).toBe('1.234');
    });

    it('keeps every digit of a large amount', () => {
        expect(formatMoney(Number.MAX_SAFE_INTEGER, de).text).toBe('90.071.992.547.409,91');
    });

    it('round-trips what it writes', () => {
        for (const value of [0, 5, 1250, 123450, -1200, 100000000])
            expect(parseMoney(formatMoney(value, de).text, { ...de, allowNegative: true })).toEqual(
                amount(value),
            );
    });

    it('reads what it writes in locales with digits of their own', () => {
        for (const locale of ['ar-EG', 'ar-SA', 'fa', 'bn', 'mr', 'ne', 'my', 'ps', 'dz', 'ckb']) {
            const o = { locale, currency: 'EUR', allowNegative: true };
            for (const value of [123450, -1200, 5]) {
                expect(parseMoney(formatMoney(value, o).text, o), locale).toEqual(amount(value));
                expect(parseMoney(formatMoneyAmount(value, o), o), locale).toEqual(amount(value));
            }
        }
    });

    it('refuses anything but whole minor units', () => {
        expect(() => formatMoney(1.5, de)).toThrow(RangeError);
        expect(() => formatMoney(Number.NaN, de)).toThrow(RangeError);
    });
});

describe('formatMoneyAmount', () => {
    it('writes the whole amount with the mark on its side', () => {
        expect(formatMoneyAmount(50000, de)).toBe('500,00 €');
        expect(formatMoneyAmount(50000, gb)).toBe('£500.00');
        expect(formatMoneyAmount(-1200, gb)).toBe('−£12.00');
    });
});

describe('moneyFractionDigits', () => {
    it('follows ISO 4217, not the runtime', () => {
        for (const [currency, digits] of [
            ['EUR', 2],
            ['USD', 2],
            ['HUF', 2],
            ['IDR', 2],
            ['COP', 2],
            ['IQD', 3],
            ['KWD', 3],
            ['TND', 3],
            ['JPY', 0],
            ['ISK', 0],
            ['KRW', 0],
            ['CLF', 4],
            ['UYW', 4],
            ['huf', 2],
        ] as const)
            expect(moneyFractionDigits({ locale: 'en', currency }), currency).toBe(digits);
    });

    it('takes what the backend stores over the standard', () => {
        expect(moneyFractionDigits({ locale: 'en', currency: 'HUF', fractionDigits: 0 })).toBe(0);
        expect(moneyFractionDigits({ locale: 'en', currency: 'EUR', fractionDigits: 3 })).toBe(3);
        expect(() => moneyFractionDigits({ ...de, fractionDigits: 1.5 })).toThrow(RangeError);
        expect(() => moneyFractionDigits({ ...de, fractionDigits: -1 })).toThrow(RangeError);
    });

    it('names every code where this runtime disagrees with the standard', () => {
        // Each of these is a currency CLDR, and so `Intl` here, writes with other minor digits
        // than ISO 4217: a minor-unit integer read by `Intl` would be off by a power of ten.
        // The list is the union over the runtimes the suite runs on: PKR disagrees only under
        // an older CLDR (Node 22 writes it with no minor digits, Node 24 with two).
        const known = [
            'AFN',
            'ALL',
            'COP',
            'HUF',
            'IDR',
            'IQD',
            'IRR',
            'KPW',
            'LAK',
            'LBP',
            'MGA',
            'MMK',
            'PKR',
            'SLL',
            'SOS',
            'SYP',
            'YER',
        ];
        const disagree = Intl.supportedValuesOf('currency').filter(
            (currency) =>
                new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
                    .maximumFractionDigits !== moneyFractionDigits({ locale: 'en', currency }),
        );
        expect(disagree.filter((code) => !known.includes(code))).toEqual([]);
        for (const code of known) {
            expect(moneyFractionDigits({ locale: 'en', currency: code }), code).toBe(
                code === 'IQD' ? 3 : 2,
            );
        }
    });

    it('writes and reads with the standard’s digits', () => {
        const huf = { locale: 'hu-HU', currency: 'HUF' };
        expect(formatMoney(1500000, huf).text).toBe('15\u00a0000,00');
        expect(parseMoney('15000', huf)).toEqual(amount(1500000));
        expect(formatMoney(1500000, { ...huf, fractionDigits: 0 }).text).toBe(
            '1\u00a0500\u00a0000',
        );
        expect(parseMoney('15000', { ...huf, fractionDigits: 0 })).toEqual(amount(15000));
        expect(formatMoneyAmount(15000, { locale: 'en', currency: 'IQD' })).toBe('IQD\u00a015.000');
    });
});

describe('moneyCurrencyName', () => {
    it('names the currency in the locale, else gives the code', () => {
        expect(moneyCurrencyName(de)).toBe('Euro');
        expect(moneyCurrencyName({ locale: 'en-GB', currency: 'EUR' })).toBe('Euro');
        expect(moneyCurrencyName({ locale: 'en-GB', currency: 'XQQ' })).toBe('XQQ');
    });
});
