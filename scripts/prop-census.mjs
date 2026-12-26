import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { parse as parseVue } from 'vue-eslint-parser';
import { familyFacts } from './family-facts.mjs';

// The playground's prop census: for each family, which props its components declare, and which of
// them a playground page sets to a value other than the one the component would use anyway. It
// replaces a figure that was asserted (a hand-written tally of props across the families, with
// the number exercised and never set to a non-default value) and that measured a tree which had
// since grown to 49 families.
// An asserted number cannot be re-read; this one is derived, so the next three families cannot
// age it. The script is the deliverable. What it prints is only today's reading of it.
//
// It REPORTS; it does not judge. `pnpm census` exits 0 whatever it finds, and nothing in CI
// consumes it. Made a gate before anyone had read its output, it would freeze whatever it
// counts today, which is how the asserted figure above came to be quoted as though it were a
// target. The reasoning is `derived-numbers-check.mjs`'s: derive a figure from the source that
// owns it rather than restating it. This extends that from "a number in prose" to "a number
// that was never written down at all", and unlike that check it cannot say a figure is wrong,
// only what the tree says today.
//
// WHICH DIRECTORIES ARE FAMILIES: exactly the ones `family-facts.mjs` reports, by calling it.
// A second definition would be a second instrument, and the two would disagree the day one of
// them learned a third door onto the public surface. The test pins that the key sets are equal.
//
// WHAT COUNTS AS A DECLARED PROP: a property of the type handed to `defineProps` by a component
// the family's own `index.ts` EXPORTS (`export { default as X } from './X.vue'`). A `.vue` file
// the index does not export is internal: a page cannot set its props, so counting them would
// manufacture "gaps" nobody can close. Internal files are still listed in the output, marked as
// such, so the exclusion is visible. A prop is named `Component.prop`, because `class` and
// `size` recur in every component of a family.
//
// THE `defineProps` SHAPES, and why this asks the TypeScript checker rather than reading text.
// Three occur here: a type literal; a `withDefaults(defineProps<…>(), {…})` wrapper; and a prop
// type imported from the underlying library and forwarded through `useForwardProps`, often
// intersected with a literal (`SelectTriggerProps & { size?: … }`). The last is the one a regex
// undercounts, and it undercounts exactly the families that forward most: `SelectItem` takes
// `value` and `disabled` from reka-ui's declaration files, through `interface … extends …`
// chains. So the props of a component are `getPropertiesOfType` of its `defineProps` type
// argument, in a program that holds every component's script as a virtual `.ts` file and
// resolves its imports as the build would.
//
// WHAT IT DOES NOT READ, AND SAYS SO. A family is reported as UNKNOWN, with its reason and with
// `declared`, `exercised` and `unexercised` set to null rather than to empty lists, when any
// component of it has a prop type with an identifier the checker cannot resolve (a missing
// package, a missing name, an alias to nothing, anywhere along the `extends` chain), props
// declared at run time (`defineProps(['a'])`, an options object), props destructured with
// defaults (`const { a = 1 } = defineProps<…>()`, whose defaults this does not read), a
// `defineComponent`, or a family whose index exports no `.vue` component. An empty list would
// be a statement that the family is complete, and a census that silently counts a family it
// cannot read as having nothing unexercised is worse than none, because someone will quote it.
// null makes a consumer that sums `.length` throw instead.
//
// WHAT COUNTS AS EXERCISED. A prop is exercised when a PAGE sets it, on a tag of its own family's
// component, to a value other than the one the component would have used had the attribute been
// left off. A page is a `.vue` file under `apps/playground/src/views` that draws
// `<FamilyPage family="…">`. Three things are deliberately not exercise:
//   - a test file. `*.test.ts` is never read, so a prop only a suite sets does not count. Counting
//     tests is the generous error: a suite proves the component, not that anyone can see it.
//     (The page is read as a template, through `vue-eslint-parser`, not grepped, so a prop named
//     in a comment, a heading or a code sample on the page is not a use.)
//   - a prop set to its own default. `size="md"` over `size: 'md'`, `:bold="false"` over
//     `bold: false`, and any boolean prop set to false, since an absent boolean is false. This is
//     the spec's own wording: "never set to a non-default value". A literal is compared with the
//     default's literal; a default this cannot read as a literal (a factory, an identifier) equals
//     nothing, so a literal set against one counts.
//   - an attribute that is no declared prop (`aria-label`, `data-testid`) or a `v-bind="…"`
//     spread, whose keys it cannot see. A prop reachable only through a spread is not credited.
// A BINDING it cannot evaluate (`:size="chosen"`, `v-model`) counts as exercised, because it
// is not provably the default, and is flagged `dynamic: true` in the evidence so the generosity
// is visible. A SECOND generosity: a literal set against a default this could not read as a
// literal (a factory, an identifier, `as const`) also counts, since it cannot be shown to be
// equal, and is flagged `opaqueDefault: true`. A THIRD: an INHERITED prop (declared outside the
// component's own file) with no default in a `withDefaults` is compared against `undefined` (or
// false, for a boolean), but its real default lives in the library or a shared type, which this
// does not read, so a literal equal to it is credited; flagged `unverifiedDefault: true`.
// What remains is "checked": a literal that differs from a default this DID read (a declared
// default, or the absent default of a prop of the component's own file). That is the word the
// output uses, and it claims no more than that: it is not "proven non-default".
//
// THE DIRECTION OF EACH ERROR, because a caveat pointing the wrong way is worse than none. The
// three generosities make `exercised` too HIGH. A setting this cannot attribute (see blind spots)
// makes it too LOW: a prop set through a spread is invisible, so it reads as unexercised. So
// `exercised` is not a ceiling and not a floor, and `unexercised` is overcounted wherever
// `unattributed` is above zero. Both directions are printed.
//
// A static attribute on a numeric prop is read as the number the author meant: `step="5"` over
// `step: 5` is the default. Vue itself would pass the string "5"; reading the intent is this
// script's choice, made so a page is not credited for a spelling, and the output states it. The
// same goes for `disabled=""` and `disabled="disabled"` on a boolean (Vue does cast those).
//
// NATIVE ELEMENTS ARE NOT COMPONENTS. A tag is matched to a component only when it is written as
// one: it has a capital or a dash. `<input>` on the Input page is an HTML element, not `Input`.
//
// ELSEWHERE. A prop that no page of its own family sets, but some other page does (a job
// listing drawing a `DataTable`), is listed under `elsewhere` and NOT credited: the census
// asks whether a family's own page can show the prop, which is what the playground is for.
//
// ENUMERATIONS. A prop typed as a union of literals declares steps, and a page can set the prop
// and still draw only one of them, so a prop-level count would call `size` done after `size="sm"`.
// For each, the steps are listed in declaration order with the ones a page draws: a step is
// drawn when a page sets it literally, or when it is the default and some occurrence on the page
// leaves the prop off. `dynamic` marks a prop with a binding the census cannot read, whose real
// range of steps is unknowable here.
//
// A family with no page is reported, with status `no-page`: every declared prop is then
// unexercised, which is true, and it is counted in the totals rather than skipped.
//
// BLIND SPOTS, COUNTED RATHER THAN MERELY NAMED. Components drawn through `<component :is>`, a
// `v-bind="…"` spread on a component, and a component imported under an alias (`Button as B`) are
// not attributed. Each is detectable, so each is counted per family and in the totals as
// `unattributed`, and a page that draws `<FamilyPage>` with a family it cannot read is listed.
// A render function is not detectable and is not counted. A family's own count holds only what sits
// on its OWN pages and could have been counted for it: the spreads and aliased imports that name
// its components, and the `<component :is>` (whose target is unknowable). One on another family's
// page cannot make this family's `exercised` too low, since only its own pages are read. The
// unit is an OCCURRENCE (an element or an import), which may hide any number of props. The
// all-views total counts every occurrence. Where it is above zero the
// family's unexercised props may be OVERcounted, and the output says so beside the family.
//
// KNOWN LIMITS (named, not handled): aliased default imports (`import C from`) and
// `import * as`, a node_modules member type that does not resolve, and the closures below.
// The printed output carries the first two, so a zero beside "aliased component imports" is
// never read as a clean bill of health.
// A tag is matched to a
// component by its name with case and dashes ignored, so two families exporting the same
// component name would be ambiguous: both families are then reported unknown, with the reason,
// rather than one of them guessed at. The script's only non-zero exit is a crash, such as a missing
// token file; it never exits non-zero because of what it found.

