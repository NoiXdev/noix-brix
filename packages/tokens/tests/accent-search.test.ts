import { describe, expect, it } from 'vitest';
import { accentRoles, type AccentMode, type AccentReport } from '../src/accent';
import { accentGrounds } from '../src/accentGrounds';
import { contrastRatio, formatHex, parseColor, wash } from '../src/contrast';

/**
 * The lightness search for `--primary-on-wash` and `--ring` covers every ENFORCED contract entry
 * that draws the role, as its ink or, for the ring, as the ground a wash is read against (a focused
 * block's ring on its tone wash, spelled the wash as the ink and the ring as the ground), besides the three washes and the two grounds the role is
 * defined on: a role the module moves "until it reads" its floor must not ship an enforced
 * failure on a ground the theme's grounds give (the active navigation row's `--sidebar-accent`,
 * the shut group's `--sidebar`). An unenforced entry never drives the search.
 */

const THEMES = ['kingfisher', 'graphite', 'noix'] as const;
const MODES: AccentMode[] = ['light', 'dark'];
const SEARCHED = ['--primary-on-wash', '--ring'];

/**
 * The enforced entries drawn with a searched role as their ink, or with the ring as their ground,
 * that fail in a report. The info
 * inks count too: the shipped themes bind no info role, so `--info-on-wash` reads as the primary's
 * on-wash ink.
 */
function failingSearched(report: AccentReport): string[] {
    return report.entries
        .filter((entry) => entry.enforced && entry.passes === false)
        .filter(
            (entry) =>
                [...SEARCHED, '--info-on-wash'].includes(entry.ink) || entry.ground === '--ring',
        )
        .map((entry) => `${entry.ink} on ${entry.ground} (${entry.ratio?.toFixed(2)})`);
}

describe('the search covers the enforced entries a searched role is drawn on', () => {
    for (const theme of THEMES) {
        it(`clears --primary-on-wash on --sidebar-accent for #3d6b8e in ${theme} dark`, () => {
            const { report } = accentRoles('#3d6b8e', {
                mode: 'dark',
                ...accentGrounds(theme)!.dark,
            });
            const entry = report.entries.find(
                (each) => each.ink === '--primary-on-wash' && each.ground === '--sidebar-accent',
            )!;
            expect(entry.enforced).toBe(true);
            expect(entry.ratio).toBeGreaterThanOrEqual(4.5);
            expect(entry.passes).toBe(true);
            const onWash = report.roles.find((role) => role.token === '--primary-on-wash')!;
            const reading = onWash.readings.find((each) => each.against === '--sidebar-accent')!;
            expect(reading.ratio).toBeCloseTo(entry.ratio!, 6);
            expect(reading.passes).toBe(true);
        });
    }

    /**
     * Until 2026-12-25 `--ring` against `--sidebar-accent` was recorded, and this case pinned that
     * it drove nothing. The owner's palette decision moved noix light's `--ring` to `#008a9e` and
     * enforced the nine ring entries it closed, so the search now holds a derived ring on the
     * filled row too. No unenforced entry is left that draws a searched role as its ink.
     */
    it('holds the ring to the filled row since the ring entries are enforced', () => {
        const { report } = accentRoles('#3d6b8e', {
            mode: 'light',
            ...accentGrounds('noix')!.light,
        });
        const ring = report.roles.find((role) => role.token === '--ring')!;
        const filled = ring.readings.find((each) => each.against === '--sidebar-accent')!;
        expect(filled.min).toBe(3);
        expect(filled.passes).toBe(true);
        expect(ring.readings.map((each) => each.against)).toContain('--sidebar');
    });

    it('leaves no unenforced entry with a searched role as its ink', () => {
        const { report } = accentRoles('#3d6b8e', {
            mode: 'light',
            ...accentGrounds('noix')!.light,
        });
        const unenforced = report.entries.filter(
            (entry) => !entry.enforced && SEARCHED.includes(entry.ink),
        );
        expect(unenforced).toEqual([]);
    });

    it('skips an entry whose ground the grounds do not give', () => {
        const { light } = accentGrounds('graphite')!;
        const { report } = accentRoles('#3d6b8e', {
            mode: 'light',
            background: light.background,
            card: light.card,
            popover: light.popover,
        });
        const onWash = report.roles.find((role) => role.token === '--primary-on-wash')!;
        expect(onWash.readings.map((each) => each.against)).not.toContain('--sidebar-accent');
        const entry = report.entries.find(
            (each) => each.ink === '--primary-on-wash' && each.ground === '--sidebar-accent',
        )!;
        expect(entry.ratio).toBeNull();
    });
});

describe('the search over a sweep of colours, on the shipped grounds', () => {
    const colours: string[] = [];
    for (let hue = 0; hue < 360; hue += 15) {
        for (const lightness of [0.3, 0.45, 0.6, 0.75, 0.9]) {
            for (const chroma of [0.04, 0.08, 0.12]) {
                const written = `oklch(${lightness} ${chroma} ${hue})`;
                try {
                    parseColor(written);
                    colours.push(written);
                } catch {
                    // Outside sRGB as written.
                }
            }
        }
    }

    for (const theme of THEMES) {
        for (const mode of MODES) {
            it(`leaves no enforced entry of a searched ink failing, ${theme} ${mode}`, () => {
                const failures: string[] = [];
                for (const colour of colours) {
                    const { report } = accentRoles(colour, {
                        mode,
                        ...accentGrounds(theme)![mode],
                    });
                    for (const failure of failingSearched(report)) {
                        failures.push(`${colour}: ${failure}`);
                    }
                }
                expect(failures).toEqual([]);
            });
        }
    }
});

