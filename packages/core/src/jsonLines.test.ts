import { describe, expect, it, vi } from 'vitest';
import {
    formatJsonPath,
    initialCollapsed,
    jsonLines,
    jsonText,
    matchJsonPath,
    parseJsonPath,
    type JsonLine,
    type JsonViewerMask,
} from './jsonLines';

const job = { job: 1042, customer: { name: 'Mara Linden' }, parts: ['a'], tags: [] };
const none: JsonViewerMask = () => false;
const text = (line: JsonLine) => line.tokens.map((token) => token.text).join('');

describe('jsonLines', () => {
    it('draws keys, strings and numbers as tokens, with folds on non-empty containers', () => {
        const lines = jsonLines(job, { collapsed: new Set(), isMasked: none });
        expect(lines.map((line) => '  '.repeat(line.depth) + text(line))).toEqual([
            '{',
            '  "job": 1042,',
            '  "customer": {',
            '    "name": "Mara Linden"',
            '  },',
            '  "parts": [',
            '    "a"',
            '  ],',
            '  "tags": []',
            '}',
        ]);
        expect(lines[1]!.tokens.map((token) => token.kind)).toEqual([
            'key',
            'punct',
            'number',
            'punct',
        ]);
        expect(lines[3]!.tokens[2]).toEqual({ kind: 'string', text: '"Mara Linden"' });
        expect(lines[0]!.fold).toBe('open');
        expect(lines[2]!.fold).toBe('open');
        expect(lines[8]!.fold).toBeUndefined();
        expect(lines[3]!.path).toEqual(['customer', 'name']);
        expect(lines[9]!.copyValue).toBe(false);
        expect(lines[9]!.copyPath).toBe(false);
    });

    it('draws a folded node with its count and no child line', () => {
        const lines = jsonLines(job, { collapsed: new Set(['parts']), isMasked: none });
        const parts = lines.find((line) => formatJsonPath(line.path) === 'parts')!;
        expect(text(parts)).toBe('"parts": […] 1 item,');
        expect(parts.fold).toBe('closed');
        expect(parts.count).toEqual({ kind: 'items', n: 1 });
        expect(lines.some((line) => line.path.length === 2 && line.path[0] === 'parts')).toBe(
            false,
        );
        const folded = jsonLines(job, { collapsed: new Set(['customer']), isMasked: none });
        expect(text(folded.find((line) => formatJsonPath(line.path) === 'customer')!)).toBe(
            '"customer": {…} 1 key,',
        );
    });

    it('masks a value, and offers no copy value on the lines above it', () => {
        const value = { customer: { name: 'Mara Linden', phone: '0170 555 0142' }, job: 1 };
        const isMasked = vi.fn(none);
        const lines = jsonLines(value, {
            collapsed: new Set(),
            isMasked: (path, v) => isMasked(path, v) || formatJsonPath(path) === 'customer.phone',
        });
        const phone = lines.find((line) => formatJsonPath(line.path) === 'customer.phone')!;
        expect(phone.tokens.map((token) => token.kind)).toEqual(['key', 'punct', 'masked']);
        expect(lines.map(text).join('\n')).not.toContain('0170');
        expect(phone.copyValue).toBe(false);
        expect(phone.copyPath).toBe(true);
        expect(phone.value).toBeUndefined();
        expect(lines.find((line) => formatJsonPath(line.path) === 'customer')!.copyValue).toBe(
            false,
        );
        expect(lines[0]!.copyValue).toBe(false);
        expect(lines.find((line) => formatJsonPath(line.path) === 'job')!.copyValue).toBe(true);
        // Once per node: the root, customer, name, phone and job.
        expect(isMasked).toHaveBeenCalledTimes(5);
    });

    it('keeps a masked value under a fold from the copy above it, without drawing it', () => {
        const value = { customer: { phone: '0170 555 0142' } };
        const lines = jsonLines(value, {
            collapsed: new Set(['customer']),
            isMasked: (path) => formatJsonPath(path) === 'customer.phone',
        });
        expect(lines).toHaveLength(3);
        expect(lines[1]!.copyValue).toBe(false);
        expect(lines[0]!.copyValue).toBe(false);
    });

    it('does not descend a masked container', () => {
        const isMasked = vi.fn((path: (string | number)[]) => formatJsonPath(path) === 'secret');
        const lines = jsonLines({ secret: { pin: '1234' } }, { collapsed: new Set(), isMasked });
        expect(lines).toHaveLength(3);
        expect(isMasked.mock.calls.map(([path]) => formatJsonPath(path))).toEqual(['', 'secret']);
    });

    it('draws values as JSON.stringify sees them', () => {
        const date = new Date(Date.UTC(2026, 3, 2));
        const lines = jsonLines(
            { at: date, ratio: Number.NaN, gone: undefined, list: [undefined, Infinity], big: 12n },
            { collapsed: new Set(), isMasked: none },
        );
        const drawn = lines.map(text);
        expect(drawn).toContain('"at": "2026-04-02T00:00:00.000Z",');
        expect(drawn).toContain('"ratio": null,');
        expect(drawn.some((line) => line.includes('gone'))).toBe(false);
        expect(drawn.filter((line) => line === 'null,' || line === 'null')).toHaveLength(2);
        expect(drawn).toContain('"big": 12');
    });

    it('draws a cycle once and does not follow it', () => {
        const node: Record<string, unknown> = { name: 'Rear wheel' };
        node.self = node;
        const lines = jsonLines(node, { collapsed: new Set(), isMasked: none });
        const self = lines.find((line) => formatJsonPath(line.path) === 'self')!;
        expect(self.tokens.at(-1)).toEqual({ kind: 'circular', text: 'circular reference' });
        expect(self.copyValue).toBe(false);
        expect(lines[0]!.copyValue).toBe(false);
    });

    it('draws a top-level primitive as one line', () => {
        expect(jsonLines('Ready', { collapsed: new Set(), isMasked: none }).map(text)).toEqual([
            '"Ready"',
        ]);
    });
});

