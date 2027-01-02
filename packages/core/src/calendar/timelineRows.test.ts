import { describe, expect, it } from 'vitest';
import {
    TIMELINE_ROWS_STEP,
    timelineAxis,
    timelineCarryKey,
    timelineCarryStep,
    timelineClamp,
    timelineClock,
    timelineDrag,
    timelineFits,
    timelineFocusKey,
    timelineFocusMove,
    timelineForm,
    timelineHourMarks,
    timelineFreeLane,
    timelineHitBounds,
    timelineLanes,
    timelineMixed,
    timelineMinutes,
    timelineRowPlace,
    timelineRunAxis,
    timelineRunSpan,
    timelineShare,
    timelineSnap,
    timelineSpan,
    timelineStep,
    timelineWords,
} from './timelineRows';

const key = (name: string, extra: Partial<KeyboardEvent> = {}) => ({
    key: name,
    shiftKey: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    ...extra,
});

const rows = [
    { id: 'a', window: { start: 9 * 60, end: 15 * 60 } },
    { id: 'b', window: { start: 13 * 60, end: 14 * 60 } },
    { id: 'c', window: { start: 13 * 60, end: 17 * 60 } },
];

describe('timelineMinutes and timelineClock', () => {
    it('reads HH:MM and 24:00, and refuses anything else', () => {
        expect(timelineMinutes('09:30')).toBe(570);
        expect(timelineMinutes('9:05')).toBe(545);
        expect(timelineMinutes('00:00')).toBe(0);
        expect(timelineMinutes('24:00')).toBe(1440);
        expect(timelineMinutes('24:01')).toBeNull();
        expect(timelineMinutes('25:00')).toBeNull();
        expect(timelineMinutes('12:60')).toBeNull();
        expect(timelineMinutes('noon')).toBeNull();
        expect(timelineMinutes(570)).toBeNull();
    });

    it('writes minutes back, clamped to the day', () => {
        expect(timelineClock(570)).toBe('09:30');
        expect(timelineClock(1440)).toBe('24:00');
        expect(timelineClock(-5)).toBe('00:00');
        expect(timelineClock(2000)).toBe('24:00');
    });

    it('reads a span only when its end is after its start', () => {
        expect(timelineSpan('09:00', '15:00')).toEqual({ start: 540, end: 900 });
        expect(timelineSpan('15:00', '09:00')).toBeNull();
        expect(timelineSpan('09:00', '09:00')).toBeNull();
        expect(timelineSpan('x', '09:00')).toBeNull();
    });
});

describe('timelineStep and timelineSnap', () => {
    it('keeps a usable step and falls back to the quarter hour', () => {
        expect(timelineStep()).toBe(TIMELINE_ROWS_STEP);
        expect(timelineStep(5)).toBe(5);
        expect(timelineStep(0)).toBe(15);
        expect(timelineStep(7.5)).toBe(15);
        expect(timelineStep(2000)).toBe(15);
    });

    it('snaps to the nearest step', () => {
        expect(timelineSnap(547, 15)).toBe(540);
        expect(timelineSnap(548, 15)).toBe(555);
        expect(timelineSnap(548, 0)).toBe(555);
    });
});

describe('timelineClamp and timelineFits', () => {
    const window = { start: 540, end: 900 };

    it('pushes a span in from the side it overhangs, its length kept', () => {
        expect(timelineClamp({ start: 500, end: 560 }, window)).toEqual({ start: 540, end: 600 });
        expect(timelineClamp({ start: 880, end: 940 }, window)).toEqual({ start: 840, end: 900 });
        expect(timelineClamp({ start: 600, end: 660 }, window)).toEqual({ start: 600, end: 660 });
    });

    it('cuts a span longer than the window to the window', () => {
        expect(timelineClamp({ start: 500, end: 1000 }, window)).toEqual(window);
    });

    it('says whether a window holds a length', () => {
        expect(timelineFits(window, 360)).toBe(true);
        expect(timelineFits(window, 361)).toBe(false);
    });
});

