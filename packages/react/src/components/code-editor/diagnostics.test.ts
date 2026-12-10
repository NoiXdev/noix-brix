import { describe, expect, it } from 'vitest';
import {
    diagnosticsKey,
    placeDiagnostics,
    problemListMaxHeight,
    tabHintRoomSpec,
} from './diagnostics';

const TEXT = 'job.bkie = 2;\n\nwheel: 29';

/** The span each placed diagnostic marks, as text. */
function spans(text: string, entries: Parameters<typeof placeDiagnostics>[1]): string[] {
    return placeDiagnostics(text, entries).map((entry) => text.slice(entry.from, entry.to));
}

describe('placeDiagnostics', () => {
    it('marks the word that starts at a column, without the punctuation after it', () => {
        expect(spans(TEXT, [{ line: 3, column: 1, severity: 'error', message: 'a' }])).toEqual([
            'wheel',
        ]);
        expect(spans(TEXT, [{ line: 1, column: 1, severity: 'error', message: 'a' }])).toEqual([
            'job',
        ]);
        expect(spans(TEXT, [{ line: 1, column: 5, severity: 'error', message: 'a' }])).toEqual([
            'bkie',
        ]);
        // No word starts there: one character.
        expect(spans(TEXT, [{ line: 1, column: 10, severity: 'error', message: 'a' }])).toEqual([
            '=',
        ]);
    });

    it.each([
        ['a from past the end', { from: 999 }, { from: TEXT.length, to: TEXT.length }],
        ['a to before its from', { from: 5, to: 2 }, { from: 5, to: 5 }],
        ['a fraction', { from: 4.7, to: 8.2 }, { from: 4, to: 8 }],
        ['a negative from', { from: -3, to: 3 }, { from: 0, to: 3 }],
        ['a line past the end', { line: 99 }, { from: 15, to: 24 }],
        ['an empty line', { line: 2 }, { from: 14, to: 14 }],
    ])('clamps %s', (_, place, expected) => {
        const [entry] = placeDiagnostics(TEXT, [{ ...place, severity: 'hint', message: 'x' }]);
        expect({ from: entry!.from, to: entry!.to }).toEqual(expected);
    });

    it('drops an entry with no place, a NaN place, or an unknown severity', () => {
        expect(
            placeDiagnostics(TEXT, [
                { severity: 'error', message: 'no place' },
                { from: Number.NaN, severity: 'error', message: 'NaN' },
                { from: 1, severity: 'fatal' as 'error', message: 'unknown' },
            ]),
        ).toEqual([]);
    });

    it('keeps overlapping ranges, in document order, with their line and column', () => {
        const placed = placeDiagnostics(TEXT, [
            { from: 16, to: 20, severity: 'warning', message: 'second' },
            { from: 0, to: 8, severity: 'error', message: 'first' },
            { from: 4, to: 8, severity: 'hint', message: 'inside' },
        ]);
        expect(placed.map((entry) => [entry.message, entry.line, entry.column])).toEqual([
            ['first', 1, 1],
            ['inside', 1, 5],
            ['second', 3, 2],
        ]);
    });

    it('places in an empty document', () => {
        expect(
            placeDiagnostics('', [{ line: 3, column: 4, severity: 'hint', message: 'x' }]),
        ).toMatchObject([{ from: 0, to: 0, line: 1, column: 1 }]);
    });
});

describe('diagnosticsKey', () => {
    it('is the same for two lists that say the same, and differs when one changes', () => {
        const a = [{ line: 1, severity: 'error' as const, message: 'a' }];
        expect(diagnosticsKey(a)).toBe(diagnosticsKey([{ ...a[0]! }]));
        expect(diagnosticsKey(a)).not.toBe(diagnosticsKey([{ ...a[0]!, message: 'b' }]));
        expect(diagnosticsKey(undefined)).not.toBe(diagnosticsKey([]));
    });
});

describe('the problem list cap and the Tab hint room', () => {
    it('caps the list at a third of a fixed or capped box, and at 160px otherwise', () => {
        expect(problemListMaxHeight('240px', undefined)).toBe('calc(240px / 3)');
        expect(problemListMaxHeight(undefined, '30rem')).toBe('calc(30rem / 3)');
        expect(problemListMaxHeight(undefined, undefined)).toBe('160px');
    });

    it('asks for 26px under the last line through the view theme', () => {
        expect(tabHintRoomSpec).toEqual({ '.cm-content': { paddingBottom: '26px' } });
    });
});
