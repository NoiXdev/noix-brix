/**
 * An accent from one colour: the primary family, the ring, the brand rungs, the sidebar primary
 * and the accent base and tint, derived at run time from a single colour an application is
 * given, with a report of what each derived role reads against the theme's grounds.
 *
 * The colour itself is `--primary` in both modes and is never moved. The roles that carry text
 * or mark focus on a ground (`--primary-on-wash`, `--ring`) are the colour moved in OKLCH
 * lightness only, hue kept, until they reach their floor; chroma is given up only where the
 * moved colour would leave sRGB, and only as far as the gamut needs. Everything returned is a
 * `#rrggbb` hex value that `./contrast` reads.
 *
 * `accentRoles` and `accentCss` are pure: no document, no stylesheet, no state. Built on
 * `./contrast` and `./perceptual`, so the figures they report are the ones the theme gate would
 * compute for the same values. `applyAccent` and `clearAccent` write the result onto an element as
 * one generated attribute and one stylesheet on the element's root, never inline; without a
 * document they do nothing.
 */

import { contrastRatio, formatHex, parseColor, wash } from './contrast';
import contractJson from './contract.json';
import { oklabOf } from './perceptual';
import { accentGrounds } from './accentGrounds';
import { splitTopLevel } from './css';
import {
    contractIndicators,
    contractPairs,
    describeIndicatorInk,
    describePairGround,
    effective,
    indicatorRatio,
    indicatorTokens,
    pairRatio,
    pairTokens,
} from './readings';

export { accentGrounds };

export type AccentMode = 'light' | 'dark';

export interface AccentGrounds {
    background: string;
    card: string;
    popover: string;
    /** Any other role of the theme, by token name, for the contract entries that name one. */
    roles?: Record<string, string>;
}

export interface AccentRoleReport {
    token: string;
    value: string;
    /** On `--primary-on-wash` and `--ring`: the value differs from the colour (moved in lightness,
     *  and in chroma where the gamut needed it). On a brand rung: its chroma was reduced into sRGB
     *  (a rung is always at a lightness of its own, so moving it is not an adjustment). */
    adjusted: boolean;
    readings: { against: string; ratio: number; min: number; passes: boolean }[];
}

export interface AccentEntryReport {
    kind: 'pair' | 'indicator';
    /** The entry's place in contract.json, from 0. */
    index: number;
    ink: string;
    ground: string;
    site?: string;
    min: number;
    /** `null`: the entry names a role the grounds do not give. */
    ratio: number | null;
    passes: boolean | null;
    /** False for an entry the contract records instead of enforcing: it is measured and
     *  reported, and its `passes` does not count toward `ok`. */
    enforced: boolean;
}

export interface AccentReport {
    mode: AccentMode;
    roles: AccentRoleReport[];
    entries: AccentEntryReport[];
    /** Every role reading passes, and no enforced entry fails. An unenforced entry (one the
     *  contract records instead of enforcing) and an unmeasured one (`ratio: null`) never make
     *  it false. */
    ok: boolean;
}

/** The text floor, WCAG 1.4.3, and the non-text floor, WCAG 1.4.11. */
const TEXT_FLOOR = 4.5;
const INDICATOR_FLOOR = 3;

/** The share of the colour in the wash the on-wash ink is read on, and in the tint. */
const WASH_SHARE = 0.1;

/** The lightness step of the floor search: no coarser than the brief's 0.005. */
const LIGHTNESS_STEP = 0.005;

/** How finely the gamut search narrows chroma; far below what an 8-bit channel can show. */
const CHROMA_PRECISION = 1e-5;

interface Lch {
    L: number;
    C: number;
    h: number;
}

/** A ground, with the label a reading names it by. */
interface Ground {
    label: string;
    value: string;
}

