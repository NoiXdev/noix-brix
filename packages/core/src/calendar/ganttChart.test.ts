import { describe, expect, it } from 'vitest';
import {
    GANTT_CHART_LABELS,
    ganttAddWorkDays,
    ganttCarryKey,
    ganttDate,
    ganttDatesStep,
    ganttDayAt,
    ganttDatesChange,
    ganttDayNumber,
    ganttDays,
    ganttDescendants,
    ganttLeafGraph,
    ganttLinkEnds,
    ganttLinkFloor,
    ganttLinkPush,
    ganttLinkKind,
    ganttLinkTargets,
    ganttLinkWords,
    ganttLinks,
    ganttLocked,
    ganttLocks,
    ganttLoop,
    ganttMoveDates,
    ganttPhases,
    ganttPlaces,
    ganttProgress,
    ganttProgressAt,
    ganttProgressStep,
    ganttPush,
    ganttRange,
    ganttRoute,
    ganttRoutePath,
    ganttScaleWidth,
    ganttSchedule,
    ganttSnap,
    ganttToday,
    ganttWeekday,
    ganttWithLink,
    ganttWords,
    ganttWorkDays,
    ganttZoom,
    type GanttTaskLike,
} from '../index';

// The winter rebuild of the hire fleet: 1 December 2026 to 12 January 2027, the workshop shut from
// 24 to 26 December and on 31 December and 1 January.
const closed = ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-31', '2027-01-01'];
const calendar = { closed };
const d = (date: string) => ganttDayNumber(date)!;

const rebuild: GanttTaskLike[] = [
    { key: 'parts', label: 'Parts' },
    {
        key: 'order',
        parentKey: 'parts',
        label: 'Order chains and cassettes',
        start: '2026-12-01',
        end: '2026-12-04',
        progress: 1,
    },
    {
        key: 'wait',
        parentKey: 'parts',
        label: 'Wait for delivery',
        start: '2026-12-07',
        end: '2026-12-14',
        progress: 0.6,
        dependsOn: ['order'],
    },
    { key: 'build', label: 'Rebuild' },
    {
        key: 'fit',
        parentKey: 'build',
        label: 'Fit drivetrains',
        start: '2026-12-15',
        end: '2026-12-21',
        dependsOn: ['wait'],
    },
    {
        key: 'true',
        parentKey: 'build',
        label: 'True the wheels',
        start: '2026-12-21',
        end: '2026-12-23',
        dependsOn: [{ key: 'fit', kind: 'SS', lag: 4 }],
    },
    {
        key: 'test',
        label: 'Test rides',
        start: '2026-12-28',
        end: '2026-12-30',
        dependsOn: ['fit', 'true'],
    },
    {
        key: 'ready',
        label: 'Fleet ready',
        start: '2027-01-04',
        milestone: true,
        dependsOn: ['test'],
    },
];

describe('the dates', () => {
    it('reads a real date as a day number and writes it back', () => {
        expect(ganttDate(d('2026-12-10'))).toBe('2026-12-10');
        expect(ganttWeekday(d('2026-12-10'))).toBe(4);
        expect(ganttDayNumber('2026-02-30')).toBeNull();
        expect(ganttDayNumber('10.12.2026')).toBeNull();
        expect(ganttDayNumber(undefined)).toBeNull();
    });

    it('reads today in the zone it is given', () => {
        const instant = Date.UTC(2026, 11, 10, 23, 30);
        expect(ganttToday('UTC', instant)).toBe('2026-12-10');
        expect(ganttToday('Europe/Berlin', instant)).toBe('2026-12-11');
    });
});

describe('working days', () => {
    it('counts the open weekdays less the closed dates', () => {
        expect(ganttWorkDays('2026-12-21', '2026-12-31', calendar)).toBe(6);
        expect(ganttWorkDays('2026-12-07', '2026-12-11')).toBe(5);
        expect(ganttWorkDays('2026-12-12', '2026-12-13')).toBe(0);
        expect(ganttWorkDays('2026-12-11', '2026-12-07')).toBe(0);
    });

    it('takes a work week of its own, and falls back when it opens no day', () => {
        expect(ganttWorkDays('2026-12-07', '2026-12-13', { workWeek: [1, 2, 3, 4, 5, 6] })).toBe(6);
        expect(ganttWorkDays('2026-12-07', '2026-12-13', { workWeek: [] })).toBe(5);
    });

    it('takes the closed days as a function', () => {
        const days = ganttDays({ closed: (date) => date === '2026-12-10' });
        expect(days.open(d('2026-12-10'))).toBe(false);
        expect(days.closed(d('2026-12-10'))).toBe(true);
        expect(days.open(d('2026-12-11'))).toBe(true);
    });

    it('adds working days over a weekend and the closed days', () => {
        expect(ganttAddWorkDays('2026-12-23', 1, calendar)).toBe('2026-12-28');
        expect(ganttAddWorkDays('2026-12-28', -1, calendar)).toBe('2026-12-23');
        expect(ganttAddWorkDays('2026-12-12', 0)).toBe('2026-12-14');
        expect(ganttAddWorkDays('not a date', 3)).toBe('not a date');
    });
});

