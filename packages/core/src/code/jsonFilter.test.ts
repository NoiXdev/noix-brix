import { describe, expect, it } from 'vitest';
import {
    JSON_FILTER_DEPTH_LIMIT,
    JSON_FILTER_NESTING_LIMIT,
    JSON_FILTER_RESULT_LIMIT,
    JSON_FILTER_WORK_LIMIT,
    evaluateJsonFilter,
    parseJsonFilter,
    type JsonFilterError,
    type JsonFilterProgram,
} from './jsonFilter';
import type { JsonPath } from './jsonLines';

const job = {
    job: 1042,
    status: 'ready',
    customer: { name: 'Mara Linden', phone: '0170 555 0142' },
    tasks: [
        { title: 'Replace brake pads', part: 'Brake pads, disc', minutes: 25 },
        { title: 'True the wheel', part: null, minutes: 40 },
        { title: 'Wrap the bar tape', part: 'Bar tape', minutes: 15 },
    ],
    'rate.eur': 62,
    paid: false,
};

function program(text: string): JsonFilterProgram {
    const parsed = parseJsonFilter(text);
    if ('error' in parsed) throw new Error(`${text}: ${JSON.stringify(parsed.error)}`);
    return parsed;
}

function error(text: string): JsonFilterError {
    const parsed = parseJsonFilter(text);
    if (!('error' in parsed)) throw new Error(`${text} parsed`);
    return parsed.error;
}

const values = (text: string, value: unknown = job) =>
    evaluateJsonFilter(program(text), value).results.map((result) => result.value);
const paths = (text: string, value: unknown = job) =>
    evaluateJsonFilter(program(text), value).results.map((result) => result.path);

