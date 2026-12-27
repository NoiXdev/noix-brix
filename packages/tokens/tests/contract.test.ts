import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { rawDeclarations } from '../src/css';
import { parseColor } from '../src/contrast';
import { checkTheme } from '../src/themeCheck';
import contract from '../src/contract.json';
import type { Vision } from '../src/perceptual';
import registry from '../src/themes/registry.json';

/**
 * The contract is what makes themes interchangeable: every theme binds the same role
 * names, in both modes, so no component ever needs to know which theme is on. This test
 * is the gate on that promise, read off the theme files as text.
 *
 * Registry paths are the package's own export subpaths (`./themes/<name>.css`), so they
 * resolve against `src/`.
 */
const srcDir = resolve(import.meta.dirname, '../src');

function read(file: string): string {
    return readFileSync(resolve(srcDir, file), 'utf8');
}

/** What a per-mode override may restate. Everything else about the entry is shared. */
interface Override {
    over?: string;
    against?: string;
    mix?: number;
    alpha?: number;
    min?: number;
}

/** The part every measured entry has, whichever list it is in. */
interface Measured {
    text?: string;
    ink?: string;
    modes?: Record<string, Override | null>;
    enforced?: boolean;
    why?: string;
    recorded?: [number, number];
}

/**
 * An indicator: an ink at a share over a ground, read against what surrounds it, and where it is
 * drawn. Mostly a non-text mark held to 3:1; two entries are text and carry a `min` of 4.5 — the
 * code gutter's numbers and the update notice's second line and dismiss control, both an ink at
 * a share over a ground — which is why the floor test below says "at least 3".
 */
interface Indicator extends Measured {
    ink: string;
    against: string;
    over?: string;
    alpha?: number;
    min: number;
    site: string;
}

/**
 * `indicators` read defensively, so that a contract without the list fails as a test rather
 * than as a type error — a missing list is a gap in the contract, and a gap belongs in the
 * gate's output where someone reads it.
 */
const indicators = ((contract as { indicators?: unknown[] }).indicators ?? []) as Indicator[];
const measured = [...(contract.pairs as Measured[]), ...indicators];

/** The optional roles: a theme may leave them unbound, and they read as their fallback then. */
const optionalRoles = (
    contract as unknown as { optionalRoles: { token: string; fallback: string; group: string }[] }
).optionalRoles;

/** Whether every registered theme declares `token` with an alpha under 1, in both modes. */
function translucentEverywhere(token: string): boolean {
    return Object.entries(registry).every(([theme, file]) => {
        const css = read(file);
        return [`[data-brix-theme='${theme}']`, `.dark [data-brix-theme='${theme}']`].every(
            (selector) => {
                const value = rawDeclarations(css, selector)[token];
                return value !== undefined && parseColor(value).alpha < 1;
            },
        );
    });
}

/** Every token an entry may name: the roles, and the optional roles with their fallback. */
const nameable = new Set<string>([
    ...contract.roles.map((role) => role.token),
    ...optionalRoles.map((role) => role.token),
]);

