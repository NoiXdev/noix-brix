// @vitest-environment node
import { toast } from '@noix-dev/brix-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type Component } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Button, Dialog, PopoverPanel, ToastHost } from '../src';
import manifest from '../package.json';
import {
    DOORS_COVERED,
    DOOR_FAMILIES,
    NOT_COVERED,
    barrelExamples,
    doorExamples,
    exampleApp,
    exampleFamilies,
} from './serverHarness';

/**
 * Every barrel family's usage example, rendered to a string where there is no DOM at all: no
 * `document`, no `window`, no `HTMLElement`. A render that throws, warns, depends on the request
 * before it (two renders differ) or leaves a timer armed fails. A family the suite cannot cover
 * yet is named in `NOT_COVERED` with its reason; a door family is only recorded.
 */

interface Rendered {
    html: string;
    messages: string[];
    timers: number;
}

const text = (args: unknown[]): string =>
    args.map((arg) => (arg instanceof Error ? arg.message : String(arg))).join(' ');

/** Renders the component twice, collecting every warning and error, and counts the timers. */
async function renderTwice(component: Component): Promise<Rendered & { second: string }> {
    vi.useFakeTimers();
    const messages: string[] = [];
    vi.spyOn(console, 'error').mockImplementation((...args) => void messages.push(text(args)));
    vi.spyOn(console, 'warn').mockImplementation((...args) => void messages.push(text(args)));
    const before = vi.getTimerCount();
    const html = await renderToString(exampleApp(component));
    const second = await renderToString(exampleApp(component));
    return { html, second, messages, timers: vi.getTimerCount() - before };
}

async function expectClean(load: () => Promise<Component>): Promise<void> {
    expect(typeof document).toBe('undefined');
    expect(typeof window).toBe('undefined');
    const { html, second, messages, timers } = await renderTwice(await load());
    expect(messages[0]).toBeUndefined();
    expect(second).toBe(html);
    expect(timers).toBe(0);
}

afterEach(() => {
    toast.clear();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('usage examples on a server', () => {
    for (const { family, load } of barrelExamples()) {
        const title = `${family} renders to a string without a warning`;
        if (family in NOT_COVERED) {
            it.skip(`${title} (not covered: ${NOT_COVERED[family]})`, () => {});
            continue;
        }
        it(title, () => expectClean(load));
    }
});

/** The overlays an example draws shut, drawn open on the first render. */
const overlays: { family: string; title: string; component: Component }[] = [
    {
        family: 'dialog',
        title: 'an open Dialog',
        component: defineComponent(
            () => () => h(Dialog, { open: true, title: 'Repair job 1042' }, () => 'New tyre.'),
        ),
    },
    {
        family: 'popover-panel',
        title: 'an open PopoverPanel',
        component: defineComponent(
            () => () =>
                h(
                    PopoverPanel,
                    { open: true },
                    {
                        trigger: () => h(Button, null, () => 'Wheel sizes'),
                        panel: () => h('p', '26, 28 and 29 inch wheels are in stock.'),
                    },
                ),
        ),
    },
    {
        family: 'toast',
        title: 'a ToastHost with a queued toast',
        component: defineComponent(() => () => h(ToastHost)),
    },
];

describe('open overlays on a server', () => {
    for (const { family, title, component } of overlays) {
        const name = `${title} renders to a string without a warning`;
        if (family in NOT_COVERED) {
            it.skip(`${name} (not covered: ${NOT_COVERED[family]})`, () => {});
            continue;
        }
        it(name, async () => {
            // The toast is queued before the clock starts counting: its own timer is the
            // store's, not the render's.
            if (family === 'toast') toast.error('Brake cable is out of stock');
            await expectClean(async () => component);
        });
    }
});

/**
 * What each door family's example does on a server, recorded and never failed: doors are
 * client-only unless the suites show otherwise (`DOORS_COVERED`).
 */
export const doorRecord: Record<string, string> = {};

describe('door families on a server (recorded only)', () => {
    for (const { family, load } of doorExamples()) {
        it(`${family} is recorded`, async () => {
            let component: Component;
            try {
                component = await load();
            } catch (error) {
                doorRecord[family] = `does not import: ${text([error])}`;
                return;
            }
            try {
                const { html, second, messages, timers } = await renderTwice(component);
                doorRecord[family] =
                    messages[0] ??
                    (second !== html ? 'two renders differ' : timers > 0 ? `${timers} timers` : '');
            } catch (error) {
                doorRecord[family] = `throws: ${text([error])}`;
            }
            expect(family in doorRecord).toBe(true);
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
        expect(DOOR_FAMILIES.size).toBeGreaterThan(0);
        expect([...DOOR_FAMILIES].every((family) => exampleFamilies.includes(family))).toBe(true);
        // The barrel's examples and the doors' together are every example, once.
        const split = [...barrelExamples(), ...doorExamples()].map(({ family }) => family);
        expect(split.sort()).toEqual([...exampleFamilies]);
    });

    it('the not-covered list is exactly this', () => {
        const barrel = barrelExamples().map(({ family }) => family);
        expect(Object.keys(NOT_COVERED).filter((key) => !barrel.includes(key))).toEqual([]);
        expect(Object.keys(NOT_COVERED)).toEqual(['context-menu', 'dialog', 'row-actions']);
    });

    it('the covered doors are exactly these', () => {
        expect(DOORS_COVERED.filter((key) => !DOOR_FAMILIES.has(key))).toEqual([]);
        expect([...DOORS_COVERED]).toEqual([]);
    });
});
