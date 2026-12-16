import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';

// The strict pass-through fixture: `packages/vue/typecheck/PassThroughEvery.vue`, which hands
// every component a consumer can import (the barrel and every door in the `exports` map) the
// four attributes a strict consumer writes most: `id`, `title`, `@click` and `@focus`, each on a
// line of its own (less one that OWN_PROP or OWN_WRITE leaves out), and then up to three keys only
// the pass-through type the component names carries (`TYPE_PROBES`), read from its `defineProps`
// (ADR 0037). `pnpm typecheck` reads the file under `strictTemplates`, so a component that does
// not type what it passes through fails the check. `pnpm passthrough`
// writes it; `pnpm passthrough:check` fails when the committed file differs from what this
// script writes, or when a list below names a component that is not exported. Every exported
// component is in the fixture or in DROPS_ATTRIBUTES: there is no list of components still to
// type.
//
// A COMPONENT is an export whose chain of re-exports ends at the default export of a `.vue`
// file. The walk is textual: it reads `export { … } from` and `export * from` and throws on any
// other export shape that could carry a component, and on an `exports` target that is not a
// `.ts`, `.css` or `.json` file; the suite also holds its list equal to the API data's. Its
// FAMILY is the directory under `src/components/` that file lies in. Each element gets
// `v-bind="need(C)"`, the component's own props type, so that a required prop does not hide the
// excess-attribute error the line is there to provoke.
//
// `collisionProblems`, which the suite runs, holds one way of writing a pass-through type: an own
// prop or a declared emit whose name (or `on…` form) is a key of the type is always omitted from it
// (`Omit<…>`), so the prop's own declaration is the only one.

const SCRIPT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VUE = join('packages', 'vue');
const FIXTURE = join(VUE, 'typecheck', 'PassThroughEvery.vue');

/** The four probes, in the order the fixture writes them. */
export const PROBES = Object.freeze([
    Object.freeze({ attribute: 'id', text: 'id="x"' }),
    Object.freeze({ attribute: 'title', text: 'title="x"' }),
    Object.freeze({ attribute: 'click', text: '@click="noop"' }),
    Object.freeze({ attribute: 'focus', text: '@focus="noop"' }),
]);

/**
 * Components whose attributes land on no element (a fragment root with no `$attrs` binding, or
 * `inheritAttrs: false` with the attributes unused). They are not typed, because a type would
 * promise what is dropped; each row says why. A component that draws exactly one element of its
 * own hands its attributes to it instead (the owner's decision of 2026-12-16): three rows are pure
 * providers, and the fourth draws two elements and none of its own.
 */
export const DROPS_ATTRIBUTES = Object.freeze([
    Object.freeze({
        name: 'SessionDialogs',
        reason: "two `Dialog` roots, the warning and the notice, and no element of its own: an `id` handed to both would name two dialogs, so which one takes it is the owner's call; until then Vue drops every attribute",
    }),
    Object.freeze({
        name: 'Select',
        reason: "a pure provider: its only root is the engine's `SelectRoot`, which draws only the hidden native select a named select submits and never an attribute's element, so an attribute falls onto nothing",
    }),
    Object.freeze({
        name: 'MenuRoot',
        reason: "a pure provider: its only root is the engine's `DropdownMenuRoot`, whose popper root has `inheritAttrs: false` and draws only its slot, so an attribute falls onto nothing",
    }),
    Object.freeze({
        name: 'MenuSub',
        reason: "a pure provider: its only root is the engine's `DropdownMenuSub`, whose popper root has `inheritAttrs: false` and draws only its slot, so an attribute falls onto nothing",
    }),
]);

/**
 * A component that declares a prop named `id` or `title` whose type makes the literal probe
 * pointless or ill-typed: that one probe line is left out for it.
 */
export const OWN_PROP = Object.freeze([]);

/**
 * A component whose template writes its own `id` or `title` over a consumer's, whatever is given,
 * and whose type therefore omits that key (the owner's decision of 2026-12-16): that one probe line
 * is left out for it, because the key is now rejected. Each row says where the value is written.
 */