describe('the ring as the ground a wash is read against', () => {
    // The usage example's colour in kingfisher dark: until the search held the ring here, the
    // 10% --warning wash over a card read 2.97 against it, under the floor of an enforced entry.
    it('clears the warning wash against the ring for #3d6b8e in kingfisher dark', () => {
        const { roles, report } = accentRoles('#3d6b8e', {
            mode: 'dark',
            ...accentGrounds('kingfisher')!.dark,
        });
        const entry = report.entries.find(
            (each) => each.ground === '--ring' && each.ink.includes('--warning'),
        )!;
        expect(entry.enforced).toBe(true);
        expect(entry.ratio).toBeGreaterThanOrEqual(3);
        expect(entry.passes).toBe(true);
        const ring = report.roles.find((role) => role.token === '--ring')!;
        const reading = ring.readings.find((each) => each.against === '10% --warning over --card')!;
        expect(reading.ratio).toBeCloseTo(entry.ratio!, 6);
        expect(roles['--ring']).not.toBe('#3d6b8e');
    });

    it('moves the ring for a wash it is the ground of, when nothing else would', () => {
        // On the three surfaces alone the ring's two grounds pass where the drop wash fails: the
        // moved ring is the wash entry's doing.
        const grounds = accentGrounds('noix')!.light;
        // The premise: the ring the surfaces alone give clears the page and a card, and falls
        // under 3:1 against the drop-marked row's 10% --primary wash over either.
        const earlier = '#899d41';
        const colour = formatHex(parseColor('oklch(0.75 0.12 120)'));
        for (const ground of [grounds.background, grounds.card]) {
            expect(contrastRatio(earlier, ground)).toBeGreaterThanOrEqual(3);
            expect(contrastRatio(wash(colour, ground, 0.1), earlier)).toBeLessThan(3);
        }
        const { roles, report } = accentRoles('oklch(0.75 0.12 120)', {
            mode: 'light',
            background: grounds.background,
            card: grounds.card,
            popover: grounds.popover,
        });
        const ring = report.roles.find((role) => role.token === '--ring')!;
        expect(ring.adjusted).toBe(true);
        for (const reading of ring.readings) expect(reading.passes, reading.against).toBe(true);
        const drop = ring.readings.filter((each) => each.against.startsWith('10% --primary'));
        expect(drop.length).toBeGreaterThan(0);
        expect(Math.min(...drop.map((each) => each.ratio))).toBeLessThan(
            Math.min(
                ...ring.readings
                    .filter((each) => !each.against.startsWith('10% '))
                    .map((each) => each.ratio),
            ),
        );
        expect(roles['--ring']).toBe('#83963b');
    });
});

describe('without the theme roles', () => {
    /** The three surfaces of a shipped theme in a mode, and nothing in `roles`. */
    const bare = (theme: string, mode: AccentMode) => {
        const grounds = accentGrounds(theme)![mode];
        return { background: grounds.background, card: grounds.card, popover: grounds.popover };
    };

    // Values the search on the spec's grounds alone gave before the entries joined it, pinned.
    // Three rings were retaken on 2026-12-25, when the search began holding the ring where it is
    // the ground a wash is read against: the drop-marked row's 10% --primary wash over the page
    // and over a card is spelled from the colour and the surfaces alone, so the spec's grounds
    // give it, and each earlier ring failed it.
    for (const [colour, theme, mode, onWash, ring] of [
        ['oklch(0.45 0.08 240)', 'graphite', 'light', '#255b7d', '#255b7d'],
        ['oklch(0.45 0.08 240)', 'graphite', 'dark', '#5b90b5', '#3d7295'],
        ['oklch(0.6 0.12 30)', 'kingfisher', 'dark', '#ca6e60', '#bd6254'],
        ['oklch(0.75 0.12 120)', 'noix', 'light', '#667816', '#83963b'],
        ['oklch(0.3 0.04 300)', 'noix', 'dark', '#8a819b', '#6c647d'],
        ['oklch(0.9 0.04 60)', 'kingfisher', 'light', '#88705e', '#a58c7a'],
    ] as const) {
        it(`moves nothing the spec's grounds did not, ${colour} on ${theme} ${mode}`, () => {
            const { roles } = accentRoles(colour, { mode, ...bare(theme, mode) });
            expect(roles['--primary-on-wash']).toBe(onWash);
            expect(roles['--ring']).toBe(ring);
        });
    }

    // Of 1,728 colour, theme and mode cases, these three moved: each earlier value failed the
    // enforced entry of the ink plain on the card (the stat tile's retry link).
    for (const [colour, theme, before] of [
        ['oklch(0.3 0.12 0)', 'noix', '#c16684'],
        ['oklch(0.3 0.12 15)', 'graphite', '#c66871'],
        ['oklch(0.3 0.12 30)', 'noix', '#c4685a'],
    ] as const) {
        it(`moves the ink for an enforced surface entry, ${colour} on ${theme} dark`, () => {
            const grounds = bare(theme, 'dark');
            expect(contrastRatio(before, grounds.card)).toBeLessThan(4.5);
            const { roles, report } = accentRoles(colour, { mode: 'dark', ...grounds });
            expect(roles['--primary-on-wash']).not.toBe(before);
            const plainCard = report.entries.find(
                (entry) => entry.ink === '--primary-on-wash' && entry.ground === '--card',
            )!;
            expect(plainCard.passes).toBe(true);
        });
    }
});
