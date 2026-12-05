import { describe, expect, it } from 'vitest';
import { GROUP_ORDER, ICONS, resolveGroupOrder, searchIcons } from './iconCatalogue';
import type { IconEntry } from './iconCatalogue';

const groupRank = (group: string) => GROUP_ORDER.indexOf(group as (typeof GROUP_ORDER)[number]);

describe('the catalogue', () => {
    it('holds 190 symbols, the figure the icon picker prose and page state', () => {
        expect(ICONS).toHaveLength(190);
    });

    it('puts every entry in a group the order names, and every group has entries', () => {
        for (const entry of ICONS) {
            expect(GROUP_ORDER, entry.symbol).toContain(entry.group);
        }
        for (const group of GROUP_ORDER) {
            expect(
                ICONS.some((entry) => entry.group === group),
                group,
            ).toBe(true);
        }
    });

    it('lists no symbol twice', () => {
        const symbols = ICONS.map((entry) => entry.symbol);
        expect(new Set(symbols).size).toBe(symbols.length);
    });

    it('gives every entry search keys, lower-case and free of padding', () => {
        for (const entry of ICONS) {
            expect(entry.keys.length, entry.symbol).toBeGreaterThan(0);
            for (const key of entry.keys) {
                expect(key, entry.symbol).toBe(key.trim().toLowerCase());
                expect(key, entry.symbol).not.toBe('');
            }
        }
    });

    it('holds the symbols in group order, so a flat reading is already grouped', () => {
        const ranks = ICONS.map((entry) => groupRank(entry.group));
        expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    });
});

describe('searchIcons', () => {
    it('returns everything, in group order, for an empty or blank query', () => {
        expect(searchIcons('', {})).toEqual(ICONS);
        expect(searchIcons('   ', {})).toEqual(ICONS);
    });

    it('matches the search keys', () => {
        const found = searchIcons('soccer', {});
        expect(found.map((entry) => entry.symbol)).toContain('⚽');
        expect(found.every((entry) => entry.keys.some((key) => key.includes('soccer')))).toBe(true);
    });

    it('matches on the group names handed in, so the language is the caller’s', () => {
        expect(searchIcons('zzgruppe', {})).toEqual([]);
        const found = searchIcons('zzgruppe', { nature: 'Zzgruppe Natur' });
        expect(found.length).toBeGreaterThan(0);
        expect(found.every((entry) => entry.group === 'nature')).toBe(true);
        expect(found).toEqual(ICONS.filter((entry) => entry.group === 'nature'));
    });

    it('does not match on the symbol itself', () => {
        expect(searchIcons('⚽', {})).toEqual([]);
    });

    it('folds case and diacritics on both sides', () => {
        const found = searchIcons('ZUBEHOR', { office: 'Zubehör' });
        expect(found).toEqual(ICONS.filter((entry) => entry.group === 'office'));
    });

    it('ignores a name given as undefined', () => {
        expect(() => searchIcons('ball', { sport: undefined })).not.toThrow();
        expect(searchIcons('ball', { sport: undefined }).length).toBeGreaterThan(0);
    });

    it('needs every term to match, though not in the same key', () => {
        const both = searchIcons('soccer ball', {});
        expect(both.map((entry) => entry.symbol)).toContain('⚽');
        expect(searchIcons('soccer zzabsent', {})).toEqual([]);
    });

    it('ranks a key that starts with the query above one that merely contains it', () => {
        const found = searchIcons('ball', {});
        const starts = (entry: IconEntry) => entry.keys.some((key) => key.startsWith('ball'));
        const firstContaining = found.findIndex((entry) => !starts(entry));
        const lastStarting = found.map(starts).lastIndexOf(true);
        expect(firstContaining).toBeGreaterThan(-1);
        expect(lastStarting).toBeGreaterThan(-1);
        expect(lastStarting).toBeLessThan(firstContaining);
    });

    it('finds a symbol by a term supplied for it, and by its own keys as before', () => {
        expect(searchIcons('fussball', {})).toEqual([]);
        const found = searchIcons('fussball', {}, { '⚽': ['Fußball'] });
        expect(found.map((entry) => entry.symbol)).toEqual(['⚽']);
        expect(searchIcons('soccer', {}, { '⚽': ['Fußball'] }).map((e) => e.symbol)).toContain(
            '⚽',
        );
    });

    it('leaves the result alone for extra terms that do not match, and changes it for one that does', () => {
        const plain = searchIcons('zzterm', {});
        expect(searchIcons('zzterm', {}, { '⚽': ['other'] })).toEqual(plain);
        expect(searchIcons('zzterm', {}, { '⚽': ['zzterm'] })).not.toEqual(plain);
    });

    it('reads a symbol key with or without its variation selector', () => {
        expect(ICONS.some((entry) => entry.symbol === '🏋️')).toBe(true);
        expect(searchIcons('zzgym', {}, { '🏋': ['zzgym'] }).map((e) => e.symbol)).toEqual(['🏋️']);
        expect(searchIcons('zzgym', {}, { '🏋️': ['zzgym'] }).map((e) => e.symbol)).toEqual(['🏋️']);
    });
});

describe('a consumer-supplied set', () => {
    const mine: IconEntry[] = [
        { symbol: 'A', group: 'letters', keys: ['alpha'] },
        { symbol: '1', group: 'digits', keys: ['one'] },
        { symbol: 'B', group: 'letters', keys: ['beta'] },
    ];

    it('replaces the catalogue instead of adding to it', () => {
        expect(searchIcons('', {}, {}, { icons: mine }).map((e) => e.symbol)).toEqual([
            'A',
            'B',
            '1',
        ]);
        expect(searchIcons('football', {}, {}, { icons: mine })).toEqual([]);
    });

    it('honours a group order, and follows it with a group the order leaves out', () => {
        const ordered = searchIcons('', {}, {}, { icons: mine, groupOrder: ['digits'] });
        expect(ordered.map((e) => e.symbol)).toEqual(['1', 'A', 'B']);
        expect(resolveGroupOrder(mine, ['digits'])).toEqual(['digits', 'letters']);
        expect(resolveGroupOrder(mine)).toEqual(['letters', 'digits']);
    });

    it('matches on the name the caller gives its group', () => {
        const found = searchIcons('numerals', { digits: 'Numerals' }, {}, { icons: mine });
        expect(found.map((e) => e.symbol)).toEqual(['1']);
    });

    it('leaves the built-in behaviour exactly as it was when no set is given', () => {
        expect(searchIcons('', {}, {}, {})).toEqual(searchIcons('', {}));
        expect(searchIcons('', {})).toEqual([...ICONS]);
        expect(resolveGroupOrder()).toEqual([...GROUP_ORDER]);
    });
});
