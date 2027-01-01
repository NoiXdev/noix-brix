import { describe, expect, it } from 'vitest';
import de from '../catalogues/de.json';
import {
    CRON_FIELD_RANGES,
    CRON_PREVIEW_MAX,
    CRON_SEARCH_YEARS,
    checkCronField,
    cronFieldName,
    cronFromPreset,
    cronPresetOf,
    cronValidity,
    describeCron,
    describeCronError,
    formatCronRun,
    nextCronRuns,
    parseCron,
    type CronError,
    type CronSchedule,
} from './cron';
import { DEFAULT_UI_LABELS, mergeUiLabels, type UiLabels } from '../labels';
import { CRON_FIELD_LABELS } from '../labels/cron-field';

const german = mergeUiLabels(de);

function schedule(text: string): CronSchedule {
    const parsed = parseCron(text);
    if (!parsed.ok) throw new Error(`${text}: ${parsed.error.reason}`);
    return parsed.schedule;
}

function failure(text: string): CronError {
    const parsed = parseCron(text);
    if (parsed.ok) throw new Error(`${text} parsed`);
    return parsed.error;
}

const iso = (dates: Date[]) => dates.map((date) => date.toISOString());

describe('parseCron', () => {
    it('reads the five fields into sorted sets', () => {
        const parsed = parseCron('30 7 * * 1-5');
        expect(parsed.ok).toBe(true);
        if (!parsed.ok) return;
        expect(parsed.normalized).toBe('30 7 * * 1-5');
        expect(parsed.schedule.minutes).toEqual([30]);
        expect(parsed.schedule.hours).toEqual([7]);
        expect(parsed.schedule.days).toHaveLength(31);
        expect(parsed.schedule.months).toHaveLength(12);
        expect(parsed.schedule.weekdays).toEqual([1, 2, 3, 4, 5]);
        expect(parsed.schedule.dayRestricted).toBe(false);
        expect(parsed.schedule.weekdayRestricted).toBe(true);
    });

    it('reads values, lists, ranges and the three step forms', () => {
        expect(schedule('5,10,15 * * * *').minutes).toEqual([5, 10, 15]);
        expect(schedule('10-13 * * * *').minutes).toEqual([10, 11, 12, 13]);
        expect(schedule('*/15 * * * *').minutes).toEqual([0, 15, 30, 45]);
        expect(schedule('10-30/10 * * * *').minutes).toEqual([10, 20, 30]);
        expect(schedule('50/4 * * * *').minutes).toEqual([50, 54, 58]);
        expect(schedule('0 0-6/2,23 * * *').hours).toEqual([0, 2, 4, 6, 23]);
        expect(schedule('1,1,1 * * * *').minutes).toEqual([1]);
    });

    it('takes 0 and 7 for Sunday and month and day names in any case', () => {
        expect(schedule('0 0 * * 7').weekdays).toEqual([0]);
        expect(schedule('0 0 * * 0,7').weekdays).toEqual([0]);
        expect(schedule('0 0 * * 5-7').weekdays).toEqual([0, 5, 6]);
        expect(schedule('0 0 * * mon-FRI').weekdays).toEqual([1, 2, 3, 4, 5]);
        expect(schedule('0 0 * jan,Jul *').months).toEqual([1, 7]);
        expect(schedule('0 0 * * SUN').weekdays).toEqual([0]);
    });

    it('writes names in capitals and single spaces into the normalised form', () => {
        const parsed = parseCron('  0   8 * jan  mon-fri ');
        expect(parsed.ok && parsed.normalized).toBe('0 8 * JAN MON-FRI');
    });

    it('expands the shorthands to their five fields', () => {
        const cases: Record<string, string> = {
            '@yearly': '0 0 1 1 *',
            '@annually': '0 0 1 1 *',
            '@monthly': '0 0 1 * *',
            '@weekly': '0 0 * * 0',
            '@daily': '0 0 * * *',
            '@midnight': '0 0 * * *',
            '@hourly': '0 * * * *',
            '@HOURLY': '0 * * * *',
        };
        for (const [text, normalized] of Object.entries(cases)) {
            const parsed = parseCron(text);
            expect(parsed.ok && parsed.normalized, text).toBe(normalized);
        }
    });

    it('marks a day field restricted unless it starts with a star, as the manual says', () => {
        expect(schedule('0 0 1 * 1').dayRestricted).toBe(true);
        expect(schedule('0 0 */2 * 1').dayRestricted).toBe(false);
        expect(schedule('0 0 * * */2').weekdayRestricted).toBe(false);
    });

    it('reports an empty text', () => {
        expect(failure('')).toEqual({ field: null, position: 0, reason: 'empty', token: '' });
        expect(failure('   ').reason).toBe('empty');
    });

    it('reports the wrong number of fields at the field that is missing or extra', () => {
        expect(failure('* * * *')).toEqual({
            field: null,
            position: 7,
            reason: 'field-count',
            token: '4',
        });
        expect(failure('* * * * * * * *')).toMatchObject({ reason: 'field-count', token: '8' });
    });

    it('reports seconds and a year as unsupported, each with its own reason', () => {
        expect(failure('0 30 7 * * *')).toEqual({
            field: 0,
            position: 0,
            reason: 'unsupported-seconds',
            token: '0',
        });
        expect(failure('0 30 7 * * * 2030')).toEqual({
            field: 6,
            position: 13,
            reason: 'unsupported-year',
            token: '2030',
        });
    });

    it('reports L, W, # and ? as unsupported, with the field and the position', () => {
        expect(failure('0 0 L * *')).toEqual({
            field: 2,
            position: 4,
            reason: 'unsupported-last',
            token: 'L',
        });
        expect(failure('0 0 * * 5L')).toMatchObject({ field: 4, reason: 'unsupported-last' });
        expect(failure('0 0 15W * *')).toMatchObject({
            field: 2,
            position: 4,
            reason: 'unsupported-weekday',
            token: '15W',
        });
        expect(failure('0 0 * * 1#2')).toMatchObject({
            field: 4,
            position: 8,
            reason: 'unsupported-nth',
        });
        expect(failure('0 0 ? * 1')).toMatchObject({ field: 2, reason: 'unsupported-any' });
        expect(failure('0 0 1,LW * *')).toMatchObject({
            field: 2,
            position: 6,
            reason: 'unsupported-last',
        });
    });

    it('reports a shorthand it does not take', () => {
        expect(failure('@reboot')).toMatchObject({ reason: 'unsupported-reboot', field: null });
        expect(failure('@sometimes')).toMatchObject({
            reason: 'unknown-macro',
            token: '@sometimes',
        });
        expect(failure('@daily 5')).toMatchObject({ reason: 'field-count' });
    });

    it('reports a value out of range with the token and its position', () => {
        expect(failure('30 25 * * 1-5')).toEqual({
            field: 1,
            position: 3,
            reason: 'out-of-range',
            token: '25',
        });
        expect(failure('60 * * * *')).toMatchObject({ field: 0, reason: 'out-of-range' });
        expect(failure('0 0 0 * *')).toMatchObject({ field: 2, reason: 'out-of-range' });
        expect(failure('0 0 * 13 *')).toMatchObject({ field: 3, reason: 'out-of-range' });
        expect(failure('0 0 * * 8')).toMatchObject({ field: 4, reason: 'out-of-range' });
        expect(failure('0 1-30 * * *')).toMatchObject({
            field: 1,
            position: 4,
            token: '30',
        });
    });

    it('reports a bad step, a range that runs backwards and an unknown name', () => {
        expect(failure('*/0 * * * *')).toMatchObject({ reason: 'bad-step', token: '0' });
        expect(failure('*/60 * * * *')).toMatchObject({ reason: 'bad-step', position: 2 });
        expect(failure('*/x * * * *')).toMatchObject({ reason: 'bad-step' });
        expect(failure('30-10 * * * *')).toMatchObject({
            reason: 'bad-range',
            token: '30-10',
            position: 0,
        });
        expect(failure('0 0 * * FRI-MON')).toMatchObject({ reason: 'bad-range', field: 4 });
        expect(failure('0 0 * * MONDAY')).toMatchObject({ reason: 'unknown-name', field: 4 });
        expect(failure('0 0 * FOO *')).toMatchObject({ reason: 'unknown-name', field: 3 });
        expect(failure('MON * * * *')).toMatchObject({ reason: 'unknown-name', field: 0 });
    });

    it('reports text it cannot read', () => {
        expect(failure('1,,2 * * * *')).toMatchObject({ reason: 'invalid-value', field: 0 });
        expect(failure('1- * * * *')).toMatchObject({ reason: 'invalid-value' });
        expect(failure('1/2/3 * * * *')).toMatchObject({ reason: 'invalid-value' });
        expect(failure('+1 * * * *')).toMatchObject({ reason: 'invalid-value' });
    });

    it('reports a day no month in the schedule has as a schedule that never runs', () => {
        expect(failure('0 0 31 2 *')).toEqual({
            field: 2,
            position: 4,
            reason: 'never-runs',
            token: '31',
        });
        expect(failure('0 0 31 4,6,9,11 *').reason).toBe('never-runs');
        expect(parseCron('0 0 29 2 *').ok).toBe(true);
        expect(parseCron('0 0 30,31 1-12 *').ok).toBe(true);
        // Both day fields restricted: the day of the week alone can run it.
        expect(parseCron('0 0 31 2 1').ok).toBe(true);
    });
});

