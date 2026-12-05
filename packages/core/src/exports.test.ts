import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
    exports: Record<string, string>;
    peerDependenciesMeta: Record<string, { optional?: boolean }>;
};

describe('package exports', () => {
    it('points every subpath at a file that exists', () => {
        for (const [subpath, target] of Object.entries(manifest.exports)) {
            const probe = target.includes('*') ? target.replace('*', 'de') : target;
            expect(existsSync(resolve(root, probe)), subpath).toBe(true);
        }
    });

    it('offers the appearance entry and the catalogues beside the barrel', () => {
        expect(manifest.exports['./appearance']).toBe('./src/appearance.ts');
        expect(manifest.exports['./catalogues/*.json']).toBe('./src/catalogues/*.json');
    });

    it('keeps the appearance module free of Vue, and Vue an optional peer', () => {
        const source = readFileSync(resolve(root, 'src/appearance.ts'), 'utf8');
        expect(source).not.toMatch(/from\s+['"]vue['"]/);
        expect(manifest.peerDependenciesMeta.vue?.optional).toBe(true);
    });
});