describe('parseJsonFilter', () => {
    it('reads identity, fields, quoted keys, indices and iteration', () => {
        expect(values('.')).toEqual([job]);
        expect(values('.status')).toEqual(['ready']);
        expect(values('.customer.name')).toEqual(['Mara Linden']);
        expect(values('."rate.eur"')).toEqual([62]);
        expect(values('.["rate.eur"]')).toEqual([62]);
        expect(values('.customer["name"]')).toEqual(['Mara Linden']);
        expect(values('.tasks[0].minutes')).toEqual([25]);
        expect(values('.tasks[-1].minutes')).toEqual([15]);
        expect(values('.tasks[].minutes')).toEqual([25, 40, 15]);
        expect(values('.tasks.[1].minutes')).toEqual([40]);
    });

    it('reads a pipe, parentheses, keys and length', () => {
        expect(values('.tasks[] | .title')).toEqual([
            'Replace brake pads',
            'True the wheel',
            'Wrap the bar tape',
        ]);
        expect(values('(.tasks | .[0]) | .minutes')).toEqual([25]);
        expect(values('.customer | keys')).toEqual([['name', 'phone']]);
        expect(values('.tasks | keys')).toEqual([[0, 1, 2]]);
        expect(values('.tasks | length')).toEqual([3]);
        expect(values('.status | length')).toEqual([5]);
        expect(values('.customer | length')).toEqual([2]);
        expect(values('.missing | length')).toEqual([0]);
    });

    it('reads select with comparisons, and, or, not and a bare path', () => {
        expect(values('.tasks[] | select(.minutes > 20) | .title')).toEqual([
            'Replace brake pads',
            'True the wheel',
        ]);
        expect(values('.tasks[] | select(.minutes >= 25 and .minutes <= 25) | .minutes')).toEqual([
            25,
        ]);
        expect(values('.tasks[] | select(.minutes < 20 or .minutes == 40) | .minutes')).toEqual([
            40, 15,
        ]);
        expect(values('.tasks[] | select(.part != null) | .minutes')).toEqual([25, 15]);
        expect(values('.tasks[] | select(.part) | .minutes')).toEqual([25, 15]);
        expect(values('.tasks[] | select(.part | not) | .minutes')).toEqual([40]);
        expect(values('.tasks[] | select((.minutes > 20) | not) | .minutes')).toEqual([15]);
        expect(values('.tasks[] | select(.title == "True the wheel") | .minutes')).toEqual([40]);
        expect(values('select(.paid == false) | .job')).toEqual([1042]);
        expect(values('select(.paid) | .job')).toEqual([]);
    });

    it('reads recursive descent, with brackets after it', () => {
        const small = { bike: { make: 'Riverside', tyres: [28, 32] } };
        expect(values('..', small)).toEqual([
            small,
            small.bike,
            'Riverside',
            small.bike.tyres,
            28,
            32,
        ]);
        expect(paths('..', small)).toEqual([
            [],
            ['bike'],
            ['bike', 'make'],
            ['bike', 'tyres'],
            ['bike', 'tyres', 0],
            ['bike', 'tyres', 1],
        ]);
        expect(values('.. | select(. == 32)', small)).toEqual([32]);
        expect(values('..[]', { a: [1] })).toEqual([[1], 1]);
    });

    it('reads number and string literals with their escapes', () => {
        expect(values('select(.n == -1.5e1) | .n', { n: -15 })).toEqual([-15]);
        expect(values('select(.s == "a\\"b\\u00e9") | .s', { s: 'a"bé' })).toEqual(['a"bé']);
    });

    it('treats an empty expression as unfinished', () => {
        expect(error('')).toEqual({ position: 0, reason: 'end' });
        expect(error('   ')).toEqual({ position: 3, reason: 'end' });
    });

    it.each([
        ['.tasks[', 7, 'end'],
        ['.tasks |', 8, 'end'],
        ['select(.a ==', 12, 'end'],
        ['select(.a', 9, 'end'],
        ['.tasks]', 6, 'unexpected'],
        ['.a .b', 3, 'unexpected'],
        ['.a !', 3, 'unexpected'],
        ['.a & .b', 3, 'unexpected'],
        ['"bar', 0, 'string'],
        ['select(.a == "bar)', 13, 'string'],
    ] as const)('reports %j at %i as %s', (text, position, reason) => {
        expect(error(text)).toEqual({ position, reason });
    });

    it.each([
        ['.a, .b', 2],
        ['.minutes + 5', 9],
        ['.a - 1', 3],
        ['.a?', 2],
        ['.a = 1', 3],
        ['.a |= 1', 3],
        ['.a // "none"', 3],
        ['.tasks[1:2]', 8],
        ['.tasks[.n]', 7],
        ['{job: .job}', 0],
        ['[.job]', 0],
        ['$job', 0],
        ['map(.title)', 0],
        ['.a | not', 5],
        ['.a == 1', 3],
        ['42', 0],
        ['"text"', 0],
        ['true', 0],
        ['@base64', 0],
        ['select(.tasks[] == 1)', 13],
        ['select(.. == 1)', 7],
        ['select(1 == .a)', 7],
        ['select(.a == .b)', 13],
        ['.tasks[0.5]', 7],
        ['"a\\(.b)"', 0],
    ] as const)('reports %j as unsupported at %i', (text, position) => {
        expect(error(text)).toEqual({ position, reason: 'unsupported' });
    });

    it('refuses nesting past its limit', () => {
        const deep = '('.repeat(JSON_FILTER_NESTING_LIMIT + 1) + '.' + ')'.repeat(40);
        expect(error(deep).reason).toBe('depth');
        const fine =
            '('.repeat(JSON_FILTER_NESTING_LIMIT) + '.' + ')'.repeat(JSON_FILTER_NESTING_LIMIT);
        expect('error' in parseJsonFilter(fine)).toBe(false);
    });
});

