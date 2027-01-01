import { describe, expect, it } from 'vitest';
import {
    GROUP_ORDER,
    ICONS,
    remapIconGroups,
    resolveGroupOrder,
    searchIcons,
} from './iconCatalogue';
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

describe('digraph folding', () => {
    const tree = { '🌳': ['bäume'] };
    const symbolsOf = (found: IconEntry[]) => found.map((e) => e.symbol);

    it('folds an umlaut to its digraph both ways', () => {
        for (const query of ['baeume', 'bäume', 'baume', 'BÄUME']) {
            expect(symbolsOf(searchIcons(query, {}, tree, { digraphs: true })), query).toContain(
                '🌳',
            );
        }
        // A key spelled with the digraph is found by the umlaut.
        const spelled = searchIcons('bäume', {}, { '🌳': ['baeume'] }, { digraphs: true });
        expect(symbolsOf(spelled)).toContain('🌳');
        // A decomposed umlaut (a, then the combining diaeresis) folds the same way.
        const decomposed = searchIcons(
            'ba\u0308ume'.normalize('NFD'),
            {},
            { '🌳': ['baeume'] },
            {
                digraphs: true,
            },
        );
        expect(symbolsOf(decomposed)).toContain('🌳');
        // Group names fold too.
        const named = searchIcons('gewaechse', { nature: 'Gewächse' }, {}, { digraphs: true });
        expect(named.length).toBeGreaterThan(0);
    });

    it("keeps today's matches without digraphs", () => {
        expect(symbolsOf(searchIcons('baeume', {}, tree))).not.toContain('🌳');
        expect(symbolsOf(searchIcons('baeume', {}, tree, { digraphs: false }))).not.toContain('🌳');
        expect(symbolsOf(searchIcons('baume', {}, tree))).toContain('🌳');
        expect(symbolsOf(searchIcons('bäume', {}, tree))).toContain('🌳');
    });

    it('only adds matches: every query that matches without it matches the same with it', () => {
        for (const query of ['ball', 'fussball', 'bäume', 'baume', 'schuh', 'zubehör']) {
            const plain = symbolsOf(searchIcons(query, {}, tree));
            const folded = symbolsOf(searchIcons(query, {}, tree, { digraphs: true }));
            expect(folded.slice(0, plain.length), query).toEqual(plain);
        }
    });

    it('ranks the better spelling', () => {
        const mine: IconEntry[] = [
            { symbol: 'A', group: 'g', keys: ['grosse baeume'] },
            { symbol: 'B', group: 'g', keys: ['bäume'] },
        ];
        // `baeu` starts the second key in its expanded spelling and is held inside the first,
        // so the second ranks ahead although the set lists it last.
        const found = searchIcons('baeu', {}, {}, { icons: mine, digraphs: true });
        expect(symbolsOf(found)).toEqual(['B', 'A']);
    });
});

describe('remapIconGroups', () => {
    it('remaps group ids and carries the order over', () => {
        const { icons, groupOrder } = remapIconGroups({ places: 'locations' });
        const formerPlaces = ICONS.filter((e) => e.group === 'places').map((e) => e.symbol);
        expect(icons.filter((e) => e.group === 'locations').map((e) => e.symbol)).toEqual(
            formerPlaces,
        );
        expect(icons.some((e) => e.group === 'places')).toBe(false);
        expect(groupOrder).toEqual(GROUP_ORDER.map((g) => (g === 'places' ? 'locations' : g)));
        // The built-in catalogue itself is left untouched.
        expect(ICONS.filter((e) => e.group === 'places')).toHaveLength(formerPlaces.length);
    });

    it("merges several groups onto one id at the first one's place", () => {
        const { icons, groupOrder } = remapIconGroups({ office: 'work', events: 'work' });
        expect(groupOrder).toEqual([
            'sport',
            'work',
            'places',
            'people',
            'awards',
            'culture',
            'food',
            'nature',
            'symbols',
        ]);
        const ordered = searchIcons('', {}, {}, { icons, groupOrder });
        const work = ordered.filter((e) => e.group === 'work').map((e) => e.symbol);
        expect(work).toEqual(
            ICONS.filter((e) => e.group === 'events' || e.group === 'office').map((e) => e.symbol),
        );
    });

    it('keeps an id the mapping does not name', () => {
        const { icons } = remapIconGroups({ places: 'locations' });
        expect(icons.filter((e) => e.group === 'sport')).toEqual(
            ICONS.filter((e) => e.group === 'sport'),
        );
    });

    it("remaps a set of the consumer's own and orders it by first use", () => {
        const mine: IconEntry[] = [
            { symbol: 'A', group: 'letters', keys: [] },
            { symbol: '1', group: 'sport', keys: [] },
        ];
        const { icons, groupOrder } = remapIconGroups({ sport: 'games' }, mine);
        expect(icons.map((e) => e.group)).toEqual(['letters', 'games']);
        expect(groupOrder).toEqual(['letters', 'games']);
    });
});

describe('IconEntry name', () => {
    const mine = [
        { symbol: '🔧', group: 'bench', keys: ['spanner'], name: 'Wheel truing' },
        { symbol: '🚲', group: 'bench', keys: ['cycle'] },
    ];

    it('is matched like a key', () => {
        expect(searchIcons('truing', {}, {}, { icons: mine }).map((e) => e.symbol)).toEqual(['🔧']);
    });

    it('leaves an entry without one matched by its keys alone', () => {
        expect(searchIcons('cycle', {}, {}, { icons: mine }).map((e) => e.symbol)).toEqual(['🚲']);
        expect(searchIcons('undefined', {}, {}, { icons: mine })).toEqual([]);
    });
});