describe('the scales', () => {
    it('gives each scale its day width and snap', () => {
        expect(['day', 'week', 'month', 'quarter'].map((s) => ganttScaleWidth(s as never))).toEqual(
            [28, 12, 4, 1.5],
        );
        expect(ganttSnap('month')).toBe('day');
        expect(ganttSnap('quarter')).toBe('week');
    });

    it('zooms a step at a time and clamps at the ends', () => {
        expect(ganttZoom('day', 1)).toBe('week');
        expect(ganttZoom('day', -1)).toBe('day');
        expect(ganttZoom('quarter', 1)).toBe('quarter');
    });

    it('snaps a pointer to a day, or to the nearest Monday at the quarter scale', () => {
        const start = d('2026-12-01');
        expect(ganttDate(ganttDayAt(28 * 9 + 3, start, 'day'))).toBe('2026-12-10');
        expect(ganttDate(ganttDayAt(1.5 * 9, start, 'quarter'))).toBe('2026-12-07');
        expect(ganttDate(ganttDayAt(1.5 * 12, start, 'quarter'))).toBe('2026-12-14');
    });
});

describe('the plan', () => {
    it('reads the links, a key alone being finish to start', () => {
        expect(ganttLinks(rebuild[5]!)).toEqual([{ key: 'fit', kind: 'SS', lag: 4 }]);
        expect(
            ganttLinks({ key: 'a', label: 'A', dependsOn: ['b', 'a', '', { key: 'c', lag: 1.7 }] }),
        ).toEqual([
            { key: 'b', kind: 'FS', lag: 0 },
            { key: 'c', kind: 'FS', lag: 1 },
        ]);
    });

    it('finds the phases and a branch', () => {
        expect([...ganttPhases(rebuild)]).toEqual(['parts', 'build']);
        expect([...ganttDescendants(rebuild, 'build')].sort()).toEqual(['fit', 'true']);
    });

    it('draws a phase from its first child to its last, and a milestone on one day', () => {
        const places = ganttPlaces(rebuild);
        expect(places.get('parts')).toEqual({ start: d('2026-12-01'), end: d('2026-12-14') });
        expect(places.get('build')).toEqual({ start: d('2026-12-15'), end: d('2026-12-23') });
        expect(places.get('ready')).toEqual({ start: d('2027-01-04'), end: d('2027-01-04') });
    });

    it("weighs a phase's progress by its children's working days", () => {
        const progress = ganttProgress(rebuild, calendar);
        // Four days done and six days at 60%: (4 + 3.6) / 10.
        expect(progress.get('parts')).toBeCloseTo(0.76);
        expect(progress.get('build')).toBe(0);
    });

    it('shows the span with a week either side, or the range it is given', () => {
        const range = ganttRange(ganttPlaces(rebuild).values());
        expect(ganttDate(range.start)).toBe('2026-11-24');
        expect(ganttDate(range.end)).toBe('2027-01-11');
        const given = ganttRange(ganttPlaces(rebuild).values(), {
            start: '2026-12-01',
            end: '2027-01-12',
        });
        expect(ganttDate(given.start)).toBe('2026-12-01');
        expect(ganttDate(given.end)).toBe('2027-01-12');
        const empty = ganttRange([], undefined, '2026-12-10');
        expect(ganttDate(empty.start)).toBe('2026-12-03');
    });
});

describe('the loop check', () => {
    it('finds the loop a new link would close', () => {
        expect(ganttLoop(rebuild, 'test', 'order')).toEqual(['order', 'wait', 'fit', 'test']);
        expect(ganttLoop(rebuild, 'order', 'test')).toBeNull();
        expect(ganttLoop(rebuild, 'fit', 'fit')).toEqual(['fit']);
        expect(ganttLoop(rebuild, 'build', 'fit')).toEqual(['fit', 'build']);
    });

    it('lists the targets a link carry may land on, a looping one marked', () => {
        const order = rebuild.map((task) => task.key);
        const targets = ganttLinkTargets(rebuild, 'test', order);
        expect(targets).toEqual([
            { key: 'order', loop: true },
            { key: 'wait', loop: true },
            { key: 'fit', loop: true },
            { key: 'true', loop: true },
        ]);
        expect(ganttLinkTargets(rebuild, 'wait', order)).toEqual([
            { key: 'order', loop: true },
            { key: 'true', loop: false },
            { key: 'test', loop: false },
            { key: 'ready', loop: false },
        ]);
    });
});