describe('checkCronField', () => {
    it('checks one field with positions inside its own text', () => {
        expect(checkCronField(1, '7')).toBeNull();
        expect(checkCronField(1, '25')).toEqual({
            field: 1,
            position: 0,
            reason: 'out-of-range',
            token: '25',
        });
        expect(checkCronField(4, 'MON,XYZ')).toMatchObject({ position: 4, reason: 'unknown-name' });
        expect(checkCronField(0, '')).toMatchObject({ reason: 'empty', field: 0 });
        expect(checkCronField(0, '1 2')).toMatchObject({ reason: 'invalid-value' });
    });
});

describe('nextCronRuns', () => {
    const from = new Date('2026-12-10T12:00:00Z');

    it('finds the next runs after the moment, not at it', () => {
        expect(
            iso(nextCronRuns(schedule('30 7 * * 1-5'), { from, count: 3, timeZone: 'UTC' })),
        ).toEqual([
            '2026-12-11T07:30:00.000Z',
            '2026-12-14T07:30:00.000Z',
            '2026-12-15T07:30:00.000Z',
        ]);
        expect(
            iso(
                nextCronRuns(schedule('0 12 * * *'), {
                    from: new Date('2026-12-10T12:00:00Z'),
                    count: 1,
                    timeZone: 'UTC',
                }),
            ),
        ).toEqual(['2026-12-11T12:00:00.000Z']);
        expect(
            iso(
                nextCronRuns(schedule('* * * * *'), {
                    from: new Date('2026-12-10T12:00:30Z'),
                    count: 2,
                    timeZone: 'UTC',
                }),
            ),
        ).toEqual(['2026-12-10T12:01:00.000Z', '2026-12-10T12:02:00.000Z']);
    });

    it('defaults to five runs and keeps the count within its limits', () => {
        expect(nextCronRuns(schedule('0 * * * *'), { from, timeZone: 'UTC' })).toHaveLength(5);
        expect(nextCronRuns(schedule('0 * * * *'), { from, count: 0, timeZone: 'UTC' })).toEqual(
            [],
        );
        expect(nextCronRuns(schedule('0 * * * *'), { from, count: -3, timeZone: 'UTC' })).toEqual(
            [],
        );
        expect(nextCronRuns(schedule('0 * * * *'), { from: new Date(Number.NaN) })).toEqual([]);
    });

    it('is correct across month lengths and the turn of the year', () => {
        expect(
            iso(nextCronRuns(schedule('0 0 31 * *'), { from, count: 3, timeZone: 'UTC' })),
        ).toEqual([
            '2026-12-31T00:00:00.000Z',
            '2027-01-31T00:00:00.000Z',
            '2027-03-31T00:00:00.000Z',
        ]);
        expect(
            iso(nextCronRuns(schedule('0 9 1 JAN,JUL *'), { from, count: 2, timeZone: 'UTC' })),
        ).toEqual(['2027-01-01T09:00:00.000Z', '2027-07-01T09:00:00.000Z']);
    });

    it('finds 29 February only in a leap year', () => {
        expect(
            iso(nextCronRuns(schedule('0 0 29 2 *'), { from, count: 2, timeZone: 'UTC' })),
        ).toEqual(['2028-02-29T00:00:00.000Z', '2032-02-29T00:00:00.000Z']);
        // 2100 is no leap year: the next after 2096 is 2104, inside the bounded search.
        expect(
            iso(
                nextCronRuns(schedule('0 0 29 2 *'), {
                    from: new Date('2096-03-01T00:00:00Z'),
                    count: 1,
                    timeZone: 'UTC',
                }),
            ),
        ).toEqual(['2104-02-29T00:00:00.000Z']);
    });

    it('runs on either day field when both are restricted, and on both when one is not', () => {
        // The 13th, or any Friday: December 2026 has Friday the 11th, then the 13th, then the 18th.
        expect(
            iso(nextCronRuns(schedule('0 0 13 * 5'), { from, count: 3, timeZone: 'UTC' })),
        ).toEqual([
            '2026-12-11T00:00:00.000Z',
            '2026-12-13T00:00:00.000Z',
            '2026-12-18T00:00:00.000Z',
        ]);
        // `*/2` starts with a star, so the two fields are joined: an odd day that is a Friday.
        expect(
            iso(nextCronRuns(schedule('0 0 */2 * 5'), { from, count: 2, timeZone: 'UTC' })),
        ).toEqual(['2026-12-11T00:00:00.000Z', '2026-12-25T00:00:00.000Z']);
    });

    it('returns nothing for a schedule that cannot run inside the bounded search', () => {
        const never = {
            ...schedule('0 0 30 * *'),
            months: [2],
        };
        expect(nextCronRuns(never, { from, count: 3, timeZone: 'UTC' })).toEqual([]);
        expect(CRON_SEARCH_YEARS).toBe(8);
    });

    it('works in a time zone, by its wall clock', () => {
        expect(
            iso(
                nextCronRuns(schedule('30 7 * * *'), {
                    from,
                    count: 2,
                    timeZone: 'Europe/Berlin',
                }),
            ),
        ).toEqual(['2026-12-11T06:30:00.000Z', '2026-12-12T06:30:00.000Z']);
        expect(
            iso(
                nextCronRuns(schedule('0 9 * * *'), {
                    from,
                    count: 1,
                    timeZone: 'America/New_York',
                }),
            ),
        ).toEqual(['2026-12-10T14:00:00.000Z']);
    });

    it('does not run a time the clocks skip in spring', () => {
        // Berlin goes from 02:00 to 03:00 on 29 March 2026.
        const runs = nextCronRuns(schedule('30 2 * * *'), {
            from: new Date('2026-03-27T12:00:00Z'),
            count: 3,
            timeZone: 'Europe/Berlin',
        });
        expect(iso(runs)).toEqual([
            '2026-03-28T01:30:00.000Z',
            '2026-03-30T00:30:00.000Z',
            '2026-03-31T00:30:00.000Z',
        ]);
    });

    it('runs a time the clocks repeat in autumn once', () => {
        // Berlin goes from 03:00 back to 02:00 on 25 October 2026.
        const runs = nextCronRuns(schedule('30 2 * * *'), {
            from: new Date('2026-10-24T12:00:00Z'),
            count: 2,
            timeZone: 'Europe/Berlin',
        });
        expect(iso(runs)).toEqual(['2026-10-25T00:30:00.000Z', '2026-10-26T01:30:00.000Z']);
        const hourly = nextCronRuns(schedule('0 * * * *'), {
            from: new Date('2026-10-24T23:30:00Z'),
            count: 4,
            timeZone: 'Europe/Berlin',
        });
        // 02:00 (the first one), 03:00, 04:00 and 05:00 on the wall clock: the second 02:00 is
        // the same wall time again, and it already ran.
        expect(iso(hourly)).toEqual([
            '2026-10-25T00:00:00.000Z',
            '2026-10-25T02:00:00.000Z',
            '2026-10-25T03:00:00.000Z',
            '2026-10-25T04:00:00.000Z',
        ]);
    });

    it('does not count a run twice after the clocks go back', () => {
        // From the second 02:15 of the repeated hour: 02:30 already ran in the first one.
        const runs = nextCronRuns(schedule('30 2,3 * * *'), {
            from: new Date('2026-10-25T01:15:00Z'),
            count: 2,
            timeZone: 'Europe/Berlin',
        });
        expect(iso(runs)).toEqual(['2026-10-25T02:30:00.000Z', '2026-10-26T01:30:00.000Z']);
    });

    it('falls back to the environment zone for a zone it does not know', () => {
        const runs = nextCronRuns(schedule('0 0 * * *'), {
            from,
            count: 1,
            timeZone: 'Nowhere/Else',
        });
        expect(runs).toHaveLength(1);
    });
});

