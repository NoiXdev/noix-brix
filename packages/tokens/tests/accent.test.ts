import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { accentRoles, applyAccent, clearAccent, type AccentMode } from '../src/accent';
import { contrastRatio, formatHex, parseColor, wash } from '../src/contrast';
import { rawDeclarations, resolveDeclaration } from '../src/css';
import { oklabOf } from '../src/perceptual';

/**
 * `accentRoles` derives the primary family, the ring, the brand rungs, the sidebar primary and
 * the accent base and tint from one colour. Every figure a case relies on is recomputed here
 * with the colour maths, never read back from the report, so a report that lied would fail.
 */

const WHITE = { background: '#ffffff', card: '#ffffff', popover: '#ffffff' };
const DARK = { background: '#0a0a0a', card: '#171717', popover: '#171717' };

/** The twelve tokens the module derives, and the ones it must never return. */
const DERIVED = [
    '--primary',
    '--primary-foreground',
    '--primary-on-wash',
    '--ring',
    '--accent-base',
    '--accent-tint',
    '--sidebar-primary',
    '--sidebar-primary-foreground',
    '--brand',
    '--brand-light',
    '--brand-dark',
    '--brand-deep',
];
const EXCLUDED = [
    '--info',
    '--info-foreground',
    '--info-on-wash',
    '--progress-high',
    '--code-selection',
    '--brand-alt',
    '--brand-alt-light',
    '--brand-alt-dark',
    '--brand-ink',
];

interface Grounds {
    background: string;
    card: string;
    popover: string;
}

function hueOf(value: string): number {
    const { a, b } = oklabOf(value);
    return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
}

function hueGap(first: number, second: number): number {
    const gap = Math.abs(first - second) % 360;
    return Math.min(gap, 360 - gap);
}

/** The on-wash and ring floors, recomputed from the returned values and the grounds. */
function expectFloors(roles: Record<string, string>, grounds: Grounds): void {
    // The wash is of the primary as drawn, the hex the module returns for the colour.
    const colour = roles['--primary']!;
    const onWash = roles['--primary-on-wash']!;
    for (const ground of [grounds.background, grounds.card, grounds.popover]) {
        expect(contrastRatio(onWash, wash(colour, ground, 0.1))).toBeGreaterThanOrEqual(4.5);
    }
    const ring = roles['--ring']!;
    for (const ground of [grounds.background, grounds.card]) {
        expect(contrastRatio(ring, ground)).toBeGreaterThanOrEqual(3);
    }
}

