import { describe, expect, it } from 'vitest';
import de from '../catalogues/de.json';
import fr from '../catalogues/fr.json';
import nl from '../catalogues/nl.json';
import pl from '../catalogues/pl.json';
import ro from '../catalogues/ro.json';
import { RECURRENCE_FIELD_LABELS } from '../labels/recurrence-field';
import {
    RECURRENCE_COUNT_MAX,
    RECURRENCE_INTERVAL_MAX,
    describeRecurrence,
    followStart,
    formatRecurrence,
    formatRecurrenceDate,
    parseRecurrence,
    recurrenceOffStart,
    recurrencePresets,
    recurrenceStartChoices,
    recurrenceStartDate,
    recurrenceWeekdayName,
    type RecurrenceRule,
} from './recurrence';

// The bicycle workshop's bench clean starts on Monday 18 January 2027, the third Monday of its
// month and not in its last week.
const START = '2027-01-18';
// Friday 29 January 2027: the fifth Friday, so the last, and the month's last working day.
const LAST_FRIDAY = '2027-01-29';

const ruleOf = (text: string, start = START): RecurrenceRule => {
    const reading = parseRecurrence(text, { start });
    if (reading.kind !== 'rule') throw new Error(`${text} reads as ${reading.kind}`);
    return reading.rule;
};