/**
 * The derived roles for `colour` in one mode, over the theme's grounds in that mode, and a
 * report of every reading taken. Throws on a colour `parseColor` cannot read, on a translucent
 * colour, on a missing or unreadable ground, and on a value in `roles` that a contract entry
 * reads and the colour maths refuses (a translucent ground, a function it does not read); the
 * message names the entry. A role no ground gives leaves its entries unmeasured instead.
 *
 * The grounds are read as given, not rounded: the theme gate reads a theme's values as written
 * (`oklch()` included), and the report measures what the gate measures. Only the returned roles
 * are written as hex.
 */
export function accentRoles(
    colour: string,
    options: { mode: AccentMode } & AccentGrounds,
): { roles: Record<string, string>; report: AccentReport } {
    const { mode } = options;
    if (mode !== 'light' && mode !== 'dark') {
        throw new Error(`an accent is derived for "light" or "dark", not "${String(mode)}"`);
    }
    const primary = opaqueHex(colour, 'the accent colour');
    const background = groundValue(options, 'background');
    const card = groundValue(options, 'card');
    const popover = groundValue(options, 'popover');
    const lch = lchOf(primary);

    const reports: AccentRoleReport[] = [];
    const roles: Record<string, string> = {};
    const put = (
        token: string,
        value: string,
        adjusted: boolean,
        readings: AccentRoleReport['readings'] = [],
    ): void => {
        roles[token] = value;
        reports.push({ token, value, adjusted, readings });
    };

    put('--primary', primary, false);

    // Black or white, whichever reads higher on the colour.
    const foreground =
        contrastRatio('#000000', primary) >= contrastRatio('#ffffff', primary)
            ? '#000000'
            : '#ffffff';
    const foregroundReadings = [reading('--primary', foreground, primary, TEXT_FLOOR)];
    put('--primary-foreground', foreground, false, foregroundReadings);

    const washes: Ground[] = [
        {
            label: `--primary ${WASH_SHARE * 100}% over --background`,
            value: wash(primary, background, WASH_SHARE),
        },
        {
            label: `--primary ${WASH_SHARE * 100}% over --card`,
            value: wash(primary, card, WASH_SHARE),
        },
        {
            label: `--primary ${WASH_SHARE * 100}% over --popover`,
            value: wash(primary, popover, WASH_SHARE),
        },
    ];
    const onWash = reach(primary, lch, mode, washes, TEXT_FLOOR, '--primary-on-wash');
    put(
        '--primary-on-wash',
        onWash,
        onWash !== primary,
        washes.map((ground) => reading(ground.label, onWash, ground.value, TEXT_FLOOR)),
    );

    const ringGrounds: Ground[] = [
        { label: '--background', value: background },
        { label: '--card', value: card },
    ];
    const ring = reach(primary, lch, mode, ringGrounds, INDICATOR_FLOOR, '--ring');
    put(
        '--ring',
        ring,
        ring !== primary,
        ringGrounds.map((ground) => reading(ground.label, ring, ground.value, INDICATOR_FLOOR)),
    );

    put('--accent-base', primary, false);
    put('--accent-tint', wash(primary, background, WASH_SHARE), false);
    put('--sidebar-primary', primary, false);
    put('--sidebar-primary-foreground', foreground, false, foregroundReadings);

    // The rungs carry no reading: components put no text on a rung. The factors are graphite's
    // own rungs measured against its brand (0.79 and 0.63; its light rung at 0.70). The light
    // rung never falls below the colour: the 0.9 cap alone would darken a colour lighter than it.
    put('--brand', primary, false);
    for (const [token, lightness] of [
        ['--brand-light', Math.max(lch.L, Math.min(0.9, Math.max(lch.L + 0.2, 0.7)))],
        ['--brand-dark', 0.8 * lch.L],
        ['--brand-deep', 0.63 * lch.L],
    ] as const) {
        const rung = inGamut({ L: lightness, C: lch.C, h: lch.h });
        put(token, rung.hex, rung.reduced);
    }

    const surfaces: Record<string, string> = {
        '--background': background,
        '--card': card,
        '--popover': popover,
    };
    const entries = contractEntries(mode, roles, surfaces, options.roles ?? {});

    const ok =
        reports.every((role) => role.readings.every((each) => each.passes)) &&
        entries.every((entry) => !entry.enforced || entry.passes !== false);
    return { roles, report: { mode, roles: reports, entries, ok } };
}

