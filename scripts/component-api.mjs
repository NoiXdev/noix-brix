import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { familySignatures } from './family-facts.mjs';
import { checkReference, referenceApi, referenceGaps, writeReference } from './reference-api.mjs';
import { withoutComments } from './source-comments.mjs';

// The component API data the documentation renders: one `docs/api/<family>.json` per family,
// generated from the two component packages so that nobody types a prop table by hand.
// `pnpm api` writes the files, and `pnpm api:check` (and the suite) regenerates them into
// memory and fails, naming the family, on any file that differs, is missing, or has no family.
// Both also fail on a family the docs repository cannot take (`docsGaps`): one with no summary,
// or with no page in a component group of the Vue playground catalogue. That repository's sync
// refuses either and then copies nothing at all; a family with no React port is fine.
// `api:check` also fails on a public component, in either package, whose description is empty
// (`missingComponentDescriptions`): the reference would print it with nothing under its name.
//
// WHAT A FAMILY IS, and which families are ported, is what `family-facts.mjs` and
// `parity-check.mjs` say: a directory of `packages/<framework>/src/components/` that the
// barrel or the `exports` map reaches. An internal directory (`icon/`) gets no file.
//
// WHAT IS DOCUMENTED is what the public surface exports, and nothing else. The Vue barrel
// (`src/index.ts`) and every subpath door of `package.json`'s `exports` are read clause by
// clause: a name is a COMPONENT when it resolves to a `.vue` file's default export (Vue) or to
// a function whose call returns an element (React); a name exported with `type`, or declared
// as a type, is listed under `types`; any other value (a `cva` recipe, a constant, a helper
// function) is not in schema 1. A family that reaches the surface through the barrel and a door
// at once (`comments`) has an import path and optional peers per component; the package's
// `importPath` is the main component's and its `peers` the union.
//
// HOW EACH PACKAGE IS READ:
//   - Vue with `vue-component-meta`, which resolves the props, the required flags, the events,
//     the slots (a template-only slot included) and a default it can evaluate. Its type strings
//     are expanded (`"default" | "sm" | undefined`), so the type, the default and the comment
//     are taken from the component's own script wherever it declares them (`defineProps`,
//     `withDefaults`, a destructuring default, `defineEmits`, `defineSlots`, and an interface
//     or type alias of the same script); the checker's reading is the fallback for a member
//     declared elsewhere (a library's prop type). `class` and the other attributes every
//     component takes are the checker's `global` props and are never listed, and neither is a
//     DOM attribute a component types only for a strict template check (`passedThrough`).
//   - React with the TypeScript compiler API, over the package's own tsconfig. A prop is
//     listed when one of its declarations is outside `node_modules/@types/react` and the
//     TypeScript library, so an inherited DOM attribute never is; a library's own prop (a
//     part's option) is. Its type is the declared source text, its default the destructuring
//     default of the component's parameter, or, for a parameter taken whole, of a top-level
//     destructuring in the body from it or from a call handed it. `kind` is `callback` for an `on…` function,
//     `render` for a `ReactNode` or a function returning one, else `prop`.
//
// `source` names where a prop is declared: `brix`, or the engine package (`reka-ui`,
// `radix-ui`). An engine's prop stays listed, by name and type, with an empty description: its
// library's own wording is not this package's to print, and it is not counted as missing.
// Every Vue event carries `source` too: `brix` for one the script declares in a `defineEmits`
// type literal or through `defineModel`, else the package its `defineEmits<…Emits>()` type is
// imported from (`reka-ui`), with an empty description that is not counted, as for a prop. An
// `update:<model>` event that `defineModel` declares gets a sentence of its own, naming the model.
// `exposed` is what a Vue component hands out through `defineExpose`, or the members of the
// handle a React component's own `ref` prop is typed with.
//
// DESCRIPTIONS come from the source's comments: a `/** … */` docblock, or, failing one, the run
// of `//` lines directly above a member, because that is how much of this source documents a
// prop; a blank line ends the run, and a run that begins with a tool directive or a work note
// (`eslint-`, `@ts-`, `TODO`, `FIXME`) is no description. A component's description is the
// first paragraph of its docblock. The family's summary is the first sentence of the docblock at
// the top of its Vue `index.ts`, else of its eponymous component's (`data-table` ->
// `DataTable`), and otherwise empty: never another part's, never the React twin's. An empty
// summary fails both commands (above). `@domTarget <element>` in a component docblock says
// where other attributes land; without it `domTarget` is null.
//
// TYPES are one line each. A React engine prop keeps its declared type text when that is one
// line, at most 80 characters, free of the bivariance wrapper and free of indexed access
// (`FocusScopeProps['onMountAutoFocus']` names a library type a reader cannot resolve):
// `React.ReactNode` stays `React.ReactNode`. Otherwise it, like a Vue engine prop, takes the
// checker's type, without `| undefined` and without React's bivariance wrapper. The generator
// refuses a type string that still spans lines.
//
// DEFAULTS are what a declaration says, and nothing is inferred. A brix Vue `boolean` records
// `false`, the value Vue casts an absent one to, ONLY when nothing declares a default at all; a
// default declared as `undefined` (or `void 0`) records `"undefined"`. An engine's prop is never
// cast, because brix forwards only the props a caller passed and the engine's own default then
// applies: its default is read from the engine's compiled components in the package's `dist`
// (`__name`, and `props` as an object literal or a `mergeDefaults(…)` call whose spreads name a
// `const`), outside the `vapor/` copy. The search starts at the engine component the brix
// component renders and walks what that renders, through the components that declare the prop,
// nearest default first; only if that finds nothing is the component named by the `…Props`
// interface that declares the prop tried. No default found, two that disagree, or code that
// cannot be read records `null`. A string prints in single quotes, as brix's own do. A
// component name compiled twice with different defaults fails the run, naming both files. An
// exported PascalCase value the generator cannot read as a component fails the run, naming it.
//
// PEERS are the optional peer dependencies a component's module graph reaches, a type-only
// import included: the package ships source, so a consumer's type check resolves that import
// and needs the peer installed.
//
// `@slot <name> <props or -> - <text>` adds a slot the template cannot name (`cell:<key>`), or
// gives a declared one its description.
//
// EXAMPLES: `vue.example` and `react.example` are the text of `packages/<pkg>/examples/<family>.vue`
// or `.tsx`, exactly as on disk, or `null` when the family has no such file; the key comes last in
// its object, and a family not ported has no `react` at all. The directory also holds the suite
// and its setup, which are not examples. A file named after no family of its package fails the
// run, naming it. `exampleGaps` lists a family with no example in a package it is ported to, and an
// example longer than `MAX_EXAMPLE_LINES` lines; `api:check` fails on either.
//
// BLIND SPOTS: a slot whose name is computed is seen only through an `@slot` tag; a `//`
// comment that is a maintainer's note rather than a description is printed like any other; a
// non-component value export (a `cva` recipe, a constant, a helper) is not in schema 1: it is in
// `docs/api/reference/functions.json`, which `reference-api.mjs` generates and both commands
// write and check beside the family files.

const require = createRequire(import.meta.url);
const ts = require('typescript');

export const SCHEMA = 1;
export const OUT_DIR = 'docs/api';
export const MAX_EXAMPLE_LINES = 40;

const EXAMPLE_EXTENSION = { vue: '.vue', react: '.tsx' };

export const PACKAGES = {
    vue: {
        dir: 'packages/vue',
        barrel: 'packages/vue/src/index.ts',
        manifest: 'packages/vue/package.json',
        tsconfig: 'packages/vue/tsconfig.json',
    },
    react: {
        dir: 'packages/react',
        barrel: 'packages/react/src/index.ts',
        manifest: 'packages/react/package.json',
        tsconfig: 'packages/react/tsconfig.json',
    },
};

const PLAYGROUND = {
    catalogue: 'apps/playground/src/catalogue.ts',
    routes: 'apps/playground/src/routes.ts',
    reactPorted: 'apps/playground-react/src/portedPaths.ts',
    reactRoutes: 'apps/playground-react/src/routes.ts',
};

const read = (path) => readFileSync(path, 'utf8');
const parse = (path, text = read(path), kind = ts.ScriptKind.TS) =>
    ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);

/** `data-table` -> `DataTable`. */
const pascal = (name) => name.replace(/(^|-)([a-z])/g, (_, __, c) => c.toUpperCase());

// ---------------------------------------------------------------------------------------------
// Comments

/** The text of a `/** … *\/` docblock: paragraphs, and the tags apart. */
export function docblock(raw) {
    const lines = raw
        .replace(/^\/\*\*/, '')
        .replace(/\*\/$/, '')
        .split('\n')
        .map((line) => line.replace(/^\s*\* ?/, '').trimEnd());
    const body = [];
    /** Every tag in order, `[name, text]`; a repeated tag (`@slot`) is kept each time. */
    const tagList = [];
    for (const line of lines) {
        const match = /^@(\w+)\s*(.*)$/.exec(line.trim());
        if (match) tagList.push([match[1], match[2].trim()]);
        else if (tagList.length > 0) {
            const last = tagList[tagList.length - 1];
            if (line.trim() !== '') last[1] = `${last[1]} ${line.trim()}`.trim();
        } else body.push(line);
    }
    return { paragraphs: paragraphs(body), tags: Object.fromEntries(tagList), tagList };
}

/** Lines to paragraphs: a blank line splits, a line break inside a paragraph is a space. */
function paragraphs(lines) {
    const out = [];
    let current = [];
    for (const line of lines) {
        if (line.trim() === '') {
            if (current.length > 0) out.push(current.join(' '));
            current = [];
        } else current.push(line.trim());
    }
    if (current.length > 0) out.push(current.join(' '));
    return out;
}

/**
 * The comment directly above `node`: its docblock if the last comment before it is one, else
 * the run of `//` lines that ends on the line above it. A blank line ends a run.
 * @returns {{ paragraphs: string[], tags: Record<string, string>, jsdoc: boolean } | null}
 */
export function leadingComment(node) {
    const text = node.getSourceFile().getFullText();
    const ranges = ts.getLeadingCommentRanges(text, node.getFullStart()) ?? [];
    if (ranges.length === 0) return null;
    const last = ranges[ranges.length - 1];
    const gap = (range, next) => text.slice(range.end, next);
    if (/\n[ \t]*\n/.test(gap(last, node.getStart()))) return null;
    const raw = text.slice(last.pos, last.end);
    if (raw.startsWith('/**')) return { ...docblock(raw), jsdoc: true };
    if (!raw.startsWith('//')) return null;
    const run = [];
    for (let i = ranges.length - 1; i >= 0; i--) {
        const range = ranges[i];
        const piece = text.slice(range.pos, range.end);
        if (!piece.startsWith('//')) break;
        const next = i === ranges.length - 1 ? node.getStart() : ranges[i + 1].pos;
        if (/\n[ \t]*\n/.test(gap(range, next))) break;
        run.unshift(piece.replace(/^\/\/ ?/, ''));
    }
    // A tool directive or a work note is not a description, and neither is what follows it.
    if (run.length === 0 || /^(?:eslint-|TODO|FIXME|@ts-)/.test(run[0].trim())) return null;
    return { paragraphs: paragraphs(run), tags: {}, tagList: [], jsdoc: false };
}

