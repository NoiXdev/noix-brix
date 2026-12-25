import { describe, expect, it } from 'vitest';
import {
    expandRecurrence,
    formatRecurrenceOccurrence,
    parseRecurrence,
    recurrenceExcludes,
    recurrenceWithin,
    type RecurrenceRule,
} from './recurrence';

const BERLIN = 'Europe/Berlin';

const ruleOf = (text: string, start: string): RecurrenceRule => {
    const reading = parseRecurrence(text, { start, timeZone: BERLIN });
    if (reading.kind !== 'rule') throw new Error(`${text} reads as ${reading.kind}`);
    return reading.rule;
};

const datesOf = (
    text: string,
    start: string,
    options: { limit?: number; horizon?: string; exdates?: string[] } = {},
) =>
    expandRecurrence(ruleOf(text, start), { start, timeZone: BERLIN, ...options }).occurrences.map(
        (occurrence) => occurrence.date,
    );

describe('expandRecurrence', () => {
    it('lists a daily rule with an interval', () => {
        expect(datesOf('FREQ=DAILY;INTERVAL=3;COUNT=4', '2027-01-18')).toEqual([
            '2027-01-18',
            '2027-01-21',
            '2027-01-24',
            '2027-01-27',
        ]);
    });

    it('lists a weekly rule on several days, every other week from Monday', () => {
        expect(datesOf('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=5', '2027-01-18')).toEqual([
            '2027-01-18',
            '2027-01-20',
            '2027-02-01',
            '2027-02-03',
            '2027-02-15',
        ]);
    });

    it('counts weeks from the rule own week start', () => {
        // From a Sunday week start, Sunday 24 January opens the start's next week.
        expect(datesOf('FREQ=WEEKLY;INTERVAL=2;BYDAY=SU,MO;WKST=SU;COUNT=3', '2027-01-18')).toEqual(
            ['2027-01-18', '2027-01-31', '2027-02-01'],
        );
        expect(datesOf('FREQ=WEEKLY;INTERVAL=2;BYDAY=SU,MO;COUNT=3', '2027-01-18')).toEqual([
            '2027-01-18',
            '2027-01-24',
            '2027-02-01',
        ]);
    });

    it('counts a start off the pattern as the first date', () => {
        expect(datesOf('FREQ=WEEKLY;BYDAY=WE;COUNT=3', '2027-01-18')).toEqual([
            '2027-01-18',
            '2027-01-20',
            '2027-01-27',
        ]);
    });

    it('fills a day the rule leaves to the start', () => {
        expect(
            expandRecurrence(
                { frequency: 'weekly', interval: 1, end: { kind: 'count', count: 2 } },
                { start: '2027-01-19' },
            ).occurrences.map((occurrence) => occurrence.date),
        ).toEqual(['2027-01-19', '2027-01-26']);
    });

    it('skips the months without the day, never moving it', () => {
        expect(datesOf('FREQ=MONTHLY;BYMONTHDAY=31;COUNT=4', '2027-01-31')).toEqual([
            '2027-01-31',
            '2027-03-31',
            '2027-05-31',
            '2027-07-31',
        ]);
    });

    it('lists the last given weekday and the last working day of a month', () => {
        expect(datesOf('FREQ=MONTHLY;BYDAY=-1FR;COUNT=3', '2027-01-29')).toEqual([
            '2027-01-29',
            '2027-02-26',
            '2027-03-26',
        ]);
        expect(
            datesOf('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1;COUNT=4', '2027-01-29'),
        ).toEqual(['2027-01-29', '2027-02-26', '2027-03-31', '2027-04-30']);
        expect(datesOf('FREQ=MONTHLY;BYDAY=3MO;COUNT=3', '2027-01-18')).toEqual([
            '2027-01-18',
            '2027-02-15',
            '2027-03-15',
        ]);
    });

    it('lists a place the start is not on after the start, which counts as the first', () => {
        // The last Friday, from Tuesday 26 January 2027 (stage 21, R-1 A).
        expect(datesOf('FREQ=MONTHLY;BYDAY=-1FR;COUNT=4', '2027-01-26')).toEqual([
            '2027-01-26',
            '2027-01-29',
            '2027-02-26',
            '2027-03-26',
        ]);
    });

    it('lists the first and the fourth working day across a month that opens on a weekend', () => {
        // May 2027 opens on a Saturday, so its first working day is Monday 3 May; April's fourth
        // is Tuesday 6 April, past the weekend of the 3rd and 4th.
        expect(
            datesOf('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=1;COUNT=3', '2027-04-01'),
        ).toEqual(['2027-04-01', '2027-05-03', '2027-06-01']);
        expect(
            datesOf('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=4;COUNT=3', '2027-04-06'),
        ).toEqual(['2027-04-06', '2027-05-06', '2027-06-04']);
    });

    it('lists the last working day of February in a leap year, on its 29th', () => {
        expect(
            datesOf('FREQ=YEARLY;BYMONTH=2;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1;COUNT=3', '2027-02-26'),
        ).toEqual(['2027-02-26', '2028-02-29', '2029-02-28']);
    });

    it('moves a place at a wall time the clocks skip by the gap', () => {
        // The last Sunday of March 2027 is the 28th, when 02:00 to 03:00 does not exist in Berlin.
        const start = '2027-02-28T02:30';
        const rows = expandRecurrence(ruleOf('FREQ=MONTHLY;BYDAY=-1SU;COUNT=3', start), {
            start,
            timeZone: BERLIN,
        }).occurrences.map((occurrence) => [occurrence.date, occurrence.time, occurrence.instant]);
        expect(rows).toEqual([
            ['2027-02-28', '02:30', '2027-02-28T01:30:00.000Z'],
            ['2027-03-28', '02:30', '2027-03-28T01:30:00.000Z'],
            ['2027-04-25', '02:30', '2027-04-25T00:30:00.000Z'],
        ]);
    });

    it('skips the years without 29 February', () => {
        expect(datesOf('FREQ=YEARLY;COUNT=3', '2028-02-29')).toEqual([
            '2028-02-29',
            '2032-02-29',
            '2036-02-29',
        ]);
    });

    it('lists a yearly rule on a place in a month', () => {
        expect(datesOf('FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA;COUNT=3', '2027-03-27')).toEqual([
            '2027-03-27',
            '2028-03-25',
            '2029-03-31',
        ]);
        expect(datesOf('FREQ=YEARLY;INTERVAL=2;BYMONTH=1;BYDAY=3MO;COUNT=2', '2027-01-18')).toEqual(
            ['2027-01-18', '2029-01-15'],
        );
    });

    it('stops on the last day of an until, which it includes', () => {
        const expansion = expandRecurrence(ruleOf('FREQ=DAILY;UNTIL=20270121', '2027-01-18'), {
            start: '2027-01-18',
        });
        expect(expansion.occurrences.map((occurrence) => occurrence.date)).toEqual([
            '2027-01-18',
            '2027-01-19',
            '2027-01-20',
            '2027-01-21',
        ]);
        expect(expansion.stopped).toBe('end');
    });

    it('reads an until written as the last second of a day in the zone', () => {
        const start = '2027-01-18T18:00';
        expect(datesOf('FREQ=DAILY;UNTIL=20270120T225959Z', start)).toEqual([
            '2027-01-18',
            '2027-01-19',
            '2027-01-20',
        ]);
    });

    it('stops at the moment of a UTC until with a time, for a start with a time', () => {
        // 5 January at 18:00 in Berlin is 17:00Z, after the until's 12:00Z (RFC 5545).
        const start = '2027-01-01T18:00';
        const expansion = expandRecurrence(ruleOf('FREQ=DAILY;UNTIL=20270105T120000Z', start), {
            start,
            timeZone: BERLIN,
        });
        expect(expansion.occurrences.map((occurrence) => occurrence.date)).toEqual([
            '2027-01-01',
            '2027-01-02',
            '2027-01-03',
            '2027-01-04',
        ]);
        expect(expansion.stopped).toBe('end');
        expect(datesOf('FREQ=DAILY;UNTIL=20270105T170000Z', start)).toHaveLength(5);
    });

    it('reads a floating until with a time in the zone', () => {
        const start = '2027-01-01T18:00';
        expect(datesOf('FREQ=DAILY;UNTIL=20270105T080000', start)).toEqual([
            '2027-01-01',
            '2027-01-02',
            '2027-01-03',
            '2027-01-04',
        ]);
        expect(datesOf('FREQ=DAILY;UNTIL=20270105T180000', start)).toHaveLength(5);
        // An instant start against the same floating until, read in Berlin.
        expect(datesOf('FREQ=DAILY;UNTIL=20270105T175959', '2027-01-01T17:00:00Z')).toHaveLength(4);
    });

    it('keeps a until with only a day inclusive of that day, at any time', () => {
        expect(datesOf('FREQ=DAILY;UNTIL=20270105', '2027-01-01T23:30')).toHaveLength(5);
    });

    it('stops at the limit and the horizon, and says why', () => {
        const rule = ruleOf('FREQ=DAILY', '2027-01-18');
        const capped = expandRecurrence(rule, { start: '2027-01-18', limit: 5 });
        expect(capped.occurrences).toHaveLength(5);
        expect(capped.stopped).toBe('limit');
        const near = expandRecurrence(rule, { start: '2027-01-18', horizon: '2027-01-20' });
        expect(near.occurrences.map((occurrence) => occurrence.date)).toEqual([
            '2027-01-18',
            '2027-01-19',
            '2027-01-20',
        ]);
        expect(near.stopped).toBe('horizon');
        expect(expandRecurrence(rule, { start: '2027-01-18' }).occurrences).toHaveLength(100);
    });

    it('says the rule ended when its count meets the limit', () => {
        const expansion = expandRecurrence(ruleOf('FREQ=DAILY;COUNT=3', '2027-01-18'), {
            start: '2027-01-18',
            limit: 3,
        });
        expect(expansion.stopped).toBe('end');
    });

    it('marks the excluded dates and still counts them', () => {
        const expansion = expandRecurrence(ruleOf('FREQ=WEEKLY;BYDAY=TU;COUNT=4', '2027-01-19'), {
            start: '2027-01-19',
            exdates: ['2027-01-26', '20270209', 'not a date'],
        });
        expect(
            expansion.occurrences.map((occurrence) => [occurrence.value, occurrence.excluded]),
        ).toEqual([
            ['2027-01-19', false],
            ['2027-01-26', true],
            ['2027-02-02', false],
            ['2027-02-09', true],
        ]);
    });

    it('reads every form of an excluded date with a time', () => {
        const start = '2027-01-19T18:00';
        const expansion = expandRecurrence(ruleOf('FREQ=WEEKLY;BYDAY=TU;COUNT=5', start), {
            start,
            timeZone: BERLIN,
            exdates: ['2027-01-26T18:00', '2027-02-02T17:00:00Z', '20270209T170000Z', '2027-02-16'],
        });
        expect(expansion.occurrences.map((occurrence) => occurrence.excluded)).toEqual([
            false,
            true,
            true,
            true,
            true,
        ]);
        expect(expansion.occurrences[0]).toEqual({
            date: '2027-01-19',
            time: '18:00',
            instant: '2027-01-19T17:00:00.000Z',
            value: '2027-01-19T18:00',
            excluded: false,
        });
    });

    it('gives an instant start its dates as instants', () => {
        const start = '2027-01-19T17:00:00Z';
        const expansion = expandRecurrence(ruleOf('FREQ=WEEKLY;COUNT=2', start), {
            start,
            timeZone: BERLIN,
            exdates: ['2027-01-26T17:00:00.000Z'],
        });
        expect(
            expansion.occurrences.map((occurrence) => [occurrence.value, occurrence.excluded]),
        ).toEqual([
            ['2027-01-19T17:00:00.000Z', false],
            ['2027-01-26T17:00:00.000Z', true],
        ]);
    });

    it('keeps the wall time across a change of offset', () => {
        const start = '2027-03-22T09:00';
        const expansion = expandRecurrence(ruleOf('FREQ=WEEKLY;COUNT=3', start), {
            start,
            timeZone: BERLIN,
        });
        expect(
            expansion.occurrences.map((occurrence) => [occurrence.time, occurrence.instant]),
        ).toEqual([
            ['09:00', '2027-03-22T08:00:00.000Z'],
            ['09:00', '2027-03-29T07:00:00.000Z'],
            ['09:00', '2027-04-05T07:00:00.000Z'],
        ]);
    });

    it('moves a wall time the clocks skip forward by the gap, keeping its date', () => {
        // Berlin skips 02:00 to 03:00 on Sunday 28 March 2027.
        const start = '2027-03-27T02:30';
        const expansion = expandRecurrence(ruleOf('FREQ=DAILY;COUNT=3', start), {
            start,
            timeZone: BERLIN,
        });
        expect(
            expansion.occurrences.map((occurrence) => [
                occurrence.date,
                occurrence.time,
                occurrence.instant,
            ]),
        ).toEqual([
            ['2027-03-27', '02:30', '2027-03-27T01:30:00.000Z'],
            ['2027-03-28', '02:30', '2027-03-28T01:30:00.000Z'],
            ['2027-03-29', '02:30', '2027-03-29T00:30:00.000Z'],
        ]);
    });

    it('gives a start that cannot be read no dates', () => {
        expect(
            expandRecurrence(
                { frequency: 'daily', interval: 1, end: { kind: 'never' } },
                { start: 'soon' },
            ),
        ).toEqual({ occurrences: [], stopped: 'end' });
    });

    it('gives up on a rule that never falls on a day', () => {
        const expansion = expandRecurrence(
            {
                frequency: 'monthly',
                interval: 12,
                monthly: { kind: 'day', day: 30 },
                end: { kind: 'never' },
            },
            { start: '2027-02-01', limit: 3 },
        );
        expect(expansion.occurrences.map((occurrence) => occurrence.date)).toEqual(['2027-02-01']);
        // Fewer dates than the limit: the scan ran out, which is not the limit.
        expect(expansion.stopped).toBe('scan');
    });
});