describe('accentRoles', () => {
    it('derives a deep teal in light, every reading recomputed', () => {
        const { roles, report } = accentRoles('#0d4f4f', { mode: 'light', ...WHITE });
        expect(roles['--primary']).toBe('#0d4f4f');
        expect(roles['--primary-foreground']).toBe('#ffffff');
        expectFloors(roles, WHITE);

        const onWash = report.roles.find((role) => role.token === '--primary-on-wash')!;
        expect(onWash.value).toBe(roles['--primary-on-wash']);
        // The three washes the role is defined on; the enforced entries it is drawn on follow
        // them (accent-search.test.ts).
        const washes = onWash.readings.filter((each) => each.against.startsWith('--primary 10%'));
        expect(washes).toHaveLength(3);
        expect(onWash.readings.slice(0, 3)).toEqual(washes);
        for (const reading of washes) {
            const recomputed = contrastRatio(
                roles['--primary-on-wash']!,
                wash('#0d4f4f', '#ffffff', 0.1),
            );
            expect(reading.ratio).toBeCloseTo(recomputed, 6);
            expect(reading.min).toBe(4.5);
            expect(reading.passes).toBe(true);
        }
        const ring = report.roles.find((role) => role.token === '--ring')!;
        // Its two grounds, then the enforced entries it is drawn on whose grounds the call gives:
        // the month navigator's ring against a card and against a popover, and a data table
        // card's outset ring against the page; and the enforced entries that read a wash against
        // it, the ring as their ground: the calendar's info block (the unbound info tone falls
        // back to the primary), the drop-marked data table row over the page and over a card, and
        // today's column of an availability grid.
        expect(ring.readings.map((each) => each.against)).toEqual([
            '--background',
            '--card',
            '10% --info over --card',
            '--card',
            '--popover',
            '--background',
            '10% --primary over --background',
            '10% --primary over --card',
            '5% --primary over --card',
        ]);
        for (const reading of ring.readings) {
            const share = /^(\d+)% /.exec(reading.against)?.[1];
            const ground = share ? wash('#0d4f4f', '#ffffff', Number(share) / 100) : '#ffffff';
            expect(reading.ratio).toBeCloseTo(contrastRatio(roles['--ring']!, ground), 6);
            expect(reading.min).toBe(3);
            expect(reading.passes).toBe(true);
        }
        const foreground = report.roles.find((role) => role.token === '--primary-foreground')!;
        expect(foreground.readings[0]!.ratio).toBeCloseTo(contrastRatio('#ffffff', '#0d4f4f'), 6);
        expect(report.mode).toBe('light');
        // The contract entries are their own suite (accent-entries.test.ts); this colour clears
        // every one of them that three white grounds can measure.
        expect(report.entries.length).toBeGreaterThan(0);
        expect(report.ok).toBe(true);
    });

    it('darkens a mid orange in light, hue kept, and leaves the primary alone', () => {
        const colour = '#e8732a';
        const { roles, report } = accentRoles(colour, { mode: 'light', ...WHITE });
        expect(roles['--primary']).toBe(colour);
        const onWash = report.roles.find((role) => role.token === '--primary-on-wash')!;
        expect(onWash.adjusted).toBe(true);
        expect(oklabOf(onWash.value).L).toBeLessThan(oklabOf(colour).L);
        expect(hueGap(hueOf(onWash.value), hueOf(colour))).toBeLessThanOrEqual(1);
        expect(report.roles.find((role) => role.token === '--primary')!.adjusted).toBe(false);
        expectFloors(roles, WHITE);
    });

    it('lightens or keeps the same orange in dark against a dark ground', () => {
        const colour = '#e8732a';
        const { roles } = accentRoles(colour, { mode: 'dark', ...DARK });
        expect(roles['--primary']).toBe(colour);
        expect(oklabOf(roles['--primary-on-wash']!).L).toBeGreaterThanOrEqual(
            oklabOf(colour).L - 1e-9,
        );
        expectFloors(roles, DARK);
    });

    for (const colour of ['#ffffff', '#000000', '#808080']) {
        for (const [mode, grounds] of [
            ['light', WHITE],
            ['dark', DARK],
        ] as const) {
            it(`returns a set for ${colour} in ${mode}`, () => {
                const { roles, report } = accentRoles(colour, { mode, ...grounds });
                expect(roles['--primary']).toBe(colour);
                expectFloors(roles, grounds);
                for (const role of report.roles) {
                    for (const reading of role.readings) {
                        expect(reading.passes).toBe(true);
                    }
                }
                // `ok` also covers the contract entries, which the primary itself may fail: a white
                // primary on a white page is reported, not moved.
            });
        }
    }

    it('returns exactly the derived tokens, and none of the excluded ones', () => {
        const { roles, report } = accentRoles('#0d4f4f', { mode: 'light', ...WHITE });
        expect(Object.keys(roles).sort()).toEqual([...DERIVED].sort());
        for (const token of EXCLUDED) {
            expect(roles[token]).toBeUndefined();
        }
        expect(Object.keys(roles).some((token) => token.startsWith('--chart-'))).toBe(false);
        expect(report.roles.map((role) => role.token).sort()).toEqual([...DERIVED].sort());
        for (const value of Object.values(roles)) {
            expect(value).toMatch(/^#[0-9a-f]{6}$/);
            expect(() => parseColor(value)).not.toThrow();
        }
    });

    it('derives the tint and the rungs as the brief writes them', () => {
        const colour = '#0d4f4f';
        const { roles } = accentRoles(colour, { mode: 'light', ...WHITE });
        expect(roles['--accent-tint']).toBe(wash(colour, '#ffffff', 0.1));
        expect(roles['--accent-base']).toBe(colour);
        expect(roles['--sidebar-primary']).toBe(colour);
        expect(roles['--brand']).toBe(colour);
        expect(roles['--sidebar-primary-foreground']).toBe(roles['--primary-foreground']);
        const L = oklabOf(colour).L;
        expect(oklabOf(roles['--brand-light']!).L).toBeCloseTo(
            Math.min(0.9, Math.max(L + 0.2, 0.7)),
            2,
        );
        expect(oklabOf(roles['--brand-dark']!).L).toBeCloseTo(0.8 * L, 2);
        expect(oklabOf(roles['--brand-deep']!).L).toBeCloseTo(0.63 * L, 2);
        for (const token of ['--brand-light', '--brand-dark', '--brand-deep']) {
            expect(hueGap(hueOf(roles[token]!), hueOf(colour))).toBeLessThanOrEqual(2);
        }
    });

    it('keeps the light rung at or above a colour lighter than its cap', () => {
        for (const colour of ['#ffff00', '#ffffff', '#f0f8ff']) {
            const { roles } = accentRoles(colour, { mode: 'light', ...WHITE });
            expect(oklabOf(roles['--brand-light']!).L).toBeGreaterThanOrEqual(
                oklabOf(colour).L - 0.005,
            );
        }
        expect(accentRoles('#ffff00', { mode: 'light', ...WHITE }).roles['--brand-light']).toBe(
            '#ffff00',
        );
    });

    for (const [label, mode, grounds] of [
        [
            'kingfisher dark',
            'dark',
            themeGrounds().find((set) => set.label === 'kingfisher dark')!.grounds,
        ],
        [
            'three distinct dark grounds',
            'dark',
            { background: '#101418', card: '#1c2026', popover: '#2a2f36' },
        ],
        [
            'three distinct light grounds',
            'light',
            { background: '#ffffff', card: '#f4f4f5', popover: '#e4e4e7' },
        ],
    ] as const) {
        it(`reports each reading against the ground its label names, on ${label}`, () => {
            const colour = '#0d4f4f';
            const { roles, report } = accentRoles(colour, { mode, ...grounds });
            const washOf = (ground: string): string => wash(roles['--primary']!, ground, 0.1);
            const expected: Record<string, Record<string, number>> = {
                '--primary-on-wash': {
                    '--primary 10% over --background': contrastRatio(
                        roles['--primary-on-wash']!,
                        washOf(grounds.background),
                    ),
                    '--primary 10% over --card': contrastRatio(
                        roles['--primary-on-wash']!,
                        washOf(grounds.card),
                    ),
                    '--primary 10% over --popover': contrastRatio(
                        roles['--primary-on-wash']!,
                        washOf(grounds.popover),
                    ),
                },
                '--ring': {
                    '--background': contrastRatio(roles['--ring']!, grounds.background),
                    '--card': contrastRatio(roles['--ring']!, grounds.card),
                },
            };
            for (const [token, byLabel] of Object.entries(expected)) {
                const role = report.roles.find((each) => each.token === token)!;
                // The role's own grounds come first; the enforced entries it is drawn on follow
                // them (accent-search.test.ts).
                const own = role.readings.slice(0, Object.keys(byLabel).length);
                expect(own.map((each) => each.against).sort()).toEqual(Object.keys(byLabel).sort());
                for (const reading of own) {
                    expect(reading.ratio, `${token} on ${reading.against}`).toBeCloseTo(
                        byLabel[reading.against]!,
                        6,
                    );
                }
            }
        });
    }

    it('throws on a translucent colour', () => {
        expect(() => accentRoles('#0d4f4f80', { mode: 'light', ...WHITE })).toThrow(/translucent/);
        expect(() => accentRoles('rgb(13 79 79 / 0.5)', { mode: 'light', ...WHITE })).toThrow(
            /translucent/,
        );
    });

    it('throws on a translucent ground and names it', () => {
        expect(() =>
            accentRoles('#0d4f4f', { mode: 'dark', ...DARK, card: 'oklch(1 0 0 / 10%)' }),
        ).toThrow(/--card.*translucent/);
    });

    it('throws on a colour it cannot read', () => {
        expect(() => accentRoles('not a colour', { mode: 'light', ...WHITE })).toThrow();
    });

    it('throws on a missing ground and names it', () => {
        const grounds = { mode: 'light', background: '#ffffff', popover: '#ffffff' } as unknown as {
            mode: AccentMode;
        } & Grounds;
        expect(() => accentRoles('#0d4f4f', grounds)).toThrow(/card/);
    });
});

/** The three shipped themes' grounds, read from their files, in both modes. */
function themeGrounds(): { label: string; mode: AccentMode; grounds: Grounds }[] {
    const sets: { label: string; mode: AccentMode; grounds: Grounds }[] = [];
    for (const theme of ['kingfisher', 'graphite', 'noix']) {
        const css = readFileSync(
            resolve(import.meta.dirname, `../src/themes/${theme}.css`),
            'utf8',
        );
        for (const [mode, selector] of [
            ['light', `[data-brix-theme='${theme}']`],
            ['dark', `[data-brix-theme='${theme}'].dark`],
        ] as const) {
            const raw = rawDeclarations(css, selector);
            const read = (token: string): string =>
                formatHex(parseColor(resolveDeclaration(raw, token, selector)));
            sets.push({
                label: `${theme} ${mode}`,
                mode,
                grounds: {
                    background: read('--background'),
                    card: read('--card'),
                    popover: read('--popover'),
                },
            });
        }
    }
    return sets;
}

describe('accentRoles over a sweep of colours', () => {
    const hues = Array.from({ length: 24 }, (_unused, index) => index * 15);
    const lightnesses = [0.3, 0.45, 0.6, 0.75, 0.9];
    const chromas = [0.04, 0.08, 0.12];
    const colours: string[] = [];
    for (const hue of hues) {
        for (const lightness of lightnesses) {
            for (const chroma of chromas) {
                const written = `oklch(${lightness} ${chroma} ${hue})`;
                try {
                    parseColor(written);
                    colours.push(written);
                } catch {
                    // Outside sRGB as written: not a colour anyone could pass.
                }
            }
        }
    }

    it('keeps at least 200 of the 360 colours', () => {
        expect(colours.length).toBeGreaterThanOrEqual(200);
    });

    for (const { label, mode, grounds } of themeGrounds()) {
        it(`clears every floor on ${label}`, () => {
            for (const colour of colours) {
                const { roles, report } = accentRoles(colour, { mode, ...grounds });
                for (const value of Object.values(roles)) {
                    expect(() => parseColor(value)).not.toThrow();
                }
                expectFloors(roles, grounds);
                for (const role of report.roles) {
                    for (const reading of role.readings) {
                        expect(
                            reading.passes,
                            `${colour} ${role.token} on ${reading.against}`,
                        ).toBe(true);
                    }
                }
            }
        });
    }
});

describe('applyAccent and clearAccent without a document', () => {
    it('return undefined and do nothing', () => {
        expect(typeof document).toBe('undefined');
        const element = {} as Element;
        expect(applyAccent(element, '#0d4f4f')).toBeUndefined();
        expect(() => clearAccent(element)).not.toThrow();
    });
});