describe('parseRecurrence', () => {
    it('reads an empty text as no repeat', () => {
        expect(parseRecurrence('')).toEqual({ kind: 'none' });
        expect(parseRecurrence('   ')).toEqual({ kind: 'none' });
    });

    it('reads a weekly rule with an interval, days and a last date', () => {
        expect(ruleOf('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270630')).toEqual({
            frequency: 'weekly',
            interval: 2,
            weekdays: [1, 3],
            end: { kind: 'until', date: '2027-06-30' },
        });
    });

    it('reads every monthly form the start allows', () => {
        expect(ruleOf('FREQ=MONTHLY;BYDAY=3MO;COUNT=6').monthly).toEqual({
            kind: 'position',
            position: 3,
            weekday: 1,
        });
        expect(ruleOf('FREQ=MONTHLY;INTERVAL=5;BYMONTHDAY=18').monthly).toEqual({
            kind: 'day',
            day: 18,
        });
        expect(ruleOf('FREQ=MONTHLY;BYDAY=-1FR', LAST_FRIDAY).monthly).toEqual({
            kind: 'position',
            position: -1,
            weekday: 5,
        });
        expect(
            ruleOf('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1', LAST_FRIDAY).monthly,
        ).toEqual({ kind: 'position', position: -1, weekday: 'workday' });
    });

    it('reads the working days in any order, since a weekday list has none', () => {
        for (const text of [
            'FREQ=MONTHLY;BYSETPOS=-1;BYDAY=FR,TH,WE,TU,MO',
            'FREQ=MONTHLY;BYDAY=WE,MO,FR,TU,TH;BYSETPOS=-1',
        ]) {
            expect(ruleOf(text, LAST_FRIDAY).monthly).toEqual({
                kind: 'position',
                position: -1,
                weekday: 'workday',
            });
        }
        for (const text of [
            'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH;BYSETPOS=-1',
            'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR,FR;BYSETPOS=-1',
            'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,SA;BYSETPOS=-1',
        ]) {
            expect(parseRecurrence(text, { start: LAST_FRIDAY }).kind).toBe('kept');
        }
    });

    it("reads any weekday's place and the working day's at any place, whatever the start", () => {
        // START is the third Monday: none of these is one of its own choices.
        expect(ruleOf('FREQ=MONTHLY;BYDAY=-1FR').monthly).toEqual({
            kind: 'position',
            position: -1,
            weekday: 5,
        });
        expect(ruleOf('FREQ=MONTHLY;BYDAY=2MO').monthly).toEqual({
            kind: 'position',
            position: 2,
            weekday: 1,
        });
        for (const [setPos, position] of [
            ['1', 1],
            ['+2', 2],
            ['4', 4],
            ['-1', -1],
        ] as const) {
            expect(ruleOf(`FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=${setPos}`).monthly).toEqual({
                kind: 'position',
                position,
                weekday: 'workday',
            });
        }
        expect(ruleOf('FREQ=YEARLY;BYMONTH=11;BYDAY=4TH').yearly).toEqual({
            month: 11,
            position: 4,
            weekday: 4,
        });
    });

    it('reads a leading RRULE: and names in any case', () => {
        expect(ruleOf('RRULE:freq=weekly;byday=mo')).toEqual(ruleOf('FREQ=WEEKLY;BYDAY=MO'));
    });

    it('fills a day the rule leaves to the start, and fills nothing without a start', () => {
        expect(ruleOf('FREQ=WEEKLY').weekdays).toEqual([1]);
        expect(ruleOf('FREQ=MONTHLY').monthly).toEqual({ kind: 'day', day: 18 });
        expect(ruleOf('FREQ=YEARLY')).toEqual({
            frequency: 'yearly',
            interval: 1,
            end: { kind: 'never' },
        });
        const bare = parseRecurrence('FREQ=WEEKLY');
        expect(bare.kind === 'rule' && bare.rule.weekdays).toBe(undefined);
    });

    it('reads a count and a week start', () => {
        expect(ruleOf('FREQ=DAILY;INTERVAL=22;COUNT=22')).toEqual({
            frequency: 'daily',
            interval: 22,
            end: { kind: 'count', count: 22 },
        });
        expect(ruleOf('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;WKST=SU').weekStart).toBe(0);
    });

    it('reads a UTC last date as its day in the zone', () => {
        const reading = parseRecurrence('FREQ=DAILY;UNTIL=20270630T215959Z', {
            start: '2027-01-18T09:00',
            timeZone: 'Europe/Berlin',
        });
        expect(reading.kind === 'rule' && reading.rule.end).toEqual({
            kind: 'until',
            date: '2027-06-30',
            at: '2027-06-30T21:59:59Z',
        });
    });

    it('keeps the time of a floating last date, and none of a last day', () => {
        const end = (text: string) => {
            const reading = parseRecurrence(text, { start: '2027-01-18T09:00' });
            return reading.kind === 'rule' && reading.rule.end;
        };
        expect(end('FREQ=DAILY;UNTIL=20270105T080000')).toEqual({
            kind: 'until',
            date: '2027-01-05',
            at: '2027-01-05T08:00:00',
        });
        expect(end('FREQ=DAILY;UNTIL=20270105')).toEqual({ kind: 'until', date: '2027-01-05' });
    });

    it.each([
        'FREQ=HOURLY',
        'FREQ=MINUTELY;INTERVAL=15',
        'FREQ=DAILY;BYHOUR=9',
        'FREQ=DAILY;BYMINUTE=30',
        'FREQ=DAILY;BYSECOND=1',
        'FREQ=YEARLY;BYYEARDAY=100',
        'FREQ=YEARLY;BYWEEKNO=3',
        'FREQ=YEARLY;BYMONTH=1;BYMONTHDAY=18',
        'FREQ=MONTHLY;BYMONTHDAY=1,15',
        'FREQ=MONTHLY;BYMONTHDAY=-1',
        'FREQ=MONTHLY;BYDAY=5MO',
        'FREQ=MONTHLY;BYDAY=MO;BYSETPOS=2',
        'FREQ=MONTHLY;BYMONTHDAY=20',
        'FREQ=MONTHLY;BYDAY=1MO,3MO',
        'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=5',
        'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-2',
        'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=1,3',
        'FREQ=WEEKLY;X-WORKSHOP=1',
        'FREQ=DAILY;COUNT=3;UNTIL=20270630',
        'FREQ=DAILY;INTERVAL=0',
        'FREQ=DAILY;INTERVAL=100',
        'FREQ=DAILY;COUNT=1000',
        'FREQ=DAILY;COUNT=0',
        'FREQ=WEEKLY;BYDAY=MO,MO',
        'FREQ=DAILY;BYDAY=MO',
        'FREQ=DAILY;FREQ=DAILY',
        'FREQ=DAILY;UNTIL=20270231',
        'every Monday',
        'FREQ=',
    ])('keeps %s as given', (text) => {
        expect(parseRecurrence(text, { start: START })).toEqual({ kind: 'kept', text });
    });

    it('keeps the original text, spaces and case included', () => {
        expect(parseRecurrence(' freq=hourly ', { start: START })).toEqual({
            kind: 'kept',
            text: ' freq=hourly ',
        });
    });

    it('holds its limits', () => {
        expect(RECURRENCE_INTERVAL_MAX).toBe(99);
        expect(RECURRENCE_COUNT_MAX).toBe(999);
        expect(ruleOf('FREQ=DAILY;INTERVAL=99;COUNT=999').interval).toBe(99);
    });
});

