import { describe, expect, it } from 'vitest';
import { matchesOption, optionSections, type OptionLike } from './optionList';

// The module's promises, from its docblock: a term matches the label, the description, the hint
// and the path, in any case, and a blank term matches everything; sections keep the order of each
// group's first option, the options without a group are one unheaded run at the place of the
// first of them, and an empty group is no group.

const opts: OptionLike[] = [
    { label: 'Mara Linden', group: 'Bench', description: 'Wheels and brakes' },
    { label: 'Ilse Okafor' },
    { label: 'Hannah Voss', group: 'Front desk', hint: 'FD-2' },
    { label: 'Pavel Idris', group: 'Bench' },
    { label: 'Jonas Brandt', group: '' },
];

describe('matchesOption', () => {
    it('matches the label, the description, the hint and the path, in any case', () => {
        expect(matchesOption({ label: 'Mara Linden' }, 'LIND')).toBe(true);
        expect(matchesOption({ label: 'x', description: 'Wheels and brakes' }, 'brakes')).toBe(
            true,
        );
        expect(matchesOption({ label: 'x', hint: 'FD-2' }, 'fd-2')).toBe(true);
        expect(matchesOption({ label: 'x', path: 'Workshop / Bench 2' }, 'bench 2')).toBe(true);
        expect(matchesOption({ label: 'x', group: 'Bench' }, 'bench')).toBe(false);
        expect(matchesOption({ label: 'Mara' }, 'tom')).toBe(false);
    });

    it('trims the term, and a blank term matches everything', () => {
        expect(matchesOption({ label: 'Mara' }, '  mar ')).toBe(true);
        expect(matchesOption({ label: 'Mara' }, '')).toBe(true);
        expect(matchesOption({ label: 'Mara' }, '   ')).toBe(true);
    });
});

describe('optionSections', () => {
    it('keeps the order of each group first option and puts the unheaded run where it falls', () => {
        expect(optionSections(opts).map((s) => s.heading)).toEqual([
            'Bench',
            undefined,
            'Front desk',
        ]);
        expect(optionSections(opts).map((s) => s.options.map((o) => o.label))).toEqual([
            ['Mara Linden', 'Pavel Idris'],
            ['Ilse Okafor', 'Jonas Brandt'],
            ['Hannah Voss'],
        ]);
    });

    it('gives every section a key of its own', () => {
        expect(optionSections(opts).map((s) => s.key)).toEqual([
            'group-Bench',
            'run',
            'group-Front desk',
        ]);
    });

    it('returns one unheaded section for a list without groups, and none for an empty list', () => {
        const flat = [{ label: 'a' }, { label: 'b' }];
        expect(optionSections(flat)).toEqual([{ key: 'run', heading: undefined, options: flat }]);
        expect(optionSections([])).toEqual([]);
    });
});

describe('matchesOption without accents', () => {
    it('finds an accented label by its plain spelling, and a plain label by an accented one', () => {
        expect(matchesOption({ label: 'Müller' }, 'muller')).toBe(true);
        expect(matchesOption({ label: 'Muller' }, 'müller')).toBe(true);
        expect(matchesOption({ label: 'x', description: 'Lenkerstraße 4' }, 'strasse')).toBe(true);
        expect(matchesOption({ label: 'Müller' }, 'miller')).toBe(false);
    });
});
