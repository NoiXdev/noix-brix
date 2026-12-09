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

    it('reads three digits after the last separator as grouping', () => {
        expect(parseMoney('1.234', de)).toEqual(amount(123400));
        expect(parseMoney('1,234', gb)).toEqual(amount(123400));
        expect(parseMoney('12,345', de)).toEqual(amount(1234500));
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
    });

    it('takes the minor digits from the currency, never 100', () => {
        expect(moneyFractionDigits(de)).toBe(2);
        expect(moneyFractionDigits(yen)).toBe(0);
        expect(moneyFractionDigits(dinar)).toBe(3);
        expect(parseMoney('1500', yen)).toEqual(amount(1500));
        expect(parseMoney('1.500', yen)).toEqual(amount(1500));
        expect(parseMoney('1.5', yen)).toEqual(unreadable);
        expect(parseMoney('1.234', dinar)).toEqual(amount(1234));
        expect(parseMoney('1,5', dinar)).toEqual(amount(1500));
    });

    it('never rounds', () => {
        expect(parseMoney('0,005', de)).toEqual(unreadable);
        expect(parseMoney('12,999', de)).toEqual(amount(1299900));
    });

    it('refuses a negative unless allowed', () => {
        expect(parseMoney('-5,00', de)).toEqual({ kind: 'negative' });
        expect(parseMoney('−12,00', de)).toEqual({ kind: 'negative' });
        expect(parseMoney('−12,00', { ...de, allowNegative: true })).toEqual(amount(-1200));
        expect(parseMoney('-0', de)).toEqual(amount(0));
        expect(parseMoney('-', de)).toEqual(unreadable);
        expect(parseMoney('--5', { ...de, allowNegative: true })).toEqual(unreadable);
        expect(parseMoney('-x', de)).toEqual(unreadable);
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

describe('moneyCurrencyName', () => {
    it('names the currency in the locale, else gives the code', () => {
        expect(moneyCurrencyName(de)).toBe('Euro');
        expect(moneyCurrencyName({ locale: 'en-GB', currency: 'EUR' })).toBe('Euro');
        expect(moneyCurrencyName({ locale: 'en-GB', currency: 'XQQ' })).toBe('XQQ');
    });
});
