// The type check under a TypeScript of the caller's choosing, from the repository and from a
// consumer's side (ADR 0045).
//
//   node scripts/typescript-check.mjs [<typescript package directory>]
//
// With no argument it uses the repository's own TypeScript, the one `pnpm typecheck` runs. CI
// installs each admitted major into a directory of its own and passes it here, which leaves the
// lockfile and every workspace's own `typescript` devDependency alone: `pnpm add -w` would move the
// root's copy only, and each workspace's `tsc`, and each `vue-tsc`, would still resolve its own.
//
// Two checks, in this order:
//
// 1. Every workspace's own `typecheck`, under its own tsconfig, with that TypeScript's `tsc`, and
//    with `vue-tsc` driven over that TypeScript for the workspaces that run `vue-tsc`.
// 2. A consumer's check. The packages ship source, so an application's own compiler reads it
//    under the application's options, not under `tsconfig.base.json`, whose `vite/client` types
//    declare every `*.css` import and so hide what an application without them is told. A
//    throwaway project imports the barrel and every door its exports map names, with
//    `types: []`, no `vite/client`, and `noUncheckedSideEffectImports` on (TypeScript 6's default,
//    set here so that 5.8 is held to it too), and `noUnusedLocals` and `noUnusedParameters` on
//    (Vite's application templates set both, and they reach the shipped source). It imports each entry's source file by path, so it
//    does not exercise the exports map's resolution; `pnpm proof` does, from the packed tarballs.
//
// TypeScript 7's `typescript` package carries a native compiler and no JavaScript compiler API, so
// `vue-tsc`, which patches the JavaScript `tsc`, cannot run on it. Under 7 the `vue-tsc` steps are
// skipped, and the run says so by name; the Vue package does not admit 7 (ADR 0045).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The workspaces with a `typecheck` script, and whether that script runs `vue-tsc`. */
export function typecheckWorkspaces(root = ROOT) {
    const found = [];
    // The two globs `pnpm-workspace.yaml` names.
    for (const group of ['packages', 'apps']) {
        for (const name of readdirSync(join(root, group)).sort()) {
            const manifest = join(root, group, name, 'package.json');
            if (!existsSync(manifest)) continue;
            const script = JSON.parse(readFileSync(manifest, 'utf8')).scripts?.typecheck;
            if (!script) continue;
            if (!/^(vue-tsc|tsc) -p tsconfig\.json --noEmit$/.test(script)) {
                throw new Error(
                    `${group}/${name}: a typecheck script this check cannot run: ${script}`,
                );
            }
            found.push({ dir: `${group}/${name}`, vue: script.startsWith('vue-tsc') });
        }
    }
    return found;
}

/** The `.ts` entries of a package's exports map: its barrel and its doors. */
export function sourceEntries(manifest) {
    return Object.values(manifest.exports ?? {}).filter(
        (file) => typeof file === 'string' && /\.tsx?$/.test(file),
    );
}

/**
 * The consumer's entry file: a namespace re-export of each entry, so that every module the entry
 * reaches is in the program, no two doors' names can clash as `export *` would make them, and
 * `noUnusedLocals` has no unread import of the file's own to report.
 * The extension is dropped, because a `.ts` import path needs `allowImportingTsExtensions`.
 */
export function consumerImports(pkgDir, files) {
    return files.map((file, index) => {
        const path = join(pkgDir, file).replace(/\.tsx?$/, '');
        return `export * as entry${index} from ${JSON.stringify(path)};`;
    });
}

/** The tsconfig of the throwaway consumer project: what an application sets, and no more. */
export function consumerConfig({ jsx, vue }) {
    const config = {
        compilerOptions: {
            target: 'ES2022',
            module: 'ESNext',
            moduleResolution: 'bundler',
            strict: true,
            noEmit: true,
            skipLibCheck: true,
            noUncheckedSideEffectImports: true,
            noUnusedLocals: true,
            noUnusedParameters: true,
            lib: ['ES2022', 'DOM', 'DOM.Iterable'],
            types: [],
            jsx,
        },
        files: ['entry.ts'],
    };
    if (vue) config.vueCompilerOptions = { strictTemplates: true };
    return config;
}

