import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { declaredBy } from '../src/css';
import { contrastRatio, formatHex, parseColor, relativeLuminance, wash } from '../src/contrast';
import type { Vision } from '../src/perceptual';
import { checkTheme, type ThemeReport } from '../src/themeCheck';
import contract from '../src/contract.json';
import registry from '../src/themes/registry.json';

/**
 * The readability gate.
 *
 * `contract.pairs` lists the places where one role is drawn as text on a surface derived
 * from another. That is the one thing a free palette choice can get wrong while every
 * screen still looks deliberate: a hue that clears WCAG AA on the page background does
 * not necessarily clear it on a 10% wash of itself, and nobody notices until a chip
 * label has to be read.
 *
 * Every registered theme is held to the bar, in both modes, which is what lets anyone add
 * a theme later without reading a word of this package: write the roles, run
 * `pnpm theme:check`.
 *
 * **The measuring is `checkTheme`'s, not this file's.** The three shipped themes are read
 * through the function the package exports (`@noix-dev/brix-tokens/theme-check`), so the gate
 * here and the check a consumer runs on a theme of their own are one logic. What this file adds
 * on top is what the function deliberately leaves out: the recorded ranges of the unenforced
 * entries, which describe these palettes and nobody else's, and the figures pinned by hand.
 */
const srcDir = resolve(import.meta.dirname, '../src');

function read(file: string): string {
    return readFileSync(resolve(srcDir, file), 'utf8');
}

/**
 * The selectors a theme's modes are written under. Dark appears twice on purpose: the mode
 * class normally lands on the same element as `data-brix-theme`, so a theme that wrote only the
 * descendant form would serve its light values to a dark page. Measuring both forms means a
 * theme that splits the two blocks cannot let one of them drift below the bar.
 */
const MODES = [
    { label: 'light', selector: (theme: string) => `[data-brix-theme='${theme}']` },
    {
        label: 'dark, mode class above',
        selector: (theme: string) => `.dark [data-brix-theme='${theme}']`,
    },
    {
        label: 'dark, same element',
        selector: (theme: string) => `[data-brix-theme='${theme}'].dark`,
    },
];

function resolved(css: string, selector: string, token: string): string {
    const value = declaredBy(css, selector)[token];
    if (value === undefined) {
        throw new Error(`${selector} declares no ${token}`);
    }
    return value;
}

/**
 * A pair from the contract. `mix` is optional: a pair without it is plain text on a surface,
 * which is the shape a pair naming `--foreground` on `--card` would take. Several of the
 * contract's pairs leave it out — the three inks read on their own fill
 * (`--primary-foreground` on `--primary`, `--warning-foreground` on `--warning`,
 * `--success-foreground` on `--success`) and the five a navigation column draws on `--sidebar`
 * and on `--sidebar-accent`, each written with `on` and `over` as the same token —
 * and nothing here depends on how many do. Count them in `contract.json`, not here.
 */
interface Pair {
    text: string;
    on: string;
    over: string;
    mix?: number;
    min: number;
}

const pairs: Pair[] = contract.pairs;

/**
 * An entry the gate records instead of enforcing, and what the record is worth.
 *
 * `enforced: false` does **not** mean unchecked. An entry below its floor is checked against
 * the figure it was last measured at, so the palette cannot drift under it unnoticed: move a
 * role and the range stops holding and this file says so. The floor stays on the entry,
 * because the floor is what makes the figure mean something, and the day the palette clears
 * it the recorded range fails too — which is the signal to promote the entry to enforced.
 *
 * The tolerance is for the last decimal of a written colour, not for a change of mind: a
 * hex value is 1/255 per channel, which moves a ratio in the third decimal at these levels.
 */
const RECORDED_TOLERANCE = 0.02;

/** What a per-mode override may restate; everything else about the entry is shared. */
interface Override {
    over?: string;
    against?: string;
    mix?: number;
    alpha?: number;
    min?: number;
}

interface Indicator {
    ink: string;
    against: string;
    over?: string;
    alpha?: number;
    min: number;
    site: string;
    modes?: Record<string, Override | null>;
    enforced?: boolean;
    why?: string;
    recorded?: [number, number];
}

const indicators: Indicator[] = (contract as unknown as { indicators: Indicator[] }).indicators;

/** Either list's entry: a pair measures ink on a ground, an indicator a shape against one. */
type Entry = (Pair | Indicator) & {
    modes?: Record<string, Override | null>;
    enforced?: boolean;
    recorded?: [number, number];
};

/**
 * The contract's modes are `light` and `dark`; `MODES` measures dark twice, once per spelling
 * of the selector. Both dark spellings read the same declarations, so both take the dark
 * overrides.
 */
function modeOf(label: string): 'light' | 'dark' {
    return label.startsWith('dark') ? 'dark' : 'light';
}

/**
 * The surface the pair's text sits on: `pair.mix` of `pair.on` washed over `pair.over`.
 * `over` is read from the pair rather than assumed to be `--background`, because the field
 * is what lets a later pair sit on `--card` or `--muted` instead. With no `mix` the share is
 * zero, and `over` stands as it is.
 */
function surface(css: string, selector: string, pair: Pair): string {
    return wash(
        resolved(css, selector, pair.on),
        resolved(css, selector, pair.over),
        pair.mix ?? 0,
    );
}

/** How a measurement names its pair in a failure message. */
function describePair(pair: Pair): string {
    return pair.mix === undefined
        ? `${pair.text} on ${pair.over}`
        : `${pair.text} on ${pair.mix * 100}% ${pair.on} over ${pair.over}`;
}