/** The grounds of both modes, as `accentGrounds` gives them for a shipped theme. */
export interface AccentThemeGrounds {
    light: AccentGrounds;
    dark: AccentGrounds;
}

/**
 * The derived accent as a stylesheet of exactly two rules: the light set under `selector`, and
 * the dark set under both dark preludes (`.dark <selector>` and `<selector>.dark`). Each rule
 * restates all twelve derived roles, because a `var()` inside a custom property is resolved
 * where it is declared and a role left out would keep a value derived from another colour.
 * `selector` is one compound or complex selector, not a list; a top-level comma, a `{` or a `}`
 * throws and names it. Throws as `accentRoles` does.
 */
export function accentCss(
    colour: string,
    options: { selector: string; grounds: AccentThemeGrounds },
): string {
    const { selector, grounds } = options;
    // The selector is written into the text twice and once with a class after it: a list would
    // give its later parts the dark values in light, and a brace would write rules of its own.
    if (
        typeof selector !== 'string' ||
        selector.trim() === '' ||
        /[{}]/.test(selector) ||
        splitTopLevel(selector).length !== 1
    ) {
        throw new Error(
            `accentCss: "${String(selector)}" is not one selector: give one compound or complex ` +
                'selector, not a list, and no braces',
        );
    }
    const light = accentRoles(colour, { mode: 'light', ...grounds.light }).roles;
    const dark = accentRoles(colour, { mode: 'dark', ...grounds.dark }).roles;
    return (
        `${selector} {\n${declarations(light)}}\n` +
        `.dark ${selector},\n${selector}.dark {\n${declarations(dark)}}\n`
    );
}

function declarations(roles: Record<string, string>): string {
    return Object.entries(roles)
        .map(([token, value]) => `    ${token}: ${value};\n`)
        .join('');
}

/** The attribute `applyAccent` writes; its value is this module copy's own part and a counter. */
const ATTRIBUTE = 'data-brix-accent-runtime';

/**
 * A random part of every value this copy of the module writes. Two copies of the module on one
 * page (two versions resolved side by side), or markup that already carries the attribute, each
 * count from 1: with the counter alone, one copy's rules would match the other copy's element.
 */
const INSTANCE = Math.random().toString(36).slice(2, 10).padEnd(8, '0');

/** Where an element's accent sheet is: adopted on a root, or a `<style>` in it. */
interface Applied {
    root: Document | ShadowRoot;
    sheet: CSSStyleSheet | HTMLStyleElement;
}

const applied = new WeakMap<Element, Applied>();
const counters = new WeakMap<Element, string>();
let lastCounter = 0;

/**
 * Derive an accent from `colour` and apply it to `element`, in both modes, as one stylesheet on
 * the element's root node: its document, or the shadow root it is in. The grounds are the shipped
 * theme's named by the nearest `data-brix-theme` at or above the element, unless `grounds` is
 * given; a theme this package does not ship, or none, throws and names it, and nothing is
 * written. The lookup crosses a shadow root to its host, but only to pick the grounds.
 *
 * The element gets `data-brix-accent-runtime="<instance>-<n>"`, kept for that element, where
 * `<instance>` is random per copy of this module, and the rules name that attribute three times:
 * the light rule's specificity is (0,3,0) and the dark rules' (0,4,0), above the theme's own
 * rules and a named accent set's on the same element. Applying again replaces the element's
 * sheet; the page's own adopted sheets are kept. Where constructed stylesheets cannot be adopted,
 * one `<style>` is appended instead (to the document's head, or to the shadow root itself).
 *
 * In a shadow root the dark rules see only what is inside that root, exactly as the theme's own
 * rules do: a `.dark` on the page outside it does not reach them, so put the mode class inside the
 * root, on the element or above it (the wrapper ADR 0032 describes).
 *
 * Call `clearAccent` when the element goes away: its sheet stays on the root until then. An
 * element moved to another root keeps its sheet in the old one until it is applied again.
 *
 * Returns both modes' reports, or `undefined` without a document.
 */