/** Whether a `typescript` package carries the JavaScript compiler that `vue-tsc` patches. */
export function hasCompilerApi(typescriptDir) {
    return existsSync(join(typescriptDir, 'lib', 'typescript.js'));
}

function run(label, command, args, cwd) {
    const started = Date.now();
    const result = spawnSync(command, args, { cwd, encoding: 'utf8' });
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
    const ok = result.status === 0;
    console.log(`${ok ? 'pass' : 'FAIL'}  ${label} (${seconds}s)`);
    if (!ok) console.log(output || String(result.error ?? `exit ${result.status}`));
    return ok;
}

function tscArgs(typescriptDir, project) {
    return [join(typescriptDir, 'bin', 'tsc'), '-p', project, '--noEmit'];
}

// `vue-tsc` takes the `tsc` it patches as an argument of `run`, and reads the compiler's own
// arguments from `process.argv`, as its bin does. `-e` leaves `process.argv` as [node, ...args].
const VUE_TSC = `
const vueTsc = require('module').createRequire(process.cwd() + '/')('vue-tsc');
vueTsc.run(process.argv[1]);
`;

function vueTscArgs(typescriptDir, project) {
    return ['-e', VUE_TSC, join(typescriptDir, 'lib', 'tsc.js'), '-p', project, '--noEmit'];
}

function main() {
    const typescriptDir = resolve(
        process.argv[2] ??
            dirname(createRequire(join(ROOT, 'package.json')).resolve('typescript/package.json')),
    );
    const { version } = JSON.parse(readFileSync(join(typescriptDir, 'package.json'), 'utf8'));
    const api = hasCompilerApi(typescriptDir);
    console.log(`TypeScript ${version} from ${typescriptDir}`);
    if (!api) {
        console.log(
            'No JavaScript compiler API in this TypeScript: every vue-tsc step below is skipped.',
        );
    }

    let ok = true;
    for (const { dir, vue } of typecheckWorkspaces()) {
        const cwd = join(ROOT, dir);
        if (vue && !api) {
            console.log(`skip  ${dir} (vue-tsc cannot run on TypeScript ${version})`);
            continue;
        }
        const args = vue
            ? vueTscArgs(typescriptDir, 'tsconfig.json')
            : tscArgs(typescriptDir, 'tsconfig.json');
        ok = run(`${dir}: ${vue ? 'vue-tsc' : 'tsc'}`, process.execPath, args, cwd) && ok;
    }

    const consumers = [
        { dir: 'packages/tokens', jsx: 'preserve', vue: false },
        { dir: 'packages/core', jsx: 'preserve', vue: false },
        { dir: 'packages/react', jsx: 'react-jsx', vue: false },
        { dir: 'packages/vue', jsx: 'preserve', vue: true },
    ];
    for (const consumer of consumers) {
        const label = `a consumer of ${consumer.dir}: ${consumer.vue ? 'vue-tsc' : 'tsc'}`;
        if (consumer.vue && !api) {
            console.log(`skip  ${label} (vue-tsc cannot run on TypeScript ${version})`);
            continue;
        }
        const pkgDir = join(ROOT, consumer.dir);
        const manifest = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
        const project = mkdtempSync(join(tmpdir(), 'brix-typescript-'));
        try {
            const imports = consumerImports(pkgDir, sourceEntries(manifest));
            writeFileSync(join(project, 'entry.ts'), `${imports.join('\n')}\n`);
            writeFileSync(
                join(project, 'tsconfig.json'),
                JSON.stringify(consumerConfig(consumer), null, 2),
            );
            const tsconfig = join(project, 'tsconfig.json');
            // `vue-tsc` is resolved from the Vue package, where it is installed.
            const args = consumer.vue
                ? vueTscArgs(typescriptDir, tsconfig)
                : tscArgs(typescriptDir, tsconfig);
            ok = run(label, process.execPath, args, pkgDir) && ok;
        } finally {
            rmSync(project, { recursive: true, force: true });
        }
    }

    if (!ok) {
        console.log(`\nThe type check fails under TypeScript ${version}.`);
        process.exitCode = 1;
    }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