describe('the push', () => {
    it('pushes the successors a change no longer leaves room for, by working days', () => {
        const moved = new Map([['fit', { start: d('2026-12-16'), end: d('2026-12-22') }]]);
        const pushed = ganttPush(rebuild, moved, calendar)!;
        expect(pushed).toEqual([
            {
                key: 'true',
                start: '2026-12-22',
                end: '2026-12-28',
                from: { start: '2026-12-21', end: '2026-12-23' },
            },
            {
                key: 'test',
                start: '2026-12-29',
                end: '2027-01-04',
                from: { start: '2026-12-28', end: '2026-12-30' },
            },
            {
                key: 'ready',
                start: '2027-01-05',
                end: '2027-01-05',
                from: { start: '2027-01-04', end: '2027-01-04' },
            },
        ]);
    });

    it('never pulls a successor earlier', () => {
        const moved = new Map([['fit', { start: d('2026-12-14'), end: d('2026-12-18') }]]);
        expect(ganttPush(rebuild, moved, calendar)).toEqual([]);
    });

    it('holds the four kinds and their lags', () => {
        const tasks: GanttTaskLike[] = [
            { key: 'a', label: 'A', start: '2026-12-07', end: '2026-12-09' },
            {
                key: 'b',
                label: 'B',
                start: '2026-12-07',
                end: '2026-12-07',
                dependsOn: [{ key: 'a', kind: 'SS', lag: 1 }],
            },
            {
                key: 'c',
                label: 'C',
                start: '2026-12-07',
                end: '2026-12-07',
                dependsOn: [{ key: 'a', kind: 'FF', lag: 2 }],
            },
            {
                key: 'e',
                label: 'E',
                start: '2026-12-01',
                end: '2026-12-02',
                dependsOn: [{ key: 'a', kind: 'SF' }],
            },
            {
                key: 'f',
                label: 'F',
                start: '2026-12-01',
                end: '2026-12-01',
                dependsOn: [{ key: 'a', kind: 'FS' }],
            },
        ];
        const pushed = new Map(ganttPush(tasks, new Map())!.map((p) => [p.key, p.start]));
        expect(pushed.get('b')).toBe('2026-12-08');
        expect(pushed.get('c')).toBe('2026-12-11');
        // Start to finish: E ends on the open day before A starts (the ends are inclusive).
        expect(pushed.get('e')).toBe('2026-12-03');
        expect(pushed.get('f')).toBe('2026-12-10');
    });

    it('says a loop by returning nothing', () => {
        const tasks: GanttTaskLike[] = [
            { key: 'a', label: 'A', start: '2026-12-07', end: '2026-12-07', dependsOn: ['b'] },
            { key: 'b', label: 'B', start: '2026-12-08', end: '2026-12-08', dependsOn: ['a'] },
        ];
        expect(ganttPush(tasks, new Map())).toBeNull();
    });
});

describe('the critical path', () => {
    it('marks the tasks with no slack before the plan ends', () => {
        const schedule = ganttSchedule(rebuild, calendar);
        expect([...schedule.critical].sort()).toEqual(
            ['build', 'fit', 'order', 'parts', 'ready', 'test', 'true', 'wait'].sort(),
        );
        expect(schedule.slack.get('true')).toBe(0);
        expect(ganttDate(schedule.end!)).toBe('2027-01-04');
    });

    it('gives a task that can slip its slack in working days', () => {
        const tasks: GanttTaskLike[] = [
            { key: 'a', label: 'A', start: '2026-12-07', end: '2026-12-11' },
            { key: 'b', label: 'B', start: '2026-12-07', end: '2026-12-08' },
            { key: 'c', label: 'C', start: '2026-12-14', end: '2026-12-15', dependsOn: ['a', 'b'] },
        ];
        const schedule = ganttSchedule(tasks);
        expect(schedule.slack.get('b')).toBe(3);
        expect([...schedule.critical].sort()).toEqual(['a', 'c']);
    });
});

describe('the connectors', () => {
    it('runs a finish to start link straight across when the successor is after it', () => {
        const route = ganttRoute(
            { start: 0, end: 100, row: 0 },
            { start: 140, end: 200, row: 2 },
            'FS',
            36,
        );
        expect(route).toEqual([
            { x: 100, y: 18 },
            { x: 108, y: 18 },
            { x: 108, y: 90 },
            { x: 140, y: 90 },
        ]);
        expect(ganttRoutePath(route)).toBe('M100 18 L108 18 L108 90 L140 90');
    });

    it('turns back between the rows when the successor starts before the end', () => {
        const route = ganttRoute(
            { start: 0, end: 100, row: 0 },
            { start: 50, end: 200, row: 1 },
            'FS',
            36,
        );
        expect(route).toEqual([
            { x: 100, y: 18 },
            { x: 108, y: 18 },
            { x: 108, y: 36 },
            { x: 42, y: 36 },
            { x: 42, y: 54 },
            { x: 50, y: 54 },
        ]);
    });

    it('joins two starts and two ends on the outside', () => {
        const ss = ganttRoute(
            { start: 40, end: 100, row: 0 },
            { start: 60, end: 90, row: 1 },
            'SS',
            36,
        );
        expect(ss[1]).toEqual({ x: 32, y: 18 });
        const ff = ganttRoute(
            { start: 40, end: 100, row: 0 },
            { start: 60, end: 90, row: 1 },
            'FF',
            36,
        );
        expect(ff[1]).toEqual({ x: 108, y: 18 });
    });

    it('names the kind two ends make, and the ends of a kind', () => {
        expect(ganttLinkKind('end', 'start')).toBe('FS');
        expect(ganttLinkKind('start', 'end')).toBe('SF');
        expect(ganttLinkEnds('FF')).toEqual({ from: 'end', to: 'end' });
    });
});