export function applyAccent(
    element: Element,
    colour: string,
    options: { grounds?: AccentThemeGrounds } = {},
): { light: AccentReport; dark: AccentReport } | undefined {
    const owner = documentOf(element);
    if (owner === undefined) {
        return undefined;
    }
    let grounds = options.grounds;
    if (grounds === undefined) {
        const theme = themeOf(element);
        if (theme === null) {
            throw new Error(
                'applyAccent: no data-brix-theme at or above the element, and no grounds were ' +
                    'given to measure the accent against',
            );
        }
        grounds = accentGrounds(theme);
        if (grounds === undefined) {
            throw new Error(
                `applyAccent: the theme "${theme}" is not one this package ships, so its grounds ` +
                    'are not known: pass them as options.grounds',
            );
        }
    }
    const light = accentRoles(colour, { mode: 'light', ...grounds.light }).report;
    const dark = accentRoles(colour, { mode: 'dark', ...grounds.dark }).report;

    const value = counters.get(element) ?? `${INSTANCE}-${++lastCounter}`;
    counters.set(element, value);
    const attribute = `[${ATTRIBUTE}='${value}']`;
    const css = accentCss(colour, { selector: attribute.repeat(3), grounds });

    // Everything that can throw has run: from here on the element is written.
    remove(element);
    const root = rootOf(element, owner);
    applied.set(element, { root, sheet: attach(root, owner, css) });
    element.setAttribute(ATTRIBUTE, value);
    return { light, dark };
}

/**
 * Remove the accent `applyAccent` gave `element`: its attribute and its stylesheet. Silent on an
 * element that has none, and without a document.
 */
export function clearAccent(element: Element): void {
    if (documentOf(element) === undefined) {
        return;
    }
    remove(element);
    element.removeAttribute(ATTRIBUTE);
}

/** The element's own document, or the global one, or none. */
function documentOf(element: Element): Document | undefined {
    const owner = (element as Partial<Element> | null)?.ownerDocument;
    if (owner) {
        return owner;
    }
    return typeof document === 'undefined' ? undefined : document;
}

function remove(element: Element): void {
    const record = applied.get(element);
    if (record === undefined) {
        return;
    }
    applied.delete(element);
    const { root, sheet } = record;
    if ('replaceSync' in sheet) {
        root.adoptedStyleSheets = root.adoptedStyleSheets.filter((each) => each !== sheet);
    } else {
        sheet.remove();
    }
}

function attach(
    root: Document | ShadowRoot,
    owner: Document,
    css: string,
): CSSStyleSheet | HTMLStyleElement {
    // A constructed sheet is adopted only by its own document, so it is built with that
    // document's window's constructor.
    const Sheet = owner.defaultView?.CSSStyleSheet;
    if (
        typeof Sheet === 'function' &&
        typeof Sheet.prototype.replaceSync === 'function' &&
        Array.isArray((root as { adoptedStyleSheets?: unknown }).adoptedStyleSheets)
    ) {
        const sheet = new Sheet();
        sheet.replaceSync(css);
        root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
        return sheet;
    }
    const style = owner.createElement('style');
    style.textContent = css;
    (isShadowRoot(root) ? root : (root.head ?? root.documentElement)).append(style);
    return style;
}

/** A shadow root, told by its node type and its host, so no global constructor is named. */
function isShadowRoot(node: Node): node is ShadowRoot {
    return node.nodeType === 11 && 'host' in node;
}

function rootOf(element: Element, owner: Document): Document | ShadowRoot {
    const root = element.getRootNode();
    return isShadowRoot(root) ? root : owner;
}