describe('describeCron', () => {
    const en = (text: string) => describeCron(schedule(text), { locale: 'en-GB' });
    const deText = (text: string) =>
        describeCron(schedule(text), { locale: 'de-DE', labels: german });

    it('says the common patterns in English', () => {
        expect(en('* * * * *')).toBe('Every minute');
        expect(en('*/15 * * * *')).toBe('Every 15 min');
        expect(en('5 * * * *')).toBe('Every hour at :05');
        expect(en('30 7 * * *')).toBe('Every day at 07:30');
        expect(en('30 7 * * 1-5')).toBe('Monday to Friday at 07:30');
        expect(en('0 18 * * 6,0')).toBe('Saturday and Sunday at 18:00');
        expect(en('0 8 1 * *')).toBe('On day 1 of the month at 08:00');
        expect(en('0 8,12 * * *')).toBe('Every day at 08:00 and 12:00');
        expect(en('*/10 * * * 1-5')).toBe('Monday to Friday, every 10 min');
        expect(en('0 0 1 1,7 *')).toBe('On day 1 of the month at 00:00, in January and July');
        expect(en('0 0 13 * 5')).toBe('On day 13 of the month or Friday at 00:00');
    });

    it('says the same patterns in German, from the German labels', () => {
        expect(deText('30 7 * * 1-5')).toBe('Montag bis Freitag um 07:30');
        expect(deText('* * * * *')).toBe('Jede Minute');
        expect(deText('*/15 * * * *')).toBe('Alle 15 Min.');
        expect(deText('30 7 * * *')).toBe('Täglich um 07:30');
        expect(deText('0 8 1,15 * *')).toBe('Am 1. und 15. des Monats um 08:00');
        expect(deText('0 0 * 1-3 *')).toBe('Täglich um 00:00, im Januar bis März');
    });

    it('reads a schedule it has no pattern for field by field', () => {
        expect(en('*/5 8-17 * * *')).toBe(
            'Minute */5, hour 8-17, day of the month any, month any, day of the week any',
        );
        expect(deText('0 0 */2 * 5')).toMatch(/^Minute 0, Stunde 0, Tag des Monats \*\/2/);
    });

    it('uses the English defaults without labels', () => {
        expect(describeCron(schedule('0 0 * * *'))).toMatch(/^Every day at /);
    });
});