describe('token contract', () => {
    it('registers at least one theme', () => {
        expect(Object.keys(registry).length).toBeGreaterThan(0);
    });

    it('declares every role token in both modes, for every theme', () => {
        for (const [theme, file] of Object.entries(registry)) {
            const report = checkTheme(read(file), { theme });
            // The light rule and the dark rule written as a descendant; the same-element dark
            // form is held by the next test, so each failure names one selector.
            const asserted = report.missingRoles.filter(
                (entry) => entry.selector !== `[data-brix-theme='${theme}'].dark`,
            );
            expect(
                asserted.map((entry) => `${theme} ${entry.mode} ${entry.role}`),
                `${theme} roles`,
            ).toEqual([]);
            expect(
                report.missingSelectors.filter(
                    (selector) => selector !== `[data-brix-theme='${theme}'].dark`,
                ),
                `${theme} selectors`,
            ).toEqual([]);
            // A role that is declared but resolves to nothing (a dangling or circular var())
            // draws nothing exactly as an unbound one does, and the old reader caught it by
            // resolving the whole block.
            expect(
                report.unreadable.map((entry) => `${theme} ${entry.kind} ${entry.label}`),
                `${theme} unreadable`,
            ).toEqual([]);
        }
    });

    /**
     * In a running application `data-brix-theme` and the `dark` class land on the same element,
     * the document root. A dark rule written only as a descendant (`.dark [data-brix-theme]`)
     * would never match there, and dark mode would silently serve the light values — so
     * each theme's dark rule carries both forms, and both are checked.
     */
    it('binds dark mode whether the mode class sits on the theme element or above it', () => {
        for (const [theme, file] of Object.entries(registry)) {
            const same = `[data-brix-theme='${theme}'].dark`;
            const report = checkTheme(read(file), { theme });
            expect(report.missingSelectors, `${theme} dark, same element`).not.toContain(same);
            expect(
                report.missingRoles
                    .filter((entry) => entry.selector === same)
                    .map((entry) => `${theme} dark, same element, ${entry.role}`),
            ).toEqual([]);
        }
    });

    it('names every role token once, and names them as custom properties', () => {
        const names = contract.roles.map((role) => role.token);
        expect([...new Set(names)]).toEqual(names);
        for (const name of names) {
            expect(name, name).toMatch(/^--[a-z0-9-]+$/);
        }
    });

    /**
     * The optional roles are not in `roles`: a theme that binds none of them is valid, and a
     * role every theme must bind is a breaking change for every theme already written. Each
     * names the role it falls back to, and that role has to be one every theme binds.
     */
    it('falls every optional role back to a role, and keeps optional roles out of roles', () => {
        const names = new Set<string>(contract.roles.map((role) => role.token));
        const optional = optionalRoles;
        expect(optional.length).toBeGreaterThan(0);
        expect([...new Set(optional.map((role) => role.token))]).toHaveLength(optional.length);
        for (const role of optional) {
            expect(role.token, role.token).toMatch(/^--[a-z0-9-]+$/);
            expect(names.has(role.token), `${role.token} is not in roles`).toBe(false);
            expect(names.has(role.fallback), `${role.fallback} is a role`).toBe(true);
            expect(role.group, `${role.token} names its group`).toMatch(/^[a-z]+$/);
        }
        expect(contract.roles).toHaveLength(71);
    });

    /**
     * A theme binds an optional role's group whole or not at all (ADR 0031's amendment of
     * 2026-12-24), so a group is the unit a theme chooses. The solid destructive fill's ink is a
     * group of its own, so that a theme that binds the info three need not bind it, and so is the
     * sequential scale's colour (the amendment of 2026-12-27).
     */
    it('groups the optional roles: the info three, the solid destructive ink and the sequential colour', () => {
        const groups = new Map<string, string[]>();
        for (const role of optionalRoles) {
            groups.set(role.group, [...(groups.get(role.group) ?? []), role.token]);
        }
        expect(Object.fromEntries(groups)).toEqual({
            info: ['--info', '--info-foreground', '--info-on-wash'],
            destructive: ['--destructive-foreground'],
            sequential: ['--sequential'],
        });
        const ink = optionalRoles.find((role) => role.token === '--destructive-foreground');
        expect(ink?.fallback).toBe('--background');
        const scale = optionalRoles.find((role) => role.token === '--sequential');
        expect(scale?.fallback).toBe('--primary');
    });

    it('asks for both modes on every role', () => {
        for (const role of contract.roles) {
            expect(role.modes, role.token).toEqual(['light', 'dark']);
        }
    });

    it('points every contrast pair at role tokens', () => {
        const names = nameable;
        // `mix` is optional in the shape: a pair without it is plain text on a surface, with
        // no wash. Where it is given it has to be a share of a wash — a `mix` of 0 or 1 says
        // the pair means something other than "this hue tinting that surface".
        const pairs: { text: string; on: string; over: string; mix?: number; min: number }[] =
            contract.pairs;
        expect(pairs.length).toBeGreaterThan(0);
        for (const pair of pairs) {
            expect(names.has(pair.text), `${pair.text} is a role`).toBe(true);
            expect(names.has(pair.on), `${pair.on} is a role`).toBe(true);
            expect(names.has(pair.over), `${pair.over} is a role`).toBe(true);
            if (pair.mix !== undefined) {
                expect(pair.mix, `${pair.text} mix`).toBeGreaterThan(0);
                if (pair.mix === 1) {
                    // A share of 1 is `on` standing whole over `over`, which says something only
                    // for a role every theme declares with an alpha of its own: the code editor's
                    // selection band, `--code-selection` at its own 40% over the code surface
                    // (the owner's palette decision of 2026-12-25). For an opaque role it would
                    // be the text on `on` with `over` hidden, which is a pair without a wash.
                    expect(translucentEverywhere(pair.on), `${pair.on} is translucent`).toBe(true);
                } else {
                    expect(pair.mix, `${pair.text} mix`).toBeLessThan(1);
                }
            }
            expect(pair.min, `${pair.text} minimum`).toBeGreaterThanOrEqual(4.5);
        }
    });

    /**
     * A pair may differ by mode. `disabled:bg-input/50` in light is
     * `dark:disabled:bg-input/80` in dark, the field's dark fill (`dark:bg-input/30`) has no
     * light counterpart at all, and the field box's ground is a 30% `--input` wash in dark and
     * transparent in light (`modes.light` `mix` 0) — so a single `mix` for a pair describes at most one of the two modes, and the
     * other goes unmeasured while the gate reports a pass. `modes` carries the difference:
     * a per-mode object overrides `over`, `mix` and `min`, and `null` says the pairing is not
     * drawn in that mode and must not be measured there.
     */
    it('gives a per-mode override only the fields it may override, and only for real modes', () => {
        for (const entry of measured) {
            if (entry.modes === undefined) {
                continue;
            }
            const label = entry.text ?? entry.ink;
            for (const [mode, override] of Object.entries(entry.modes)) {
                expect(['light', 'dark'], `${label}: "${mode}" is a mode`).toContain(mode);
                if (override === null) {
                    continue;
                }
                expect(
                    Object.keys(override).every((key) =>
                        ['over', 'against', 'mix', 'alpha', 'min'].includes(key),
                    ),
                    `${label} ${mode} overrides only grounds, shares and the minimum`,
                ).toBe(true);
            }
            // A mode absent from `modes` takes the entry's own values, so `{ light: null }`
            // reads as "dark only" and is complete. What cannot be meant is both modes being
            // null: an entry drawn in neither mode is an entry that measures nothing.
            expect(
                Object.values(entry.modes).filter((override) => override === null).length,
                `${label} is drawn in at least one mode`,
            ).toBeLessThan(2);
        }
    });

    /**
     * An entry the gate records rather than enforces has to say why in the contract, not in a
     * reviewer's memory. `enforced: false` is how a measured figure below its floor is kept on
     * the record while the decision that would move it is open — and a gate that can be
     * switched off silently is a gate nobody can trust, so the reason is required and the
     * floor stays, because the floor is what makes the figure mean something.
     */
    it('makes every unenforced entry say why, and keeps its floor', () => {
        for (const entry of measured) {
            const label = entry.text ?? entry.ink;
            expect([true, false, undefined], `${label} enforced`).toContain(entry.enforced);
            if (entry.enforced === false) {
                expect(entry.why, `${label} says why it is not enforced`).toBeTruthy();
                expect((entry.why ?? '').length, `${label} why`).toBeGreaterThan(20);
                // The figure is what makes the record a tripwire rather than a note: the
                // contrast gate holds an unenforced entry to this range, so a palette that
                // drifts under it fails, and one that clears the floor fails too.
                expect(
                    entry.recorded,
                    `${label} carries the range it was measured at`,
                ).toHaveLength(2);
                const [low, high] = entry.recorded!;
                expect(low, `${label} recorded low`).toBeGreaterThanOrEqual(1);
                expect(high, `${label} recorded high`).toBeGreaterThanOrEqual(low);
            } else {
                expect(entry.why, `${label} is enforced, so it needs no reason`).toBeUndefined();
            }
        }
    });

    /**
     * WCAG 1.4.11: a thing a reader takes meaning from that is not text — a filled state
     * indicator, a component boundary, a resting pill edge — has to clear 3:1 against what
     * surrounds it. No `pairs` entry can say that, because every one of them is ink on a
     * ground. `indicators` is that shape: `ink` paints the thing, `against` is what surrounds
     * it, and the two may differ from what the ink composites over, which is what an outset
     * `ring-1` does — it is painted outside the border box, so a translucent ink composites
     * over whatever is behind the element while being read against the element it rings.
     *
     * Two entries are text: the code gutter's line numbers and the update notice's second line
     * and dismiss control, each an ink at a share over a ground, which only this shape can say.
     * Their `min` is 4.5, so what is held here is that no entry is below the 3:1 of a non-text
     * mark, not that every entry stops at it.
     */
    it('points every indicator at role tokens and keeps it to the 3:1 floor', () => {
        const names = nameable;
        expect(indicators.length).toBeGreaterThan(0);
        for (const indicator of indicators) {
            expect(names.has(indicator.ink), `${indicator.ink} is a role`).toBe(true);
            expect(names.has(indicator.against), `${indicator.against} is a role`).toBe(true);
            if (indicator.over !== undefined) {
                expect(names.has(indicator.over), `${indicator.over} is a role`).toBe(true);
            }
            if (indicator.alpha !== undefined) {
                expect(indicator.alpha, `${indicator.ink} alpha`).toBeGreaterThan(0);
                expect(indicator.alpha, `${indicator.ink} alpha`).toBeLessThan(1);
                expect(
                    indicator.over,
                    `${indicator.ink} is translucent, so it needs the ground it composites over`,
                ).toBeDefined();
            }
            expect(indicator.min, `${indicator.ink} minimum`).toBeGreaterThanOrEqual(3);
            expect(indicator.site, `${indicator.ink} names the site that draws it`).toBeTruthy();
        }
    });

    /**
     * `series` and `syntax` are sets of roles with a ground to be read against, a contrast
     * floor and a vision list. The two names are written out because the contract also holds
     * `pairs` and `indicators`, which are not sets of this shape and cannot be told apart from
     * one by their key. A third set entry nobody adds here is caught by the numbers gate's
     * count of entry kinds, which goes red the moment the contract grows a key.
     *
     * Their tokens are ordinary roles, so a token the contract does not declare would be a
     * floor on a colour no theme is asked to bind.
     */
    const SET_ENTRIES = ['series', 'syntax'] as const;
    type SetEntry = {
        tokens: string[];
        against: string;
        minAgainst: number;
        minDistance: number;
        visions: string[];
    };
    const entryOf = (name: (typeof SET_ENTRIES)[number]): SetEntry => {
        const entry = (contract as unknown as Record<string, SetEntry | undefined>)[name];
        expect(entry, `the contract has a ${name} entry`).toBeDefined();
        return entry!;
    };

    describe.each(SET_ENTRIES)('the %s entry', (name) => {
        it('points every token at a role in the contract', () => {
            const names = new Set<string>(contract.roles.map((role) => role.token));
            const entry = entryOf(name);
            expect(entry.tokens.length, `a ${name} set needs more than one role`).toBeGreaterThan(
                1,
            );
            expect([...new Set(entry.tokens)]).toEqual(entry.tokens);
            for (const token of entry.tokens) {
                expect(names.has(token), `${token} is a role`).toBe(true);
            }
            expect(names.has(entry.against), `${entry.against} is a role`).toBe(true);
        });

        it('asks for a floor, a ground and a vision list', () => {
            const entry = entryOf(name);
            expect(entry.against, 'against').toMatch(/^--/);
            expect(entry.minAgainst, 'minAgainst').toBeGreaterThanOrEqual(3);
            expect(entry.minDistance, 'minDistance').toBeGreaterThan(0);
            expect(entry.visions.length, 'visions').toBeGreaterThan(0);
        });

        /**
         * The entry's `visions` must be the module's `Vision` union, not a subset of it: a
         * vision added to the module would otherwise stay unmeasured here. The record is keyed
         * by the union, so adding a member without adding it here is a type error under
         * `pnpm typecheck`, and the equality below catches the other direction at run time.
         */
        it('measures every vision the perceptual module can simulate', () => {
            const simulable: Record<Vision, true> = {
                normal: true,
                deuteranopia: true,
                protanopia: true,
                tritanopia: true,
            };
            expect([...entryOf(name).visions].sort()).toEqual(Object.keys(simulable).sort());
        });
    });

    /**
     * `sets` holds set entries of the same shape, each with a name its readings carry. A token
     * may be an optional role, which is read at its fallback where a theme leaves it unbound. An
     * entry recorded rather than enforced says why and carries the distance range it was
     * measured at, as an unenforced pair or indicator does.
     */
    describe('the sets list', () => {
        type NamedSet = SetEntry & {
            name: string;
            site?: string;
            enforced?: boolean;
            why?: string;
            recorded?: [number, number];
        };
        const sets = (contract as unknown as { sets: NamedSet[] }).sets;

        it('names each set once and points every token at a role or an optional role', () => {
            expect(sets.length).toBeGreaterThan(0);
            expect([...new Set(sets.map((set) => set.name))]).toHaveLength(sets.length);
            for (const set of sets) {
                expect(set.name, set.name).toMatch(/^[a-z0-9-]+$/);
                expect(set.tokens.length, set.name).toBeGreaterThan(1);
                expect([...new Set(set.tokens)]).toEqual(set.tokens);
                for (const token of set.tokens) {
                    expect(nameable.has(token), `${set.name}: ${token} is a role`).toBe(true);
                }
                expect(nameable.has(set.against), `${set.name}: ${set.against}`).toBe(true);
                expect(set.minAgainst, set.name).toBeGreaterThanOrEqual(3);
                expect(set.minDistance, set.name).toBeGreaterThan(0);
                expect([...set.visions].sort(), set.name).toEqual(
                    ['deuteranopia', 'normal', 'protanopia', 'tritanopia'].sort(),
                );
                expect(set.site, `${set.name} names where it is drawn`).toBeTruthy();
            }
        });

        it('makes an unenforced set say why and carry its range', () => {
            for (const set of sets) {
                expect([true, false, undefined], `${set.name} enforced`).toContain(set.enforced);
                if (set.enforced === false) {
                    expect((set.why ?? '').length, `${set.name} why`).toBeGreaterThan(20);
                    expect(set.recorded, `${set.name} recorded`).toHaveLength(2);
                    expect(set.recorded![1]).toBeGreaterThanOrEqual(set.recorded![0]);
                } else {
                    expect(set.why, `${set.name} needs no reason`).toBeUndefined();
                }
            }
        });

        it("holds info apart from success by the series entry's own threshold", () => {
            const info = sets.find((set) => set.name === 'info-success');
            expect(info).toBeDefined();
            expect(info!.tokens).toEqual(['--info', '--success']);
            expect(info!.against).toBe('--card');
            expect(info!.minAgainst).toBe(3);
            expect(info!.minDistance).toBe(entryOf('series').minDistance);
        });
    });

    /**
     * `ramps` holds ordered scales, which `sets` cannot spell: a wash of a role at rising shares
     * over a ground, with a role of its own for zero, each step held apart from the one below it.
     */
    describe('the ramps list', () => {
        type Ramp = {
            name: string;
            role: string;
            over: string;
            shares: number[];
            zero: string;
            minDistance: number;
            visions: string[];
            site?: string;
            enforced?: boolean;
            why?: string;
            recorded?: number[];
        };
        const ramps = (contract as unknown as { ramps: Ramp[] }).ramps;

        it('names each ramp once, points it at roles and orders its shares', () => {
            expect(ramps.length).toBeGreaterThan(0);
            expect([...new Set(ramps.map((ramp) => ramp.name))]).toHaveLength(ramps.length);
            for (const ramp of ramps) {
                expect(ramp.name, ramp.name).toMatch(/^[a-z0-9-]+$/);
                for (const token of [ramp.role, ramp.over, ramp.zero]) {
                    expect(nameable.has(token), `${ramp.name}: ${token} is a role`).toBe(true);
                }
                expect(ramp.shares.length, ramp.name).toBeGreaterThan(1);
                for (const [index, share] of ramp.shares.entries()) {
                    expect(share, ramp.name).toBeGreaterThan(
                        index === 0 ? 0 : ramp.shares[index - 1]!,
                    );
                    expect(share, ramp.name).toBeLessThanOrEqual(1);
                }
                expect(ramp.minDistance, ramp.name).toBeGreaterThan(0);
                expect([...ramp.visions].sort(), ramp.name).toEqual(
                    ['deuteranopia', 'normal', 'protanopia', 'tritanopia'].sort(),
                );
                expect(ramp.site, `${ramp.name} names where it is drawn`).toBeTruthy();
                // A ramp recorded rather than enforced says why, carries the range it reads at,
                // and names an optional role: a theme that binds it is enforced, so the escape is
                // only ever the fallback's (#255).
                if (ramp.enforced === false) {
                    expect(ramp.why?.length ?? 0, `${ramp.name} says why`).toBeGreaterThan(20);
                    expect(ramp.recorded, `${ramp.name} carries a range`).toHaveLength(2);
                    for (const bound of ramp.recorded!) {
                        expect(typeof bound, ramp.name).toBe('number');
                    }
                    expect(
                        optionalRoles.map((role) => role.token),
                        `${ramp.name}: ${ramp.role} is an optional role`,
                    ).toContain(ramp.role);
                }
            }
        });

        it("holds the sequential scale to the series entry's own threshold", () => {
            const sequential = ramps.find((ramp) => ramp.name === 'sequential');
            expect(sequential).toMatchObject({
                role: '--sequential',
                over: '--card',
                shares: [0.3, 0.53, 0.77, 1],
                zero: '--muted',
            });
            expect(sequential!.minDistance).toBe(entryOf('series').minDistance);
        });
    });

    it('measures a syntax token against the code surface, not the card', () => {
        const syntax = entryOf('syntax');
        expect(syntax.against).toBe('--code-surface');
        expect(syntax.minAgainst).toBe(4.5);
    });

    it('maps every registered theme to its own export subpath', () => {
        for (const [theme, file] of Object.entries(registry)) {
            expect(file, theme).toBe(`./themes/${theme}.css`);
            expect(() => read(file), theme).not.toThrow();
        }
    });
});