describe('the carries', () => {
    const key = (k: string, extra: Partial<KeyboardEvent> = {}) => ({
        key: k,
        shiftKey: false,
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        ...extra,
    });

    it('reads the keys in the reading direction, and leaves a modified one to the browser', () => {
        expect(ganttCarryKey(key('ArrowRight'), false)).toBe('forward');
        expect(ganttCarryKey(key('ArrowRight'), true)).toBe('back');
        expect(ganttCarryKey(key('ArrowLeft', { shiftKey: true }), false)).toBe('back-end');
        expect(ganttCarryKey(key('PageDown'), false)).toBe('week-forward');
        expect(ganttCarryKey(key('ArrowRight', { altKey: true }), false)).toBeNull();
        expect(ganttCarryKey(key('x'), false)).toBeNull();
    });

    it('moves the dates a working day, keeping the length over the closed days', () => {
        const fit = { start: d('2026-12-17'), end: d('2026-12-23') };
        const step = ganttDatesStep(fit, 'forward', 'dates', calendar);
        expect(ganttDate(step.place.start)).toBe('2026-12-18');
        expect(ganttDate(step.place.end)).toBe('2026-12-28');
    });

    it('moves one end alone, never past the other', () => {
        const one = { start: d('2026-12-07'), end: d('2026-12-07') };
        expect(ganttDatesStep(one, 'back-end', 'dates').place).toEqual(one);
        const next = ganttDatesStep(one, 'forward', 'end');
        expect(ganttDate(next.place.end)).toBe('2026-12-08');
        expect(ganttDatesStep(one, 'forward', 'start').place).toEqual(one);
    });

    it('clamps at the bounds and says which', () => {
        const limits = { start: d('2026-12-01'), end: d('2027-01-12') };
        const late = { start: d('2027-01-11'), end: d('2027-01-12') };
        const step = ganttDatesStep(late, 'forward', 'dates', calendar, limits);
        expect(step.clamped).toBe('end');
        expect(ganttDate(step.place.end)).toBe('2027-01-12');
        const first = ganttDatesStep(late, 'first', 'dates', calendar, limits);
        expect(ganttDate(first.place.start)).toBe('2026-12-01');
        expect(ganttDate(first.place.end)).toBe('2026-12-02');
    });

    it('moves a week with PageDown and a milestone on its one day', () => {
        const ready = { start: d('2027-01-04'), end: d('2027-01-04') };
        const step = ganttDatesStep(ready, 'week-forward', 'dates', calendar, undefined, true);
        expect(ganttDate(step.place.start)).toBe('2027-01-11');
        expect(step.place.end).toBe(step.place.start);
    });

    it('steps the progress by 5% and 25%, clamped', () => {
        expect(ganttProgressStep(0.6, 'forward')).toBe(0.65);
        expect(ganttProgressStep(0.6, 'week-back')).toBe(0.35);
        expect(ganttProgressStep(0.98, 'forward')).toBe(1);
        expect(ganttProgressStep(0.3, 'first')).toBe(0);
        expect(ganttProgressStep(0.3, 'last')).toBe(1);
        expect(ganttProgressAt(0.62)).toBe(0.6);
    });
});

describe('the words', () => {
    it("says what a row's bar shows", () => {
        expect(
            ganttWords(
                { label: 'Wait for delivery' },
                {
                    start: '9 December',
                    end: '16 December',
                    workDays: 6,
                    progress: 0.6,
                    assignee: 'Mara Linden',
                    baselineDelta: 2,
                    critical: true,
                },
                GANTT_CHART_LABELS,
            ),
        ).toBe(
            'Wait for delivery, 9 December to 16 December, working days: 6, 60% done, Mara Linden, days later than planned: 2, on the critical path',
        );
    });

    it('says a task with no dates is not planned, and a milestone its date', () => {
        expect(ganttWords({ label: 'Paint' }, {}, GANTT_CHART_LABELS)).toBe('Paint, Not planned');
        expect(
            ganttWords(
                { label: 'Fleet ready', milestone: true },
                { start: '4 January', locked: true },
                GANTT_CHART_LABELS,
            ),
        ).toBe('Fleet ready, milestone, 4 January, Locked');
    });

    it('says a dependency', () => {
        expect(
            ganttLinkWords(
                { key: 'order', kind: 'FS', lag: 0 },
                'Order chains and cassettes',
                GANTT_CHART_LABELS,
            ),
        ).toBe('After Order chains and cassettes finishes');
        expect(
            ganttLinkWords(
                { key: 'fit', kind: 'SS', lag: 4 },
                'Fit drivetrains',
                GANTT_CHART_LABELS,
            ),
        ).toBe('Starts after Fit drivetrains starts, working days between: 4');
    });

    it('writes a link into the dependencies and takes one out', () => {
        expect(ganttWithLink(['a', 'b'], { key: 'b', kind: 'SS', lag: 1 }, 'change')).toEqual([
            { key: 'a' },
            { key: 'b', kind: 'SS', lag: 1 },
        ]);
        expect(ganttWithLink(['a', 'b'], { key: 'a' }, 'remove')).toEqual([{ key: 'b' }]);
    });
});

