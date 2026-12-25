import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { describe, expect, it } from 'vitest';
import { declaredBy } from '../src/css';
import contract from '../src/contract.json';
import frozen from './fixtures/kingfisher-frozen.json';

/**
 * `kingfisher` carries an existing look over value for value, so its values are the one
 * thing in this package that is not a free choice. Two groups of entries are the exception, and
 * neither was extracted: the `--success*` entries did not exist in the look carried over, and
 * the eleven `--syntax-*` and `--code-*` roles are design-system values, not look inherited
 * from a running application. Ten of them are taken from the slice-E mockup; `--code-selection`
 * is not, because the mockup draws 35% of `--primary` and `docs/design/README.md` records the
 * departure. Both groups are hand-typed copies of the theme file; the exact-contract test
 * below is what requires them to be present. The rest of the fixture was extracted once, from
 * the stylesheet the look lives in today, and is frozen: a change to any value here is a
 * change to a running application's appearance and has to be made on purpose. Four were, on
 * 2026-12-25, by the owner's palette decision: the light `--muted-foreground` (oklch(0.556 0 0)
 * to oklch(0.52 0 0)), `--brand-alt-dark` in both modes (#d4621f to #a84f18), the dark
 * `--brand-ink` (#5b6b6b to #a3b3b3) and the light `--destructive-on-wash` (#d40014 to #c00012).
 *
 * Values are compared resolved, not as written — `--primary: var(--brand)` and
 * `--primary: #0d4f4f` paint the same colour, and it is the colour that is frozen.
 */
const themeFile = resolvePath(import.meta.dirname, '../src/themes/kingfisher.css');
const css = readFileSync(themeFile, 'utf8');

type Mode = 'light' | 'dark';

function values(selector: string): Record<string, string> {
    const declared = declaredBy(css, selector);
    const out: Record<string, string> = {};
    for (const role of contract.roles) {
        const value = declared[role.token];
        if (value !== undefined) out[role.token] = value;
    }
    return out;
}

function expected(mode: Mode): Record<string, string> {
    return Object.fromEntries(Object.entries(frozen).map(([token, modes]) => [token, modes[mode]]));
}

describe('kingfisher', () => {
    it('matches the frozen values of the look it carries over', () => {
        expect(values("[data-brix-theme='kingfisher']")).toEqual(expected('light'));
        expect(values(".dark [data-brix-theme='kingfisher']")).toEqual(expected('dark'));
    });

    /**
     * The dark rule lists two selectors, for the mode class on the theme element and on an
     * ancestor. They are one block today; if they are ever split, both must still paint
     * the same dark mode.
     */
    it('paints the same dark mode from either dark selector', () => {
        expect(values("[data-brix-theme='kingfisher'].dark")).toEqual(expected('dark'));
    });

    it('freezes exactly the contract, and nothing else', () => {
        expect(Object.keys(frozen)).toEqual(contract.roles.map((role) => role.token));
    });

    /**
     * The per-section accent sets are not part of `roles` — a theme may leave them out —
     * so nothing else checks that this theme's three are complete and self-contained.
     * Each must restate every token of the set, in both modes: a `var()` inside a custom
     * property is substituted on the element that declares it, so a token left to the
     * theme's own rule arrives carrying the theme's hue rather than the set's.
     *
     * Every arrangement of the three attributes is checked, because every arrangement is
     * written out in the theme: the accent element is the theme element or a descendant,
     * and in dark mode the mode class is on the theme element or above it. All six must
     * paint the same set.
     */
    const SET_TOKENS = [
        '--primary',
        '--ring',
        '--primary-on-wash',
        '--accent-base',
        '--accent-tint',
    ];
    const T = "[data-brix-theme='kingfisher']";
    const arrangements = (accent: string) => ({
        light: [`${T} [data-brix-accent='${accent}']`, `${T}[data-brix-accent='${accent}']`],
        dark: [
            `.dark ${T} [data-brix-accent='${accent}']`,
            `.dark ${T}[data-brix-accent='${accent}']`,
            `${T}.dark [data-brix-accent='${accent}']`,
            `${T}.dark[data-brix-accent='${accent}']`,
        ],
    });

    // A set reads --muted-foreground without rebinding it, so the theme's own values
    // stand in for what the set inherits.
    const base = () => ({
        light: declaredBy(css, T),
        dark: declaredBy(css, `.dark ${T}`),
    });

    it('binds every token of all three accent sets, in every arrangement of the attributes', () => {
        const inherited = base();
        for (const accent of ['teal', 'amber', 'indigo']) {
            const selectors = arrangements(accent);
            for (const mode of ['light', 'dark'] as const) {
                const resolved = selectors[mode].map((selector) => ({
                    selector,
                    values: declaredBy(css, selector, inherited[mode]),
                }));
                for (const { selector, values } of resolved) {
                    expect(Object.keys(values).sort(), selector).toEqual([...SET_TOKENS].sort());
                    // Every arrangement is one rule, so every one paints the same set.
                    expect(values, selector).toEqual(resolved[0]!.values);
                }
            }
        }
    });

    /**
     * The hues themselves, pinned. Without this the set test above would pass on three
     * sets that all carried the same colour.
     */
    it('pins the accent hue and wash of each set, in both modes', () => {
        const inherited = base();
        const expectedValues: Record<string, Record<'light' | 'dark', [string, string]>> = {
            teal: {
                light: ['#0d4f4f', '#e7efef'],
                dark: ['#5eead4', 'color-mix(in oklab, #5eead4 12%, transparent)'],
            },
            amber: {
                light: ['#d4621f', '#fcefe6'],
                dark: ['#fb923c', 'color-mix(in oklab, #fb923c 12%, transparent)'],
            },
            indigo: {
                light: ['#3c4f9e', '#ebeef8'],
                dark: ['#a5b4fc', 'color-mix(in oklab, #a5b4fc 12%, transparent)'],
            },
        };
        for (const [accent, modes] of Object.entries(expectedValues)) {
            const selectors = arrangements(accent);
            for (const mode of ['light', 'dark'] as const) {
                const [hue, tint] = modes[mode];
                const values = declaredBy(css, selectors[mode][0]!, inherited[mode]);
                expect(values['--accent-base'], `${accent} ${mode} hue`).toBe(hue);
                expect(values['--accent-tint'], `${accent} ${mode} wash`).toBe(tint);
            }
        }
    });

    /** The one set whose text ink is not its own primary, which is why the token exists. */
    it('gives the amber set a darker ink than its primary', () => {
        const amber = declaredBy(css, `${T} [data-brix-accent='amber']`);
        // The owner's palette decision of 2026-12-25 deepened the light primary and the bar.
        expect(amber['--primary']).toBe('#a34c17');
        expect(amber['--primary-on-wash']).toBe('#8f4214');
        expect(amber['--accent-base']).toBe('#d4621f');
    });
});
