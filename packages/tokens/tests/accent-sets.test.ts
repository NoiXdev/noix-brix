import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { rawDeclarations, resolveDeclaration } from '../src/css';
import { checkTheme, type ThemeReport } from '../src/themeCheck';
import registry from '../src/themes/registry.json';

/**
 * The accent sets, walked by the gate's own measuring.
 *
 * `checkTheme` reads a theme's three selectors and nothing else, which is its documented
 * contract and stays so (ADR 0021's amendment of 2026-12-25): an accent set is a rule one level
 * down, `[data-brix-accent='…']` under the theme, and the exported check does not look for one.
 * This suite is the repository's own walk of them. For every set a registered theme declares, it
 * lays the set's tokens over the theme's rule in each mode and hands the result to `checkTheme`
 * as a flat sheet under the theme's three selectors, so a set is held to every entry a theme is.
 *
 * The overlay follows invariant 2: the theme's own declarations are resolved on the theme rule
 * first, and only then is the set laid over them, so a token the theme writes as `var(--primary)`
 * keeps the theme's value under a set that does not restate it, as a browser computes it. A set
 * that forgot to restate such a token therefore reads here as it would on screen.
 *
 * The register half differs from the theme gate's in one place. The recorded ranges describe the
 * theme-level palettes, and a set is a different palette by design (amber's primary is far from
 * success on purpose), so an unenforced reading of a set is held to the contract's range unless
 * `SET_RANGES` gives that set its own, with the reason beside it.
 */

const srcDir = resolve(import.meta.dirname, '../src');
const RECORDED_TOLERANCE = 0.02;
const SET_RECORDED_TOLERANCE = 0.002;

/** The tokens a set restates in both modes: invariant 2 asks for `--primary-on-wash`. */
const SET_TOKENS = ['--primary', '--ring', '--primary-on-wash', '--accent-base', '--accent-tint'];

/**
 * A set's own recorded ranges, by set, mode and reading label, for the unenforced readings whose
 * theme-level range does not describe that set. Each reading here was measured on 2026-12-25 with
 * the owner's palette decisions in place (`docs/design/palette-decisions.html`, decision 3).
 */
const SET_RANGES: Record<string, Record<string, Record<string, [number, number]>>> = {
    indigo: {
        // indigo's primary is the info tone here, as amber's is, and a blue sits further from
        // the success green than the theme's teal does: under some visions the set reads past
        // the theme-level range, which only ever named a teal primary.
        light: {
            'info-success: --info and --success under normal': [0.194, 0.194],
            'info-success: --info and --success under deuteranopia': [0.17, 0.17],
            'info-success: --info and --success under protanopia': [0.179, 0.179],
        },
        dark: {
            'info-success: --info and --success under normal': [0.215, 0.215],
            'info-success: --info and --success under protanopia': [0.165, 0.165],
        },
    },
    amber: {
        light: {
            // amber's primary is the info tone here (no info role is bound), and an orange is far
            // from success by design: the set is recorded apart, as the theme-level entry is.
            'info-success: --info and --success under normal': [0.203, 0.203],
            'info-success: --info and --success under tritanopia': [0.248, 0.248],
        },
        dark: {
            'info-success: --info and --success under normal': [0.252, 0.252],
            'info-success: --info and --success under tritanopia': [0.299, 0.299],
        },
    },
};

interface Walked {
    theme: string;
    accent: string;
    report: ThemeReport;
}

function read(file: string): string {
    return readFileSync(resolve(srcDir, file), 'utf8');
}

/** Every accent name a theme's sheet declares a rule for. */
function accentsOf(css: string): string[] {
    return [...new Set([...css.matchAll(/\[data-brix-accent='([\w-]+)'\]/g)].map((m) => m[1]!))];
}

/** A theme rule's declarations with every reference resolved on that rule, where it can be. */
function resolvedOn(raw: Record<string, string>, where: string): Record<string, string> {
    const out: Record<string, string> = {};
    for (const name of Object.keys(raw)) {
        try {
            out[name] = resolveDeclaration(raw, name, where);
        } catch {
            // Left as written: the theme gate reports an unresolvable role of the theme itself.
            out[name] = raw[name]!;
        }
    }
    return out;
}

