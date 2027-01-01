// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as appearance from './appearance';
import { appearanceBootScript } from './appearanceBoot';

// A server render has no `window` and no `document`. Importing the appearance modules, building
// the boot script and choosing a storage must all work there, since the boot script is exactly
// what a server writes into the page it renders.
describe('appearance on the server', () => {
    it('builds the boot script without a document', () => {
        expect(typeof document).toBe('undefined');
        const script = appearanceBootScript({ prefix: 'k', source: 'cookie' });
        expect(script).toContain('"prefix":"k"');
    });

    it('reads null from a cookie storage and writes nothing', () => {
        const storage = appearance.cookieStorage();
        expect(storage.read('k.mode')).toBeNull();
        expect(() => storage.write('k.mode', 'dark')).not.toThrow();
    });

    it('reads the control size as normal without a document', () => {
        expect(appearance.readControlSize()).toBe('normal');
    });

    it('takes a storage and gives it back', () => {
        expect(() => appearance.setAppearanceStorage(appearance.cookieStorage())).not.toThrow();
        expect(() => appearance.setAppearanceStorage(null)).not.toThrow();
    });
});
