import type { ComponentType } from 'react';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installStandIns } from './setup';

/**
 * Every usage example is mounted here, exactly as written. Families whose library cannot mount
 * in jsdom are listed with the reason and are type-checked only. The list is pinned by name.
 */
export const TYPECHECK_ONLY: Record<string, string> = {};

// React's `act` needs this flag in a test environment.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const files = import.meta.glob<{ Example?: ComponentType }>(['./*.tsx', '!./*.test.tsx'], {
    eager: true,
});
const modules = Object.entries(files);
const families = modules.map(([path]) => path.replace(/^\.\//, '').replace(/\.tsx$/, ''));
// A family is a directory of `src/components/`; the glob names every file in one.
const componentDirs = new Set(
    Object.keys(import.meta.glob('../src/components/*/*', { eager: false })).map(
        (path) => path.split('/')[3]!,
    ),
);

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('usage examples', () => {
    it('every example is named after a family', () => {
        expect(families.filter((family) => !componentDirs.has(family))).toEqual([]);
        expect(families.length).toBeGreaterThan(0);
        expect(componentDirs.size).toBeGreaterThan(0);
    });

    it('every example exports Example', () => {
        const missing = modules
            .filter(([, mod]) => typeof mod.Example !== 'function')
            .map(([path]) => path);
        expect(missing).toEqual([]);
    });

    for (const [path, mod] of modules) {
        const family = path.replace(/^\.\//, '').replace(/\.tsx$/, '');
        const title = `${family} mounts without a warning`;
        if (family in TYPECHECK_ONLY) {
            it.skip(`${title} (type-check only: ${TYPECHECK_ONLY[family]})`, () => {});
            continue;
        }
        it(title, async () => {
            vi.useFakeTimers();
            const undo = installStandIns();
            const host = document.body.appendChild(document.createElement('div'));
            try {
                const error = vi.spyOn(console, 'error').mockImplementation(() => {});
                const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
                const root = createRoot(host);
                await act(async () => {
                    root.render(createElement(mod.Example!));
                });
                const errors = error.mock.calls.length;
                const warnings = warn.mock.calls.length;
                await act(async () => {
                    root.unmount();
                    vi.runOnlyPendingTimers();
                });
                expect(errors).toBe(0);
                expect(warnings).toBe(0);
            } finally {
                host.remove();
                undo();
            }
        });
    }

    it('the type-check-only list is exactly this', () => {
        expect(Object.keys(TYPECHECK_ONLY).filter((key) => !families.includes(key))).toEqual([]);
        expect(Object.keys(TYPECHECK_ONLY)).toEqual([]);
    });
});