interface Measurement {
    theme: string;
    mode: string;
    pair: string;
    min: number;
    /** The measured ratio, or undefined when the values could not be measured at all. */
    ratio?: number;
    /** Why it could not be measured: an unreadable palette and an unmeasurable value are
     *  different failures, and they are reported by different tests. */
    error?: string;
    /** The range an unenforced entry was last measured at, if it carries one. */
    recorded?: [number, number];
    /** False for an entry the gate records against its figure instead of its floor. */
    enforced?: boolean;
}

/** The report for each registered theme, taken once: `checkTheme` is the one measuring. */
const reports = new Map<string, ThemeReport>();
function reportOf(theme: string): ThemeReport {
    let report = reports.get(theme);
    if (report === undefined) {
        report = checkTheme(read(registry[theme as keyof typeof registry]), { theme });
        reports.set(theme, report);
    }
    return report;
}

/** The old mode label for a selector, so a failure message still says which spelling failed. */
function labelOf(theme: string, selector: string): string {
    return MODES.find((mode) => mode.selector(theme) === selector)?.label ?? selector;
}

/**
 * Every pair and indicator measurement the gate makes, read off the report. A value the maths
 * cannot read is an entry of its own with an `error`, so a single bad value is one named
 * failure instead of an exception that takes the whole file's collection with it.
 */
function measure(): Measurement[] {
    const out: Measurement[] = [];
    for (const theme of Object.keys(registry)) {
        const report = reportOf(theme);
        for (const reading of report.readings) {
            if (reading.kind !== 'pair' && reading.kind !== 'indicator') continue;
            out.push({
                theme,
                mode: labelOf(theme, reading.selector),
                pair: reading.label,
                min: reading.floor,
                ratio: reading.value,
                recorded: reading.recorded,
                enforced: reading.enforced,
            });
        }
        for (const missing of report.missingRoles) {
            for (const blocked of missing.blocks) {
                if (blocked.kind !== 'pair' && blocked.kind !== 'indicator') continue;
                out.push({
                    theme,
                    mode: labelOf(theme, missing.selector),
                    pair: blocked.label,
                    min: Number.NaN,
                    error: `${missing.selector} declares no ${missing.role}`,
                });
            }
        }
        for (const entry of report.unreadable) {
            if (entry.kind !== 'pair' && entry.kind !== 'indicator') continue;
            out.push({
                theme,
                mode: labelOf(theme, entry.selector),
                pair: entry.label,
                min: Number.NaN,
                enforced: entry.enforced,
                error: entry.reason,
            });
        }
    }
    return out;
}