function block(selector: string, declarations: Record<string, string>): string {
    const body = Object.entries(declarations)
        .map(([name, value]) => `    ${name}: ${value};`)
        .join('\n');
    return `${selector} {\n${body}\n}\n`;
}

/** The set laid over the theme in both modes, as one flat sheet under the theme's selectors. */
function overlay(css: string, theme: string, accent: string): string {
    const lightSet = `[data-brix-theme='${theme}'] [data-brix-accent='${accent}']`;
    const modes = [
        {
            themeSelector: `[data-brix-theme='${theme}']`,
            setSelectors: [lightSet],
            written: `[data-brix-theme='${theme}']`,
        },
        {
            // In dark the element matches the light set rule too, so its declarations are laid
            // down first and the dark set's over them, as the browser cascades the two.
            themeSelector: `.dark [data-brix-theme='${theme}']`,
            setSelectors: [
                lightSet,
                `.dark [data-brix-theme='${theme}'] [data-brix-accent='${accent}']`,
            ],
            written: `.dark [data-brix-theme='${theme}'],\n[data-brix-theme='${theme}'].dark`,
        },
    ];
    return modes
        .map(({ themeSelector, setSelectors, written }) => {
            const base = resolvedOn(rawDeclarations(css, themeSelector), themeSelector);
            const own: Record<string, string> = Object.assign(
                {},
                ...setSelectors.map((selector) => rawDeclarations(css, selector)),
            );
            const setSelector = setSelectors.at(-1)!;
            const set: Record<string, string> = {};
            for (const name of Object.keys(own)) {
                set[name] = resolveDeclaration({ ...base, ...own }, name, setSelector);
            }
            return block(written, { ...base, ...set });
        })
        .join('\n');
}

const walked: Walked[] = Object.entries(registry).flatMap(([theme, file]) => {
    const css = read(file);
    return accentsOf(css).map((accent) => ({
        theme,
        accent,
        report: checkTheme(overlay(css, theme, accent), { theme }),
    }));
});