describe('evaluateJsonFilter', () => {
    it('keeps each result’s path in the document, and none for a computed value', () => {
        expect(paths('.tasks[].minutes')).toEqual([
            ['tasks', 0, 'minutes'],
            ['tasks', 1, 'minutes'],
            ['tasks', 2, 'minutes'],
        ]);
        expect(paths('.tasks[-1]')).toEqual([['tasks', 2]]);
        expect(paths('.tasks | length')).toEqual([undefined]);
        expect(paths('.customer | keys')).toEqual([undefined]);
    });

    it('yields no result for a miss, as jq does with ?, and null for an absent key', () => {
        expect(values('.status.name')).toEqual([]);
        expect(values('.status[0]')).toEqual([]);
        expect(values('.job[]')).toEqual([]);
        expect(values('.paid | length')).toEqual([]);
        expect(values('.job | keys')).toEqual([]);
        expect(values('.missing')).toEqual([null]);
        expect(values('.missing.deeper')).toEqual([null]);
        expect(values('.tasks[9]')).toEqual([null]);
        expect(values('.tasks[] | .part | length')).toEqual([16, 0, 8]);
        expect(values('select(.missing.deeper > 1)')).toEqual([]);
    });

    it('treats a miss in a condition as not matching', () => {
        expect(values('.tasks[] | select(.title.x == 1)')).toEqual([]);
    });

    it('compares across types in jq’s order', () => {
        const mixed = [null, false, true, 0, 'a', [1], { b: 1 }];
        expect(values('.[] | select(. < 0)', mixed)).toEqual([null, false, true]);
        expect(values('.[] | select(. > "a")', mixed)).toEqual([[1], { b: 1 }]);
        expect(values('.[] | select(. == true)', mixed)).toEqual([true]);
        expect(values('.[] | select(. != null)', mixed)).toHaveLength(6);
    });

    it('stops at the result limit and says so', () => {
        const many = { parts: Array.from({ length: JSON_FILTER_RESULT_LIMIT + 5 }, (_, i) => i) };
        const out = evaluateJsonFilter(program('.parts[]'), many);
        expect(out.results).toHaveLength(JSON_FILTER_RESULT_LIMIT);
        expect(out.truncated).toBe(true);
        const exact = { parts: Array.from({ length: JSON_FILTER_RESULT_LIMIT }, (_, i) => i) };
        expect(evaluateJsonFilter(program('.parts[]'), exact).truncated).toBe(false);
        const small = evaluateJsonFilter(program('.parts[]'), many, { limit: 3 });
        expect(small.results.map((result) => result.value)).toEqual([0, 1, 2]);
        expect(small.truncated).toBe(true);
    });

    it('reads a limit that is not a count as a count, never slicing from the end', () => {
        const many = { parts: Array.from({ length: 10 }, (_, i) => i) };
        const run = (limit: number) =>
            evaluateJsonFilter(program('.parts[]'), many, { limit }).results.map((r) => r.value);
        expect(run(-1)).toEqual([]);
        expect(run(2.7)).toEqual([0, 1]);
        expect(run(Number.NaN)).toHaveLength(10);
        // A limit that is not a number leaves the work bound where it is.
        const huge = Array.from({ length: JSON_FILTER_WORK_LIMIT + 1 }, (_, i) => i);
        const out = evaluateJsonFilter(program('.[] | select(. == 100000)'), huge, {
            limit: Number.NaN,
        });
        expect(out.truncated).toBe(true);
        expect(out.results).toEqual([]);
    });

    it('leaves a hole in a sparse array out of .[], .., keys and length, as the viewer does', () => {
        // eslint-disable-next-line no-sparse-arrays
        const rack = { bikes: ['Roadster', , 'Tourer', ,] };
        expect(values('.bikes[]', rack)).toEqual(['Roadster', 'Tourer']);
        expect(evaluateJsonFilter(program('.bikes[]'), rack).results.map((r) => r.path)).toEqual([
            ['bikes', 0],
            ['bikes', 2],
        ]);
        const keys = values('.bikes | keys', rack)[0] as unknown[];
        expect(keys).toEqual([0, 2]);
        expect(Object.keys(keys)).toHaveLength(2);
        expect(values('.bikes | length', rack)).toEqual([2]);
        expect(values('.bikes | .. | select(. == null)', rack)).toEqual([]);
        // An index still reads a hole, as null.
        expect(values('.bikes[1]', rack)).toEqual([null]);
    });

    it('stops iterating a long array at the work limit', () => {
        const long = new Array<number>(JSON_FILTER_WORK_LIMIT * 5).fill(1);
        const seen = new Proxy(long, {
            has(target, key) {
                reads += 1;
                return Reflect.has(target, key);
            },
        });
        let reads = 0;
        const out = evaluateJsonFilter(program('.[]'), seen);
        expect(out.truncated).toBe(true);
        expect(reads).toBeLessThanOrEqual(JSON_FILTER_WORK_LIMIT + 1);
    });

    it('caps the final output only: a step before it sees every item', () => {
        const parts = Array.from({ length: 2000 }, (_, i) => ({
            name: `Part ${i}`,
            quantity: i % 20,
        }));
        const out = evaluateJsonFilter(program('.[] | select(.quantity > 18) | .name'), parts);
        expect(out.results).toHaveLength(100);
        expect(out.results.at(-1)?.value).toBe('Part 1999');
        expect(out.truncated).toBe(false);
        const wide = evaluateJsonFilter(program('.[] | select(.quantity > 8) | .name'), parts);
        expect(wide.results).toHaveLength(JSON_FILTER_RESULT_LIMIT);
        expect(wide.truncated).toBe(true);
    });

    it('stops a step past the work limit and says so', () => {
        const huge = Array.from({ length: JSON_FILTER_WORK_LIMIT + 1 }, (_, i) => i);
        const out = evaluateJsonFilter(program('.[] | select(. == 100000)'), huge);
        expect(out.results).toEqual([]);
        expect(out.truncated).toBe(true);
        const fits = huge.slice(0, JSON_FILTER_WORK_LIMIT);
        const all = evaluateJsonFilter(program('.[] | select(. == 99999)'), fits);
        expect(all.results.map((result) => result.value)).toEqual([99999]);
        expect(all.truncated).toBe(false);
    });

    it('bounds a runaway descent: a chain of descents stays within the limit', () => {
        const wide = { rows: Array.from({ length: 200 }, (_, i) => ({ n: i, tags: ['a', 'b'] })) };
        const out = evaluateJsonFilter(program('.. | .. | ..'), wide);
        expect(out.results.length).toBeLessThanOrEqual(JSON_FILTER_RESULT_LIMIT);
        expect(out.truncated).toBe(true);
    });

    it('descends no further than its depth limit and never loops on a cycle', () => {
        const deep = JSON.parse(
            '['.repeat(JSON_FILTER_DEPTH_LIMIT + 20) + ']'.repeat(JSON_FILTER_DEPTH_LIMIT + 20),
        ) as unknown;
        const out = evaluateJsonFilter(program('..'), deep);
        expect(out.results).toHaveLength(JSON_FILTER_DEPTH_LIMIT + 1);
        const loop: Record<string, unknown> = { name: 'Mara Linden' };
        loop.self = loop;
        expect(values('..', loop)).toEqual([loop, 'Mara Linden']);
    });

    describe('with a mask', () => {
        const isMasked = (path: JsonPath) => path.join('.') === 'customer.phone';
        const run = (text: string) => evaluateJsonFilter(program(text), job, { isMasked });

        it('keeps a masked result’s path, so the viewer draws it masked', () => {
            expect(run('.customer.phone').results).toEqual([
                { value: '0170 555 0142', path: ['customer', 'phone'] },
            ]);
            expect(run('..').results.map((result) => result.path)).toContainEqual([
                'customer',
                'phone',
            ]);
        });

        it('never reads into a masked value', () => {
            expect(run('.customer.phone | length').results).toEqual([]);
            expect(run('.customer.phone[0]').results).toEqual([]);
            const masked = (path: JsonPath) => path.join('.') === 'customer';
            const out = evaluateJsonFilter(program('.customer | keys'), job, { isMasked: masked });
            expect(out.results).toEqual([]);
            const below = evaluateJsonFilter(program('.customer.name'), job, { isMasked: masked });
            expect(below.results).toEqual([]);
            const descent = evaluateJsonFilter(program('..'), job, { isMasked: masked });
            expect(descent.results.map((result) => result.path)).not.toContainEqual([
                'customer',
                'name',
            ]);
        });

        it('never matches a masked value in a condition, whatever the operator', () => {
            for (const text of [
                'select(.customer.phone == "0170 555 0142")',
                'select(.customer.phone != "0170 555 0142")',
                'select(.customer.phone != "something else")',
                'select(.customer.phone > "")',
                'select(.customer.phone)',
                'select(.customer.phone | not)',
                '.customer | select(.phone == "0170 555 0142")',
                '.. | select(. == "0170 555 0142")',
            ])
                expect(run(text).results, text).toEqual([]);
        });
    });
});
