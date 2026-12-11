import contractJson from './contract.json';
import { contrastRatio, wash } from './contrast';
import { rawDeclarations, resolveDeclaration } from './css';
import { perceptualDistance, type Vision } from './perceptual';

/**
 * The theme check: what `pnpm theme:check` measures, as a function a consumer can call on a
 * stylesheet of their own.
 *
 * It reads the contract from this package (`contract.json`), looks for the theme's light
 * selector and both of its dark preludes in the text it is given, and measures every `pairs`,
 * `indicators`, `series`, `syntax` and `sets` entry the way this repository's own suites do — the same
 * compositing, the same per-mode overrides, the same floors. The three shipped themes are held
 * to the bar through this very function, so there is one logic and it is the published one.
 *
 * It never throws on a stylesheet. A value the colour maths refuses (a function it was never
 * taught, a translucent colour with no ground, a typo, a dangling `var()`) becomes an
 * `unreadable` entry carrying the maths' own message, because a check that crashes on the
 * theme it was written to help is no check.
 *
 * The optional roles (`optionalRoles`) are tokens a theme may leave unbound. Under a selector
 * that binds one, it is read at its own value; under one that does not, it is read at the value
 * of the role it falls back to, which is what `var(--info, var(--primary))` draws there. A theme
 * that binds any optional role binds every one of them under all three selectors, and
 * `partialOptionalRoles` names each it leaves out.
 *
 * What it does not do, and the report does not say it did: accent sets are not walked, the
 * `recorded` ranges of the contract are not applied (they describe the palettes in this
 * repository, not yours), and a pairing the contract does not list is not measured.
 */

export type ThemeMode = 'light' | 'dark';
export type ReadingKind = 'pair' | 'indicator' | 'series' | 'syntax' | 'set';

export interface ThemeReport {
    /** The theme name the check looked for. */
    theme: string;
    /** Roles the contract requires that a selector's rule does not declare. `blocks` lists the
     *  measurements that needed the role and so could not be taken; they are folded in here
     *  and not repeated as `unreadable` entries. */
    missingRoles: { role: string; mode: ThemeMode; selector: string; blocks: Blocked[] }[];
    /** Optional roles the theme binds somewhere and leaves out under `selector`. A theme that
     *  binds none is complete; one that binds any binds them all, under every selector, because
     *  a role bound in light and forgotten in dark keeps its light value there. */
    partialOptionalRoles: { token: string; selector: string }[];
    /** Selectors, of the three looked for, under which the sheet declares nothing at all. A
     *  selector listed here is not measured: its roles and readings are not repeated. */
    missingSelectors: string[];
    /** Every measurement, in both modes (dark under each of its two preludes). */
    readings: {
        kind: ReadingKind;
        /** What was measured, naming its roles, shares and — for a set — the vision. */
        label: string;
        mode: ThemeMode;
        selector: string;
        /** The figure: a contrast ratio, or an OKLab distance for two roles of a set. */
        value: number;
        /** The floor the entry asks for in this mode. */
        floor: number;
        /** False for an entry the contract records instead of enforcing. */
        enforced: boolean;
        /** `value >= floor`. An unenforced entry may be false and still leave `ok` true. */
        passes: boolean;
        /** The range an unenforced entry was recorded at in this repository's palettes.
         *  Informational: `checkTheme` does not hold a theme to it. */
        recorded?: [number, number];
    }[];
    /** Measurements that could not be taken, with the colour maths' own reason. A `role` entry
     *  is a role that is declared but does not resolve to a value (a dangling or circular
     *  `var()`, or one with a fallback, which the reader refuses because which arm wins is
     *  not decidable from the text); its `blocks` are the measurements that needed it. */
    unreadable: {
        kind: ReadingKind | 'stylesheet' | 'role';
        label: string;
        mode: ThemeMode;
        selector: string;
        reason: string;
        enforced: boolean;
        blocks?: Blocked[];
    }[];
    /** No missing role, no partly bound optional role, no missing selector, no enforced reading under its floor and nothing
     *  unreadable in an enforced entry. */
    ok: boolean;
}