describe('timelineAxis, timelineHourMarks and timelineShare', () => {
    it('rounds the windows out to whole hours', () => {
        expect(
            timelineAxis([
                { id: 'a', window: { start: 9 * 60 + 30, end: 15 * 60 } },
                { id: 'b', window: { start: 13 * 60, end: 16 * 60 + 10 } },
            ]),
        ).toEqual({ start: 540, end: 1020 });
    });

    it('takes a given axis and has a default without rows', () => {
        expect(timelineAxis(rows, { start: 420, end: 1200 })).toEqual({ start: 420, end: 1200 });
        expect(timelineAxis(rows, { start: 600, end: 600 })).toEqual({ start: 540, end: 1020 });
        expect(timelineAxis([])).toEqual({ start: 480, end: 1080 });
    });

    it('marks each whole hour, the ends included', () => {
        expect(timelineHourMarks({ start: 540, end: 720 })).toEqual([540, 600, 660, 720]);
        expect(timelineHourMarks({ start: 550, end: 700 })).toEqual([600, 660]);
    });

    it('places a time as a share of the axis', () => {
        expect(timelineShare(600, { start: 540, end: 660 })).toBe(0.5);
        expect(timelineShare(400, { start: 540, end: 660 })).toBe(0);
        expect(timelineShare(800, { start: 540, end: 660 })).toBe(1);
        expect(timelineShare(800, { start: 540, end: 540 })).toBe(0);
    });
});

describe('timelineLanes', () => {
    it('stacks overlapping spans into the fewest lanes', () => {
        const spans = [
            { id: 'x', start: 540, end: 660 },
            { id: 'y', start: 600, end: 720 },
            { id: 'z', start: 660, end: 780 },
            { id: 'w', start: 800, end: 860 },
        ];
        const { lanes, count } = timelineLanes(spans, (span) => span.id);
        expect(count).toBe(2);
        expect(Object.fromEntries(lanes)).toEqual({ x: 0, y: 1, z: 0, w: 0 });
    });

    it('shares a lane between spans that only touch', () => {
        const { count } = timelineLanes([
            { start: 0, end: 60 },
            { start: 60, end: 120 },
        ]);
        expect(count).toBe(1);
    });

    it('puts the longer of two spans that start together first, then keeps the order given', () => {
        const { lanes } = timelineLanes([
            { start: 0, end: 30 },
            { start: 0, end: 90 },
            { start: 0, end: 30 },
        ]);
        expect(Object.fromEntries(lanes)).toEqual({ '0': 1, '1': 0, '2': 2 });
    });

    it('gives an unusable span lane 0, takes no room for it and has one lane at least', () => {
        const { lanes, count } = timelineLanes([{ start: 60, end: 60 }]);
        expect(lanes.get('0')).toBe(0);
        expect(count).toBe(1);
        expect(timelineLanes([]).count).toBe(1);
    });
});

describe('timelineHitBounds', () => {
    const window = { start: 480, end: 1020 };

    it('takes the whole window for a block alone in its lane', () => {
        const span = { start: 600, end: 615, lane: 0 };
        expect(timelineHitBounds([span], span, window)).toEqual(window);
    });

    it('stops halfway across the gap to the nearest neighbour on each side', () => {
        const left = { start: 540, end: 570, lane: 0 };
        const span = { start: 600, end: 615, lane: 0 };
        const right = { start: 630, end: 660, lane: 0 };
        const far = { start: 700, end: 720, lane: 0 };
        expect(timelineHitBounds([left, span, right, far], span, window)).toEqual({
            start: 585,
            end: 622.5,
        });
    });

    it('stops at a neighbour it touches, and ignores other lanes and unusable spans', () => {
        const touching = { start: 570, end: 600, lane: 0 };
        const span = { start: 600, end: 615, lane: 0 };
        const other = { start: 615, end: 630, lane: 1 };
        const broken = { start: Number.NaN, end: 640, lane: 0 };
        expect(timelineHitBounds([touching, span, other, broken], span, window)).toEqual({
            start: 600,
            end: 1020,
        });
    });

    it('always holds the block, even one outside its window', () => {
        const span = { start: 1010, end: 1030, lane: 0 };
        expect(timelineHitBounds([span], span, window)).toEqual({ start: 480, end: 1030 });
    });
});