describe('the successor graph', () => {
    const plan: GanttTaskLike[] = [
        { key: 'a', label: 'A', start: '2026-12-07', end: '2026-12-09' },
        { key: 'P', label: 'Phase', dependsOn: ['a'] },
        { key: 'c', parentKey: 'P', label: 'C', start: '2026-12-08', end: '2026-12-08' },
        { key: 'x', label: 'X', start: '2026-12-14', end: '2026-12-14', dependsOn: ['P'] },
    ];

    it('expands a phase to its tasks on both sides of a link', () => {
        const graph = ganttLeafGraph(plan);
        expect(graph.get('a')?.map((edge) => edge.key)).toEqual(['c']);
        expect(graph.get('c')?.map((edge) => edge.key)).toEqual(['x']);
    });

    it('pushes the tasks of a phase that depends on a task', () => {
        const pushed = ganttPush(plan, new Map())!;
        expect(pushed.find((each) => each.key === 'c')?.start).toBe('2026-12-10');
    });

    it('keeps the pushes of a task that becomes a phase', () => {
        const grown: GanttTaskLike[] = [
            { key: 'a', label: 'A', start: '2026-12-07', end: '2026-12-09' },
            { key: 'b', label: 'B', start: '2026-12-08', end: '2026-12-08', dependsOn: ['a'] },
            { key: 'b1', parentKey: 'b', label: 'B1', start: '2026-12-08', end: '2026-12-08' },
        ];
        expect(ganttPush(grown, new Map())!.map((each) => each.key)).toEqual(['b1']);
    });

    it("finds a loop through a phase's tasks", () => {
        const tasks: GanttTaskLike[] = [
            { key: 'P', label: 'Phase' },
            { key: 'b', parentKey: 'P', label: 'B', start: '2026-12-07', end: '2026-12-07' },
            { key: 'x', label: 'X', start: '2026-12-08', end: '2026-12-08', dependsOn: ['P'] },
        ];
        // b after x would close x → P ⊃ b.
        expect(ganttLoop(tasks, 'x', 'b')).not.toBeNull();
        expect(ganttLinkTargets(tasks, 'x', ['b']).find((t) => t.key === 'b')?.loop).toBe(true);
    });
});