describe('formatRecurrence', () => {
    it('writes the parts in a fixed order, the interval only over 1', () => {
        expect(
            formatRecurrence(
                {
                    frequency: 'weekly',
                    interval: 2,
                    weekdays: [3, 1],
                    end: { kind: 'until', date: '2027-06-30' },
                },
                { start: START },
            ),
        ).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270630');
        expect(formatRecurrence({ frequency: 'daily', interval: 1, end: { kind: 'never' } })).toBe(
            'FREQ=DAILY',
        );
    });

    it('writes Sunday last, in the week order Monday first', () => {
        expect(
            formatRecurrence({
                frequency: 'weekly',
                interval: 1,
                weekdays: [0, 6],
                end: { kind: 'count', count: 5 },
            }),
        ).toBe('FREQ=WEEKLY;BYDAY=SA,SU;COUNT=5');
    });

    it('writes every monthly form', () => {
        const monthly = (rule: RecurrenceRule['monthly']) =>
            formatRecurrence({
                frequency: 'monthly',
                interval: 1,
                monthly: rule,
                end: { kind: 'never' },
            });
        expect(monthly({ kind: 'day', day: 18 })).toBe('FREQ=MONTHLY;BYMONTHDAY=18');
        expect(monthly({ kind: 'position', position: 3, weekday: 1 })).toBe(
            'FREQ=MONTHLY;BYDAY=3MO',
        );
        expect(monthly({ kind: 'position', position: -1, weekday: 3 })).toBe(
            'FREQ=MONTHLY;BYDAY=-1WE',
        );
        expect(monthly({ kind: 'position', position: -1, weekday: 'workday' })).toBe(
            'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1',
        );
    });

    it("writes the working day's place as its BYSETPOS", () => {
        const rule: RecurrenceRule = {
            frequency: 'monthly',
            interval: 1,
            monthly: { kind: 'position', position: 2, weekday: 'workday' },
            end: { kind: 'never' },
        };
        expect(formatRecurrence(rule)).toBe('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=2');
        expect(
            formatRecurrence({
                frequency: 'yearly',
                interval: 1,
                yearly: { month: 11, position: 1, weekday: 'workday' },
                end: { kind: 'never' },
            }),
        ).toBe('FREQ=YEARLY;BYMONTH=11;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=1');
    });

    it('writes a week start only where it changes which weeks are hit', () => {
        const weekly = (weekdays: (0 | 1 | 2 | 3 | 4 | 5 | 6)[], interval: number) =>
            formatRecurrence(
                { frequency: 'weekly', interval, weekdays, end: { kind: 'never' } },
                { weekStart: 0 },
            );
        expect(weekly([1, 3], 2)).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;WKST=SU');
        expect(weekly([1], 2)).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO');
        expect(weekly([1, 3], 1)).toBe('FREQ=WEEKLY;BYDAY=MO,WE');
        expect(
            formatRecurrence(
                { frequency: 'weekly', interval: 2, weekdays: [1, 3], end: { kind: 'never' } },
                { weekStart: 1 },
            ),
        ).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE');
    });

    it('writes a week start the rule was read with back as it was', () => {
        expect(formatRecurrence(ruleOf('FREQ=WEEKLY;BYDAY=MO;WKST=SU'))).toBe(
            'FREQ=WEEKLY;BYDAY=MO;WKST=SU',
        );
    });

    it('writes the last date as the last second of the day in the zone for a start with a time', () => {
        const rule: RecurrenceRule = {
            frequency: 'daily',
            interval: 1,
            end: { kind: 'until', date: '2027-06-30' },
        };
        // Summer time in Berlin: 23:59:59 there is 21:59:59 UTC.
        expect(
            formatRecurrence(rule, { start: '2027-01-18T09:00', timeZone: 'Europe/Berlin' }),
        ).toBe('FREQ=DAILY;UNTIL=20270630T215959Z');
        // Winter time: 22:59:59 UTC.
        expect(
            formatRecurrence(
                { ...rule, end: { kind: 'until', date: '2027-01-30' } },
                { start: '2027-01-18T09:00', timeZone: 'Europe/Berlin' },
            ),
        ).toBe('FREQ=DAILY;UNTIL=20270130T225959Z');
        // The night the clocks go forward (28 March 2027) and the one they go back (31 October).
        expect(
            formatRecurrence(
                { ...rule, end: { kind: 'until', date: '2027-03-27' } },
                { start: '2027-01-18T09:00', timeZone: 'Europe/Berlin' },
            ),
        ).toBe('FREQ=DAILY;UNTIL=20270327T225959Z');
        expect(
            formatRecurrence(
                { ...rule, end: { kind: 'until', date: '2027-10-31' } },
                { start: '2027-01-18T09:00', timeZone: 'Europe/Berlin' },
            ),
        ).toBe('FREQ=DAILY;UNTIL=20271031T225959Z');
        expect(formatRecurrence(rule, { start: START })).toBe('FREQ=DAILY;UNTIL=20270630');
    });

    it.each([
        'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270630',
        'FREQ=WEEKLY;BYDAY=MO',
        'FREQ=MONTHLY;BYDAY=3MO;COUNT=6',
        'FREQ=MONTHLY;INTERVAL=5;BYMONTHDAY=18',
        'FREQ=YEARLY;INTERVAL=22;COUNT=1',
        'FREQ=DAILY;INTERVAL=22;COUNT=22',
        'FREQ=WEEKLY;INTERVAL=5;BYDAY=SA,SU;COUNT=5',
    ])('writes %s back as it was read', (text) => {
        expect(formatRecurrence(ruleOf(text), { start: START })).toBe(text);
    });
});

