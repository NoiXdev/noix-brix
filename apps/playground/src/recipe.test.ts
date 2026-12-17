import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * CLAUDE.md's control-state recipe, read over the demo's own markup.
 *
 * The demo is a wave's acceptance gate and doubles as the mockup a later UI approval is
 * checked against, so it does not get to focus differently from the package it demonstrates.
 * It did: three chrome sites focused with a halved ring and no gap (1.79-3.92 against the page,
 * under the 3:1 a non-text indicator needs) and two more had no ring at all, only an
 * underline, while every control on the pages below them had been moved onto the recipe.
 *
 * `CatalogueNav.test.ts` asserts the chrome site by site on the mounted app, which is the
 * stronger check where it reaches. This one reaches the rest: a view like `JobRecordView.vue`
 * is not mounted by any suite, and a page added next slice will not be either.
 *
 * `packages/vue/src/portability.test.ts` holds the package to the same three rules.
 */
const root = resolve(import.meta.dirname);

function vueFiles(dir: string): string[] {
    const found: string[] = [];
    for (const entry of readdirSync(resolve(root, dir), { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) found.push(...vueFiles(path));
        else if (entry.name.endsWith('.vue')) found.push(path);
    }
    return found;
}

/** The markup with its prose taken out: a comment that quotes a ruled-out class is not one. */
const markup = (file: string): string =>
    readFileSync(resolve(root, file), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, ' ')
        .replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(/(^|[\s{(])\/\/[^\n]*/g, '$1 ');

const classTokens = (source: string): string[] =>
    source.split(/[\s'"`]+/).filter((token) => token.length > 0);

/** The runs between quotes: a utility only means something together with the ones beside it. */
const classStrings = (source: string): string[] => source.split(/['"`]/);

/** The pages whose rows sit in a clipping list body and take the inset ring, by name. */
const INSET = new Set(['views/FrameListDetailView.vue']);

describe('the demo follows the control-state recipe', () => {
    const files = vueFiles('.');

    it('finds the pages it is meant to be checking', () => {
        expect(files.length).toBeGreaterThan(20);
    });

    it('leaves no focus ring at half strength', () => {
        for (const file of files) {
            expect(markup(file), file).not.toMatch(/ring-ring\/\d/);
        }
    });

    it('draws every focus ring at full strength, on a background gap', () => {
        let checked = 0;
        for (const file of files) {
            for (const string of classStrings(markup(file))) {
                const tokens = classTokens(string);
                if (!tokens.some((token) => /focus[\w-]*:ring-ring$/.test(token))) {
                    continue;
                }
                checked += 1;
                // The one inset ring the demo draws: a list-detail frame's row, in a list body that
                // clips, takes the data table's activatable row ring (CLAUDE.md's seventh kind).
                if (INSET.has(file) && tokens.includes('focus-visible:ring-inset')) continue;
                expect(string, `${file}: a focus ring with no --background gap`).toMatch(
                    /ring-offset-background/,
                );
                // The colour alone is not a gap: Tailwind's default ring-offset width is 0.
                expect(
                    tokens.filter((token) => /(^|:)ring-offset-[1-9]\d*$/.test(token)),
                    `${file}: ring-offset-background with no non-zero ring-offset width`,
                ).not.toEqual([]);
                expect(
                    tokens.filter((token) => /focus[\w-]*:ring-(\d+)$/.test(token)),
                    `${file}: a focus ring that is not the recipe's 2px`,
                ).toContainEqual(expect.stringMatching(/focus[\w-]*:ring-2$/));
            }
        }
        expect(checked).toBeGreaterThan(3);
    });

    /**
     * An underline is a fine *second* cue and was the only one on the masthead link and on the
     * record page's tabs, where the package's own `link` button variant takes the full ring.
     */
    it('never makes an underline the whole of a focus indication', () => {
        for (const file of files) {
            for (const string of classStrings(markup(file))) {
                if (!/focus[\w-]*:underline/.test(string)) {
                    continue;
                }
                expect(string, `${file}: focus-visible:underline with no ring beside it`).toMatch(
                    /focus[\w-]*:ring-ring/,
                );
            }
        }
    });
});

/**
 * A measurement may not move the page it is measuring.
 *
 * A `focus()` without `preventScroll` scrolls an off-screen element into view, and the scroll
 * **event** lands a frame later — by which time the walk has opened the next state's surface,
 * which reka dismisses on a scroll. That is how the row-actions page refused its own last
 * state ("opened nothing") while a human driving the same menu by hand saw it stay open for
 * two seconds: the dismissal was three milliseconds behind the open, and nothing in the page
 * was wrong.
 *
 * `JobRecordView.vue` is exempt and declares no states: its focus is a user's own arrow key
 * moving between tabs, and the scroll that follows is theirs.
 */
describe('a page-declared state does not move the page', () => {
    const USER_DRIVEN = new Set(['views/JobRecordView.vue']);

    it('focuses with preventScroll wherever the demo drives the page itself', () => {
        let checked = 0;
        for (const file of vueFiles('.')) {
            if (USER_DRIVEN.has(file)) continue;
            for (const call of markup(file).match(/\.focus\([^)]*\)/g) ?? []) {
                checked += 1;
                expect(call, `${file}: a focus that can scroll the page`).toMatch(/preventScroll/);
            }
        }
        expect(checked).toBeGreaterThan(3);
    });
});
