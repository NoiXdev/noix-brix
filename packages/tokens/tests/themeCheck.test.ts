import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import contract from '../src/contract.json';
import { checkTheme, formatThemeReport } from '../src/themeCheck';

/**
 * `checkTheme` is the function a consumer runs on a theme of their own, and the function this
 * package's own gate measures the three shipped themes through. These cases are the consumer's
 * side of it: a sheet that is complete, a sheet that is missing one thing at a time, and a
 * sheet the colour maths cannot read, which has to come back as a report and never as a throw.
 */
const graphite = readFileSync(resolve(import.meta.dirname, '../src/themes/graphite.css'), 'utf8');

/** Graphite's stylesheet under another name, which is what a consumer's copy-and-edit is. */
function renamed(name: string): string {
    return graphite.replaceAll("data-brix-theme='graphite'", `data-brix-theme='${name}'`);
}

const LIGHT = (name: string): string => `[data-brix-theme='${name}']`;
const DARK_ABOVE = (name: string): string => `.dark [data-brix-theme='${name}']`;
const DARK_SAME = (name: string): string => `[data-brix-theme='${name}'].dark`;

/** The index of the dark rule's start, and the sheet cut off there, for dark-block surgery. */
function darkStart(css: string, name: string): number {
    return css.indexOf(`${DARK_ABOVE(name)},`);
}