const COMPONENTS = 'packages/vue/src/components';
const VIEWS = 'apps/playground/src/views';

const read = (path) => readFileSync(path, 'utf8');
const posix = (path) => path.split(sep).join('/');

function* filesUnder(dir) {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) yield* filesUnder(full);
        else if (entry.isFile()) yield full;
    }
}

/** Top-level comma split, so `A extends Record<string, X>, B` is two parameters. */
function splitParameters(text) {
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < text.length; i++) {
        if ('<([{'.includes(text[i])) depth++;
        else if ('>)]}'.includes(text[i]) && text[i - 1] !== '=') depth--;
        else if (text[i] === ',' && depth === 0) {
            parts.push(text.slice(start, i));
            start = i + 1;
        }
    }
    parts.push(text.slice(start));
    return parts.map((part) => part.trim()).filter(Boolean);
}

/**
 * The script blocks of a component as TypeScript. A `generic="T extends Row"` attribute declares
 * type parameters the block's own text does not, so each becomes a `type T = Row;` (`unknown`
 * with no constraint): enough for a props type that mentions `T` to resolve. The real parameter
 * would make `rows: T[]` generic; no prop's NAME, or its enumeration, depends on that.
 */
function scriptOf(source) {
    const blocks = [
        ...source.matchAll(/<script\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/script>/g),
    ];
    const aliases = blocks.flatMap(([, attributes]) => {
        const generic = /\bgeneric\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(attributes);
        return splitParameters(generic?.[1] ?? generic?.[2] ?? '').map((parameter) => {
            const [, name, constraint] =
                /^(\w+)(?:\s+extends\s+([^=]+?))?(?:\s*=.*)?$/s.exec(parameter) ?? [];
            return name ? `type ${name} = ${constraint ?? 'unknown'};` : '';
        });
    });
    return [...aliases, ...blocks.map((block) => block[2])].join('\n');
}