/**
 * The `@theme inline` map in wiring.css is what turns a role token into a Tailwind
 * utility, and it is the reason this package exists: a role nothing maps is a token the
 * applications cannot reach, and a mapping that points at a name no theme binds is a
 * utility that resolves to nothing. Neither shows up anywhere else, so both directions
 * are checked here.
 */
describe('the Tailwind map', () => {
    const wiringCss = readFileSync(resolve(srcDir, 'wiring.css'), 'utf8');
    const map = rawDeclarations(wiringCss, '@theme inline');
    const roles = contract.roles.map((role) => role.token);

    /** Every role the map refers to, directly or inside a `calc()`. */
    const referenced = new Set<string>();
    for (const value of Object.values(map)) {
        for (const match of value.matchAll(/var\((--[\w-]+)/g)) {
            referenced.add(match[1]!);
        }
    }

    /**
     * Roles that reach the applications without a `@theme` entry. Each needs a reason: an
     * entry without one is a role somebody forgot, and the completeness assertion below
     * refuses both a new role missing from the map and a stale entry here.
     */
    const SERIES_REASON =
        'read from the document by the chart family and handed to a canvas, so a Tailwind utility would never be used';
    const SYNTAX_REASON =
        'read from the document by the code editor and handed to a highlighter, so a Tailwind utility would never be used';
    const UNMAPPED: Record<string, string> = {
        '--progress-high': 'read as an inline `var(--progress-high)` on the bar, as in the source',
        '--progress-mid': 'read as an inline `var(--progress-mid)` on the bar, as in the source',
        '--progress-low': 'read as an inline `var(--progress-low)` on the bar, as in the source',
        '--series-1': SERIES_REASON,
        '--series-2': SERIES_REASON,
        '--series-3': SERIES_REASON,
        '--series-4': SERIES_REASON,
        '--series-5': SERIES_REASON,
        ...Object.fromEntries(
            [
                '--syntax-tag',
                '--syntax-attribute',
                '--syntax-string',
                '--syntax-keyword',
                '--syntax-number',
                '--syntax-comment',
                '--syntax-meta',
                '--syntax-invalid',
                '--code-surface',
                '--code-foreground',
                '--code-selection',
            ].map((token) => [token, SYNTAX_REASON]),
        ),
        '--font-sans':
            "Tailwind's own `--font-sans` theme variable already makes `font-sans` read it",
        '--font-heading':
            'generated by `@utility font-heading`; a `@theme` key would refer to itself',
    };

    it('reads the map at all', () => {
        expect(Object.keys(map).length).toBeGreaterThan(0);
    });

    it('points every mapping at a role in the contract', () => {
        const names = nameable;
        for (const [key, value] of Object.entries(map)) {
            for (const match of value.matchAll(/var\((--[\w-]+)/g)) {
                expect(names.has(match[1]!), `${key}: ${value}`).toBe(true);
            }
        }
    });

    it('maps every role, or gives a reason why it needs no mapping', () => {
        const unmapped = roles.filter((role) => !referenced.has(role));
        expect(unmapped.sort()).toEqual(Object.keys(UNMAPPED).sort());
    });

    it('gives each unmapped role a reason, and keeps the list free of real roles', () => {
        const names = new Set(roles);
        for (const [token, reason] of Object.entries(UNMAPPED)) {
            expect(names.has(token), `${token} is a role`).toBe(true);
            expect(reason.length, `${token} has a reason`).toBeGreaterThan(20);
        }
    });

    /**
     * An optional role is aliased with its fallback, so a utility naming it draws the fallback
     * under a theme that leaves it unbound instead of resolving to nothing.
     */
    it('maps every optional role through its fallback', () => {
        for (const role of optionalRoles) {
            const key = `--color-${role.token.slice(2)}`;
            expect(map[key], key).toBe(`var(${role.token}, var(${role.fallback}))`);
        }
    });

    it('derives the four radii from the one shape role', () => {
        for (const step of ['sm', 'md', 'lg', 'xl']) {
            expect(map[`--radius-${step}`], `--radius-${step}`).toContain('var(--radius)');
        }
    });
});
