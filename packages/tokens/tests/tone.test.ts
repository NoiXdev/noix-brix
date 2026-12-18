// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { accentGrounds } from '../src/accentGrounds';
import { contrastRatio, parseColor, wash } from '../src/contrast';
import { inGamut, lchOf, LIGHTNESS_STEP } from '../src/lightness';
import registry from '../src/themes/registry.json';
import { ToneColourError, toneFromColour, toneGrounds, type ToneMode } from '../src/tone';

/**
 * The tone a part draws for any colour. Every hex pinned here was computed by the implementation
 * on the gate's maths (`../src/contrast`) and agrees with the approved page's C1 table
 * (`docs/design/stage-12-custom-tones.html`); a pin is never adjusted to match a page.
 */

/** The approved page's six colours: the workshop's job categories. */
const FIXTURES = [
    '#fde68a',
    '#808080',
    '#0000ff',
    '#14161a',
    'oklch(0.72 0.3 145)',
    '#f97316',
] as const;
const MODES: ToneMode[] = ['light', 'dark'];

function hueGap(a: number, b: number): number {
    const gap = Math.abs(a - b) % 360;
    return gap > 180 ? 360 - gap : gap;
}

describe('toneFromColour', () => {
    it('leaves a colour that already reads unmoved', () => {
        const blue = toneFromColour('#0000ff');
        expect(blue.light.ink).toBe('#0000ff');
        expect(blue.light.mark).toBe('#0000ff');
        const nearBlack = toneFromColour('#14161a');
        expect(nearBlack.light.ink).toBe('#14161a');
        expect(nearBlack.light.mark).toBe('#14161a');
        expect(toneFromColour('#fde68a').dark.ink).toBe('#fde68a');
        expect(toneFromColour('#f97316').dark.ink).toBe('#f97316');
    });

    it('moves the pale yellow darker in light to the first lightness that clears', () => {
        const tone = toneFromColour('#fde68a');
        const inks = tone.readings.filter((each) => each.mode === 'light' && each.part === 'ink');
        expect(inks.length).toBeGreaterThan(0);
        for (const each of inks) expect(each.ratio).toBeGreaterThanOrEqual(4.5);
        expect(tone.light.ink).not.toBe('#fde68a');
        expect(tone.light.ink).toBe('#826d00');

        const given = lchOf('#fde68a');
        const ink = lchOf(tone.light.ink);
        expect(ink.L).toBeLessThan(given.L);
        expect(hueGap(ink.h, given.h)).toBeLessThan(2);

        // One step back towards the colour fails at least one ground: the search is minimal.
        const steps = Math.round((given.L - ink.L) / LIGHTNESS_STEP);
        const back = inGamut({ L: given.L - (steps - 1) * LIGHTNESS_STEP, C: given.C, h: given.h });
        const washes = toneGrounds().light.map((ground) => wash('#fde68a', ground, 0.1));
        expect(washes.some((each) => contrastRatio(back.hex, each) < 4.5)).toBe(true);
    });

    it('moves the near-black lighter in dark, to grey', () => {
        const tone = toneFromColour('#14161a');
        const inks = tone.readings.filter((each) => each.mode === 'dark' && each.part === 'ink');
        for (const each of inks) expect(each.ratio).toBeGreaterThanOrEqual(4.5);
        expect(tone.dark.ink).toBe('#8b8e93');
        expect(lchOf(tone.dark.ink).L).toBeGreaterThan(lchOf('#14161a').L);
    });

    it('derives a mark that reads 3:1 against the grounds and against its own wash over them', () => {
        for (const colour of FIXTURES) {
            const tone = toneFromColour(colour);
            for (const mode of MODES) {
                const marks = tone.readings.filter(
                    (each) => each.mode === mode && each.part === 'mark',
                );
                for (const each of marks) expect(each.ratio).toBeGreaterThanOrEqual(3);
                const labels = new Set(marks.map((each) => each.against));
                for (const ground of toneGrounds()[mode]) {
                    expect(labels).toContain(ground);
                    expect(labels).toContain(`10% ${tone.wash} over ${ground}`);
                }
            }
        }
    });

    it('derives every ink at 4.5:1 on the 10% wash over all five grounds of all three themes', () => {
        for (const colour of FIXTURES) {
            const tone = toneFromColour(colour);
            for (const mode of MODES) {
                for (const ground of toneGrounds()[mode]) {
                    const ratio = contrastRatio(tone[mode].ink, wash(tone.wash, ground, 0.1));
                    expect(ratio, `${colour} ${mode} over ${ground}`).toBeGreaterThanOrEqual(4.5);
                }
            }
        }
    });

    it('maps an oklch() colour outside sRGB, keeping lightness and hue', () => {
        const tone = toneFromColour('oklch(0.72 0.3 145)');
        expect(tone.mapped).toBe(true);
        expect(tone.chroma?.given).toBe(0.3);
        expect(tone.chroma?.drawn).toBeLessThan(0.3);
        expect(tone.chroma?.drawn.toFixed(3)).toBe('0.227');
        expect(() => parseColor(tone.wash)).not.toThrow();
        expect(Math.abs(lchOf(tone.wash).L - 0.72)).toBeLessThan(0.005);
        expect(hueGap(lchOf(tone.wash).h, 145)).toBeLessThan(2);
        expect(tone.wash).toBe('#00c737');
    });

    it('clamps a lightness outside 0..1 and says so', () => {
        const tone = toneFromColour('oklch(1.2 0.1 60)');
        expect(tone.mapped).toBe(true);
        expect(tone.lightness).toEqual({ given: 1.2, drawn: 1 });
        expect(tone.wash).toMatch(/^#[0-9a-f]{6}$/);
        const grey = toneFromColour('oklch(-0.2 0 0)');
        expect(grey.mapped).toBe(true);
        expect(grey.lightness).toEqual({ given: -0.2, drawn: 0 });
        expect(grey.chroma).toBeUndefined();
        expect(grey.wash).toBe('#000000');
    });

    it('leaves the lightness out when it lay inside 0..1', () => {
        expect(toneFromColour('oklch(0.72 0.3 145)').lightness).toBeUndefined();
        expect(toneFromColour('#fde68a').lightness).toBeUndefined();
    });

    it.each([
        'hsl(48 96% 77%)',
        'tomato',
        'color(srgb 1 0 0)',
        'var(--x)',
        'color-mix(in oklab, red 10%, white)',
        '',
    ])('refuses a colour the maths cannot read: "%s"', (colour) => {
        let caught: unknown;
        try {
            toneFromColour(colour);
        } catch (error) {
            caught = error;
        }
        expect(caught).toBeInstanceOf(ToneColourError);
        expect((caught as ToneColourError).reason).toBe('unreadable');
        expect((caught as ToneColourError).colour).toBe(colour);
    });

    it.each(['#fde68a80', 'rgba(249, 115, 22, 0.5)', 'oklch(0.7 0.1 60 / 50%)'])(
        'refuses a translucent colour: %s',
        (colour) => {
            let caught: unknown;
            try {
                toneFromColour(colour);
            } catch (error) {
                caught = error;
            }
            expect(caught).toBeInstanceOf(ToneColourError);
            expect((caught as ToneColourError).reason).toBe('translucent');
            expect((caught as ToneColourError).colour).toBe(colour);
        },
    );

    it.each([
        '#fd8',
        '#fd8f',
        '#fde68a',
        '#fde68aff',
        'rgb(253 230 138)',
        'rgba(253, 230, 138, 1)',
        'oklch(0.7 0.1 60)',
        'oklab(0.6 0.05 -0.05)',
    ])('reads every syntax the maths reads: %s', (colour) => {
        const tone = toneFromColour(colour);
        expect(tone.mapped).toBe(false);
        expect(tone.chroma).toBeUndefined();
        expect(tone.lightness).toBeUndefined();
        expect(tone.colour).toBe(colour);
        expect(tone.wash).toMatch(/^#[0-9a-f]{6}$/);
    });

    it('gives the five grounds of the three shipped themes per mode, deduplicated', () => {
        const expected: Record<ToneMode, string[]> = { light: [], dark: [] };
        for (const theme of Object.keys(registry)) {
            const grounds = accentGrounds(theme)!;
            for (const mode of MODES) {
                const given = grounds[mode];
                for (const value of [
                    given.background,
                    given.card,
                    given.popover,
                    given.roles!['--muted']!,
                    given.roles!['--sidebar']!,
                ]) {
                    if (!expected[mode].includes(value)) expected[mode].push(value);
                }
            }
        }
        const grounds = toneGrounds();
        expect(grounds).toEqual(expected);
        for (const mode of MODES) {
            expect(new Set(grounds[mode]).size).toBe(grounds[mode].length);
        }
        const again = toneGrounds();
        expect(again).not.toBe(grounds);
        expect(again.light).not.toBe(grounds.light);
    });

    it('derives against grounds of a theme of one’s own', () => {
        const tone = toneFromColour('#f97316', {
            grounds: { light: ['#fafafa'], dark: ['#202020'] },
        });
        const named = new Set(tone.readings.map((each) => each.against));
        expect(named).toEqual(
            new Set(['#fafafa', '10% #f97316 over #fafafa', '#202020', '10% #f97316 over #202020']),
        );
        for (const each of tone.readings) expect(each.ratio).toBeGreaterThanOrEqual(each.min);
    });

    it.each([
        [{ light: [], dark: ['#000'] }, /light ground/],
        [{ light: ['hsl(0 0% 100%)'], dark: ['#000'] }, /hsl\(0 0% 100%\)/],
        [{ light: ['#ffffff80'], dark: ['#000'] }, /#ffffff80/],
    ])('refuses grounds that are empty, unreadable or translucent: %j', (grounds, message) => {
        let caught: unknown;
        try {
            toneFromColour('#f97316', { grounds });
        } catch (error) {
            caught = error;
        }
        expect(caught).toBeInstanceOf(Error);
        expect(caught).not.toBeInstanceOf(ToneColourError);
        expect((caught as Error).message).toMatch(message);
    });

    it('is pure', () => {
        expect(typeof (globalThis as { document?: unknown }).document).toBe('undefined');
        for (const colour of FIXTURES) {
            expect(toneFromColour(colour)).toEqual(toneFromColour(colour));
        }
    });
});

describe('toneGrounds with a theme that lacks a ground', () => {
    afterEach(() => {
        vi.doUnmock('../src/accentGrounds');
        vi.resetModules();
    });

    it('throws rather than return a missing ground', async () => {
        vi.resetModules();
        vi.doMock('../src/accentGrounds', async (original) => {
            const real = await original<typeof import('../src/accentGrounds')>();
            return {
                accentGrounds: (theme: string) => {
                    const grounds = real.accentGrounds(theme);
                    if (theme === 'graphite' && grounds !== undefined) {
                        delete grounds.dark.roles!['--sidebar'];
                    }
                    return grounds;
                },
            };
        });
        const fresh = await import('../src/tone');
        expect(() => fresh.toneGrounds()).toThrow(/"graphite" gives no --sidebar in dark/);
    });
});
