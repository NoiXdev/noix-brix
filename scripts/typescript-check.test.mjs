import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
    consumerConfig,
    consumerImports,
    hasCompilerApi,
    sourceEntries,
    typecheckWorkspaces,
} from './typescript-check.mjs';

describe('typecheckWorkspaces', () => {
    it('finds every workspace that type checks in this repository, and which run vue-tsc', () => {
        const found = typecheckWorkspaces();
        assert.deepEqual(
            found.filter((w) => w.vue).map((w) => w.dir),
            ['packages/vue', 'apps/playground'],
        );
        for (const dir of ['packages/core', 'packages/react', 'packages/tokens']) {
            assert.ok(
                found.some((w) => w.dir === dir && !w.vue),
                dir,
            );
        }
    });

    it('refuses a typecheck script it does not know how to run', () => {
        const root = mkdtempSync(join(tmpdir(), 'typescript-check-'));
        try {
            mkdirSync(join(root, 'packages', 'odd'), { recursive: true });
            mkdirSync(join(root, 'apps'));
            writeFileSync(
                join(root, 'packages', 'odd', 'package.json'),
                JSON.stringify({ scripts: { typecheck: 'tsc -b' } }),
            );
            assert.throws(() => typecheckWorkspaces(root), /packages\/odd/);
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});

describe('the consumer project', () => {
    it('imports the barrel and every door, and no stylesheet or data file', () => {
        const manifest = {
            exports: {
                '.': './src/index.ts',
                './door': './src/components/door/index.ts',
                './styles.css': './src/styles.css',
                './package.json': './package.json',
            },
        };
        assert.deepEqual(sourceEntries(manifest), [
            './src/index.ts',
            './src/components/door/index.ts',
        ]);
        assert.deepEqual(consumerImports('/p', sourceEntries(manifest)), [
            'export * as entry0 from "/p/src/index";',
            'export * as entry1 from "/p/src/components/door/index";',
        ]);
    });

    it("holds side-effect imports to a module and reads none of the repository's own types", () => {
        const { compilerOptions, vueCompilerOptions } = consumerConfig({
            jsx: 'preserve',
            vue: true,
        });
        assert.equal(compilerOptions.noUncheckedSideEffectImports, true);
        // A consumer on Vite's template checks its imports for unused names (#254).
        assert.equal(compilerOptions.noUnusedLocals, true);
        assert.equal(compilerOptions.noUnusedParameters, true);
        assert.deepEqual(compilerOptions.types, []);
        assert.equal(compilerOptions.strict, true);
        assert.deepEqual(vueCompilerOptions, { strictTemplates: true });
        assert.equal(
            consumerConfig({ jsx: 'react-jsx', vue: false }).vueCompilerOptions,
            undefined,
        );
    });
});

describe('hasCompilerApi', () => {
    it('tells a TypeScript with the JavaScript compiler from one without', () => {
        const dir = mkdtempSync(join(tmpdir(), 'typescript-check-'));
        try {
            mkdirSync(join(dir, 'lib'));
            assert.equal(hasCompilerApi(dir), false);
            writeFileSync(join(dir, 'lib', 'typescript.js'), '');
            assert.equal(hasCompilerApi(dir), true);
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});
