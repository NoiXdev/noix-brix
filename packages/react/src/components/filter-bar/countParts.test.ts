import de from '@noix-dev/brix-core/catalogues/de.json';
import en from '@noix-dev/brix-core/catalogues/en.json';
import nl from '@noix-dev/brix-core/catalogues/nl.json';
import ro from '@noix-dev/brix-core/catalogues/ro.json';
import { describe, expect, it } from 'vitest';
import { countParts } from './countParts';

const line = (parts: { before: string; shown: string; after: string }) =>
    `${parts.before}${parts.shown}${parts.after}`;

describe('countParts', () => {
    it.each([
        ['en', en.resultCount, 'jobs', '12 of 137 jobs', '12 of 137'],
        ['de', de.resultCount, 'Aufträge', '12 von 137 Aufträge', '12 von 137'],
        ['nl', nl.resultCount, 'opdrachten', 'opdrachten: 12 van 137', '12 van 137'],
        ['ro', ro.resultCount, 'lucrări', 'lucrări: 12 din 137', '12 din 137'],
    ])('reads the %s count with and without a noun', (_lang, template, noun, withNoun, without) => {
        expect(line(countParts(template, 12, 137, noun))).toBe(withNoun);
        expect(line(countParts(template, 12, 137, undefined))).toBe(without);
        expect(line(countParts(template, 12, 137, ''))).toBe(without);
    });

    it('drops a leading noun slot with the separator after it, and only with no noun', () => {
        expect(countParts('{noun}: {shown} of {total}', 3, 9, undefined)).toEqual({
            before: '',
            shown: '3',
            after: ' of 9',
        });
        expect(line(countParts('{noun}, {shown} of {total}', 3, 9, undefined))).toBe('3 of 9');
        expect(line(countParts('{noun} {shown} of {total}', 3, 9, undefined))).toBe('3 of 9');
        expect(line(countParts('Shown: {shown} of {total} {noun}', 3, 9, undefined))).toBe(
            'Shown: 3 of 9',
        );
        expect(line(countParts('{noun}: {shown} of {total}', 3, 9, 'bikes'))).toBe('bikes: 3 of 9');
    });
});
