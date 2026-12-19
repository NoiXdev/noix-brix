import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { compile } from 'tailwindcss';
import { describe, expect, it } from 'vitest';
import {
    CALENDAR_BAR_TENTATIVE,
    CALENDAR_DOT_TENTATIVE,
    CALENDAR_EDGE,
    CALENDAR_TENTATIVE,
    tentativeDotInk,
} from './calendarClasses';

/*
 * A class Tailwind never compiles fails silently (invariant 8). The start edge reads its colour
 * through an arbitrary value, a second one behind `dark:` for a colour tone's dark mark, so each
 * colour utility is compiled with the tokens package's own dark variant and held to a rule that
 * names its property.
 */
const require = createRequire(import.meta.url);
const wiring = readFileSync(require.resolve('@noix-dev/brix-tokens/wiring.css'), 'utf8');
const DARK = /^@custom-variant dark .*;$/m.exec(wiring)?.[0];

describe('the start edge utilities', () => {
    it('compiles the edge colour for each mode', async () => {
        expect(DARK).toBeDefined();
        const compiler = await compile(`${DARK}\n@tailwind utilities;`, { base: '/' });
        const tokens = CALENDAR_EDGE.split(' ').filter((token) => token.includes('--brix-tone'));
        expect(tokens).toEqual([
            'border-s-(color:--brix-tone-edge)',
            'dark:border-s-(color:--brix-tone-edge-dark)',
        ]);
        for (const token of tokens) {
            const css = compiler.build([token]);
            const property = /--brix-tone-[a-z-]+/.exec(token)![0];
            expect(css, token).toContain(`var(${property})`);
            if (token.startsWith('dark:')) expect(css, token).toContain(':is(.dark *)');
            else expect(css, token).not.toContain('.dark');
        }
    });

    it('compiles the tentative look for each mode', async () => {
        // A compiler's `build` keeps every class it was given, so each token takes its own.
        const fresh = () => compile(`${DARK}\n@tailwind utilities;`, { base: '/' });
        const tone = [CALENDAR_TENTATIVE, CALENDAR_BAR_TENTATIVE, tentativeDotInk('colour')]
            .join(' ')
            .split(' ')
            .filter((token) => token.includes('--brix-tone'));
        expect(tone).toHaveLength(6);
        for (const token of tone) {
            const css = (await fresh()).build([token]);
            const property = /--brix-tone-[a-z-]+/.exec(token)![0];
            expect(css, token).toContain(`var(${property})`);
            if (token.startsWith('dark:')) expect(css, token).toContain(':is(.dark *)');
            else expect(css, token).not.toContain('.dark');
        }
        // The start side's solid style, and the hollow dot's ring in its own ink.
        expect((await fresh()).build(['[border-inline-start-style:solid]'])).toContain(
            'border-inline-start-style: solid',
        );
        for (const token of CALENDAR_DOT_TENTATIVE.split(' '))
            expect((await fresh()).build([token]), token).toContain('{');
    });
});