export const OWN_WRITE = Object.freeze([
    Object.freeze({
        name: 'NavItem',
        attribute: 'title',
        reason: 'the row binds `title` after the attributes, to its text while the column is collapsed and to nothing otherwise',
    }),
]);

const probe = (attribute, text) => Object.freeze({ attribute, text });
const SVG_PROBES = Object.freeze([probe('viewBox', 'viewBox="0 0 24 24"')]);

/**
 * The pass-through types the fixture knows, by the name a component's `defineProps` gives, each
 * with the probes only that type carries, written after the four every type takes (`PROBES`).
 * `IconPassThrough` is the alias an icon names, `SvgPassThrough` with the comment on it. A
 * component whose type names none of these fails the run by name, so a new type is probed from
 * its first use. A key the component omits (`Omit<…>`) is not probed, and of a `Pick<…>` only the
 * keys it keeps are.
 */
export const TYPE_PROBES = Object.freeze({
    ElementPassThrough: Object.freeze([]),
    ButtonPassThrough: Object.freeze([
        probe('type', 'type="button"'),
        probe('disabled', ':disabled="true"'),
        probe('target', 'target="_blank"'),
    ]),
    PlainButtonPassThrough: Object.freeze([
        probe('type', 'type="button"'),
        probe('disabled', ':disabled="true"'),
    ]),
    FieldPassThrough: Object.freeze([
        probe('name', 'name="x"'),
        probe('autocomplete', 'autocomplete="off"'),
    ]),
    CellPassThrough: Object.freeze([probe('colspan', ':colspan="2"')]),
    SvgPassThrough: SVG_PROBES,
    IconPassThrough: SVG_PROBES,
    PopoverContentPassThrough: Object.freeze([probe('collisionPadding', ':collision-padding="8"')]),
    DialogPassThrough: Object.freeze([probe('portalTarget', ':portal-target="null"')]),
    LinkPassThrough: Object.freeze([probe('target', 'target="_blank"')]),
});

// A line comment starts at the line's start or after white space, so a `//` inside a URL in a
// string survives.
const stripComments = (text) =>
    text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

/**
 * The module a relative specifier names, as `.ts`, `index.ts` or the path itself; or throws. A
 * package specifier gives null: another package holds no component of this one (core is
 * framework-free).
 */
function resolveModule(from, specifier) {
    if (!specifier.startsWith('.')) return null;
    const base = resolve(dirname(from), specifier);
    for (const option of [base, `${base}.ts`, join(base, 'index.ts')]) {
        if (existsSync(option) && option.endsWith('.ts')) return option;
    }
    throw new Error(`${from}: cannot read the re-exported module '${specifier}'`);
}

/** The value names of an `export { … }` list, as `[original, exported]` pairs. */
function exportedPairs(list) {
    return list
        .split(',')
        .map((part) => part.trim())
        .filter((part) => part && !part.startsWith('type '))
        .map((part) => {
            const [original, alias] = part.split(/\s+as\s+/).map((name) => name.trim());
            return [original, alias ?? original];
        });
}

const EXPORT_LIST = /export\s*(type\s*)?\{([^}]*)\}\s*from\s*'([^']+)'/g;
const EXPORT_ALL = /export\s*\*\s*from\s*'([^']+)'/g;

/**
 * The export shapes the walk cannot follow to a component: a list with no `from` (`import X from
 * './X.vue'; export { X }`), a default export, and a declaration whose name reads as a component
 * (`export const X = defineComponent(…)`). A type, an interface and a value whose name does not
 * read as a component (`buttonVariants`, `DEFAULT_LABELS`) are left to the module.
 */
const UNREADABLE = [
    /export\s*\{[^}]*\}(?!\s*from)/,
    /export\s+default\b/,
    /export\s+(?:declare\s+)?(?:const|let|var|function|class|async\s+function)\s+[A-Z][a-z]/,
];

/**
 * A module's text with its comments removed, after checking that every export the walk cannot
 * follow is absent; a module that holds one throws, so a missed component is never silent.
 */
