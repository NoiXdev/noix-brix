// @vitest-environment node
import { toast } from '@noix-dev/brix-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import { renderToString, type SSRContext } from 'vue/server-renderer';
import manifest from '../package.json';
import {
    DOORS_CLIENT_ONLY,
    DOORS_COVERED,
    NOT_A_DOOR,
    DOOR_FAMILIES,
    NOT_COVERED,
    OVERLAYS,
    OVERLAYS_NOT_COVERED,
    VARIANTS,
    barrelExamples,
    clientOnlyDoorExamples,
    coveredExamples,
    doorExamples,
    exampleApp,
    exampleFamilies,
    expectDoorOutcome,
} from './serverHarness';

/**
 * Every barrel family's usage example, and every covered door's (`DOORS_COVERED`), rendered to a
 * string where there is no DOM at all: no `document`, no `window`, no `HTMLElement`. A render that
 * throws, warns, depends on the request before it (two renders differ) or leaves a timer armed
 * fails. A family the suite cannot cover yet is named in `NOT_COVERED` with its reason; a
 * client-only door is recorded and held to the outcome `DOORS_CLIENT_ONLY` pins for this suite.
 */

interface Rendered {
    html: string;
    /** What the render teleported, by target. */
    teleports: Record<string, string>;
}

const text = (args: unknown[]): string =>
    args.map((arg) => (arg instanceof Error ? arg.message : String(arg))).join(' ');

async function render(component: Component): Promise<Rendered> {
    const context: SSRContext = {};
    const html = await renderToString(exampleApp(component), context);
    return { html, teleports: { ...context.teleports } };
}

/**
 * Renders the component twice, collecting every warning and error, and counts the timers the
 * renders armed.
 */
async function renderTwice(
    component: Component,
): Promise<{ first: Rendered; second: Rendered; messages: string[]; timers: number }> {
    vi.useFakeTimers();
    const messages: string[] = [];
    vi.spyOn(console, 'error').mockImplementation((...args) => void messages.push(text(args)));
    vi.spyOn(console, 'warn').mockImplementation((...args) => void messages.push(text(args)));
    const before = vi.getTimerCount();
    const first = await render(component);
    const second = await render(component);
    return { first, second, messages, timers: vi.getTimerCount() - before };
}

/** Expects two clean, equal renders, teleports included, and returns the first. */
async function expectClean(component: Component): Promise<Rendered> {
    expect(typeof document).toBe('undefined');
    expect(typeof window).toBe('undefined');
    const { first, second, messages, timers } = await renderTwice(component);
    expect(messages[0]).toBeUndefined();
    expect(second).toEqual(first);
    expect(timers).toBe(0);
    return first;
}

