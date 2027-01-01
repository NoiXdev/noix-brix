import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { format, resolveConfig } from 'prettier';
import {
    PACKAGES,
    componentApi,
    definition,
    functionOf,
    leadingComment,
    moduleExports,
    oneLine,
    reactProgram,
    resolveModule,
    returnsElement,
    vueChecker,
    vueDocComment,
} from './component-api.mjs';

// The reference data for everything the three TypeScript packages export that is not a component:
// the two component packages' functions, hooks, constants and the one non-family component
// (React's `UiLabelsProvider`), and every runtime export of `@noix-dev/brix-core`.
// `component-api.mjs` calls it: `pnpm api` writes `docs/api/reference/functions.json` beside the
// family files, and `pnpm api:check` fails on a stale file, on an entry with no description, and
// on a runtime export of a barrel or a subpath door that neither data set documents.
//
// The file lives one directory down on purpose: both playgrounds and the docs repository's sync
// read `docs/api/*.json` as families, and this file is not one.
//
// WHAT AN ENTRY IS, in a component package: every runtime name a barrel (`src/index.ts`) or a
// subpath door exports that is not a component recorded in a family file. A name exported as a
// type, or declared as one, is not an entry; a non-family module's types are listed under its
// group's `types`, by name.
//
// ITS GROUP is the module of the door itself when that module is marked `owns`, which takes
// everything it exports wherever it is defined (`./icons`, which re-exports the glyphs of the
// internal `components/icon/`, no family: ADR 0013's amendment of 2026-12-26); else the family
// whose `index.ts` the barrel or the door takes it from; else the module (`./labels`,
// `./language`, `./toasts`, `./lib/updateCheck`, `./lib/sessionMonitor` or `./sessionMonitor`,
// `./lib/cn`, `./lib/useBreakpoint`). A name re-exported from another
// workspace package (`@noix-dev/brix-core`) is read at its definition there, through the
// checker, and listed under the door it is exported from.
// An export from any other module has no group: it is reported, not dropped.
//
// ITS KIND: `hook` for a function named `use…`, `component` for one that returns what React
// renders or that a Vue `.vue` file defines, `function` for anything else callable (a `cva` recipe
// included), else `constant`. A Vue component's description is the first docblock of its
// `<script setup>`, read as `component-api.mjs` reads a family component's, and it has no signature.
// The signature is the checker's, type parameters kept, on one line and at most 160 characters,
// else null; a constant's is its declared type, else its widened one. `value` is a constant's
// literal as written, when it is a string, a number or a boolean. The description is the first
// paragraph of the declaration's `/** … */` docblock; a `//` run is not one.
//
// CORE is read from its barrel alone, which is nothing but `export * from './module'` lines: each
// line is one group, in the barrel's order, its `id` the module name in kebab case and its `title`
// the same words in sentence case, with no family and `@noix-dev/brix-core` as its import path.
// A line one directory down (`./labels/merge`) is read only for a directory a `MODULES` entry
// takes, and its names join that entry's group, so the label modules print as one "Labels" group.
// Its entries are the module's runtime exports (never `component`), its `types` the rest. Any
// other statement in that barrel is an error rather than a guess. Of core's other export-map
// entries, `./appearance` is a TypeScript door onto a module the barrel already re-exports whole,
// so its names are the `appearance` group's and are not listed twice (a door onto anything else
// is an error); `./catalogues/*.json` and `./package.json` are not TypeScript and are no entries.
// A name a component package re-exports from core is listed under that package as well, because
// that is where its consumer imports it from.

const require = createRequire(import.meta.url);
const ts = require('typescript');

export const SCHEMA = 1;
export const REFERENCE_FILE = 'reference/functions.json';
const MAX_SIGNATURE = 160;

/**
 * The non-family modules, in the order their groups print, by path below `src/`. A module's
 * `dirs` are directories below `src/` whose every module belongs to the same group: the label
 * defaults are split per family into `labels/<family>`, and they are one "Labels" group still.
 */