function readModule(file) {
    const source = stripComments(readFileSync(file, 'utf8'));
    const rest = source.replace(EXPORT_LIST, '').replace(EXPORT_ALL, '');
    for (const shape of UNREADABLE) {
        const found = shape.exec(rest);
        if (found) throw new Error(`${file}: an export the walk cannot read: ${found[0]}`);
    }
    return source;
}

/** The `.vue` file `name` comes from in the module `file`, following re-exports; or null. */
function vueSource(file, name, seen = new Set()) {
    if (!file || seen.has(`${file}#${name}`)) return null;
    seen.add(`${file}#${name}`);
    const source = readModule(file);
    for (const [, typeOnly, list, specifier] of source.matchAll(EXPORT_LIST)) {
        if (typeOnly) continue;
        for (const [original, exported] of exportedPairs(list)) {
            if (exported !== name) continue;
            if (specifier.endsWith('.vue')) {
                return original === 'default' ? resolve(dirname(file), specifier) : null;
            }
            return vueSource(resolveModule(file, specifier), original, seen);
        }
    }
    for (const [, specifier] of source.matchAll(EXPORT_ALL)) {
        const found = vueSource(resolveModule(file, specifier), name, seen);
        if (found) return found;
    }
    return null;
}

/** Every name a module exports as a value, `export *` included. */
function valueNames(file, seen = new Set()) {
    if (!file || seen.has(file)) return [];
    seen.add(file);
    const source = readModule(file);
    const names = [];
    for (const [, typeOnly, list] of source.matchAll(EXPORT_LIST)) {
        if (!typeOnly) names.push(...exportedPairs(list).map(([, exported]) => exported));
    }
    for (const [, specifier] of source.matchAll(EXPORT_ALL)) {
        names.push(...valueNames(resolveModule(file, specifier), seen));
    }
    return names;
}

/**
 * Every component a consumer can import from the Vue package under `root`, sorted by family and
 * name: `{ name, family, entry, file }`, where `entry` is the `exports` key (`.` for the barrel)
 * and `file` the `.vue` file's path below the package. A name two entries export is listed once,
 * under the first entry in the map's order.
 */
export function exportedComponents(root) {
    const pkgDir = join(root, VUE);
    const { exports } = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
    const found = new Map();
    for (const [entry, target] of Object.entries(exports)) {
        if (typeof target === 'string' && /\.(css|json)$/.test(target)) continue;
        if (typeof target !== 'string' || !target.endsWith('.ts')) {
            throw new Error(`exports['${entry}']: a target the walk cannot read`);
        }
        const file = join(pkgDir, target);
        for (const name of valueNames(file)) {
            if (found.has(name)) continue;
            const vue = vueSource(file, name);
            if (!vue) continue;
            const path = relative(pkgDir, vue).split('\\').join('/');
            const family = /^src\/components\/([^/]+)\//.exec(path)?.[1];
            if (!family) throw new Error(`${name} comes from ${path}, outside src/components/`);
            found.set(name, { name, family, entry, file: path });
        }
    }
    return [...found.values()].sort(
        (a, b) => a.family.localeCompare(b.family) || a.name.localeCompare(b.name),
    );
}