describe('describeCronError', () => {
    it('names the field and the reason', () => {
        expect(describeCronError(failure('30 25 * * 1-5'))).toBe('Hour: 25 is outside 0 to 23.');
        expect(describeCronError(failure('30 25 * * 1-5'), { labels: german })).toBe(
            'Stunde: 25 liegt außerhalb von 0 bis 23.',
        );
    });

    it('has a message for every reason', () => {
        const texts = [
            '',
            '* * *',
            '0 30 7 * * *',
            '0 30 7 * * * 2030',
            '0 0 L * *',
            '0 0 15W * *',
            '0 0 * * 1#2',
            '0 0 ? * *',
            '@reboot',
            '@sometimes',
            '60 * * * *',
            '*/0 * * * *',
            '9-1 * * * *',
            'FOO * * * *',
            '1,, * * * *',
            '0 0 31 2 *',
        ];
        const reasons = new Set<string>();
        for (const text of texts) {
            const error = failure(text);
            reasons.add(error.reason);
            for (const labels of [DEFAULT_UI_LABELS, german]) {
                const message = describeCronError(error, { labels });
                expect(message, `${text}`).not.toMatch(/\{\w+\}/);
                expect(message.length).toBeGreaterThan(5);
            }
        }
        expect(reasons.size).toBe(16);
    });
});