const MODULES = [
    { id: 'labels', title: 'Labels', paths: ['labels'], dirs: ['labels'] },
    { id: 'net', title: 'IP and web addresses', paths: [], dirs: ['net'] },
    { id: 'language', title: 'Language', paths: ['language'] },
    { id: 'toasts', title: 'Toasts', paths: ['toasts'] },
    { id: 'update-check', title: 'Update check', paths: ['lib/updateCheck'] },
    {
        id: 'session-monitor',
        title: 'Session monitor',
        paths: ['lib/sessionMonitor', 'sessionMonitor'],
    },
    { id: 'class-names', title: 'Class names', paths: ['lib/cn'] },
    { id: 'breakpoint', title: 'Breakpoint', paths: ['lib/useBreakpoint'] },
    { id: 'link-door', title: 'Link door', paths: ['linkDoor'] },
    { id: 'portal-target', title: 'Portal target', paths: ['portalTarget'] },
    { id: 'icons', title: 'Icons', paths: ['icons'], owns: true },
];

/** Core: its barrel, its manifest and the tsconfig its program is compiled with. */
export const CORE = {
    dir: 'packages/core',
    barrel: 'packages/core/src/index.ts',
    manifest: 'packages/core/package.json',
    tsconfig: 'packages/core/tsconfig.json',
    // The folders below `src/` that only sort core's modules by topic: a module in one is a group of
    // its own, named after the module, as one in `src/` itself is.
    topics: [
        'appearance',
        'calendar',
        'charts',
        'code',
        'dom',
        'fields',
        'maps',
        'messages',
        'moving',
        'shell',
        'trees',
        'workflow',
    ],
};

/** The frameworks and core, in the order the file prints them. */
const MEMBERS = ['vue', 'react', 'core'];

const read = (path) => readFileSync(path, 'utf8');
const byName = (a, b) => a.localeCompare(b, 'en');

/** The barrel and every subpath door of a package: `[importPath, file]`. */
function doors(root, config) {
    const manifest = JSON.parse(read(resolve(root, config.manifest)));
    const out = [[manifest.name, resolve(root, config.barrel)]];
    for (const [key, target] of Object.entries(manifest.exports ?? {})) {
        if (key === '.' || typeof target !== 'string' || !/\.tsx?$/.test(target)) continue;
        out.push([`${manifest.name}/${key.slice(2)}`, resolve(root, config.dir, target)]);
    }
    return { packageName: manifest.name, doors: out };
}

/**
 * Where an export clause takes a name from: `{ family }`, `{ module }` (one of `MODULES`), or
 * `{}` when it is neither. A re-export from another package, or a declaration of the door
 * itself, belongs to the family the door sits in, if any.
 */
function placeOf(root, config, file, entry) {
    const src = resolve(root, config.dir, 'src');
    const owner = moduleAt(relative(src, file).replace(/\.tsx?$/, ''));
    if (owner?.owns) return { module: owner };
    const components = join(src, 'components');
    const target =
        entry.from !== null && entry.from.startsWith('.') ? resolveModule(file, entry.from) : file;
    const inside = relative(components, target).split('/');
    if (inside[0] !== '..' && inside.length >= 2) return { family: inside[0] };
    const path = relative(src, target)
        .replace(/\.tsx?$/, '')
        .replace(/\/index$/, '');
    const module = moduleAt(path);
    return module ? { module } : {};
}

/** The `MODULES` entry a path below `src/` belongs to: by its path, or by a directory it is in. */
function moduleAt(path) {
    return MODULES.find(
        (m) => m.paths.includes(path) || (m.dirs ?? []).some((dir) => path.startsWith(`${dir}/`)),
    );
}