/** What is wrong with the three lists against the exported `components`, as messages. */
export function listProblems(
    components,
    { drops = DROPS_ATTRIBUTES, ownProp = OWN_PROP, ownWrite = OWN_WRITE } = {},
) {
    const exported = new Set(components.map((component) => component.name));
    const problems = [];
    const seen = new Map();
    const note = (name, list) => {
        if (!exported.has(name)) problems.push(`not exported: ${name} (${list})`);
        if (seen.has(name) && seen.get(name) !== list) {
            problems.push(`in both ${seen.get(name)} and ${list}: ${name}`);
        } else if (seen.has(name)) {
            problems.push(`twice in ${list}: ${name}`);
        }
        seen.set(name, list);
    };
    for (const { name, reason } of drops) {
        note(name, 'DROPS_ATTRIBUTES');
        if (!reason) problems.push(`no reason: ${name} (DROPS_ATTRIBUTES)`);
    }
    const ownSeen = new Set();
    for (const { name, attribute } of ownProp) {
        if (!exported.has(name)) problems.push(`not exported: ${name} (OWN_PROP)`);
        if (attribute !== 'id' && attribute !== 'title') {
            problems.push(`OWN_PROP takes id or title, not '${attribute}': ${name}`);
        }
        if (ownSeen.has(`${name}#${attribute}`)) problems.push(`twice in OWN_PROP: ${name}`);
        ownSeen.add(`${name}#${attribute}`);
        if (seen.has(name)) problems.push(`in both ${seen.get(name)} and OWN_PROP: ${name}`);
    }
    for (const { name, attribute, reason } of ownWrite) {
        if (!exported.has(name)) problems.push(`not exported: ${name} (OWN_WRITE)`);
        if (attribute !== 'id' && attribute !== 'title') {
            problems.push(`OWN_WRITE takes id or title, not '${attribute}': ${name}`);
        }
        if (!reason) problems.push(`no reason: ${name} (OWN_WRITE)`);
        if (ownSeen.has(`${name}#${attribute}`)) {
            problems.push(`in OWN_PROP and OWN_WRITE, or twice: ${name}`);
        }
        ownSeen.add(`${name}#${attribute}`);
        if (seen.has(name)) problems.push(`in both ${seen.get(name)} and OWN_WRITE: ${name}`);
    }
    return problems;
}

const IGNORE = '/* @vue-ignore */';

/**
 * The pass-through members of a component's `defineProps`: the text after each `@vue-ignore`
 * comment in its type argument, with comments and the joining `&` taken out, or `IconPassThrough`
 * for an icon's `defineProps<IconPassThrough>()`, the alias that carries the comment itself. Empty
 * when there is none.
 */
export function passThroughMembers(source) {
    const start = source.indexOf('defineProps<');
    if (start === -1) return [];
    const end = source.indexOf('>()', start);
    const generic = source.slice(start + 'defineProps<'.length, end);
    if (/^\s*IconPassThrough\s*$/.test(generic)) return ['IconPassThrough'];
    return generic
        .split(IGNORE)
        .slice(1)
        .map((part) =>
            stripComments(part)
                .replace(/\s+/g, ' ')
                .replace(/\s*&\s*$/, '')
                .trim(),
        );
}

