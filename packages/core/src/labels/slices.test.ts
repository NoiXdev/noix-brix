import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import de from '../catalogues/de.json';
import en from '../catalogues/en.json';
import fr from '../catalogues/fr.json';
import nl from '../catalogues/nl.json';
import pl from '../catalogues/pl.json';
import ro from '../catalogues/ro.json';
import * as barrel from '../index';

// The catalogue slices, held against the family constants as the compiler builds them and the
// whole catalogues a person edits. `pnpm labels:check` holds each slice to what its generator
// writes; this suite is the second, independent reading: it imports the constants rather than
// reading their source, so a generator that misread a key would fail here too.

const catalogues = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'catalogues');
const whole: Record<string, Record<string, string>> = { de, en, fr, nl, pl, ro };

// Every family constant of the barrel, by the slice's file name: `DATA_TABLE_LABELS` is
// `data-table`, which is its module's name too.
const families = Object.entries(barrel)
    .filter(([name]) => name.endsWith('_LABELS') && name !== 'DEFAULT_UI_LABELS')
    .map(([name, labels]) => [
        name.slice(0, -'_LABELS'.length).toLowerCase().replaceAll('_', '-'),
        labels as Record<string, string>,
    ]) as [string, Record<string, string>][];

const cases = Object.keys(whole).flatMap((lang) =>
    families.map(([family, labels]) => [`${lang}/${family}`, lang, family, labels] as const),
);

const read = (lang: string, family: string): Record<string, string> =>
    JSON.parse(readFileSync(resolve(catalogues, lang, `${family}.json`), 'utf8'));

describe('catalogue slices', () => {
    it('finds the families in the barrel', () => {
        expect(families.length).toBeGreaterThan(0);
    });

    it.each(Object.keys(whole))('has exactly one %s slice per family constant', (lang) => {
        const files = readdirSync(resolve(catalogues, lang)).sort();
        expect(files).toEqual(families.map(([family]) => `${family}.json`).sort());
    });

    it.each(cases)(
        '%s holds its family’s keys, in the whole catalogue’s order and wording',
        (_, lang, family, labels) => {
            const slice = read(lang, family);
            const catalogue = whole[lang]!;
            const order = Object.keys(catalogue);
            const expected = Object.keys(labels).sort(
                (a, b) => order.indexOf(a) - order.indexOf(b),
            );
            expect(Object.keys(slice)).toEqual(expected);
            for (const key of expected) expect(slice[key], key).toBe(catalogue[key]);
        },
    );
});
