// @vitest-environment node
import { readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * `./tone` is reached from the component packages' barrels through `Badge`, so every consumer's
 * barrel bundle carries what it imports. It must reach neither the contract nor the accent.
 */
const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');

/** The relative modules a file imports at run time (`import type` is erased and not followed). */
function runtimeImports(file: string): string[] {
    const text = readFileSync(join(SRC, file), 'utf8');
    const found: string[] = [];
    for (const match of text.matchAll(/^import\s+(type\s+)?[^;]*?from\s+'(\.\/[^']+)';/gms)) {
        if (match[1] !== undefined) continue;
        const target = match[2]!;
        found.push(normalize(target.endsWith('.json') ? target : `${target}.ts`));
    }
    for (const match of text.matchAll(/^export\s+[^;]*?from\s+'(\.\/[^']+)';/gms)) {
        if (/^export\s+type\s/.test(match[0])) continue;
        const target = match[1]!;
        found.push(normalize(target.endsWith('.json') ? target : `${target}.ts`));
    }
    return found;
}

describe('the tone module graph', () => {
    it('reaches neither the contract nor the accent', () => {
        const seen = new Set<string>();
        const queue = ['tone.ts'];
        while (queue.length > 0) {
            const file = queue.shift()!;
            if (seen.has(file)) continue;
            seen.add(file);
            if (file.endsWith('.ts')) queue.push(...runtimeImports(file));
        }
        expect([...seen].sort()).toEqual(
            ['accentGrounds.ts', 'contrast.ts', 'lightness.ts', 'perceptual.ts', 'tone.ts'].sort(),
        );
        expect(seen.has('contract.json')).toBe(false);
        expect(seen.has('readings.ts')).toBe(false);
        expect(seen.has('accent.ts')).toBe(false);
    });
});