describe('timelineFreeLane', () => {
    // 09:00-10:00, 09:30-11:00 and 10:00-12:00 sit in lanes 0, 1 and 0 at rest.
    const rest = [
        { id: 'a', start: 540, end: 600 },
        { id: 'b', start: 570, end: 660 },
        { id: 'c', start: 600, end: 720 },
    ];

    it('keeps the others in their lanes while one moves, and gives it a lane of its own', () => {
        const { lanes } = timelineLanes(rest, (span) => span.id);
        expect(Object.fromEntries(lanes)).toEqual({ a: 0, b: 1, c: 0 });
        const others = rest
            .filter((span) => span.id !== 'a')
            .map((span) => ({ ...span, lane: lanes.get(span.id)! }));
        // Carried 15 minutes later, 09:15-10:15 meets b in lane 1 and c in lane 0: a third lane.
        expect(timelineFreeLane(others, { start: 555, end: 615 })).toBe(2);
        // Back at rest it takes lane 0 again, and c stays in lane 0 throughout.
        expect(timelineFreeLane(others, { start: 540, end: 600 })).toBe(0);
    });

    it('takes the lowest lane free, and a touch is no overlap', () => {
        const placed = [
            { start: 0, end: 60, lane: 0 },
            { start: 60, end: 120, lane: 1 },
        ];
        expect(timelineFreeLane(placed, { start: 60, end: 90 })).toBe(0);
        expect(timelineFreeLane(placed, { start: 30, end: 90 })).toBe(2);
        expect(timelineFreeLane([{ start: 60, end: 60, lane: 0 }], { start: 0, end: 120 })).toBe(0);
        expect(timelineFreeLane([], { start: 0, end: 60 })).toBe(0);
    });
});

describe('timelineDrag', () => {
    const window = { start: 540, end: 900 };
    const span = { start: 600, end: 660 };

    it('moves a whole block by a snapped delta, inside the window', () => {
        expect(timelineDrag(span, 'move', 23, window, 15)).toEqual({ start: 630, end: 690 });
        expect(timelineDrag(span, 'move', -200, window, 15)).toEqual({ start: 540, end: 600 });
        expect(timelineDrag(span, 'move', 400, window, 15)).toEqual({ start: 840, end: 900 });
    });

    it('moves an edge alone, at least one step from the other', () => {
        expect(timelineDrag(span, 'start', -31, window, 15)).toEqual({ start: 570, end: 660 });
        expect(timelineDrag(span, 'start', 120, window, 15)).toEqual({ start: 645, end: 660 });
        expect(timelineDrag(span, 'start', -600, window, 15)).toEqual({ start: 540, end: 660 });
        expect(timelineDrag(span, 'end', 50, window, 15)).toEqual({ start: 600, end: 705 });
        expect(timelineDrag(span, 'end', -120, window, 15)).toEqual({ start: 600, end: 615 });
        expect(timelineDrag(span, 'end', 600, window, 15)).toEqual({ start: 600, end: 900 });
    });

    it('reads a delta that is not a number as none', () => {
        expect(timelineDrag(span, 'move', Number.NaN, window, 15)).toEqual(span);
    });

    it('moves nothing by less than half a step, off the step or past the window', () => {
        const odd = { start: 607, end: 667 };
        const past = { start: 840, end: 930 };
        for (const kind of ['move', 'start', 'end'] as const) {
            for (const delta of [0, 7, -7]) {
                expect(timelineDrag(odd, kind, delta, window, 15)).toEqual(odd);
                expect(timelineDrag(past, kind, delta, window, 15)).toEqual(past);
            }
        }
        expect(timelineDrag(odd, 'move', 8, window, 15)).toEqual({ start: 615, end: 675 });
        expect(timelineDrag(past, 'move', 8, window, 15)).toEqual({ start: 810, end: 900 });
        expect(timelineDrag(past, 'end', -8, window, 15)).toEqual({ start: 840, end: 900 });
    });
});

describe('timelineRowPlace', () => {
    it('lands in the target row when its window holds the block, clamped', () => {
        expect(timelineRowPlace(rows, { rowId: 'a', start: 540, end: 600 }, 'c')).toEqual({
            rowId: 'c',
            start: 780,
            end: 840,
        });
    });

    it('stays in its own row when the target cannot hold it, or is unknown', () => {
        expect(timelineRowPlace(rows, { rowId: 'a', start: 840, end: 960 }, 'b')).toEqual({
            rowId: 'a',
            start: 780,
            end: 900,
        });
        expect(timelineRowPlace(rows, { rowId: 'a', start: 600, end: 660 }, null)).toEqual({
            rowId: 'a',
            start: 600,
            end: 660,
        });
    });
});

