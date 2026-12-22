import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { accentRoles, type AccentMode } from '../src/accent';
import { accentGrounds } from '../src/accentGrounds';
import contract from '../src/contract.json';
import { checkTheme } from '../src/themeCheck';

/**
 * `report.entries` is every contract entry an accent's colour reads: each `pairs` and
 * `indicators` entry that names a derived role. The first case is the one that matters: the
 * accent's report and the theme gate measure the same thing, entry by entry, in every shipped
 * theme and under every selector the gate walks.
 */

const THEMES = ['kingfisher', 'graphite', 'noix', 'klubkern'] as const;

function sheetOf(theme: string): string {
    return readFileSync(resolve(import.meta.dirname, `../src/themes/${theme}.css`), 'utf8');
}

/** The selectors the gate walks, with the mode each one is. */
function selectors(theme: string): { mode: AccentMode; selector: string }[] {
    return [
        { mode: 'light', selector: `[data-brix-theme='${theme}']` },
        { mode: 'dark', selector: `.dark [data-brix-theme='${theme}']` },
        { mode: 'dark', selector: `[data-brix-theme='${theme}'].dark` },
    ];
}

interface Entry {
    modes?: Record<string, unknown>;
    enforced?: boolean;
    text?: string;
    on?: string;
    over?: string;
    mix?: number;
    ink?: string;
    against?: string;
}

/**
 * The gate's figure for every entry under one selector, keyed by kind and index. The gate
 * reports readings in contract order and leaves out an entry whose `modes` is `null` for the
 * mode, so the n-th reading of a kind is the n-th entry drawn in that mode.
 */
function gateRatios(
    css: string,
    theme: string,
    mode: AccentMode,
    selector: string,
): Map<string, number> {
    const report = checkTheme(css, { theme });
    expect(report.unreadable).toEqual([]);
    const ratios = new Map<string, number>();
    for (const [kind, entries] of [
        ['pair', contract.pairs as Entry[]],
        ['indicator', contract.indicators as Entry[]],
    ] as const) {
        const readings = report.readings.filter(
            (reading) => reading.kind === kind && reading.selector === selector,
        );
        const drawn = entries
            .map((entry, index) => ({ entry, index }))
            .filter(({ entry }) => entry.modes?.[mode] !== null);
        expect(readings).toHaveLength(drawn.length);
        drawn.forEach(({ index }, place) => ratios.set(`${kind} ${index}`, readings[place]!.value));
    }
    return ratios;
}

/** A theme's sheet with the derived roles restated in both modes, as the accent draws them. */
function withAccent(theme: string, roles: Record<AccentMode, Record<string, string>>): string {
    const block = (values: Record<string, string>): string =>
        Object.entries(values)
            .map(([token, value]) => `    ${token}: ${value};`)
            .join('\n');
    return (
        `${sheetOf(theme)}\n[data-brix-theme='${theme}'] {\n${block(roles.light)}\n}\n` +
        `.dark [data-brix-theme='${theme}'],\n[data-brix-theme='${theme}'].dark {\n` +
        `${block(roles.dark)}\n}\n`
    );
}

/** The optional roles and their fallbacks, from the contract. */
const FALLBACK = Object.fromEntries(
    contract.optionalRoles.map((role) => [role.token, role.fallback] as const),
) as Record<string, string | undefined>;

/**
 * Whether a role reads as one of the derived roles: it is one, or it is an optional role the
 * grounds leave unbound whose fallback does. `bound` holds the roles the grounds give.
 */
function isAccents(token: string, derived: Set<string>, bound: Set<string>): boolean {
    if (derived.has(token)) return true;
    if (bound.has(token)) return false;
    const fallback = FALLBACK[token];
    return fallback !== undefined && isAccents(fallback, derived, bound);
}

/**
 * The entries an accent must report in a mode, computed from the contract alone: every entry
 * drawn in the mode with a role that reads as a derived role (`isAccents`). No `modes` override restates a role
 * today (only shares), so the top-level roles are the roles in every mode; the override keys are
 * read as well, so that one which did restate a role would still be counted.
 */
