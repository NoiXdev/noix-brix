import { describe, expect, it } from 'vitest';
import de from '../catalogues/de.json';
import { DEFAULT_UI_LABELS, mergeUiLabels, type UiLabels } from '../labels';
import { DATE_PICKER_LABELS } from '../labels/date-picker';
import { DATE_TIME_PICKER_LABELS } from '../labels/date-time-picker';
import {
    DEFAULT_DATE_FORMAT,
    RANGE_PRESETS,
    dateFormatFor,
    dateInvalidFor,
    dateLimitBroken,
    dateLimitFor,
    dateLimitText,
    datePlaceholderFor,
    dateTimePlaceholderFor,
    resolveDateFormat,
    resolveDateLocale,
    formatIsoDate,
    formatRange,
    isWithin,
    maskDateTyping,
    parseDateInput,
    parseDateTimeInput,
    parseRangeInput,
    rangePreset,
    maskDateKey,
    type DateFormatPattern,
    type DateTypingState,
} from './dateInput';

/** Tuesday 03.11.2026. */
const today = new Date(2026, 10, 3);

describe('parseDateInput', () => {
    it.each([
        ['3.4.25', '2025-04-03'],
        ['03.04.2025', '2025-04-03'],
        ['030425', '2025-04-03'],
        ['03042025', '2025-04-03'],
        ['3-4-2025', '2025-04-03'],
        ['3/4/2025', '2025-04-03'],
        ['3 4 2025', '2025-04-03'],
        ['  03.04.2025  ', '2025-04-03'],
        ['29.02.2028', '2028-02-29'],
        // Whitespace around a separator, and repeated spaces, are tolerated.
        ['03. 04. 2025', '2025-04-03'],
        ['03 .04 .2025', '2025-04-03'],
        ['3.  4.  25', '2025-04-03'],
        ['3  4  2025', '2025-04-03'],
    ])('reads %j as %s', (text, iso) => {
        expect(parseDateInput(text, today)).toEqual({ kind: 'date', iso });
    });

    it('maps two-digit years to 20xx up to the current year plus ten, else 19xx', () => {
        expect(parseDateInput('1.1.36', today)).toEqual({ kind: 'date', iso: '2036-01-01' });
        expect(parseDateInput('1.1.37', today)).toEqual({ kind: 'date', iso: '1937-01-01' });
        expect(parseDateInput('1.1.00', today)).toEqual({ kind: 'date', iso: '2000-01-01' });
        expect(parseDateInput('1.1.99', today)).toEqual({ kind: 'date', iso: '1999-01-01' });
        // The window moves with the year passed in.
        expect(parseDateInput('1.1.37', new Date(2027, 0, 1))).toEqual({
            kind: 'date',
            iso: '2037-01-01',
        });
    });

    it.each([
        '31.02.2026',
        'abc',
        '12.13.2026',
        '29.02.2026',
        '0.1.2026',
        '1.0.2026',
        '1.1.202',
        '3..4.2025',
        '3. 4 .. 2025',
    ])('rejects %j', (text) => {
        expect(parseDateInput(text, today)).toEqual({ kind: 'invalid' });
    });

    it('treats blank input as empty', () => {
        expect(parseDateInput('', today)).toEqual({ kind: 'empty' });
        expect(parseDateInput('  ', today)).toEqual({ kind: 'empty' });
    });

    it('keeps the day across daylight-saving changes', () => {
        expect(parseDateInput('29.03.2026', today)).toEqual({ kind: 'date', iso: '2026-03-29' });
        expect(parseDateInput('25.10.2026', today)).toEqual({ kind: 'date', iso: '2026-10-25' });
    });

    it('defaults today to the current date', () => {
        expect(parseDateInput('1.1.00')).toEqual({ kind: 'date', iso: '2000-01-01' });
    });
});

describe('maskDateTyping', () => {
    it.each([
        // A day digit 4-9 and a month digit 2-9 can only stand alone: the dot follows at once.
        ['9', '9.'],
        ['99', '9.9.'],
        ['9999', '9.9.99'],
        ['10920', '10.9.20'],
        ['1092026', '10.9.2026'],
        ['01011990', '01.01.1990'],
        ['3512', '3.5.12'],
        // 0-3 and 0-1 wait for the next digit; a pair that is no day or month splits.
        ['3', '3'],
        ['31', '31.'],
        ['35', '3.5.'],
        ['1', '1'],
        ['1.1', '1.1'],
        ['1.12', '1.12.'],
        ['1.13', '1.1.3'],
        ['311226', '31.12.26'],
        // A typed dot ends a part, and one right after an automatic dot is absorbed.
        ['1.', '1.'],
        ['9.', '9.'],
        ['9..', '9.'],
        ['10.9', '10.9.'],
        ['10.9.2026', '10.9.2026'],
    ])('turns %j into %j', (text, masked) => {
        expect(maskDateTyping(text)).toBe(masked);
    });

    it.each(['', '5 11 2026', '3-4-2025', '01.01.2026 09:00', 'abc'])(
        'leaves %j alone: only digits and dots are masked',
        (text) => {
            expect(maskDateTyping(text)).toBe(text);
        },
    );
});

describe('formatIsoDate', () => {
    it('writes day.month.year', () => {
        expect(formatIsoDate('2027-03-31')).toBe('31.03.2027');
        expect(formatIsoDate('2026-10-25')).toBe('25.10.2026');
    });

    it('returns an empty string for an empty or malformed value', () => {
        expect(formatIsoDate('')).toBe('');
        expect(formatIsoDate('nonsense')).toBe('');
    });
});