describe('a dates change', () => {
    // a 14-18 → b 21-22 → c.
    const chain: GanttTaskLike[] = [
        { key: 'a', label: 'A', start: '2026-12-14', end: '2026-12-18' },
        { key: 'b', label: 'B', start: '2026-12-21', end: '2026-12-22', dependsOn: ['a'] },
        { key: 'c', label: 'C', start: '2026-12-23', end: '2026-12-23', dependsOn: ['b'] },
    ];

    it('never moves the changed task: only its successors', () => {
        const pushed = ganttPush(
            chain,
            new Map([['b', { start: d('2026-12-16'), end: d('2026-12-22') }]]),
        )!;
        expect(pushed.map((each) => each.key)).not.toContain('b');
    });

    it('holds a task at its own links, and says so', () => {
        const long = ganttMoveDates(chain, 'b', { start: d('2026-12-16'), end: d('2026-12-22') });
        expect(long.clamped).toBe('link');
        expect(ganttDate(long.place.start)).toBe('2026-12-21');
        expect(ganttDate(long.place.end)).toBe('2026-12-25');
        expect(long.pushed.map((each) => [each.key, each.start])).toEqual([['c', '2026-12-28']]);
        const short = ganttMoveDates(chain, 'b', { start: d('2026-12-16'), end: d('2026-12-17') });
        expect(ganttDate(short.place.start)).toBe('2026-12-21');
        expect(ganttDate(short.place.end)).toBe('2026-12-22');
        expect(short.pushed).toEqual([]);
    });

    it('leaves the links to the caller when it schedules freely', () => {
        const free = ganttMoveDates(
            chain,
            'b',
            { start: d('2026-12-16'), end: d('2026-12-17') },
            'dates',
            {},
            { scheduling: 'free' },
        );
        expect(free.clamped).toBeUndefined();
        expect(ganttDate(free.place.start)).toBe('2026-12-16');
    });

    it('refuses a place whose pushes would leave the bounds', () => {
        const limits = { start: d('2026-12-01'), end: d('2026-12-23') };
        const moved = ganttMoveDates(
            chain,
            'b',
            { start: d('2026-12-22'), end: d('2026-12-23') },
            'dates',
            {},
            { limits },
        );
        expect(moved.refused).toBe('end');
    });

    it('refuses a place that would push a locked task', () => {
        const locked = chain.map((task) => (task.key === 'c' ? { ...task, readonly: true } : task));
        const moved = ganttMoveDates(locked, 'b', { start: d('2026-12-22'), end: d('2026-12-23') });
        expect(moved.refused).toBe('locked');
        expect(moved.locked).toBe('c');
    });

    it('moves a phase whole and refuses it past the bounds', () => {
        const tasks: GanttTaskLike[] = [
            { key: 'P', label: 'Phase' },
            { key: 'p1', parentKey: 'P', label: 'P1', start: '2026-12-07', end: '2026-12-08' },
            { key: 'p2', parentKey: 'P', label: 'P2', start: '2026-12-09', end: '2026-12-11' },
        ];
        const moved = ganttMoveDates(tasks, 'P', { start: d('2026-12-08'), end: d('2026-12-14') });
        expect(ganttDate(moved.places.get('p2')!.end)).toBe('2026-12-14');
        const limits = { start: d('2026-12-01'), end: d('2026-12-11') };
        expect(
            ganttMoveDates(
                tasks,
                'P',
                { start: d('2026-12-08'), end: d('2026-12-14') },
                'dates',
                {},
                { limits },
            ).refused,
        ).toBe('end');
        const change = ganttDatesChange(tasks, 'P', 'dates', moved, 'key');
        expect(change.pushed.map((each) => each.key)).toEqual(['p1', 'p2']);
    });

    it("reads a task's floor from its links and its phases' links", () => {
        const tasks: GanttTaskLike[] = [
            { key: 'a', label: 'A', start: '2026-12-07', end: '2026-12-09' },
            { key: 'P', label: 'Phase', dependsOn: ['a'] },
            { key: 'c', parentKey: 'P', label: 'C', start: '2026-12-10', end: '2026-12-10' },
        ];
        expect(ganttDate(ganttLinkFloor(tasks, 'c').start)).toBe('2026-12-10');
    });

    it('pushes the successors a new link breaks', () => {
        const pushed = ganttLinkPush(chain, 'c', 'a', { kind: 'FS', lag: 0 });
        expect(pushed).toEqual({ pushed: [], refused: 'loop' });
        const tasks: GanttTaskLike[] = [
            { key: 'a', label: 'A', start: '2026-12-07', end: '2026-12-09' },
            { key: 'b', label: 'B', start: '2026-12-08', end: '2026-12-08' },
        ];
        expect(ganttLinkPush(tasks, 'a', 'b', { kind: 'FS', lag: 0 }).pushed).toEqual([
            {
                key: 'b',
                start: '2026-12-10',
                end: '2026-12-10',
                from: { start: '2026-12-08', end: '2026-12-08' },
            },
        ]);
    });
});

describe('the re-review', () => {
    it('refuses a phase carry that would move a locked task under it', () => {
        const tasks: GanttTaskLike[] = [
            { key: 'P', label: 'Phase' },
            {
                key: 'p1',
                parentKey: 'P',
                label: 'True the wheels',
                start: '2026-12-07',
                end: '2026-12-08',
                readonly: true,
            },
            { key: 'p2', parentKey: 'P', label: 'Fit', start: '2026-12-09', end: '2026-12-09' },
        ];
        const moved = ganttMoveDates(tasks, 'P', { start: d('2026-12-08'), end: d('2026-12-10') });
        expect(moved.refused).toBe('locked');
        expect(moved.locked).toBe('p1');
    });

    it('refuses a link whose pushes reach a locked task or leave the bounds', () => {
        const tasks: GanttTaskLike[] = [
            { key: 'a', label: 'A', start: '2026-12-07', end: '2026-12-09' },
            { key: 'b', label: 'B', start: '2026-12-08', end: '2026-12-08' },
            {
                key: 'c',
                label: 'C',
                start: '2026-12-09',
                end: '2026-12-09',
                readonly: true,
                dependsOn: ['b'],
            },
        ];
        expect(ganttLinkPush(tasks, 'a', 'b', { kind: 'FS', lag: 0 })).toEqual({
            pushed: [],
            refused: 'locked',
            locked: 'c',
        });
        const free = tasks.map((task) => ({ ...task, readonly: false }));
        expect(
            ganttLinkPush(
                free,
                'a',
                'b',
                { kind: 'FS', lag: 0 },
                {},
                {
                    limits: { start: -Infinity, end: d('2026-12-10') },
                },
            ).refused,
        ).toBe('end');
        expect(ganttLinkPush(free, 'a', 'b', { kind: 'FS', lag: 0 }).pushed).toHaveLength(2);
    });

    it('holds a phase at its own finish to finish link', () => {
        const tasks: GanttTaskLike[] = [
            { key: 'a', label: 'A', start: '2026-12-07', end: '2026-12-11' },
            { key: 'P', label: 'Phase', dependsOn: [{ key: 'a', kind: 'FF' }] },
            { key: 'p1', parentKey: 'P', label: 'P1', start: '2026-12-10', end: '2026-12-11' },
        ];
        const phase = ganttMoveDates(tasks, 'P', { start: d('2026-12-07'), end: d('2026-12-08') });
        expect(phase.clamped).toBe('link');
        expect([ganttDate(phase.place.start), ganttDate(phase.place.end)]).toEqual([
            '2026-12-10',
            '2026-12-11',
        ]);
        const leaf = ganttMoveDates(tasks, 'p1', { start: d('2026-12-07'), end: d('2026-12-08') });
        expect(ganttDate(leaf.place.end)).toBe('2026-12-11');
    });

    it('draws no edge for a link inside one branch, so it freezes no carry', () => {
        const tasks: GanttTaskLike[] = [
            { key: 'P', label: 'Phase', dependsOn: ['c'] },
            { key: 'c', parentKey: 'P', label: 'C', start: '2026-12-07', end: '2026-12-07' },
            { key: 'x', label: 'X', start: '2026-12-07', end: '2026-12-07' },
        ];
        expect(ganttLeafGraph(tasks).size).toBe(0);
        const moved = ganttMoveDates(tasks, 'x', { start: d('2026-12-08'), end: d('2026-12-08') });
        expect(moved.refused).toBeUndefined();
        expect(ganttDate(moved.place.start)).toBe('2026-12-08');
    });

    it('widens a given start to the tasks before it', () => {
        const range = ganttRange([{ start: d('2026-12-01'), end: d('2026-12-05') }], {
            start: '2026-12-10',
        });
        expect(range).toEqual({ start: d('2026-12-01'), end: d('2026-12-12') });
    });
});