describe('the presets', () => {
    it('recognises each preset from a schedule', () => {
        expect(cronPresetOf(schedule('* * * * *'))).toEqual({ kind: 'minutely' });
        expect(cronPresetOf(schedule('15 * * * *'))).toEqual({ kind: 'hourly', minute: 15 });
        expect(cronPresetOf(schedule('30 7 * * *'))).toEqual({
            kind: 'daily',
            hour: 7,
            minute: 30,
        });
        expect(cronPresetOf(schedule('30 7 * * 1-5'))).toEqual({
            kind: 'weekly',
            weekdays: [1, 2, 3, 4, 5],
            hour: 7,
            minute: 30,
        });
        expect(cronPresetOf(schedule('0 8 15 * *'))).toEqual({
            kind: 'monthly',
            day: 15,
            hour: 8,
            minute: 0,
        });
        expect(cronPresetOf(schedule('@daily'))).toEqual({ kind: 'daily', hour: 0, minute: 0 });
    });

    it('finds no preset for anything else', () => {
        for (const text of [
            '*/5 * * * *',
            '0 8,9 * * *',
            '0 8 1 * 1',
            '0 8 * 1 *',
            '0 8 1,2 * *',
        ]) {
            expect(cronPresetOf(schedule(text)), text).toEqual({ kind: 'custom' });
        }
    });

    it('writes each preset as an expression, and the expression back as the preset', () => {
        expect(cronFromPreset({ kind: 'minutely' })).toBe('* * * * *');
        expect(cronFromPreset({ kind: 'hourly', minute: 5 })).toBe('5 * * * *');
        expect(cronFromPreset({ kind: 'daily', hour: 7, minute: 30 })).toBe('30 7 * * *');
        expect(
            cronFromPreset({ kind: 'weekly', weekdays: [5, 1, 2, 3, 4], hour: 7, minute: 30 }),
        ).toBe('30 7 * * 1-5');
        expect(cronFromPreset({ kind: 'weekly', weekdays: [0, 6], hour: 9, minute: 0 })).toBe(
            '0 9 * * 0,6',
        );
        expect(cronFromPreset({ kind: 'weekly', weekdays: [1, 3, 4, 5], hour: 9, minute: 0 })).toBe(
            '0 9 * * 1,3-5',
        );
        expect(cronFromPreset({ kind: 'monthly', day: 1, hour: 0, minute: 0 })).toBe('0 0 1 * *');
        expect(cronFromPreset({ kind: 'custom', fields: ['1', '2', '3', '4', '5'] })).toBe(
            '1 2 3 4 5',
        );
        const weekly = { kind: 'weekly', weekdays: [1, 3], hour: 6, minute: 45 } as const;
        expect(cronPresetOf(schedule(cronFromPreset(weekly)))).toEqual(weekly);
    });
});