const fullText = (comment) => (comment ? comment.paragraphs.join('\n\n') : '');
const firstParagraph = (comment) => comment?.paragraphs[0] ?? '';

/** The first sentence of a paragraph: up to the first `. ` outside backticks. */
export function firstSentence(text) {
    let inCode = false;
    for (let i = 0; i < text.length; i++) {
        if (text[i] === '`') inCode = !inCode;
        if (!inCode && text[i] === '.' && (i === text.length - 1 || /\s/.test(text[i + 1]))) {
            // `e.g.` and `i.e.` do not end a sentence.
            if (/\b(?:e\.g|i\.e|etc)$/.test(text.slice(0, i))) continue;
            return text.slice(0, i + 1);
        }
    }
    return text;
}

// ---------------------------------------------------------------------------------------------
// Export clauses

/**
 * The names a module exports, in source order, each with where it comes from:
 * `{ name, type, from, imported }`. `from` is the module specifier of a re-export or of the
 * import a local name came in by, `imported` the name it has there; a declaration of the
 * module itself has `from: null`.
 */
export function moduleExports(file) {
    const source = parse(file);
    const imports = new Map();
    const out = [];
    for (const statement of source.statements) {
        if (ts.isImportDeclaration(statement) && statement.importClause) {
            const from = statement.moduleSpecifier.text;
            const clause = statement.importClause;
            if (clause.name) imports.set(clause.name.text, { from, imported: 'default' });
            const bindings = clause.namedBindings;
            if (bindings && ts.isNamedImports(bindings)) {
                for (const element of bindings.elements) {
                    imports.set(element.name.text, {
                        from,
                        imported: (element.propertyName ?? element.name).text,
                    });
                }
            }
        }
    }
    for (const statement of source.statements) {
        if (ts.isExportDeclaration(statement)) {
            const from = statement.moduleSpecifier?.text ?? null;
            if (statement.exportClause === undefined) {
                throw new Error(`${file}: \`export *\` cannot be listed`);
            }
            if (!ts.isNamedExports(statement.exportClause)) {
                throw new Error(
                    `${file}: \`export * as ${statement.exportClause.name.text}\` cannot be listed`,
                );
            }
            for (const element of statement.exportClause.elements) {
                const local = (element.propertyName ?? element.name).text;
                const type = statement.isTypeOnly || element.isTypeOnly;
                if (from !== null) {
                    out.push({ name: element.name.text, type, from, imported: local });
                } else if (imports.has(local)) {
                    out.push({ name: element.name.text, type, ...imports.get(local) });
                } else {
                    out.push({ name: element.name.text, type, from: null, imported: local });
                }
            }
            continue;
        }
        if (ts.isExportAssignment(statement)) {
            throw new Error(`${file}: \`export default\` of an expression cannot be listed`);
        }
        const exported = ts.canHaveModifiers(statement)
            ? ts.getModifiers(statement)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
            : false;
        if (!exported) continue;
        const type = ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement);
        if (ts.isVariableStatement(statement)) {
            for (const declaration of statement.declarationList.declarations) {
                if (!ts.isIdentifier(declaration.name)) {
                    throw new Error(`${file}: a destructured \`export const\` cannot be listed`);
                }
                out.push({ name: declaration.name.text, type: false, from: null });
            }
        } else if (statement.name) {
            out.push({ name: statement.name.text, type, from: null });
        }
    }
    return out;
}

/** A relative specifier to a file: itself, `.ts`, `.tsx`, or the directory's `index.ts`. */
export function resolveModule(fromFile, specifier) {
    const base = resolve(dirname(fromFile), specifier);
    for (const path of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]) {
        if (existsSync(path) && !readdirSafe(path)) return path;
    }
    throw new Error(`${fromFile}: cannot resolve ${specifier}`);
}

const readdirSafe = (path) => {
    try {
        readdirSync(path);
        return true;
    } catch {
        return false;
    }
};

/**
 * Follows an exported name to where it is defined: `{ file, name }`, where a `.vue` file's
 * component is `{ file: 'X.vue', name: 'default' }`.
 */
export function definition(file, name, seen = new Set()) {
    const key = `${file}#${name}`;
    if (seen.has(key)) throw new Error(`${key}: circular re-export`);
    seen.add(key);
    if (file.endsWith('.vue')) return { file, name };
    const entry = moduleExports(file).find((e) => e.name === name);
    if (entry === undefined) throw new Error(`${file} does not export ${name}`);
    if (entry.from === null) return { file, name: entry.imported ?? name };
    if (!entry.from.startsWith('.')) return { file, name, external: entry.from };
    return definition(resolveModule(file, entry.from), entry.imported, seen);
}

/**
 * The public names of one package, per family, in the order the barrel and the doors list
 * them: `{ name, type, importPath, door, file }`.
 */
function publicNames(root, config, families) {
    const manifest = JSON.parse(read(resolve(root, config.manifest)));
    const entries = [[manifest.name, resolve(root, config.barrel), null]];
    for (const [key, target] of Object.entries(manifest.exports ?? {})) {
        if (key === '.' || typeof target !== 'string' || !/\.tsx?$/.test(target)) continue;
        entries.push([`${manifest.name}/${key.slice(2)}`, resolve(root, config.dir, target), key]);
    }
    const components = resolve(root, config.dir, 'src/components');
    /** @type {Map<string, object[]>} */
    const byFamily = new Map(families.map((family) => [family, []]));
    for (const [importPath, file, door] of entries) {
        for (const entry of moduleExports(file)) {
            if (entry.from === null || !entry.from.startsWith('.')) continue;
            const target = resolveModule(file, entry.from);
            const inside = relative(components, target).split('/');
            if (inside[0] === '..' || inside.length < 2) continue;
            const family = inside[0];
            if (!byFamily.has(family)) continue;
            byFamily.get(family).push({
                name: entry.name,
                type: entry.type,
                importPath,
                door,
                file: target,
                imported: entry.imported,
            });
        }
    }
    return { byFamily, packageName: manifest.name, manifest };
}

// ---------------------------------------------------------------------------------------------
// Optional peers

const BARE = /(?:(?<![:\w$.])from\s*|\bimport\s*\(?\s*)(['"])([^'"]+)\1/g;

/** Bare packages a module graph reaches, through relative `.ts` and `.vue` imports. */
function reachedPackages(entry) {
    const found = new Set();
    const queue = [entry];
    const seen = new Set();
    while (queue.length > 0) {
        const file = queue.pop();
        if (seen.has(file)) continue;
        seen.add(file);
        // A type-only import counts: the package ships source, so a consumer's type check
        // resolves it and needs the peer installed.
        for (const [, , spec] of withoutComments(read(file)).matchAll(BARE)) {
            if (spec.startsWith('.')) {
                try {
                    queue.push(resolveModule(file, spec));
                } catch {
                    // A stylesheet or JSON import: no module graph behind it.
                }
                continue;
            }
            const parts = spec.split('/');
            found.add(spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]);
        }
    }
    return found;
}

function optionalPeers(manifest, doorFiles) {
    const optional = new Set(
        Object.entries(manifest.peerDependenciesMeta ?? {})
            .filter(([, meta]) => meta?.optional)
            .map(([name]) => name),
    );
    const peers = new Set();
    for (const file of doorFiles) {
        for (const name of reachedPackages(file)) if (optional.has(name)) peers.add(name);
    }
    return [...peers].sort();
}

// ---------------------------------------------------------------------------------------------
// The playground table

/** The object literals of the array a module exports as `name`. */
function exportedArray(file, name) {
    const source = parse(file);
    let found = null;
    const visit = (node) => {
        if (
            ts.isVariableDeclaration(node) &&
            ts.isIdentifier(node.name) &&
            node.name.text === name &&
            node.initializer
        ) {
            let init = node.initializer;
            while (ts.isSatisfiesExpression(init) || ts.isAsExpression(init))
                init = init.expression;
            if (ts.isArrayLiteralExpression(init)) found = init;
        }
        if (found === null) ts.forEachChild(node, visit);
    };
    visit(source);
    if (found === null) throw new Error(`${file}: found no array \`${name}\``);
    return found.elements;
}

/** A string property of an object literal. */
function stringProperty(object, key) {
    if (!ts.isObjectLiteralExpression(object)) return undefined;
    for (const property of object.properties) {
        if (
            ts.isPropertyAssignment(property) &&
            property.name.getText() === key &&
            ts.isStringLiteralLike(property.initializer)
        ) {
            return property.initializer.text;
        }
    }
    return undefined;
}

/**
 * The paths each playground serves a family at, and every route path of each, read from the
 * playgrounds' own tables: the Vue routes and the `family` their view hands its `FamilyPage`;
 * the React reference's `portedPages`, each held to its `routes.ts`.
 */
export function playgroundTable(root) {
    const routesFile = resolve(root, PLAYGROUND.routes);
    const vue = new Map();
    const vueRoutes = new Set();
    const vueRouteNames = new Map();
    for (const route of exportedArray(routesFile, 'routes')) {
        const path = stringProperty(route, 'path');
        const name = stringProperty(route, 'name');
        if (path === undefined) continue;
        vueRoutes.add(path);
        const view = /import\(\s*['"]([^'"]+\.vue)['"]\s*\)/.exec(route.getText())?.[1];
        if (view === undefined) continue;
        const family = /\bfamily="([^"]+)"/.exec(read(resolve(dirname(routesFile), view)))?.[1];
        if (family !== undefined && !vue.has(family)) {
            vue.set(family, path);
            vueRouteNames.set(family, name);
        }
    }
    const reactRoutes = new Set();
    for (const route of exportedArray(resolve(root, PLAYGROUND.reactRoutes), 'routes')) {
        const path = stringProperty(route, 'path');
        if (path !== undefined) reactRoutes.add(path);
    }
    const react = new Map();
    for (const page of exportedArray(resolve(root, PLAYGROUND.reactPorted), 'portedPages')) {
        const path = stringProperty(page, 'path');
        const family = stringProperty(page, 'family');
        if (family === undefined) continue;
        if (!reactRoutes.has(path)) {
            throw new Error(
                `${PLAYGROUND.reactPorted}: ${path} (family "${family}") is not a route of ${PLAYGROUND.reactRoutes}`,
            );
        }
        react.set(family, path);
    }
    return { vue, react, vueRoutes, reactRoutes, vueRouteNames };
}

/** Route name -> `{ title, group }`, from the Vue catalogue's family groups. */
function catalogueEntries(root) {
    const out = new Map();
    for (const group of exportedArray(resolve(root, PLAYGROUND.catalogue), 'catalogue')) {
        const title = stringProperty(group, 'title');
        const entries = group.properties.find(
            (p) => ts.isPropertyAssignment(p) && p.name.getText() === 'entries',
        )?.initializer;
        if (!entries || !ts.isArrayLiteralExpression(entries)) continue;
        for (const entry of entries.elements) {
            let name;
            let route;
            if (ts.isCallExpression(entry)) {
                [name, route] = entry.arguments.map((a) =>
                    ts.isStringLiteralLike(a) ? a.text : undefined,
                );
            } else {
                name = stringProperty(entry, 'name');
                route = stringProperty(entry, 'route');
            }
            if (route !== undefined && name !== undefined)
                out.set(route, { title: name, group: title });
        }
    }
    return out;
}

