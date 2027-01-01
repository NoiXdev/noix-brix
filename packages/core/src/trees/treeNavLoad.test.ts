import { describe, expect, it } from 'vitest';
import { TREE_NAV_LABELS } from '../labels/tree-nav';
import {
    treeNavFailedKey,
    treeNavFailedOf,
    treeNavKey,
    treeNavRefocus,
    treeNavVisible,
    type TreeNavNode,
} from './treeNav';
import {
    TREE_NAV_LOADING_SAY_MS,
    treeNavLoadNews,
    treeNavLoadPhases,
    treeNavLoadWords,
    treeNavWithFailed,
} from './treeNavLoad';

// The parts store, as the approved page draws it: Brakes, Wheels and Tyres and tubes not loaded.
const STORE: TreeNavNode[] = [
    { key: 'brakes', label: 'Brakes', unloaded: true },
    { key: 'drivetrain', label: 'Drivetrain' },
    { key: 'chains', parentKey: 'drivetrain', label: 'Chains' },
    { key: 'derailleurs', parentKey: 'drivetrain', label: 'Derailleurs', unloaded: true },
    { key: 'wheels', label: 'Wheels', unloaded: true, count: 3 },
    { key: 'tyres', label: 'Tyres and tubes', unloaded: true },
];

const with_ = (key: string, patch: Partial<TreeNavNode>, rows = STORE) =>
    rows.map((row) => (row.key === key ? { ...row, ...patch } : row));

describe('the loading clock', () => {
    it('says a folder is loading after one second', () => {
        expect(TREE_NAV_LOADING_SAY_MS).toBe(1000);
    });
});

describe('an unloaded row in treeNavVisible', () => {
    it('is a folder, shut or open, with nothing drawn under it', () => {
        const shut = treeNavVisible(STORE, []).find((row) => row.row.key === 'brakes')!;
        expect(shut).toMatchObject({ hasChildren: true, open: false });
        const drawn = treeNavVisible(STORE, ['brakes']);
        expect(drawn.find((row) => row.row.key === 'brakes')).toMatchObject({
            hasChildren: true,
            open: true,
        });
        expect(drawn.map((row) => row.row.key)).toEqual([
            'brakes',
            'drivetrain',
            'wheels',
            'tyres',
        ]);
    });

    it('is ignored once a row names it as its parent', () => {
        const rows = [...STORE, { key: 'pads', parentKey: 'brakes', label: 'Brake pads' }];
        const drawn = treeNavVisible(rows, ['brakes']);
        expect(drawn.map((row) => row.row.key).slice(0, 2)).toEqual(['brakes', 'pads']);
        expect(treeNavLoadPhases(drawn).has('brakes')).toBe(false);
    });

    it('is a shut sibling * opens', () => {
        const drawn = treeNavVisible(STORE, []);
        expect(treeNavKey('*', drawn, 'brakes')).toEqual({
            kind: 'open-all',
            keys: ['brakes', 'drivetrain', 'wheels', 'tyres'],
        });
    });

    it('takes ArrowRight to open it, and has nothing to enter while it loads', () => {
        expect(treeNavKey('ArrowRight', treeNavVisible(STORE, []), 'brakes')).toEqual({
            kind: 'open',
            key: 'brakes',
        });
        expect(treeNavKey('ArrowRight', treeNavVisible(STORE, ['brakes']), 'brakes')).toBeNull();
        expect(treeNavKey('ArrowLeft', treeNavVisible(STORE, ['brakes']), 'brakes')).toEqual({
            kind: 'close',
            key: 'brakes',
        });
    });
});

describe('treeNavLoadPhases', () => {
    it('names every open, drawn, unloaded folder with nothing under it', () => {
        const drawn = treeNavVisible(with_('wheels', { loadError: 'No answer' }), [
            'brakes',
            'wheels',
            'drivetrain',
        ]);
        expect([...treeNavLoadPhases(drawn)]).toEqual([
            ['brakes', 'loading'],
            ['wheels', 'failed'],
        ]);
    });

    it('leaves out a shut folder, one hidden under a shut folder, and a row not unloaded', () => {
        const rows = with_('drivetrain', { loadError: true });
        expect(treeNavLoadPhases(treeNavVisible(rows, ['derailleurs'])).size).toBe(0);
        expect([...treeNavLoadPhases(treeNavVisible(rows, ['drivetrain', 'derailleurs']))]).toEqual(
            [['derailleurs', 'loading']],
        );
    });

    // Fails if: a folder left flagged whose children all leave is asked for them again in the
    // opening that already had its answer.
    it('leaves out a folder whose load was answered in this opening', () => {
        const drawn = treeNavVisible(STORE, ['brakes', 'wheels']);
        expect([...treeNavLoadPhases(drawn, new Set(['brakes']))]).toEqual([['wheels', 'loading']]);
    });

    it('reads an empty string or false as no error', () => {
        for (const loadError of [false, '']) {
            const drawn = treeNavVisible(with_('brakes', { loadError }), ['brakes']);
            expect(treeNavLoadPhases(drawn).get('brakes')).toBe('loading');
        }
    });
});