describe('parseDateTimeInput', () => {
    it('reads a date and a time', () => {
        expect(parseDateTimeInput('05.11.2026 14:07', today)).toEqual({
            kind: 'datetime',
            date: '2026-11-05',
            time: '14:07',
        });
        expect(parseDateTimeInput('05.11.2026 1407', today)).toEqual({
            kind: 'datetime',
            date: '2026-11-05',
            time: '14:07',
        });
        expect(parseDateTimeInput('5.11.26 9:05', today)).toEqual({
            kind: 'datetime',
            date: '2026-11-05',
            time: '09:05',
        });
    });

    it('defaults a bare date to 09:00, like picking a day', () => {
        expect(parseDateTimeInput('05.11.2026', today)).toEqual({
            kind: 'datetime',
            date: '2026-11-05',
            time: '09:00',
        });
        // A space-separated date is still a date, not a date plus a time.
        expect(parseDateTimeInput('5 11 2026', today)).toEqual({
            kind: 'datetime',
            date: '2026-11-05',
            time: '09:00',
        });
    });

    it('rejects an out-of-range time or an invalid date', () => {
        expect(parseDateTimeInput('05.11.2026 25:00', today)).toEqual({ kind: 'invalid' });
        expect(parseDateTimeInput('05.11.2026 12:60', today)).toEqual({ kind: 'invalid' });
        expect(parseDateTimeInput('31.02.2026 10:00', today)).toEqual({ kind: 'invalid' });
        expect(parseDateTimeInput('abc', today)).toEqual({ kind: 'invalid' });
    });

    it('treats blank input as empty', () => {
        expect(parseDateTimeInput(' ', today)).toEqual({ kind: 'empty' });
    });
});

describe('parseRangeInput', () => {
    it('reads both sides around a dash', () => {
        const expected = { kind: 'range', from: '2026-10-01', to: '2026-10-31' };

        expect(parseRangeInput('01.10.2026 – 31.10.2026', today)).toEqual(expected);
        expect(parseRangeInput('1.10.26 - 31.10.26', today)).toEqual(expected);
        expect(parseRangeInput('01.10.2026–31.10.2026', today)).toEqual(expected);
    });

    it('treats a bare hyphen as a date separator, not a range separator', () => {
        expect(parseRangeInput('1-10-2026', today)).toEqual({
            kind: 'range',
            from: '2026-10-01',
            to: '2026-10-01',
        });
        expect(parseRangeInput('1-10-2026 - 31-10-2026', today)).toEqual({
            kind: 'range',
            from: '2026-10-01',
            to: '2026-10-31',
        });
    });

    it('reads a start alone after ab/from, case-insensitively', () => {
        const expected = { kind: 'range', from: '2026-10-01', to: '' };

        expect(parseRangeInput('ab 01.10.2026', today)).toEqual(expected);
        expect(parseRangeInput('from 01.10.2026', today)).toEqual(expected);
        expect(parseRangeInput('AB 1.10.26', today)).toEqual(expected);
        expect(parseRangeInput('From 1.10.26', today)).toEqual(expected);
    });

    it('reads an end alone after bis/until, case-insensitively', () => {
        const expected = { kind: 'range', from: '', to: '2026-10-31' };

        expect(parseRangeInput('bis 31.10.2026', today)).toEqual(expected);
        expect(parseRangeInput('until 31.10.2026', today)).toEqual(expected);
        expect(parseRangeInput('BIS 31.10.26', today)).toEqual(expected);
        expect(parseRangeInput('Until 31.10.26', today)).toEqual(expected);
    });

    it('reads a single date as from = to', () => {
        expect(parseRangeInput('15.10.2026', today)).toEqual({
            kind: 'range',
            from: '2026-10-15',
            to: '2026-10-15',
        });
    });

    it('swaps an end that lies before the start', () => {
        expect(parseRangeInput('31.10.2026 – 01.10.2026', today)).toEqual({
            kind: 'range',
            from: '2026-10-01',
            to: '2026-10-31',
        });
    });

    it('rejects anything it cannot read', () => {
        expect(parseRangeInput('abc', today)).toEqual({ kind: 'invalid' });
        expect(parseRangeInput('ab', today)).toEqual({ kind: 'invalid' });
        expect(parseRangeInput('ab abc', today)).toEqual({ kind: 'invalid' });
        expect(parseRangeInput('01.10.2026 – abc', today)).toEqual({ kind: 'invalid' });
        expect(parseRangeInput('01.10.2026 – 02.10.2026 – 03.10.2026', today)).toEqual({
            kind: 'invalid',
        });
        expect(parseRangeInput('31.02.2026 – 01.03.2026', today)).toEqual({ kind: 'invalid' });
    });

    it('treats blank input as empty', () => {
        expect(parseRangeInput('', today)).toEqual({ kind: 'empty' });
        expect(parseRangeInput('   ', today)).toEqual({ kind: 'empty' });
    });
});

describe('formatRange', () => {
    const labels = DEFAULT_UI_LABELS;

    it('joins both sides with an en dash', () => {
        expect(formatRange('2026-10-01', '2026-10-31', labels)).toBe('01.10.2026 – 31.10.2026');
    });

    it('labels a lone start or end', () => {
        expect(formatRange('2026-10-01', '', labels)).toBe('from 01.10.2026');
        expect(formatRange('', '2026-10-31', labels)).toBe('to 31.10.2026');
    });

    it('uses the provided labels', () => {
        expect(
            formatRange('2026-10-01', '', {
                dateRangeFrom: 'since {date}',
                dateRangeTo: 'until {date}',
            }),
        ).toBe('since 01.10.2026');
    });

    it('is empty with neither side', () => {
        expect(formatRange('', '', labels)).toBe('');
    });
});