afterEach(() => {
    toast.clear();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('usage examples on a server', () => {
    for (const { family, load } of coveredExamples()) {
        const title = `${family} renders to a string without a warning`;
        if (family in NOT_COVERED) {
            it.skip(`${title} (not covered: ${NOT_COVERED[family]})`, () => {});
            continue;
        }
        it(title, async () => {
            await expectClean(await load());
        });
    }
});

describe('variants on a server', () => {
    for (const { name, load } of VARIANTS) {
        it(`${name} renders to a string without a warning`, async () => {
            await expectClean(await load());
        });
    }

    it('names its variants', () => {
        expect(VARIANTS.map(({ name }) => name)).toEqual([
            "an AvailabilityGrid's day columns with block-press",
            "an AvailabilityGrid's phone bars with block-press",
            "an AvailabilityGrid's labelled day columns on a 12-hour clock",
            "an AvailabilityGrid's labelled day columns without a language",
            "an AvailabilityGrid's labelled day columns without block-press",
            'a ResultWindowTrigger that is the square under a breakpoint',
        ]);
    });
});

describe('open overlays on a server', () => {
    for (const { name, content, onServer, load, prepare } of OVERLAYS) {
        const title = `${name} renders to a string without a warning`;
        if (name in OVERLAYS_NOT_COVERED) {
            it.skip(`${title} (not covered: ${OVERLAYS_NOT_COVERED[name]})`, () => {});
            continue;
        }
        it(title, async () => {
            const component = await load();
            await prepare?.();
            const { html, teleports } = await expectClean(component);
            const teleported = Object.values(teleports).join('');
            // What the server emits of the open overlay, pinned as a fact: either its content
            // in the teleport buffer and not in the markup, or nothing of it at all.
            expect(html).not.toContain(content);
            expect(teleported.includes(content)).toBe(onServer === 'teleported');
        });
    }
});

/**
 * What each client-only door's example does on a server, recorded and held to the node half of
 * its outcome in `DOORS_CLIENT_ONLY`, never to the barrel's strictness.
 */
export const doorRecord: Record<string, string> = {};

/** The node suite's record of one client-only door's example: `''` for a clean run. */
async function recordDoor(load: () => Promise<Component>): Promise<string> {
    let component: Component;
    try {
        component = await load();
    } catch (error) {
        return `does not import: ${text([error])}`;
    }
    try {
        const { first, second, messages, timers } = await renderTwice(component);
        const differ = JSON.stringify(first) !== JSON.stringify(second);
        return (
            messages[0] ?? (differ ? 'two renders differ' : timers > 0 ? `${timers} timers` : '')
        );
    } catch (error) {
        return `throws: ${text([error])}`;
    }
}

describe('client-only door families on a server (recorded)', () => {
    for (const { family, load } of clientOnlyDoorExamples()) {
        it(`${family} records what DOORS_CLIENT_ONLY pins for this suite`, async () => {
            doorRecord[family] = await recordDoor(load);
            expectDoorOutcome(family, 'node', doorRecord[family]);
        });
    }
});

describe('the server suite itself', () => {
    it('reads the door families from the exports map', () => {
        const doors = Object.keys(manifest.exports).filter(
            (subpath) => !['.', './styles.css', './package.json'].includes(subpath),
        );
        // Every door that is a directory's own entry takes its family.
        for (const subpath of doors) {
            const target = manifest.exports[subpath as keyof typeof manifest.exports];
            if (target.endsWith('/index.ts')) {
                expect(DOOR_FAMILIES.has(target.split('/')[3]!)).toBe(true);
            }
        }
        expect([...DOOR_FAMILIES].sort()).toEqual([
            'calendar-view',
            'chart',
            'code-editor',
            'date-picker',
            'date-range-picker',
            'date-time-picker',
            'gantt-chart',
            'image-crop-dialog',
            'image-upload',
            'location-map',
            'month-navigator',
            'point-map',
            'qr-code',
            'recurrence-field',
            'rich-editor',
            'rule-builder',
            'workflow-builder',
        ]);
        expect([...DOOR_FAMILIES].every((family) => exampleFamilies.includes(family))).toBe(true);
        // The barrel's examples and the doors' together are every example, once.
        const split = [...barrelExamples(), ...doorExamples()].map(({ family }) => family);
        expect(split.sort()).toEqual([...exampleFamilies]);
    });

    it('the not-covered list is exactly this', () => {
        const barrel = barrelExamples().map(({ family }) => family);
        expect(Object.keys(NOT_COVERED).filter((key) => !barrel.includes(key))).toEqual([]);
        expect(Object.keys(NOT_COVERED)).toEqual([]);
    });

    it('the overlays and those not covered are exactly these', () => {
        const names = OVERLAYS.map(({ name }) => name);
        expect(names).toEqual([
            'an open Dialog',
            'an open PopoverPanel',
            'a ToastHost after a toast raised on the server',
        ]);
        expect(
            OVERLAYS.every(({ family }) => barrelExamples().some((e) => e.family === family)),
        ).toBe(true);
        expect(Object.keys(OVERLAYS_NOT_COVERED).filter((key) => !names.includes(key))).toEqual([]);
        expect(Object.keys(OVERLAYS_NOT_COVERED)).toEqual([]);
    });

    it('the covered doors are exactly these, and every other door is client-only', () => {
        expect(DOORS_COVERED.filter((key) => !DOOR_FAMILIES.has(key))).toEqual([]);
        expect([...DOORS_COVERED]).toEqual([
            'calendar-view',
            'date-picker',
            'date-range-picker',
            'date-time-picker',
            'gantt-chart',
            'location-map',
            'month-navigator',
            'point-map',
            'qr-code',
            'recurrence-field',
            'rich-editor',
            'rule-builder',
            'workflow-builder',
        ]);
        expect(Object.keys(DOORS_CLIENT_ONLY)).toEqual([
            'chart',
            'chat-composer',
            'code-editor',
            'comment-composer',
            'image-crop-dialog',
            'image-upload',
        ]);
        // A door with an example pins an outcome for both suites, and one without pins none.
        const withExample = clientOnlyDoorExamples().map(({ family }) => family);
        for (const [door, { node, hydrate }] of Object.entries(DOORS_CLIENT_ONLY)) {
            const pinned = [node, hydrate].filter((outcome) => outcome !== undefined).length;
            expect([door, pinned]).toEqual([door, withExample.includes(door) ? 2 : 0]);
        }
        // A door clean in both suites is not client-only.
        const cleanInBoth = Object.entries(DOORS_CLIENT_ONLY)
            .filter(([, { node, hydrate }]) => node === 'clean' && hydrate === 'clean')
            .map(([door]) => `${door}: move it to DOORS_COVERED`);
        expect(cleanInBoth).toEqual([]);
        // The subpaths that are no family's door, pinned by name.
        expect([...NOT_A_DOOR]).toEqual(['.', './styles.css', './package.json', './icons']);
        // Every door of the exports map, by its subpath, is in exactly one of the two.
        const doors = Object.keys(manifest.exports)
            .filter((subpath) => !NOT_A_DOOR.has(subpath))
            .map((subpath) => subpath.slice(2));
        expect([...DOORS_COVERED, ...Object.keys(DOORS_CLIENT_ONLY)].sort()).toEqual(doors.sort());
    });
});
