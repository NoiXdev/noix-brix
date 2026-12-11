import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { accentRoles, type AccentMode } from '../src/accent';
import { accentGrounds } from '../src/accentGrounds';
import contract from '../src/contract.json';
import { rawDeclarations, resolveDeclaration } from '../src/css';
import { checkTheme } from '../src/themeCheck';

/**
 * `report.entries` is every contract entry an accent's colour reads: each `pairs` and
 * `indicators` entry that names a derived role. The first case is the one that matters: the
 * accent's report and the theme gate measure the same thing, entry by entry.
 */

const graphite = readFileSync(resolve(import.meta.dirname, '../src/themes/graphite.css'), 'utf8');

const SELECTOR: Record<AccentMode, string> = {
    light: "[data-brix-theme='graphite']",
    dark: "[data-brix-theme='graphite'].dark",
};

interface Entry {
    modes?: Record<string, unknown>;
    enforced?: boolean;
    text?: string;
    on?: string;
    over?: string;
    mix?: number;
}

/** graphite's own `--primary` in a mode, as its file resolves it. */
function graphitePrimary(mode: AccentMode): string {
    const raw = rawDeclarations(graphite, SELECTOR[mode]);
    return resolveDeclaration(raw, '--primary', SELECTOR[mode]);
}

/**
 * The gate's figure for every entry in a mode, keyed by kind and index. The gate reports
 * readings in contract order and leaves out an entry whose `modes` is `null` for the mode, so
 * the n-th reading of a kind is the n-th entry drawn in that mode.
 */
function gateRatios(css: string, mode: AccentMode): Map<string, number> {
    const report = checkTheme(css, { theme: 'graphite' });
    expect(report.unreadable).toEqual([]);
    const ratios = new Map<string, number>();
    for (const [kind, entries] of [
        ['pair', contract.pairs as Entry[]],
        ['indicator', contract.indicators as Entry[]],
    ] as const) {
        const readings = report.readings.filter(
            (reading) => reading.kind === kind && reading.selector === SELECTOR[mode],
        );
        const drawn = entries
            .map((entry, index) => ({ entry, index }))
            .filter(({ entry }) => entry.modes?.[mode] !== null);
        expect(readings).toHaveLength(drawn.length);
        drawn.forEach(({ index }, place) => ratios.set(`${kind} ${index}`, readings[place]!.value));
    }
    return ratios;
}

/** graphite's sheet with the derived roles restated in both modes, as the accent draws them. */
function withAccent(roles: Record<AccentMode, Record<string, string>>): string {
    const block = (values: Record<string, string>): string =>
        Object.entries(values)
            .map(([token, value]) => `    ${token}: ${value};`)
            .join('\n');
    return (
        `${graphite}\n[data-brix-theme='graphite'] {\n${block(roles.light)}\n}\n` +
        `.dark [data-brix-theme='graphite'],\n[data-brix-theme='graphite'].dark {\n` +
        `${block(roles.dark)}\n}\n`
    );
}

describe('accentRoles: the contract entries', () => {
    it("measures every entry as the theme gate does, with graphite's own primary", () => {
        const grounds = accentGrounds('graphite')!;
        const results = {
            light: accentRoles(graphitePrimary('light'), { mode: 'light', ...grounds.light }),
            dark: accentRoles(graphitePrimary('dark'), { mode: 'dark', ...grounds.dark }),
        };
        const sheet = withAccent({ light: results.light.roles, dark: results.dark.roles });
        for (const mode of ['light', 'dark'] as const) {
            const gate = gateRatios(sheet, mode);
            const { entries } = results[mode].report;
            expect(entries.length).toBeGreaterThan(20);
            for (const entry of entries) {
                const figure = gate.get(`${entry.kind} ${entry.index}`);
                expect(figure, `${entry.kind} ${entry.index} in ${mode}`).toBeDefined();
                expect(entry.ratio, `${entry.kind} ${entry.index} in ${mode}`).not.toBeNull();
                expect(entry.ratio!, `${entry.kind} ${entry.index} in ${mode}`).toBeCloseTo(
                    figure!,
                    2,
                );
            }
        }
    });

    it('includes exactly the entries that name a derived role and are drawn in the mode', () => {
        const { report } = accentRoles('#0d4f4f', {
            mode: 'light',
            ...accentGrounds('noix')!.light,
        });
        const indicators = report.entries.filter((entry) => entry.kind === 'indicator');
        const indices = indicators.map((entry) => entry.index);
        // Indicator 12 is drawn in light only, 13 in dark only.
        expect(indices).toContain(12);
        expect(indices).not.toContain(13);
        for (const entry of report.entries) {
            expect(typeof entry.site === 'string' || entry.site === undefined).toBe(true);
        }
        const dark = accentRoles('#0d4f4f', { mode: 'dark', ...accentGrounds('noix')!.dark });
        const darkIndices = dark.report.entries
            .filter((entry) => entry.kind === 'indicator')
            .map((entry) => entry.index);
        expect(darkIndices).toContain(13);
        expect(darkIndices).not.toContain(12);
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