describe('isWithin', () => {
    it('checks both bounds inclusively', () => {
        expect(isWithin('2026-01-01', '2026-01-02')).toBe(false);
        expect(isWithin('2026-01-02', '2026-01-02')).toBe(true);
        expect(isWithin('2026-01-03', undefined, '2026-01-02')).toBe(false);
        expect(isWithin('2026-01-02', undefined, '2026-01-02')).toBe(true);
        expect(isWithin('2026-01-05', '2026-01-02', '2026-01-10')).toBe(true);
    });

    it('treats an empty or missing bound as open', () => {
        expect(isWithin('2026-01-01')).toBe(true);
        expect(isWithin('2026-01-01', '', '')).toBe(true);
        expect(isWithin('1900-01-01', '', '2026-01-01')).toBe(true);
    });
});

describe('rangePreset', () => {
    it('lists the presets in display order', () => {
        expect(RANGE_PRESETS).toEqual([
            'today',
            'thisWeek',
            'thisMonth',
            'lastMonth',
            'last30Days',
            'thisYear',
            'lastYear',
        ]);
    });

    it('computes every preset for Tuesday 03.11.2026', () => {
        expect(rangePreset('today', today)).toEqual({ from: '2026-11-03', to: '2026-11-03' });
        expect(rangePreset('thisWeek', today)).toEqual({ from: '2026-11-02', to: '2026-11-08' });
        expect(rangePreset('thisMonth', today)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
        expect(rangePreset('lastMonth', today)).toEqual({ from: '2026-10-01', to: '2026-10-31' });
        expect(rangePreset('last30Days', today)).toEqual({ from: '2026-10-05', to: '2026-11-03' });
        expect(rangePreset('thisYear', today)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
        expect(rangePreset('lastYear', today)).toEqual({ from: '2025-01-01', to: '2025-12-31' });
    });

    it('starts the week on Monday, also when today is Sunday or Monday', () => {
        expect(rangePreset('thisWeek', new Date(2026, 10, 8))).toEqual({
            from: '2026-11-02',
            to: '2026-11-08',
        });
        expect(rangePreset('thisWeek', new Date(2026, 10, 2))).toEqual({
            from: '2026-11-02',
            to: '2026-11-08',
        });
    });

    it('crosses month and year boundaries', () => {
        const newYear = new Date(2027, 0, 5);

        expect(rangePreset('lastMonth', newYear)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
        expect(rangePreset('last30Days', newYear)).toEqual({
            from: '2026-12-07',
            to: '2027-01-05',
        });
        expect(rangePreset('thisWeek', new Date(2026, 11, 31))).toEqual({
            from: '2026-12-28',
            to: '2027-01-03',
        });
        expect(rangePreset('thisMonth', new Date(2028, 1, 10))).toEqual({
            from: '2028-02-01',
            to: '2028-02-29',
        });
    });

    it('keeps the exact days across daylight-saving changes', () => {
        expect(rangePreset('today', new Date(2026, 2, 29))).toEqual({
            from: '2026-03-29',
            to: '2026-03-29',
        });
        expect(rangePreset('thisWeek', new Date(2026, 9, 25))).toEqual({
            from: '2026-10-19',
            to: '2026-10-25',
        });
    });
});

describe('typed formats', () => {
    const TODAY = today;
    const EN = mergeUiLabels({});
    const DE = mergeUiLabels(de);

    it('reads ISO in every format', () => {
        for (const f of [
            'DD.MM.YYYY',
            'DD-MM-YYYY',
            'MM/DD/YYYY',
            'MM-DD-YYYY',
            'YYYY-MM-DD',
        ] as const) {
            expect(parseDateInput('2026-03-05', TODAY, f)).toEqual({
                kind: 'date',
                iso: '2026-03-05',
            });
        }
    });

    it('reads ISO before the format, so it is never read day first', () => {
        expect(parseDateInput('2026-3-5', TODAY, 'DD-MM-YYYY')).toEqual({
            kind: 'date',
            iso: '2026-03-05',
        });
    });

    it('refuses typed ISO when the reading is switched off', () => {
        expect(parseDateInput('2026-03-05', TODAY, 'DD.MM.YYYY', false)).toEqual({
            kind: 'invalid',
        });
        // The year-first formats still read it: it is their own order.
        expect(parseDateInput('2026-03-05', TODAY, 'YYYY-MM-DD', false)).toEqual({
            kind: 'date',
            iso: '2026-03-05',
        });
    });

    it('reads month first', () => {
        expect(parseDateInput('03/05/2026', TODAY, 'MM/DD/YYYY')).toEqual({
            kind: 'date',
            iso: '2026-03-05',
        });
        expect(parseDateInput('13/05/2026', TODAY, 'MM/DD/YYYY')).toEqual({ kind: 'invalid' });
        expect(parseDateInput('030526', TODAY, 'MM/DD/YYYY')).toEqual({
            kind: 'date',
            iso: '2026-03-05',
        });
    });

    it('reads year first', () => {
        expect(parseDateInput('2026/3/5', TODAY, 'YYYY/MM/DD')).toEqual({
            kind: 'date',
            iso: '2026-03-05',
        });
        expect(parseDateInput('20260305', TODAY, 'YYYY-MM-DD')).toEqual({
            kind: 'date',
            iso: '2026-03-05',
        });
        // No two-digit year for an order that starts with the year.
        expect(parseDateInput('26.3.5', TODAY, 'YYYY.MM.DD')).toEqual({ kind: 'invalid' });
    });

    it('keeps day first by default', () => {
        expect(parseDateInput('03.05.2026')).toEqual({ kind: 'date', iso: '2026-05-03' });
        expect(DEFAULT_DATE_FORMAT).toBe('DD.MM.YYYY');
    });

    it('leaves pasted ISO alone', () => {
        expect(maskDateTyping('2026-03-05')).toBe('2026-03-05');
        expect(maskDateTyping('2026-03-05T14:30')).toBe('2026-03-05T14:30');
        expect(maskDateTyping('2026-03-05', 'MM/DD/YYYY')).toBe('2026-03-05');
    });

    it('leaves pasted ISO alone in the hyphen formats that are not year first', () => {
        for (const f of ['DD-MM-YYYY', 'MM-DD-YYYY'] as const) {
            for (const typed of ['2026-03-05', '2026-3-5', '2026-12-31']) {
                const masked = maskDateTyping(typed, f);
                expect(masked, `${f} ${typed}`).toBe(typed);
                expect(parseDateInput(masked, TODAY, f).kind, `${f} ${typed}`).toBe('date');
            }
            // Typing in the format's own order is still masked.
            expect(maskDateTyping('0503', f)).toBe('05-03-');
        }
        // `format="locale"` on a hyphen locale is such a field.
        const nl = resolveDateFormat('locale', 'nl-NL');
        expect(nl).toBe('DD-MM-YYYY');
        expect(parseDateInput(maskDateTyping('2026-03-05', nl), TODAY, nl)).toEqual({
            kind: 'date',
            iso: '2026-03-05',
        });
    });

    it('lets ISO typed key by key step out of the mask at its first hyphen', () => {
        const typed = (keys: string, f: DateFormatPattern) =>
            [...keys].reduce((text, key) => maskDateTyping(text + key, f), '');
        const formats = [
            'DD.MM.YYYY',
            'DD/MM/YYYY',
            'DD-MM-YYYY',
            'MM/DD/YYYY',
            'MM.DD.YYYY',
            'MM-DD-YYYY',
            'YYYY/MM/DD',
            'YYYY.MM.DD',
            'YYYY-MM-DD',
        ] as const;
        for (const f of formats) {
            for (const iso of ['2026-12-01', '1995-03-05', '2026-3-5']) {
                const text = typed(iso, f);
                expect(text, `${f} ${iso}`).toBe(iso);
                expect(parseDateInput(text, TODAY, f).kind, `${f} ${iso}`).toBe('date');
            }
            // Every prefix after the hyphen stays as typed (YYYY-MM-DD masks its own order).
            for (const prefix of f === 'YYYY-MM-DD'
                ? []
                : ['2026-', '2026-1', '2026-12', '2026-12-', '2026-12-0']) {
                expect(typed(prefix, f), `${f} ${prefix}`).toBe(prefix);
            }
        }
        // Before the hyphen the four digits are masked as the format's own.
        expect(typed('2026', 'DD.MM.YYYY')).toBe('20.2.6');
        expect(typed('2026', 'MM/DD/YYYY')).toBe('2/02/6');
        expect(typed('2012', 'DD.MM.YYYY')).toBe('20.12.');
        expect(typed('2012-', 'DD.MM.YYYY')).toBe('2012-');
        expect(typed('2026-12-01T09:00', 'DD.MM.YYYY')).toBe('2026-12-01T09:00');
    });

    it('keeps masking the format when no ISO year comes before the hyphen', () => {
        const typed = (keys: string, f: DateFormatPattern = 'DD.MM.YYYY') =>
            [...keys].reduce((text, key) => maskDateTyping(text + key, f), '');
        expect(typed('0112')).toBe('01.12.');
        expect(typed('01122026')).toBe('01.12.2026');
        expect(typed('9999')).toBe('9.9.99');
        // A year that starts with a zero is no ISO year: left as typed, as before.
        expect(typed('0112-')).toBe('01.12.-');
        // Fewer than four digits before the hyphen stay as typed.
        expect(typed('5-')).toBe('5.-');
        // In a hyphen format the hyphen typed after an automatic one is still absorbed.
        expect(typed('20-12-2026', 'DD-MM-YYYY')).toBe('20-12-2026');
        expect(typed('5-3-2026', 'DD-MM-YYYY')).toBe('5-3-2026');
        expect(typed('12-31-2026', 'MM-DD-YYYY')).toBe('12-31-2026');
        // Pinned: without the history (`typedSeparator` left at its default) that hyphen is
        // absorbed after a full day and month, so `2012-` typed this way stays `20-12-`;
        // `maskDateKey` is what tells it apart from a hand-typed `20-12-`.
        expect(typed('2012-', 'DD-MM-YYYY')).toBe('20-12-');
        expect(typed('1231-', 'MM-DD-YYYY')).toBe('12-31-');
        expect(maskDateTyping('20-12--', 'DD-MM-YYYY', false)).toBe('2012-');
        expect(typed('2026-12-01', 'YYYY-MM-DD')).toBe('2026-12-01');
        expect(typed('20261201', 'YYYY-MM-DD')).toBe('2026-12-01');
    });

    describe('maskDateKey', () => {
        /** Types `keys` one at a time from `start`, as a field does, keeping the history. */
        const keep = (keys: string, f: DateFormatPattern, start: DateTypingState | null = null) =>
            [...keys].reduce<DateTypingState | null>(
                (state, key) => maskDateKey(state, (state?.text ?? '') + key, key, f),
                start,
            )!;
        const typed = (keys: string, f: DateFormatPattern, start: DateTypingState | null = null) =>
            keep(keys, f, start).text;

        it('reads ISO years that fill a day and a month in the hyphen formats', () => {
            expect(typed('2012-12-01', 'DD-MM-YYYY')).toBe('2012-12-01');
            expect(typed('2112-3-4', 'DD-MM-YYYY')).toBe('2112-3-4');
            expect(typed('1231-12-01', 'MM-DD-YYYY')).toBe('1231-12-01');
            expect(typed('2012-', 'DD-MM-YYYY')).toBe('2012-');
            for (let year = 2001; year <= 2012; year++) {
                for (const f of ['DD-MM-YYYY', 'MM-DD-YYYY'] as const) {
                    const iso = `${year}-12-01`;
                    const text = typed(iso, f);
                    expect(text, `${f} ${iso}`).toBe(iso);
                    expect(parseDateInput(text, TODAY, f), `${f} ${iso}`).toEqual({
                        kind: 'date',
                        iso,
                    });
                }
            }
            for (const f of ['DD.MM.YYYY', 'MM/DD/YYYY', 'YYYY/MM/DD', 'YYYY-MM-DD'] as const) {
                expect(typed('2012-12-01', f), f).toBe('2012-12-01');
            }
        });

        it('keeps a hand-typed separator absorbing, so the date stays day and month', () => {
            expect(typed('20-12-', 'DD-MM-YYYY')).toBe('20-12-');
            expect(typed('20-12-2026', 'DD-MM-YYYY')).toBe('20-12-2026');
            expect(typed('12-31-2026', 'MM-DD-YYYY')).toBe('12-31-2026');
            expect(keep('20-', 'DD-MM-YYYY')).toEqual({ text: '20-', typedSeparator: true });
        });

        it('remembers no separator typed by hand when a hyphen is ISO', () => {
            expect(keep('2012-', 'DD-MM-YYYY')).toEqual({ text: '2012-', typedSeparator: false });
            expect(keep('2012-12-', 'DD-MM-YYYY')).toEqual({
                text: '2012-12-',
                typedSeparator: false,
            });
            expect(keep('1231-12-01', 'MM-DD-YYYY')).toEqual({
                text: '1231-12-01',
                typedSeparator: false,
            });
            // YYYY-MM-DD is the format itself, so its hyphens are its own.
            expect(keep('2012-', 'YYYY-MM-DD')).toEqual({ text: '2012-', typedSeparator: true });
        });

        it('forgets the history when typing goes on after a paste', () => {
            const f = 'DD-MM-YYYY';
            const before = keep('20-', f);
            // A paste is no key, so the field still holds the state of the key before it.
            const after = maskDateKey(before, '20-12-2', '2', f);
            expect(after).toEqual({ text: '20-12-2', typedSeparator: false });
            expect(typed('026', f, after)).toBe('20-12-2026');
            expect(typed('-01', f, maskDateKey(before, '2012-12', '2', f))).toBe('2012-12-01');
        });

        it('keeps the history when a hyphen replaces a selection at the end', () => {
            const f = 'DD-MM-YYYY';
            // `12-` of `20-12-` selected and typed over with `-`.
            const after = maskDateKey(keep('20-12-', f), '20--', '-', f);
            expect(after).toEqual({ text: '20-', typedSeparator: true });
            expect(typed('12-2026', f, after)).toBe('20-12-2026');
        });

        it('takes a key with no data as the whole text', () => {
            const f = 'DD-MM-YYYY';
            const state = keep('20-12-', f);
            expect(maskDateKey(state, '20-12-', '', f)).toEqual(state);
            expect(maskDateKey(state, '20-12-2', '', f)).toEqual({
                text: '20-12-2',
                typedSeparator: false,
            });
            expect(maskDateKey(null, '2012', '', f)).toEqual({
                text: '20-12-',
                typedSeparator: false,
            });
        });

        it('masks the format order as maskDateTyping does', () => {
            expect(typed('01122026', 'DD-MM-YYYY')).toBe('01-12-2026');
            expect(typed('0112', 'DD.MM.YYYY')).toBe('01.12.');
            expect(typed('9999', 'DD.MM.YYYY')).toBe('9.9.99');
        });

        it('keeps the history after deleting back while a separator is left', () => {
            const handTyped = keep('20-1', 'DD-MM-YYYY');
            expect(handTyped).toEqual({ text: '20-1', typedSeparator: true });
            // `1` deleted, then typed again: the text before it is `20-`, and the hand-typed
            // hyphen is still remembered.
            const again = maskDateKey(handTyped, '20-1', '1', 'DD-MM-YYYY');
            expect(again).toEqual({ text: '20-1', typedSeparator: true });
            expect(typed('2-', 'DD-MM-YYYY', again)).toBe('20-12-');
        });

        it('forgets the history once no separator is left, and when the text came from elsewhere', () => {
            const handTyped: DateTypingState = { text: '20-12-', typedSeparator: true };
            // Deleted back to `20`: no separator is left, so the field starts again.
            const restart = maskDateKey(handTyped, '201', '1', 'DD-MM-YYYY');
            expect(restart).toEqual({ text: '20-1', typedSeparator: false });
            expect(typed('2-', 'DD-MM-YYYY', restart)).toBe('2012-');
            // An emptied field starts again.
            expect(maskDateKey(handTyped, '2', '2', 'DD-MM-YYYY').typedSeparator).toBe(false);
            // A committed or outside value, a paste or an edit in the middle: the text before
            // the key is not what the last key left.
            expect(maskDateKey(handTyped, '01-12-20261', '1', 'DD-MM-YYYY').typedSeparator).toBe(
                false,
            );
        });

        it('remembers a typed separator of the format, and no other', () => {
            expect(maskDateKey(null, '5.', '.', 'DD.MM.YYYY').typedSeparator).toBe(true);
            expect(maskDateKey(null, '5-', '-', 'DD.MM.YYYY').typedSeparator).toBe(false);
        });
    });

    // Pins a known cost of leaving pasted ISO alone: text that starts with four digits and a
    // hyphen is not masked in a format that does not start with the year, so a day and a month
    // typed together and then a hyphen (`0503-2026`) reach the parser as typed and are refused.
    it('refuses four digits and a hyphen in the hyphen formats that are not year first', () => {
        for (const f of ['DD-MM-YYYY', 'MM-DD-YYYY'] as const) {
            for (const typed of ['0503-2026', '0503-26', '1231-2026']) {
                const masked = maskDateTyping(typed, f);
                expect(masked, `${f} ${typed}`).toBe(typed);
                expect(parseDateInput(masked, TODAY, f), `${f} ${typed}`).toEqual({
                    kind: 'invalid',
                });
            }
        }
        // The same digits with a separator after the day are read.
        expect(
            parseDateInput(maskDateTyping('05-03-2026', 'DD-MM-YYYY'), TODAY, 'DD-MM-YYYY'),
        ).toEqual({ kind: 'date', iso: '2026-03-05' });
    });

    it('does not close a year-first year that starts with a zero, so six digits are refused', () => {
        for (const f of ['YYYY-MM-DD', 'YYYY/MM/DD', 'YYYY.MM.DD'] as const) {
            const masked = maskDateTyping('050326', f);
            expect(masked, f).toBe('050326');
            expect(parseDateInput(masked, TODAY, f), f).toEqual({ kind: 'invalid' });
            // A year that starts with another digit still closes after four.
            expect(maskDateTyping('202635', f), f).toBe(`2026${f[4]}3${f[4]}5`);
        }
        // A year below 1000 written out with its separators is read, as it always was.
        expect(parseDateInput('0503-02-06', TODAY, 'YYYY-MM-DD')).toEqual({
            kind: 'date',
            iso: '0503-02-06',
        });
    });

    it('masks in the format order', () => {
        expect(maskDateTyping('35', 'MM/DD/YYYY')).toBe('3/5/');
        expect(maskDateTyping('1231', 'MM/DD/YYYY')).toBe('12/31/');
        expect(maskDateTyping('20260', 'YYYY-MM-DD')).toBe('2026-0');
        expect(maskDateTyping('20260305', 'YYYY-MM-DD')).toBe('2026-03-05');
        expect(maskDateTyping('2026-03-05', 'YYYY-MM-DD')).toBe('2026-03-05');
        expect(maskDateTyping('9999')).toBe('9.9.99'); // unchanged default
    });

    it('formats in the format', () => {
        expect(formatIsoDate('2026-03-05', 'MM/DD/YYYY')).toBe('03/05/2026');
        expect(formatIsoDate('2026-03-05', 'YYYY.MM.DD')).toBe('2026.03.05');
        expect(formatIsoDate('2026-03-05', 'DD-MM-YYYY')).toBe('05-03-2026');
        expect(formatIsoDate('2026-03-05')).toBe('05.03.2026');
        expect(formatIsoDate('', 'MM/DD/YYYY')).toBe('');
    });

    // Figures from Node 24's ICU data; another runtime's data may differ (docs/residuals.md).
    it('takes the order and separator from the locale', () => {
        expect(dateFormatFor('de-DE')).toBe('DD.MM.YYYY');
        expect(dateFormatFor('en-US')).toBe('MM/DD/YYYY');
        expect(dateFormatFor('en-GB')).toBe('DD/MM/YYYY');
        expect(dateFormatFor('sv-SE')).toBe('YYYY-MM-DD');
        expect(dateFormatFor('nl-NL')).toBe('DD-MM-YYYY');
        expect(dateFormatFor('ja-JP')).toBe('YYYY/MM/DD');
    });

    it('gives the default format for a tag the runtime has no data for', () => {
        for (const tag of ['xx', 'tlh', 'zz-ZZ']) {
            expect(Intl.DateTimeFormat.supportedLocalesOf(tag), tag).toEqual([]);
            expect(dateFormatFor(tag), tag).toBe(DEFAULT_DATE_FORMAT);
            expect(resolveDateFormat('locale', tag), tag).toBe(DEFAULT_DATE_FORMAT);
        }
    });

    it('resolves a format setting', () => {
        expect(resolveDateFormat(undefined, 'en-US')).toBe('DD.MM.YYYY');
        expect(resolveDateFormat('locale', 'en-US')).toBe('MM/DD/YYYY');
        expect(resolveDateFormat('YYYY-MM-DD', 'en-US')).toBe('YYYY-MM-DD');
        expect(resolveDateFormat('nonsense' as never, 'en-US')).toBe('DD.MM.YYYY');
    });

    it('falls back to German for an empty or refused tag', () => {
        expect(resolveDateLocale('')).toBe('de');
        expect(resolveDateLocale(undefined)).toBe('de');
        expect(resolveDateLocale('en_US')).toBe('de');
        expect(resolveDateLocale('en-GB')).toBe('en-GB');
    });

    it('builds a placeholder and an error for another format', () => {
        expect(datePlaceholderFor('MM/DD/YYYY', EN)).toBe('MM/DD/YYYY');
        expect(datePlaceholderFor('MM/DD/YYYY', DE)).toBe('MM/TT/JJJJ');
        expect(dateTimePlaceholderFor('YYYY-MM-DD', EN)).toBe('YYYY-MM-DD HH:MM');
        expect(dateInvalidFor('MM/DD/YYYY', EN)).toBe('Enter a valid date (MM/DD/YYYY).');
        expect(datePlaceholderFor('DD.MM.YYYY', { ...EN, datePlaceholder: 'dd.mm.yyyy' })).toBe(
            'dd.mm.yyyy',
        );
    });

    it('keeps the existing labels for the default format', () => {
        expect(datePlaceholderFor('DD.MM.YYYY', DE)).toBe(DE.datePlaceholder);
        expect(dateTimePlaceholderFor('DD.MM.YYYY', EN)).toBe(EN.dateTimePlaceholder);
        expect(dateInvalidFor('DD.MM.YYYY', DE)).toBe(DE.dateInvalid);
    });
});

describe('dateLimitFor', () => {
    const EN = DEFAULT_UI_LABELS;
    const DE = mergeUiLabels(de);

    it('names the limit a date broke, in the field’s own format', () => {
        expect(dateLimitFor('2026-03-01', '2026-03-05', '', 'DD.MM.YYYY', EN)).toBe(
            'Choose a date on or after 05.03.2026.',
        );
        expect(dateLimitFor('2026-03-09', '', '2026-03-05', 'MM/DD/YYYY', EN)).toBe(
            'Choose a date on or before 03/05/2026.',
        );
        expect(dateLimitFor('2026-03-01', '2026-03-05', '', 'DD.MM.YYYY', DE)).toBe(
            'Bitte ein Datum ab dem 05.03.2026 wählen.',
        );
    });

    it('falls back to the invalid-date words for a bound that is not a plain date', () => {
        expect(dateLimitFor('2026-03-01', '2026-03-05T10:00', '', 'DD.MM.YYYY', EN)).toBe(
            undefined,
        );
        expect(dateLimitFor('2026-03-09', '', '2026-3-5', 'DD.MM.YYYY', EN)).toBe(undefined);
        expect(dateLimitBroken('2026-03-01', '2026-03-05T10:00', '')).toBe('min');
        expect(dateLimitBroken('2026-03-09', '', '2026-03-05T10:00')).toBe('max');
        expect(dateLimitBroken('2026-03-01', '2026-03-05', '2026-03-02')).toBe('min');
        expect(dateLimitBroken('2026-03-09', '2026-03-05', '2026-03-07')).toBe('max');
        expect(dateLimitBroken('2026-03-06', '2026-03-05', '2026-03-07')).toBe(undefined);
    });

    it('words a bound kind from the current bounds', () => {
        expect(dateLimitText('max', '2026-03-01', '2026-03-09', 'YYYY-MM-DD', EN)).toBe(
            'Choose a date on or before 2026-03-09.',
        );
        expect(dateLimitText('min', '', '2026-03-09', 'DD.MM.YYYY', EN)).toBe(undefined);
    });

    it('says nothing for a date within the bounds, and for open bounds', () => {
        expect(dateLimitFor('2026-03-05', '2026-03-05', '2026-03-05', 'DD.MM.YYYY', EN)).toBe(
            undefined,
        );
        expect(dateLimitFor('2026-03-05', undefined, undefined, 'DD.MM.YYYY', EN)).toBe(undefined);
    });
});

describe('ranges in other words, formats and weeks', () => {
    const TODAY = today;
    const EN = DEFAULT_UI_LABELS;

    it('reads the catalogue words around a date', () => {
        const labels = { dateRangeFrom: 'starting {date}', dateRangeTo: '{date} at the latest' };
        expect(parseRangeInput('starting 05.03.2026', TODAY, { labels })).toEqual({
            kind: 'range',
            from: '2026-03-05',
            to: '',
        });
        expect(parseRangeInput('05.03.2026 at the latest', TODAY, { labels })).toEqual({
            kind: 'range',
            from: '',
            to: '2026-03-05',
        });
        expect(parseRangeInput('from 05.03.2026', TODAY, { labels })).toEqual({
            kind: 'range',
            from: '2026-03-05',
            to: '',
        });
        expect(parseRangeInput('  STARTING   05.03.2026 ', TODAY, { labels })).toEqual({
            kind: 'range',
            from: '2026-03-05',
            to: '',
        });
    });

    it('reads back the text of a template with no space beside {date}', () => {
        for (const labels of [
            { dateRangeFrom: '≥{date}', dateRangeTo: '≤{date}' },
            { dateRangeFrom: '{date}から', dateRangeTo: '{date}まで' },
        ]) {
            for (const [from, to] of [
                ['2026-03-05', ''],
                ['', '2026-03-05'],
            ] as const) {
                const shown = formatRange(from, to, labels);
                expect(parseRangeInput(shown, TODAY, { labels }), shown).toEqual({
                    kind: 'range',
                    from,
                    to,
                });
            }
        }
        // Space typed where the template writes none is still read.
        expect(
            parseRangeInput('05.03.2026 から', TODAY, {
                labels: { dateRangeFrom: '{date}から', dateRangeTo: '{date}まで' },
            }),
        ).toEqual({ kind: 'range', from: '2026-03-05', to: '' });
    });

    it('refuses typed ISO in a range when the reading is switched off', () => {
        expect(parseRangeInput('2026-03-05', TODAY)).toEqual({
            kind: 'range',
            from: '2026-03-05',
            to: '2026-03-05',
        });
        expect(parseRangeInput('2026-03-05', TODAY, { iso: false })).toEqual({ kind: 'invalid' });
        expect(parseRangeInput('from 2026-03-05', TODAY, { iso: false })).toEqual({
            kind: 'invalid',
        });
    });

    it('reads the English default words back', () => {
        expect(parseRangeInput('to 05.03.2026', TODAY, { labels: EN })).toEqual({
            kind: 'range',
            from: '',
            to: '2026-03-05',
        });
    });

    it('adds no words for a template without {date}', () => {
        const labels = { dateRangeFrom: 'open start', dateRangeTo: '{date}' };
        expect(parseRangeInput('open start 05.03.2026', TODAY, { labels })).toEqual({
            kind: 'invalid',
        });
        expect(parseRangeInput('05.03.2026', TODAY, { labels })).toEqual({
            kind: 'range',
            from: '2026-03-05',
            to: '2026-03-05',
        });
    });

    it('reads a range month first', () => {
        expect(parseRangeInput('03/01/2026 – 03/31/2026', TODAY, { format: 'MM/DD/YYYY' })).toEqual(
            {
                kind: 'range',
                from: '2026-03-01',
                to: '2026-03-31',
            },
        );
    });

    it('formats a range in the format', () => {
        expect(formatRange('2026-03-01', '2026-03-31', EN, 'YYYY-MM-DD')).toBe(
            '2026-03-01 – 2026-03-31',
        );
        expect(formatRange('2026-03-01', '', EN, 'MM/DD/YYYY')).toBe('from 03/01/2026');
    });

    it('counts this week from Sunday', () => {
        expect(rangePreset('thisWeek', new Date(2026, 11, 9), 0)).toEqual({
            from: '2026-12-06',
            to: '2026-12-12',
        });
        expect(rangePreset('thisWeek', new Date(2026, 11, 9))).toEqual({
            from: '2026-12-07',
            to: '2026-12-13',
        });
        expect(rangePreset('thisWeek', new Date(2026, 11, 6), 0)).toEqual({
            from: '2026-12-06',
            to: '2026-12-12',
        });
    });
});

describe('typed date and time in other forms', () => {
    // O3: with typed ISO switched off (the opt-in answer) the first case flips.
    it('reads an ISO date and time', () => {
        for (const text of ['2026-03-05T14:30', '2026-03-05 14:30', '2026-03-05T14:30:59']) {
            expect(parseDateTimeInput(text, today), text).toEqual({
                kind: 'datetime',
                date: '2026-03-05',
                time: '14:30',
            });
        }
        expect(parseDateTimeInput('2026-03-05T14:30', today, { iso: false })).toEqual({
            kind: 'invalid',
        });
    });

    it('reads the date in the given format', () => {
        expect(parseDateTimeInput('03/05/2026 14:30', today, { format: 'MM/DD/YYYY' })).toEqual({
            kind: 'datetime',
            date: '2026-03-05',
            time: '14:30',
        });
        expect(parseDateTimeInput('2026.03.05 7:05', today, { format: 'YYYY.MM.DD' })).toEqual({
            kind: 'datetime',
            date: '2026-03-05',
            time: '07:05',
        });
    });

    it('takes the default time for a date alone', () => {
        expect(parseDateTimeInput('05.03.2026', today, { defaultTime: '18:00' })).toEqual({
            kind: 'datetime',
            date: '2026-03-05',
            time: '18:00',
        });
        expect(parseDateTimeInput('05.03.2026', today, { defaultTime: 'later' })).toEqual({
            kind: 'datetime',
            date: '2026-03-05',
            time: '09:00',
        });
        expect(parseDateTimeInput('2026-03-05', today, { defaultTime: '7:5' })).toEqual({
            kind: 'datetime',
            date: '2026-03-05',
            time: '09:00',
        });
    });
});

describe('the labels a date helper takes', () => {
    // Type-level as well: a helper asks for the keys it reads, so the whole table and a family's
    // own constant both fit, and both give the same text. `tsc` holds the calls.
    it('accepts a complete label table and the date picker family’s own constant alike', () => {
        const whole: UiLabels = mergeUiLabels({});

        expect(datePlaceholderFor('MM/DD/YYYY', whole)).toBe(
            datePlaceholderFor('MM/DD/YYYY', DATE_PICKER_LABELS),
        );
        expect(dateInvalidFor('MM/DD/YYYY', whole)).toBe(
            dateInvalidFor('MM/DD/YYYY', DATE_PICKER_LABELS),
        );
        expect(dateInvalidFor('DD.MM.YYYY', DATE_PICKER_LABELS)).toBe(
            DEFAULT_UI_LABELS.dateInvalid,
        );
    });
});

describe('the labels the date and time placeholder takes', () => {
    // Type-level as well: `tsc` holds that the whole table and the family's constant both fit.
    it('accepts a complete label table and the date and time picker family’s constant alike', () => {
        const whole: UiLabels = mergeUiLabels({});

        expect(dateTimePlaceholderFor('MM/DD/YYYY', whole)).toBe(
            dateTimePlaceholderFor('MM/DD/YYYY', DATE_TIME_PICKER_LABELS),
        );
        expect(dateTimePlaceholderFor('DD.MM.YYYY', DATE_TIME_PICKER_LABELS)).toBe(
            DEFAULT_UI_LABELS.dateTimePlaceholder,
        );
    });
});

describe('the label shapes the date helpers accepted before', () => {
    // Type-level: the three helpers took one shape of eight keys, so a caller wrote a literal
    // with all eight. A narrowed parameter type would turn the keys a helper does not read into
    // excess-property errors; `tsc` holds these calls.
    it('still takes a literal with every key of the eight-key shape', () => {
        expect(
            datePlaceholderFor('MM/DD/YYYY', {
                datePlaceholder: 'DD.MM.YYYY',
                dateTimePlaceholder: 'DD.MM.YYYY HH:MM',
                dateInvalid: 'Not a date',
                dateInvalidFormat: 'Write the date as {format}',
                datePlaceholderDay: 'DD',
                datePlaceholderMonth: 'MM',
                datePlaceholderYear: 'YYYY',
                datePlaceholderTime: 'HH:MM',
            }),
        ).toBe('MM/DD/YYYY');
        expect(
            dateTimePlaceholderFor('MM/DD/YYYY', {
                datePlaceholder: 'DD.MM.YYYY',
                dateTimePlaceholder: 'DD.MM.YYYY HH:MM',
                dateInvalid: 'Not a date',
                dateInvalidFormat: 'Write the date as {format}',
                datePlaceholderDay: 'DD',
                datePlaceholderMonth: 'MM',
                datePlaceholderYear: 'YYYY',
                datePlaceholderTime: 'HH:MM',
            }),
        ).toBe('MM/DD/YYYY HH:MM');
        expect(
            dateInvalidFor('MM/DD/YYYY', {
                datePlaceholder: 'DD.MM.YYYY',
                dateTimePlaceholder: 'DD.MM.YYYY HH:MM',
                dateInvalid: 'Not a date',
                dateInvalidFormat: 'Write the date as {format}',
                datePlaceholderDay: 'DD',
                datePlaceholderMonth: 'MM',
                datePlaceholderYear: 'YYYY',
                datePlaceholderTime: 'HH:MM',
            }),
        ).toBe('Write the date as MM/DD/YYYY');
    });
});