describe('describeRecurrence', () => {
    const rows: [string, string, string, string, string?][] = [
        [
            'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270630',
            'Weekly (every 2) on Monday and Wednesday, until 30 June 2027',
            'Jede 2. Woche am Montag und Mittwoch, bis 30. Juni 2027',
            'Co 2 tyg., dni: poniedziałek i środa, do 30 czerwca 2027',
        ],
        [
            'FREQ=WEEKLY;BYDAY=MO',
            'Every week on Monday',
            'Jede Woche am Montag',
            'Co tydzień, dni: poniedziałek',
        ],
        [
            'FREQ=MONTHLY;BYDAY=3MO;COUNT=6',
            'Every month on the third Monday, 6×',
            'Jeden Monat am dritten Montag, 6-mal',
            'Co miesiąc, dzień: 3. poniedziałek miesiąca, liczba powtórzeń: 6',
        ],
        [
            'FREQ=MONTHLY;BYDAY=-1WE',
            'Every month on the last Wednesday',
            'Jeden Monat am letzten Mittwoch',
            'Co miesiąc, dzień: ost. środa miesiąca',
        ],
        [
            'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1',
            'Every month on the last weekday',
            'Jeden Monat am letzten Werktag',
            'Co miesiąc, dzień: ost. dzień roboczy miesiąca',
        ],
        [
            'FREQ=MONTHLY;INTERVAL=5;BYMONTHDAY=18',
            'Monthly (every 5) on day 18',
            'Jeden 5. Monat am 18.',
            'Co 5 mies., dzień miesiąca: 18',
        ],
        [
            'FREQ=YEARLY;INTERVAL=22;COUNT=1',
            'Yearly (every 22) on 18 January, once',
            'Jedes 22. Jahr am 18. Januar, einmal',
            'Co 22. rok, 18 stycznia, jeden raz',
        ],
        [
            'FREQ=DAILY;INTERVAL=22;COUNT=22',
            'Daily (every 22), 22×',
            'Jeden 22. Tag, 22-mal',
            'Co 22. dzień, liczba powtórzeń: 22',
        ],
        [
            'FREQ=WEEKLY;INTERVAL=5;BYDAY=SA,SU;COUNT=5',
            'Weekly (every 5) on Saturday and Sunday, 5×',
            'Jede 5. Woche am Samstag und Sonntag, 5-mal',
            'Co 5 tyg., dni: sobota i niedziela, liczba powtórzeń: 5',
        ],
    ];

    it.each(rows)('describes %s in English, German and Polish', (text, en, german, polish) => {
        // The two rules on the last weekday and the last Wednesday are read without a start: they
        // are not the start's, so with one they would be kept.
        const reading = parseRecurrence(text, text.includes('-1') ? {} : { start: START });
        if (reading.kind !== 'rule') throw new Error(text);
        const options = { start: START };
        expect(describeRecurrence(reading.rule, { ...options, locale: 'en-GB' })).toBe(en);
        expect(describeRecurrence(reading.rule, { ...options, locale: 'de-DE', labels: de })).toBe(
            german,
        );
        expect(describeRecurrence(reading.rule, { ...options, locale: 'pl-PL', labels: pl })).toBe(
            polish,
        );
    });

    it('reads right at 1 when a caller reaches the count keys with it', () => {
        expect(
            [RECURRENCE_FIELD_LABELS, de, pl, fr, nl, ro].map((labels) =>
                [labels.recurrenceEveryDays, labels.recurrenceTimes]
                    .join(' | ')
                    .replaceAll('{count}', '1'),
            ),
        ).toEqual([
            'Daily (every 1) | {rule}, 1×',
            'Jeden 1. Tag | {rule}, 1-mal',
            'Co 1. dzień | {rule}, liczba powtórzeń: 1',
            'Quotidien (intervalle\u202f: 1) | {rule}, 1 fois',
            'Dagelijks (interval: 1) | {rule}, 1 keer',
            'Zilnic (interval: 1) | {rule}, repetări: 1',
        ]);
    });

    it('describes rules in French, where every weekday and a working day are masculine', () => {
        const describe = (text: string) => {
            const reading = parseRecurrence(text, text.includes('-1') ? {} : { start: START });
            if (reading.kind !== 'rule') throw new Error(text);
            return describeRecurrence(reading.rule, { start: START, locale: 'fr-FR', labels: fr });
        };
        expect(describe('FREQ=MONTHLY;BYDAY=3MO;COUNT=6')).toBe(
            'Tous les mois, le troisième lundi, 6 fois',
        );
        expect(describe('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1')).toBe(
            'Tous les mois, le dernier jour ouvré',
        );
        expect(describe('FREQ=MONTHLY;INTERVAL=5;BYMONTHDAY=18')).toBe(
            'Mensuel (intervalle\u202f: 5), jour du mois\u202f: 18',
        );
        expect(describe('FREQ=YEARLY;INTERVAL=22;COUNT=1')).toBe(
            'Annuel (intervalle\u202f: 22), le 18 janvier, une seule fois',
        );
    });

    it('describes rules in Dutch', () => {
        const describe = (text: string) => {
            const reading = parseRecurrence(text, text.includes('-1') ? {} : { start: START });
            if (reading.kind !== 'rule') throw new Error(text);
            return describeRecurrence(reading.rule, { start: START, locale: 'nl-NL', labels: nl });
        };
        expect(describe('FREQ=MONTHLY;BYDAY=3MO;COUNT=6')).toBe(
            'Elke maand op de derde maandag, 6 keer',
        );
        expect(describe('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1')).toBe(
            'Elke maand op de laatste werkdag',
        );
        expect(describe('FREQ=MONTHLY;INTERVAL=5;BYMONTHDAY=18')).toBe(
            'Maandelijks (interval: 5), dag van de maand: 18',
        );
        expect(describe('FREQ=YEARLY;INTERVAL=22;COUNT=1')).toBe(
            'Jaarlijks (interval: 22) op 18 januari, één keer',
        );
    });

    it('describes rules in Romanian, where every weekday and a working day are feminine', () => {
        const describe = (text: string) => {
            const reading = parseRecurrence(text, text.includes('-1') ? {} : { start: START });
            if (reading.kind !== 'rule') throw new Error(text);
            return describeRecurrence(reading.rule, { start: START, locale: 'ro-RO', labels: ro });
        };
        expect(describe('FREQ=MONTHLY;BYDAY=3MO;COUNT=6')).toBe(
            'În fiecare lună, în a treia luni, repetări: 6',
        );
        expect(describe('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1')).toBe(
            'În fiecare lună, în ultima zi lucrătoare',
        );
        expect(describe('FREQ=MONTHLY;INTERVAL=5;BYMONTHDAY=18')).toBe(
            'Lunar (interval: 5), ziua lunii: 18',
        );
        expect(describe('FREQ=YEARLY;INTERVAL=22;COUNT=1')).toBe(
            'Anual (interval: 22), pe 18 ianuarie, o singură dată',
        );
        expect(describe('FREQ=WEEKLY;BYDAY=SU,WE,MO')).toBe(
            'În fiecare săptămână, în zilele: luni, miercuri și duminică',
        );
    });

    it("lists a weekly rule's days from the week's start, never in the rule's order", () => {
        const rule = ruleOf('FREQ=WEEKLY;BYDAY=SU,WE,MO');
        expect(describeRecurrence(rule, { locale: 'en-GB' })).toBe(
            'Every week on Monday, Wednesday and Sunday',
        );
        expect(describeRecurrence(rule, { locale: 'en-GB', weekStart: 0 })).toBe(
            'Every week on Sunday, Monday and Wednesday',
        );
    });

    it('names the start for a rule that leaves its day to it', () => {
        const reading = parseRecurrence('FREQ=WEEKLY');
        if (reading.kind !== 'rule') throw new Error('kept');
        expect(describeRecurrence(reading.rule, { start: START, locale: 'en-GB' })).toBe(
            'Every week on Monday',
        );
        expect(describeRecurrence(reading.rule, { locale: 'en-GB' })).toBe('Every week');
    });

    it('describes in English by default', () => {
        expect(describeRecurrence(ruleOf('FREQ=DAILY'), { locale: 'en-GB' })).toBe('Every day');
    });
});