describe('the edges of the keys', () => {
    it('reaches the first place with Home on the start when nothing bounds it', () => {
        const place = { start: d('2026-12-07'), end: d('2026-12-09') };
        expect(ganttDatesStep(place, 'first', 'start').place).toEqual(place);
        const limits = { start: d('2026-12-01'), end: d('2026-12-31') };
        expect(ganttDate(ganttDatesStep(place, 'first', 'start', {}, limits).place.start)).toBe(
            '2026-12-01',
        );
    });

    it("snaps to the week's first open day by the chart's week start", () => {
        const rangeStart = d('2026-12-01');
        // 2026-12-06 is a Sunday: the nearest Sunday week start is that day.
        const offset = (d('2026-12-06') - rangeStart) * 1.5;
        expect(
            ganttDate(
                ganttDayAt(offset, rangeStart, 'quarter', 0, { workWeek: [0, 1, 2, 3, 4, 5, 6] }),
            ),
        ).toBe('2026-12-06');
        // With Monday-to-Friday open, a Sunday week opens on the Monday.
        expect(
            ganttDate(ganttDayAt(offset, rangeStart, 'quarter', 0, { workWeek: [1, 2, 3, 4, 5] })),
        ).toBe('2026-12-07');
        expect(ganttSnap('quarter', 'key')).toBe('day');
    });

    it('honours a given start with no task planned, and waits for today', () => {
        expect(ganttRange([], { start: '2026-12-01' })).toEqual({
            start: d('2026-12-01'),
            end: d('2026-12-28'),
        });
        expect(ganttRange([], undefined, null)).toEqual({ start: -7, end: 20 });
    });
});

