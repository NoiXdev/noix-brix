import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'brix-playground:dev-view';

/**
 * A fresh module instance, which is what a page load is: the switch reads the URL and the
 * store once, at import. Testing it through the live ref would prove nothing — the ref is the
 * thing that was just written.
 */
async function load(query: string): Promise<typeof import('./devView')> {
    window.history.replaceState({}, '', `/${query}`);
    vi.resetModules();

    return import('./devView');
}

describe('the dev-view switch', () => {
    beforeEach(() => {
        window.sessionStorage.clear();
    });
    afterEach(() => {
        // Unstub first: a stubbed store has no `clear`, and the teardown must not be the thing
        // that fails the test whose subject is a store that refuses.
        vi.unstubAllGlobals();
        window.sessionStorage.clear();
        window.history.replaceState({}, '', '/');
    });

    it('is off for a visitor who asked for nothing', async () => {
        const { devView } = await load('');

        expect(devView.value).toBe(false);
    });

    it('comes up armed with `?dev`', async () => {
        const { devView } = await load('?dev');

        expect(devView.value).toBe(true);
    });

    it('comes up armed with a value too, since `?dev=1` is what a hand types', async () => {
        const { devView } = await load('?dev=1');

        expect(devView.value).toBe(true);
    });

    it('holds for the next page of the same session, which carries no query', async () => {
        await load('?dev');
        expect(window.sessionStorage.getItem(KEY)).toBe('on');

        const { devView } = await load('');

        expect(devView.value).toBe(true);
    });

    it('is disarmed by `?dev=off`, and stays off on the page after it', async () => {
        await load('?dev');

        const asked = await load('?dev=off');
        expect(asked.devView.value).toBe(false);

        const next = await load('');
        expect(next.devView.value).toBe(false);
    });

    it('still arms where the store refuses to be read or written', async () => {
        vi.stubGlobal('sessionStorage', {
            getItem: () => {
                throw new Error('blocked');
            },
            setItem: () => {
                throw new Error('blocked');
            },
        });

        const { devView } = await load('?dev');

        expect(devView.value).toBe(true);
    });
});