describe('paths', () => {
    it('writes a path, bracketing keys that need it', () => {
        expect(formatJsonPath(['labour', 'rate.eur', 0])).toBe('labour["rate.eur"].0');
        expect(formatJsonPath(['a b', '12', ''])).toBe('["a b"]["12"][""]');
        expect(formatJsonPath([])).toBe('');
    });

    it('reads a path back, with a wildcard segment', () => {
        expect(parseJsonPath('customer.*')).toEqual(['customer', '*']);
        expect(formatJsonPath(parseJsonPath('labour["rate.eur"].0') as (string | number)[])).toBe(
            'labour["rate.eur"].0',
        );
        expect(parseJsonPath('parts.0.name')).toEqual(['parts', 0, 'name']);
    });

    it('matches a path against a pattern', () => {
        expect(matchJsonPath(['customer', '*'], ['customer', 'phone'])).toBe(true);
        expect(matchJsonPath(['customer', '*'], ['customer'])).toBe(false);
        expect(matchJsonPath(['parts', '*', 'pin'], ['parts', 3, 'pin'])).toBe(true);
        expect(matchJsonPath(['parts', 0], ['parts', '0'])).toBe(false);
    });

    it('folds every node below a depth, or the paths given', () => {
        expect([...initialCollapsed(job, 1)].sort()).toEqual(['customer', 'parts']);
        expect([...initialCollapsed(job, 0)].sort()).toEqual(['', 'customer', 'parts']);
        expect([...initialCollapsed(job, ['parts', 'labour["rate.eur"]'])]).toEqual([
            'parts',
            'labour["rate.eur"]',
        ]);
        expect(initialCollapsed(job, undefined).size).toBe(0);
    });
});

describe('jsonText', () => {
    it('copies a string raw and anything else as indented JSON', () => {
        expect(jsonText('Mara Linden')).toBe('Mara Linden');
        expect(jsonText({ a: [1, 2n] })).toBe('{\n  "a": [\n    1,\n    2\n  ]\n}');
    });
});