// ---------------------------------------------------------------------------------------------
// Vue

/** The script blocks of an SFC, each parsed. */
function scriptBlocks(file) {
    const text = read(file);
    const blocks = [];
    for (const match of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
        blocks.push({
            setup: /\bsetup\b/.test(match[1]),
            // A generic component's type parameters, as its `generic` attribute writes them.
            generic:
                /\bgeneric\s*=\s*(?:"([^"]*)"|'([^']*)')/
                    .exec(match[1])
                    ?.slice(1)
                    .find((text) => text !== undefined) ?? null,
            source: parse(`${file}.${blocks.length}.ts`, match[2]),
            file,
        });
    }
    return blocks;
}

/** Every call of `callee` in a source file. */
function calls(source, callee) {
    const out = [];
    const visit = (node) => {
        if (
            ts.isCallExpression(node) &&
            ts.isIdentifier(node.expression) &&
            node.expression.text === callee
        ) {
            out.push(node);
        }
        ts.forEachChild(node, visit);
    };
    visit(source);
    return out;
}

/**
 * The members of a type node, following an interface or type alias of the same blocks, or one a
 * block imports from a relative `.ts` module (a family's `props.ts`). A member written behind
 * `/* @vue-ignore *\/` is the attributes the component hands on, never its own props.
 */
function typeMembers(typeNode, blocks) {
    if (typeNode === undefined || ignoredByVue(typeNode)) return [];
    if (ts.isTypeLiteralNode(typeNode)) return [...typeNode.members];
    if (ts.isIntersectionTypeNode(typeNode)) {
        return typeNode.types
            .filter((t) => !ignoredByVue(t))
            .flatMap((t) => typeMembers(t, blocks));
    }
    if (ts.isParenthesizedTypeNode(typeNode)) return typeMembers(typeNode.type, blocks);
    if (ts.isTypeReferenceNode(typeNode) && ts.isIdentifier(typeNode.typeName)) {
        return namedMembers(typeNode.typeName.text, blocks, new Set());
    }
    return [];
}

/** Whether a type node is written behind a `@vue-ignore` comment. */
function ignoredByVue(node) {
    return node.getSourceFile().text.slice(node.pos, node.getStart()).includes('@vue-ignore');
}

/** The members of the interface or type alias `name` declares, or imports from a `.ts` module. */
function namedMembers(name, blocks, seen) {
    for (const { source } of blocks) {
        for (const statement of source.statements) {
            if (ts.isInterfaceDeclaration(statement) && statement.name.text === name) {
                return [...statement.members];
            }
            if (ts.isTypeAliasDeclaration(statement) && statement.name.text === name) {
                return typeMembers(statement.type, blocks);
            }
        }
    }
    for (const { source, file } of blocks) {
        for (const statement of source.statements) {
            if (!ts.isImportDeclaration(statement)) continue;
            const bindings = statement.importClause?.namedBindings;
            if (!bindings || !ts.isNamedImports(bindings)) continue;
            const element = bindings.elements.find((e) => e.name.text === name);
            if (element === undefined) continue;
            const specifier = statement.moduleSpecifier.text;
            if (!specifier.startsWith('.') || specifier.endsWith('.vue')) return [];
            const target = resolveModule(file, specifier);
            const imported = (element.propertyName ?? element.name).text;
            if (seen.has(`${target}#${imported}`)) return [];
            seen.add(`${target}#${imported}`);
            return namedMembers(imported, [{ source: parse(target), file: target }], seen);
        }
    }
    return [];
}

const memberName = (member) =>
    member.name && (ts.isIdentifier(member.name) || ts.isStringLiteralLike(member.name))
        ? member.name.text
        : undefined;

/** The statement a node sits in, at the top level of its block. */
function topStatement(node) {
    let current = node;
    while (current.parent && !ts.isSourceFile(current.parent)) current = current.parent;
    return current;
}

/** A `.vue` component's own docblock, by the rule `vueScript` reads it with; null when none. */
export const vueDocComment = (file) => vueScript(file).docComment;

/** What a component's own script says about its props, events, slots and itself. */
function vueScript(file) {
    const blocks = scriptBlocks(file);
    const props = new Map();
    const defaults = new Map();
    const events = new Map();
    const slots = new Map();
    // `defineModel` declares a prop and its `update:` event at once; the event takes the model's
    // comment. An emits type imported from a package names the engine whose events those are.
    const models = new Map();
    let emitsSource = 'brix';
    for (const block of blocks) {
        for (const call of calls(block.source, 'defineProps')) {
            for (const member of typeMembers(call.typeArguments?.[0], blocks)) {
                const name = memberName(member);
                if (name === undefined) continue;
                props.set(name, {
                    type: member.type ? member.type.getText() : undefined,
                    comment: leadingComment(member),
                });
            }
            const parent = call.parent;
            if (
                ts.isCallExpression(parent) &&
                ts.isIdentifier(parent.expression) &&
                parent.expression.text === 'withDefaults' &&
                parent.arguments[1] &&
                ts.isObjectLiteralExpression(parent.arguments[1])
            ) {
                for (const property of parent.arguments[1].properties) {
                    if (ts.isPropertyAssignment(property)) {
                        defaults.set(property.name.getText(), property.initializer.getText());
                    } else if (ts.isMethodDeclaration(property)) {
                        defaults.set(property.name.getText(), property.getText());
                    }
                }
            }
            if (ts.isVariableDeclaration(parent) && ts.isObjectBindingPattern(parent.name)) {
                for (const element of parent.name.elements) {
                    if (element.initializer) {
                        defaults.set(
                            (element.propertyName ?? element.name).getText(),
                            element.initializer.getText(),
                        );
                    }
                }
            }
        }
        for (const call of calls(block.source, 'defineModel')) {
            const [first] = call.arguments;
            const name = first && ts.isStringLiteralLike(first) ? first.text : 'modelValue';
            models.set(name, leadingComment(topStatement(call)));
        }
        for (const call of calls(block.source, 'defineEmits')) {
            const engine = importedPackage(call.typeArguments?.[0], blocks);
            if (engine !== undefined) emitsSource = engine;
            for (const member of typeMembers(call.typeArguments?.[0], blocks)) {
                if (ts.isCallSignatureDeclaration(member)) {
                    const [first, ...rest] = member.parameters;
                    const literal = first?.type;
                    if (literal && ts.isLiteralTypeNode(literal)) {
                        events.set(literal.literal.text, {
                            payload: rest.map((p) => p.getText()).join(', '),
                            comment: leadingComment(member),
                        });
                    }
                } else if (memberName(member) !== undefined) {
                    const tuple = member.type;
                    events.set(memberName(member), {
                        payload:
                            tuple && ts.isTupleTypeNode(tuple)
                                ? tuple.elements.map((e) => e.getText()).join(', ')
                                : undefined,
                        comment: leadingComment(member),
                    });
                }
            }
        }
        for (const call of calls(block.source, 'defineSlots')) {
            for (const member of typeMembers(call.typeArguments?.[0], blocks)) {
                const name = memberName(member);
                if (name === undefined) continue;
                let slotProps;
                if (ts.isMethodSignature(member)) slotProps = member.parameters[0]?.type?.getText();
                else if (member.type && ts.isFunctionTypeNode(member.type)) {
                    slotProps = member.type.parameters[0]?.type?.getText();
                }
                slots.set(name, { props: slotProps ?? '', comment: leadingComment(member) });
            }
        }
    }
    // The component's docblock is the first of `<script setup>` (else of `<script>`) that
    // stands alone, set apart by a blank line, or heads an import or the statement that
    // declares the component (`defineProps`, `withDefaults`, `defineOptions`, …), `//` notes
    // between them allowed. A docblock heading a function or a constant documents that.
    // What `defineExpose` may hand out: the comment on each top-level function or constant.
    const locals = new Map();
    for (const block of blocks) {
        for (const statement of block.source.statements) {
            if (ts.isFunctionDeclaration(statement) && statement.name) {
                locals.set(statement.name.text, leadingComment(statement));
            } else if (ts.isVariableStatement(statement)) {
                for (const declaration of statement.declarationList.declarations) {
                    if (ts.isIdentifier(declaration.name)) {
                        locals.set(declaration.name.text, leadingComment(statement));
                    }
                }
            }
        }
    }
    // What `defineExpose` hands out, read from a generic component's script: the checker gives
    // nothing for one (its exposed members keep a value declaration, which it filters out). A
    // member's type is its local's, as written. Not read for any other component.
    const generic = blocks.some((block) => block.generic !== null);
    const exposes = [];
    for (const block of generic ? blocks : []) {
        for (const call of calls(block.source, 'defineExpose')) {
            const [literal] = call.arguments;
            if (literal === undefined || !ts.isObjectLiteralExpression(literal)) continue;
            for (const property of literal.properties) {
                const name = memberName(property);
                if (name === undefined) continue;
                const local = ts.isShorthandPropertyAssignment(property)
                    ? name
                    : ts.isPropertyAssignment(property) && ts.isIdentifier(property.initializer)
                      ? property.initializer.text
                      : undefined;
                exposes.push({ name, local, type: localType(blocks, local) });
            }
        }
    }
    let docComment = null;
    for (const block of [...blocks].sort((a, b) => Number(b.setup) - Number(a.setup))) {
        docComment = standaloneDocblock(block.source);
        if (docComment !== null) break;
    }
    return {
        props,
        defaults,
        events,
        slots,
        models,
        emitsSource,
        docComment,
        locals,
        exposes,
        generic,
        typeParameters: typeParameters(file, blocks),
    };
}

/**
 * A generic component's type parameters that are a choice of words, by name: what each may be
 * (its constraint, a type alias of a relative module expanded once) and its default, as written
 * (`wordParameter`); empty for any other component.
 */
function typeParameters(file, blocks) {
    const out = new Map();
    const text = blocks.find((block) => block.generic !== null)?.generic;
    if (text === undefined) return out;
    const parsed = parse(`${file}.generic.ts`, `function f<${text}>() {}`);
    const fn = parsed.statements[0];
    for (const parameter of fn.typeParameters ?? []) {
        const constraint = parameter.constraint;
        const read =
            constraint &&
            wordParameter(
                expandAlias(file, blocks, constraint),
                parameter.default?.getText() ?? null,
            );
        if (read) out.set(parameter.name.text, read);
    }
    return out;
}

/**
 * A type written out: a bare name a block imports from a relative module, whose type alias there
 * is expanded once; anything else as written.
 */