describe('treeNavLoadNews', () => {
    const news = (
        beforeRows: TreeNavNode[],
        beforeOpen: string[],
        rows: TreeNavNode[],
        open: string[],
    ) => {
        const before = treeNavLoadPhases(treeNavVisible(beforeRows, beforeOpen));
        const visible = treeNavVisible(rows, open);
        return treeNavLoadNews(before, treeNavLoadPhases(visible), visible);
    };

    it('asks for a folder that opens and starts its clock, in the order they are drawn', () => {
        expect(news(STORE, [], STORE, ['wheels', 'brakes'])).toEqual([
            { kind: 'ask', key: 'brakes' },
            { kind: 'loading', key: 'brakes' },
            { kind: 'ask', key: 'wheels' },
            { kind: 'loading', key: 'wheels' },
        ]);
    });

    it('asks once per opening: nothing while it stays open, again after it was shut', () => {
        expect(news(STORE, ['brakes'], STORE, ['brakes'])).toEqual([]);
        expect(news(STORE, ['brakes'], STORE, [])).toEqual([]);
        expect(news(STORE, [], STORE, ['brakes'])).toEqual([
            { kind: 'ask', key: 'brakes' },
            { kind: 'loading', key: 'brakes' },
        ]);
    });

    it('asks again for a failed folder opened again, and starts no clock until it is cleared', () => {
        const failed = with_('brakes', { loadError: true });
        expect(news(failed, [], failed, ['brakes'])).toEqual([{ kind: 'ask', key: 'brakes' }]);
        expect(news(failed, ['brakes'], STORE, ['brakes'])).toEqual([
            { kind: 'loading', key: 'brakes' },
        ]);
    });

    it('says the children that arrived, counted one level down', () => {
        const rows = [
            ...with_('brakes', { unloaded: false }),
            { key: 'pads', parentKey: 'brakes', label: 'Brake pads', unloaded: true },
            { key: 'discs', parentKey: 'brakes', label: 'Discs' },
            { key: 'resin', parentKey: 'pads', label: 'Resin' },
        ];
        expect(news(STORE, ['brakes'], rows, ['brakes', 'pads'])).toEqual([
            { kind: 'loaded', key: 'brakes', count: 2 },
        ]);
    });

    it('says a folder that turned out to hold nothing', () => {
        expect(news(STORE, ['tyres'], with_('tyres', { unloaded: false }), ['tyres'])).toEqual([
            { kind: 'empty', key: 'tyres' },
        ]);
    });

    it('says a failure, with the caller’s words when they are a string', () => {
        expect(news(STORE, ['brakes'], with_('brakes', { loadError: true }), ['brakes'])).toEqual([
            { kind: 'failed', key: 'brakes' },
        ]);
        const words = with_('wheels', { loadError: 'The stock list did not answer' });
        expect(news(STORE, ['wheels'], words, ['wheels'])).toEqual([
            { kind: 'failed', key: 'wheels', reason: 'The stock list did not answer' },
        ]);
    });

    it('says nothing for a folder shut while it loaded, nor for one that left the rows', () => {
        const rows = [
            ...with_('brakes', { unloaded: false }),
            { key: 'pads', parentKey: 'brakes', label: 'Brake pads' },
        ];
        expect(news(STORE, ['brakes'], rows, [])).toEqual([]);
        expect(news(STORE, ['brakes'], STORE.slice(1), ['brakes'])).toEqual([]);
    });
});

describe('treeNavLoadWords', () => {
    it('says each piece of news in the family’s words, and nothing for an ask', () => {
        const say = (news: Parameters<typeof treeNavLoadWords>[0]) =>
            treeNavLoadWords(news, 'Brakes', TREE_NAV_LABELS);
        expect(say({ kind: 'loading', key: 'brakes' })).toBe('Loading Brakes…');
        expect(say({ kind: 'loaded', key: 'brakes', count: 3 })).toBe('Sub-folders of Brakes: 3');
        expect(say({ kind: 'empty', key: 'brakes' })).toBe('Brakes has no sub-folders');
        expect(say({ kind: 'failed', key: 'brakes' })).toBe('Brakes could not be loaded');
        expect(say({ kind: 'failed', key: 'brakes', reason: 'No answer' })).toBe(
            'Brakes: No answer',
        );
        expect(say({ kind: 'ask', key: 'brakes' })).toBe('');
    });
});

describe('the failed row', () => {
    const rows = with_('brakes', { loadError: true });
    const visible = treeNavVisible(rows, ['brakes']);
    const walked = treeNavWithFailed(visible, treeNavLoadPhases(visible));
    const failed = treeNavFailedKey('brakes');

    it('has a key of its own that names its folder, and no other key does', () => {
        expect(treeNavFailedOf(failed)).toBe('brakes');
        expect(treeNavFailedOf('brakes')).toBeUndefined();
    });

    it('is drawn one level below its failed folder, alone, with no name to type', () => {
        expect(walked.map((row) => row.row.key)).toEqual([
            'brakes',
            failed,
            'drivetrain',
            'wheels',
            'tyres',
        ]);
        expect(walked[1]).toMatchObject({
            level: 2,
            setSize: 1,
            position: 1,
            hasChildren: false,
            open: false,
            parent: 'brakes',
            row: { label: '' },
        });
    });

    it('is entered with ArrowRight and left with ArrowLeft, and is in the arrow sequence', () => {
        expect(treeNavKey('ArrowRight', walked, 'brakes')).toEqual({ kind: 'focus', key: failed });
        expect(treeNavKey('ArrowLeft', walked, failed)).toEqual({ kind: 'focus', key: 'brakes' });
        expect(treeNavKey('ArrowDown', walked, failed)).toEqual({
            kind: 'focus',
            key: 'drivetrain',
        });
    });

    it('hands the focus to its folder when it leaves', () => {
        const after = treeNavVisible(STORE, ['brakes']);
        const drawn = new Set(after.map((row) => row.row.key));
        expect(treeNavRefocus(walked, STORE, drawn, failed)).toBe('brakes');
        // Its folder shut and hidden under nothing: the folder still takes it.
        const shut = new Set(treeNavVisible(STORE, []).map((row) => row.row.key));
        expect(treeNavRefocus(walked, STORE, shut, failed)).toBe('brakes');
    });
});