/** The nearest `data-brix-theme` at or above the element, crossing into a shadow root's host. */
function themeOf(element: Element): string | null {
    let node: Element | null = element;
    while (node !== null) {
        const found: Element | null = node.closest('[data-brix-theme]');
        if (found !== null) {
            return found.getAttribute('data-brix-theme');
        }
        const root = node.getRootNode();
        node = isShadowRoot(root) ? root.host : null;
    }
    return null;
}

/** The optional roles, and the role each reads as where it is not bound. */
const OPTIONAL_FALLBACKS = new Map(
    (
        contractJson as unknown as { optionalRoles: { token: string; fallback: string }[] }
    ).optionalRoles.map((role) => [role.token, role.fallback]),
);

/** Thrown by a read of a role neither the derived set nor the grounds give. */
class NotGiven extends Error {
    constructor(readonly token: string) {
        super(`${token} is not given`);
    }
}

/**
 * Every `pairs` and `indicators` entry drawn in `mode` with a role that resolves to a derived
 * role (named, or an optional role the grounds leave unbound, through its fallback), measured
 * through the theme check's own readings. A role resolves from the derived set, then from the
 * three surfaces, then from the theme's other roles, and an optional role the theme does not give
 * reads as its fallback, as `var(--info, var(--primary))` draws. An entry that needs a role none
 * of them gives is reported unmeasured. A given role the colour maths refuses (a translucent
 * ground, an unknown function) throws, naming the entry.
 */
function contractEntries(
    mode: AccentMode,
    derived: Record<string, string>,
    surfaces: Record<string, string>,
    others: Record<string, string>,
): AccentEntryReport[] {
    const read = (token: string): string => {
        const value = derived[token] ?? surfaces[token] ?? others[token];
        if (value !== undefined) {
            return value;
        }
        const fallback = OPTIONAL_FALLBACKS.get(token);
        if (fallback !== undefined) {
            return read(fallback);
        }
        throw new NotGiven(token);
    };
    // An entry is the accent's when one of its roles RESOLVES to a derived role: named outright,
    // or an optional role the grounds do not bind, read through its fallback.
    const resolvesToDerived = (token: string): boolean => {
        if (Object.hasOwn(derived, token)) {
            return true;
        }
        if (Object.hasOwn(surfaces, token) || Object.hasOwn(others, token)) {
            return false;
        }
        const fallback = OPTIONAL_FALLBACKS.get(token);
        return fallback !== undefined && resolvesToDerived(fallback);
    };
    const namesDerived = (tokens: string[]): boolean => tokens.some(resolvesToDerived);
    const measure = (label: string, figure: () => number): number | null => {
        try {
            return figure();
        } catch (error) {
            if (error instanceof NotGiven) {
                return null;
            }
            const reason = error instanceof Error ? error.message : String(error);
            throw new Error(`the contract entry ${label} cannot be measured: ${reason}`);
        }
    };
    const out: AccentEntryReport[] = [];
    const push = (
        kind: AccentEntryReport['kind'],
        index: number,
        entry: { min: number; site?: string; enforced?: boolean },
        ink: string,
        ground: string,
        ratio: number | null,
    ): void => {
        out.push({
            kind,
            index,
            ink,
            ground,
            ...(entry.site === undefined ? {} : { site: entry.site }),
            min: entry.min,
            ratio,
            passes: ratio === null ? null : ratio >= entry.min,
            enforced: entry.enforced !== false,
        });
    };
    contractPairs.forEach((source, index) => {
        const pair = effective(source, mode);
        if (pair === null || !namesDerived(pairTokens(pair))) {
            return;
        }
        const ground = describePairGround(pair);
        const ratio = measure(`${pair.text} on ${ground}`, () => pairRatio(pair, read));
        push('pair', index, pair, pair.text, ground, ratio);
    });
    contractIndicators.forEach((source, index) => {
        const indicator = effective(source, mode);
        if (indicator === null || !namesDerived(indicatorTokens(indicator))) {
            return;
        }
        const ink = describeIndicatorInk(indicator);
        const ratio = measure(`${ink} against ${indicator.against}`, () =>
            indicatorRatio(indicator, read),
        );
        push('indicator', index, indicator, ink, indicator.against, ratio);
    });
    return out;
}