// The union of keys may open with a bar, which Prettier writes when it breaks a long union.
const MEMBER = /^(?:(Omit|Pick)<\s*(\w+)\s*,\s*\|?\s*((?:'[^']*'\s*\|?\s*)+)>|(\w+))$/;

/**
 * The pass-through members of the component `name`, read from its `source` as `passThroughMembers`
 * reads them; fails naming it where a `@vue-ignore` member sits outside `defineProps`' own type
 * argument (behind a local alias, `type Props = … & /* @vue-ignore *\/ X; defineProps<Props>()`),
 * which neither the probes nor the collision check follow.
 */
export function membersOf(name, source) {
    const members = passThroughMembers(source);
    const written = members[0] === 'IconPassThrough' ? 0 : members.length;
    if (source.split(IGNORE).length - 1 > written) {
        throw new Error(
            `${name}: a pass-through member behind a local alias, which the fixture cannot read; ` +
                'write the `/* @vue-ignore */` member in defineProps itself',
        );
    }
    return members;
}

/**
 * The type probes of one component, `name`, from its pass-through `members`: each named type's,
 * less the keys an `Omit` takes out, or only the keys a `Pick` keeps. Throws, naming the component,
 * on no member at all, on a member of another shape and on a type `TYPE_PROBES` does not hold.
 */
export function typeProbes(name, members) {
    if (members.length === 0) throw new Error(`${name}: no pass-through type in its defineProps`);
    const found = new Map();
    for (const member of members) {
        const shape = MEMBER.exec(member);
        const type = shape?.[2] ?? shape?.[4];
        if (!shape || !Object.hasOwn(TYPE_PROBES, type)) {
            throw new Error(`${name}: a pass-through type the fixture does not know: ${member}`);
        }
        const keys = shape[3] ? [...shape[3].matchAll(/'([^']*)'/g)].map(([, key]) => key) : [];
        for (const one of TYPE_PROBES[type]) {
            const kept =
                shape[1] === 'Omit'
                    ? !keys.includes(one.attribute)
                    : shape[1] !== 'Pick' || keys.includes(one.attribute);
            if (kept) found.set(one.attribute, one);
        }
    }
    return [...found.values()];
}

/** The names `lib/passThrough.ts` exports, read from its declarations. */
function exportedTypes(lib) {
    const source = readFileSync(join(lib, 'passThrough.ts'), 'utf8');
    return [...source.matchAll(/^export (?:interface|type) (\w+)/gm)].map(([, name]) => name);
}

/**
 * Every emit name the component `name` registers, read from Vue's compiled output (`compiled`) with
 * Vue's own parser: the `emits` option of its default export, as an array of names, an object of
 * validators, or `_mergeModels(…)` of those, which a `defineModel` beside `defineEmits` compiles to.
 * Fails naming the component on any other shape, so an emit is never left unread.
 */
function emitNames(name, compiled, babelParse) {
    const program = babelParse(compiled, { sourceType: 'module', plugins: ['typescript'] }).program;
    const exported = program.body.find((node) => node.type === 'ExportDefaultDeclaration');
    let options = exported?.declaration;
    if (options?.type === 'CallExpression') options = options.arguments[0];
    if (options?.type !== 'ObjectExpression') {
        throw new Error(`${name}: a compiled component whose options the check cannot read`);
    }
    const option = options.properties.find(
        (node) => node.type === 'ObjectProperty' && (node.key.name ?? node.key.value) === 'emits',
    );
    const read = (node) => {
        if (
            node.type === 'ArrayExpression' &&
            node.elements.every((e) => e?.type === 'StringLiteral')
        ) {
            return node.elements.map((element) => element.value);
        }
        if (node.type === 'ObjectExpression') {
            return node.properties.map((property) => {
                if (property.type !== 'ObjectProperty' && property.type !== 'ObjectMethod') {
                    throw new Error(`${name}: emits the check cannot read`);
                }
                if (property.computed) throw new Error(`${name}: emits the check cannot read`);
                return property.key.name ?? property.key.value;
            });
        }
        if (node.type === 'CallExpression' && node.callee.name === '_mergeModels') {
            return node.arguments.flatMap(read);
        }
        throw new Error(`${name}: emits the check cannot read`);
    };
    return option ? [...new Set(read(option.value))] : [];
}

/**
 * Every own prop or declared emit of a component that is also a key of the pass-through type it
 * takes, as messages: a collision is always omitted from the pass-through type (`Omit<…>`), so the
 * prop's own declaration is the only one. Read over every `.vue` file under `src/components/` whose
 * `defineProps` takes a pass-through member, exported or not. The own props are Vue's reading
 * (`compileScript`, whose runtime props leave the `@vue-ignore` members out), and so are the emits
 * (`emitNames`, every name the compiled `emits` option registers, a model's included); the type's
 * keys are TypeScript's, over the members as written, `Omit` and `Pick` included.
 */
export function collisionProblems(root) {
    const pkgDir = resolve(root, VUE);
    const vueRequire = createRequire(join(SCRIPT_ROOT, VUE, 'package.json'));
    const { babelParse, parse, compileScript } = vueRequire(vueRequire.resolve('vue/compiler-sfc'));
    const ts = createRequire(join(SCRIPT_ROOT, 'package.json'))('typescript');
    const dir = join(pkgDir, 'src', 'components');
    const files = readdirSync(dir, { recursive: true })
        .filter((path) => path.endsWith('.vue'))
        .sort()
        .map((path) => join(dir, path));
    const read = { fileExists: existsSync, readFile: (path) => readFileSync(path, 'utf8') };
    const rows = [];
    for (const file of files) {
        const source = readFileSync(file, 'utf8');
        const name = relative(dir, file).split('\\').join('/');
        const members = membersOf(name, source);
        if (members.length === 0) continue;
        const { descriptor } = parse(source, { filename: file });
        const compiled = compileScript(descriptor, { id: 'pass-through', fs: read });
        const props = Object.entries(compiled.bindings ?? {})
            .filter(([, kind]) => kind === 'props' || kind === 'props-aliased')
            .map(([key]) => key);
        const emits = emitNames(name, compiled.content, babelParse);
        rows.push({ name, members, props, emits });
    }
    // One module that names each component's type, read by one program.
    const lib = join(pkgDir, 'src', 'lib');
    const probe = join(lib, '__pass_through_keys.ts');
    const text = [
        `import type { ${exportedTypes(lib).join(', ')} } from './passThrough';`,
        ...rows.map((row, at) => `export type T${at} = ${row.members.join(' & ')};`),
    ].join('\n');
    const options = {
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        target: ts.ScriptTarget.ES2022,
    };
    const host = ts.createCompilerHost(options);
    const { getSourceFile, fileExists, readFile } = host;
    host.fileExists = (path) => path === probe || fileExists.call(host, path);
    host.readFile = (path) => (path === probe ? text : readFile.call(host, path));
    host.getSourceFile = (path, language, ...rest) =>
        path === probe
            ? ts.createSourceFile(path, text, language)
            : getSourceFile.call(host, path, language, ...rest);
    const program = ts.createProgram([probe], options, host);
    const errors = ts.getPreEmitDiagnostics(program, program.getSourceFile(probe));
    if (errors.length > 0) {
        const first = ts.flattenDiagnosticMessageText(errors[0].messageText, '\n');
        throw new Error(`the pass-through types do not read: ${first}`);
    }
    const checker = program.getTypeChecker();
    const aliases = program.getSourceFile(probe).statements.filter(ts.isTypeAliasDeclaration);
    const handler = (event) =>
        `on${event.replace(/-(\w)/g, (_, c) => c.toUpperCase()).replace(/^\w/, (c) => c.toUpperCase())}`;
    const problems = [];
    rows.forEach((row, at) => {
        const type = checker.getTypeAtLocation(aliases[at].name);
        const keys = new Set(checker.getPropertiesOfType(type).map((symbol) => symbol.name));
        for (const prop of row.props.filter((key) => keys.has(key))) {
            problems.push(`${row.name}: own prop '${prop}' is a key of ${row.members.join(' & ')}`);
        }
        for (const event of row.emits.filter((key) => keys.has(handler(key)))) {
            problems.push(`${row.name}: emit '${event}' is a key of ${row.members.join(' & ')}`);
        }
    });
    return problems;
}

/** The import specifier of an `exports` entry, relative to the fixture's directory. */
function importPath(exports, entry) {
    return `../${exports[entry].replace(/^\.\//, '').replace(/\.ts$/, '')}`;
}

/** The fixture's text for the components under `root`, formatted as the repository formats. */
export async function renderFixture(root, lists = {}) {
    const { drops = DROPS_ATTRIBUTES, ownProp = OWN_PROP, ownWrite = OWN_WRITE } = lists;
    const skipped = new Set(drops.map(({ name }) => name));
    const left = new Set(
        [...ownProp, ...ownWrite].map(({ name, attribute }) => `${name}#${attribute}`),
    );
    const components = exportedComponents(root).filter(({ name }) => !skipped.has(name));
    const { exports } = JSON.parse(readFileSync(join(root, VUE, 'package.json'), 'utf8'));
    const byEntry = new Map();
    for (const { name, entry } of components) {
        byEntry.set(entry, [...(byEntry.get(entry) ?? []), name]);
    }
    const imports = Object.keys(exports)
        .filter((entry) => byEntry.has(entry))
        .map(
            (entry) =>
                `import { ${[...byEntry.get(entry)].sort().join(', ')} } from '${importPath(exports, entry)}';`,
        );
    const lines = components.flatMap(({ name, file }) => {
        const members = membersOf(name, readFileSync(join(root, VUE, file), 'utf8'));
        return [
            ...PROBES.filter(({ attribute }) => !left.has(`${name}#${attribute}`)),
            ...typeProbes(name, members),
        ].map(({ text }) => `<${name} v-bind="need(${name})" ${text} />`);
    });
    const text = [
        '<script setup lang="ts">',
        '/**',
        ' * Generated by `pnpm passthrough` (scripts/pass-through-fixture.mjs); never edit it by hand.',
        ' * Never mounted: `pnpm typecheck` reads it under `strictTemplates`. Every exported component',
        ' * not listed in the script takes `id`, `title`, `@click` and `@focus` from a strict',
        " * consumer's template, each on a line of its own, and then up to three keys only the",
        ' * pass-through type it names carries (`TYPE_PROBES`, ADR 0037). It is outside `src`, so it',
        ' * does not ship.',
        ' */',
        ...imports,
        '',
        '/**',
        ' * The props a component declares, so that a required prop does not hide the probe. `need`',
        ' * takes only the two shapes `PropsOf` reads, so a component of any other shape fails at its',
        ' * call instead of binding an object the checker never compares with the attributes.',
        ' */',
        'type Readable =',
        '    | (new (...args: never[]) => { $props: object })',
        '    | ((props: never, ...rest: never[]) => unknown);',
        'type PropsOf<T> = T extends new (...args: never[]) => { $props: infer P }',
        '    ? P',
        '    : T extends (props: infer P, ...rest: never[]) => unknown',
        '      ? P',
        '      : never;',
        'function need<T extends Readable>(component: T): PropsOf<T> {',
        '    return component as never;',
        '}',
        'function noop(): void {}',
        '</script>',
        '',
        '<template>',
        ...lines,
        '</template>',
        '',
    ].join('\n');
    const config = await resolveConfig(join(SCRIPT_ROOT, FIXTURE));
    return format(text, { ...config, filepath: FIXTURE });
}

/** The gate's problems under `root`: the lists, then a missing or stale fixture. */
export async function checkFixture(root, lists = {}) {
    const problems = listProblems(exportedComponents(root), {
        drops: lists.drops ?? DROPS_ATTRIBUTES,
        ownProp: lists.ownProp ?? OWN_PROP,
        ownWrite: lists.ownWrite ?? OWN_WRITE,
    });
    const file = join(root, FIXTURE);
    const text = await renderFixture(root, lists);
    if (!existsSync(file)) problems.push(`missing: ${FIXTURE}`);
    else if (readFileSync(file, 'utf8') !== text) problems.push(`stale: ${FIXTURE}`);
    return problems;
}

/** Writes the fixture under `root`, after the lists are found sound. */
export async function writeFixture(root, lists = {}) {
    const problems = listProblems(exportedComponents(root), {
        drops: lists.drops ?? DROPS_ATTRIBUTES,
        ownProp: lists.ownProp ?? OWN_PROP,
        ownWrite: lists.ownWrite ?? OWN_WRITE,
    });
    if (problems.length === 0) writeFileSync(join(root, FIXTURE), await renderFixture(root, lists));
    return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    // `--root` exists for the suite, which runs the command line over a copy of the package.
    const at = process.argv.indexOf('--root');
    const root = at === -1 ? SCRIPT_ROOT : resolve(process.argv[at + 1]);
    const check = process.argv.includes('--check');
    // A component the fixture cannot probe throws, naming it: reported as a problem, not a trace.
    const problems = await (check ? checkFixture(root) : writeFixture(root)).catch((error) => [
        error.message,
    ]);
    for (const problem of problems) console.error(problem);
    if (problems.length > 0) {
        console.error(
            `passthrough${check ? ':check' : ''} found ${problems.length} problems. Fix the lists in scripts/pass-through-fixture.mjs, run \`pnpm passthrough\` and commit ${FIXTURE}.`,
        );
        process.exit(1);
    }
    console.log(check ? 'passthrough:check clean' : `wrote ${FIXTURE}`);
}