/** A constant's literal as written: a string in single quotes, a number, a boolean; else null. */
function literalValue(declaration) {
    let init = declaration.initializer;
    while (
        init &&
        (ts.isAsExpression(init) ||
            ts.isSatisfiesExpression(init) ||
            ts.isParenthesizedExpression(init))
    ) {
        init = init.expression;
    }
    if (init === undefined) return null;
    if (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) {
        return `'${init.text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
    }
    if (
        ts.isNumericLiteral(init) ||
        (ts.isPrefixUnaryExpression(init) &&
            init.operator === ts.SyntaxKind.MinusToken &&
            ts.isNumericLiteral(init.operand)) ||
        init.kind === ts.SyntaxKind.TrueKeyword ||
        init.kind === ts.SyntaxKind.FalseKeyword
    ) {
        return init.getText();
    }
    return null;
}

/** The node a declaration's docblock heads: a variable's statement, else the declaration. */
const commented = (declaration) =>
    ts.isVariableDeclaration(declaration) ? declaration.parent.parent : declaration;

/** One entry, read from the symbol the export resolves to. */
function readEntry(checker, name, symbol, framework) {
    const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0];
    const type = checker.getTypeOfSymbolAtLocation(symbol, declaration);
    const signatures = type.getCallSignatures();
    const flags = ts.TypeFormatFlags.NoTruncation;
    let kind;
    let signature;
    let value = null;
    if (signatures.length > 0) {
        const fn = functionOf(declaration);
        if (/^use[A-Z]/.test(name)) kind = 'hook';
        else if (framework === 'react' && fn && returnsElement(checker, fn)) kind = 'component';
        else kind = 'function';
        signature =
            signatures.length === 1
                ? checker.signatureToString(
                      signatures[0],
                      declaration,
                      flags | ts.TypeFormatFlags.WriteArrowStyleSignature,
                  )
                : checker.typeToString(type, declaration, flags);
    } else {
        kind = 'constant';
        signature =
            ts.isVariableDeclaration(declaration) && declaration.type
                ? declaration.type.getText()
                : checker.typeToString(checker.getBaseTypeOfLiteralType(type), declaration, flags);
        if (ts.isVariableDeclaration(declaration)) value = literalValue(declaration);
    }
    // A destructured parameter written across lines keeps its trailing comma in the checker's
    // print (`{ a, b, }`); on one line it is noise.
    signature = oneLine(signature).replace(/,\s*([}\]])/g, ' $1');
    const comment = leadingComment(commented(declaration));
    return {
        name,
        kind,
        signature: signature.length <= MAX_SIGNATURE ? signature : null,
        value,
        description: comment?.jsdoc ? (comment.paragraphs[0] ?? '') : '',
    };
}

/**
 * One entry for a Vue component a non-family module re-exports (`./icons`): its docblock is the
 * first of its `<script setup>`, read as `component-api.mjs` reads a family component's, and it
 * has no signature, because the checker's print of an SFC's type is no signature at all.
 */
function vueComponentEntry(name, file) {
    const comment = vueDocComment(file);
    return {
        name,
        kind: 'component',
        signature: null,
        value: null,
        description: comment?.paragraphs[0] ?? '',
    };
}

/** The symbol a module exports as `name`, followed through every alias to its definition. */
function exportedSymbol(program, checker, file, name) {
    const source = program.getSourceFile(file);
    const moduleSymbol = source && checker.getSymbolAtLocation(source);
    if (!moduleSymbol) throw new Error(`${file}: not in the program`);
    let symbol = checker.getExportsOfModule(moduleSymbol).find((s) => s.name === name);
    if (symbol === undefined) throw new Error(`${file}: the export ${name} cannot be resolved`);
    if (symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    return symbol;
}

/** The recorded component names of one framework, from the family files' data. */
const recordedComponents = (components, framework) =>
    new Set(
        Object.values(components).flatMap((data) =>
            (data[framework]?.components ?? []).map((c) => c.name),
        ),
    );

/** Per `components` object: what one read of the tree found. */
const collected = new WeakMap();

function collect(root, components) {
    if (collected.has(components)) return collected.get(components);
    const programs = {
        vue: () => {
            const program = vueChecker(root).getProgram();
            return { program, checker: program.getTypeChecker() };
        },
        react: () => reactProgram(root),
    };
    const api = {
        schema: SCHEMA,
        title: 'Functions',
        summary:
            'The functions, hooks and constants the component packages export beside their ' +
            'components, and everything the core package exports.',
    };
    /** Every runtime export of a barrel or a door: `{ framework, name, importPath }`. */
    const runtime = [];
    for (const framework of ['vue', 'react']) {
        const config = PACKAGES[framework];
        const { packageName, doors: entries } = doors(root, config);
        const { program, checker } = programs[framework]();
        const recorded = recordedComponents(components, framework);
        /** @type {Map<string, object>} */
        const groups = new Map();
        const groupFor = (place, importPath) => {
            const id = place.family ?? place.module.id;
            if (!groups.has(id)) {
                groups.set(id, {
                    id,
                    title: place.family ? components[place.family].title : place.module.title,
                    family: place.family ?? null,
                    importPath,
                    entries: [],
                    types: [],
                });
            }
            const group = groups.get(id);
            if (group.importPath !== importPath) {
                throw new Error(
                    `${framework} ${id}: exported from ${group.importPath} and ${importPath}; a group has one import path`,
                );
            }
            return group;
        };
        for (const [importPath, file] of entries) {
            for (const entry of moduleExports(file)) {
                const symbol = entry.type
                    ? null
                    : exportedSymbol(program, checker, file, entry.name);
                const isValue = symbol !== null && (symbol.flags & ts.SymbolFlags.Value) !== 0;
                const place = placeOf(root, config, file, entry);
                // A family must have a family file in this framework to give a group a title.
                const known =
                    place.module !== undefined ||
                    (place.family !== undefined && components[place.family]?.[framework]);
                if (!isValue) {
                    if (place.module !== undefined) {
                        groupFor(place, importPath).types.push(entry.name);
                    }
                    continue;
                }
                runtime.push({ framework, name: entry.name, importPath });
                if (recorded.has(entry.name) || !known) continue;
                const defined = framework === 'vue' ? definition(file, entry.name) : null;
                groupFor(place, importPath).entries.push(
                    defined?.file.endsWith('.vue')
                        ? vueComponentEntry(entry.name, defined.file)
                        : readEntry(checker, entry.name, symbol, framework),
                );
            }
        }
        const order = (group) =>
            group.family === null ? MODULES.findIndex((m) => m.id === group.id) : MODULES.length;
        const sorted = [...groups.values()]
            .filter((group) => group.entries.length > 0 || group.types.length > 0)
            .sort((a, b) => order(a) - order(b) || byName(a.id, b.id));
        for (const group of sorted) {
            group.entries.sort((a, b) => byName(a.name, b.name));
            group.types.sort(byName);
        }
        api[framework] = { package: packageName, groups: sorted };
    }
    api.core = coreReference(root, runtime);
    const result = { api, runtime };
    collected.set(components, result);
    return result;
}

/** A module name in kebab case: `dataTable` → `data-table`. */
export const kebab = (name) => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

/** A module name in sentence case: `toastClock` → `Toast clock`. */
export const sentence = (name) => {
    const words = kebab(name).split('-').join(' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
};

/**
 * The `./module` specifiers core's barrel re-exports whole, in its order. A specifier one
 * directory down is read only where a `MODULES` entry takes that directory (`./labels/merge`) or
 * it is one of core's topics (`./calendar/cron`).
 */
function coreModules(barrel) {
    const source = ts.createSourceFile(barrel, read(barrel), ts.ScriptTarget.Latest, true);
    return source.statements.map((statement) => {
        if (
            !ts.isExportDeclaration(statement) ||
            statement.exportClause !== undefined ||
            statement.isTypeOnly ||
            !statement.moduleSpecifier ||
            !barrelSpecifier(statement.moduleSpecifier.text)
        ) {
            throw new Error(
                `${barrel}: only \`export * from './module'\` is read here, not ` +
                    `\`${oneLine(statement.getText())}\``,
            );
        }
        return statement.moduleSpecifier.text;
    });
}

