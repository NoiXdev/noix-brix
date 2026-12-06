import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'brix-playground:drive-open-states';

/** A fresh module instance, which is what a page load is: the switch reads the store at import. */
async function freshModule(): Promise<typeof import('./openStatesState')> {
    vi.resetModules();

    return import('./openStatesState');
}

describe('the framework-free open-state switch', () => {
    beforeEach(() => {
        window.sessionStorage.clear();
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        window.sessionStorage.clear();
    });

    it('is off until something turns it on', async () => {
        const { getDriveOpenStates } = await freshModule();

        expect(getDriveOpenStates()).toBe(false);
    });

    it('keeps the value under the key the Vue wrapper has always used', async () => {
        const { setDriveOpenStates } = await freshModule();
        setDriveOpenStates(true);
        expect(window.sessionStorage.getItem(KEY)).toBe('on');
        setDriveOpenStates(false);
        expect(window.sessionStorage.getItem(KEY)).toBe('off');
    });

    it('comes up on for the next page of the same session', async () => {
        const first = await freshModule();
        first.setDriveOpenStates(true);

        const second = await freshModule();

        expect(second.getDriveOpenStates()).toBe(true);
    });

    it('tells a listener when the value changes, and only then', async () => {
        const { setDriveOpenStates, subscribeDriveOpenStates } = await freshModule();
        const listener = vi.fn();
        const stop = subscribeDriveOpenStates(listener);

        setDriveOpenStates(true);
        setDriveOpenStates(true);
        setDriveOpenStates(false);
        expect(listener).toHaveBeenCalledTimes(2);

        stop();
        setDriveOpenStates(true);
        expect(listener).toHaveBeenCalledTimes(2);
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

        const { getDriveOpenStates, setDriveOpenStates } = await freshModule();
        expect(getDriveOpenStates()).toBe(false);

        setDriveOpenStates(true);

        expect(getDriveOpenStates()).toBe(true);
    });
});
