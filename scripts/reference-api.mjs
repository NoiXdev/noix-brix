import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { format, resolveConfig } from 'prettier';
import {
    PACKAGES,
    componentApi,
    functionOf,
    leadingComment,
    moduleExports,
    oneLine,
    reactProgram,
    resolveModule,
    returnsElement,
    vueChecker,
} from './component-api.mjs';

// The reference data for everything the two component packages export that is not a component:
// functions, hooks, constants, and the one non-family component (React's `UiLabelsProvider`).
// `component-api.mjs` calls it: `pnpm api` writes `docs/api/reference/functions.json` beside the
// family files, and `pnpm api:check` fails on a stale file, on an entry with no description, and
// on a runtime export of a barrel or a subpath door that neither data set documents.
//
// The file lives one directory down on purpose: both playgrounds and the docs repository's sync
// read `docs/api/*.json` as families, and this file is not one.
//
// WHAT AN ENTRY IS: every runtime name a barrel (`src/index.ts`) or a subpath door exports that
// is not a component recorded in a family file. A name exported as a type, or declared as one, is
// not an entry; a non-family module's types are listed under its group's `types`, by name.
//
// ITS GROUP is the family whose `index.ts` the barrel or the door takes it from, else the module
// (`./labels`, `./toasts`, `./lib/updateCheck`, `./lib/sessionMonitor` or `./sessionMonitor`,
// `./lib/cn`). A name re-exported from another workspace package (`@noix-dev/brix-core`) is read
// at its definition there, through the checker, and listed under the door it is exported from.
// An export from any other module has no group: it is reported, not dropped.
//
// ITS KIND: `hook` for a function named `use…`, `component` for one that returns what React
// renders, `function` for anything else callable (a `cva` recipe included), else `constant`.
// The signature is the checker's, type parameters kept, on one line and at most 160 characters,
// else null; a constant's is its declared type, else its widened one. `value` is a constant's
// literal as written, when it is a string, a number or a boolean. The description is the first
// paragraph of the declaration's `/** … */` docblock; a `//` run is not one.

const require = createRequire(import.meta.url);
const ts = require('typescript');

export const SCHEMA = 1;
export const REFERENCE_FILE = 'reference/functions.json';
const MAX_SIGNATURE = 160;

/** The non-family modules, in the order their groups print, by path below `src/`. */
const MODULES = [
    { id: 'labels', title: 'Labels', paths: ['labels'] },
    { id: 'toasts', title: 'Toasts', paths: ['toasts'] },
    { id: 'update-check', title: 'Update check', paths: ['lib/updateCheck'] },
    {
        id: 'session-monitor',
        title: 'Session monitor',
        paths: ['lib/sessionMonitor', 'sessionMonitor'],
    },
    { id: 'class-names', title: 'Class names', paths: ['lib/cn'] },
];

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
    const components = join(src, 'components');
    const target =
        entry.from !== null && entry.from.startsWith('.') ? resolveModule(file, entry.from) : file;
    const inside = relative(components, target).split('/');
    if (inside[0] !== '..' && inside.length >= 2) return { family: inside[0] };
    const path = relative(src, target)
        .replace(/\.tsx?$/, '')
        .replace(/\/index$/, '');
    const module = MODULES.find((m) => m.paths.includes(path));
    return module ? { module } : {};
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
            'The functions, hooks and constants the two component packages export beside their components.',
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
                groupFor(place, importPath).entries.push(
                    readEntry(checker, entry.name, symbol, framework),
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
    const result = { api, runtime };
    collected.set(components, result);
    return result;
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
    for (const framework of ['vue', 'react']) {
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