describe('the contrast gate', () => {
    it('can measure every value it is pointed at', () => {
        for (const { theme, mode, pair, error } of measure()) {
            expect(error, `${theme} ${mode}: ${pair}`).toBeUndefined();
        }
    });

    /**
     * The floor half: 4.5:1 for a pair's text, 3:1 for an indicator against what surrounds
     * it (4.5 for the one that is text, the code gutter's numbers). An entry the palette does
     * not clear is held to its recorded figure by the test below instead, so every entry is
     * checked by exactly one of the two and none is merely listed.
     */
    it('keeps every enforced entry at its floor', () => {
        for (const { theme, mode, pair, ratio, min, enforced } of measure()) {
            if (ratio === undefined || enforced === false) continue;
            expect(
                ratio,
                `${theme} ${mode}: ${pair} is ${ratio.toFixed(2)}:1`,
            ).toBeGreaterThanOrEqual(min);
        }
    });

    /**
     * The register half, and the reason `enforced: false` is not the same as unchecked: an
     * entry below its floor is pinned to the range it was last measured at. Move a role and
     * this fails, so a palette change cannot quietly drag an edge further down. Clear the
     * floor and it fails too — which is the signal to promote the entry rather than leave a
     * passing figure described as a miss.
     *
     * **The upper bound is not always an improvement, so the message does not say it is.** For
     * `--sidebar-accent` the floor is really a ceiling: the entry's own `why` says a row that
     * announced itself at 3:1 would read as a filled block, so a theme that lifted that fill
     * over the floor would be the defect and a hint reading "so enforce it" would tell the
     * reader to enshrine it. The message therefore names both readings and sends the reader to
     * the entry's `why`, which is the one place that says which of the two this entry is.
     */
    it('holds every unenforced entry to the figure it was recorded at', () => {
        const recorded = measure().filter((m) => m.enforced === false);
        expect(recorded.length, 'the register has entries').toBeGreaterThan(0);
        for (const { theme, mode, pair, ratio, min, recorded: range } of recorded) {
            if (ratio === undefined) continue;
            expect(range, `${pair} carries a recorded range`).toBeDefined();
            const [low, high] = range!;
            expect(
                ratio,
                `${theme} ${mode}: ${pair} is ${ratio.toFixed(2)}:1, recorded ${low}-${high}`,
            ).toBeGreaterThanOrEqual(low - RECORDED_TOLERANCE);
            expect(
                ratio,
                `${theme} ${mode}: ${pair} is ${ratio.toFixed(2)}:1, recorded ${low}-${high}` +
                    (ratio >= min
                        ? ` — and above its ${min}:1 floor, which is either a palette that has` +
                          ` cleared it, so enforce the entry, or a role that has drifted the` +
                          ` wrong way past a floor that is really a ceiling. The entry's "why"` +
                          ` says which of the two it is.`
                        : ''),
            ).toBeLessThanOrEqual(high + RECORDED_TOLERANCE);
        }
    });

    it('measures the success family, in both of the shapes the warning family uses', () => {
        expect(pairs).toEqual(
            expect.arrayContaining([
                // The entry names its site (the presence badge's tick), which is not the shape.
                expect.objectContaining({
                    text: '--success-foreground',
                    on: '--success',
                    over: '--success',
                    min: 4.5,
                }),
                {
                    text: '--success-on-wash',
                    on: '--success',
                    over: '--background',
                    mix: 0.1,
                    min: 4.5,
                },
            ]),
        );
    });

    /**
     * A palette floor, and deliberately **not** an `indicators` entry — which is where it
     * would belong if its own docblock had been right.
     *
     * That docblock said `--success` "is a filled surface a user reads a state from, so it is
     * a non-text indicator in its own right (WCAG 1.4.11)". Measured against the components:
     * `--success` is drawn at full strength **nowhere** in this package. Its one site is
     * `toast/ToastHost.vue:216`, a `bg-success/10` circle behind a glyph whose ink is
     * `--success-on-wash` and already gated at 4.5:1 by a pair. A reader reads the glyph; the
     * circle is decoration behind it, and 1.4.11 does not ask anything of decoration. So an
     * `indicators` entry would have to name a site that draws this fill, and there is none —
     * the `site` field would be the lie.
     *
     * What the assertion is worth keeping for is the other claim, the one its wording hid: a
     * status hue a theme is free to choose should be distinguishable from the page it is
     * announced on, whether or not today's components fill a shape with it. That is a floor on
     * the palette rather than a reading of a component, which is why it stays here as a direct
     * assertion over every theme and both modes instead of moving into a list of things that
     * are drawn.
     */
    it('keeps the success hue at 3:1 or better against the background', () => {
        for (const [theme, file] of Object.entries(registry)) {
            for (const { label, selector } of MODES) {
                const css = read(file);
                const ratio = contrastRatio(
                    resolved(css, selector(theme), '--success'),
                    resolved(css, selector(theme), '--background'),
                );
                expect(
                    ratio,
                    `${theme} ${label}: --success is ${ratio.toFixed(2)}:1`,
                ).toBeGreaterThanOrEqual(3);
            }
        }
    });

    it('measures the warning family and the destructive wash', () => {
        const texts = pairs.map((pair) => pair.text);
        expect(texts).toContain('--warning-on-wash');
        expect(texts).toContain('--warning-foreground');
        expect(texts).toContain('--destructive-on-wash');
    });

    /**
     * The quick-create row of `SearchSelect` draws `--primary-on-wash` on a 5% wash of
     * `--primary` over `--popover`. It is a second surface for an ink the gate already
     * measures over `--background`, and it is gated on its own because `--popover` is not
     * `--background` in dark (1.08-1.10 apart) and the share is half the one above. The row is
     * `v-if`-gated, so the playground's own instrument never reads it — this entry is the only
     * thing that measures it at all.
     */
    it('measures the washed ink on the popover, which no instrument reaches', () => {
        expect(pairs).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    text: '--primary-on-wash',
                    on: '--primary',
                    over: '--popover',
                    mix: 0.05,
                    min: 4.5,
                    // The families that draw the quick-create row on that panel.
                    site: expect.stringContaining('combobox/Combobox.vue'),
                }),
            ]),
        );
    });

    /**
     * The inks and marks the page and shell parts draw (stage 3, page C), measured ahead of the
     * families so no stream relies on another's entry. Each is pinned by what it measures and
     * whether it is enforced, never by its position: other entries land beside them.
     */
    it('measures the inks and marks of the page and shell parts', () => {
        const plain = (text: string, ground: string) => (pair: Entry & Pair) =>
            pair.text === text &&
            pair.on === ground &&
            pair.over === ground &&
            pair.mix === undefined &&
            pair.modes === undefined;
        const washed = (over: string) => (pair: Entry & Pair) =>
            pair.text === '--muted-foreground' &&
            pair.on === '--muted' &&
            pair.over === over &&
            pair.mix === 0.5 &&
            pair.modes === undefined;
        const enforcedPairs: [string, (pair: Entry & Pair) => boolean][] = [
            ['--muted-foreground on --popover', plain('--muted-foreground', '--popover')],
            [
                '--destructive-foreground on --destructive',
                plain('--destructive-foreground', '--destructive'),
            ],
            ['--primary on --background', plain('--primary', '--background')],
            ['--primary on --card', plain('--primary', '--card')],
            ['--muted-foreground on 50% --muted over --background', washed('--background')],
            ['--muted-foreground on 50% --muted over --card', washed('--card')],
            ['--destructive on --popover', plain('--destructive', '--popover')],
            ['--primary-on-wash on --popover', plain('--primary-on-wash', '--popover')],
            ['--destructive on --sidebar', plain('--destructive', '--sidebar')],
        ];
        for (const [name, matches] of enforcedPairs) {
            const found = (pairs as (Entry & Pair)[]).filter(matches);
            expect(found, name).toHaveLength(1);
            expect(found[0]?.min, name).toBe(4.5);
            expect(found[0]?.enforced, name).toBeUndefined();
        }

        const mark = (ink: string, against: string) =>
            indicators.filter(
                (entry) =>
                    entry.ink === ink &&
                    entry.against === against &&
                    entry.alpha === undefined &&
                    entry.over === undefined &&
                    entry.modes === undefined,
            );
        const enforced: [string, string][] = [
            ['--destructive', '--sidebar'],
            ['--destructive', '--background'],
            ['--muted-foreground', '--sidebar'],
            ['--muted-foreground', '--sidebar-accent'],
            ['--muted-foreground', '--muted'],
            ['--muted-foreground', '--popover'],
            // The command palette's chosen row: recorded until noix light's --ring moved to
            // #008a9e (the owner's palette decision of 2026-12-25), 3.61 at worst since.
            ['--ring', '--accent'],
        ];
        for (const [ink, against] of enforced) {
            const found = mark(ink, against);
            expect(found, `${ink} against ${against}`).toHaveLength(1);
            expect(found[0]?.min).toBe(3);
            expect(found[0]?.enforced, `${ink} against ${against}`).toBeUndefined();
        }
        const recorded: [string, string][] = [
            ['--border', '--popover'],
            ['--muted', '--sidebar'],
        ];
        for (const [ink, against] of recorded) {
            const found = mark(ink, against);
            expect(found, `${ink} against ${against}`).toHaveLength(1);
            expect(found[0]?.min).toBe(3);
            expect(found[0]?.enforced).toBe(false);
            expect(found[0]?.why).toBeTruthy();
            expect(found[0]?.recorded).toHaveLength(2);
        }
    });

    /**
     * `mix` is optional, and several of the contract's own pairs leave it out — the three inks
     * read on their own fill (`--primary-foreground` on `--primary`, `--warning-foreground` on
     * `--warning`, `--success-foreground` on `--success`) and the five a navigation column
     * draws, each written with `on` and `over` as the same token. (An earlier version of this comment
     * said the contract had no wash-less pair; it had two, then three, and a count written here
     * goes stale on the slice that adds one — which is what it then did: the navigation group
     * was four until the entry that gated a hovered row's re-inked label arrived, and this
     * sentence went on saying four. Count them in the file.) Those are measured by the
     * loop above like any other, so what is left to pin is the *arithmetic* of the omission:
     * no `mix` means the surface is `over` exactly, with no share of `on` mixed in. A
     * synthetic pair whose `on` and `over` differ is the only way to see that, because with
     * the two the same the right and the wrong answer look alike.
     */
    it('expresses a pair with no wash as plain text on the surface', () => {
        const css = read(registry.graphite);
        const selector = "[data-brix-theme='graphite']";
        const plain: Pair = { text: '--foreground', on: '--primary', over: '--card', min: 4.5 };
        expect(describePair(plain)).toBe('--foreground on --card');
        // No wash, so the surface is the card itself and the ratio is the plain one.
        expect(surface(css, selector, plain)).toBe('#ffffff');
        expect(
            contrastRatio(resolved(css, selector, plain.text), surface(css, selector, plain)),
        ).toBeCloseTo(17.8, 1);
    });

    /**
     * A gate that measured nothing would pass. This pins the reach of the loop above to the
     * registry, the modes and the contract, so a theme that never gets measured — a registry
     * entry lost in a merge, a mode selector renamed — fails here rather than passing quietly.
     */
    it('measures every theme in both modes, so the gate cannot pass by measuring nothing', () => {
        const themes = Object.keys(registry).length;
        expect(themes).toBeGreaterThan(0);
        expect(pairs.length).toBeGreaterThan(0);
        expect(indicators.length).toBeGreaterThan(0);
        // Counted the other way round from the way `measure()` walks: per entry, how many of
        // the three selector spellings its `modes` leaves standing. An entry drawn in one
        // mode only is measured in the spellings of that mode and nowhere else, so this is
        // not `MODES.length` times the entry count any more — and writing that product would
        // be the one shape of this assertion that cannot notice a skipped entry.
        const expected = [...pairs, ...indicators].reduce((total, entry) => {
            const modes = (entry as Entry).modes;
            const drawn = MODES.filter(({ label }) => modes?.[modeOf(label)] !== null).length;
            return total + drawn * themes;
        }, 0);
        expect(measure().length).toBe(expected);
        // And the product it used to be, as a floor: fewer measurements than entries times
        // themes would mean whole entries went unmeasured.
        expect(measure().length).toBeGreaterThanOrEqual(
            (pairs.length + indicators.length) * themes,
        );
    });
});