describe('cronValidity', () => {
    it('reports the normalised form or the refusal', () => {
        expect(cronValidity('@daily')).toEqual({ valid: true, normalized: '0 0 * * *' });
        expect(cronValidity('61 * * * *')).toMatchObject({
            valid: false,
            error: { reason: 'out-of-range', field: 0 },
        });
    });
});

describe('the helpers', () => {
    it('states each field range', () => {
        expect(CRON_FIELD_RANGES).toEqual([
            { min: 0, max: 59 },
            { min: 0, max: 23 },
            { min: 1, max: 31 },
            { min: 1, max: 12 },
            { min: 0, max: 7 },
        ]);
        expect(CRON_PREVIEW_MAX).toBe(20);
    });

    it('formats a run in a zone and a locale', () => {
        expect(
            formatCronRun(new Date('2026-12-11T06:30:00Z'), {
                locale: 'de-DE',
                timeZone: 'Europe/Berlin',
            }),
        ).toBe('Fr., 11.12., 07:30');
        expect(
            formatCronRun(new Date('2026-12-11T06:30:00Z'), {
                locale: 'no-such-locale-x',
                timeZone: 'UTC',
            }),
        ).toMatch(/06:30|6:30/);
    });

    it('names the year of a run that falls in another year than the moment it counts from', () => {
        const from = new Date('2026-12-10T12:00:00Z');
        const berlin = { timeZone: 'Europe/Berlin', from };
        // A run in the reference year reads exactly as it does without a reference.
        expect(
            formatCronRun(new Date('2026-12-11T06:30:00Z'), { ...berlin, locale: 'de-DE' }),
        ).toBe('Fr., 11.12., 07:30');
        expect(
            formatCronRun(new Date('2027-03-27T01:30:00Z'), { ...berlin, locale: 'de-DE' }),
        ).toBe('Sa., 27.03.2027, 02:30');
        expect(
            formatCronRun(new Date('2028-03-27T00:30:00Z'), { ...berlin, locale: 'en-GB' }),
        ).toBe('Mon, 27/03/2028, 02:30');
        expect(
            formatCronRun(new Date('2026-12-11T06:30:00Z'), { ...berlin, locale: 'en-GB' }),
        ).toBe('Fri 11/12, 07:30');
    });

    it('reads both years in the zone: a New Year run in Berlin is next year there', () => {
        // 23:30 UTC on 31 December is 00:30 on 1 January in Berlin, and the reference, 23:00
        // UTC on 31 December, is already 1 January there too: the same year, so no year.
        expect(
            formatCronRun(new Date('2026-12-31T23:30:00Z'), {
                locale: 'en-GB',
                timeZone: 'Europe/Berlin',
                from: new Date('2026-12-31T23:00:00Z'),
            }),
        ).toBe('Fri 01/01, 00:30');
        // From noon on 31 December in Berlin, the same run is in the next year.
        expect(
            formatCronRun(new Date('2026-12-31T23:30:00Z'), {
                locale: 'en-GB',
                timeZone: 'Europe/Berlin',
                from: new Date('2026-12-31T11:00:00Z'),
            }),
        ).toBe('Fri, 01/01/2027, 00:30');
    });

    it('never names the year without a reference', () => {
        expect(
            formatCronRun(new Date('2031-05-05T08:00:00Z'), { locale: 'en-GB', timeZone: 'UTC' }),
        ).toBe('Mon 05/05, 08:00');
    });
});