describe('the start', () => {
    it('lists the presets that follow from the start', () => {
        expect(recurrencePresets(START)).toEqual([
            { id: 'none', text: '' },
            { id: 'daily', text: 'FREQ=DAILY' },
            { id: 'weekly', text: 'FREQ=WEEKLY;BYDAY=MO' },
            { id: 'monthly', text: 'FREQ=MONTHLY;BYDAY=3MO' },
            { id: 'yearly', text: 'FREQ=YEARLY' },
        ]);
        expect(recurrencePresets(LAST_FRIDAY)[3]).toEqual({
            id: 'monthly',
            text: 'FREQ=MONTHLY;BYDAY=-1FR',
        });
        expect(recurrencePresets('soon')).toEqual([{ id: 'none', text: '' }]);
    });

    it("gives the monthly choices of the start's day", () => {
        expect(recurrenceStartChoices(START)).toEqual([
            { kind: 'day', day: 18 },
            { kind: 'position', position: 3, weekday: 1 },
        ]);
        expect(recurrenceStartChoices(LAST_FRIDAY)).toEqual([
            { kind: 'day', day: 29 },
            { kind: 'position', position: -1, weekday: 5 },
            { kind: 'position', position: -1, weekday: 'workday' },
        ]);
        // Thursday 28 January 2027 is in the last week and is no last working day.
        expect(recurrenceStartChoices('2027-01-28')).toEqual([
            { kind: 'day', day: 28 },
            { kind: 'position', position: -1, weekday: 4 },
        ]);
    });

    it('reads a start with a time, and an instant in its zone', () => {
        expect(recurrenceStartDate('2027-01-18T09:00')).toBe('2027-01-18');
        // 23:30 UTC on the 17th is already the 18th in Berlin.
        expect(recurrenceStartDate('2027-01-17T23:30:00Z', { timeZone: 'Europe/Berlin' })).toBe(
            '2027-01-18',
        );
        expect(recurrenceStartDate('2027-02-30')).toBe(null);
    });

    it('warns when the start is not on a weekly pattern', () => {
        expect(recurrenceOffStart(ruleOf('FREQ=WEEKLY;BYDAY=TU,TH'), START)).toBe(true);
        expect(recurrenceOffStart(ruleOf('FREQ=WEEKLY;BYDAY=MO,TH'), START)).toBe(false);
        expect(recurrenceOffStart(ruleOf('FREQ=MONTHLY;BYDAY=3MO'), START)).toBe(false);
    });

    it('warns when the start is not on a monthly or yearly place', () => {
        // Tuesday 26 January 2027 is both the fourth and the last Tuesday of its month.
        const tuesday = '2027-01-26';
        const off = (text: string) => recurrenceOffStart(ruleOf(text, tuesday), tuesday);
        expect(off('FREQ=MONTHLY;BYDAY=-1FR')).toBe(true);
        expect(off('FREQ=MONTHLY;BYDAY=-1TU')).toBe(false);
        expect(off('FREQ=MONTHLY;BYDAY=4TU')).toBe(false);
        expect(off('FREQ=MONTHLY;BYDAY=3TU')).toBe(true);
        expect(off('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1')).toBe(true);
        expect(off('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=4')).toBe(true);
        // Wednesday 6 January 2027 is the fourth working day of its month.
        const fourth = ruleOf('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=4', '2027-01-06');
        expect(recurrenceOffStart(fourth, '2027-01-06')).toBe(false);
        expect(off('FREQ=MONTHLY;BYMONTHDAY=26')).toBe(false);
        expect(off('FREQ=YEARLY;BYMONTH=11;BYDAY=4TH')).toBe(true);
        expect(off('FREQ=YEARLY;BYMONTH=1;BYDAY=-1TU')).toBe(false);
        expect(off('FREQ=YEARLY;BYMONTH=2;BYDAY=-1TU')).toBe(true);
        expect(off('FREQ=YEARLY')).toBe(false);
        expect(recurrenceOffStart(ruleOf('FREQ=MONTHLY;BYDAY=-1FR'), 'soon')).toBe(false);
    });
});