function expandAlias(file, blocks, typeNode) {
    const written = typeNode.getText();
    if (!ts.isTypeReferenceNode(typeNode) || !ts.isIdentifier(typeNode.typeName)) return written;
    const name = typeNode.typeName.text;
    for (const { source } of blocks) {
        for (const statement of source.statements) {
            if (!ts.isImportDeclaration(statement)) continue;
            const from = statement.moduleSpecifier.text;
            const bindings = statement.importClause?.namedBindings;
            if (!from.startsWith('.') || !bindings || !ts.isNamedImports(bindings)) continue;
            const element = bindings.elements.find((e) => e.name.text === name);
            if (element === undefined) continue;
            const original = (element.propertyName ?? element.name).text;
            const target = resolve(dirname(file), `${from}.ts`);
            if (!existsSync(target)) return written;
            const module = parse(target, read(target));
            for (const own of module.statements) {
                if (ts.isTypeAliasDeclaration(own) && own.name.text === original) {
                    return own.type.getText();
                }
            }
            return written;
        }
    }
    return written;
}

/** A function's type as written: `(a: A) => R`, its return `void` when none is written. */
const signatureText = (fn) =>
    `(${fn.parameters.map((p) => p.getText()).join(', ')}) => ${fn.type?.getText() ?? 'void'}`;

/**
 * The type of a top-level local as its declaration writes it: a function's signature, a
 * constant's annotation, a ref's type argument (`shallowRef<T>()`), an arrow's signature, or ''
 * where nothing is written.
 */
function localType(blocks, name) {
    if (name === undefined) return '';
    for (const { source } of blocks) {
        for (const statement of source.statements) {
            if (ts.isFunctionDeclaration(statement) && statement.name?.text === name) {
                return signatureText(statement);
            }
            if (!ts.isVariableStatement(statement)) continue;
            for (const declaration of statement.declarationList.declarations) {
                if (!ts.isIdentifier(declaration.name) || declaration.name.text !== name) continue;
                if (declaration.type) return declaration.type.getText();
                const init = declaration.initializer;
                if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
                    return signatureText(init);
                }
                if (init && ts.isCallExpression(init) && init.typeArguments?.length === 1) {
                    return init.typeArguments[0].getText();
                }
                return '';
            }
        }
    }
    return '';
}

/**
 * The package a type reference is imported from, when it is a bare specifier (`reka-ui`), looked
 * through intersections and parentheses; `undefined` for a local or relative type.
 */
function importedPackage(typeNode, blocks) {
    if (typeNode === undefined) return undefined;
    if (ts.isIntersectionTypeNode(typeNode)) {
        for (const t of typeNode.types) {
            const found = importedPackage(t, blocks);
            if (found !== undefined) return found;
        }
        return undefined;
    }
    if (ts.isParenthesizedTypeNode(typeNode)) return importedPackage(typeNode.type, blocks);
    if (!ts.isTypeReferenceNode(typeNode) || !ts.isIdentifier(typeNode.typeName)) return undefined;
    const name = typeNode.typeName.text;
    for (const { source } of blocks) {
        for (const statement of source.statements) {
            if (!ts.isImportDeclaration(statement)) continue;
            const bindings = statement.importClause?.namedBindings;
            if (!bindings || !ts.isNamedImports(bindings)) continue;
            if (!bindings.elements.some((e) => e.name.text === name)) continue;
            const specifier = statement.moduleSpecifier.text;
            if (specifier.startsWith('.') || specifier.startsWith('/')) return undefined;
            const parts = specifier.split('/');
            return specifier.startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
        }
    }
    return undefined;
}

const DECLARES_COMPONENT =
    /\b(?:defineProps|withDefaults|defineOptions|defineEmits|defineSlots)\s*[<(]/;

function standaloneDocblock(source) {
    const text = source.getFullText();
    const nodes = [...source.statements, source.endOfFileToken];
    for (const node of nodes) {
        const ranges = ts.getLeadingCommentRanges(text, node.getFullStart()) ?? [];
        for (let i = 0; i < ranges.length; i++) {
            const raw = text.slice(ranges[i].pos, ranges[i].end);
            if (!raw.startsWith('/**')) continue;
            const next = i + 1 < ranges.length ? ranges[i + 1].pos : node.getStart();
            const standalone =
                /\n[ \t]*\n/.test(text.slice(ranges[i].end, next)) ||
                node.kind === ts.SyntaxKind.EndOfFileToken;
            // Heads the statement, `//` notes between them allowed, and that statement is the
            // component's own declaration or an import, which nobody documents.
            const heads =
                ranges
                    .slice(i + 1)
                    .every((range) => text.slice(range.pos, range.end).startsWith('//')) &&
                (ts.isImportDeclaration(node) || DECLARES_COMPONENT.test(node.getText()));
            if (standalone || heads) return { ...docblock(raw), jsdoc: true };
        }
    }
    return null;
}

/**
 * The package a declaration lives in: `brix` for this repository's own source, else the name
 * of the package under the last `node_modules/` of its path (`reka-ui`, `radix-ui`, ...).
 */
export function declarationSource(fileName) {
    const at = fileName.lastIndexOf('/node_modules/');
    if (at === -1) return 'brix';
    const parts = fileName.slice(at + '/node_modules/'.length).split('/');
    const name = parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
    // A Radix part's types live in `@radix-ui/react-<part>`; the package brix depends on is
    // `radix-ui`, which re-exports them.
    return name.startsWith('@radix-ui/') ? 'radix-ui' : name;
}

/**
 * `@slot <name> <props-type or -> - <description>` tags: slots a template cannot declare by
 * name (`cell:<key>`), or a description for one it does.
 */
function slotTags(comment) {
    const out = [];
    for (const [tag, text] of comment?.tagList ?? []) {
        if (tag !== 'slot') continue;
        const match = /^(\S+)\s+(-|.+?)\s+-\s+([\s\S]*)$/.exec(text);
        if (match === null)
            throw new Error(`a @slot tag must read "<name> <props or -> - <text>": ${text}`);
        out.push({
            name: match[1],
            props: match[2] === '-' ? '' : oneLine(match[2]),
            description: match[3].trim(),
        });
    }
    return out;
}

/**
 * The family's own docblock: a `/** … *\/` at the top of its Vue `index.ts`, before the first
 * statement, standing alone or heading an import or a re-export. The first paragraph, or ''.
 */
function familyDocblock(file) {
    if (!existsSync(file)) return '';
    const source = parse(file);
    const text = source.getFullText();
    const first = source.statements[0] ?? source.endOfFileToken;
    const ranges = ts.getLeadingCommentRanges(text, first.getFullStart()) ?? [];
    const range = ranges[0];
    if (range === undefined) return '';
    const raw = text.slice(range.pos, range.end);
    if (!raw.startsWith('/**')) return '';
    const next = ranges[1]?.pos ?? first.getStart();
    const standalone =
        /\n[ \t]*\n/.test(text.slice(range.end, next)) ||
        first.kind === ts.SyntaxKind.EndOfFileToken;
    const heads =
        ts.isImportDeclaration(first) ||
        (ts.isExportDeclaration(first) && first.moduleSpecifier !== undefined);
    return standalone || heads ? (docblock(raw).paragraphs[0] ?? '') : '';
}

/**
 * Vue casts an absent optional `boolean` prop to `false`, so that is a brix prop's default, but
 * only when no default is declared at all: one declared as `undefined` keeps the prop
 * uncontrolled, and is recorded as such. An engine's prop is never cast: it records what the
 * engine declares, else `null`, because brix forwards only the props a caller passed and the
 * engine's own default then applies.
 */
const booleanDefault = (type, required, declared, source) =>
    declared === undefined
        ? source === 'brix' && !required && oneLine(type) === 'boolean'
            ? 'false'
            : null
        : noUndefined(declared);

/** One line: whitespace collapsed, so no type string breaks a table row. */
export const oneLine = (text) => text.replace(/\s+/g, ' ').trim();

/**
 * An engine's type as the checker prints it, on one line and without `| undefined`. The
 * bivariance wrapper React's own types use for handlers is reduced to the signature it wraps.
 */
function engineType(text) {
    let out = oneLine(text).replace(/ \| undefined$/, '');
    const wrapped = /bivarianceHack\s*\(([^)]*)\)\s*:\s*([^;}]+?)\s*;?\s*\}/.exec(out);
    if (wrapped) out = `(${wrapped[1]}) => ${wrapped[2].trim()}`;
    // The same handler type met through two of the library's prop types: `(A) & (A)` is `A`.
    const twice = /^\((.+)\) & \(\1\)$/.exec(out);
    return twice ? twice[1] : out;
}

/** Per engine package root: compiled component name -> what its `props` declare. */
const engineDefaults = new Map();

/**
 * The default an engine declares at runtime for a prop, or `null` when it cannot be read. Its
 * types are bundled `.d.ts` files that carry no defaults, so the compiled components in the
 * package's `dist` are read instead (`__name`, and `props` as an object literal or a
 * `mergeDefaults(…)` call). The search starts at the engine component the brix component
 * renders (`DropdownMenuSubContent` for a prop typed `DropdownMenuSubContentProps`) and walks the
 * components it renders in turn, through those that declare the prop, and the nearest declared
 * default wins. Only when that finds nothing is the component named by the `…Props` interface
 * that declares the prop tried the same way (`PopperContent`). Nothing is inferred: no default
 * found, two that disagree at one depth, or a `props` that cannot be read are all `null`.
 * @returns {string | null}
 */
function engineDefault(name, declaration, rendered) {
    if (declaration === undefined) return null;
    const file = declaration.file;
    const at = file.lastIndexOf('/node_modules/');
    if (at === -1) return null;
    const parts = file.slice(at + '/node_modules/'.length).split('/');
    const packageName = parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
    const packageDir = join(file.slice(0, at), 'node_modules', packageName);
    if (!engineDefaults.has(packageDir))
        engineDefaults.set(packageDir, runtimeDefaults(packageDir));
    const index = engineDefaults.get(packageDir);
    const fromRendered = chainDefault(index, rendered, name);
    if (fromRendered !== undefined) return fromRendered;
    const before = read(file).slice(0, declaration.range[0]);
    const owner = [...before.matchAll(/\b(?:interface|type)\s+([A-Za-z_$][\w$]*?)Props\b/g)].pop();
    if (owner === undefined) return null;
    return chainDefault(index, [owner[1]], name) ?? null;
}

/**
 * Breadth first from `starts`, through the components that declare `name`: the first depth that
 * declares a default for it answers. `undefined` when none does; `null` when one depth disagrees
 * with itself or holds a component whose `props` could not be read.
 */
function chainDefault(index, starts, name) {
    const declares = (n) =>
        index.has(n) && (index.get(n).declared.has(name) || index.get(n).unknown);
    let level = [...new Set(starts)].filter(declares);
    const seen = new Set(level);
    while (level.length > 0) {
        const found = new Set();
        for (const n of level) {
            const component = index.get(n);
            if (component.defaults.has(name)) found.add(component.defaults.get(name));
            else if (component.unknown) return null;
        }
        if (found.size === 1) return [...found][0];
        if (found.size > 1) return null;
        level = level
            .flatMap((n) => index.get(n).children)
            .filter((n) => !seen.has(n) && declares(n));
        for (const n of level) seen.add(n);
    }
    return undefined;
}