describe('the labels the cron helpers take', () => {
    // Type-level as well: each helper asks for the keys it reads, so the whole table and the
    // family's own constant both fit, and both give the same text. `tsc` holds the calls.
    it('accepts a complete label table and the cron field family’s constant alike', () => {
        const whole: UiLabels = mergeUiLabels({});
        const schedule = parseCron('30 6 * * 1-5');
        const error = parseCron('61 * * * *');
        if (!schedule.ok || error.ok) throw new Error('the fixtures read as expected');

        expect(describeCron(schedule.schedule, { locale: 'en', labels: whole })).toBe(
            describeCron(schedule.schedule, { locale: 'en', labels: CRON_FIELD_LABELS }),
        );
        expect(describeCron(schedule.schedule, { locale: 'en' })).toBe(
            describeCron(schedule.schedule, { locale: 'en', labels: whole }),
        );
        expect(describeCronError(error.error, { labels: whole })).toBe(
            describeCronError(error.error),
        );
        expect(cronFieldName(4, whole)).toBe(cronFieldName(4));
        expect(cronFieldName(4, CRON_FIELD_LABELS)).toBe(DEFAULT_UI_LABELS.cronFieldDayOfWeek);
    });
});

describe('the label shapes the cron helpers accepted before', () => {
    // Type-level: the helpers took the whole label table, so a caller could hand them a literal
    // built from it with any key of the contract written out. A narrowed parameter type would
    // turn that literal's extra key into an excess-property error; `tsc` holds these calls.
    it('still takes a literal of the whole table with an overridden key of another family', () => {
        const schedule = parseCron('30 6 * * 1-5');
        const error = parseCron('61 * * * *');
        if (!schedule.ok || error.ok) throw new Error('the fixtures read as expected');

        expect(
            describeCron(schedule.schedule, {
                locale: 'en',
                labels: { ...DEFAULT_UI_LABELS, tableLoading: 'Loading rows' },
            }),
        ).toBe(describeCron(schedule.schedule, { locale: 'en' }));
        expect(
            describeCronError(error.error, {
                labels: { ...DEFAULT_UI_LABELS, tableLoading: 'Loading rows' },
            }),
        ).toBe(describeCronError(error.error));
        expect(cronFieldName(1, { ...DEFAULT_UI_LABELS, tableLoading: 'Loading rows' })).toBe(
            cronFieldName(1),
        );
    });
});

