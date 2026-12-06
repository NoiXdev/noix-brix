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
        // `--input` against the page is drawn in dark only (`modes: { light: null }`).
        const input = report.readings.filter((reading) =>
            reading.label.startsWith('--input against --background'),
        );
        expect(input.length).toBeGreaterThan(0);
        expect(input.every((reading) => reading.mode === 'dark')).toBe(true);
    });

    it('applies a per-mode override to the floor and the share it names', () => {
        const report = checkTheme(renamed('harbor'), { theme: 'harbor' });
        const hover = report.readings.filter(
            (reading) =>
                reading.label.includes('30% --destructive') ||
                reading.label.includes('20% --destructive'),
        );
        expect(hover.some((reading) => reading.mode === 'light')).toBe(true);
        expect(hover.some((reading) => reading.mode === 'dark')).toBe(true);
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
        expect([...kinds].sort()).toEqual(['indicator', 'pair', 'series', 'syntax']);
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
        // checkTheme reads `roles`, `pairs`, `indicators`, `series` and `syntax`; the contract
        // has no metadata keys. A sixth key fails here until the check reads it (ADR 0021).
        expect(Object.keys(contract).sort()).toEqual([
            'indicators',
            'pairs',
            'roles',
            'series',
            'syntax',
        ]);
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
