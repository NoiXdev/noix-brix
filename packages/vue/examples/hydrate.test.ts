import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick, type App, type Component } from 'vue';
import { renderToString, type SSRContext } from 'vue/server-renderer';
import {
    NOT_COVERED,
    OVERLAYS,
    OVERLAYS_NOT_COVERED,
    VARIANTS,
    clientOnlyDoorExamples,
    coveredExamples,
    exampleApp,
    expectDoorOutcome,
} from './serverHarness';
import { installStandIns, installViewport } from './setup';

/**
 * Every barrel family's usage example, and every covered door's (`DOORS_COVERED`), rendered to a
 * string with the DOM's globals hidden, then hydrated from that string in jsdom. Any warning or
 * error fails, and among them is Vue's own report of a hydration mismatch: markup the server
 * wrote that the client would not have. The client hydrates with a viewport (`installViewport`),
 * which the server has not, so a family that reads a breakpoint while it hydrates fails too.
 *
 * The server phase hides `HIDDEN` first, then resets the module registry and imports the example,
 * so the modules Vitest transforms (this package's source, `@noix-dev/brix-core`, the example)
 * are evaluated with those globals gone; the client phase resets the registry again and imports
 * them afresh, as a browser loads its own bundle.
 *
 * What stays untrue of a real server here, and why the node suite (`server.test.ts`) exists:
 * - Dependencies Vitest leaves external (`vue`, `@vueuse/core`, `reka-ui`) are not reset by
 *   `vi.resetModules()`: they were evaluated once, in jsdom, so a load-time constant of theirs
 *   (`@vueuse/core`'s `isClient`, `defaultWindow`) still says "browser" in the server phase.
 *   Measured: after the stubs and a reset, a fresh import of `@vueuse/core` is the same module
 *   object, with `isClient` true.
 * - jsdom's other globals (`Element`, `Node`, `getComputedStyle`, ...) stay in place.
 * - The examples are compiled the client way here and rendered from their vnodes; the node suite
 *   is the one that compiles them with `ssrRender`, as a server bundle does.
 */

/** The globals the server phase hides. */
const HIDDEN = ['document', 'window', 'navigator', 'HTMLElement', 'matchMedia', 'localStorage'];

const text = (args: unknown[]): string =>
    args.map((arg) => (arg instanceof Error ? arg.message : String(arg))).join(' ');

interface Case {
    load: () => Promise<Component>;
    prepare?: () => Promise<void>;
    /** Run on the client once hydration is done, before the body's text is read. */
    raise?: () => Promise<void>;
    /** The client's viewport width in pixels, which its `matchMedia` answers for. */
    width?: number;
}

/** A desktop browser's viewport, the width the client phase hydrates at unless a case says. */
const DESKTOP = 1280;

/** The server's half: the markup, and what it teleported, with the DOM's globals hidden. */
async function serverRender({ load, prepare }: Case): Promise<{ html: string; teleports: string }> {
    for (const name of HIDDEN) vi.stubGlobal(name, undefined);
    try {
        vi.resetModules();
        const component = await load();
        await prepare?.();
        const context: SSRContext = {};
        const html = await renderToString(exampleApp(component), context);
        const elsewhere = Object.keys(context.teleports ?? {}).filter((to) => to !== 'body');
        if (elsewhere.length > 0) throw new Error(`a teleport to ${elsewhere.join(', ')}`);
        return { html, teleports: context.teleports?.body ?? '' };
    } finally {
        // Safe to restore every stubbed global: this suite stubs nothing else, and the server
        // phase is the only place it stubs at all.
        vi.unstubAllGlobals();
    }
}

/**
 * Renders on the server, hydrates on the client, and returns every warning and error of both
 * halves, the first one first, and the body's text after hydration and a flush.
 */