/** `max-length` -> `maxLength`, as Vue normalises an attribute to a prop. */
/** A decimal numeral, as an author writes one; not hex, binary or octal, which Vue does not read. */
const DECIMAL = /^\s*[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?\s*$/i;
const kebab = (name) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const camelize = (name) => name.replace(/-(\w)/g, (_, c) => c.toUpperCase());
const tagKey = (name) => name.replace(/-/g, '').toLowerCase();
/** A component is written with a capital or a dash; `input`, `label`, `table` are HTML. */
const isComponentTag = (tag) => /[A-Z-]/.test(tag);
/** A suite, whatever it is written in, is not a page and not a component. */
const isTestFile = (file) => /\.(test|spec)\.\w+$/.test(file);

// ---------------------------------------------------------------------------------------------
// Literals: just enough to tell "set to its default" from "set to something else".
// ---------------------------------------------------------------------------------------------

/** @returns {string | null} a canonical key for a literal expression, or null when it is not one */
function literalKey(text) {
    const t = text.trim();
    let match;
    if ((match = /^'((?:[^'\\]|\\.)*)'$/.exec(t) ?? /^"((?:[^"\\]|\\.)*)"$/.exec(t))) {
        return `s:${match[1]}`;
    }
    if ((match = /^`([^`$\\]*)`$/.exec(t))) return `s:${match[1]}`;
    if (/^-?\d+(\.\d+)?$/.test(t)) return `n:${Number(t)}`;
    if (t === 'true' || t === 'false') return `b:${t}`;
    if (t === 'null' || t === 'undefined') return t;
    return null;
}

/** What a literal key reads as in a report: the string without its quotes, else the text. */
const display = (key) =>
    key.startsWith('s:') || key.startsWith('n:') || key.startsWith('b:') ? key.slice(2) : key;

// ---------------------------------------------------------------------------------------------
// Components: one TypeScript program over every component's script, imports resolved as built.
// ---------------------------------------------------------------------------------------------

const OPTIONS = {
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    skipLibCheck: true,
    noEmit: true,
    types: [],
    allowImportingTsExtensions: true,
};

function leftmost(node) {
    let current = node;
    while (ts.isQualifiedName(current)) current = current.left;
    while (ts.isPropertyAccessExpression(current)) current = current.expression;
    return ts.isIdentifier(current) ? current : null;
}

/**
 * The names in a props type the checker cannot resolve. An unresolved name does not fail: it
 * becomes `any`, and an intersection with `any` is `any` with no properties, which would read as
 * "this component declares nothing". So the names are walked, through `extends` clauses and
 * aliases, and any that lead nowhere are returned.
 */
function unresolvedNames(typeNode, checker, program) {
    const bad = new Set();
    const seen = new Set();
    const check = (identifier) => {
        if (identifier === null) return;
        let symbol = checker.getSymbolAtLocation(identifier);
        if (symbol && symbol.flags & ts.SymbolFlags.Alias)
            symbol = checker.getAliasedSymbol(symbol);
        if (!symbol || !symbol.declarations || symbol.declarations.length === 0) {
            bad.add(identifier.text);
            return;
        }
        for (const declaration of symbol.declarations) {
            if (
                seen.has(declaration) ||
                program.isSourceFileDefaultLibrary(declaration.getSourceFile())
            ) {
                continue;
            }
            seen.add(declaration);
            if (ts.isInterfaceDeclaration(declaration)) {
                for (const clause of declaration.heritageClauses ?? []) visit(clause);
            } else if (ts.isTypeAliasDeclaration(declaration)) {
                visit(declaration.type);
            }
        }
    };
    const visit = (node) => {
        if (ts.isTypeReferenceNode(node)) check(leftmost(node.typeName));
        else if (ts.isExpressionWithTypeArguments(node)) check(leftmost(node.expression));
        else if (ts.isTypeQueryNode(node)) check(leftmost(node.exprName));
        ts.forEachChild(node, visit);
    };
    visit(typeNode);
    return [...bad];
}

/** Literal members of a union in the order they are written, following aliases. Null if not one. */
function writtenSteps(node, checker) {
    if (ts.isParenthesizedTypeNode(node)) return writtenSteps(node.type, checker);
    if (ts.isLiteralTypeNode(node)) {
        if (ts.isStringLiteral(node.literal)) return [node.literal.text];
        if (ts.isNumericLiteral(node.literal)) return [node.literal.text];
        return null;
    }
    if (ts.isUnionTypeNode(node)) {
        const out = [];
        for (const member of node.types) {
            if (member.kind === ts.SyntaxKind.UndefinedKeyword) continue;
            const steps = writtenSteps(member, checker);
            if (steps === null) return null;
            out.push(...steps);
        }
        return out;
    }
    if (ts.isTypeReferenceNode(node)) {
        let symbol = checker.getSymbolAtLocation(leftmost(node.typeName) ?? node.typeName);
        if (symbol && symbol.flags & ts.SymbolFlags.Alias)
            symbol = checker.getAliasedSymbol(symbol);
        const declaration = symbol?.declarations?.find(ts.isTypeAliasDeclaration);
        return declaration ? writtenSteps(declaration.type, checker) : null;
    }
    return null;
}

const isBooleanish = (type) =>
    (type.flags & ts.TypeFlags.BooleanLike) !== 0 ||
    (type.isUnion() &&
        type.types.some((member) => (member.flags & ts.TypeFlags.BooleanLike) !== 0));

/** The steps of a literal-union prop, written order where it can be read, else sorted. */
function stepsOf(symbol, type, checker) {
    if (!type.isUnion() || type.types.length < 2) return null;
    if (
        !type.types.every(
            (m) => m.flags & (ts.TypeFlags.StringLiteral | ts.TypeFlags.NumberLiteral),
        )
    ) {
        return null;
    }
    const values = type.types.map((m) => String(m.value)).sort();
    const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0];
    const written =
        declaration && ts.isPropertySignature(declaration) && declaration.type
            ? writtenSteps(declaration.type, checker)
            : null;
    return written && [...written].sort().join('\0') === values.join('\0') ? written : values;
}

/**
 * @typedef {{ name: string, boolean: boolean, defaultKey: string | null | undefined, steps: string[] | null }} Prop
 * `defaultKey`: a literal key, `null` for a default this cannot read as a literal, and
 * `undefined` for no default at all.
 */

/** Reads one component's props. Returns `{ props, shape }` or `{ reason }`. */
function readComponent(file, program, checker, virtualName) {
    const source = program.getSourceFile(virtualName);
    const ownProps = join(dirname(virtualName), 'props.ts');
    const relativeFile = file;
    if (!source) return { reason: `${relativeFile}: not in the program` };
    let wrapper = null;
    let call = null;
    const find = (node) => {
        if (call === null && ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
            if (node.expression.text === 'withDefaults') {
                const inner = node.arguments[0];
                if (
                    inner &&
                    ts.isCallExpression(inner) &&
                    inner.expression.getText(source) === 'defineProps'
                ) {
                    wrapper = node;
                    call = inner;
                }
            } else if (node.expression.text === 'defineProps') {
                call = node;
            }
        }
        ts.forEachChild(node, find);
    };
    find(source);
    if (/\bdefineComponent\s*\(/.test(source.text)) {
        return {
            reason: `${relativeFile}: built with defineComponent, whose props this does not read`,
        };
    }
    if (call === null) return { props: [], shape: 'none' };
    const typeNode = call.typeArguments?.[0];
    if (!typeNode) {
        return { reason: `${relativeFile}: props are declared at run time, not by a type` };
    }
    const outer = wrapper ?? call;
    const parent = outer.parent;
    if (ts.isVariableDeclaration(parent) && ts.isObjectBindingPattern(parent.name)) {
        return {
            reason: `${relativeFile}: props are destructured, and their defaults are not read`,
        };
    }
    const defaults = new Map();
    if (wrapper !== null) {
        const literal = wrapper.arguments[1];
        if (!literal || !ts.isObjectLiteralExpression(literal)) {
            return {
                reason: `${relativeFile}: the withDefaults defaults are not an object literal`,
            };
        }
        for (const property of literal.properties) {
            if (ts.isPropertyAssignment(property) && property.name) {
                defaults.set(
                    property.name.getText(source).replace(/^['"]|['"]$/g, ''),
                    literalKey(property.initializer.getText(source)),
                );
            } else if (property.name) {
                defaults.set(property.name.getText(source), null);
            }
        }
    }
    const unresolved = unresolvedNames(typeNode, checker, program);
    if (unresolved.length > 0) {
        return {
            reason: `${relativeFile}: the props type names ${unresolved.map((n) => `\`${n}\``).join(', ')}, which does not resolve`,
        };
    }
    const type = checker.getTypeFromTypeNode(typeNode);
    if (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) {
        return { reason: `${relativeFile}: the props type did not resolve` };
    }
    const props = checker.getPropertiesOfType(type).map((symbol) => {
        const propType = checker.getNonNullableType(checker.getTypeOfSymbol(symbol));
        const boolean = isBooleanish(propType);
        const members = propType.isUnion() ? propType.types : [propType];
        const numeric =
            members.some((m) => m.flags & ts.TypeFlags.NumberLike) &&
            !members.some((m) => m.flags & (ts.TypeFlags.String | ts.TypeFlags.Any));
        return {
            name: symbol.name,
            boolean,
            numeric,
            // Own when the component's script or its family's `props.ts`, where the props
            // interface lives, declares it; inherited when only a library or a shared type does.
            inherited: !(symbol.declarations ?? []).some(
                (d) => d.getSourceFile() === source || d.getSourceFile().fileName === ownProps,
            ),
            defaultKey: defaults.has(symbol.name) ? defaults.get(symbol.name) : undefined,
            steps: stepsOf(symbol, propType, checker),
        };
    });
    const kind =
        {
            [ts.SyntaxKind.TypeLiteral]: 'literal',
            [ts.SyntaxKind.TypeReference]: 'reference',
            [ts.SyntaxKind.IntersectionType]: 'intersection',
        }[typeNode.kind] ?? ts.SyntaxKind[typeNode.kind];
    return { props, shape: `${wrapper ? 'withDefaults+' : ''}${kind}` };
}

// ---------------------------------------------------------------------------------------------
// Families: which components are public, which are internal.
// ---------------------------------------------------------------------------------------------

/** `export { default as X } from './X.vue'` -> [{ name, file }], absolute. Null: no readable index. */
function publicComponents(indexFile) {
    if (!existsSync(indexFile)) return null;
    const source = ts.createSourceFile(indexFile, read(indexFile), ts.ScriptTarget.ESNext, true);
    const found = [];
    for (const statement of source.statements) {
        if (
            ts.isExportDeclaration(statement) &&
            statement.moduleSpecifier &&
            ts.isStringLiteral(statement.moduleSpecifier) &&
            statement.moduleSpecifier.text.endsWith('.vue') &&
            statement.exportClause &&
            ts.isNamedExports(statement.exportClause)
        ) {
            for (const element of statement.exportClause.elements) {
                if (element.propertyName?.text === 'default') {
                    found.push({
                        name: element.name.text,
                        file: resolve(dirname(indexFile), statement.moduleSpecifier.text),
                    });
                }
            }
        }
    }
    return found;
}

// ---------------------------------------------------------------------------------------------
// Pages: templates read as templates.
// ---------------------------------------------------------------------------------------------

/** @typedef {{ kind: 'bare' | 'static' | 'bound' | 'model', text: string | null }} Setting */

function* elementsOf(node) {
    if (node.type === 'VElement') yield node;
    for (const child of node.children ?? []) yield* elementsOf(child);
}

/** Every element of a view that carries at least one attribute-like setting, with its props. */
function readPage(path, source, byTag) {
    const ast = parseVue(source, { sourceType: 'module', parser: false });
    const occurrences = [];
    let family = null;
    let familyUnreadable = false;
    const unattributed = { spreads: 0, dynamicIs: 0, aliasedImports: 0 };
    const blind = [];
    for (const [, specifiers] of scriptOf(source).matchAll(
        /\bimport\s+(?:type\s+)?\{([^}]*)\}\s*from/g,
    )) {
        for (const specifier of specifiers.split(',')) {
            const [imported, local] = specifier.replace(/^\s*type\s+/, '').split(/\s+as\s+/);
            if (local && byTag.has(tagKey(imported.trim()))) {
                unattributed.aliasedImports++;
                blind.push({
                    kind: 'aliasedImports',
                    family: byTag.get(tagKey(imported.trim())).family,
                });
            }
        }
    }
    for (const element of elementsOf(ast.templateBody ?? { children: [] })) {
        /** @type {Map<string, Setting>} */
        const settings = new Map();
        for (const attribute of element.startTag.attributes) {
            if (!attribute.directive) {
                const name = camelize(attribute.key.rawName ?? attribute.key.name);
                settings.set(
                    name,
                    attribute.value === null
                        ? { kind: 'bare', text: null }
                        : { kind: 'static', text: attribute.value.value },
                );
                continue;
            }
            const directive = attribute.key.name.name;
            const argument = attribute.key.argument;
            const named =
                argument && argument.type === 'VIdentifier'
                    ? camelize(argument.rawName ?? argument.name)
                    : null;
            if (directive === 'bind' && named !== null) {
                const range = attribute.value?.range;
                settings.set(named, {
                    kind: 'bound',
                    text: range ? source.slice(range[0] + 1, range[1] - 1) : '',
                });
            } else if (directive === 'model') {
                settings.set(named ?? 'modelValue', { kind: 'model', text: null });
            }
        }
        const tag = element.rawName ?? element.name;
        const spread = element.startTag.attributes.some(
            (a) => a.directive && a.key.name.name === 'bind' && !a.key.argument,
        );
        if (spread && isComponentTag(tag) && byTag.has(tagKey(tag))) {
            unattributed.spreads++;
            blind.push({ kind: 'spreads', family: byTag.get(tagKey(tag)).family });
        }
        if (tag.toLowerCase() === 'component' && (settings.has('is') || spread)) {
            unattributed.dynamicIs++;
            blind.push({ kind: 'dynamicIs', family: null });
        }
        if (tagKey(tag) === 'familypage') {
            if (settings.get('family')?.kind === 'static') family = settings.get('family').text;
            else familyUnreadable = true;
        }
        occurrences.push({ tag, settings });
    }
    return { path, family, familyUnreadable, unattributed, blind, occurrences };
}

// ---------------------------------------------------------------------------------------------
// The census.
// ---------------------------------------------------------------------------------------------

/**
 * @typedef {{
 *   status: 'read' | 'no-page' | 'unknown',
 *   declared: string[] | null,
 *   exercised: string[] | null,
 *   unexercised: string[] | null,
 *   unknown: string[],
 *   pages: string[],
 *   components: { name: string, file: string, public: boolean, shape: string | null, props: number | null }[],
 *   evidence: Record<string, { page: string, value: string, dynamic: boolean, opaqueDefault: boolean, unverifiedDefault: boolean }>,
 *   elsewhere: string[],
 *   enumerations: Record<string, { steps: string[], drawn: string[], undrawn: string[], dynamic: boolean }>,
 * }} Entry
 * @param {string} root
 * @returns {Record<string, Entry>} keyed by family, as `family-facts.mjs` keys its own output
 */
export function propCensus(root) {
    const families = Object.keys(familyFacts(root)).sort();
    const rel = (file) => posix(relative(root, file));

    // Components, per family.
    const virtual = new Map();
    const layout = {};
    for (const family of families) {
        const dir = resolve(root, COMPONENTS, family);
        const exported = publicComponents(join(dir, 'index.ts'));
        const reasons = [];
        const publics = exported ?? [];
        if (exported === null)
            reasons.push(`${rel(join(dir, 'index.ts'))}: there is no index to read`);
        else if (publics.length === 0)
            reasons.push(`${rel(join(dir, 'index.ts'))}: it exports no .vue component`);
        for (const { file } of publics) {
            if (!existsSync(file)) reasons.push(`${rel(file)}: exported but not there`);
            else virtual.set(`${file}.ts`, scriptOf(read(file)));
        }
        const exportedFiles = new Set(publics.map((c) => c.file));
        const internal = [...filesUnder(dir)]
            .filter((f) => f.endsWith('.vue') && !isTestFile(f) && !exportedFiles.has(f))
            .map((file) => ({ name: basename(file, '.vue'), file }));
        for (const file of filesUnder(dir)) {
            if (
                file.endsWith('.ts') &&
                !file.endsWith('.test.ts') &&
                /\bdefineComponent\s*\(/.test(read(file))
            ) {
                reasons.push(
                    `${rel(file)}: builds a component with defineComponent, whose props this does not read`,
                );
            }
        }
        layout[family] = { publics, internal, reasons };
    }

    const program = (() => {
        const host = ts.createCompilerHost(OPTIONS, true);
        const { fileExists, readFile, getSourceFile } = host;
        host.fileExists = (f) => virtual.has(f) || fileExists(f);
        host.readFile = (f) => virtual.get(f) ?? readFile(f);
        host.getSourceFile = (f, languageVersion, ...rest) =>
            virtual.has(f)
                ? ts.createSourceFile(f, virtual.get(f), languageVersion, true)
                : getSourceFile(f, languageVersion, ...rest);
        host.getCurrentDirectory = () => root;
        return ts.createProgram([...virtual.keys()], OPTIONS, host);
    })();
    const checker = program.getTypeChecker();

    // Components by the name a page draws them with.
    const byTag = new Map();
    const collisions = [];
    const parsed = {};
    for (const family of families) {
        const { publics, reasons } = layout[family];
        parsed[family] = [];
        for (const { name, file } of publics) {
            if (!existsSync(file)) continue;
            const key = tagKey(name);
            if (byTag.has(key))
                collisions.push({ name, families: [byTag.get(key).family, family] });
            const read_ = readComponent(rel(file), program, checker, `${file}.ts`);
            if (read_.reason) reasons.push(read_.reason);
            if (!byTag.has(key)) byTag.set(key, { family, name });
            parsed[family].push({ name, file, ...read_ });
        }
    }

    for (const { name, families: pair } of collisions) {
        for (const family of pair) {
            layout[family].reasons.push(
                `a component named ${name} is exported by both ${pair.join(' and ')}, so a page tag cannot be attributed`,
            );
        }
    }

    // Pages.
    const views = [...filesUnder(resolve(root, VIEWS))]
        .filter((f) => f.endsWith('.vue') && !isTestFile(f))
        .sort();
    const pages = views.map((file) => {
        try {
            return readPage(rel(file), read(file), byTag);
        } catch (error) {
            return {
                path: rel(file),
                family: /\bfamily="([^"]+)"/.exec(read(file))?.[1] ?? null,
                failed: String(error.message ?? error),
                familyUnreadable: false,
                unattributed: { spreads: 0, dynamicIs: 0, aliasedImports: 0 },
                blind: [],
                occurrences: [],
            };
        }
    });

    const result = {};
    for (const family of families) {
        const { internal, reasons } = layout[family];
        const own = pages.filter((page) => page.family === family);
        const others = pages.filter((page) => page.family !== family);
        for (const page of own)
            if (page.failed)
                reasons.push(`${page.path}: the page could not be parsed (${page.failed})`);
        const components = [
            ...parsed[family].map((c) => ({
                name: c.name,
                file: rel(c.file),
                public: true,
                shape: c.shape ?? null,
                props: c.props?.length ?? null,
            })),
            ...internal.map((c) => ({
                name: c.name,
                file: rel(c.file),
                public: false,
                shape: null,
                props: null,
            })),
        ].sort((a, b) => (a.file < b.file ? -1 : 1));
        const entry = {
            status: 'read',
            declared: null,
            exercised: null,
            unexercised: null,
            unknown: reasons,
            pages: own.map((p) => p.path),
            components,
            evidence: {},
            elsewhere: [],
            enumerations: {},
            inherited: [],
            // Only what sits on the family's OWN pages and could have been counted for it: a
            // spread or aliased import naming its components, or an `:is` (target unknowable).
            unattributed: Object.fromEntries(
                ['spreads', 'dynamicIs', 'aliasedImports'].map((kind) => [
                    kind,
                    own
                        .flatMap((page) => page.blind)
                        .filter(
                            (x) => x.kind === kind && (x.family === family || x.family === null),
                        ).length,
                ]),
            ),
        };
        result[family] = entry;
        if (reasons.length > 0) {
            entry.status = 'unknown';
            continue;
        }
        entry.status = own.length === 0 ? 'no-page' : 'read';

        const declared = [];
        const exercised = [];
        const unexercised = [];
        const elsewhere = [];
        const inherited = [];
        for (const component of parsed[family]) {
            for (const prop of component.props) {
                const id = `${component.name}.${prop.name}`;
                declared.push(id);
                if (prop.inherited) inherited.push(id);
                const defaultKey =
                    prop.defaultKey !== undefined
                        ? prop.defaultKey
                        : prop.boolean
                          ? 'b:false'
                          : 'undefined';
                const settingsOn = (set) =>
                    set.flatMap((page) =>
                        page.occurrences
                            .filter(
                                (o) =>
                                    isComponentTag(o.tag) &&
                                    byTag.get(tagKey(o.tag))?.name === component.name,
                            )
                            .map((o) => ({
                                page: page.path,
                                setting: o.settings.get(prop.name) ?? null,
                            })),
                    );
                /** The literal key of a setting, or null if it is a binding this cannot read. */
                const keyOf = ({ kind, text }) =>
                    kind === 'bare'
                        ? prop.boolean
                            ? 'b:true'
                            : 's:'
                        : kind === 'static'
                          ? prop.numeric && DECIMAL.test(text)
                              ? `n:${Number(text)}`
                              : prop.boolean &&
                                  (text === '' || text === prop.name || text === kebab(prop.name))
                                ? 'b:true'
                                : `s:${text}`
                          : kind === 'bound'
                            ? literalKey(text)
                            : null;
                const differs = (setting) => {
                    const key = keyOf(setting);
                    return key === null || key === 'undefined'
                        ? key === null
                        : defaultKey === null || key !== defaultKey;
                };
                const here = settingsOn(own);
                const set = here.filter((s) => s.setting !== null);
                const different = set.filter((s) => differs(s.setting));
                if (different.length > 0) {
                    exercised.push(id);
                    const unverified = prop.inherited && prop.defaultKey === undefined;
                    const checked = different.find(
                        (s) => keyOf(s.setting) !== null && defaultKey !== null && !unverified,
                    );
                    const literal =
                        checked ??
                        different.find((s) => keyOf(s.setting) !== null && defaultKey !== null) ??
                        different.find((s) => keyOf(s.setting) !== null);
                    const pick = literal ?? different[0];
                    entry.evidence[id] = {
                        page: pick.page,
                        value: literal
                            ? display(keyOf(literal.setting))
                            : (pick.setting.text ?? 'v-model'),
                        dynamic: !literal,
                        opaqueDefault: Boolean(literal) && defaultKey === null,
                        unverifiedDefault: Boolean(literal) && !checked && defaultKey !== null,
                    };
                } else {
                    unexercised.push(id);
                    if (settingsOn(others).some((s) => s.setting !== null && differs(s.setting)))
                        elsewhere.push(id);
                }
                if (prop.steps) {
                    const drawn = new Set();
                    for (const { setting } of set) {
                        const key = keyOf(setting);
                        if (key !== null && prop.steps.includes(display(key)))
                            drawn.add(display(key));
                    }
                    const omitted = here.some((s) => s.setting === null);
                    if (omitted && typeof prop.defaultKey === 'string')
                        drawn.add(display(prop.defaultKey));
                    entry.enumerations[id] = {
                        steps: prop.steps,
                        drawn: prop.steps.filter((s) => drawn.has(s)),
                        undrawn: prop.steps.filter((s) => !drawn.has(s)),
                        dynamic: set.some((s) => keyOf(s.setting) === null),
                    };
                }
            }
        }
        entry.declared = declared.sort();
        entry.exercised = exercised.sort();
        entry.unexercised = unexercised.sort();
        entry.elsewhere = elsewhere.sort();
        entry.inherited = inherited.sort();
    }
    Object.defineProperty(result, 'walked', {
        enumerable: false,
        value: {
            pages: pages.filter((p) => p.family && families.includes(p.family)).map((p) => p.path),
            otherViews: pages
                .filter((p) => !p.family || !families.includes(p.family))
                .map((p) => p.path),
            // A view that draws <FamilyPage> without a family it can read, or cannot be parsed:
            // its settings are in nobody's census.
            unreadableViews: pages
                .filter(
                    (p) =>
                        p.familyUnreadable ||
                        p.failed ||
                        (p.family && !families.includes(p.family)),
                )
                .map((p) => p.path),
            unattributed: {
                spreads: pages.reduce((n, p) => n + p.unattributed.spreads, 0),
                dynamicIs: pages.reduce((n, p) => n + p.unattributed.dynamicIs, 0),
                aliasedImports: pages.reduce((n, p) => n + p.unattributed.aliasedImports, 0),
            },
        },
    });
    return result;
}

// ---------------------------------------------------------------------------------------------
// The report.
// ---------------------------------------------------------------------------------------------

/**
 * @param {ReturnType<typeof propCensus>} census
 * @param {{ detail?: boolean }} [options]
 * @returns {string[]} lines
 */
export function summarise(census, { detail = false } = {}) {
    const names = Object.keys(census);
    const readable = names.filter((n) => census[n].status !== 'unknown');
    const unknown = names.filter((n) => census[n].status === 'unknown');
    const noPage = names.filter((n) => census[n].status === 'no-page');
    const publicFiles = names.flatMap((n) => census[n].components.filter((c) => c.public));
    const internalFiles = names.flatMap((n) => census[n].components.filter((c) => !c.public));
    const lines = [];

    const count = (key) => readable.reduce((total, n) => total + census[n][key].length, 0);
    const evidenceOf = (flag) =>
        readable.reduce(
            (total, n) => total + Object.values(census[n].evidence).filter((e) => e[flag]).length,
            0,
        );
    const dynamic = evidenceOf('dynamic');
    const opaque = evidenceOf('opaqueDefault');
    const exercisedTotal = count('exercised');
    const unattributedOf = (n) => {
        const u = census[n].unattributed;
        return u.spreads + u.dynamicIs + u.aliasedImports;
    };
    const walked = census.walked;
    lines.push('prop census: a report, not a gate (exit 0 whatever it finds)', '');
    lines.push('Definitions');
    lines.push(
        '  unit        a component-prop pair, Component.prop: Card.size and CardTitle.size are two',
    );
    lines.push(
        '  family      a directory the public surface reaches, as family-facts.mjs counts them',
    );
    lines.push(
        '  declared    a property of the defineProps type of a component the family index exports;',
    );
    lines.push(
        '              type literal, withDefaults and imported types alike. "inherited" is the part',
    );
    lines.push(
        "              declared outside the component file and its family's props.ts: a library type or a shared",
    );
    lines.push(
        '              repo type, not known to be library props. The spec counted a different',
    );
    lines.push('              population and the two cannot be reconciled from here');
    lines.push(
        '  exercised   set by a page of the family itself (never a test) to a value other than the',
    );
    lines.push(
        '              prop default. Too HIGH by three generosities it names: dynamic (a binding it',
    );
    lines.push(
        '              cannot read), opaque default (a literal against a default it cannot read as a',
    );
    lines.push(
        '              literal), unverified default (an inherited prop whose real default it does not',
    );
    lines.push(
        '              read). Too LOW by unattributed settings (below). Neither a ceiling nor a floor',
    );
    lines.push(
        '  checked     a literal that differs from a default it did read. No proof of non-default: a claim no',
    );
    lines.push('              stronger than that comparison');
    lines.push(
        '  unattributed  occurrences it could not attribute: v-bind spreads on a component, <component :is>,',
    );
    lines.push(
        '              components imported under an alias. Their props read as unexercised, so',
    );
    lines.push(
        '              unexercised is OVERcounted (and exercised undercounted) wherever they occur',
    );
    lines.push(
        '  coercion    a static attribute on a numeric prop is read as the number (step="5" is 5);',
    );
    lines.push(
        '              Vue passes the string. This is a choice, made so a spelling is not credited',
    );
    lines.push(
        '  unknown     a family it cannot read; excluded from the totals, never counted as complete',
    );
    lines.push(
        '  not seen    a member type from a node_modules .d.ts that does not resolve is not checked, only',
    );
    lines.push(
        '              the props type as a whole is: such a prop is counted but its steps may be missing',
    );
    lines.push('');
    lines.push('Walked');
    lines.push(`  families           ${names.length}`);
    lines.push(
        `  family pages       ${names.reduce((total, n) => total + census[n].pages.length, 0)} under apps/playground/src/views, each drawing <FamilyPage family="...">; tests never read`,
    );
    lines.push(
        `  other views        ${walked?.otherViews.length ?? '?'}, read for "elsewhere" only:`,
    );
    for (const view of walked?.otherViews ?? []) lines.push(`    ${view}`);
    lines.push(
        `  component files    ${publicFiles.length} exported by a family index; ${internalFiles.length} internal, not counted (all listed per family below)`,
    );
    lines.push('');
    lines.push('Totals, over the families it could read');
    lines.push(
        `  families    ${readable.length} (${noPage.length} with no page: ${noPage.join(', ') || 'none'})`,
    );
    const inheritedTotal = count('inherited');
    lines.push(
        `  declared    ${count('declared')}  (own ${count('declared') - inheritedTotal}, inherited ${inheritedTotal})`,
    );
    const unverified = evidenceOf('unverifiedDefault');
    const attributedBlind = names.reduce((total, n) => total + unattributedOf(n), 0);
    lines.push(
        `  exercised   ${exercisedTotal}  (too high by the three generosities below, too low by an unknown number of props behind ${attributedBlind} unattributed occurrence(s) on the families' own pages)`,
    );
    lines.push(`  unexercised ${count('unexercised')}`);
    lines.push(
        `  of the exercised: checked ${exercisedTotal - dynamic - opaque - unverified} (a literal against a default it read),`,
    );
    lines.push(
        `    dynamic ${dynamic} (a binding it cannot read), opaque default ${opaque}, unverified default ${unverified} (inherited, default not read)`,
    );
    const elsewhere = readable.reduce((total, n) => total + census[n].elsewhere.length, 0);
    lines.push(`  of the unexercised, set to a non-default value on some other page: ${elsewhere}`);
    const u = walked?.unattributed ?? { spreads: 0, dynamicIs: 0, aliasedImports: 0 };
    lines.push(
        `  unattributed occurrences (every view; a family's own figure counts only its components): ${u.spreads} v-bind spreads on a component, ${u.dynamicIs} <component :is>, ${u.aliasedImports} aliased component imports`,
    );
    lines.push(
        '    the aliased count covers ONE spelling, `{ X as Y }`; a default import under another name and',
    );
    lines.push(
        '    `import * as` are not detected at all, so a zero there is not evidence there are none',
    );
    lines.push(
        `  views whose family it could not recover, or could not parse: ${walked?.unreadableViews.length ?? '?'}${walked?.unreadableViews.length ? ` (${walked.unreadableViews.join(', ')})` : ''}`,
    );
    lines.push(`  unknown families (${unknown.length}): ${unknown.join(', ') || 'none'}`);
    for (const name of unknown)
        for (const reason of census[name].unknown) lines.push(`    ${name}: ${reason}`);
    lines.push('');
    lines.push('Per family');
    const width = Math.max(...names.map((n) => n.length));
    const pad = `  ${' '.repeat(width)}  `;
    for (const name of names) {
        const entry = census[name];
        const files = [
            ...entry.pages.map((page) => `${pad}page: ${page}`),
            ...entry.components.map(
                (c) =>
                    `${pad}${c.public ? 'component' : 'internal '}: ${c.file}${c.public ? ` (${c.shape}, ${c.props} props)` : ''}`,
            ),
        ];
        if (entry.status === 'unknown') {
            lines.push(`  ${name.padEnd(width)}  UNKNOWN`, ...files);
            continue;
        }
        const tag = entry.status === 'no-page' ? '  (no page)' : '';
        const blind = unattributedOf(name);
        lines.push(
            `  ${name.padEnd(width)}  declared ${String(entry.declared.length).padStart(2)}  exercised ${String(entry.exercised.length).padStart(2)}  unexercised ${String(entry.unexercised.length).padStart(2)}${tag}${blind > 0 ? `  unattributed ${blind} (unexercised may be overcounted)` : ''}`,
        );
        if (entry.unexercised.length > 0)
            lines.push(`${pad}not set: ${entry.unexercised.join(', ')}`);
        lines.push(...files);
        if (detail) {
            for (const [id, e] of Object.entries(entry.evidence)) {
                const how = e.dynamic
                    ? ' (dynamic)'
                    : e.opaqueDefault
                      ? ' (opaque default)'
                      : e.unverifiedDefault
                        ? ' (unverified default)'
                        : '';
                lines.push(`${pad}set: ${id} = ${e.value}${how}`);
            }
        }
    }
    lines.push('');
    lines.push('Enumerations whose steps a page mostly does not draw (undrawn outnumber drawn)');
    const rows = names
        .flatMap((n) =>
            Object.entries(census[n].enumerations ?? {}).map(([id, e]) => ({
                family: n,
                id,
                ...e,
            })),
        )
        .filter((row) => row.undrawn.length > row.drawn.length)
        .sort(
            (a, b) =>
                b.undrawn.length / b.steps.length - a.undrawn.length / a.steps.length ||
                (a.id < b.id ? -1 : 1),
        );
    for (const row of rows) {
        lines.push(
            `  ${row.id} (${row.family}): drawn ${row.drawn.length} of ${row.steps.length}; not drawn: ${row.undrawn.join(', ')}${row.dynamic ? '  [has a binding it cannot read]' : ''}`,
        );
    }
    if (rows.length === 0) lines.push('  none');
    return lines;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    for (const line of summarise(propCensus(root), { detail: process.argv.includes('--detail') })) {
        console.log(line);
    }
}