describe('the third wave', () => {
    /** Phases of nine chained tasks, each phase after the one before. */
    function plan(size: number): GanttTaskLike[] {
        const tasks: GanttTaskLike[] = [];
        for (let p = 0; p < size / 10; p += 1) {
            tasks.push({ key: `P${p}`, label: `Stage ${p}` });
            for (let i = 0; i < 9; i += 1) {
                tasks.push({
                    key: `t${p}_${i}`,
                    parentKey: `P${p}`,
                    label: `Job ${p}.${i}`,
                    start: '2026-12-07',
                    end: '2026-12-08',
                    dependsOn: i > 0 ? [`t${p}_${i - 1}`] : p > 0 ? [`P${p - 1}`] : [],
                });
            }
        }
        return tasks;
    }

    it('pushes six hundred tasks in a few tens of milliseconds, in either order', () => {
        for (const tasks of [plan(600), plan(600).reverse()]) {
            const move = () =>
                ganttMoveDates(tasks, 't0_0', { start: d('2026-12-09'), end: d('2026-12-10') });
            move();
            let took = Infinity;
            let moved = move();
            for (let run = 0; run < 3; run += 1) {
                const began = performance.now();
                moved = move();
                took = Math.min(took, performance.now() - began);
            }
            expect(moved.refused).toBeUndefined();
            expect(moved.pushed.length).toBe(539);
            // About 20 ms on a fast machine (the best of three after a warm-up). The ceiling leaves
            // room for a slow or busy runner and still fails a push that is quadratic again.
            expect(took).toBeLessThan(150);
        }
    });

    it('holds a leaf by its own end and leaves a sibling where it is', () => {
        const tasks: GanttTaskLike[] = [
            { key: 'a', label: 'Strip the frame', start: '2026-12-07', end: '2026-12-11' },
            { key: 'P', label: 'Paint', dependsOn: [{ key: 'a', kind: 'FF' }] },
            { key: 'p1', parentKey: 'P', label: 'Spray', start: '2026-12-10', end: '2026-12-11' },
            { key: 'p2', parentKey: 'P', label: 'Mask', start: '2026-12-08', end: '2026-12-09' },
        ];
        const moved = ganttMoveDates(tasks, 'p1', { start: d('2026-12-07'), end: d('2026-12-08') });
        expect(moved.clamped).toBe('link');
        expect(moved.place).toEqual({ start: d('2026-12-10'), end: d('2026-12-11') });
        expect(moved.pushed).toEqual([]);
        // A sibling that already reaches the phase's end frees the leaf.
        const held = tasks.map((task) =>
            task.key === 'p2' ? { ...task, end: '2026-12-11' } : task,
        );
        const free = ganttMoveDates(held, 'p1', { start: d('2026-12-07'), end: d('2026-12-08') });
        expect(free.clamped).toBeUndefined();
        expect(free.place).toEqual({ start: d('2026-12-07'), end: d('2026-12-08') });
    });

    it('never pushes, or links into, the tasks of a read-only phase', () => {
        const tasks: GanttTaskLike[] = [
            { key: 'a', label: 'Strip the frame', start: '2026-12-07', end: '2026-12-09' },
            { key: 'P', label: 'Paint', readonly: true },
            { key: 'p1', parentKey: 'P', label: 'Spray', start: '2026-12-08', end: '2026-12-08' },
        ];
        expect(ganttLinkPush(tasks, 'a', 'P', { kind: 'FS', lag: 0 })).toEqual({
            pushed: [],
            refused: 'locked',
            locked: 'P',
        });
        const linked = tasks.map((task) =>
            task.key === 'p1' ? { ...task, dependsOn: ['a'] } : task,
        );
        const moved = ganttMoveDates(linked, 'a', { start: d('2026-12-08'), end: d('2026-12-10') });
        expect(moved).toMatchObject({ refused: 'locked', locked: 'P' });
    });

    it('refuses to move a task under a read-only or a disabled phase, and says which locks it', () => {
        for (const flag of ['readonly', 'disabled'] as const) {
            const tasks: GanttTaskLike[] = [
                { key: 'P', label: 'Paint', [flag]: true },
                {
                    key: 'p1',
                    parentKey: 'P',
                    label: 'Spray',
                    start: '2026-12-10',
                    end: '2026-12-10',
                },
                { key: 'q', label: 'Polish', start: '2026-12-10', end: '2026-12-10' },
            ];
            expect(ganttLocked(tasks, 'p1')).toBe('P');
            expect(ganttLocked(tasks, 'P')).toBe('P');
            expect(ganttLocked(tasks, 'q')).toBeNull();
            const moved = ganttMoveDates(tasks, 'p1', {
                start: d('2026-12-11'),
                end: d('2026-12-11'),
            });
            expect(moved).toMatchObject({ refused: 'locked', locked: 'P', pushed: [] });
            expect(moved.places.size).toBe(0);
        }
    });

    it('pushes nested phases that share a first leaf to one result, whatever the task order', () => {
        const plan: GanttTaskLike[] = [
            { key: 'A', label: 'Strip', start: '2026-12-07', end: '2026-12-07' },
            { key: 'O', label: 'Overhaul', dependsOn: ['A'] },
            { key: 'I', label: 'Brakes', parentKey: 'O', dependsOn: [{ key: 'A', lag: 1 }] },
            { key: 'i1', label: 'Bleed', parentKey: 'I', start: '2026-12-09', end: '2026-12-09' },
            { key: 'o1', label: 'Tune', parentKey: 'O', start: '2026-12-10', end: '2026-12-10' },
        ];
        const orders = [plan, [...plan].reverse(), [0, 2, 1, 3, 4].map((at) => plan[at]!)];
        const results = new Set(
            orders.map((order) => {
                const moved = ganttMoveDates(order, 'A', {
                    start: d('2026-12-09'),
                    end: d('2026-12-09'),
                });
                const pushed = moved.pushed.map((one) => `${one.key}:${one.start}..${one.end}`);
                return `${moved.refused ?? ''} ${pushed.sort().join(' ')}`;
            }),
        );
        expect(results.size).toBe(1);
    });

    it('builds a lock lookup that reads each task as it is asked', () => {
        const tasks: GanttTaskLike[] = [
            { key: 'P', label: 'Paint' },
            { key: 'p1', parentKey: 'P', label: 'Spray', start: '2026-12-10', end: '2026-12-10' },
        ];
        const locks = ganttLocks(tasks);
        expect(locks('p1')).toBeNull();
        tasks[0]!.readonly = true;
        expect(locks('p1')).toBe('P');
        expect(locks('P')).toBe('P');
        expect(locks('missing')).toBeNull();
        expect(ganttLocked(tasks, 'p1')).toBe('P');
    });
});