describe('followStart', () => {
    // Tuesday 26 January 2027: the last Tuesday of its month.
    const TUESDAY = '2027-01-26';

    it("moves a weekly rule's only day when it was the start's", () => {
        expect(followStart('FREQ=WEEKLY;BYDAY=MO;COUNT=6', START, TUESDAY)).toBe(
            'FREQ=WEEKLY;BYDAY=TU;COUNT=6',
        );
    });

    it('moves a monthly rule on the old day, place or last working day', () => {
        expect(followStart('FREQ=MONTHLY;BYMONTHDAY=18', START, TUESDAY)).toBe(
            'FREQ=MONTHLY;BYMONTHDAY=26',
        );
        expect(followStart('FREQ=MONTHLY;BYDAY=3MO', START, TUESDAY)).toBe(
            'FREQ=MONTHLY;BYDAY=-1TU',
        );
        expect(
            followStart('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1', LAST_FRIDAY, '2027-02-26'),
        ).toBe('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1');
        expect(
            followStart('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1', LAST_FRIDAY, TUESDAY),
        ).toBe('FREQ=MONTHLY;BYDAY=-1TU');
    });

    it("moves a place only when it was the old start's own", () => {
        // A place the start was not on is the person's choice, and stays.
        expect(followStart('FREQ=MONTHLY;BYDAY=-1FR', START, TUESDAY)).toBe(
            'FREQ=MONTHLY;BYDAY=-1FR',
        );
        expect(followStart('FREQ=YEARLY;BYMONTH=11;BYDAY=4TH', START, TUESDAY)).toBe(
            'FREQ=YEARLY;BYMONTH=11;BYDAY=4TH',
        );
        // Tuesday 2 February 2027 is the second working day of its month, Wednesday the 3rd the third.
        expect(
            followStart('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=2', '2027-02-02', '2027-02-03'),
        ).toBe('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=3');
        expect(
            followStart('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=2', START, '2027-02-03'),
        ).toBe('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=2');
    });

    it('leaves what the person chose, a kept rule and no repeat as the same string', () => {
        for (const text of [
            'FREQ=WEEKLY;BYDAY=MO,WE',
            'freq=weekly;byday=tu',
            'FREQ=YEARLY',
            'FREQ=WEEKLY',
            'FREQ=HOURLY',
            '',
        ]) {
            expect(followStart(text, START, TUESDAY)).toBe(text);
        }
    });

    it("rewrites the last date in the start's new kind when the start gains or loses a time", () => {
        const options = { timeZone: 'Europe/Berlin' };
        expect(
            followStart(
                'FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270630',
                START,
                '2027-01-20T09:00',
                options,
            ),
        ).toBe('FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270630T215959Z');
        expect(
            followStart(
                'FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270630T215959Z',
                '2027-01-20T09:00',
                START,
                options,
            ),
        ).toBe('FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270630');
        // The same kind, or no last date, leaves the text as it was.
        expect(followStart('FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270630', START, '2027-01-20')).toBe(
            'FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270630',
        );
        expect(followStart('FREQ=WEEKLY;BYDAY=MO,WE', START, '2027-01-20T09:00', options)).toBe(
            'FREQ=WEEKLY;BYDAY=MO,WE',
        );
    });

    it('keeps the text when the start does not move its day', () => {
        expect(followStart('FREQ=WEEKLY;BYDAY=MO', START, '2027-01-25')).toBe(
            'FREQ=WEEKLY;BYDAY=MO',
        );
    });
});