describe('the accent sets, walked by the gate', () => {
    it('finds the sets a theme declares', () => {
        expect(walked.map(({ theme, accent }) => `${theme} ${accent}`)).toEqual([
            'kingfisher teal',
            'kingfisher amber',
            'kingfisher indigo',
        ]);
    });

    it('restates every set token in both modes and under every arrangement', () => {
        for (const { theme, accent } of walked) {
            const css = read(registry[theme as keyof typeof registry]);
            const light = [
                `[data-brix-theme='${theme}'] [data-brix-accent='${accent}']`,
                `[data-brix-theme='${theme}'][data-brix-accent='${accent}']`,
            ];
            const dark = [
                `.dark [data-brix-theme='${theme}'] [data-brix-accent='${accent}']`,
                `.dark [data-brix-theme='${theme}'][data-brix-accent='${accent}']`,
                `[data-brix-theme='${theme}'].dark [data-brix-accent='${accent}']`,
                `[data-brix-theme='${theme}'].dark[data-brix-accent='${accent}']`,
            ];
            for (const selector of [...light, ...dark]) {
                const own = rawDeclarations(css, selector);
                for (const token of SET_TOKENS) {
                    expect(own[token], `${selector} restates ${token}`).toBeDefined();
                }
            }
            // The walk measures one arrangement per mode, so every other arrangement of that mode
            // must hold the same values, or an application that puts the attribute elsewhere
            // draws a set nothing measured.
            for (const group of [light, dark]) {
                const first = rawDeclarations(css, group[0]!);
                for (const selector of group.slice(1)) {
                    expect(
                        rawDeclarations(css, selector),
                        `${selector} equals ${group[0]}`,
                    ).toEqual(first);
                }
            }
        }
    });

    it('measures every set with nothing missing and nothing unreadable in an enforced entry', () => {
        for (const { theme, accent, report } of walked) {
            const where = `${theme} ${accent}`;
            expect(report.missingRoles, where).toEqual([]);
            expect(report.missingSelectors, where).toEqual([]);
            expect(
                report.unreadable.filter((entry) => entry.enforced),
                where,
            ).toEqual([]);
            expect(report.readings.length, where).toBeGreaterThan(0);
        }
    });

    it('keeps every enforced entry at its floor under every set', () => {
        for (const { theme, accent, report } of walked) {
            for (const { label, mode, value, floor, enforced } of report.readings) {
                if (!enforced) continue;
                expect(
                    value,
                    `${theme} ${accent} ${mode}: ${label} is ${value.toFixed(2)}`,
                ).toBeGreaterThanOrEqual(floor);
            }
        }
    });

    // The sequential ramp is recorded for a theme that leaves --sequential unbound, because a
    // consumer's brand primary is not chosen for it (#255). These sets are this repository's own
    // palettes, so the scale they draw through their primary is held to the floor as it was.
    it('keeps every step of the sequential scale at its floor under every set', () => {
        let seen = 0;
        for (const { theme, accent, report } of walked) {
            for (const { kind, label, mode, value, floor } of report.readings) {
                if (kind !== 'ramp') continue;
                seen += 1;
                expect(
                    value,
                    `${theme} ${accent} ${mode}: ${label} is ${value.toFixed(4)}`,
                ).toBeGreaterThanOrEqual(floor);
            }
        }
        expect(seen).toBeGreaterThan(0);
    });

    it('reads the today ring on a selected day in the fill ink, under amber dark too', () => {
        // The set's dark --primary is #fb923c, kingfisher's --brand-alt-light, so the orange ring
        // the date panel drew on a selected today was the fill's own colour (1.00). The ring takes
        // the fill's ink since the owner's decision of 2026-12-25, enforced at 3:1.
        const amber = walked.find(({ accent }) => accent === 'amber')!;
        const rings = amber.report.readings.filter(
            ({ mode, label }) =>
                mode === 'dark' && label.startsWith('--primary-foreground against --primary'),
        );
        expect(rings.length).toBeGreaterThan(0);
        for (const { value, enforced } of rings) {
            expect(enforced).toBe(true);
            expect(value).toBeGreaterThanOrEqual(3);
        }
        expect(
            amber.report.readings.filter(({ label }) =>
                label.includes('--brand-alt-light against --primary'),
            ),
        ).toEqual([]);
    });

    it("holds every unenforced reading to its range, or to the set's own", () => {
        const used = new Set<string>();
        for (const { theme, accent, report } of walked) {
            for (const { kind, label, mode, value, enforced, recorded } of report.readings) {
                if (enforced) continue;
                const own = SET_RANGES[accent]?.[mode]?.[label];
                if (own) used.add(`${accent} ${mode} ${label}`);
                const range = own ?? recorded;
                const where = `${theme} ${accent} ${mode}: ${label} is ${value.toFixed(3)}`;
                expect(range, `${where}, with no recorded range`).toBeDefined();
                const tolerance = kind === 'set' ? SET_RECORDED_TOLERANCE : RECORDED_TOLERANCE;
                expect
                    .soft(value, `${where}, recorded ${range!.join('-')}`)
                    .toBeGreaterThanOrEqual(range![0] - tolerance);
                expect
                    .soft(value, `${where}, recorded ${range!.join('-')}`)
                    .toBeLessThanOrEqual(range![1] + tolerance);
            }
        }
        // A set range nothing reads any more is a stale record: remove it with the reading.
        const listed = Object.entries(SET_RANGES).flatMap(([accent, modes]) =>
            Object.entries(modes).flatMap(([mode, labels]) =>
                Object.keys(labels).map((label) => `${accent} ${mode} ${label}`),
            ),
        );
        expect(listed.filter((key) => !used.has(key))).toEqual([]);
    });
});