/**
 * Every compiled component of a package's `dist`, outside its `vapor/` copy: `__name` -> the
 * props it declares, their default text, the engine components it imports, and whether its
 * `props` could be read. A name compiled twice with different defaults fails the run.
 */
export function runtimeDefaults(packageDir) {
    const index = new Map();
    const dist = join(packageDir, 'dist');
    if (!existsSync(dist)) return index;
    const files = [];
    const walk = (dir) => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
            const full = join(dir, entry.name);
            if (entry.isDirectory()) {
                if (entry.name !== 'vapor') walk(full);
            } else if (entry.name.endsWith('.js')) files.push(full);
        }
    };
    walk(dist);
    const modules = new Map();
    const module = (file) => {
        if (!modules.has(file)) modules.set(file, compiledModule(file));
        return modules.get(file);
    };
    for (const file of files) {
        if (!read(file).includes('__name')) continue;
        for (const component of compiledComponents(file, module)) {
            const earlier = index.get(component.name);
            if (earlier === undefined) {
                index.set(component.name, component);
                continue;
            }
            const same = (a, b) =>
                a.unknown === b.unknown &&
                JSON.stringify([...a.defaults].sort()) === JSON.stringify([...b.defaults].sort());
            if (!same(earlier, component))
                throw new Error(
                    `${component.name} is compiled twice with different prop defaults: ` +
                        `${earlier.file} and ${component.file}`,
                );
        }
    }
    return index;
}

/** A compiled module: its top-level `const` object literals and its named relative imports. */
function compiledModule(file) {
    const source = ts.createSourceFile(
        file,
        read(file),
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.JS,
    );
    const consts = new Map();
    const imports = new Map();
    for (const statement of source.statements) {
        if (ts.isVariableStatement(statement))
            for (const d of statement.declarationList.declarations)
                if (ts.isIdentifier(d.name) && d.initializer)
                    consts.set(d.name.text, d.initializer);
        if (
            ts.isImportDeclaration(statement) &&
            ts.isStringLiteral(statement.moduleSpecifier) &&
            statement.moduleSpecifier.text.startsWith('.') &&
            statement.importClause?.namedBindings &&
            ts.isNamedImports(statement.importClause.namedBindings)
        )
            for (const element of statement.importClause.namedBindings.elements)
                imports.set(element.name.text, {
                    file: resolve(dirname(file), statement.moduleSpecifier.text),
                    name: (element.propertyName ?? element.name).text,
                });
    }
    return { source, consts, imports };
}

/**
 * A compiled default as text, string literals in single quotes as brix's own defaults print.
 * A name is followed to a `const` of the same module; any other expression that is not a
 * literal, a function or an array or object literal cannot be read, and is `null`.
 */
function defaultText(node, consts, depth = 0) {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
        return `'${node.text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
    if (ts.isIdentifier(node)) {
        if (node.text === 'undefined') return 'undefined';
        const target = consts.get(node.text);
        return target && depth < 4 ? defaultText(target, consts, depth + 1) : null;
    }
    const readable =
        ts.isNumericLiteral(node) ||
        ts.isVoidExpression(node) ||
        ts.isArrowFunction(node) ||
        ts.isFunctionExpression(node) ||
        ts.isArrayLiteralExpression(node) ||
        ts.isObjectLiteralExpression(node) ||
        (ts.isPrefixUnaryExpression(node) && ts.isNumericLiteral(node.operand)) ||
        [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(
            node.kind,
        );
    return readable ? node.getText() : null;
}

const keyOf = (name) => name.getText().replace(/['"]/g, '');

function compiledComponents(file, module) {
    const { source, imports, consts: ownConsts } = module(file);
    // The engine components this module renders: what it imports as `X_default`.
    const children = [...imports.keys()]
        .filter((local) => local.endsWith('_default'))
        .map((local) => local.slice(0, -'_default'.length));
    // A `mergeDefaults` second argument: an object literal whose spreads name a `const` here or
    // in a module this one imports. Anything else cannot be read reliably.
    const defaultsOf = (node, from, depth = 0) => {
        if (!ts.isObjectLiteralExpression(node) || depth > 4) return null;
        const out = new Map();
        for (const p of node.properties) {
            if (ts.isPropertyAssignment(p))
                out.set(keyOf(p.name), defaultText(p.initializer, module(from).consts));
            else if (ts.isSpreadAssignment(p) && ts.isIdentifier(p.expression)) {
                const { consts, imports: named } = module(from);
                let target;
                let targetFile = from;
                if (consts.has(p.expression.text)) target = consts.get(p.expression.text);
                else if (named.has(p.expression.text)) {
                    const link = named.get(p.expression.text);
                    targetFile = link.file;
                    if (existsSync(targetFile)) target = module(targetFile).consts.get(link.name);
                }
                const spread = target ? defaultsOf(target, targetFile, depth + 1) : null;
                if (spread === null) return null;
                for (const [k, v] of spread) out.set(k, v);
            } else return null;
        }
        return out;
    };
    const components = [];
    const property = (object, key) =>
        object.properties.find((p) => ts.isPropertyAssignment(p) && keyOf(p.name) === key);
    const visit = (node) => {
        if (ts.isObjectLiteralExpression(node)) {
            const named = property(node, '__name');
            const props = property(node, 'props');
            if (named && ts.isStringLiteralLike(named.initializer) && props) {
                let declaredProps = props.initializer;
                let merged = new Map();
                let unknown = false;
                if (
                    ts.isCallExpression(declaredProps) &&
                    ts.isIdentifier(declaredProps.expression) &&
                    declaredProps.expression.text === 'mergeDefaults' &&
                    declaredProps.arguments.length === 2
                ) {
                    merged = defaultsOf(declaredProps.arguments[1], file);
                    if (merged === null) {
                        merged = new Map();
                        unknown = true;
                    }
                    declaredProps = declaredProps.arguments[0];
                }
                const declared = new Set();
                const defaults = new Map();
                if (!ts.isObjectLiteralExpression(declaredProps)) unknown = true;
                else
                    for (const prop of declaredProps.properties) {
                        if (!ts.isPropertyAssignment(prop)) {
                            unknown = true;
                            continue;
                        }
                        const key = keyOf(prop.name);
                        declared.add(key);
                        if (!ts.isObjectLiteralExpression(prop.initializer)) continue;
                        const value = property(prop.initializer, 'default');
                        if (value) defaults.set(key, defaultText(value.initializer, ownConsts));
                    }
                for (const [key, value] of merged) if (declared.has(key)) defaults.set(key, value);
                components.push({
                    name: named.initializer.text,
                    file,
                    declared,
                    defaults,
                    unknown,
                    children,
                });
            }
        }
        ts.forEachChild(node, visit);
    };
    visit(source);
    return components;
}

/**
 * The engine components a Vue component renders, read from its value imports of `engine`:
 * those whose `…Props` type it also imports, or failing any, all of them.
 */
function renderedEngineComponents(file, engine) {
    // The props types a component names may come from the family's `props.ts`, and so may the
    // engine props types that say which of its engine's components it draws.
    const own = join(dirname(file), 'props.ts');
    const text = read(file) + (/from\s*['"]\.\/props['"]/.test(read(file)) ? read(own) : '');
    const values = [];
    const types = new Set();
    const pattern = /import\s+(type\s+)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g;
    for (const [, typeOnly, list, from] of text.matchAll(pattern)) {
        if (from !== engine) continue;
        for (const raw of list.split(',')) {
            const spec = raw.trim();
            if (spec === '') continue;
            const isType = Boolean(typeOnly) || spec.startsWith('type ');
            const imported = spec
                .replace(/^type\s+/, '')
                .split(/\s+as\s+/)[0]
                .trim();
            if (isType) types.add(imported);
            else values.push(imported);
        }
    }
    const typed = values.filter((n) => types.has(`${n}Props`));
    return typed.length > 0 ? typed : values;
}

/**
 * An engine prop's declared type text, when a reader can use it as written: one line, at most
 * 80 characters, not React's bivariance wrapper, and no indexed access (`Props['x']` names a
 * library type a reader cannot resolve): `React.ReactNode` stays `React.ReactNode`. Otherwise
 * undefined, and the checker's string is used.
 */
function readableDeclared(typeNode) {
    if (typeNode === undefined) return undefined;
    const text = typeNode.getText();
    if (/\n/.test(text) || text.includes('bivarianceHack') || text.includes("['")) return undefined;
    const out = withoutUndefined(text.trim());
    return out.length <= 80 ? out : undefined;
}

/**
 * A declared default as one line. `undefined` and `void 0` are both recorded as `undefined`:
 * declaring it is a statement (a prop that stays uncontrolled), unlike declaring nothing.
 */
const noUndefined = (value) => {
    if (value === null || value === undefined) return null;
    const text = value.replace(/\s+/g, ' ').trim();
    return text === 'void 0' ? 'undefined' : text;
};

/** A checker type with ` | undefined` dropped, for an optional prop it is the fallback for. */
const withoutUndefined = (type) => type.replace(/ \| undefined$/, '');

/**
 * A component's props in the order the data is written in: an engine's props first, by name, then
 * the family's own in the order they were read. The checker hands inherited props over in an
 * order that moves when another family joins the program, so the same source gave two files;
 * the family's own follow their declaration, which nothing else moves. A new array.
 */
export function orderProps(props) {
    const engine = props.filter((p) => p.source !== 'brix');
    engine.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    return [...engine, ...props.filter((p) => p.source === 'brix')];
}

/**
 * Where the DOM attribute types are declared: Vue's own (`@vue/runtime-dom`), and the module in
 * which the Vue package types what its components pass through to the element or engine part they
 * draw, narrow and with the keys a template hands a component (`strokeWidth`, not `stroke-width`).
 */
const DOM_ATTRIBUTE_FILES = [
    /[\\/]node_modules[\\/]@vue[\\/]runtime-dom[\\/]/,
    /[\\/]packages[\\/]vue[\\/]src[\\/]lib[\\/]passThrough\.ts$/,
];

/**
 * A Vue prop that is a DOM attribute the component passes through to its element, typed only so
 * that a strict template check accepts it (the twin of React's `inherited`): every declaration
 * lies in the DOM attribute types and the component's script declares no prop of that name.
 */
const passedThrough = (declarations, own) =>
    own === undefined &&
    declarations.length > 0 &&
    declarations.every((d) => DOM_ATTRIBUTE_FILES.some((file) => file.test(d.file)));

function vueComponent(meta, file, name, importPath) {
    const script = vueScript(file);
    const props = [];
    const renderedBy = new Map();
    for (const prop of meta.props) {
        if (prop.global) continue;
        const own = script.props.get(prop.name);
        if (passedThrough(prop.getDeclarations?.() ?? [], own)) continue;
        const declared = prop.getDeclarations?.()[0];
        const source = own || declared === undefined ? 'brix' : declarationSource(declared.file);
        const rendered = () => {
            if (!renderedBy.has(source))
                renderedBy.set(source, renderedEngineComponents(file, source));
            return renderedBy.get(source);
        };
        // A prop typed by a bare type parameter (`format?: F`) reads as what it may be, and takes
        // the parameter's default as its own when the component gives none.
        const parameter = own?.type === undefined ? undefined : script.typeParameters.get(own.type);
        props.push({
            name: prop.name,
            type: oneLine(
                parameter?.type ??
                    own?.type ??
                    (source === 'brix' ? withoutUndefined(prop.type) : engineType(prop.type)),
            ),
            required: prop.required,
            default: booleanDefault(
                own?.type ?? withoutUndefined(prop.type),
                prop.required,
                script.defaults.has(prop.name)
                    ? script.defaults.get(prop.name)
                    : own
                      ? (parameter?.default ?? undefined)
                      : (prop.default ??
                        (source === 'brix'
                            ? undefined
                            : engineDefault(prop.name, declared, rendered()))),
                source,
            ),
            // An engine's prop keeps its name and type, not its library's own wording.
            description:
                source !== 'brix'
                    ? ''
                    : own?.comment
                      ? fullText(own.comment)
                      : (prop.description ?? ''),
            kind: 'prop',
            source,
        });
    }
    const propNames = new Set(props.map((p) => p.name));
    const events = meta.events.map((event) => {
        const own = script.events.get(event.name);
        const signature = /^\([^,)]*(?:,\s*([\s\S]*))?\):\s*void$/.exec(event.signature);
        const model = /^update:(.+)$/.exec(event.name)?.[1];
        const modelled = own === undefined && model !== undefined && script.models.has(model);
        // An event neither the script's own emits nor a model declares is its engine's.
        const source = own !== undefined || modelled ? 'brix' : script.emitsSource;
        return {
            name: event.name,
            payload: oneLine(own?.payload ?? signature?.[1] ?? ''),
            description:
                source !== 'brix'
                    ? ''
                    : own?.comment
                      ? fullText(own.comment)
                      : modelled
                        ? `Emitted with the new value when \`${model}\` changes.`
                        : (event.description ?? ''),
            source,
        };
    });
    const models = events
        .map((e) => /^update:(.+)$/.exec(e.name)?.[1])
        .filter((model) => model !== undefined && propNames.has(model))
        .map((model) => (model === 'modelValue' ? 'v-model' : `v-model:${model}`));
    const slots = meta.slots.map((slot) => {
        const own = script.slots.get(slot.name);
        const type = own?.props ?? (/^(?:\{\}|any)$/.test(slot.type) ? '' : slot.type);
        return {
            name: slot.name,
            props: oneLine(type),
            description: own?.comment ? fullText(own.comment) : (slot.description ?? ''),
        };
    });
    for (const tagged of slotTags(script.docComment)) {
        const known = slots.find((slot) => slot.name === tagged.name);
        if (known === undefined) slots.push(tagged);
        else {
            known.description = tagged.description;
            if (known.props === '') known.props = tagged.props;
        }
    }
    // A generic component's exposed members come from its script (`vueScript`), which the
    // checker drops; any other component's from the checker.
    const members =
        script.generic && meta.exposed.length === 0
            ? script.exposes.map((member) => ({ name: member.name, type: member.type }))
            : meta.exposed;
    const exposed = members
        .filter((member) => !member.name.startsWith('$') && !propNames.has(member.name))
        .map((member) => ({
            name: member.name,
            type: oneLine(member.type),
            description:
                (member.description ?? '') ||
                fullText(
                    script.locals.get(
                        script.exposes.find((own) => own.name === member.name)?.local ??
                            member.name,
                    ),
                ) ||
                '',
        }));
    return {
        name,
        importPath,
        peers: [],
        description: firstParagraph(script.docComment),
        domTarget: script.docComment?.tags.domTarget || null,
        props: orderProps(props),
        models,
        events,
        slots,
        exposed,
    };
}