describe('timelineCarryKey and timelineCarryStep', () => {
    it('reads the arrows in the reading direction, Shift turning left and right into the end', () => {
        expect(timelineCarryKey(key('ArrowRight'), false)).toBe('later');
        expect(timelineCarryKey(key('ArrowRight'), true)).toBe('earlier');
        expect(timelineCarryKey(key('ArrowLeft', { shiftKey: true }), false)).toBe('end-earlier');
        expect(timelineCarryKey(key('ArrowLeft', { shiftKey: true }), true)).toBe('end-later');
        expect(timelineCarryKey(key('ArrowUp'), false)).toBe('row-up');
        expect(timelineCarryKey(key('ArrowDown'), false)).toBe('row-down');
        expect(timelineCarryKey(key('ArrowDown', { shiftKey: true }), false)).toBeNull();
        expect(timelineCarryKey(key('ArrowRight', { altKey: true }), false)).toBeNull();
        expect(timelineCarryKey(key('Home'), false)).toBeNull();
    });

    it('moves a step and clamps at the window', () => {
        const place = { rowId: 'a', start: 600, end: 660 };
        expect(timelineCarryStep(rows, place, 'later', 15)).toEqual({
            ...place,
            start: 615,
            end: 675,
        });
        expect(timelineCarryStep(rows, place, 'earlier', 15)).toEqual({
            ...place,
            start: 585,
            end: 645,
        });
        const last = { rowId: 'a', start: 840, end: 900 };
        expect(timelineCarryStep(rows, last, 'later', 15)).toBe(last);
    });

    it('snaps a block off the step onto it first', () => {
        const place = { rowId: 'a', start: 607, end: 667 };
        expect(timelineCarryStep(rows, place, 'later', 15).start).toBe(615);
        expect(timelineCarryStep(rows, place, 'earlier', 15).start).toBe(600);
    });

    it('moves the end, never closer than a step to the start or past the window', () => {
        const place = { rowId: 'a', start: 600, end: 615 };
        expect(timelineCarryStep(rows, place, 'end-later', 15).end).toBe(630);
        expect(timelineCarryStep(rows, place, 'end-earlier', 15)).toBe(place);
        const late = { rowId: 'a', start: 840, end: 900 };
        expect(timelineCarryStep(rows, late, 'end-later', 15)).toBe(late);
    });

    it('goes to the nearest row that holds the block, skipping one that cannot', () => {
        const place = { rowId: 'a', start: 540, end: 660 };
        expect(timelineCarryStep(rows, place, 'row-down', 15)).toEqual({
            rowId: 'c',
            start: 780,
            end: 900,
        });
        expect(timelineCarryStep(rows, place, 'row-up', 15)).toBe(place);
        const back = { rowId: 'c', start: 900, end: 960 };
        expect(timelineCarryStep(rows, back, 'row-up', 15)).toEqual({
            rowId: 'b',
            start: 780,
            end: 840,
        });
    });

    it('leaves a place in an unknown row as it is', () => {
        const place = { rowId: 'zz', start: 540, end: 600 };
        expect(timelineCarryStep(rows, place, 'later', 15)).toBe(place);
    });
});

