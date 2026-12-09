import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalise, splitTopLevel } from '../src/css';

/**
 * The hit-target test the touch size owes (`Refs #52`: "at least 48 px hit targets … pinned by
 * a test"): every interactive part `control-size.css` reaches declares a box of at least
 * 48 x 48 CSS pixels under `[data-brix-control-size='touch']` — its own box, or the row it sits in
 * where the row is what a press lands on.
 *
 * This is a STATIC test over the declared sizes, because the suites run in jsdom, which lays
 * nothing out. What it holds is the stylesheet's promise: each target's height (or minimum
 * height), and its width wherever the width is fixed by this file. What only a browser can show
 * is listed in `docs/residuals.md`: the width of a text button or a chip, which comes from its
 * label and padding; that an unlayered rule really beats the utility beside it in the shipped
 * cascade; and that the reached element is the one a press lands on.
 *
 * Every selector in the file is classified below, as a target, a part the row carries, or
 * something that is not a target at all; a new rule that is none of these fails here, so a new
 * target cannot arrive without its size being read.
 */
const css = normalise(
    readFileSync(resolve(import.meta.dirname, '../src/control-size.css'), 'utf8'),
);
const MIN = 48;
const PREFIX = "[data-brix-control-size='touch'] ";

/** Selector (without the prefix) to the declarations every rule naming it gives it, merged. */
const declared = new Map<string, Map<string, string>>();
for (const [, prelude, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    for (const selector of splitTopLevel(prelude!.trim())) {
        expect(selector.startsWith(PREFIX), selector).toBe(true);
        const key = selector.slice(PREFIX.length);
        const into = declared.get(key) ?? new Map<string, string>();
        for (const declaration of body!.split(';')) {
            const colon = declaration.indexOf(':');
            if (colon < 0) continue;
            into.set(declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim());
        }
        declared.set(key, into);
    }
}

/** A length this file writes, in CSS pixels at the default 16px root. */
function px(value: string | undefined): number {
    if (value === undefined) return Number.NaN;
    const rem = /^(-?[\d.]+)rem$/.exec(value);
    if (rem) return Number(rem[1]) * 16;
    const plain = /^(-?[\d.]+)px$/.exec(value);
    if (plain) return Number(plain[1]);
    return Number.NaN;
}

const DATES =
    ":is([data-slot='date-picker'], [data-slot='date-time-picker'], [data-slot='date-range-picker'])";

/**
 * The parts a press lands on, each with its height and, where this file fixes one, its width. A
 * part that is a narrower case of another (an icon button, a PinField box) takes its height from
 * that one's rule, which `from` names: both selectors match the element.
 */
const TARGETS: Record<string, { height: 'height' | 'min-height'; from?: string; width?: true }> = {
    "[data-slot='button']": { height: 'height' },
    "[data-slot='button'][data-size^='icon']": {
        height: 'height',
        from: "[data-slot='button']",
        width: true,
    },
    "[data-slot='input']": { height: 'height' },
    "[data-slot='select-trigger']": { height: 'height' },
    "[data-slot='textarea']": { height: 'min-height' },
    "[data-slot='search-select'] > button": { height: 'height' },
    [`${DATES} > div`]: { height: 'height' },
    "[data-slot='form-field'] > [role='group'] > [data-slot='input']": {
        height: 'height',
        from: "[data-slot='input']",
        width: true,
    },
    "[data-slot='input'][data-pin-box]": {
        height: 'height',
        from: "[data-slot='input']",
        width: true,
    },
    "[data-slot='select-item']": { height: 'min-height' },
    "[data-slot='menu-item']": { height: 'min-height' },
    "[data-slot='menu-checkbox-item']": { height: 'min-height' },
    "[data-slot='menu-radio-item']": { height: 'min-height' },
    "[data-slot='menu-sub-trigger']": { height: 'min-height' },
    "[data-slot='search-select'] [role='option']": { height: 'min-height' },
    "[data-slot='chip']:is([data-kind='toggle'], [data-kind='removable'])": {
        height: 'min-height',
    },
    "[data-slot='tabs-trigger']": { height: 'min-height' },
    // The switch and the radio circle are smaller than a target; their row is the target.
    "[data-slot='switch-field']": { height: 'min-height' },
    "[data-slot='radio-option']": { height: 'min-height' },
};

/**
 * Parts a press lands on that are smaller than 48 by the approved scale, each with the box it
 * declares and the reason. Pinned by figure, so a change to either is a visible edit.
 */
const UNDER: Record<string, { width: string; height: string; why: string }> = {
    "[data-slot='chip-remove']": {
        width: '2rem',
        height: '2rem',
        why: "the approved 32px remove button, inside the chip's 48px",
    },
    [`${DATES} > div > button`]: {
        width: '3rem',
        height: '100%',
        why: "48px wide and the box's height less its 1px edges, 46px",
    },
};

/** Parts drawn inside a target, which take a size but are not themselves pressed apart from it. */
const INSIDE = new Set([
    "[data-slot='switch-field'] > [role='switch']",
    "[data-slot='switch-field'] > [role='switch'] > span",
    "[data-slot='switch-field'] > [role='switch'][data-state='checked'] > span",
    "[data-slot='radio-indicator']",
    "[data-slot='radio-dot']",
]);

/** Type, glyphs, edges and the inner inputs: nothing here is a box a press is aimed at. */
const NOT_A_TARGET = new Set([
    "input[data-slot='input']",
    "[data-slot='input'] > input",
    "[data-slot='search-select'] > button[role='combobox']",
    `${DATES} > div > input`,
    "[data-slot='label']",
    "[data-slot='button'] svg:not([class*='size-'])",
    "[data-slot='chip'][data-kind='toggle'][aria-pressed='false']",
    "[data-slot='chip-remove'] svg",
    "[data-slot='chip-icon'] svg",
    "[data-slot='chip-lock']",
    "[data-slot='switch-field'] > label",
    "[data-slot='switch-field-description']",
    "[data-slot='radio-label']",
    "[data-slot='radio-description']",
    "[data-slot='radio-reason']",
]);

describe('touch hit targets', () => {
    it('classifies every selector in the stylesheet', () => {
        const known = new Set([
            ...Object.keys(TARGETS),
            ...Object.keys(UNDER),
            ...INSIDE,
            ...NOT_A_TARGET,
        ]);
        expect([...declared.keys()].filter((selector) => !known.has(selector))).toEqual([]);
        expect([...known].filter((selector) => !declared.has(selector))).toEqual([]);
    });

    for (const [selector, { height, from, width }] of Object.entries(TARGETS)) {
        it(`${selector} is at least ${MIN}px ${width ? 'square' : 'high'}`, () => {
            const box = declared.get(selector)!;
            const tall = from === undefined ? box : declared.get(from)!;
            expect(px(tall.get(height)), `${selector} ${height}`).toBeGreaterThanOrEqual(MIN);
            if (width)
                expect(px(box.get('width')), `${selector} width`).toBeGreaterThanOrEqual(MIN);
        });
    }

    it('keeps the two parts under 48 at their approved figures', () => {
        for (const [selector, figure] of Object.entries(UNDER)) {
            const box = declared.get(selector)!;
            expect(box.get('width'), selector).toBe(figure.width);
            expect(box.get('height'), selector).toBe(figure.height);
        }
    });

    it('puts the parts drawn inside a row in a row that is itself a target', () => {
        // The switch and the radio circle sit in rows the table above holds at 48.
        expect(px(declared.get("[data-slot='switch-field']")!.get('min-height'))).toBe(MIN);
        expect(px(declared.get("[data-slot='radio-option']")!.get('min-height'))).toBe(MIN);
        // The approved figures for what is drawn inside them: a 56 x 32 switch, a 28px circle.
        const control = declared.get("[data-slot='switch-field'] > [role='switch']")!;
        expect([px(control.get('width')), px(control.get('height'))]).toEqual([56, 32]);
        const circle = declared.get("[data-slot='radio-indicator']")!;
        expect([px(circle.get('width')), px(circle.get('height'))]).toEqual([28, 28]);
    });

    it('draws the PinField box at 64 x 48 and the type at 18px', () => {
        const box = declared.get("[data-slot='input'][data-pin-box]")!;
        expect(px(box.get('width'))).toBe(64);
        expect(px(declared.get("[data-slot='input']")!.get('height'))).toBe(48);
        for (const selector of [
            "[data-slot='button']",
            "[data-slot='input']",
            "[data-slot='select-item']",
        ]) {
            expect(px(declared.get(selector)!.get('font-size')), selector).toBe(18);
        }
    });
});