export function vueChecker(root) {
    const { createChecker } = require('vue-component-meta');
    return createChecker(resolve(root, PACKAGES.vue.tsconfig), {
        schema: false,
        forceUseTs: true,
    });
}

// ---------------------------------------------------------------------------------------------
// React

const NODE = /^(?:React\.)?(?:ReactNode|ReactElement(?:<.*>)?)$|^JSX\.Element$/;

/**
 * The program holds the barrel and every `.ts`/`.tsx` target of the manifest's `exports`: a
 * family behind a subpath door is not reachable from the barrel.
 */
export function reactProgram(root) {
    const manifest = JSON.parse(read(resolve(root, PACKAGES.react.manifest)));
    const doorFiles = Object.entries(manifest.exports ?? {})
        .filter(([key, target]) => key !== '.' && /\.tsx?$/.test(String(target)))
        .map(([, target]) => resolve(root, PACKAGES.react.dir, target));
    const config = ts.getParsedCommandLineOfConfigFile(
        resolve(root, PACKAGES.react.tsconfig),
        {},
        {
            ...ts.sys,
            onUnRecoverableConfigFileDiagnostic: (d) => {
                throw new Error(ts.flattenDiagnosticMessageText(d.messageText, '\n'));
            },
        },
    );
    const program = ts.createProgram({
        rootNames: [resolve(root, PACKAGES.react.barrel), ...doorFiles],
        options: config.options,
    });
    return { program, checker: program.getTypeChecker() };
}

/** Declared in React's own types or the TypeScript library: inherited, never listed. */
const inherited = (declaration) =>
    /[\\/]node_modules[\\/](?:@types[\\/]react|typescript[\\/]lib)[\\/]/.test(
        declaration.getSourceFile().fileName,
    ) || /[\\/]typescript[\\/]lib[\\/]/.test(declaration.getSourceFile().fileName);

/** The function a component name is: its declaration, or the function a const holds. */
export function functionOf(declaration) {
    if (ts.isFunctionDeclaration(declaration)) return declaration;
    if (
        ts.isVariableDeclaration(declaration) &&
        declaration.initializer &&
        (ts.isArrowFunction(declaration.initializer) ||
            ts.isFunctionExpression(declaration.initializer))
    ) {
        return declaration.initializer;
    }
    return null;
}

/** Whether a function returns what React renders. */
export function returnsElement(checker, fn) {
    const signature = checker.getSignatureFromDeclaration(fn);
    if (signature === undefined) return false;
    const text = checker.typeToString(checker.getReturnTypeOfSignature(signature));
    return /\b(?:JSX\.Element|ReactElement|ReactNode|ReactPortal|Element)\b/.test(text);
}

/** A node type, a function returning one, or a union of those (`null` and `undefined` allowed). */
function rendersNode(typeNode) {
    if (ts.isParenthesizedTypeNode(typeNode)) return rendersNode(typeNode.type);
    if (ts.isFunctionTypeNode(typeNode)) return rendersNode(typeNode.type);
    if (ts.isUnionTypeNode(typeNode)) {
        const members = typeNode.types.filter(
            (t) => !/^(?:null|undefined)$/.test(t.getText().trim()),
        );
        return members.length > 0 && members.every(rendersNode);
    }
    return NODE.test(typeNode.getText().trim());
}

function reactKind(name, typeNode, type, checker) {
    const nonNull = checker.getNonNullableType(type);
    const callable = nonNull.getCallSignatures();
    if (typeNode !== undefined && rendersNode(typeNode)) return 'render';
    if (/^on[A-Z]/.test(name) && callable.length > 0) return 'callback';
    if (
        typeNode === undefined &&
        callable.length > 0 &&
        callable.every((s) => NODE.test(checker.typeToString(s.getReturnType())))
    ) {
        return 'render';
    }
    return 'prop';
}

/**
 * The members of the handle a component's own `ref` prop is typed with (`Ref<XHandle>`). A ref
 * to an element (`Ref<HTMLElement>`) hands out the element, not a handle, and gives none.
 */
function handle(checker, typeNode) {
    const argument =
        typeNode && ts.isTypeReferenceNode(typeNode) ? typeNode.typeArguments?.[0] : undefined;
    if (argument === undefined) return [];
    const out = [];
    for (const member of checker.getTypeFromTypeNode(argument).getProperties()) {
        const declaration = member.declarations?.[0];
        if (
            declaration === undefined ||
            declarationSource(declaration.getSourceFile().fileName) !== 'brix'
        ) {
            continue;
        }
        if (/[\\/]typescript[\\/]lib[\\/]/.test(declaration.getSourceFile().fileName)) continue;
        const comment = leadingComment(declaration);
        out.push({
            name: member.name,
            type: oneLine(
                declaration.type
                    ? declaration.type.getText()
                    : checker.typeToString(checker.getTypeOfSymbolAtLocation(member, declaration)),
            ),
            description: comment
                ? fullText(comment)
                : ts.displayPartsToString(member.getDocumentationComment(checker)),
        });
    }
    return out;
}

/** `'a' | 'b'`: a union of string literals, which is a choice of words a caller can read. */
const LITERAL_UNION = /^'[^']*'(?:\s*\|\s*'[^']*')*$/;

/**
 * A type parameter as a prop reads it: what it may be and its default, both only when the
 * parameter is a choice of string literals (`F extends 'html' | 'json' = 'html'`). Any other
 * parameter stays its name, since its default is a type and not a value the prop takes.
 */