async function renderAndHydrate(test: Case): Promise<{ messages: string[]; shown: string }> {
    vi.useFakeTimers();
    const messages: string[] = [];
    vi.spyOn(console, 'error').mockImplementation((...args) => void messages.push(text(args)));
    vi.spyOn(console, 'warn').mockImplementation((...args) => void messages.push(text(args)));
    const { html, teleports } = await serverRender(test);
    expect(typeof document).toBe('object');
    // The client has a viewport and the server does not: a family that reads a breakpoint while
    // it hydrates would write markup the server did not, and jsdom alone answers `false` as the
    // server does, which is why the stand-in is there.
    const viewport = installViewport(test.width ?? DESKTOP);
    let undo = (): void => {};
    let app: App | undefined;
    let shown = '';
    try {
        vi.resetModules();
        const component = await test.load();
        await test.prepare?.();
        // A fresh body per case, as a fresh page load has: Vue keeps where the last teleport
        // ended on its target element, so a body that an earlier case hydrated into starts at a
        // stale node. A teleport to `body` hydrates from the start of the body, where the
        // server's buffer goes.
        const body = document.createElement('body');
        body.innerHTML = `${teleports}<div id="app">${html}</div>`;
        document.body.replaceWith(body);
        undo = installStandIns();
        app = exampleApp(component);
        app.mount('#app');
        await nextTick();
        await flushPromises();
        await nextTick();
        if (test.raise) {
            await test.raise();
            await nextTick();
            await flushPromises();
        }
        shown = document.body.textContent ?? '';
    } finally {
        app?.unmount();
        vi.runOnlyPendingTimers();
        undo();
        viewport();
        document.body.innerHTML = '';
    }
    return { messages, shown };
}

afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('usage examples hydrated from a server render', () => {
    for (const { family, load } of coveredExamples()) {
        const title = `${family} hydrates without a warning`;
        if (family in NOT_COVERED) {
            it.skip(`${title} (not covered: ${NOT_COVERED[family]})`, () => {});
            continue;
        }
        it(title, async () => {
            const { messages } = await renderAndHydrate({ load });
            expect(messages[0]).toBeUndefined();
        });
    }
});

/**
 * The families whose markup switches on a breakpoint, hydrated once more at a phone's width, the
 * other side of every switch they make: the wide layouts above go narrow here, and the date
 * pickers' and the cron field's narrow forms turn on.
 */
const SWITCHES_ON_A_BREAKPOINT = [
    'cron-field',
    'date-picker',
    'date-range-picker',
    'date-time-picker',
    'detail-layout',
    'filter-bar',
    'panel-stack',
    'section-nav',
    'selection-bar',
];

describe('usage examples hydrated at a phone width', () => {
    for (const { family, load } of coveredExamples()) {
        if (!SWITCHES_ON_A_BREAKPOINT.includes(family)) continue;
        it(`${family} hydrates without a warning at 375px`, async () => {
            const { messages } = await renderAndHydrate({ load, width: 375 });
            expect(messages[0]).toBeUndefined();
        });
    }

    it('runs every family it names', () => {
        const covered = coveredExamples().map(({ family }) => family);
        expect(SWITCHES_ON_A_BREAKPOINT.filter((family) => !covered.includes(family))).toEqual([]);
    });
});

describe('variants hydrated from a server render', () => {
    for (const { name, load } of VARIANTS) {
        it(`${name} hydrates without a warning`, async () => {
            const { messages } = await renderAndHydrate({ load });
            expect(messages[0]).toBeUndefined();
        });
    }
});

describe('open overlays hydrated from a server render', () => {
    for (const { name, content, load, prepare, raise } of OVERLAYS) {
        const title = `${name} hydrates without a warning and shows its content`;
        if (name in OVERLAYS_NOT_COVERED) {
            it.skip(`${title} (not covered: ${OVERLAYS_NOT_COVERED[name]})`, () => {});
            continue;
        }
        it(title, async () => {
            const { messages, shown } = await renderAndHydrate({ load, prepare, raise });
            expect(messages[0]).toBeUndefined();
            expect(shown).toContain(content);
        });
    }
});

/**
 * What each client-only door's example does when hydrated, recorded and held to the hydration
 * half of its outcome in `DOORS_CLIENT_ONLY` (pinned in `server.test.ts`), never to the barrel's
 * strictness.
 */
export const doorRecord: Record<string, string> = {};

describe('client-only door families hydrated (recorded)', () => {
    for (const { family, load } of clientOnlyDoorExamples()) {
        it(`${family} records what DOORS_CLIENT_ONLY pins for this suite`, async () => {
            try {
                doorRecord[family] = (await renderAndHydrate({ load })).messages[0] ?? '';
            } catch (error) {
                doorRecord[family] = `throws: ${text([error])}`;
            }
            expectDoorOutcome(family, 'hydrate', doorRecord[family]);
        });
    }
});

describe('the hydration suite itself', () => {
    it('sees a mismatch: a component that renders otherwise on the client warns', async () => {
        const { messages } = await renderAndHydrate({
            load: async () => ({
                render: () => (typeof window === 'undefined' ? 'server' : 'client'),
            }),
        });
        expect(messages[0]).toMatch(/Hydration/);
    });
});
