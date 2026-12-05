import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'brix-playground:drive-open-states';

/**
 * A fresh module instance, which is what a page load is: the switch reads the store once, at
 * import. Testing the persistence through the live ref would prove nothing — the ref is the
 * thing that was just written.
 */
async function freshModule(): Promise<typeof import('./openStates')> {
    vi.resetModules();

    return import('./openStates');
}

describe('the open-state switch', () => {
    beforeEach(() => {
        window.sessionStorage.clear();
    });
    afterEach(() => {
        // Unstub first: a stubbed store has no `clear`, and the teardown must not be the thing
        // that fails the test whose subject is a store that refuses.
        vi.unstubAllGlobals();
        window.sessionStorage.clear();
    });

    it('is off until something turns it on', async () => {
        const { driveOpenStates } = await freshModule();

        expect(driveOpenStates.value).toBe(false);
    });

    it('comes up on for the next page of the same session', async () => {
        const first = await freshModule();
        first.setDriveOpenStates(true);
        expect(window.sessionStorage.getItem(KEY)).toBe('on');

        const second = await freshModule();

        expect(second.driveOpenStates.value).toBe(true);
    });

    it('comes up off again once it has been turned off', async () => {
        const first = await freshModule();
        first.setDriveOpenStates(true);
        first.setDriveOpenStates(false);

        const second = await freshModule();

        expect(second.driveOpenStates.value).toBe(false);
    });

    it('still switches where the store refuses to be read or written', async () => {
        vi.stubGlobal('sessionStorage', {
            getItem: () => {
                throw new Error('blocked');
            },
            setItem: () => {
                throw new Error('blocked');
            },
        });

        const { driveOpenStates, setDriveOpenStates } = await freshModule();
        expect(driveOpenStates.value).toBe(false);

        setDriveOpenStates(true);

        expect(driveOpenStates.value).toBe(true);
    });
});