describe('a `?` in the day fields', () => {
    const read = (text: string): CronSchedule => {
        const parsed = parseCron(text, { allowAny: true });
        if (!parsed.ok) throw new Error(`${text}: ${parsed.error.reason}`);
        return parsed.schedule;
    };

    it('is refused unless it is allowed', () => {
        for (const text of ['0 0 ? * 1', '0 0 1 * ?']) {
            expect(failure(text)).toMatchObject({ reason: 'unsupported-any', token: '?' });
            expect(parseCron(text, { allowAny: false }).ok).toBe(false);
            expect(cronValidity(text).valid).toBe(false);
        }
        expect(checkCronField(2, '?')).toMatchObject({ reason: 'unsupported-any' });
    });

    it('reads as a star that restricts nothing, and is kept as written', () => {
        const parsed = parseCron(' 0  7 ? * mon-fri ', { allowAny: true });
        expect(parsed.ok && parsed.normalized).toBe('0 7 ? * MON-FRI');
        const monday = read('0 0 ? * 1');
        expect(monday).toMatchObject({ dayRestricted: false, weekdayRestricted: true });
        expect(monday.days).toEqual(read('0 0 * * 1').days);
        const first = read('0 0 1 * ?');
        expect(first).toMatchObject({ dayRestricted: true, weekdayRestricted: false });
        expect(first.weekdays).toEqual([0, 1, 2, 3, 4, 5, 6]);
        expect(cronValidity('0 0 1 * ?', { allowAny: true })).toEqual({
            valid: true,
            normalized: '0 0 1 * ?',
        });
    });

    // A restricted `?` would take the "or" rule and run on every day.
    it('runs and is described as the star does', () => {
        const from = new Date('2026-12-10T12:00:00Z');
        for (const [any, star] of [
            ['0 0 ? * 1', '0 0 * * 1'],
            ['0 0 1 * ?', '0 0 1 * *'],
            ['30 7 ? * ?', '30 7 * * *'],
        ] as const) {
            const runs = (schedule: CronSchedule) =>
                iso(nextCronRuns(schedule, { from, timeZone: 'UTC' }));
            expect(runs(read(any))).toEqual(runs(read(star)));
            expect(describeCron(read(any), { locale: 'en-GB' })).toBe(
                describeCron(read(star), { locale: 'en-GB' }),
            );
            expect(cronPresetOf(read(any))).toEqual(cronPresetOf(read(star)));
        }
        // Field by field too, where the text of a field is shown.
        expect(describeCron(read('*/7 3-5 ? 2 1'), { locale: 'en-GB' })).toBe(
            describeCron(read('*/7 3-5 * 2 1'), { locale: 'en-GB' }),
        );
    });

    it('is refused in the other fields, in a list and with a step even so', () => {
        for (const [text, field] of [
            ['? 0 * * *', 0],
            ['0 ? * * *', 1],
            ['0 0 * ? *', 3],
            ['0 0 ?/2 * *', 2],
            ['0 0 1,? * *', 2],
            ['0 0 * * ?#2', 4],
        ] as const) {
            const parsed = parseCron(text, { allowAny: true });
            expect(parsed.ok ? null : parsed.error.field).toBe(field);
        }
        expect(checkCronField(4, ' ? ', { allowAny: true })).toBeNull();
        expect(checkCronField(3, '?', { allowAny: true })).toMatchObject({
            reason: 'unsupported-any',
        });
    });

    it('still finds a day no month has', () => {
        const parsed = parseCron('0 0 31 2 ?', { allowAny: true });
        expect(parsed.ok ? null : parsed.error.reason).toBe('never-runs');
    });

    it('stays where a preset writes a star over it', () => {
        const like = ['0', '7', '?', '*', '1-5'];
        const at = { hour: 8, minute: 0 };
        expect(cronFromPreset({ kind: 'weekly', weekdays: [1], ...at }, { like })).toBe(
            '0 8 ? * 1',
        );
        expect(cronFromPreset({ kind: 'monthly', day: 3, ...at }, { like })).toBe('0 8 3 * *');
        expect(cronFromPreset({ kind: 'daily', ...at })).toBe('0 8 * * *');
    });
});