/**
 * The series gate: five roles a multi-series chart can name instead of a value.
 *
 * A series colour has two jobs and the gate measures both. Each role must be seen against
 * the card it is drawn on (the `against` floor, 3:1 as for any non-text mark), and every
 * pair of roles must stay apart, because a legend is only readable if no two series
 * collapse into one. Apart is measured as OKLab distance after simulating each vision in
 * `visions`, since two colours that differ plainly for a typical eye can land on nearly the
 * same point for someone with a colour-vision deficiency, and nothing else in this package
 * would notice.
 *
 * The palette rule the colours follow, stated here because the numbers do not say it:
 * lightness steps of about 0.10 in OKLab L **and** a hue spread, with chroma fitted per hue
 * to stay inside sRGB. Hue alone at one lightness measures 0.058 under deuteranopia, and a
 * saturated mid-lightness blue-green such as `oklch(0.65 0.13 216)` is outside sRGB, which
 * is why chroma is fitted rather than fixed.
 *
 * The distance floor is 0.09, not 0.10: a search reached 0.102 in the light modes but only
 * 0.095-0.097 in the dark ones, so 0.10 cannot be met in dark and a gate that can never pass
 * measures nothing. 0.09 holds in all six appearances. Raising it later is additive.
 *
 * WHAT `against` DOES AND DOES NOT PROMISE, for the `series` entry. It measures each role
 * against `--card`, while both charts take a free-form `ground` prop and the playground
 * passes `--background`.
 * So the gate measures one surface and the components draw on whichever one they are told,
 * and this is a stated limit rather than a guarantee. The direction happens to be safe
 * today, and that is the whole of the argument: in light mode `--background` and `--card` are
 * the same colour in all three themes, so the two readings are one; in dark the page is
 * darker than the card while the dark series set is light, so moving from the card to the
 * page raises the contrast rather than lowering it. Neither half holds by construction. A
 * theme whose dark page is lighter than its card, or a consumer who passes a ground that is
 * neither, is outside what this entry read — and the honest fix then is a `series` entry that
 * names more than one `against`, not a wider reading of this one. None of this applies to
 * `syntax`: `--code-surface` is the same colour in light and dark, so there is one ground
 * and the gate reads it.
 */
interface SetEntry {
    tokens: string[];
    against: string;
    minAgainst: number;
    minDistance: number;
    visions: Vision[];
}