/** A measurement that needed a role the sheet leaves unbound or unresolvable. */
export interface Blocked {
    kind: ReadingKind;
    label: string;
}

export type Reading = ThemeReport['readings'][number];
export type Unreadable = ThemeReport['unreadable'][number];
export type MissingRole = ThemeReport['missingRoles'][number];

/** What a per-mode override may restate; everything else about the entry is shared. */
interface Override {
    over?: string;
    against?: string;
    mix?: number;
    alpha?: number;
    min?: number;
}

interface Role {
    token: string;
    modes: ThemeMode[];
}

/** A role a theme may leave unbound, and the role read in its place when it does. */
interface OptionalRole {
    token: string;
    fallback: string;
}

interface Pair {
    text: string;
    on: string;
    over: string;
    mix?: number;
    min: number;
    modes?: Record<string, Override | null>;
    enforced?: boolean;
    recorded?: [number, number];
}

interface Indicator {
    ink: string;
    against: string;
    over?: string;
    alpha?: number;
    min: number;
    modes?: Record<string, Override | null>;
    enforced?: boolean;
    recorded?: [number, number];
}

interface SetEntry {
    tokens: string[];
    against: string;
    minAgainst: number;
    minDistance: number;
    visions: Vision[];
}

/**
 * A set of `sets`: a `SetEntry` with a name its readings carry. `enforced: false` and `recorded`
 * apply to the distance half only, the tokens told apart from one another, and only to a theme
 * that leaves the optional roles unbound: there an optional token is its fallback, a colour
 * chosen for another job. A theme that binds the optional roles chose that hue itself, so a set
 * naming one is enforced for it. Each token against the ground is held to `minAgainst` whatever
 * the entry says.
 */
interface NamedSet extends SetEntry {
    name: string;
    enforced?: boolean;
    recorded?: [number, number];
}

const contract = contractJson as unknown as {
    roles: Role[];
    optionalRoles: OptionalRole[];
    pairs: Pair[];
    indicators: Indicator[];
    series: SetEntry;
    syntax: SetEntry;
    sets: NamedSet[];
};

/**
 * The selectors a theme's modes are written under. Dark appears twice on purpose: the mode
 * class normally lands on the same element as `data-brix-theme`, so a theme that wrote only the
 * descendant form would serve its light values to a dark page. Measuring both forms means a
 * theme that splits the two blocks cannot let one of them drift below the bar.
 */
const SELECTORS: { mode: ThemeMode; selector: (theme: string) => string }[] = [
    { mode: 'light', selector: (theme) => `[data-brix-theme='${theme}']` },
    { mode: 'dark', selector: (theme) => `.dark [data-brix-theme='${theme}']` },
    { mode: 'dark', selector: (theme) => `[data-brix-theme='${theme}'].dark` },
];

/** Thrown by a read of a role already reported as missing or unresolvable. */
class BlockedBy extends Error {
    constructor(readonly token: string) {
        super(`needs ${token}`);
    }
}