function reading(
    against: string,
    ink: string,
    ground: string,
    min: number,
): AccentRoleReport['readings'][number] {
    const ratio = contrastRatio(ink, ground);
    return { against, ratio, min, passes: ratio >= min };
}

/**
 * The colour moved in lightness until it reads `floor` against every ground: unmoved if it
 * already does; otherwise darker in light and lighter in dark, then the other way if the first
 * direction reaches its end without the floor. The first lightness that clears is taken.
 */
function reach(
    primary: string,
    lch: Lch,
    mode: AccentMode,
    grounds: Ground[],
    floor: number,
    token: string,
): string {
    const clears = (value: string): boolean =>
        grounds.every((ground) => contrastRatio(value, ground.value) >= floor);
    if (clears(primary)) {
        return primary;
    }
    const first = mode === 'light' ? -1 : 1;
    for (const direction of [first, -first]) {
        const end = direction < 0 ? 0 : 1;
        const steps = Math.ceil(Math.abs(end - lch.L) / LIGHTNESS_STEP);
        for (let step = 1; step <= steps; step++) {
            const lightness = step === steps ? end : lch.L + direction * step * LIGHTNESS_STEP;
            const moved = inGamut({ L: lightness, C: lch.C, h: lch.h }).hex;
            if (clears(moved)) {
                return moved;
            }
        }
    }
    // Unreachable for opaque grounds, and kept as a guard: each direction ends at L 0 or 1, where
    // chroma has collapsed to black or white, and the higher of black and white reads at least
    // 4.58:1 on any opaque colour, above both floors. Only a ground this module refuses could
    // get here.
    throw new Error(
        `${token}: no lightness between black and white reads ${floor}:1 against ` +
            `${grounds.map((ground) => ground.label).join(', ')} for ${primary}`,
    );
}

/**
 * The colour at this lightness and hue, with the smallest chroma reduction that brings it
 * inside sRGB, as hex. `parseColor` refusing an `oklch()` value is the gamut test.
 */
function inGamut(lch: Lch): { hex: string; reduced: boolean } {
    const L = Math.min(1, Math.max(0, lch.L));
    const fits = (chroma: number): string | null => {
        try {
            return formatHex(parseColor(`oklch(${L} ${chroma} ${lch.h})`));
        } catch {
            return null;
        }
    };
    const whole = fits(lch.C);
    if (whole !== null) {
        return { hex: whole, reduced: false };
    }
    let low = 0;
    let high = lch.C;
    while (high - low > CHROMA_PRECISION) {
        const middle = (low + high) / 2;
        if (fits(middle) === null) {
            high = middle;
        } else {
            low = middle;
        }
    }
    return { hex: fits(low)!, reduced: true };
}

function lchOf(value: string): Lch {
    const { L, a, b } = oklabOf(value);
    const C = Math.hypot(a, b);
    const h = C < 1e-9 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
    return { L, C, h };
}

function opaqueHex(value: string, what: string): string {
    const color = parseColor(value);
    if (color.alpha !== 1) {
        throw new Error(
            `${what} "${value}" is translucent: an accent is derived from an opaque colour`,
        );
    }
    return formatHex(color);
}

/** A ground as given, once it is known to be a colour the maths reads and opaque. */
function groundValue(options: AccentGrounds, name: 'background' | 'card' | 'popover'): string {
    const value = options[name];
    if (typeof value !== 'string' || value.trim() === '') {
        throw new Error(`an accent needs the theme's --${name} as a ground, and none was given`);
    }
    const color = parseColor(value);
    if (color.alpha !== 1) {
        throw new Error(
            `the ground --${name} "${value}" is translucent: composite it over what is behind it first`,
        );
    }
    return value.trim();
}
