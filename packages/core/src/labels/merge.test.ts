import { describe, expect, it } from 'vitest';
import { DEFAULT_UI_LABELS, mergeUiLabels } from '../labels';
import { cleanUiLabels, mergeFamilyLabels } from './merge';

describe('mergeFamilyLabels', () => {
    const defaults = { toastOpen: 'Open', dismiss: 'Dismiss notice' };

    it('lays the overrides over the defaults, and an undefined override keeps the default', () => {
        expect(
            mergeFamilyLabels(defaults, { toastOpen: 'X', dismiss: undefined, close: 'Shut' }),
        ).toEqual({ toastOpen: 'X', dismiss: 'Dismiss notice' });
    });

    it('returns exactly the keys of the defaults', () => {
        const merged = mergeFamilyLabels(defaults, { close: 'Shut', copy: 'Take' });
        expect(Object.keys(merged).sort()).toEqual(['dismiss', 'toastOpen']);
    });

    it('leaves the defaults as they were', () => {
        const frozen = Object.freeze({ ...defaults });
        mergeFamilyLabels(frozen, { toastOpen: 'X' });
        expect(frozen).toEqual(defaults);
    });

    it('reads the whole table the same way mergeUiLabels does', () => {
        const overrides = { dismiss: 'Weg', copy: undefined };
        expect(mergeFamilyLabels(DEFAULT_UI_LABELS, overrides)).toEqual(mergeUiLabels(overrides));
    });
});

describe('cleanUiLabels', () => {
    it('drops a key whose value is undefined and keeps the rest', () => {
        expect(cleanUiLabels({ dismiss: undefined, copy: 'Take' })).toEqual({ copy: 'Take' });
    });

    it('is exported from the barrel', async () => {
        const barrel = await import('../index');
        expect(barrel.cleanUiLabels).toBe(cleanUiLabels);
        expect(barrel.mergeFamilyLabels).toBe(mergeFamilyLabels);
    });
});