/** Whether core's barrel may re-export a module: `./name`, or `./dir/name` in a dir it knows. */
function barrelSpecifier(text) {
    if (/^\.\/[A-Za-z0-9]+$/.test(text)) return true;
    const nested = /^\.\/([A-Za-z0-9]+)\/[A-Za-z0-9-]+$/.exec(text);
    if (nested === null) return false;
    return (
        CORE.topics.includes(nested[1]) || MODULES.some((m) => (m.dirs ?? []).includes(nested[1]))
    );
}

/** Core's program, compiled with its own tsconfig from its barrel. */
function coreProgram(root) {
    const config = ts.getParsedCommandLineOfConfigFile(
        resolve(root, CORE.tsconfig),
        {},
        {
            ...ts.sys,
            onUnRecoverableConfigFileDiagnostic: (d) => {
                throw new Error(ts.flattenDiagnosticMessageText(d.messageText, '\n'));
            },
        },
    );
    const program = ts.createProgram({
        rootNames: [resolve(root, CORE.barrel)],
        options: config.options,
    });
    return { program, checker: program.getTypeChecker() };
}

/** Core's member of the data: one group per module its barrel re-exports. */
function coreReference(root, runtime) {
    const manifest = JSON.parse(read(resolve(root, CORE.manifest)));
    const barrel = resolve(root, CORE.barrel);
    const specifiers = coreModules(barrel);
    const files = specifiers.map((specifier) => resolveModule(barrel, specifier));
    for (const [key, target] of Object.entries(manifest.exports ?? {})) {
        if (key === '.' || typeof target !== 'string' || !/\.tsx?$/.test(target)) continue;
        if (!files.includes(resolve(root, CORE.dir, target))) {
            throw new Error(
                `${CORE.manifest}: the door ${key} is not a module the barrel re-exports whole`,
            );
        }
    }
    const { program, checker } = coreProgram(root);
    const groups = new Map();
    specifiers.forEach((specifier, index) => {
        const name = specifier.slice(2);
        const source = program.getSourceFile(files[index]);
        const moduleSymbol = source && checker.getSymbolAtLocation(source);
        if (!moduleSymbol) throw new Error(`${files[index]}: not in the program`);
        // A module one directory down joins its directory's group, which keeps its first place.
        const grouped = name.includes('/') ? moduleAt(name) : undefined;
        const own = name.slice(name.lastIndexOf('/') + 1);
        const id = grouped ? grouped.id : kebab(own);
        if (!groups.has(id)) {
            groups.set(id, {
                id,
                title: grouped ? grouped.title : sentence(own),
                family: null,
                importPath: manifest.name,
                entries: [],
                types: [],
            });
        }
        const group = groups.get(id);
        for (const exported of checker.getExportsOfModule(moduleSymbol)) {
            const symbol =
                exported.flags & ts.SymbolFlags.Alias
                    ? checker.getAliasedSymbol(exported)
                    : exported;
            if ((symbol.flags & ts.SymbolFlags.Value) === 0) {
                group.types.push(exported.name);
                continue;
            }
            runtime.push({ framework: 'core', name: exported.name, importPath: manifest.name });
            group.entries.push(readEntry(checker, exported.name, symbol, 'core'));
        }
    });
    const kept = [...groups.values()].filter(
        (group) => group.entries.length > 0 || group.types.length > 0,
    );
    for (const group of kept) {
        group.entries.sort((a, b) => byName(a.name, b.name));
        group.types.sort(byName);
    }
    return { package: manifest.name, groups: kept };
}