function wordParameter(written, fallback) {
    // A `generic='…'` attribute writes its literals in double quotes; they read as the rest do.
    const single = (text) => text.replace(/"([^"']*)"/g, "'$1'");
    const type = single(written);
    if (!LITERAL_UNION.test(type)) return undefined;
    const given = fallback === null ? null : single(fallback);
    return { type, default: given !== null && LITERAL_UNION.test(given) ? given : null };
}

/**
 * For a type node that names a type parameter, the parameter's constraint written out (an alias
 * expanded once) and its default, through `wordParameter`; `undefined` for any other node.
 */
function typeParameterOf(checker, typeNode) {
    if (typeNode === undefined || !ts.isTypeReferenceNode(typeNode)) return undefined;
    if (typeNode.typeArguments?.length) return undefined;
    const type = checker.getTypeFromTypeNode(typeNode);
    if (!(type.flags & ts.TypeFlags.TypeParameter)) return undefined;
    const declaration = type.symbol?.declarations?.find(ts.isTypeParameterDeclaration);
    const constraint = checker.getBaseConstraintOfType(type);
    if (constraint === undefined) return undefined;
    const written = checker.typeToString(
        constraint,
        undefined,
        ts.TypeFormatFlags.InTypeAlias |
            ts.TypeFormatFlags.NoTruncation |
            ts.TypeFormatFlags.UseSingleQuotesForStringLiteralType,
    );
    return wordParameter(written, declaration?.default?.getText() ?? null);
}

/**
 * A React destructuring default as text. A bare name of a module's own `const` whose value is a
 * literal (`const NO_IDS: string[] = []`) reads as that value, because a private name is
 * nothing a caller can read; any other default reads as written.
 */
function constantDefault(checker, initializer) {
    if (!ts.isIdentifier(initializer)) return initializer.getText();
    const declaration = checker.getSymbolAtLocation(initializer)?.declarations?.[0];
    const literal =
        declaration !== undefined &&
        ts.isVariableDeclaration(declaration) &&
        ts.isSourceFile(declaration.parent?.parent?.parent) &&
        (declaration.parent.flags & ts.NodeFlags.Const) !== 0 &&
        declaration.initializer !== undefined &&
        (ts.isArrayLiteralExpression(declaration.initializer) ||
            ts.isObjectLiteralExpression(declaration.initializer) ||
            ts.isStringLiteralLike(declaration.initializer) ||
            ts.isNumericLiteral(declaration.initializer));
    return literal ? declaration.initializer.getText() : initializer.getText();
}

function reactComponent(checker, fn, name, importPath, { docFrom, defaultsFrom } = {}) {
    const declared = docFrom ?? fn;
    const declarationComment = leadingComment(
        ts.isFunctionDeclaration(declared) ? declared : topStatement(declared),
    );
    const doc = declarationComment?.jsdoc ? declarationComment : null;
    const param = fn.parameters[0];
    const defaultsParam = defaultsFrom?.parameters[0] ?? param;
    const props = [];
    const exposed = [];
    if (param !== undefined) {
        const defaults = new Map();
        const readDefaults = (pattern) => {
            for (const element of pattern.elements) {
                const key = (element.propertyName ?? element.name).getText();
                if (element.initializer && !element.dotDotDotToken && !defaults.has(key)) {
                    defaults.set(key, constantDefault(checker, element.initializer));
                }
            }
        };
        if (ts.isObjectBindingPattern(defaultsParam.name)) readDefaults(defaultsParam.name);
        // A component that takes `props` whole and destructures it in its body, from `props`
        // itself or from a call handed `props` (`withoutFieldWiring(props, field)`), declares its
        // defaults there. Only the body's own top-level statements are read.
        if (ts.isIdentifier(param.name) && fn.body && ts.isBlock(fn.body)) {
            const own = param.name.text;
            const isOwn = (node) => ts.isIdentifier(node) && node.text === own;
            for (const statement of fn.body.statements) {
                if (!ts.isVariableStatement(statement)) continue;
                for (const declaration of statement.declarationList.declarations) {
                    const init = declaration.initializer;
                    if (!ts.isObjectBindingPattern(declaration.name) || init === undefined) {
                        continue;
                    }
                    if (isOwn(init) || (ts.isCallExpression(init) && init.arguments.some(isOwn))) {
                        readDefaults(declaration.name);
                    }
                }
            }
        }
        const type = checker.getTypeAtLocation(param);
        for (const symbol of checker.getPropertiesOfType(type)) {
            const declarations = symbol.declarations ?? [];
            const own = declarations.find((d) => !inherited(d));
            if (own === undefined) continue;
            const typeNode = own.type;
            const propType = checker.getTypeOfSymbolAtLocation(symbol, param);
            // A prop typed by a bare type parameter (`format?: F`) reads as what it may be, and
            // takes the parameter's default as its own when the component gives none.
            const parameter = typeParameterOf(checker, typeNode);
            const comment = own.getSourceFile().fileName.includes('node_modules')
                ? null
                : leadingComment(own);
            const source = declarationSource(own.getSourceFile().fileName);
            const description =
                source !== 'brix'
                    ? ''
                    : comment
                      ? fullText(comment)
                      : ts.displayPartsToString(symbol.getDocumentationComment(checker));
            props.push({
                name: symbol.name,
                type:
                    source !== 'brix'
                        ? (readableDeclared(typeNode) ??
                          engineType(
                              checker.typeToString(
                                  checker.getNonNullableType(propType),
                                  undefined,
                                  ts.TypeFormatFlags.NoTruncation,
                              ),
                          ))
                        : oneLine(
                              parameter
                                  ? parameter.type
                                  : typeNode
                                    ? typeNode.getText()
                                    : checker.typeToString(checker.getNonNullableType(propType)),
                          ),
                required: (symbol.flags & ts.SymbolFlags.Optional) === 0,
                default: noUndefined(defaults.get(symbol.name) ?? parameter?.default ?? null),
                description: description.trim(),
                kind: reactKind(symbol.name, typeNode, propType, checker),
                source,
            });
            if (symbol.name === 'ref' && source === 'brix')
                exposed.push(...handle(checker, typeNode));
        }
    }
    return {
        name,
        importPath,
        peers: [],
        description: firstParagraph(doc),
        domTarget: doc?.tags.domTarget || null,
        props: orderProps(props),
        models: [],
        events: [],
        slots: [],
        exposed,
    };
}

// ---------------------------------------------------------------------------------------------
// Assembly

/**
 * The example texts of one package, by family. A file in `examples/` with the package's extension
 * that is not the suite or its setup must be named after a family of the package.
 */
function packageExamples(root, pkg, families) {
    const dir = resolve(root, PACKAGES[pkg].dir, 'examples');
    const extension = EXAMPLE_EXTENSION[pkg];
    const found = new Map();
    if (!existsSync(dir)) return found;
    for (const name of readdirSync(dir).sort()) {
        if (!name.endsWith(extension) || name.startsWith('examples.test.')) continue;
        const family = name.slice(0, -extension.length);
        if (!families.has(family)) {
            throw new Error(
                `${PACKAGES[pkg].dir}/examples/${name}: an example named after no ${pkg} family`,
            );
        }
        found.set(family, read(join(dir, name)));
    }
    return found;
}

/**
 * One line per family with no example in a package it is ported to, and one per example longer
 * than `MAX_EXAMPLE_LINES` lines, the final newline not counted.
 */
export function exampleGaps(api) {
    const gaps = [];
    for (const [family, data] of Object.entries(api)) {
        for (const pkg of ['vue', 'react']) {
            if (!data[pkg]) continue;
            const text = data[pkg].example;
            if (typeof text !== 'string') {
                gaps.push(`${family}: the ${pkg} package has no example`);
                continue;
            }
            const count = text.replace(/\n$/, '').split('\n').length;
            if (count > MAX_EXAMPLE_LINES) {
                gaps.push(
                    `${family}: the ${pkg} example is ${count} lines, over the limit of ${MAX_EXAMPLE_LINES}`,
                );
            }
        }
    }
    return gaps;
}

/**
 * Every family's API, read from the tree under `root`.
 * @returns {Record<string, object>} family -> FamilyApi, families sorted
 */
export function componentApi(root) {
    const vueFamilies = Object.keys(familySignatures(root, 'vue')).sort();
    const ported = new Set(Object.keys(familySignatures(root, 'react')));
    const vueNames = publicNames(root, PACKAGES.vue, vueFamilies);
    const reactNames = publicNames(root, PACKAGES.react, [...ported]);
    const table = playgroundTable(root);
    const catalogue = catalogueEntries(root);
    const meta = vueChecker(root);
    const { program, checker } = reactProgram(root);

    const vueExamples = packageExamples(root, 'vue', new Set(vueFamilies));
    const reactExamples = packageExamples(root, 'react', ported);

    const result = {};
    for (const family of vueFamilies) {
        const names = vueNames.byFamily.get(family);
        const vueComponents = [];
        for (const entry of names) {
            if (entry.type) continue;
            const found = definition(entry.file, entry.imported);
            if (!found.file.endsWith('.vue') || found.name !== 'default') {
                if (/^[A-Z][a-z]/.test(entry.name)) {
                    throw new Error(
                        `${entry.name} (${family}): an exported component the generator cannot read; it is not a .vue default export`,
                    );
                }
                continue;
            }
            vueComponents.push(
                vueComponent(
                    meta.getComponentMeta(found.file),
                    found.file,
                    entry.name,
                    entry.importPath,
                ),
            );
        }
        const doorPeers = new Map();
        for (const entry of names) {
            if (entry.door === null || doorPeers.has(entry.importPath)) continue;
            const file = resolve(root, PACKAGES.vue.dir, vueNames.manifest.exports[entry.door]);
            doorPeers.set(entry.importPath, optionalPeers(vueNames.manifest, [file]));
        }
        for (const component of vueComponents) {
            component.peers = doorPeers.get(component.importPath) ?? [];
        }
        const main = (components) =>
            components.find((c) => c.name === pascal(family)) ?? components[0];
        const vueMain = main(vueComponents);
        const vue = {
            package: vueNames.packageName,
            importPath: vueMain?.importPath ?? names[0]?.importPath ?? vueNames.packageName,
            peers: [...new Set([...doorPeers.values()].flat())].sort(),
            components: vueComponents,
            types: names.filter((n) => n.type).map((n) => n.name),
            example: vueExamples.get(family) ?? null,
        };

        let react = null;
        if (ported.has(family)) {
            const reactEntries = reactNames.byFamily.get(family);
            const components = [];
            for (const entry of reactEntries) {
                if (entry.type) continue;
                const sourceFile = program.getSourceFile(entry.file);
                const moduleSymbol = sourceFile && checker.getSymbolAtLocation(sourceFile);
                let symbol = moduleSymbol
                    ? checker
                          .getExportsOfModule(moduleSymbol)
                          .find((s) => s.name === entry.imported)
                    : undefined;
                if (symbol === undefined) {
                    throw new Error(`${entry.name} (${family}): the export cannot be resolved`);
                }
                if (symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
                const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0];
                // A component written as overloads is documented from its last signature, the
                // one `ComponentProps` reads, with its docblock from the first and its defaults
                // from the implementation's parameter.
                const overloads = (symbol.declarations ?? []).filter(
                    (d) => ts.isFunctionDeclaration(d) && d.body === undefined,
                );
                const implementation = (symbol.declarations ?? []).find(
                    (d) => ts.isFunctionDeclaration(d) && d.body !== undefined,
                );
                const fn =
                    overloads.length > 0
                        ? overloads.at(-1)
                        : declaration && functionOf(declaration);
                if (!fn || !returnsElement(checker, fn)) {
                    if (/^[A-Z][a-z]/.test(entry.name)) {
                        throw new Error(
                            `${entry.name} (${family}): an exported component the generator cannot read; it is not a function returning an element`,
                        );
                    }
                    continue;
                }
                components.push(
                    reactComponent(checker, fn, entry.name, entry.importPath, {
                        docFrom: overloads[0],
                        defaultsFrom: overloads.length > 0 ? implementation : undefined,
                    }),
                );
            }
            const reactDoorPeers = new Map();
            for (const entry of reactEntries) {
                if (entry.door === null || reactDoorPeers.has(entry.importPath)) continue;
                const file = resolve(
                    root,
                    PACKAGES.react.dir,
                    reactNames.manifest.exports[entry.door],
                );
                reactDoorPeers.set(entry.importPath, optionalPeers(reactNames.manifest, [file]));
            }
            for (const component of components) {
                component.peers = reactDoorPeers.get(component.importPath) ?? [];
            }
            const reactMain = main(components);
            react = {
                package: reactNames.packageName,
                importPath:
                    reactMain?.importPath ?? reactEntries[0]?.importPath ?? reactNames.packageName,
                peers: [...new Set([...reactDoorPeers.values()].flat())].sort(),
                components,
                types: reactEntries.filter((n) => n.type).map((n) => n.name),
                example: reactExamples.get(family) ?? null,
            };
        }

        const routeName = table.vueRouteNames.get(family);
        const listed = routeName === undefined ? undefined : catalogue.get(routeName);
        const eponymous = vueComponents.find((c) => c.name === pascal(family));
        const summarySource =
            familyDocblock(resolve(root, PACKAGES.vue.dir, 'src/components', family, 'index.ts')) ||
            eponymous?.description ||
            '';
        result[family] = {
            schema: SCHEMA,
            family,
            title: listed?.title ?? vueMain?.name ?? pascal(family),
            group: listed?.group ?? 'Other',
            summary: firstSentence(summarySource),
            playground: {
                vue: table.vue.get(family) ?? null,
                react: table.react.get(family) ?? null,
            },
            vue,
            react,
        };
    }
    assertOneLine(result);
    return result;
}

/** Refuses a type, payload, slot-props or default string that spans lines. */
function assertOneLine(api) {
    for (const [family, data] of Object.entries(api)) {
        for (const pkg of ['vue', 'react']) {
            for (const component of data[pkg]?.components ?? []) {
                const strings = [
                    ...component.props.flatMap((p) => [p.type, p.default ?? '']),
                    ...component.events.map((e) => e.payload),
                    ...component.slots.map((s) => s.props),
                    ...component.exposed.map((x) => x.type),
                ];
                const broken = strings.find((text) => /\n/.test(text));
                if (broken !== undefined) {
                    throw new Error(
                        `${family} ${pkg} ${component.name}: a type string spans lines: ${broken}`,
                    );
                }
            }
        }
    }
}

/** Families whose summary is empty: their Vue `index.ts` wants a docblock. */
export const missingSummaries = (api) =>
    Object.values(api)
        .filter((data) => data.summary === '')
        .map((data) => data.family);

/**
 * The families the docs repository cannot take, one line per gap, saying what to write where.
 * Its sync refuses a family whose `summary` is blank, and one whose `group` and Vue playground
 * path are not a `shipped(…)` entry of a component group of the catalogue (a group marked
 * `pages: true` holds pages, not families), and then copies nothing at all, so one such family
 * here would stop every update there. `playground.react` may be null: a family not ported.
 */
export function docsGaps(api, root) {
    const routesFile = resolve(root, PLAYGROUND.routes);
    const pathOf = new Map();
    for (const route of exportedArray(routesFile, 'routes')) {
        const name = stringProperty(route, 'name');
        const path = stringProperty(route, 'path');
        if (name !== undefined && path !== undefined) pathOf.set(name, path);
    }
    const placed = new Set();
    for (const group of exportedArray(resolve(root, PLAYGROUND.catalogue), 'catalogue')) {
        if (!ts.isObjectLiteralExpression(group)) continue;
        const pages = group.properties.some(
            (p) =>
                ts.isPropertyAssignment(p) &&
                p.name.getText() === 'pages' &&
                p.initializer.kind === ts.SyntaxKind.TrueKeyword,
        );
        const entries = group.properties.find(
            (p) => ts.isPropertyAssignment(p) && p.name.getText() === 'entries',
        )?.initializer;
        if (pages || !entries || !ts.isArrayLiteralExpression(entries)) continue;
        const title = stringProperty(group, 'title');
        for (const entry of entries.elements) {
            if (!ts.isCallExpression(entry) || entry.expression.getText() !== 'shipped') continue;
            const route = entry.arguments[1];
            if (!route || !ts.isStringLiteralLike(route)) continue;
            placed.add(`${title}\u0000${pathOf.get(route.text) ?? `/${route.text}`}`);
        }
    }
    const out = [];
    for (const data of Object.values(api)) {
        if (typeof data.summary !== 'string' || data.summary.trim() === '') {
            out.push(
                `${data.family}: no summary. Write a docblock at the top of ` +
                    `${PACKAGES.vue.dir}/src/components/${data.family}/index.ts (or of its ` +
                    `eponymous component); its first sentence is the summary.`,
            );
        }
        const path = data.playground?.vue ?? null;
        if (path === null || !placed.has(`${data.group}\u0000${path}`)) {
            out.push(
                `${data.family}: no place in the playground catalogue (group "${data.group}", ` +
                    `path ${path}). Give it a route in ${PLAYGROUND.routes} whose view hands ` +
                    `FamilyPage family="${data.family}", and a shipped(…) entry for that route ` +
                    `in a component group of ${PLAYGROUND.catalogue}.`,
            );
        }
    }
    return out;
}

/**
 * Every public component whose description is empty, one line each, saying where to write one.
 * The description is the first paragraph of the docblock directly above the component's
 * declaration; a docblock with a statement between it and the declaration describes nothing.
 */
export function missingComponentDescriptions(api) {
    const out = [];
    for (const [family, data] of Object.entries(api)) {
        for (const pkg of ['vue', 'react']) {
            for (const component of data[pkg]?.components ?? []) {
                if (typeof component.description === 'string' && component.description.trim()) {
                    continue;
                }
                out.push(
                    `${family}: ${pkg} ${component.name} has no description. Write a docblock ` +
                        `directly above its declaration; its first paragraph is the description.`,
                );
            }
        }
    }
    return out;
}

/** Every public prop, event and slot whose description is empty. */
export function emptyDescriptions(api) {
    const out = [];
    for (const [family, data] of Object.entries(api)) {
        for (const pkg of ['vue', 'react']) {
            for (const component of data[pkg]?.components ?? []) {
                for (const [what, list] of [
                    ['prop', component.props],
                    ['event', component.events],
                    ['slot', component.slots],
                ]) {
                    for (const item of list) {
                        // An engine's prop is listed by name only, on purpose.
                        if (item.source !== undefined && item.source !== 'brix') continue;
                        if (item.description === '') {
                            out.push({
                                package: pkg,
                                family,
                                component: component.name,
                                what,
                                name: item.name,
                            });
                        }
                    }
                }
            }
        }
    }
    return out;
}

/** The committed text of one family: Prettier's own JSON, so `format:check` is clean. */
export async function renderFamily(data, root = fileURLToPath(new URL('..', import.meta.url))) {
    const path = resolve(root, OUT_DIR, `${data.family}.json`);
    const options = (await resolveConfig(path)) ?? {};
    return format(JSON.stringify(data, null, 2), { ...options, filepath: path });
}

/**
 * Regenerates into memory and compares with the files in `outDir`, the reference file of the
 * other exports included. Never writes.
 * @returns {Promise<string[]>} one line per file that differs; empty when current
 */
export async function checkApi(
    root,
    outDir = resolve(root, OUT_DIR),
    api = componentApi(root),
    reference = referenceApi(root, api),
) {
    const problems = await checkReference(root, outDir, reference);
    const committed = existsSync(outDir)
        ? readdirSync(outDir).filter((name) => name.endsWith('.json'))
        : [];
    for (const [family, data] of Object.entries(api)) {
        const path = join(outDir, `${family}.json`);
        if (!existsSync(path)) {
            problems.push(`${family}: ${OUT_DIR}/${family}.json is missing`);
            continue;
        }
        if (read(path) !== (await renderFamily(data, root))) {
            problems.push(`${family}: ${OUT_DIR}/${family}.json is stale`);
        }
    }
    for (const name of committed) {
        const family = name.replace(/\.json$/, '');
        if (!(family in api)) {
            problems.push(`${family}: ${OUT_DIR}/${name} has no family in the source`);
        }
    }
    return problems;
}

/**
 * Writes every family's file into `outDir`, removes a file whose family is gone, and writes the
 * reference file of the other exports.
 */
export async function writeApi(
    root,
    outDir = resolve(root, OUT_DIR),
    api = componentApi(root),
    reference = referenceApi(root, api),
) {
    mkdirSync(outDir, { recursive: true });
    await writeReference(root, outDir, reference);
    for (const name of readdirSync(outDir)) {
        if (name.endsWith('.json') && !(name.replace(/\.json$/, '') in api)) {
            rmSync(join(outDir, name));
        }
    }
    for (const [family, data] of Object.entries(api)) {
        writeFileSync(join(outDir, `${family}.json`), await renderFamily(data, root));
    }
    return api;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    // `--root` and `--out` exist for the suite, which runs the CLI over its fixture tree.
    const option = (name) => {
        const at = process.argv.indexOf(name);
        return at === -1 ? undefined : resolve(process.argv[at + 1]);
    };
    const root = option('--root') ?? resolve(dirname(fileURLToPath(import.meta.url)), '..');
    const out = option('--out') ?? resolve(root, OUT_DIR);
    if (process.argv.includes('--check')) {
        const api = componentApi(root);
        const reference = referenceApi(root, api);
        const problems = await checkApi(root, out, api, reference);
        for (const problem of problems) console.error(problem);
        const gaps = docsGaps(api, root);
        for (const gap of gaps) console.error(gap);
        const exampleProblems = exampleGaps(api);
        for (const gap of exampleProblems) console.error(gap);
        const undocumented = referenceGaps(reference, root, api);
        for (const gap of undocumented) console.error(gap);
        const undescribed = missingComponentDescriptions(api);
        for (const gap of undescribed) console.error(gap);
        if (problems.length > 0) {
            console.error('api:check found a difference. Run `pnpm api` and commit docs/api/.');
        }
        if (gaps.length > 0) {
            console.error(
                `api:check: ${gaps.length} gaps the docs repository refuses; it copies nothing while one is open.`,
            );
        }
        if (undocumented.length > 0) {
            console.error(
                `api:check: ${undocumented.length} exports with no description or documented nowhere.`,
            );
        }
        if (exampleProblems.length > 0) {
            console.error(
                `api:check: ${exampleProblems.length} examples missing or over ${MAX_EXAMPLE_LINES} lines.`,
            );
        }
        if (undescribed.length > 0) {
            console.error(`api:check: ${undescribed.length} components with no description.`);
        }
        if (
            problems.length > 0 ||
            gaps.length > 0 ||
            undocumented.length > 0 ||
            exampleProblems.length > 0 ||
            undescribed.length > 0
        ) {
            process.exit(1);
        }
        console.log('api:check clean');
    } else {
        const api = componentApi(root);
        const reference = referenceApi(root, api);
        await writeApi(root, out, api, reference);
        console.log(
            `wrote ${Object.keys(api).length} files to ${OUT_DIR}/, and ${OUT_DIR}/reference/functions.json`,
        );
        const undocumented = referenceGaps(reference, root, api);
        console.log(`${undocumented.length} other exports have no description or no place:`);
        for (const gap of undocumented) console.log(`  ${gap}`);
        const empty = emptyDescriptions(api);
        console.log(`${empty.length} public props, events and slots have no description:`);
        for (const e of empty) {
            console.log(`  ${e.package} ${e.family} ${e.component} ${e.what} ${e.name}`);
        }
        const gaps = docsGaps(api, root);
        if (gaps.length > 0) {
            for (const gap of gaps) console.error(gap);
            console.error(
                `${gaps.length} gaps the docs repository refuses; it copies nothing while one is open.`,
            );
            process.exit(1);
        }
    }
}
