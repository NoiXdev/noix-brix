import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { describe, expect, it } from 'vitest';
import { declaredBy } from '../src/css';
import { checkTheme, formatThemeReport } from '../src/themeCheck';
import registry from '../src/themes/registry.json';

/**
 * `klubkern` is a product theme: slate neutrals, a warm stone page behind white cards, and an
 * emerald brand whose deep rung carries the text. These cases pin the few values the theme is
 * defined by; the rest of its palette is held by the theme gate like every other theme's.
 *
 * Values are compared resolved, not as written: `--primary: var(--brand-dark)` and
 * `--primary: #047857` paint the same colour, and it is the colour that is pinned.
 */
const themeFile = resolvePath(import.meta.dirname, '../src/themes/klubkern.css');
const read = (): string => readFileSync(themeFile, 'utf8');

const LIGHT = "[data-brix-theme='klubkern']";
const DARK_ABOVE = ".dark [data-brix-theme='klubkern']";
const DARK_SAME = "[data-brix-theme='klubkern'].dark";

describe('klubkern', () => {
    it('is registered', () => {
        expect((registry as Record<string, string>).klubkern).toBe('./themes/klubkern.css');
    });

    /**
     * A step below emerald-700 (#047857): white at 85% on that rung reads 4.43:1, under the
     * update notice's enforced 4.5, and this one reads 5.21.
     */
    it('binds primary to a readable emerald in light', () => {
        const light = declaredBy(read(), LIGHT);
        expect(light['--primary']).toBe('#036b4c');
        expect(light['--primary-foreground']).toBe('#ffffff');
    });

    it('puts white cards on a warm page in light', () => {
        const light = declaredBy(read(), LIGHT);
        expect(light['--card']).toBe('#ffffff');
        expect(light['--background']).toBe('#fafaf9');
    });

    /** Both dark selectors, because either can be the one a page matches. */
    it('keeps the card lighter than the page in dark', () => {
        for (const selector of [DARK_ABOVE, DARK_SAME]) {
            const dark = declaredBy(read(), selector);
            expect(dark['--background'], selector).toBe('#020617');
            expect(dark['--card'], selector).toBe('#0f172a');
        }
    });

    it('passes checkTheme', () => {
        const report = checkTheme(read(), { theme: 'klubkern' });
        expect(report.ok, formatThemeReport(report)).toBe(true);
    });

    /**
     * A theme that binds the info roles chose the hue itself, so the info-success set's distance
     * half is enforced for it rather than recorded. Bound in one mode only, the gate would read
     * the light value in dark (or fail the partial binding), so all three selectors are checked.
     */
    it('binds the info roles apart from success', () => {
        const css = read();
        for (const selector of [LIGHT, DARK_ABOVE, DARK_SAME]) {
            const values = declaredBy(css, selector);
            for (const token of ['--info', '--info-foreground', '--info-on-wash']) {
                expect(values[token], `${token} under ${selector}`).toBeDefined();
            }
            expect(values['--info'], selector).not.toBe(values['--success']);
            expect(values['--info'], selector).not.toBe(values['--primary']);
        }
        const report = checkTheme(css, { theme: 'klubkern' });
        const apart = report.readings.filter(
            (reading) =>
                reading.label.startsWith('info-success: ') && !reading.label.includes(' against '),
        );
        // Four visions under each of the three selectors.
        expect(apart).toHaveLength(12);
        for (const reading of apart) {
            expect(reading.enforced, reading.label).toBe(true);
            expect(reading.passes, `${reading.label} (${reading.selector})`).toBe(true);
        }
    });
});