describe('names and dates', () => {
    it("words weekdays and dates in the field's language", () => {
        expect(recurrenceWeekdayName(1, { locale: 'en-GB' })).toBe('Monday');
        expect(recurrenceWeekdayName(1, { locale: 'en-GB', width: 'short' })).toBe('Mon');
        expect(formatRecurrenceDate('2027-06-30', { locale: 'de-DE' })).toBe('30. Juni 2027');
        expect(formatRecurrenceDate('2027-01-18', { locale: 'en-GB', year: false })).toBe(
            '18 January',
        );
    });
});

describe('a yearly rule on a place in a month', () => {
    // Saturday 27 March 2027: the fourth Saturday of its month and the last, which the start's
    // choices name (decision 5 of the approved page).
    const SEASON = '2027-03-27';

    it('reads the start place with its month, in the monthly rule forms', () => {
        expect(ruleOf('FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA', SEASON).yearly).toEqual({
            month: 3,
            position: -1,
            weekday: 6,
        });
        expect(
            ruleOf('FREQ=YEARLY;BYMONTH=1;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1', LAST_FRIDAY).yearly,
        ).toEqual({ month: 1, position: -1, weekday: 'workday' });
        const bare = parseRecurrence('FREQ=YEARLY;BYMONTH=11;BYDAY=2TU');
        expect(bare.kind === 'rule' && bare.rule.yearly).toEqual({
            month: 11,
            position: 2,
            weekday: 2,
        });
    });

    it.each([
        'FREQ=YEARLY;BYMONTH=3',
        'FREQ=YEARLY;BYDAY=-1SA',
        'FREQ=YEARLY;BYMONTH=13;BYDAY=-1SA',
        'FREQ=YEARLY;BYMONTH=3;BYDAY=SA;BYSETPOS=-1',
        'FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA;BYMONTHDAY=27',
        'FREQ=YEARLY;BYMONTH=3,4;BYDAY=-1SA',
        'FREQ=YEARLY;BYMONTH=3;BYDAY=1SA,3SA',
        'FREQ=MONTHLY;BYMONTH=3;BYDAY=-1SA',
    ])('keeps %s, which is no single place in one month', (text) => {
        expect(parseRecurrence(text, { start: SEASON }).kind).toBe('kept');
    });

    it('reads a place in any month, whatever the start', () => {
        expect(ruleOf('FREQ=YEARLY;BYMONTH=4;BYDAY=-1SA', SEASON).yearly).toEqual({
            month: 4,
            position: -1,
            weekday: 6,
        });
        expect(ruleOf('FREQ=YEARLY;BYMONTH=3;BYDAY=4SU', SEASON).yearly).toEqual({
            month: 3,
            position: 4,
            weekday: 0,
        });
    });

    it('writes the month before the place, as the monthly rule writes its place', () => {
        const rule: RecurrenceRule = {
            frequency: 'yearly',
            interval: 1,
            yearly: { month: 3, position: -1, weekday: 6 },
            end: { kind: 'never' },
        };
        expect(formatRecurrence(rule)).toBe('FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA');
        expect(
            formatRecurrence({ ...rule, yearly: { month: 1, position: -1, weekday: 'workday' } }),
        ).toBe('FREQ=YEARLY;BYMONTH=1;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1');
    });

    it('describes the place and the month', () => {
        expect(
            describeRecurrence(ruleOf('FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA', SEASON), {
                locale: 'en-GB',
            }),
        ).toBe('Every year on the last Saturday of March');
        expect(
            describeRecurrence(ruleOf('FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA', SEASON), {
                locale: 'de-DE',
                labels: de,
            }),
        ).toBe('Jedes Jahr am letzten Samstag im März');
    });

    it('follows a moved start to its month and place', () => {
        // Saturday 30 April 2027 is the last of its month.
        expect(followStart('FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA', SEASON, '2027-04-24')).toBe(
            'FREQ=YEARLY;BYMONTH=4;BYDAY=-1SA',
        );
        expect(followStart('FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA', SEASON, '2027-03-20')).toBe(
            'FREQ=YEARLY;BYMONTH=3;BYDAY=3SA',
        );
        expect(followStart('FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA', SEASON, '2028-03-25')).toBe(
            'FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA',
        );
    });
});

describe('a place in the month, read and written back', () => {
    const POSITIONS = ['1', '2', '3', '4', '-1'];
    const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    const places = POSITIONS.flatMap((position) => [
        ...DAYS.map((day) => `BYDAY=${position}${day}`),
        `BYDAY=MO,TU,WE,TH,FR;BYSETPOS=${position}`,
    ]);
    const texts = places.flatMap((place) => [
        `FREQ=MONTHLY;${place}`,
        `FREQ=YEARLY;BYMONTH=1;${place}`,
        `FREQ=YEARLY;BYMONTH=11;${place}`,
    ]);

    // Every place at every weekday and the working day, whatever the start (stage 21, R-1 to R-3).
    it.each(texts)('reads %s as a rule and writes it back unchanged', (text) => {
        for (const start of ['2027-01-26', '2027-02-28', undefined]) {
            const reading = parseRecurrence(text, { start });
            expect(reading.kind).toBe('rule');
            if (reading.kind === 'rule') expect(formatRecurrence(reading.rule)).toBe(text);
        }
    });
});
