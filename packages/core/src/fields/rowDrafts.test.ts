import { describe, expect, it } from 'vitest';
import { reconcileDrafts, sameRow, type RowDraft } from './rowDrafts';

type Part = { part: string; quantity: number };
const chain: Part = { part: 'Chain', quantity: 1 };
const pads: Part = { part: 'Brake pads', quantity: 2 };
const tube: Part = { part: 'Inner tube', quantity: 1 };
const empty: Part = { part: '', quantity: 0 };
const inValue = (row: Part) => row.part !== '';

function keys() {
    let next = 100;
    return () => next++;
}

describe('sameRow', () => {
    it('takes the same value, or a plain object with the same keys and values', () => {
        expect(sameRow(chain, chain)).toBe(true);
        expect(sameRow(chain, { ...chain })).toBe(true);
        expect(sameRow(chain, { ...chain, quantity: 2 })).toBe(false);
        expect(sameRow(chain, { part: 'Chain' })).toBe(false);
        expect(sameRow('a', 'a')).toBe(true);
        expect(sameRow(['a'], ['a'])).toBe(false);
    });
});

describe('reconcileDrafts', () => {
    const drafts: RowDraft<Part>[] = [
        { key: 1, value: chain },
        { key: 2, value: empty },
        { key: 3, value: pads },
    ];

    it('keeps the very drafts for an echo of what they hold, copied or not', () => {
        expect(reconcileDrafts(drafts, [chain, pads], inValue, keys())).toBe(drafts);
        const copied = reconcileDrafts(drafts, [{ ...chain }, { ...pads }], inValue, keys());
        expect(copied.map((draft) => draft.key)).toEqual([1, 2, 3]);
        expect(copied[1]!.value).toBe(empty);
    });

    it('keeps the key of every row that did not change, and drops an empty one, on a change', () => {
        const pushed = reconcileDrafts(drafts, [chain, pads, tube], inValue, keys());
        expect(pushed.map((draft) => [draft.key, draft.value.part])).toEqual([
            [1, 'Chain'],
            [3, 'Brake pads'],
            [100, 'Inner tube'],
        ]);
        const removed = reconcileDrafts(drafts, [pads], inValue, keys());
        expect(removed.map((draft) => draft.key)).toEqual([3]);
        // An edit in place keeps the row, and the empty row beside it.
        const edited = reconcileDrafts(drafts, [{ ...chain, quantity: 3 }, pads], inValue, keys());
        expect(edited.map((draft) => draft.key)).toEqual([1, 2, 3]);
        expect(edited[0]!.value.quantity).toBe(3);
    });

    it('returns the very drafts for a copied echo, and takes an empty row in the value as given', () => {
        expect(reconcileDrafts(drafts, [{ ...chain }, { ...pads }], inValue, keys())).toBe(drafts);
        // A value that holds a row the field counts as empty is drawn as it is, row for row.
        const given = reconcileDrafts(drafts, [chain, { ...empty }], inValue, keys());
        expect(given.map((draft) => draft.value.part)).toEqual(['Chain', '']);
    });

    it('matches two identical rows to two drafts, one each', () => {
        const twins: RowDraft<Part>[] = [
            { key: 1, value: chain },
            { key: 2, value: { ...chain } },
        ];
        const next = reconcileDrafts(twins, [chain, { ...chain }, pads], inValue, keys());
        expect(next.map((draft) => draft.key)).toEqual([1, 2, 100]);
    });

    it('builds new drafts for rows it has never held', () => {
        expect(reconcileDrafts([], [tube], inValue, keys())).toEqual([{ key: 100, value: tube }]);
    });
});