const series = (contract as unknown as { series: SetEntry }).series;
const syntax = (contract as unknown as { syntax: SetEntry }).syntax;

interface SetMeasurement {
    theme: string;
    mode: string;
    /** What was measured, naming both tokens and, for a pair, the vision. */
    subject: string;
    min: number;
    /** The measured figure, or undefined when a role could not be read. */
    value?: number;
    /** Why it could not be measured, e.g. a role the theme does not bind. */
    error?: string;
}

/**
 * Every measurement of one set entry for one theme's stylesheet: each role against the
 * entry's ground, and every pair under every vision, read off `checkTheme`'s report. The
 * `series` and `syntax` entries have one shape and differ only in ground and floors. A role
 * the theme does not bind does not shrink the set; each measurement that needs it is reported
 * as an error, so a theme that binds three of five is still measured on all five.
 */
function measureSet(kind: 'series' | 'syntax', theme: string, css: string): SetMeasurement[] {
    const report = checkTheme(css, { theme });
    return [
        ...report.readings
            .filter((reading) => reading.kind === kind)
            .map((reading) => ({
                theme,
                mode: labelOf(theme, reading.selector),
                subject: reading.label,
                min: reading.floor,
                value: reading.value,
            })),
        ...report.unreadable
            .filter((entry) => entry.kind === kind)
            .map((entry) => ({
                theme,
                mode: labelOf(theme, entry.selector),
                subject: entry.label,
                min: Number.NaN,
                error: entry.reason,
            })),
        // A measurement a missing role blocks is folded into the role's entry in the report; it
        // is still one measurement of the set and still an error naming the role.
        ...report.missingRoles.flatMap((missing) =>
            missing.blocks
                .filter((blocked) => blocked.kind === kind)
                .map((blocked) => ({
                    theme,
                    mode: labelOf(theme, missing.selector),
                    subject: blocked.label,
                    min: Number.NaN,
                    error: `${missing.selector} declares no ${missing.role}`,
                })),
        ),
    ];
}

function measureAllOf(kind: 'series' | 'syntax'): SetMeasurement[] {
    return Object.keys(registry).flatMap((theme) =>
        measureSet(kind, theme, read(registry[theme as keyof typeof registry])),
    );
}

/** How many measurements one theme's stylesheet takes, counted from the entry's shape. */
function countPerTheme(entry: SetEntry): number {
    const n = entry.tokens.length;
    const pairCount = (n * (n - 1)) / 2;
    return MODES.length * (n + pairCount * entry.visions.length);
}

/**
 * The gate below runs the same measurement over both set entries; this paragraph is about
 * the `syntax` entry only. It is eight roles a code editor can name instead of a value, read
 * against `--code-surface`, which is each theme's own dark card in both modes, not `--card`. The
 * floor is 4.5:1 rather than 3:1 because these colours are text, and the distance floor is
 * 0.08 where the measured minimum is 0.085, declared below its measurement for the same
 * reason `series` declares 0.09: a floor sitting on the figure fails on the next rounding.
 * One set serves every theme, so the eight are identical in every theme file.
 */
describe.each([
    ['series', series],
    ['syntax', syntax],
] as const)('the %s gate', (name, entry) => {
    const all = measureAllOf(name);
    const total = Object.keys(registry).length * countPerTheme(entry);

    it(`takes all ${total} ${name} measurements, so it cannot pass by measuring nothing`, () => {
        expect(all.length).toBe(total);
        // Reported rather than only asserted: a silent pass looks exactly like a real one.
        console.info(
            `${name} gate: ${all.length} measurements ` +
                `(${Object.keys(registry).length} themes x ${countPerTheme(entry)})`,
        );
    });

    it(`can read every ${name} role in every theme and mode`, () => {
        for (const { theme, mode, subject, error } of all) {
            expect(error, `${theme} ${mode}: ${subject}`).toBeUndefined();
        }
    });

    it(`keeps every ${name} role at the floor against ${entry.against}`, () => {
        const against = all.filter((m) => m.subject.includes(` against ${entry.against}`));
        expect(against.length).toBe(
            Object.keys(registry).length * MODES.length * entry.tokens.length,
        );
        for (const { theme, mode, subject, value, min } of against) {
            expect(
                value,
                `${theme} ${mode}: ${subject} is ${value?.toFixed(2)}:1, floor ${min}:1`,
            ).toBeGreaterThanOrEqual(min);
        }
    });

    it(`keeps every pair of ${name} roles apart, in every vision`, () => {
        const apart = all.filter((m) => !m.subject.includes(' against '));
        expect(apart.length).toBeGreaterThan(0);
        for (const { theme, mode, subject, value, min } of apart) {
            expect(
                value,
                `${theme} ${mode}: ${subject} are ${value?.toFixed(3)} apart, floor ${min}`,
            ).toBeGreaterThanOrEqual(min);
        }
    });
});

/**
 * The named sets (`sets`), read off the same report under the kind `set`. Each token against the
 * ground is held to its floor. The distance half of an entry recorded rather than enforced is held
 * to the range it was recorded at, as the register holds an unenforced pair: a palette that drifts
 * further apart under it fails, and one that clears the floor everywhere fails too, which is the
 * signal to enforce it.
 */