/**
 * The reference data of the tree under `root`. `components` is the family data
 * (`componentApi(root)`), whose recorded components are not entries here.
 */
export function referenceApi(root, components = componentApi(root)) {
    return collect(root, components).api;
}

/**
 * What `api:check` refuses, one line each: an entry with a blank description, and a runtime
 * export of a barrel or a door that is neither a recorded component nor an entry of `api`.
 */
export function referenceGaps(api, root, components = componentApi(root)) {
    const out = [];
    const listed = new Set();
    for (const framework of MEMBERS) {
        for (const group of api[framework]?.groups ?? []) {
            for (const entry of group.entries) {
                listed.add(`${framework}\u0000${entry.name}`);
                if (entry.description.trim() === '') {
                    out.push(
                        `${framework} ${group.id} ${entry.name}: no description. Write a ` +
                            '`/** … */` docblock at its declaration; its first paragraph is the description.',
                    );
                }
            }
        }
    }
    const recorded = {
        vue: recordedComponents(components, 'vue'),
        react: recordedComponents(components, 'react'),
        core: new Set(),
    };
    for (const { framework, name, importPath } of collect(root, components).runtime) {
        if (recorded[framework].has(name) || listed.has(`${framework}\u0000${name}`)) continue;
        out.push(
            `${framework} ${name}: exported by ${importPath} but documented nowhere. Give it a ` +
                'family (a re-export through `src/components/<family>/index.ts`) or one of the ' +
                'modules scripts/reference-api.mjs lists, or stop exporting it.',
        );
    }
    return out;
}

/** The committed text: Prettier's own JSON, so `format:check` is clean. */
export async function renderReference(api, root) {
    const path = resolve(root, 'docs/api', REFERENCE_FILE);
    const options = (await resolveConfig(path)) ?? {};
    return format(JSON.stringify(api, null, 2), { ...options, filepath: path });
}

/** Compares the file under `outDir` with `api`. Never writes. One line per problem. */
export async function checkReference(root, outDir, api) {
    const path = join(outDir, REFERENCE_FILE);
    if (!existsSync(path)) return [`${REFERENCE_FILE}: docs/api/${REFERENCE_FILE} is missing`];
    if (read(path) !== (await renderReference(api, root))) {
        return [`${REFERENCE_FILE}: docs/api/${REFERENCE_FILE} is stale`];
    }
    return [];
}

/** Writes the file under `outDir`. */
export async function writeReference(root, outDir, api) {
    const path = join(outDir, REFERENCE_FILE);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, await renderReference(api, root));
}