describe('checkTheme', () => {
    it('passes a complete copy of graphite under another name', () => {
        const report = checkTheme(renamed('harbor'), { theme: 'harbor' });
        expect(report.theme).toBe('harbor');
        expect(report.missingRoles).toEqual([]);
        expect(report.missingSelectors).toEqual([]);
        expect(report.unreadable).toEqual([]);
        expect(report.readings.length).toBeGreaterThan(0);
        expect(report.ok).toBe(true);
    });

    it('reports a role removed from the dark block only, for dark and not for light', () => {
        const css = renamed('harbor');
        const at = darkStart(css, 'harbor');
        const dark = css.slice(at).replace(/^\s*--ring:.*$/m, '');
        const report = checkTheme(css.slice(0, at) + dark, { theme: 'harbor' });
        const ring = report.missingRoles.filter((entry) => entry.role === '--ring');
        expect(ring.map((entry) => entry.mode)).toEqual(['dark', 'dark']);
        expect(ring.map((entry) => entry.selector).sort()).toEqual(
            [DARK_ABOVE('harbor'), DARK_SAME('harbor')].sort(),
        );
        expect(report.missingRoles.filter((entry) => entry.mode === 'light')).toEqual([]);
        expect(report.ok).toBe(false);
    });

    it('names the dark prelude a sheet leaves out', () => {
        const css = renamed('harbor').replace(
            `${DARK_ABOVE('harbor')},\n${DARK_SAME('harbor')} {`,
            `${DARK_ABOVE('harbor')} {`,
        );
        expect(css).not.toBe(renamed('harbor'));
        const report = checkTheme(css, { theme: 'harbor' });
        expect(report.missingSelectors).toEqual([DARK_SAME('harbor')]);
        expect(report.ok).toBe(false);
    });

    it('lists an enforced pair under its floor with its figure, and fails', () => {
        // The light primary ink on its own fill goes to the fill's own colour: 1:1.
        const css = renamed('harbor').replace(
            /(\[data-brix-theme='harbor'\] \{[\s\S]*?--primary-foreground:)[^;]*;/,
            '$1 #37474f;',
        );
        const report = checkTheme(css, { theme: 'harbor' });
        const failing = report.readings.filter((reading) => reading.enforced && !reading.passes);
        expect(failing.length).toBeGreaterThan(0);
        const hit = failing.find((reading) => reading.label.startsWith('--primary-foreground'));
        expect(hit).toBeDefined();
        expect(hit!.kind).toBe('pair');
        expect(hit!.mode).toBe('light');
        expect(hit!.selector).toBe(LIGHT('harbor'));
        expect(hit!.floor).toBe(4.5);
        expect(hit!.value).toBeLessThan(4.5);
        expect(report.ok).toBe(false);
    });

    it('reports an unenforced entry far under 3:1 and still passes', () => {
        // `--border` against the page is a recorded entry; flattening it onto the page reads 1.00.
        const css = renamed('harbor').replace(
            /(\[data-brix-theme='harbor'\] \{[\s\S]*?--border:)[^;]*;/,
            '$1 #ffffff;',
        );
        const report = checkTheme(css, { theme: 'harbor' });
        const flat = report.readings.filter(
            (reading) =>
                reading.kind === 'indicator' &&
                reading.label.startsWith('--border against --background') &&
                reading.mode === 'light',
        );
        expect(flat.length).toBeGreaterThan(0);
        for (const reading of flat) {
            expect(reading.enforced).toBe(false);
            expect(reading.passes).toBe(false);
            expect(reading.value).toBeLessThan(1.5);
        }
        expect(report.ok).toBe(true);
    });

    it('lists a value the maths cannot read and does not throw', () => {
        const mixed = renamed('harbor').replace(
            /(\[data-brix-theme='harbor'\] \{[\s\S]*?--primary:)[^;]*;/,
            '$1 color-mix(in oklab, #0d4f4f 90%, white);',
        );
        const typo = renamed('harbor').replace(
            /(\[data-brix-theme='harbor'\] \{[\s\S]*?--success:)[^;]*;/,
            '$1 #12;',
        );
        for (const css of [mixed, typo]) {
            let report;
            expect(() => (report = checkTheme(css, { theme: 'harbor' }))).not.toThrow();
            expect(report!.unreadable.length).toBeGreaterThan(0);
            for (const entry of report!.unreadable) {
                expect(entry.reason.length).toBeGreaterThan(0);
                expect(entry.selector).toBeTruthy();
            }
            expect(report!.ok).toBe(false);
        }
        const report = checkTheme(mixed, { theme: 'harbor' });
        expect(report.unreadable.some((entry) => /cannot measure/.test(entry.reason))).toBe(true);
    });

    it('does not throw on a sheet with unbalanced braces or a dangling reference', () => {
        expect(() => checkTheme(`[data-brix-theme='x'] { --a: 1;`, { theme: 'x' })).not.toThrow();
        const dangling = renamed('harbor').replace(
            /(\[data-brix-theme='harbor'\] \{[\s\S]*?--primary:)[^;]*;/,
            '$1 var(--nowhere);',
        );
        const report = checkTheme(dangling, { theme: 'harbor' });
        expect(report.unreadable.some((entry) => /--nowhere/.test(entry.reason))).toBe(true);
        expect(report.ok).toBe(false);
    });

    it('yields no reading for a mode an entry is not drawn in', () => {
        const report = checkTheme(renamed('harbor'), { theme: 'harbor' });
        // The date panel's today ring in dark, `--brand-alt-light` against a popover, is drawn in
        // dark only (`modes: { light: null }`). (`--input` against the page was this example
        // until the palette decisions of 2026-12-25 measured that edge in light too.)
        const ring = report.readings.filter((reading) =>
            reading.label.startsWith('--brand-alt-light against --popover'),
        );
        expect(ring.length).toBeGreaterThan(0);
        expect(ring.every((reading) => reading.mode === 'dark')).toBe(true);
    });

    it('applies a per-mode override to the share it names', () => {
        const report = checkTheme(renamed('harbor'), { theme: 'harbor' });
        // The invalid recipient chip's label: a 30% `--input` wash in dark, none in light.
        const chip = report.readings.filter((reading) =>
            /^--destructive on \d+% --input over --background$/.test(reading.label),
        );
        const light = chip.filter((reading) => reading.mode === 'light');
        const dark = chip.filter((reading) => reading.mode === 'dark');
        expect(light.length).toBeGreaterThan(0);
        expect(dark.length).toBeGreaterThan(0);
        expect(light.every((reading) => reading.label.includes(' 0% --input'))).toBe(true);
        expect(dark.every((reading) => reading.label.includes(' 30% --input'))).toBe(true);
    });

    it('measures both dark preludes for every dark reading', () => {
        const report = checkTheme(renamed('harbor'), { theme: 'harbor' });
        const selectors = new Set(
            report.readings.filter((r) => r.mode === 'dark').map((r) => r.selector),
        );
        expect([...selectors].sort()).toEqual([DARK_ABOVE('harbor'), DARK_SAME('harbor')].sort());
    });

    it('measures the series and the syntax sets as readings', () => {
        const report = checkTheme(renamed('harbor'), { theme: 'harbor' });
        const kinds = new Set(report.readings.map((reading) => reading.kind));
        expect([...kinds].sort()).toEqual(['indicator', 'pair', 'ramp', 'series', 'set', 'syntax']);
        const apart = report.readings.find(
            (reading) => reading.kind === 'series' && reading.label.includes('under deuteranopia'),
        );
        expect(apart).toBeDefined();
        expect(apart!.floor).toBe(0.09);
        expect(apart!.enforced).toBe(true);
    });

    it('reports all three selectors missing for a theme name the sheet does not hold', () => {
        const report = checkTheme(graphite, { theme: 'no-such-theme' });
        expect(report.missingSelectors).toEqual([
            LIGHT('no-such-theme'),
            DARK_ABOVE('no-such-theme'),
            DARK_SAME('no-such-theme'),
        ]);
        expect(report.readings).toEqual([]);
        expect(report.ok).toBe(false);
    });
});

describe('what a consumer will actually write', () => {
    const canonical = checkTheme(renamed('harbor'), { theme: 'harbor' });

    it('finds a role that resolves to nothing even where no entry reads it', () => {
        const css = renamed('harbor').replace(
            /(\[data-brix-theme='harbor'\] \{[\s\S]*?--card-foreground:)[^;]*;/,
            '$1 var(--nowhere);',
        );
        const report = checkTheme(css, { theme: 'harbor' });
        const hit = report.unreadable.find((entry) => entry.label === '--card-foreground');
        expect(hit).toBeDefined();
        expect(hit!.kind).toBe('role');
        expect(hit!.mode).toBe('light');
        expect(hit!.selector).toBe(LIGHT('harbor'));
        expect(hit!.reason).toMatch(/--nowhere/);
        expect(report.ok).toBe(false);
        const text = formatThemeReport(report);
        for (const part of ['--card-foreground', '--nowhere', LIGHT('harbor'), 'light']) {
            expect(text).toContain(part);
        }
    });

    it('finds a cycle between roles', () => {
        const css = renamed('harbor')
            .replace(
                /(\[data-brix-theme='harbor'\] \{[\s\S]*?--card-foreground:)[^;]*;/,
                '$1 var(--popover-foreground);',
            )
            .replace(
                /(\[data-brix-theme='harbor'\] \{[\s\S]*?--popover-foreground:)[^;]*;/,
                '$1 var(--card-foreground);',
            );
        const report = checkTheme(css, { theme: 'harbor' });
        expect(
            report.unreadable.some(
                (entry) => entry.kind === 'role' && /circular/.test(entry.reason),
            ),
        ).toBe(true);
        expect(report.ok).toBe(false);
    });

    it('reports a var() with a fallback as the reader refuses it, and does not pass it', () => {
        const css = renamed('harbor').replace(
            /(\[data-brix-theme='harbor'\] \{[\s\S]*?--card-foreground:)[^;]*;/,
            '$1 var(--nowhere, #000);',
        );
        const report = checkTheme(css, { theme: 'harbor' });
        const hit = report.unreadable.find((entry) => entry.label === '--card-foreground');
        expect(hit?.kind).toBe('role');
        expect(hit?.reason).toMatch(/fallback/);
        expect(report.ok).toBe(false);
    });

    it('accepts double quotes, unquoted values and the class in front, as the canonical sheet', () => {
        const spellings: Record<string, string> = {
            'double quotes': renamed('harbor').replaceAll("'harbor'", '"harbor"'),
            unquoted: renamed('harbor').replaceAll("'harbor'", 'harbor'),
            'class in front': renamed('harbor').replaceAll(
                `${DARK_SAME('harbor')}`,
                `.dark[data-brix-theme='harbor']`,
            ),
            'inside @layer': `@layer base {\n${renamed('harbor')}\n}`,
        };
        for (const [name, css] of Object.entries(spellings)) {
            expect(css, name).not.toBe(renamed('harbor'));
            const report = checkTheme(css, { theme: 'harbor' });
            expect(report.missingSelectors, name).toEqual([]);
            expect(report.readings.length, name).toBe(canonical.readings.length);
            expect(report.ok, name).toBe(true);
            // The report keeps the canonical spelling.
            expect(new Set(report.readings.map((r) => r.selector)), name).toEqual(
                new Set(canonical.readings.map((r) => r.selector)),
            );
        }
    });

    it('reports a role declared only inside a media query as missing', () => {
        const css =
            renamed('harbor').replace(
                /(\[data-brix-theme='harbor'\] \{[\s\S]*?)--ring:[^;]*;/,
                '$1',
            ) + `\n@media (min-width: 1px) { ${LIGHT('harbor')} { --ring: #000000; } }\n`;
        const report = checkTheme(css, { theme: 'harbor' });
        expect(
            report.missingRoles.filter((entry) => entry.role === '--ring').map((e) => e.mode),
        ).toEqual(['light']);
        expect(report.ok).toBe(false);
    });

    it('folds the measurements a missing role blocks into the role, not into the report', () => {
        const css = renamed('harbor');
        const at = darkStart(css, 'harbor');
        const without = css.slice(0, at) + css.slice(at).replace(/^\s*--primary:.*$/m, '');
        const report = checkTheme(without, { theme: 'harbor' });
        expect(report.unreadable).toEqual([]);
        const missing = report.missingRoles.filter((entry) => entry.role === '--primary');
        expect(missing).toHaveLength(2);
        for (const entry of missing) {
            expect(entry.blocks.length).toBeGreaterThan(0);
        }
        expect(report.ok).toBe(false);
        const text = formatThemeReport(report);
        expect(text.split('\n').length).toBeLessThan(20);
        expect(text).toMatch(/blocks \d+ measurements/);
    });

    it('says plainly where it looked when the theme name occurs nowhere', () => {
        const text = formatThemeReport(checkTheme(graphite, { theme: 'no-such-theme' }));
        expect(text).toMatch(/no rule/i);
        for (const selector of [
            LIGHT('no-such-theme'),
            DARK_ABOVE('no-such-theme'),
            DARK_SAME('no-such-theme'),
        ]) {
            expect(text).toContain(selector);
        }
    });

    it('reads every top-level key of the contract, so a new one cannot pass unread', () => {
        // checkTheme reads `roles`, `optionalRoles`, `pairs`, `indicators`, `series`, `sets`,
        // `ramps` and `syntax`; the contract has no metadata keys. Another key fails here until the check
        // reads it (ADR 0021).
        expect(Object.keys(contract).sort()).toEqual([
            'indicators',
            'optionalRoles',
            'pairs',
            'ramps',
            'roles',
            'series',
            'sets',
            'syntax',
        ]);
    });
});

/**
 * The optional roles: tokens a theme may bind, each with a role it falls back to and a group. A
 * theme that binds none of them is valid and every entry naming one is read at the fallback's
 * value; a theme that binds one role of a group binds every role of that group, in light and under
 * both dark preludes (invariant 1: a role bound in light and forgotten in dark keeps its light
 * value), and may leave another group unbound.
 */
describe('optional roles', () => {
    const infoBlue = readFileSync(resolve(import.meta.dirname, 'fixtures/info-blue.css'), 'utf8');
    const optional = (contract as unknown as { optionalRoles: { token: string; group: string }[] })
        .optionalRoles;
    const tokensOf = (group: string): string[] =>
        optional
            .filter((role) => role.group === group)
            .map((role) => role.token)
            .sort();
    /** The solid destructive fill's ink bound under all three selectors, for `harbor`. */
    const destructiveInk =
        `${LIGHT('harbor')} { --destructive-foreground: #ffffff; }\n` +
        `${DARK_ABOVE('harbor')},\n${DARK_SAME('harbor')} { --destructive-foreground: #000000; }\n`;

    /** Run `body` with one more pair in the contract, and take it out again whatever happens. */
    function withPair<T>(pair: Record<string, unknown>, body: () => T): T {
        const pairs = contract.pairs as unknown[];
        pairs.push(pair);
        try {
            return body();
        } finally {
            pairs.splice(pairs.indexOf(pair), 1);
        }
    }

    it('a theme that binds no optional role passes and reads info entries at the fallback value', () => {
        const css = renamed('harbor');
        const shape = { on: '--primary', over: '--background', mix: 0.1, min: 4.5 };
        const info = withPair({ text: '--info-on-wash', ...shape }, () =>
            checkTheme(css, { theme: 'harbor' }),
        );
        expect(info.ok).toBe(true);
        expect(info.partialOptionalRoles).toEqual([]);
        const label = (text: string): string => `${text} on 10% --primary over --background`;
        const ofInfo = info.readings.filter((reading) => reading.label === label('--info-on-wash'));
        const ofPrimary = info.readings.filter(
            (reading) => reading.label === label('--primary-on-wash'),
        );
        expect(ofInfo).toHaveLength(3);
        expect(ofInfo.map((reading) => reading.value)).toEqual(
            ofPrimary.map((reading) => reading.value),
        );
    });

    it('a theme that binds all three in both modes is read at its own values', () => {
        const css = `${renamed('harbor')}\n${infoBlue}`;
        const shape = { on: '--background', over: '--background', min: 4.5 };
        const report = withPair({ text: '--info-on-wash', ...shape }, () =>
            checkTheme(css, { theme: 'harbor' }),
        );
        expect(report.ok).toBe(true);
        expect(report.partialOptionalRoles).toEqual([]);
        const fallback = withPair({ text: '--info-on-wash', ...shape }, () =>
            checkTheme(renamed('harbor'), { theme: 'harbor' }),
        );
        const value = (r: typeof report): number[] =>
            r.readings
                .filter((reading) => reading.label === '--info-on-wash on --background')
                .map((reading) => reading.value);
        expect(value(report)).toHaveLength(3);
        // The fixture's blue, not graphite's primary ink.
        expect(value(report)).not.toEqual(value(fallback));
    });

    it('a theme that binds --info in light and not in dark fails, naming the dark selectors', () => {
        const css = `${renamed('harbor')}\n${LIGHT('harbor')} { --info: #1d4ed8; }\n`;
        const report = checkTheme(css, { theme: 'harbor' });
        expect(report.ok).toBe(false);
        const info = report.partialOptionalRoles.filter((entry) => entry.token === '--info');
        expect(info.map((entry) => entry.selector).sort()).toEqual(
            [DARK_ABOVE('harbor'), DARK_SAME('harbor')].sort(),
        );
        const text = formatThemeReport(report);
        expect(text).toContain('--info');
        expect(text).toContain(DARK_SAME('harbor'));
    });

    it('a theme that binds --info and not --info-on-wash fails, naming --info-on-wash', () => {
        const without = infoBlue.replace(/^\s*--info-on-wash:.*$/gm, '');
        expect(without).not.toContain('--info-on-wash');
        const report = checkTheme(`${renamed('harbor')}\n${without}`, { theme: 'harbor' });
        expect(report.ok).toBe(false);
        expect([...new Set(report.partialOptionalRoles.map((entry) => entry.token))]).toEqual([
            '--info-on-wash',
        ]);
        expect(report.partialOptionalRoles.map((entry) => entry.selector).sort()).toEqual(
            [LIGHT('harbor'), DARK_ABOVE('harbor'), DARK_SAME('harbor')].sort(),
        );
        expect(formatThemeReport(report)).toContain('--info-on-wash');
    });

    it('names the three info roles, and the solid destructive ink and the sequential colour in groups of their own', () => {
        expect(tokensOf('info')).toEqual(['--info', '--info-foreground', '--info-on-wash']);
        expect(tokensOf('destructive')).toEqual(['--destructive-foreground']);
        expect(tokensOf('sequential')).toEqual(['--sequential']);
        expect(new Set(optional.map((role) => role.group))).toEqual(
            new Set(['info', 'destructive', 'sequential']),
        );
    });

    it('a theme that binds the info group and not the destructive one passes', () => {
        const report = checkTheme(`${renamed('harbor')}\n${infoBlue}`, { theme: 'harbor' });
        expect(report.partialOptionalRoles).toEqual([]);
        expect(report.ok).toBe(true);
    });

    it('a theme that binds the destructive ink and no info role passes, info read at its fallback', () => {
        const report = checkTheme(`${renamed('harbor')}\n${destructiveInk}`, { theme: 'harbor' });
        expect(report.partialOptionalRoles).toEqual([]);
        expect(report.ok).toBe(true);
        // The info-success distance stays recorded: the info group is unbound.
        const apart = report.readings.filter(
            (reading) =>
                reading.kind === 'set' &&
                reading.label.startsWith('info-success: --info and --success under '),
        );
        expect(apart.length).toBeGreaterThan(0);
        expect(apart.every((reading) => !reading.enforced)).toBe(true);
    });

    it('reads the solid destructive ink at --background unbound, and at its own value bound', () => {
        const label = '--destructive-foreground on --destructive';
        const values = (css: string): number[] =>
            checkTheme(css, { theme: 'harbor' })
                .readings.filter((reading) => reading.label === label)
                .map((reading) => reading.value);
        const unbound = values(renamed('harbor'));
        expect(unbound).toHaveLength(3);
        const background = checkTheme(renamed('harbor'), { theme: 'harbor' }).readings.filter(
            (reading) => reading.kind === 'pair' && reading.label === label,
        );
        expect(background.every((reading) => reading.enforced && reading.passes)).toBe(true);
        expect(values(`${renamed('harbor')}\n${destructiveInk}`)).not.toEqual(unbound);
    });

    it('a theme that binds the info group whole and the destructive ink in part names only the ink', () => {
        const css =
            `${renamed('harbor')}\n${infoBlue}\n` +
            `${LIGHT('harbor')} { --destructive-foreground: #ffffff; }\n`;
        const report = checkTheme(css, { theme: 'harbor' });
        expect(report.ok).toBe(false);
        expect([...new Set(report.partialOptionalRoles.map((entry) => entry.token))]).toEqual([
            '--destructive-foreground',
        ]);
        expect(report.partialOptionalRoles.map((entry) => entry.selector).sort()).toEqual(
            [DARK_ABOVE('harbor'), DARK_SAME('harbor')].sort(),
        );
    });

    it('a theme that binds the destructive ink whole and the info group in part names only info', () => {
        const without = infoBlue.replace(/^\s*--info-on-wash:.*$/gm, '');
        const report = checkTheme(`${renamed('harbor')}\n${without}\n${destructiveInk}`, {
            theme: 'harbor',
        });
        expect(report.ok).toBe(false);
        expect([...new Set(report.partialOptionalRoles.map((entry) => entry.token))]).toEqual([
            '--info-on-wash',
        ]);
        expect(report.partialOptionalRoles).toHaveLength(3);
    });

    it('a theme that binds both groups whole passes', () => {
        const report = checkTheme(`${renamed('harbor')}\n${infoBlue}\n${destructiveInk}`, {
            theme: 'harbor',
        });
        expect(report.partialOptionalRoles).toEqual([]);
        expect(report.ok).toBe(true);
    });

    it('a theme that binds the destructive ink in light and not in dark fails, naming the dark selectors', () => {
        const css = `${renamed('harbor')}\n${LIGHT('harbor')} { --destructive-foreground: #ffffff; }\n`;
        const report = checkTheme(css, { theme: 'harbor' });
        expect(report.ok).toBe(false);
        expect(report.partialOptionalRoles.map((entry) => entry.token)).toEqual([
            '--destructive-foreground',
            '--destructive-foreground',
        ]);
        expect(report.partialOptionalRoles.map((entry) => entry.selector).sort()).toEqual(
            [DARK_ABOVE('harbor'), DARK_SAME('harbor')].sort(),
        );
        expect(formatThemeReport(report)).toContain('--destructive-foreground not declared under');
    });
});

/**
 * `sets` holds set entries beside `series` and `syntax`, each named, read by the same path: every
 * token against the ground, and every two tokens apart in every vision. The first is the info
 * tone held apart from success, because a status a reader tells by hue alone needs the two hues
 * to differ for every reader.
 */
describe('the named sets', () => {
    const VISIONS = ['normal', 'deuteranopia', 'protanopia', 'tritanopia'];
    const apart = (report: ReturnType<typeof checkTheme>) =>
        report.readings.filter(
            (reading) =>
                reading.kind === 'set' &&
                reading.label.startsWith('info-success: --info and --success under '),
        );

    it('the info-success set is measured in every theme and vision', () => {
        for (const theme of ['graphite', 'kingfisher', 'noix']) {
            const css = readFileSync(
                resolve(import.meta.dirname, `../src/themes/${theme}.css`),
                'utf8',
            );
            const report = checkTheme(css, { theme });
            const readings = apart(report);
            // Four visions under each of the three selectors.
            expect(readings, theme).toHaveLength(VISIONS.length * 3);
            for (const vision of VISIONS) {
                expect(
                    readings.filter((reading) => reading.label.endsWith(`under ${vision}`)),
                    `${theme} ${vision}`,
                ).toHaveLength(3);
            }
            for (const reading of readings) {
                expect(reading.floor).toBe(0.09);
                expect(reading.value).toBeGreaterThan(0);
            }
            const against = report.readings.filter(
                (reading) =>
                    reading.kind === 'set' &&
                    reading.label.startsWith('info-success: ') &&
                    reading.label.includes(' against --card'),
            );
            expect(against, theme).toHaveLength(2 * 3);
            expect(against.every((reading) => reading.enforced && reading.passes)).toBe(true);
        }
    });

    it('a theme whose --info equals its --success fails it', () => {
        const css = renamed('harbor').replace(
            /(\[data-brix-theme='harbor'\] \{[\s\S]*?--success:)([^;]*);/,
            '$1$2;\n    --info:$2;\n    --info-foreground: #ffffff;\n    --info-on-wash: #1e40af;',
        );
        const dark =
            `\n${DARK_ABOVE('harbor')},\n${DARK_SAME('harbor')} {\n` +
            '    --info: var(--success);\n    --info-foreground: #000000;\n' +
            '    --info-on-wash: #93c5fd;\n}\n';
        const report = checkTheme(css + dark, { theme: 'harbor' });
        expect(report.partialOptionalRoles).toEqual([]);
        const readings = apart(report);
        expect(readings).toHaveLength(VISIONS.length * 3);
        for (const reading of readings) {
            expect(reading.value, reading.label).toBe(0);
            expect(reading.passes, reading.label).toBe(false);
            // The theme binds the info roles, so the distance is enforced for it.
            expect(reading.enforced, reading.label).toBe(true);
            expect(reading.recorded, reading.label).toBeUndefined();
        }
        expect(report.ok).toBe(false);
        expect(formatThemeReport(report)).toContain(
            'info-success: --info and --success under normal',
        );
    });

    it('a theme that binds info to a hue of its own passes it', () => {
        const infoBlue = readFileSync(
            resolve(import.meta.dirname, 'fixtures/info-blue.css'),
            'utf8',
        );
        const report = checkTheme(`${renamed('harbor')}\n${infoBlue}`, { theme: 'harbor' });
        const readings = apart(report);
        expect(readings).toHaveLength(VISIONS.length * 3);
        for (const reading of readings) {
            expect(reading.enforced, reading.label).toBe(true);
            expect(reading.passes, reading.label).toBe(true);
        }
        expect(report.ok).toBe(true);
    });

    it('leaves the distance recorded for a theme that binds no info role', () => {
        const readings = apart(checkTheme(renamed('harbor'), { theme: 'harbor' }));
        expect(readings).toHaveLength(VISIONS.length * 3);
        for (const reading of readings) {
            expect(reading.enforced, reading.label).toBe(false);
            expect(reading.recorded, reading.label).toBeDefined();
        }
    });
});

describe('formatThemeReport', () => {
    it('says ok in one line for a passing theme', () => {
        const text = formatThemeReport(checkTheme(renamed('harbor'), { theme: 'harbor' }));
        expect(text).toContain('harbor');
        expect(text).toMatch(/ok/i);
    });

    it('names the roles, the selectors and the numbers of what is wrong', () => {
        const css = renamed('harbor')
            .replace(
                /(\[data-brix-theme='harbor'\] \{[\s\S]*?--primary-foreground:)[^;]*;/,
                '$1 #37474f;',
            )
            .replace(
                `${DARK_ABOVE('harbor')},\n${DARK_SAME('harbor')} {`,
                `${DARK_ABOVE('harbor')} {`,
            )
            .replace(/(\[data-brix-theme='harbor'\] \{[\s\S]*?--success:)[^;]*;/, '$1 #12;');
        const report = checkTheme(css, { theme: 'harbor' });
        const text = formatThemeReport(report);
        expect(text).toContain(DARK_SAME('harbor'));
        expect(text).toContain('--primary-foreground');
        expect(text).toContain('--success');
        expect(text).toContain(LIGHT('harbor'));
        const hit = report.readings.find(
            (reading) => reading.label.startsWith('--primary-foreground') && !reading.passes,
        )!;
        expect(text).toContain(hit.value.toFixed(2));
        expect(text).toContain(String(hit.floor));
    });

    it('prints a distance to three decimals, so a near miss does not read as its floor', () => {
        const blue =
            "[data-brix-theme='harbor'] {\n    --info: #1d4ed8;\n    --info-foreground: #ffffff;\n" +
            '    --info-on-wash: #1e40af;\n}\n' +
            `${DARK_ABOVE('harbor')},\n${DARK_SAME('harbor')} {\n` +
            '    --info: #60a5fa;\n    --info-foreground: #0b1220;\n    --info-on-wash: #93c5fd;\n}\n';
        const report = checkTheme(`${renamed('harbor')}\n${blue}`, { theme: 'harbor' });
        const miss = report.readings.find(
            (reading) => reading.kind === 'set' && reading.floor < 1 && !reading.passes,
        )!;
        expect(miss).toBeDefined();
        // A figure that two decimals would round up onto its own floor.
        miss.value = 0.0884;
        const text = formatThemeReport(report);
        expect(text).toContain(`${miss.label}: 0.088 < 0.090`);
        expect(text).not.toContain('0.09 < 0.09');
        // A contrast ratio keeps two decimals.
        const ratio = report.readings.find((reading) => reading.floor >= 3)!;
        ratio.value = 2.5;
        ratio.passes = false;
        expect(formatThemeReport(report)).toContain(`${ratio.label}: 2.50 < ${ratio.floor} `);
    });

    it('names a missing role with its mode and selector', () => {
        const css = renamed('harbor');
        const at = darkStart(css, 'harbor');
        const report = checkTheme(css.slice(0, at) + css.slice(at).replace(/^\s*--ring:.*$/m, ''), {
            theme: 'harbor',
        });
        const text = formatThemeReport(report);
        expect(text).toContain('--ring');
        expect(text).toContain(DARK_ABOVE('harbor'));
    });
});

/**
 * `ramps` holds ordered scales: one role washed over a ground at rising shares, with a role of its
 * own for zero. Each step is read against the one below it, zero against the first share
 * included, in every vision (stage 25, X-3 A). The sequential scale is drawn in `--sequential`, an
 * optional role that reads as `--primary` where a theme leaves it unbound; there the distance is
 * recorded rather than enforced, and a theme that binds it is held to 0.09 (#255).
 */
describe('the ramps', () => {
    const VISIONS = ['normal', 'deuteranopia', 'protanopia', 'tritanopia'];
    const ramp = (report: ReturnType<typeof checkTheme>) =>
        report.readings.filter((reading) => reading.kind === 'ramp');
    /** A theme on graphite's values whose light `--primary` is a saturated violet. */
    const violet = renamed('harbor').replace(
        /(\[data-brix-theme='harbor'\] \{[\s\S]*?--primary:)([^;]*);/,
        '$1 #7c3aed;',
    );
    /** `--sequential` bound to `light` in light and to `dark` under both dark preludes. */
    const sequential = (light: string, dark = '#93c5fd'): string =>
        `${LIGHT('harbor')} { --sequential: ${light}; }\n` +
        `${DARK_ABOVE('harbor')},\n${DARK_SAME('harbor')} { --sequential: ${dark}; }\n`;
    const LAST_STEP = 'sequential: 77% --sequential over --card and 100% --sequential over --card';

    it('measures the sequential scale step by step in every theme and vision, recorded', () => {
        for (const theme of ['graphite', 'kingfisher', 'noix']) {
            const css = readFileSync(
                resolve(import.meta.dirname, `../src/themes/${theme}.css`),
                'utf8',
            );
            const readings = ramp(checkTheme(css, { theme }));
            // Four neighbouring steps, four visions, three selectors.
            expect(readings, theme).toHaveLength(4 * VISIONS.length * 3);
            expect(readings[0]!.label).toBe(
                'sequential: --muted and 30% --sequential over --card under normal',
            );
            expect(readings.map((reading) => reading.label)).toContain(
                `${LAST_STEP} under tritanopia`,
            );
            // No shipped theme binds --sequential, so the scale is its primary and recorded.
            for (const reading of readings) {
                expect(reading.floor).toBe(0.09);
                expect(reading.enforced).toBe(false);
                expect(reading.recorded).toEqual([0.099, 0.17]);
                expect(reading.passes, `${theme} ${reading.label}`).toBe(true);
            }
        }
    });

    it('reads graphite dark at its worst, the figure the page measured', () => {
        const readings = ramp(checkTheme(graphite, { theme: 'graphite' }));
        const worst = Math.min(...readings.map((reading) => reading.value));
        expect(worst).toBeCloseTo(0.0994, 4);
    });

    it('passes a violet primary that leaves --sequential unbound, the scale recorded', () => {
        const report = checkTheme(violet, { theme: 'harbor' });
        const short = ramp(report).filter((reading) => !reading.passes);
        // The issue's readings: the last two steps under deuteranopia and protanopia, in light.
        expect(short.map((reading) => [reading.mode, reading.label])).toEqual([
            ['light', `${LAST_STEP} under deuteranopia`],
            ['light', `${LAST_STEP} under protanopia`],
        ]);
        expect(short[0]!.value).toBeCloseTo(0.086, 3);
        expect(short[1]!.value).toBeCloseTo(0.071, 3);
        for (const reading of short) expect(reading.enforced).toBe(false);
        expect(report.partialOptionalRoles).toEqual([]);
        expect(report.ok).toBe(true);
    });

    it('fails a theme that binds a --sequential too close to keep the last steps apart', () => {
        const report = checkTheme(`${violet}\n${sequential('#7c3aed')}`, { theme: 'harbor' });
        expect(report.partialOptionalRoles).toEqual([]);
        const failing = ramp(report).filter((reading) => reading.enforced && !reading.passes);
        expect(failing.map((reading) => [reading.mode, reading.label])).toEqual([
            ['light', `${LAST_STEP} under deuteranopia`],
            ['light', `${LAST_STEP} under protanopia`],
        ]);
        for (const reading of ramp(report)) expect(reading.enforced).toBe(true);
        expect(report.ok).toBe(false);
        expect(formatThemeReport(report)).toContain(`${LAST_STEP} under protanopia: 0.071 < 0.090`);
    });

    // The values docs/usage.md gives, "The sequential scale's colour".
    it('passes the violet primary once it binds a dark blue --sequential that clears the scale', () => {
        const report = checkTheme(`${violet}\n${sequential('#1e3a8a')}`, { theme: 'harbor' });
        expect(report.partialOptionalRoles).toEqual([]);
        const readings = ramp(report);
        expect(readings).toHaveLength(4 * VISIONS.length * 3);
        for (const reading of readings) {
            expect(reading.enforced, reading.label).toBe(true);
            expect(reading.passes, `${reading.mode} ${reading.label}`).toBe(true);
        }
        expect(report.ok).toBe(true);
        // The buttons keep the violet: only the scale moved.
        const button = report.readings.find(
            (reading) =>
                reading.mode === 'light' &&
                reading.label.startsWith('--primary-foreground on --primary'),
        );
        expect(button?.passes).toBe(true);
    });

    it('fails a --sequential bound in light and left out of dark', () => {
        const css = `${violet}\n${LIGHT('harbor')} { --sequential: #1e3a8a; }\n`;
        const report = checkTheme(css, { theme: 'harbor' });
        expect(report.partialOptionalRoles.map((entry) => entry.token)).toEqual([
            '--sequential',
            '--sequential',
        ]);
        expect(report.partialOptionalRoles.map((entry) => entry.selector).sort()).toEqual(
            [DARK_ABOVE('harbor'), DARK_SAME('harbor')].sort(),
        );
        expect(report.ok).toBe(false);
    });

    it('a theme whose --sequential is its card fails it, and the report prints three decimals', () => {
        const css = `${renamed('harbor')}\n${LIGHT('harbor')}, ${DARK_ABOVE('harbor')},\n${DARK_SAME('harbor')} { --sequential: var(--card); }\n`;
        const report = checkTheme(css, { theme: 'harbor' });
        const light = ramp(report).filter((reading) => reading.mode === 'light');
        const steps = light.filter((reading) => !reading.label.startsWith('sequential: --muted'));
        expect(steps).toHaveLength(3 * VISIONS.length);
        for (const reading of steps) {
            expect(reading.value, reading.label).toBe(0);
            expect(reading.enforced, reading.label).toBe(true);
            expect(reading.passes, reading.label).toBe(false);
        }
        expect(report.ok).toBe(false);
        expect(formatThemeReport(report)).toContain(
            'sequential: 30% --sequential over --card and 53% --sequential over --card under normal: 0.000 < 0.090',
        );
    });
});