const SET_RECORDED_TOLERANCE = 0.002;
describe('the named sets', () => {
    const named = (contract as unknown as { sets: { name: string; enforced?: boolean }[] }).sets;
    const readings = Object.keys(registry).flatMap((theme) =>
        reportOf(theme)
            .readings.filter((reading) => reading.kind === 'set')
            .map((reading) => ({ theme, ...reading })),
    );

    it('measures every named set in every theme and mode', () => {
        for (const set of named) {
            const own = readings.filter((reading) => reading.label.startsWith(`${set.name}: `));
            expect(own.length, set.name).toBeGreaterThan(0);
            expect(new Set(own.map((reading) => `${reading.theme} ${reading.selector}`)).size).toBe(
                Object.keys(registry).length * MODES.length,
            );
        }
    });

    it('keeps every token at the floor against the ground', () => {
        for (const { theme, selector, label, value, floor, enforced } of readings) {
            if (!label.includes(' against ')) continue;
            expect(enforced, label).toBe(true);
            expect(value, `${theme} ${labelOf(theme, selector)}: ${label}`).toBeGreaterThanOrEqual(
                floor,
            );
        }
    });

    it('holds the distance half to its floor, or to the range it was recorded at', () => {
        for (const { theme, selector, label, value, floor, enforced, recorded } of readings) {
            if (label.includes(' against ')) continue;
            const where = `${theme} ${labelOf(theme, selector)}: ${label} is ${value.toFixed(3)}`;
            if (enforced) {
                expect(value, where).toBeGreaterThanOrEqual(floor);
                continue;
            }
            expect(recorded, `${label} carries a recorded range`).toBeDefined();
            const [low, high] = recorded!;
            expect(value, `${where}, recorded ${low}-${high}`).toBeGreaterThanOrEqual(
                low - SET_RECORDED_TOLERANCE,
            );
            expect(value, `${where}, recorded ${low}-${high}`).toBeLessThanOrEqual(
                high + SET_RECORDED_TOLERANCE,
            );
        }
        // An entry that clears its floor in every theme and mode is a recorded entry that has
        // stopped recording anything: enforce it.
        for (const set of named.filter((entry) => entry.enforced === false)) {
            const apart = readings.filter(
                (reading) =>
                    reading.label.startsWith(`${set.name}: `) &&
                    !reading.label.includes(' against '),
            );
            expect(
                apart.some((reading) => !reading.passes),
                `${set.name} clears its floor everywhere, so enforce it`,
            ).toBe(true);
        }
    });
});

/**
 * The ramps (`ramps`), read off the same report under the kind `ramp`. An entry recorded rather
 * than enforced is held to the range it was recorded at, as a named set's distance half is. The
 * sequential scale is recorded only because a theme that leaves `--sequential` unbound draws it in
 * its brand primary (#255); this repository's palettes chose theirs knowing the scale, so they are
 * held to its floor as well, and no promotion is asked for when they clear it everywhere.
 */
describe('the ramps', () => {
    const named = (contract as unknown as { ramps: { name: string; enforced?: boolean }[] }).ramps;
    const readings = Object.keys(registry).flatMap((theme) =>
        reportOf(theme)
            .readings.filter((reading) => reading.kind === 'ramp')
            .map((reading) => ({ theme, ...reading })),
    );

    it('measures every ramp in every theme and mode', () => {
        for (const ramp of named) {
            const own = readings.filter((reading) => reading.label.startsWith(`${ramp.name}: `));
            expect(new Set(own.map((reading) => `${reading.theme} ${reading.selector}`)).size).toBe(
                Object.keys(registry).length * MODES.length,
            );
        }
    });

    it('holds every step to its floor, and a recorded ramp to its range', () => {
        expect(readings.length).toBeGreaterThan(0);
        for (const { theme, selector, label, value, floor, enforced, recorded } of readings) {
            const where = `${theme} ${labelOf(theme, selector)}: ${label} is ${value.toFixed(4)}`;
            expect(value, where).toBeGreaterThanOrEqual(floor);
            if (enforced) continue;
            expect(recorded, `${label} carries a recorded range`).toBeDefined();
            const [low, high] = recorded!;
            expect(value, `${where}, recorded ${low}-${high}`).toBeGreaterThanOrEqual(
                low - SET_RECORDED_TOLERANCE,
            );
            expect(value, `${where}, recorded ${low}-${high}`).toBeLessThanOrEqual(
                high + SET_RECORDED_TOLERANCE,
            );
        }
    });
});

describe('the set gate on a partly bound theme', () => {
    /**
     * A theme that binds only some of the roles is not measured on only those. The fixture
     * binds three of five; every measurement that needs a missing one has to appear, as an
     * error naming it, not vanish from the count.
     */
    it('measures a theme that binds only three of the five roles on all five', () => {
        const css = `[data-brix-theme='partial'], .dark [data-brix-theme='partial'], [data-brix-theme='partial'].dark {
            --card: #ffffff;
            --series-1: #460011;
            --series-2: #4d3a05;
            --series-3: #096c45;
        }`;
        const measured = measureSet('series', 'partial', css);
        expect(measured.length).toBe(countPerTheme(series));
        const errors = measured.filter((m) => m.error !== undefined);
        // Two roles missing: their two card measurements and, of the ten pairs, the seven
        // that involve either of them, each under four visions, in all three modes.
        expect(errors.length).toBe(MODES.length * (2 + 7 * series.visions.length));
        for (const m of errors) {
            expect(m.error, m.subject).toMatch(/--series-[45]/);
        }
        expect(errors.some((m) => m.subject.includes('--series-4 against'))).toBe(true);
        expect(errors.some((m) => m.subject.includes('--series-1 and --series-2'))).toBe(false);
    });
});

/**
 * The maths the gate rests on, pinned against values that can be checked by hand. A wrong
 * matrix or a mixed-up gamma step would not look like a failure: it would quietly rate an
 * unreadable theme as readable, which is worse than having no gate at all. So each step —
 * hex parsing, the oklch conversion, the luminance formula, the compositing — is anchored
 * on a value that is known for an independent reason.
 */
