import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import { appGlobal, installStandIns } from './setup';

/**
 * Every usage example is mounted here, exactly as written. Families whose library cannot mount
 * in jsdom are listed with the reason and are type-checked only. The list is pinned by name.
 */
export const TYPECHECK_ONLY: Record<string, string> = {};

// Examples whose family resolves the application's `RouterLink`; every other one mounts bare.
const NEEDS_ROUTER_LINK = new Set(['toast']);

const files = import.meta.glob<{ default: Component }>('./*.vue', { eager: true });
const families = Object.keys(files).map((path) => path.replace(/^\.\//, '').replace(/\.vue$/, ''));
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
        const strays = families.filter((family) => !componentDirs.has(family));
        expect(strays).toEqual([]);
        expect(families.length).toBeGreaterThan(0);
        expect(componentDirs.size).toBeGreaterThan(0);
    });

    for (const family of families) {
        const title = `${family} mounts without a warning`;
        if (family in TYPECHECK_ONLY) {
            it.skip(`${title} (type-check only: ${TYPECHECK_ONLY[family]})`, () => {});
            continue;
        }
        it(title, () => {
            vi.useFakeTimers();
            const undo = installStandIns();
            try {
                const error = vi.spyOn(console, 'error').mockImplementation(() => {});
                const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
                const wrapper = mount(files[`./${family}.vue`]!.default, {
                    attachTo: document.body,
                    global: NEEDS_ROUTER_LINK.has(family) ? appGlobal : {},
                });
                const errors = error.mock.calls.length;
                const warnings = warn.mock.calls.length;
                wrapper.unmount();
                vi.runOnlyPendingTimers();
                expect(errors).toBe(0);
                expect(warnings).toBe(0);
            } finally {
                undo();
            }
        });
    }

    it('the type-check-only list is exactly this', () => {
        expect(Object.keys(TYPECHECK_ONLY).filter((key) => !families.includes(key))).toEqual([]);
        expect(Object.keys(TYPECHECK_ONLY)).toEqual([]);
    });
});