function expectedEntries(
    mode: AccentMode,
    derived: Set<string>,
    bound: Set<string> = new Set(),
): string[] {
    const expected: string[] = [];
    for (const [kind, entries, keys] of [
        ['pair', contract.pairs as Entry[], ['text', 'on', 'over']],
        ['indicator', contract.indicators as Entry[], ['ink', 'over', 'against']],
    ] as const) {
        entries.forEach((entry, index) => {
            const override = entry.modes?.[mode];
            if (override === null) return;
            const drawn = { ...entry, ...((override as object | undefined) ?? {}) } as Record<
                string,
                unknown
            >;
            const names = keys.map((key) => drawn[key]).filter((v) => typeof v === 'string');
            if (names.some((name) => isAccents(name as string, derived, bound)))
                expected.push(`${kind} ${index}`);
        });
    }
    return expected;
}

describe('accentRoles: the contract entries', () => {
    for (const theme of THEMES) {
        for (const colour of ['#e8732a', '#5b3fd1']) {
            it(`measures every entry as the theme gate does, ${colour} on ${theme}`, () => {
                const grounds = accentGrounds(theme)!;
                const results = {
                    light: accentRoles(colour, { mode: 'light', ...grounds.light }),
                    dark: accentRoles(colour, { mode: 'dark', ...grounds.dark }),
                };
                const sheet = withAccent(theme, {
                    light: results.light.roles,
                    dark: results.dark.roles,
                });
                for (const { mode, selector } of selectors(theme)) {
                    const gate = gateRatios(sheet, theme, mode, selector);
                    const { entries } = results[mode].report;
                    for (const entry of entries) {
                        const where = `${entry.kind} ${entry.index} under ${selector}`;
                        const figure = gate.get(`${entry.kind} ${entry.index}`);
                        expect(figure, where).toBeDefined();
                        expect(entry.ratio, where).not.toBeNull();
                        // Five decimals: a ground rounded to hex moved kingfisher's figures by
                        // up to 0.016, which this catches by three orders of magnitude.
                        expect(entry.ratio!, where).toBeCloseTo(figure!, 5);
                    }
                }
            });
        }
    }

    it('reports exactly the entries that name a derived role and are drawn in the mode', () => {
        for (const theme of THEMES) {
            for (const mode of ['light', 'dark'] as const) {
                const { roles, report } = accentRoles('#0d4f4f', {
                    mode,
                    ...accentGrounds(theme)![mode],
                });
                const derived = new Set(Object.keys(roles));
                expect(report.entries.map((entry) => `${entry.kind} ${entry.index}`)).toEqual(
                    expectedEntries(
                        mode,
                        derived,
                        new Set(Object.keys(accentGrounds(theme)![mode].roles ?? {})),
                    ),
                );
            }
        }
        // Indicator 12 is drawn in light only and 13 in dark only, so the two sets differ.
        const derived = new Set(
            Object.keys(
                accentRoles('#0d4f4f', { mode: 'light', ...accentGrounds('noix')!.light }).roles,
            ),
        );
        expect(expectedEntries('light', derived)).toContain('indicator 12');
        expect(expectedEntries('light', derived)).not.toContain('indicator 13');
        expect(expectedEntries('dark', derived)).toContain('indicator 13');
        expect(expectedEntries('dark', derived)).not.toContain('indicator 12');
    });

    it('reports an entry on an unbound info role, and not once the grounds bind it', () => {
        const grounds = accentGrounds('graphite')!.light;
        const unbound = accentRoles('#5b3fd1', { mode: 'light', ...grounds });
        const infoOnly = (contract.pairs as Entry[])
            .map((entry, index) => ({ entry, index }))
            .filter(
                ({ entry }) =>
                    [entry.text, entry.on, entry.over].every(
                        (token) => token === undefined || !unbound.roles[token],
                    ) &&
                    [entry.text, entry.on, entry.over].some((token) => token?.startsWith('--info')),
            )
            .map(({ index }) => `pair ${index}`);
        expect(infoOnly.length).toBeGreaterThan(0);
        const reported = unbound.report.entries.map((entry) => `${entry.kind} ${entry.index}`);
        for (const key of infoOnly) expect(reported).toContain(key);
        // Through the fallback the info roles read as the derived primary family.
        const first = unbound.report.entries.find(
            (entry) => `${entry.kind} ${entry.index}` === infoOnly[0],
        )!;
        expect(first.ratio).not.toBeNull();

        const roles = {
            ...grounds.roles,
            '--info': '#2563eb',
            '--info-foreground': '#ffffff',
            '--info-on-wash': '#1d4ed8',
        };
        const bound = accentRoles('#5b3fd1', { mode: 'light', ...grounds, roles });
        const boundReported = bound.report.entries.map((entry) => `${entry.kind} ${entry.index}`);
        for (const key of infoOnly) expect(boundReported).not.toContain(key);
        expect(boundReported).toEqual(
            expectedEntries(
                'light',
                new Set(Object.keys(bound.roles)),
                new Set(Object.keys(roles)),
            ),
        );
    });

    it('says which entries the contract enforces', () => {
        const { report } = accentRoles('#0d4f4f', {
            mode: 'light',
            ...accentGrounds('graphite')!.light,
        });
        for (const entry of report.entries) {
            const source = (entry.kind === 'pair' ? contract.pairs : contract.indicators)[
                entry.index
            ] as Entry;
            expect(entry.enforced).toBe(source.enforced !== false);
        }
        expect(report.entries.some((entry) => !entry.enforced)).toBe(true);
        expect(report.entries.some((entry) => entry.enforced)).toBe(true);
    });

    it('copies each entry site as the contract writes it', () => {
        const { report } = accentRoles('#0d4f4f', {
            mode: 'light',
            ...accentGrounds('graphite')!.light,
        });
        for (const entry of report.entries) {
            const source = (entry.kind === 'pair' ? contract.pairs : contract.indicators)[
                entry.index
            ] as { site?: string };
            expect(entry.site).toBe(source.site);
        }
    });

    it('reports a yellow that fails a plain primary entry, and moves nothing for it', () => {
        const colour = '#f5c518';
        let result: ReturnType<typeof accentRoles> | undefined;
        expect(() => {
            result = accentRoles(colour, { mode: 'light', ...accentGrounds('graphite')!.light });
        }).not.toThrow();
        const { roles, report } = result!;
        const plain = report.entries.find((entry) => {
            const source = contract.pairs[entry.index] as Entry;
            return (
                entry.kind === 'pair' &&
                source.text === '--primary' &&
                source.over === '--background' &&
                source.mix === undefined
            );
        });
        expect(plain).toBeDefined();
        expect(plain!.passes).toBe(false);
        expect(report.ok).toBe(false);
        expect(roles['--primary']).toBe(colour);
    });

    it('leaves an entry on a role the grounds do not give unmeasured, and ok untouched by it', () => {
        const { roles, report } = accentRoles('#0d4f4f', {
            mode: 'light',
            background: '#ffffff',
            card: '#ffffff',
            popover: '#ffffff',
        });
        expect(roles['--primary']).toBe('#0d4f4f');
        const sidebar = report.entries.filter(
            (entry) => entry.ground.includes('--sidebar') || entry.ink.includes('--sidebar'),
        );
        expect(sidebar.length).toBeGreaterThan(0);
        for (const entry of sidebar) {
            if (entry.ground === '--sidebar') {
                expect(entry.ratio).toBeNull();
                expect(entry.passes).toBeNull();
            }
        }
        expect(sidebar.some((entry) => entry.ratio === null)).toBe(true);
        expect(report.ok).toBe(true);
    });

    it('measures an unenforced entry and does not fail the report on it', () => {
        const { report } = accentRoles('#009cb2', {
            mode: 'light',
            ...accentGrounds('noix')!.light,
        });
        const unenforced = report.entries.filter((entry) => {
            const source = (entry.kind === 'pair' ? contract.pairs : contract.indicators)[
                entry.index
            ] as Entry;
            return source.enforced === false;
        });
        expect(unenforced.length).toBeGreaterThan(0);
        for (const entry of unenforced) {
            expect(entry.ratio).not.toBeNull();
            expect(entry.passes).toBe(entry.ratio! >= entry.min);
        }
        const failingUnenforced = unenforced.filter((entry) => entry.passes === false);
        const enforcedFailing = report.entries.filter(
            (entry) =>
                entry.passes === false &&
                (
                    (entry.kind === 'pair' ? contract.pairs : contract.indicators)[
                        entry.index
                    ] as Entry
                ).enforced !== false,
        );
        const rolesPass = report.roles.every((role) => role.readings.every((each) => each.passes));
        expect(report.ok).toBe(rolesPass && enforcedFailing.length === 0);
        // The noix light ring on a hovered row is recorded under 3:1: the case this is about.
        expect(failingUnenforced.length).toBeGreaterThan(0);
    });
});
