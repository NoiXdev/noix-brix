import { toast } from '@noix-dev/brix-core';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick, type App, type Component } from 'vue';
import { renderToString, type SSRContext } from 'vue/server-renderer';
import { NOT_COVERED, barrelExamples, doorExamples, exampleApp } from './serverHarness';
import { installStandIns } from './setup';

/**
 * Every barrel family's usage example, rendered to a string with the DOM's globals hidden, then
 * hydrated from that string in jsdom. Any warning or error fails, and among them is Vue's own
 * report of a hydration mismatch: markup the server wrote that the client would not have.
 *
 * jsdom still holds `HTMLElement` and the rest while `document`, `window` and `navigator` are
 * hidden; the node suite (`server.test.ts`) is where nothing of the DOM exists at all.
 */

const text = (args: unknown[]): string =>
    args.map((arg) => (arg instanceof Error ? arg.message : String(arg))).join(' ');

/** The server's half: the markup, and what it teleported, with the DOM's globals hidden. */
async function serverRender(component: Component): Promise<{ html: string; teleports: string }> {
    vi.stubGlobal('document', undefined);
    vi.stubGlobal('window', undefined);
    vi.stubGlobal('navigator', undefined);
    try {
        const context: SSRContext = {};
        const html = await renderToString(exampleApp(component), context);
        const elsewhere = Object.keys(context.teleports ?? {}).filter((to) => to !== 'body');
        if (elsewhere.length > 0) throw new Error(`a teleport to ${elsewhere.join(', ')}`);
        return { html, teleports: context.teleports?.body ?? '' };
    } finally {
        vi.unstubAllGlobals();
    }
}

/**
 * Renders on the server, hydrates on the client, and returns every warning and error of both
 * halves, the first one first.
 */
async function renderAndHydrate(load: () => Promise<Component>): Promise<string[]> {
    vi.useFakeTimers();
    const messages: string[] = [];
    vi.spyOn(console, 'error').mockImplementation((...args) => void messages.push(text(args)));
    vi.spyOn(console, 'warn').mockImplementation((...args) => void messages.push(text(args)));
    const component = await load();
    const { html, teleports } = await serverRender(component);
    expect(typeof document).toBe('object');
    // A fresh body per case, as a fresh page load has: Vue keeps where the last teleport ended
    // on its target element, so a body that an earlier case hydrated into starts at a stale node.
    // A teleport to `body` hydrates from the start of the body, where the server's buffer goes.
    const body = document.createElement('body');
    body.innerHTML = `${teleports}<div id="app">${html}</div>`;
    document.body.replaceWith(body);
    const undo = installStandIns();
    let app: App | undefined;
    try {
        app = exampleApp(component);
        app.mount('#app');
        await nextTick();
        await flushPromises();
    } finally {
        app?.unmount();
        vi.runOnlyPendingTimers();
        undo();
        document.body.innerHTML = '';
    }
    return messages;
}

afterEach(() => {
    toast.clear();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('usage examples hydrated from a server render', () => {
    for (const { family, load } of barrelExamples()) {
        const title = `${family} hydrates without a warning`;
        if (family in NOT_COVERED) {
            it.skip(`${title} (not covered: ${NOT_COVERED[family]})`, () => {});
            continue;
        }
        it(title, async () => {
            const messages = await renderAndHydrate(load);
            expect(messages[0]).toBeUndefined();
        });
    }
});

/**
 * What each door family's example does when hydrated, recorded and never failed: doors are
 * client-only unless the suites show otherwise (`DOORS_COVERED`, pinned in `server.test.ts`).
 */
export const doorRecord: Record<string, string> = {};

describe('door families hydrated (recorded only)', () => {
    for (const { family, load } of doorExamples()) {
        it(`${family} is recorded`, async () => {
            try {
                doorRecord[family] = (await renderAndHydrate(load))[0] ?? '';
            } catch (error) {
                doorRecord[family] = `throws: ${text([error])}`;
            }
            expect(family in doorRecord).toBe(true);
        });
    }
});