describe('timelineFocusKey and timelineFocusMove', () => {
    const blocks = [
        { id: 'a2', rowId: 'a', start: 700 },
        { id: 'a1', rowId: 'a', start: 540 },
        { id: 'a3', rowId: 'a', start: 800 },
        { id: 'c1', rowId: 'c', start: 780 },
        { id: 'c2', rowId: 'c', start: 900 },
    ];
    const order = ['a', 'b', 'c'];

    it('reads the arrows in the reading direction, Home and End, and nothing with a modifier', () => {
        expect(timelineFocusKey(key('ArrowLeft'), false)).toBe('previous');
        expect(timelineFocusKey(key('ArrowLeft'), true)).toBe('next');
        expect(timelineFocusKey(key('Home'), false)).toBe('first');
        expect(timelineFocusKey(key('End'), false)).toBe('last');
        expect(timelineFocusKey(key('ArrowUp', { shiftKey: true }), false)).toBeNull();
        expect(timelineFocusKey(key('Enter'), false)).toBeNull();
    });

    it('walks a row by start and clamps at its ends', () => {
        expect(timelineFocusMove(order, blocks, 'a1', 'next')).toBe('a2');
        expect(timelineFocusMove(order, blocks, 'a1', 'previous')).toBe('a1');
        expect(timelineFocusMove(order, blocks, 'a3', 'next')).toBe('a3');
        expect(timelineFocusMove(order, blocks, 'a2', 'first')).toBe('a1');
        expect(timelineFocusMove(order, blocks, 'a2', 'last')).toBe('a3');
    });

    it('goes to the nearest row with a block, to the block closest in time', () => {
        expect(timelineFocusMove(order, blocks, 'a3', 'down')).toBe('c1');
        expect(timelineFocusMove(order, blocks, 'c2', 'up')).toBe('a3');
        expect(timelineFocusMove(order, blocks, 'a1', 'up')).toBe('a1');
        expect(timelineFocusMove(order, blocks, 'missing', 'up')).toBeNull();
    });
});

describe('timelineWords', () => {
    it('names a block by its title, its row and its times', () => {
        expect(timelineWords('Wheel truing', 'Bench 1', { start: 540, end: 600 })).toEqual({
            title: 'Wheel truing',
            row: 'Bench 1',
            start: '09:00',
            end: '10:00',
        });
    });
});

describe('timelineForm', () => {
    it('reads the first time as a clock or as an instant', () => {
        expect(timelineForm('09:00')).toBe('clock');
        expect(timelineForm('24:00')).toBe('clock');
        expect(timelineForm(undefined)).toBe('clock');
        expect(timelineForm('later')).toBe('clock');
        expect(timelineForm('2027-10-22T18:00:00+02:00')).toBe('instant');
        expect(timelineForm(1_800_000_000_000)).toBe('instant');
        expect(timelineForm(Number.NaN)).toBe('clock');
    });
});

describe('timelineRunAxis and timelineRunSpan', () => {
    const ZONE = 'Europe/Berlin';
    const windows = [
        { start: '2027-10-22T18:00+02:00', end: '2027-10-23T08:00+02:00' },
        { start: '2027-10-22T22:00+02:00', end: '2027-10-23T10:00+02:00' },
        { start: '09:00', end: '15:00' },
    ];

    it('runs from the earliest window to the latest, or over the given axis', () => {
        const run = timelineRunAxis(windows, undefined, ZONE);
        expect(run.days).toEqual(['2027-10-22', '2027-10-23']);
        expect(run.total).toBe(960);
        const given = timelineRunAxis(
            windows,
            { start: '2027-10-22T20:00+02:00', end: '2027-10-23T06:00+02:00' },
            ZONE,
        );
        expect(given.total).toBe(600);
        // A given axis that does not read falls back to the windows'.
        expect(timelineRunAxis(windows, { start: 'x', end: 'y' }, ZONE).total).toBe(960);
    });

    it('reads a span as real minutes from the run, through the night the clocks go back', () => {
        const run = timelineRunAxis(
            [{ start: '2027-10-30T20:00+02:00', end: '2027-10-31T06:00+01:00' }],
            null,
            ZONE,
        );
        expect(run.total).toBe(660);
        expect(
            timelineRunSpan(run, '2027-10-31T02:30:00+02:00', '2027-10-31T02:30:00+01:00'),
        ).toEqual({ start: 390, end: 450 });
        expect(timelineRunSpan(run, '2027-10-31T02:30:00+01:00', '2027-10-31T02:30:00+02:00')).toBe(
            null,
        );
        expect(timelineRunSpan(run, '09:00', '10:00')).toBe(null);
    });
});

describe('timelineMixed', () => {
    it('finds a time in the other form', () => {
        expect(timelineMixed('clock', ['09:00', '10:00', undefined])).toBe(false);
        expect(timelineMixed('clock', ['09:00', '2027-10-22T18:00:00+02:00'])).toBe(true);
        expect(timelineMixed('instant', ['2027-10-22T18:00:00+02:00', 1_800_000_000_000])).toBe(
            false,
        );
        expect(timelineMixed('instant', ['2027-10-22T18:00:00+02:00', '09:00'])).toBe(true);
    });
});
