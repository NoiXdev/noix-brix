import { describe, expect, it } from 'vitest';
import type { JsonPath } from './jsonLines';
import { JSON_SEARCH_LIMIT, jsonSearch } from './jsonSearch';

const job = {
    job: 1042,
    status: 'ready',
    customer: { name: 'Mara Linden', phone: '0170 555 0142' },
    parts: ['Brake pads, front', 'Brake cable'],
    paid: false,
};

describe('jsonSearch', () => {
    it('finds keys and primitive values, case-insensitively, in drawing order', () => {
        expect(jsonSearch(job, 'brake')).toEqual([
            { path: ['parts', 0], part: 'value', start: 1, end: 6 },
            { path: ['parts', 1], part: 'value', start: 1, end: 6 },
        ]);
        expect(jsonSearch(job, 'NAME')).toEqual([
            { path: ['customer', 'name'], part: 'key', start: 1, end: 5 },
        ]);
        expect(jsonSearch(job, 'JOB')).toEqual([{ path: ['job'], part: 'key', start: 1, end: 4 }]);
        expect(jsonSearch(job, '104')).toEqual([
            { path: ['job'], part: 'value', start: 0, end: 3 },
        ]);
        expect(jsonSearch(job, 'fals')).toEqual([
            { path: ['paid'], part: 'value', start: 0, end: 4 },
        ]);
    });

    it('never hits the quotes a key or a string is drawn in', () => {
        expect(jsonSearch(job, '"')).toEqual([]);
        expect(jsonSearch({ note: 'say "hi"' }, '"hi')).toEqual([
            { path: ['note'], part: 'value', start: 6, end: 9 },
        ]);
    });

    it('finds every hit in one token, without overlap', () => {
        expect(jsonSearch({ tyre: 'aaaa' }, 'aa')).toEqual([
            { path: ['tyre'], part: 'value', start: 1, end: 3 },
            { path: ['tyre'], part: 'value', start: 3, end: 5 },
        ]);
    });

    it('hits nothing for an empty query', () => {
        expect(jsonSearch(job, '')).toEqual([]);
    });

    it('searches the key of a masked value, never the value, and nothing below it', () => {
        const isMasked = (path: JsonPath) => ['customer.phone', 'parts'].includes(path.join('.'));
        expect(jsonSearch(job, '0170', { isMasked })).toEqual([]);
        expect(jsonSearch(job, 'phone', { isMasked })).toEqual([
            { path: ['customer', 'phone'], part: 'key', start: 1, end: 6 },
        ]);
        expect(jsonSearch(job, 'brake', { isMasked })).toEqual([]);
        expect(jsonSearch(job, 'parts', { isMasked })).toEqual([
            { path: ['parts'], part: 'key', start: 1, end: 6 },
        ]);
    });

    it('searches a masked root not at all', () => {
        expect(jsonSearch('Mara Linden', 'mara', { isMasked: () => true })).toEqual([]);
    });

    it('stops at the limit', () => {
        const many = Array.from({ length: JSON_SEARCH_LIMIT + 10 }, () => 'chain');
        expect(jsonSearch(many, 'chain')).toHaveLength(JSON_SEARCH_LIMIT);
        expect(jsonSearch(many, 'chain', { limit: 2 })).toHaveLength(2);
    });

    it('reads a limit that is not a count as a count', () => {
        const many = Array.from({ length: 10 }, () => 'chain');
        expect(jsonSearch(many, 'chain', { limit: -1 })).toEqual([]);
        expect(jsonSearch(many, 'chain', { limit: 2.7 })).toHaveLength(2);
        expect(jsonSearch(many, 'chain', { limit: Number.NaN })).toHaveLength(10);
    });

    it('searches no hole of a sparse array, and keeps the items their index', () => {
        // eslint-disable-next-line no-sparse-arrays
        const rack = ['Roadster', , 'Tourer'];
        expect(jsonSearch(rack, 'null')).toEqual([]);
        expect(jsonSearch(rack, 'tourer')).toEqual([
            { path: [2], part: 'value', start: 1, end: 7 },
        ]);
    });

    it('never loops on a cycle and goes no deeper than the viewer draws', () => {
        const loop: Record<string, unknown> = { name: 'loop' };
        loop.self = loop;
        expect(jsonSearch(loop, 'loop')).toEqual([
            { path: ['name'], part: 'value', start: 1, end: 5 },
        ]);
        let deep: unknown = 'needle';
        for (let i = 0; i < 150; i++) deep = [deep];
        expect(jsonSearch(deep, 'needle')).toEqual([]);
    });

    it('draws a value the way the viewer draws it', () => {
        expect(jsonSearch({ gone: undefined, list: [undefined] }, 'null')).toEqual([
            { path: ['list', 0], part: 'value', start: 0, end: 4 },
        ]);
    });
});
