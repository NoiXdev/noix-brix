import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { compile } from 'tailwindcss';
import { describe, expect, it } from 'vitest';
import { colourToneClasses } from './index';

/*
 * A class Tailwind never compiles fails silently: the markup ships, the rule does not (invariant
 * 8). The colour tone's utilities read custom properties through an arbitrary value, two of them
 * behind `dark:`, so each is compiled here with the workspace's Tailwind and the tokens package's
 * own dark variant, and held to a rule that names its property.
 */
const require = createRequire(import.meta.url);
const wiring = readFileSync(require.resolve('@noix-dev/brix-tokens/wiring.css'), 'utf8');
const DARK = /^@custom-variant dark .*;$/m.exec(wiring)?.[0];

async function build(token: string): Promise<string> {
    const compiler = await compile(`${DARK}\n@tailwind utilities;`, { base: '/' });
    return compiler.build([token]);
}

describe('the colour tone utilities', () => {
    it('compiles every colour tone utility', async () => {
        expect(DARK).toBeDefined();
        const tokens = [...colourToneClasses.tone.split(' '), ...colourToneClasses.dot.split(' ')];
        expect(tokens).toHaveLength(5);
        for (const token of tokens) {
            const css = await build(token);
            const property = /--brix-tone-[a-z-]+/.exec(token)![0];
            expect(css, token).toContain(`var(${property})`);
            if (token.startsWith('dark:')) {
                expect(css, token).toContain(':is(.dark *)');
            } else {
                expect(css, token).not.toContain('.dark');
            }
        }
    });
});
