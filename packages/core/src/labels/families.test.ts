import { describe, expect, it } from 'vitest';
import en from '../catalogues/en.json';
import * as barrel from '../index';
import { DEFAULT_UI_LABELS, type UiLabels } from '../labels';
import { mergeFamilyLabels } from './merge';
import { TOAST_LABELS, type ToastLabels } from './toast';

// Every family's constant the barrel exports, read by its name so that a family added later is
// held here without an edit to this suite. `DEFAULT_UI_LABELS` is the whole table, not a family.
const families = Object.entries(barrel).filter(
    ([name]) => name.endsWith('_LABELS') && name !== 'DEFAULT_UI_LABELS',
) as [string, Record<string, string>][];

describe('family labels', () => {
    it('finds at least one family constant in the barrel', () => {
        expect(families.length).toBeGreaterThan(0);
    });

    it.each(families)('%s holds the whole table’s wording for each of its keys', (_, family) => {
        expect(Object.keys(family).length).toBeGreaterThan(0);
        for (const [key, value] of Object.entries(family)) {
            expect(DEFAULT_UI_LABELS[key as keyof typeof DEFAULT_UI_LABELS], key).toBe(value);
        }
    });

    it.each(families)('%s is frozen', (_, family) => {
        expect(Object.isFrozen(family)).toBe(true);
    });

    it('composes the whole table with exactly the keys and wording of the English catalogue', () => {
        expect(Object.keys(DEFAULT_UI_LABELS).sort()).toEqual(Object.keys(en).sort());
        expect({ ...DEFAULT_UI_LABELS }).toEqual(en);
    });

    // Type-level: a family's values are typed `string`, not their English wording, so an
    // application's own wording fits its type and a merge's result says what it can hold. A key
    // the label contract does not define is still refused. `tsc` holds these, not the assertions.
    it('types a family’s labels as any wording, and refuses a key the contract does not define', () => {
        const mine: Partial<ToastLabels> = { toastOpen: 'Anything' };
        const merged: { toastOpen: string } = mergeFamilyLabels(TOAST_LABELS, mine);
        const widened: [string] extends [ToastLabels['toastOpen']] ? true : false = true;
        // @ts-expect-error: `notALabel` is not a key of the toast's labels.
        const unknown: Partial<ToastLabels> = { notALabel: 'x' };
        // @ts-expect-error: a family constant is checked against the label contract's keys.
        const stray = { notALabel: 'x' } satisfies Partial<UiLabels>;

        expect(merged.toastOpen).toBe('Anything');
        expect(widened).toBe(true);
        expect([unknown, stray]).toHaveLength(2);
    });
});
