/**
 * A very small CSS reader for the token checks. It is deliberately not a CSS parser:
 * it finds rule blocks, splits their selector lists and reads their custom-property
 * declarations, which is everything the contract, contrast and frozen-value tests need.
 *
 * Reading the stylesheets as text is the point. A test that imported them through a
 * bundler would assert what the bundler produced; these assertions are about what the
 * files say, which is what a consuming application gets.
 */

interface Block {
    /** The rule's selector list, whitespace collapsed, one entry per top-level comma. For
     *  an at-rule block it is the single at-rule prelude, e.g. `@theme inline`. */
    selectors: string[];
    /** Declarations in source order; a repeated property keeps its last value. */
    declarations: Record<string, string>;
    /** The at-rule preludes this block is nested in, outermost first; empty at top level. */
    atRules: string[];
}

/** Comments out, every run of whitespace collapsed to one space. */
export function normalise(css: string): string {
    return css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ');
}

/** Split a selector list (or any comma list) on commas that are not inside brackets. */
export function splitTopLevel(list: string): string[] {
    const out: string[] = [];
    let depth = 0;
    let current = '';
    for (const char of list) {
        if (char === '(' || char === '[') depth++;
        if (char === ')' || char === ']') depth--;
        if (char === ',' && depth === 0) {
            out.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    out.push(current.trim());
    return out.filter((entry) => entry.length > 0);
}

/**
 * Every rule block in the sheet, each carrying the at-rules it is nested in. Nesting is
 * recorded rather than flattened away, because it changes whether a declaration applies:
 * a role declared only inside `@media (min-width: …)` is unbound at every other width,
 * and a sheet that looked complete would not be.
 */
function blocks(css: string): Block[] {
    const found: Block[] = [];
    walk(normalise(css), [], found);
    return found;
}

function walk(css: string, atRules: string[], found: Block[]): void {
    let index = 0;
    while (index < css.length) {
        const open = css.indexOf('{', index);
        if (open === -1) {
            return;
        }
        const close = matchingBrace(css, open);
        if (close === -1) {
            throw new Error(`unbalanced braces after "${css.slice(index, index + 60)}"`);
        }
        // Statements such as `@import …;` and `@custom-variant …;` sit in front of the
        // first block of a sheet, so the prelude is only what follows the last of them.
        const head = css.slice(index, open);
        const prelude = head.slice(head.lastIndexOf(';') + 1).trim();
        const body = css.slice(open + 1, close);
        // An at-rule: @media and @supports wrap rules, @theme and @layer hold declarations
        // of their own, and @keyframes holds stop blocks. All of them are recorded and
        // walked into, so a caller can decide what nesting it will accept.
        const isAtRule = prelude.startsWith('@');
        found.push({
            selectors: isAtRule ? [prelude] : splitTopLevel(prelude),
            declarations: declarations(body),
            atRules,
        });
        walk(body, isAtRule ? [...atRules, prelude] : atRules, found);
        index = close + 1;
    }
}

function matchingBrace(css: string, open: number): number {
    let depth = 0;
    for (let i = open; i < css.length; i++) {
        if (css[i] === '{') depth++;
        if (css[i] === '}' && --depth === 0) return i;
    }
    return -1;
}

/** The `name: value` pairs directly in a block body, nested blocks skipped. */
function declarations(body: string): Record<string, string> {
    const out: Record<string, string> = {};
    let index = 0;
    while (index < body.length) {
        const open = body.indexOf('{', index);
        const stop = open === -1 ? body.length : open;
        for (const piece of splitStatements(body.slice(index, stop))) {
            const colon = piece.indexOf(':');
            if (colon === -1) continue;
            const name = piece.slice(0, colon).trim();
            const value = piece.slice(colon + 1).trim();
            if (name.length > 0 && value.length > 0) out[name] = value;
        }
        if (open === -1) return out;
        const close = matchingBrace(body, open);
        index = close === -1 ? body.length : close + 1;
    }
    return out;
}

/** Split on semicolons that are not inside brackets, so `var(a, b)` survives. */
function splitStatements(text: string): string[] {
    const out: string[] = [];
    let depth = 0;
    let current = '';
    for (const char of text) {
        if (char === '(' || char === '[') depth++;
        if (char === ')' || char === ']') depth--;
        if (char === ';' && depth === 0) {
            out.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    out.push(current.trim());
    return out;
}

/**
 * A selector in one spelling, so two spellings of the same rule compare equal: the attribute's
 * value in single quotes whichever way it was written (a formatter turns `'x'` into `"x"`, and
 * a bare `x` is valid), and a class compounded in front of an attribute behind it
 * (`.dark[data-brix-theme='x']` is `[data-brix-theme='x'].dark`). A descendant, written with a
 * space, is a different selector and stays one.
 */
export function canonicalSelector(selector: string): string {
    return normalise(selector)
        .trim()
        .replace(
            /\[\s*([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\]\s'"]+))\s*\]/g,
            (_match, name: string, double?: string, single?: string, bare?: string) =>
                `[${name}='${double ?? single ?? bare}']`,
        )
        .replace(/(\.[\w-]+)(\[[^\]]+\])/g, '$2$1');
}

/**
 * Every custom property `selector` declares, exactly as written, merged over the
 * unconditional rules that carry it. Rules nested in an at-rule are ignored: a value
 * that only applies at some widths, or in some colour scheme, is not what the selector
 * binds. `@layer` is the one at-rule that is not a condition — it orders the cascade and
 * every rule inside it applies — so blocks nested only in layers count. `selector` may be
 * an at-rule prelude of its own, such as `@theme inline`, and is compared by
 * `canonicalSelector`, so quote style and compound order do not matter.
 */
export function rawDeclarations(css: string, selector: string): Record<string, string> {
    const wanted = canonicalSelector(selector);
    const own: Record<string, string> = {};
    for (const block of blocks(css)) {
        if (!block.atRules.every((prelude) => /^@layer\b/.test(prelude))) continue;
        if (!block.selectors.some((written) => canonicalSelector(written) === wanted)) continue;
        for (const [name, value] of Object.entries(block.declarations)) {
            if (name.startsWith('--')) own[name] = value;
        }
    }
    return own;
}

/** Whether `selector` has an unconditional rule of its own in `css` that declares `token`. */
export function declaredIn(css: string, selector: string, token: string): boolean {
    return rawDeclarations(css, selector)[token] !== undefined;
}

/**
 * Every custom property `selector` declares, with `var(--x)` references followed to a
 * literal value. References resolve against the rule's own declarations first and then
 * against `inherited`, which is how a nested rule reads a token it does not rebind.
 * Unresolvable references throw rather than being compared as text: a dangling reference
 * is a theme bug, not a value.
 */
export function declaredBy(
    css: string,
    selector: string,
    inherited: Record<string, string> = {},
): Record<string, string> {
    const own = rawDeclarations(css, selector);
    const raw = { ...inherited, ...own };
    const resolved: Record<string, string> = {};
    for (const name of Object.keys(own)) {
        resolved[name] = resolve(raw, name, [], selector);
    }
    return resolved;
}

/**
 * One declaration's value with its `var(--x)` references followed, against `raw`. Throws as
 * `declaredBy` does; it exists so a caller can resolve the tokens it needs one at a time
 * instead of failing on a declaration it never reads.
 */
export function resolveDeclaration(
    raw: Record<string, string>,
    name: string,
    where: string,
): string {
    return resolve(raw, name, [], where);
}

function resolve(raw: Record<string, string>, name: string, seen: string[], where: string): string {
    if (seen.includes(name)) {
        throw new Error(`${where}: ${[...seen, name].join(' -> ')} is a circular reference`);
    }
    const value = raw[name];
    if (value === undefined) {
        throw new Error(`${where}: ${name} is referenced but not declared here`);
    }
    // A two-argument `var(--x, fallback)` is refused rather than resolved. Which arm wins
    // depends on whether --x is set at the element the rule matches, so the value a test
    // would compare is not decidable from the text — and a theme that needs a fallback is
    // saying the token might be unbound, which the contract exists to prevent.
    const guarded = /var\(\s*(--[\w-]+)\s*,/.exec(value);
    if (guarded) {
        throw new Error(
            `${where}: ${name} resolves through var(${guarded[1]}, …) with a fallback; ` +
                `declare ${guarded[1]} instead so the value is decidable`,
        );
    }
    return value.replace(/var\(\s*(--[\w-]+)\s*\)/g, (_match, reference: string) =>
        resolve(raw, reference, [...seen, name], where),
    );
}