function messageOf(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

/** How a pair names itself in a report. */
function describePair(pair: Pair): string {
    return pair.mix === undefined
        ? `${pair.text} on ${pair.over}`
        : `${pair.text} on ${pair.mix * 100}% ${pair.on} over ${pair.over}`;
}

/** How an indicator names itself in a report. */
function describeIndicator(entry: Indicator): string {
    const ink =
        entry.alpha === undefined
            ? entry.ink
            : `${entry.alpha * 100}% ${entry.ink} over ${entry.over}`;
    return `${ink} against ${entry.against}`;
}

/** Whether the contract's `modes` say a pairing is drawn in this mode, and what it restates. */
function effective<T extends Pair | Indicator>(entry: T, mode: ThemeMode): T | null {
    const override = entry.modes?.[mode];
    // `null` says the pairing is not drawn in this mode, and measuring it there would report a
    // figure for something no screen shows.
    if (override === null) {
        return null;
    }
    return { ...entry, ...(override ?? {}) };
}

/**
 * Measure `css` as the theme `options.theme` against this package's contract.
 *
 * @param css the stylesheet's text, e.g. `readFileSync('src/theme.css', 'utf8')`
 */
export function checkTheme(css: string, options: { theme: string }): ThemeReport {
    const { theme } = options;
    const report: ThemeReport = {
        theme,
        missingRoles: [],
        partialOptionalRoles: [],
        missingSelectors: [],
        readings: [],
        unreadable: [],
        ok: true,
    };

    // Which optional roles the sheet binds under which selector, read before any measuring:
    // binding one anywhere obliges every selector the theme declares to bind them all.
    const boundOptional = new Map<string, Set<string>>();
    for (const { selector: selectorOf } of SELECTORS) {
        const selector = selectorOf(theme);
        try {
            const raw = rawDeclarations(css, selector);
            if (Object.keys(raw).length > 0) {
                boundOptional.set(
                    selector,
                    new Set(
                        contract.optionalRoles
                            .map((role) => role.token)
                            .filter((token) => raw[token] !== undefined),
                    ),
                );
            }
        } catch {
            // The measuring loop below reports an unreadable stylesheet.
        }
    }
    const bindsOptional = [...boundOptional.values()].some((bound) => bound.size > 0);

    for (const { mode, selector: selectorOf } of SELECTORS) {
        const selector = selectorOf(theme);
        let raw: Record<string, string>;
        try {
            raw = rawDeclarations(css, selector);
        } catch (error) {
            report.unreadable.push({
                kind: 'stylesheet',
                label: 'the stylesheet',
                mode,
                selector,
                reason: messageOf(error),
                enforced: true,
            });
            continue;
        }
        if (Object.keys(raw).length === 0) {
            report.missingSelectors.push(selector);
            continue;
        }

        // Every role is resolved here, whether or not an entry reads it: 27 of the contract's
        // roles are read by none, and a `var()` that points nowhere draws nothing all the same.
        // A role that is missing or cannot be resolved blocks the measurements that need it;
        // those are folded into the role's own entry instead of being listed one by one.
        const resolved = new Map<string, string>();
        const blockers = new Map<string, Blocked[]>();
        for (const role of contract.roles) {
            if (!role.modes.includes(mode)) {
                continue;
            }
            const blocks: Blocked[] = [];
            if (raw[role.token] === undefined) {
                report.missingRoles.push({ role: role.token, mode, selector, blocks });
                blockers.set(role.token, blocks);
                continue;
            }
            try {
                resolved.set(role.token, resolveDeclaration(raw, role.token, selector));
            } catch (error) {
                report.unreadable.push({
                    kind: 'role',
                    label: role.token,
                    mode,
                    selector,
                    reason: messageOf(error),
                    enforced: true,
                    blocks,
                });
                blockers.set(role.token, blocks);
            }
        }
        // An optional role is resolved where the rule binds it and otherwise read through its
        // fallback, so an entry naming it measures what the alias draws under this selector.
        const fallbacks = new Map<string, string>();
        for (const role of contract.optionalRoles) {
            if (raw[role.token] === undefined) {
                fallbacks.set(role.token, role.fallback);
                if (bindsOptional) {
                    report.partialOptionalRoles.push({ token: role.token, selector });
                }
                continue;
            }
            const blocks: Blocked[] = [];
            try {
                resolved.set(role.token, resolveDeclaration(raw, role.token, selector));
            } catch (error) {
                report.unreadable.push({
                    kind: 'role',
                    label: role.token,
                    mode,
                    selector,
                    reason: messageOf(error),
                    enforced: true,
                    blocks,
                });
                blockers.set(role.token, blocks);
            }
        }
        const read = (token: string): string => {
            const value = resolved.get(token);
            if (value !== undefined) {
                return value;
            }
            if (blockers.has(token)) {
                throw new BlockedBy(token);
            }
            const fallback = fallbacks.get(token);
            if (fallback !== undefined) {
                return read(fallback);
            }
            // Not a role of the contract at all: resolve it as it stands.
            return resolveDeclaration(raw, token, selector);
        };

        /** One measurement, in its own try: a single unreadable value is one named entry. */
        const take = (
            m: {
                kind: ReadingKind;
                label: string;
                floor: number;
                enforced: boolean;
                recorded?: [number, number];
            },
            measure: () => number,
        ): void => {
            try {
                const value = measure();
                report.readings.push({
                    ...m,
                    mode,
                    selector,
                    value,
                    passes: value >= m.floor,
                });
            } catch (error) {
                if (error instanceof BlockedBy) {
                    blockers.get(error.token)?.push({ kind: m.kind, label: m.label });
                    return;
                }
                report.unreadable.push({
                    kind: m.kind,
                    label: m.label,
                    mode,
                    selector,
                    reason: messageOf(error),
                    enforced: m.enforced,
                });
            }
        };

        for (const entry of contract.pairs) {
            const pair = effective(entry, mode);
            if (pair === null) {
                continue;
            }
            take(
                {
                    kind: 'pair',
                    label: describePair(pair),
                    floor: pair.min,
                    enforced: entry.enforced !== false,
                    recorded: entry.recorded,
                },
                // With no `mix` the share is zero and `over` stands as it is.
                () =>
                    contrastRatio(
                        read(pair.text),
                        wash(read(pair.on), read(pair.over), pair.mix ?? 0),
                    ),
            );
        }

        for (const entry of contract.indicators) {
            const indicator = effective(entry, mode);
            if (indicator === null) {
                continue;
            }
            take(
                {
                    kind: 'indicator',
                    label: describeIndicator(indicator),
                    floor: indicator.min,
                    enforced: entry.enforced !== false,
                    recorded: entry.recorded,
                },
                // The ink and the ground come apart for an indicator: a translucent edge
                // composites over what is behind the element and is read against what it
                // has to be told apart from. `wash(ink, ground, 1)` is the identity for an
                // opaque ink and spends a role's own declared alpha on the ground.
                () =>
                    contrastRatio(
                        wash(
                            read(indicator.ink),
                            read(indicator.over ?? indicator.against),
                            indicator.alpha ?? 1,
                        ),
                        read(indicator.against),
                    ),
            );
        }

        // `series` and `syntax` are read under their own kind; a named set under `set`, its
        // name in front of every label.
        const sets: { kind: ReadingKind; prefix: string; set: NamedSet | SetEntry }[] = [
            { kind: 'series', prefix: '', set: contract.series },
            { kind: 'syntax', prefix: '', set: contract.syntax },
            ...contract.sets.map((set) => ({ kind: 'set' as const, prefix: `${set.name}: `, set })),
        ];
        for (const { kind, prefix, set } of sets) {
            const namesOptional = set.tokens.some((token) =>
                contract.optionalRoles.some((role) => role.token === token),
            );
            const apartEnforced =
                !('enforced' in set) || set.enforced !== false || (namesOptional && bindsOptional);
            const recorded = 'recorded' in set ? set.recorded : undefined;
            for (const token of set.tokens) {
                take(
                    {
                        kind,
                        label: `${prefix}${token} against ${set.against}`,
                        floor: set.minAgainst,
                        enforced: true,
                    },
                    () => contrastRatio(read(token), read(set.against)),
                );
            }
            for (const [index, first] of set.tokens.entries()) {
                for (const second of set.tokens.slice(index + 1)) {
                    for (const vision of set.visions) {
                        take(
                            {
                                kind,
                                label: `${prefix}${first} and ${second} under ${vision}`,
                                floor: set.minDistance,
                                enforced: apartEnforced,
                                ...(apartEnforced ? {} : { recorded }),
                            },
                            () => perceptualDistance(read(first), read(second), vision),
                        );
                    }
                }
            }
        }
    }

    report.ok =
        report.missingRoles.length === 0 &&
        report.partialOptionalRoles.length === 0 &&
        report.missingSelectors.length === 0 &&
        report.readings.every((reading) => !reading.enforced || reading.passes) &&
        report.unreadable.every((entry) => !entry.enforced);
    return report;
}

/** A report as plain text, with the roles, the selectors and the figures. */
/**
 * A distance reading: a series, syntax or set reading whose floor is a ΔEok, under 1. The report
 * prints its value and floor to three decimals, because two would print a failing 0.088 as its
 * own floor of 0.09; a contrast ratio keeps two decimals and its floor as written.
 */
function isDistance(reading: { kind: string; floor: number }): boolean {
    return (
        (reading.kind === 'series' || reading.kind === 'syntax' || reading.kind === 'set') &&
        reading.floor < 1
    );
}

export function formatThemeReport(report: ThemeReport): string {
    const lines: string[] = [];
    const failing = report.readings.filter((reading) => reading.enforced && !reading.passes);
    const recorded = report.readings.filter((reading) => !reading.enforced && !reading.passes);
    lines.push(
        `Theme "${report.theme}": ${report.ok ? 'ok' : 'NOT ok'} ` +
            `(${report.readings.length} readings, ${failing.length} enforced below their floor, ` +
            `${report.unreadable.length} unreadable)`,
    );
    const blocking = (blocks: Blocked[] | undefined): string =>
        blocks !== undefined && blocks.length > 0 ? `; blocks ${blocks.length} measurements` : '';
    if (report.missingSelectors.length === SELECTORS.length) {
        lines.push(
            '',
            `No rule for theme "${report.theme}" found. Looked for these three selectors ` +
                '(quote style, the class in front of the attribute and @layer wrapping are accepted):',
        );
        for (const selector of report.missingSelectors) {
            lines.push(`  ${selector}`);
        }
    } else if (report.missingSelectors.length > 0) {
        lines.push('', 'Selectors the stylesheet declares nothing under:');
        for (const selector of report.missingSelectors) {
            lines.push(`  ${selector}`);
        }
    }
    if (report.missingRoles.length > 0) {
        lines.push('', 'Roles not declared:');
        for (const { role, mode, selector, blocks } of report.missingRoles) {
            lines.push(`  ${role} (${mode}) under ${selector}${blocking(blocks)}`);
        }
    }
    if (report.partialOptionalRoles.length > 0) {
        lines.push(
            '',
            'Optional roles bound in part (a theme that binds one binds all of them, under every selector):',
        );
        for (const { token, selector } of report.partialOptionalRoles) {
            lines.push(`  ${token} not declared under ${selector}`);
        }
    }
    if (failing.length > 0) {
        lines.push('', 'Enforced readings below their floor:');
        for (const reading of failing) {
            const distance = isDistance(reading);
            const value = reading.value.toFixed(distance ? 3 : 2);
            const floor = distance ? reading.floor.toFixed(3) : String(reading.floor);
            lines.push(
                `  ${reading.label}: ${value} < ${floor} (${reading.mode}, ${reading.selector})`,
            );
        }
    }
    if (report.unreadable.length > 0) {
        lines.push('', 'Values the check could not read:');
        for (const entry of report.unreadable) {
            lines.push(
                `  ${entry.label} (${entry.mode}, ${entry.selector})` +
                    `${entry.enforced ? '' : ' [not enforced]'}: ${entry.reason}` +
                    blocking(entry.blocks),
            );
        }
    }
    if (recorded.length > 0) {
        // A count and not a list: the shipped palettes sit under these floors on purpose, and a
        // theme of one's own usually does too. The figures are in `report.readings`.
        lines.push(
            '',
            `${recorded.length} readings of entries the contract records instead of enforcing ` +
                'are under their floor; they do not fail the check (see report.readings).',
        );
    }
    return lines.join('\n');
}