describe('the colour maths', () => {
    it('reads every hex form', () => {
        expect(parseColor('#ffffff')).toEqual({ r: 1, g: 1, b: 1, alpha: 1 });
        expect(parseColor('#000000')).toEqual({ r: 0, g: 0, b: 0, alpha: 1 });
        // The short forms double each digit: #fff is white, not a near-black.
        expect(parseColor('#fff')).toEqual(parseColor('#ffffff'));
        expect(parseColor('#0ab')).toEqual(parseColor('#00aabb'));
        expect(parseColor('#0d4f4f')).toEqual({
            r: 13 / 255,
            g: 79 / 255,
            b: 79 / 255,
            alpha: 1,
        });
        // Four- and eight-digit forms carry alpha; 0x80 is just over half.
        expect(parseColor('#00000080').alpha).toBeCloseTo(0.502, 3);
        expect(parseColor('#0008').alpha).toBeCloseTo(0.533, 3);
        expect(formatHex(parseColor('#0d4f4f'))).toBe('#0d4f4f');
    });

    describe('oklab()', () => {
        // What a browser answers for a translucent wash: `bg-primary/10`, `bg-brand-alt/10`.
        it('reads the washes a browser reports, with their alpha', () => {
            for (const wash of [
                'oklab(0.389484 -0.0595558 -0.0158661 / 0.1)',
                'oklab(0.681662 0.110905 0.12377 / 0.1)',
            ]) {
                expect(parseColor(wash).alpha, wash).toBeCloseTo(0.1, 10);
            }
        });

        it('lands on the same colour as the oklch written for the same point', () => {
            // oklab (L, a, b) and oklch (L, C, h) are one space in two coordinate systems.
            const a = 0.05;
            const b = 0.03;
            const chroma = Math.hypot(a, b);
            const hue = (Math.atan2(b, a) * 180) / Math.PI;
            expect(formatHex(parseColor(`oklab(0.6 ${a} ${b})`))).toBe(
                formatHex(parseColor(`oklch(0.6 ${chroma} ${hue})`)),
            );
        });

        it('turns the achromatic ends into black and white', () => {
            expect(formatHex(parseColor('oklab(1 0 0)'))).toBe('#ffffff');
            expect(formatHex(parseColor('oklab(0 0 0)'))).toBe('#000000');
        });

        it('still refuses a colour outside the sRGB gamut, after conversion', () => {
            expect(() => parseColor('oklab(0.7 0.3 0.2)')).toThrow(/outside the sRGB gamut/);
        });

        it('refuses a malformed one', () => {
            expect(() => parseColor('oklab(0.5 0.1)')).toThrow(/three/);
        });
    });

    it('turns the achromatic ends of oklch into black and white', () => {
        // With no chroma the three cone responses are equal, and at L = 1 each is 1, so the
        // conversion's rows must sum to exactly one for white to come out white.
        expect(formatHex(parseColor('oklch(1 0 0)'))).toBe('#ffffff');
        expect(formatHex(parseColor('oklch(0 0 0)'))).toBe('#000000');
        expect(formatHex(parseColor('oklch(100% 0 0)'))).toBe('#ffffff');
    });

    /**
     * For an achromatic oklch colour the linear sRGB channels are all L³, and the luminance
     * weights sum to one, so the relative luminance is exactly L³. That makes this an exact
     * check on the oklab inverse, the matrices and both gamma steps at once — no reference
     * table needed, and no tolerance beyond floating point.
     */
    it('gives an achromatic oklch the luminance its lightness implies', () => {
        for (const lightness of [0.145, 0.2, 0.5, 0.708, 0.985]) {
            expect(
                relativeLuminance(`oklch(${lightness} 0 0)`),
                `oklch(${lightness} 0 0)`,
            ).toBeCloseTo(lightness ** 3, 10);
        }
    });

    /**
     * The chromatic check. These are the published oklab coordinates of the three sRGB
     * primaries, written as oklch (chroma and hue from the same numbers), so a conversion
     * that is right has to hand back the primaries. Each one sits exactly on the gamut
     * surface, which is why the rounded coordinates need the gamut tolerance to be a step
     * or two rather than nothing at all.
     */
    it('converts the sRGB primaries back from their oklch coordinates', () => {
        const primaries: [string, [number, number, number]][] = [
            ['oklch(0.62796 0.25768 29.23)', [1, 0, 0]],
            ['oklch(0.86644 0.29483 142.5)', [0, 1, 0]],
            ['oklch(0.45201 0.31321 264.05)', [0, 0, 1]],
        ];
        for (const [value, [r, g, b]] of primaries) {
            const color = parseColor(value);
            expect(color.r, `${value} red`).toBeCloseTo(r, 2);
            expect(color.g, `${value} green`).toBeCloseTo(g, 2);
            expect(color.b, `${value} blue`).toBeCloseTo(b, 2);
        }
    });

    it('reads the oklch hue in degrees and its alpha in either notation', () => {
        expect(parseColor('oklch(0.62796 0.25768 29.23deg)')).toEqual(
            parseColor('oklch(0.62796 0.25768 29.23)'),
        );
        expect(parseColor('oklch(1 0 0 / 10%)').alpha).toBeCloseTo(0.1, 10);
        expect(parseColor('oklch(1 0 0 / 0.15)').alpha).toBeCloseTo(0.15, 10);
        // Chroma as a percentage is referenced to 0.4, per CSS Color 4.
        expect(parseColor('oklch(0.62796 64.42% 29.23)')).toEqual(
            parseColor('oklch(0.62796 0.25768 29.23)'),
        );
    });

    /**
     * Each primary's luminance IS its weight: the gamma step maps 1 to 1 and 0 to 0 exactly,
     * so a pure channel contributes its coefficient and nothing else. Without these three the
     * weights are unpinned — every other luminance anchor here is achromatic, where only the
     * row sums matter, so equal thirds or a red/green swap would leave the whole file green.
     */
    it('gives each channel its own share of luminance', () => {
        expect(relativeLuminance('#ff0000')).toBeCloseTo(0.2126, 10);
        expect(relativeLuminance('#00ff00')).toBeCloseTo(0.7152, 10);
        expect(relativeLuminance('#0000ff')).toBeCloseTo(0.0722, 10);
        // And they account for all of white, which is what makes 21:1 the maximum.
        expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 10);
    });

    it('anchors the ratio formula on the two values everyone knows', () => {
        // Black on white is the maximum the formula can produce: (1 + 0.05) / (0 + 0.05).
        expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 10);
        expect(contrastRatio('oklch(1 0 0)', 'oklch(0 0 0)')).toBeCloseTo(21, 10);
        expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 10);
        // #767676 on white is the canonical grey that just clears the 4.5:1 bar.
        expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
        expect(contrastRatio('#757575', '#ffffff')).toBeGreaterThan(4.5);
        expect(contrastRatio('#777777', '#ffffff')).toBeLessThan(4.5);
    });

    it('rates a pair the same whichever way round it is given', () => {
        expect(contrastRatio('#0d4f4f', '#ffffff')).toBe(contrastRatio('#ffffff', '#0d4f4f'));
    });

    /**
     * The wash is composited in gamma-encoded sRGB, because that is where a browser
     * composites a translucent layer over an opaque backdrop. Half black over white is the
     * tell: in gamma-encoded sRGB it is the mid grey #808080, while mixing in linear light
     * would give the much lighter #bcbcbc — and a gate that mixed in linear light would wave
     * through washes that a screen renders darker and harder to read than it measured.
     */
    it('composites a wash the way a translucent layer does', () => {
        expect(wash('#000000', '#ffffff', 0.5)).toBe('#808080');
        expect(wash('#000000', '#ffffff', 0)).toBe('#ffffff');
        expect(wash('#000000', '#ffffff', 1)).toBe('#000000');
        expect(wash('#0d4f4f', '#ffffff', 0.1)).toBe('#e7eded');
        // A hue that is itself translucent thins the wash further, exactly as two stacked
        // layers would: 20% of a half-transparent black is a tenth of a layer of black.
        expect(wash('#00000080', '#ffffff', 0.2)).toBe(wash('#000000', '#ffffff', 0.1004));
    });

    it('reads the rgb() forms a browser answers with', () => {
        expect(formatHex(parseColor('rgb(43 49 54)'))).toBe('#2b3136');
        expect(formatHex(parseColor('rgb(43, 49, 54)'))).toBe('#2b3136');
        expect(parseColor('rgba(43, 49, 54, 0.5)').alpha).toBeCloseTo(0.5, 5);
        expect(parseColor('rgb(43 49 54 / 50%)').alpha).toBeCloseTo(0.5, 5);
        expect(formatHex(parseColor('rgb(100% 0% 50%)'))).toBe('#ff0080');
    });

    it('refuses what it cannot measure, rather than guessing', () => {
        // A colour function the gate does not understand. Guessing a value here would rate a
        // theme on a colour it is not painted in.
        expect(() => parseColor('color-mix(in oklab, #0d4f4f 10%, transparent)')).toThrow(
            /cannot measure/,
        );
        expect(() => parseColor('hsl(180 71% 18%)')).toThrow(/cannot measure/);
        // rgb() is read, but only whole: a channel that is not a number, a missing channel and
        // a mix of separator styles are refused rather than half-read.
        expect(() => parseColor('rgb(43 49)')).toThrow(/three channels/);
        expect(() => parseColor('rgb(43 49 54x)')).toThrow(/is not a number/);
        expect(() => parseColor('rgb(43, 49 54)')).toThrow(/cannot measure/);
        expect(() => parseColor('rgb(43 49 54 / 1 / 2)')).toThrow(/more than one/);
        // Five digits is a hex colour that reaches the digit-count branch; `#ff` is short
        // enough that it is not read as hex at all and falls to the message above.
        expect(() => parseColor('#12345')).toThrow(/3, 4, 6 or 8 digits/);
        expect(() => parseColor('#ff')).toThrow(/cannot measure/);
        expect(() => parseColor('oklch(0.5 0.1)')).toThrow(/three/);
        expect(() => parseColor('oklch(0.5 0.1 0.5turn)')).toThrow(/degrees/);
        // A coordinate that only starts with a number is not a number.
        expect(() => parseColor('oklch(0.5abc 0.1 30)')).toThrow(/is not a number/);
        expect(() => parseColor('oklch(0.5 0.1px 30)')).toThrow(/is not a number/);
        // Far outside the sRGB gamut: clamping it would measure a colour the screen cannot
        // show, and report headroom the theme does not have.
        expect(() => parseColor('oklch(0.7 0.4 150)')).toThrow(/gamut/);
        // And the near miss that matters in practice: Tailwind's oklch red is 0.12 of a
        // channel outside sRGB, which is a real colour difference rather than rounding. This
        // is what pins the tolerance — loosen it and this value starts being measured.
        expect(() => parseColor('oklch(0.577 0.245 27.325)')).toThrow(/gamut/);
        // A translucent colour has no contrast until something is behind it.
        expect(() => relativeLuminance('oklch(1 0 0 / 10%)')).toThrow(/translucent/);
        expect(() => contrastRatio('#00000080', '#ffffff')).toThrow(/translucent/);
        expect(() => wash('#000000', '#ffffff80', 0.1)).toThrow(/translucent/);
        expect(() => formatHex({ r: 0, g: 0, b: 0, alpha: 0.5 })).toThrow(/translucent/);
        expect(() => wash('#000000', '#ffffff', 1.5)).toThrow(/share/);
    });
});