describe('formatRecurrenceOccurrence', () => {
    it('names a day, and a day with its time, in the locale', () => {
        expect(formatRecurrenceOccurrence({ date: '2027-01-19' }, { locale: 'en-GB' })).toBe(
            'Tue, 19 Jan 2027',
        );
        expect(
            formatRecurrenceOccurrence({ date: '2027-01-19', time: '18:00' }, { locale: 'en-GB' }),
        ).toBe('Tue, 19 Jan 2027, 18:00');
    });
});

describe('recurrenceWithin', () => {
    const weekly: RecurrenceRule = { frequency: 'weekly', interval: 1, end: { kind: 'never' } };

    it('limits the frequency and the end', () => {
        expect(recurrenceWithin(weekly, { frequencies: ['weekly'], ends: ['never'] })).toBe(true);
        expect(recurrenceWithin(weekly, { frequencies: ['daily'] })).toBe(false);
        expect(
            recurrenceWithin({ ...weekly, end: { kind: 'count', count: 3 } }, { ends: ['never'] }),
        ).toBe(false);
    });

    it('limits nothing with no list or an empty one', () => {
        expect(recurrenceWithin(weekly)).toBe(true);
        expect(recurrenceWithin(weekly, { frequencies: [], ends: [] })).toBe(true);
    });
});

describe('recurrenceExcludes', () => {
    it('names an occurrence by its day, its wall time or its instant', () => {
        const occurrence = {
            date: '2027-01-19',
            time: '18:00',
            instant: '2027-01-19T17:00:00.000Z',
        };
        expect(recurrenceExcludes('2027-01-19', occurrence)).toBe(true);
        expect(recurrenceExcludes('2027-01-19T18:00', occurrence)).toBe(true);
        expect(recurrenceExcludes('20270119T170000Z', occurrence)).toBe(true);
        expect(recurrenceExcludes('2027-01-19T19:00', occurrence)).toBe(false);
        expect(recurrenceExcludes('2027-01-20', occurrence)).toBe(false);
        expect(recurrenceExcludes('2027-01-19T18:00', { date: '2027-01-19' })).toBe(false);
        expect(recurrenceExcludes('nonsense', occurrence)).toBe(false);
    });
});
