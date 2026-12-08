import { withoutComments } from './source-comments.mjs';

// Every class token a family writes, as written: the left half of what `parity:check` compares.
//
// A token is read from a CLASS POSITION and from nowhere else, so the words of a comment, a
// `data-testid`, an aria string or a prose message never become one. The positions:
//
//   `.vue`  the template: a static `class="…"`, and a bound `:class="…"` / `v-bind:class="…"`
//           (the whole expression is read, see below).
//   `.tsx` / `.ts`  `className="…"`, `className={…}` and an object property `className: …`.
//
// An expression is read for the string literals and template chunks in it, with these rules:
//   - a literal compared with `===`, `!==`, `==` or `!=` is a comparison operand, not a class;
//   - a call's arguments are skipped, except `cn(`, `clsx(`, `cx(` and `twMerge(` (their string
//     arguments are classes, and so are the keys of an object argument) and `cva(` (its base
//     string and the values under `variants`; `defaultVariants` and every key are not classes);
//   - an identifier that names a constant or a function of the same family directory is read
//     where it is used, once per use: `const X = 'a b'`, `const Y = cn(…)`, an object of
//     strings, a `cva(…)` result, and the body of a `function` declaration. The family's
//     other files are searched, so `import { textLimitFieldClass } from './textLimit'` reads
//     the strings that function returns. A string hoisted into such a constant therefore
//     reads the same as the string written in place;
//   - `computed(…)` and `useMemo(…)` are read for their first argument, the getter; a
//     dependency list is data;
//   - every bracket opens a frame of a known kind, decided by what stands before it: a `{`
//     opens an OBJECT (after `(`, `,`, `=`, `?`, `return`, …) or a BLOCK (after `=>`, `)`,
//     `else`, `try`, `;`, a `case …:` label, and a function body). Only an object has keys and
//     values. A block is read whole, statement by statement, except a `case` label and the
//     initialiser of a declaration whose name is a constant above (read where it is used, so
//     not twice). A `[` opens an INDEX after a value (a name, a property name such as
//     `sizes.default`, `)`, `]`, `?.`) and an ARRAY after a keyword or an operator.
//   - a TYPE is never a class: what follows `as` and `satisfies`, a declared name's, a
//     parameter's and a parameter list's return annotation, type arguments, and a `type` or
//     `interface` declared in a body (`typeEnd` says where a type stops).
//
// What is not read: a string reached through a property (`props.x`), a call result, another
// directory's constant, the arguments of a call other than the class functions, `cva`
// defaults and variant keys, the second of two constants with one name, or a class assembled
// by concatenation at run time. A class written anywhere but a position above
// (`classList.add(…)`) is not seen either; `el.className = '…'` in a `.ts`/`.tsx` is a position,
// for a literal only.

const CLASS_FUNCTIONS = new Set(['cn', 'clsx', 'cx', 'twMerge']);
/**
 * Words an expression follows: after one of these a `{` opens an object and a `[` an array.
 * After any other word (`else`, `try`, `do`, `finally`, a type name) a `{` opens a block.
 */
const EXPRESSION_KEYWORDS = new Set([
    'return',
    'yield',
    'await',
    'typeof',
    'void',
    'throw',
    'case',
    'in',
    'of',
    'new',
    'delete',
    'instanceof',
    'default',
]);
/** Words after which a `[` opens an array, not an index: the above, and a statement start. */
const KEYWORDS = new Set([...EXPRESSION_KEYWORDS, 'else', 'do']);
const DECLARATIONS = new Set(['const', 'let', 'var']);
/** Calls that hand back what their callback (the first argument) returns. */
const TRANSPARENT = new Set(['computed', 'useMemo']);
const COMPARISONS = new Set(['===', '!==', '==', '!=']);
const OPEN = '([{';
const CLOSE = ')]}';
const PUNCTUATION = ['===', '!==', '...', '==', '!=', '?.', '=>', '&&', '||', '??', '<=', '>='];

/**
 * Tokens of a script expression, from `start`, up to (not including) the first unmatched
 * closing bracket or one of the characters in `stops` at depth 0. A template literal is one
 * token holding its chunks and the tokens of each `${…}`.
 * @returns {{ tokens: object[], end: number }}
 */
function tokenize(text, start, stops = '') {
    const tokens = [];
    let depth = 0;
    let angle = 0;
    let i = start;
    while (i < text.length) {
        const c = text[i];
        if (/\s/.test(c)) {
            i++;
        } else if (c === '"' || c === "'") {
            let j = i + 1;
            let value = '';
            while (j < text.length && text[j] !== c && text[j] !== '\n') {
                if (text[j] === '\\' && j + 1 < text.length) j++;
                value += text[j++];
            }
            if (text[j] === c) {
                tokens.push({ t: 'str', v: value });
                i = j + 1;
            } else {
                // An apostrophe in prose, not a string: leave it as punctuation.
                tokens.push({ t: 'p', v: c });
                i++;
            }
        } else if (c === '`') {
            const chunks = [''];
            const exprs = [];
            let j = i + 1;
            while (j < text.length && text[j] !== '`') {
                if (text[j] === '\\' && j + 1 < text.length) {
                    chunks[chunks.length - 1] += text[j + 1];
                    j += 2;
                } else if (text[j] === '$' && text[j + 1] === '{') {
                    const inner = tokenize(text, j + 2);
                    exprs.push(inner.tokens);
                    chunks.push('');
                    j = inner.end + 1;
                } else {
                    chunks[chunks.length - 1] += text[j++];
                }
            }
            tokens.push({ t: 'tpl', chunks, exprs });
            i = j + 1;
        } else if (/[A-Za-z_$]/.test(c)) {
            let j = i + 1;
            while (j < text.length && /[\w$]/.test(text[j])) j++;
            tokens.push({ t: 'id', v: text.slice(i, j) });
            i = j;
        } else if (/\d/.test(c)) {
            let j = i + 1;
            while (j < text.length && /[\w.]/.test(text[j])) j++;
            tokens.push({ t: 'num', v: text.slice(i, j) });
            i = j;
        } else {
            // A `<` written straight after a name opens type arguments (`defineProps<{…}>`),
            // and a `,` inside them (`Record<'a', string>`) ends nothing.
            const glued = c === '<' && /[\w$]/.test(text[i - 1] ?? '');
            if (glued) angle++;
            else if (c === '>' && angle > 0 && text[i - 1] !== '=') angle--;
            if (OPEN.includes(c)) depth++;
            else if (CLOSE.includes(c)) {
                if (depth === 0) return { tokens, end: i };
                depth--;
            } else if (depth === 0 && angle === 0 && stops.includes(c)) {
                return { tokens, end: i };
            }
            const long = PUNCTUATION.find((p) => text.startsWith(p, i));
            tokens.push({ t: 'p', v: long ?? c, glued });
            i += (long ?? c).length;
        }
    }
    return { tokens, end: text.length };
}

const isPunct = (token, ...values) => token?.t === 'p' && values.includes(token.v);

/** Index of the bracket closing the one at `open`, or the end of the tokens. */
function matching(tokens, open) {
    let depth = 0;
    for (let i = open; i < tokens.length; i++) {
        if (tokens[i].t !== 'p') continue;
        if (OPEN.includes(tokens[i].v)) depth++;
        else if (CLOSE.includes(tokens[i].v) && --depth === 0) return i;
    }
    return tokens.length;
}

/** Index of the `>` closing the type arguments opened at `open`. */
function typeArgumentsEnd(tokens, open) {
    let depth = 0;
    for (let i = open; i < tokens.length; i++) {
        if (isPunct(tokens[i], '<')) depth++;
        else if (isPunct(tokens[i], '>') && --depth === 0) return i;
    }
    return open;
}

/** Index of the last token of the value starting at `from` (a `,` or a closer ends it). */
function valueEnd(tokens, from) {
    let i = from;
    while (i < tokens.length) {
        const token = tokens[i];
        if (token.t === 'p' && OPEN.includes(token.v)) i = matching(tokens, i);
        else if (isPunct(token, ',') || (token.t === 'p' && CLOSE.includes(token.v))) break;
        i++;
    }
    return i - 1;
}

/**
 * What a `{` at `i` opens: a `block` (a function or statement body, which has statements and
 * never a key or a value) or an `object` (a literal, whose keys and values are positions).
 * `labelEnd` is the index of the last `case …:` / `default:` colon, after which a `{` is a block.
 */
function braceKind(tokens, i, stack, labelEnd) {
    const token = tokens[i];
    const prev = tokens[i - 1];
    if (token.block) return 'block';
    if (prev === undefined) return stack.at(-1)?.c === 'block' ? 'block' : 'object';
    if (prev.t === 'id') {
        const property = isPunct(tokens[i - 2], '.', '?.');
        return !property && EXPRESSION_KEYWORDS.has(prev.v) ? 'object' : 'block';
    }
    if (isPunct(prev, '=>', ')', ';', '}')) return 'block';
    if (isPunct(prev, ':') && i - 1 === labelEnd) return 'block';
    if (isPunct(prev, '{')) return stack.at(-1)?.c === 'block' ? 'block' : 'object';
    return 'object';
}

/**
 * What a `[` at `i` opens: an `index` (it reads a value of what stands before it, so nothing
 * inside it is a class) or an `array`. A keyword that is a property name (`sizes.default[…]`)
 * is a name like any other.
 */
function bracketKind(tokens, i) {
    const prev = tokens[i - 1];
    const before = tokens[i - 2];
    if (prev?.t === 'id') {
        const property = isPunct(before, '.', '?.');
        return property || !KEYWORDS.has(prev.v) ? 'index' : 'array';
    }
    if (prev?.t === 'str' || prev?.t === 'tpl') return 'index';
    if (isPunct(prev, ')', ']', '?.')) return 'index';
    // A non-null assertion (`list![i]`): a `!` straight after a value is no negation.
    if (isPunct(prev, '!') && (before?.t === 'id' || isPunct(before, ')', ']'))) return 'index';
    return 'array';
}

/**
 * Index of the last token of the first declarator starting at `from` (after its name): a type
 * annotation and an initialiser, up to a `,` or `;` at depth 0 or the block's closer.
 */
function declarationEnd(tokens, from) {
    let i = from;
    while (i < tokens.length) {
        const token = tokens[i];
        if (token.t === 'p' && OPEN.includes(token.v)) i = matching(tokens, i);
        else if (isPunct(token, ',', ';') || (token.t === 'p' && CLOSE.includes(token.v))) break;
        else if (token.glued && tokens[i - 1]?.t === 'id') i = typeArgumentsEnd(tokens, i);
        i++;
    }
    return i - 1;
}

/** Words that stand before a type and leave it to come (`keyof T`, `readonly string[]`). */
const TYPE_PREFIXES = new Set(['keyof', 'typeof', 'readonly', 'unique', 'infer', 'asserts', 'new']);

/**
 * Index of the first token after the TYPE starting at `from`: names, literals, `|`, `&`, `.`,
 * `[]`, type arguments, object and tuple types, and function types. A type ends at the first
 * token that cannot continue it (`=`, `=>`, `,`, `;`, `?`, `&&`, a closer, a block's `{`).
 */
function typeEnd(tokens, from) {
    let i = from;
    let operand = true;
    while (i < tokens.length) {
        const token = tokens[i];
        if (operand) {
            if (token.t === 'id') operand = TYPE_PREFIXES.has(token.v);
            else if (token.t === 'str' || token.t === 'tpl' || token.t === 'num') operand = false;
            else if (isPunct(token, '(')) {
                // A parenthesised type, or a function type's parameters before its `=>`.
                i = matching(tokens, i);
                if (isPunct(tokens[i + 1], '=>')) i++;
                else operand = false;
            } else if (isPunct(token, '{', '[')) {
                i = matching(tokens, i);
                operand = false;
            } else if (isPunct(token, '<')) i = typeArgumentsEnd(tokens, i);
            else if (!isPunct(token, '|', '&', '-')) break;
        } else if (isPunct(token, '|', '&', '.') || (token.t === 'id' && token.v === 'is')) {
            operand = true;
        } else if (isPunct(token, '[')) i = matching(tokens, i);
        else if (isPunct(token, '<')) i = typeArgumentsEnd(tokens, i);
        else break;
        i++;
    }
    return i;
}

/**
 * Whether the `(` at `open` is a parameter list: its `)` is followed by `=>`, or by a return
 * type and then `=>` or a body's `{`. A group or a call is never followed by either.
 */
function isParameterList(tokens, open) {
    const close = matching(tokens, open);
    const after = tokens[close + 1];
    if (isPunct(after, '=>')) return true;
    if (!isPunct(after, ':')) return false;
    return isPunct(tokens[typeEnd(tokens, close + 2)], '=>', '{');
}

/**
 * Whether the `:` at `i`, directly inside a parameter list, starts a parameter's type: it
 * follows a parameter's name (`(a: T`, `, b?: T`) or a destructured parameter (`({ a }: T`).
 * A `:` anywhere else in the list belongs to a ternary in a default (`a = on ? x : y`).
 */
function annotatesParameter(tokens, i) {
    const prev = tokens[i - 1];
    const starts = (j) => j < 0 || isPunct(tokens[j], '(', ',', '...');
    if (prev?.t === 'id') return starts(i - 2);
    if (isPunct(prev, '?')) return tokens[i - 2]?.t === 'id' && starts(i - 3);
    if (isPunct(prev, '}', ']')) return starts(opening(tokens, i - 1) - 1);
    return false;
}

/** Index of the bracket opening the one that closes at `close`. */
function opening(tokens, close) {
    let depth = 0;
    for (let i = close; i >= 0; i--) {
        if (tokens[i].t !== 'p') continue;
        if (CLOSE.includes(tokens[i].v)) depth++;
        else if (OPEN.includes(tokens[i].v) && --depth === 0) return i;
    }
    return -1;
}

/** Index of the `:` that ends the `case` label starting at `from`. */
function labelColon(tokens, from) {
    let i = from;
    while (i < tokens.length && !isPunct(tokens[i], ':')) {
        if (tokens[i].t === 'p' && OPEN.includes(tokens[i].v)) i = matching(tokens, i);
        i++;
    }
    return i;
}

/**
 * The strings an expression's class positions read. `keys` says whether the keys of an object
 * are classes (an argument of `cn`, a `:class` object) or names (a `cva` variant map).
 *
 * Every bracket opens a frame of a known kind: `(` a group or argument list, `[` an `index` or
 * an `array`, `{` an `object` or a `block` (see `braceKind`). Only an `object` frame has key
 * and value positions; a `,` or `:` in any other frame says nothing about them.
 */
function evaluate(tokens, scope, keys, out, strict = false) {
    const stack = [];
    let labelEnd = -1;
    // The `{` after a skipped return type (`(): 'a' | 'b' {`) is a body.
    let bodyAt = -1;
    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        const prev = tokens[i - 1];
        const next = tokens[i + 1];
        const top = stack.at(-1);
        if (token.t === 'p') {
            if (token.glued && prev?.t === 'id') {
                i = typeArgumentsEnd(tokens, i);
                continue;
            }
            if (token.v === '(') stack.push({ c: '(', params: isParameterList(tokens, i) });
            else if (token.v === '[') stack.push({ c: bracketKind(tokens, i) });
            else if (token.v === '{') {
                const kind = i === bodyAt ? 'block' : braceKind(tokens, i, stack, labelEnd);
                stack.push({ c: kind, value: false });
            } else if (CLOSE.includes(token.v)) {
                const frame = stack.pop();
                // A TYPE is never a class: a parameter list's return type, and the type of a
                // destructured declaration (`const { a }: T`).
                const declared =
                    token.v !== ')' && DECLARATIONS.has(tokens[opening(tokens, i) - 1]?.v);
                if (isPunct(next, ':') && (frame?.params || declared)) {
                    i = typeEnd(tokens, i + 2) - 1;
                    if (isPunct(tokens[i + 1], '{')) bodyAt = i + 1;
                }
            } else if (isPunct(token, ':') && top?.params && annotatesParameter(tokens, i)) {
                i = typeEnd(tokens, i + 1) - 1;
            } else if (isPunct(token, ':') && top?.c === 'object') top.value = true;
            else if (isPunct(token, ',') && top?.c === 'object') top.value = false;
            continue;
        }
        if (token.t === 'id' && !isPunct(prev, '.', '?.')) {
            // A type after `as` or `satisfies`, and a declared name's annotation.
            if ((token.v === 'as' || token.v === 'satisfies') && prev !== undefined) {
                i = typeEnd(tokens, i + 1) - 1;
                continue;
            }
            if (DECLARATIONS.has(prev?.v) && prev.t === 'id' && isPunct(next, ':')) {
                i = typeEnd(tokens, i + 2) - 1;
                continue;
            }
            // A `type` or `interface` declared in a body is all type.
            if (token.v === 'type' && next?.t === 'id' && isPunct(tokens[i + 2], '=', '<')) {
                let j = i + 2;
                if (isPunct(tokens[j], '<')) j = typeArgumentsEnd(tokens, j) + 1;
                i = typeEnd(tokens, j + 1) - 1;
                continue;
            }
            if (token.v === 'interface' && next?.t === 'id') {
                let j = i + 2;
                while (j < tokens.length && !isPunct(tokens[j], '{')) {
                    if (tokens[j].glued) j = typeArgumentsEnd(tokens, j);
                    j++;
                }
                i = matching(tokens, j);
                continue;
            }
            // A label is no value: `case FOO:` names what is compared, `default:` nothing.
            if (token.v === 'case') {
                i = labelEnd = labelColon(tokens, i + 1);
                continue;
            }
            if (token.v === 'default' && isPunct(next, ':') && top?.c === 'block') {
                i = labelEnd = i + 1;
                continue;
            }
            // A declaration in a body whose initialiser is a symbol (see `symbolTable`) is read
            // where the name is used; reading it here as well would count it twice. One that is
            // no symbol (`const t = on ? a : b`) is read here, as any other statement is, and so
            // is every declaration in a call's arguments, where no name is resolved.
            if (
                !strict &&
                DECLARATIONS.has(token.v) &&
                top?.c === 'block' &&
                next?.t === 'id' &&
                scope.symbols.has(next.v)
            ) {
                i = declarationEnd(tokens, i + 2);
                continue;
            }
        }
        const inIndex = top?.c === 'index';
        const inClassValue = keys && stack.some((frame) => frame.c === 'object' && frame.value);
        const isKey =
            isPunct(next, ':') &&
            top?.c === 'object' &&
            (prev === undefined || isPunct(prev, '{', ','));
        if (token.t === 'str') {
            if (strict || inIndex) continue;
            if (isKey) {
                if (keys) out.push(token.v);
            } else if (!isPunct(prev, ...COMPARISONS) && !isPunct(next, ...COMPARISONS)) {
                out.push(token.v);
            }
        } else if (token.t === 'tpl') {
            if (!strict) out.push(...token.chunks);
            for (const expression of token.exprs) evaluate(expression, scope, keys, out, strict);
        } else if (token.t === 'id') {
            if (isPunct(prev, '.', '?.')) {
                if (isPunct(next, '(')) {
                    const close = matching(tokens, i + 1);
                    evaluate(tokens.slice(i + 2, close), scope, keys, out, true);
                    i = close;
                }
            } else if (isKey) {
                if (token.v === 'defaultVariants') i = valueEnd(tokens, i + 2);
                else if (token.v === 'compoundVariants' && !strict) {
                    // Only an entry's `class` is a class; its selectors are variant values.
                    const end = valueEnd(tokens, i + 2);
                    for (let j = i + 2; j <= end; j++) {
                        if (
                            tokens[j].t === 'id' &&
                            (tokens[j].v === 'class' || tokens[j].v === 'className') &&
                            isPunct(tokens[j + 1], ':')
                        ) {
                            const stop = valueEnd(tokens, j + 2);
                            evaluate(tokens.slice(j + 2, stop + 1), scope, false, out);
                            j = stop;
                        }
                    }
                    i = end;
                } else if (keys && !strict) out.push(token.v);
            } else if (isPunct(next, '(')) {
                const close = matching(tokens, i + 1);
                const args = tokens.slice(i + 2, close);
                if (CLASS_FUNCTIONS.has(token.v)) evaluate(args, scope, true, out);
                else if (TRANSPARENT.has(token.v)) {
                    // The getter or factory; `useMemo`'s dependency list is data.
                    const getter = args.slice(0, valueEnd(args, 0) + 1);
                    evaluate(getter, scope, keys, out, strict);
                } else if (token.v === 'cva') evaluate(args, scope, false, out);
                else {
                    // Any other call: its arguments are data, but a `cn(` inside them (the
                    // `computed(() => cn(...))` of a Vue script) is still a class position.
                    if (!strict) resolve(token.v, scope, out);
                    evaluate(args, scope, keys, out, true);
                }
                i = close;
            } else if (
                !strict &&
                !inIndex &&
                // The value of a class object is the condition, not a class.
                !inClassValue &&
                // A name being declared or assigned (`const label = …`) is a binding, not a use.
                !isPunct(next, '=') &&
                !isPunct(prev, ...COMPARISONS) &&
                !isPunct(next, ...COMPARISONS)
            ) {
                // Keys name classes only where the constant itself is handed to `cn`: an index
                // or a property read picks a value, and a `cva` variant map names variants.
                resolve(token.v, scope, out, keys && !isPunct(next, '[', '.', '?.'));
            }
        }
    }
}

/** Reads a same-directory constant or function where it is used. */
function resolve(name, scope, out, keys = false) {
    const symbol = scope.symbols.get(name);
    if (symbol === undefined || scope.active.has(name)) return;
    scope.active.add(name);
    evaluate(symbol(), scope, keys, out);
    scope.active.delete(name);
}

/**
 * The constants and functions a family directory declares whose value can be a class string:
 * a constant that is a string, a template, an object or an array, that is `computed(…)` or an
 * arrow function, or that calls `cn` / `cva`, and every `function` declaration. Looked up by name, from any file of the directory. The
 * first declaration of a name wins.
 * @returns {Map<string, () => object[]>}
 */
function symbolTable(sources) {
    const symbols = new Map();
    for (const text of sources) {
        for (const match of text.matchAll(
            /\b(?:(?:const|let)\s+([A-Za-z_$][\w$]*)\s*(?::[^=;]+)?=(?!=|>)|function\s*\*?\s+([A-Za-z_$][\w$]*)\s*[(<])/g,
        )) {
            const [whole, constant, fn] = match;
            const name = constant ?? fn;
            if (symbols.has(name)) continue;
            const from = match.index + whole.length;
            if (constant !== undefined) {
                const { tokens } = tokenize(text, from, ',;');
                const first = tokens[0];
                const holdsClasses =
                    first?.t === 'str' ||
                    first?.t === 'tpl' ||
                    isPunct(first, '{', '[') ||
                    (first?.t === 'id' && TRANSPARENT.has(first.v)) ||
                    (isPunct(first, '(') && tokens.some((token) => isPunct(token, '=>'))) ||
                    tokens.some(
                        (token) =>
                            token.t === 'id' && (CLASS_FUNCTIONS.has(token.v) || token.v === 'cva'),
                    ) ||
                    holdsString(tokens);
                if (holdsClasses) symbols.set(name, () => tokens);
            } else {
                let body;
                symbols.set(name, () => {
                    if (body === undefined) {
                        const params = tokenize(text, text.indexOf('(', from - 1) + 1);
                        const open = text.indexOf('{', params.end);
                        // The body is a block: statements, never an object's keys.
                        body =
                            open === -1
                                ? []
                                : [
                                      { t: 'p', v: '{', block: true },
                                      ...tokenize(text, open + 1).tokens,
                                      { t: 'p', v: '}' },
                                  ];
                    }
                    return body;
                });
            }
        }
    }
    return symbols;
}

/** Whether an initialiser evaluates to any string of its own (`on ? 'a' : 'b'`, `x && 'a'`). */
function holdsString(tokens) {
    const out = [];
    evaluate(tokens, { symbols: new Map(), active: new Set() }, false, out);
    return out.some((string) => string.trim() !== '');
}

const words = (text) => text.split(/\s+/).filter((word) => word !== '');

/** The character ranges of every `cva(…)` call in a script. */
function cvaRanges(text) {
    return [...text.matchAll(/(?<![\w$.])cva\s*\(/g)].map((match) => [
        match.index,
        tokenize(text, match.index + match[0].length).end,
    ]);
}

/**
 * The class positions of one file: the template of a `.vue`, the whole text of a script. A
 * position is the `class` / `className` attribute or property (in a `.vue` script, the
 * property only), and any attribute that carries
 * a class on for a part (`container-class`, `containerClass`, `inputClassName`). A constant
 * that merely ends in `Class` is a declaration, not a position, and is read where it is used.
 */
function roots(file) {
    const found = [];
    if (file.path.endsWith('.vue')) {
        const start = file.text.indexOf('<template');
        const end = file.text.lastIndexOf('</template>');
        const template = start === -1 || end === -1 ? '' : file.text.slice(start, end);
        for (const [, , value] of template.matchAll(
            /(?<![\w:@.-])(?:[\w]+-)*class\s*=\s*(["'])([\s\S]*?)\1/g,
        )) {
            found.push({ literal: value });
        }
        for (const [, , value] of template.matchAll(
            /(?<![\w-])(?:v-bind)?:(?:[\w]+-)*class\s*=\s*(["'])([\s\S]*?)\1/g,
        )) {
            found.push({ tokens: tokenize(value, 0).tokens });
        }
    }
    // A `.vue` file's script is read for object properties only: its `class=` attributes and
    // `className={…}` forms are template syntax, and `attrs.class` is no key position.
    const code = file.path.endsWith('.vue') ? file.script : file.text;
    const name = String.raw`(?<![\w$])(?<!(?:const|let|var)\s+)[A-Za-z]*(?:[Cc]lass|ClassName|className)`;
    if (!file.path.endsWith('.vue')) {
        for (const [, , value] of code.matchAll(
            new RegExp(String.raw`${name}\s*=\s*(["'])([^"'\n]*)\1`, 'g'),
        )) {
            found.push({ literal: value });
        }
        for (const match of code.matchAll(new RegExp(String.raw`${name}\s*=\s*\{`, 'g'))) {
            found.push({ tokens: tokenize(code, match.index + match[0].length).tokens });
        }
    }
    // An object property, in key position only: `on ? openClass : shutClass` is no property.
    // Inside a `cva(…)` call the `class:` of a compound entry is read by the call itself.
    const inCva = cvaRanges(code);
    for (const match of code.matchAll(new RegExp(String.raw`(?<=[{,]\s*)${name}\s*:\s*`, 'g'))) {
        if (inCva.some(([from, to]) => match.index > from && match.index < to)) continue;
        found.push({ tokens: tokenize(code, match.index + match[0].length, ',;').tokens });
    }
    return found;
}

/**
 * Every class token of a family, as written (variants, `!`, opacity suffix and arbitrary
 * values kept), sorted, one entry per occurrence.
 * @param {{ path: string, text: string }[]} files the family's non-test source files
 * @returns {string[]}
 */
export function classTokens(files) {
    const prepared = files.map((file) => {
        const text = withoutComments(file.text);
        const script = file.path.endsWith('.vue')
            ? [...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n')
            : text;
        return { path: file.path, text, script };
    });
    const scope = {
        symbols: symbolTable(prepared.map((file) => file.script)),
        active: new Set(),
    };
    const found = [];
    for (const file of prepared) {
        for (const root of roots(file)) {
            if (root.literal !== undefined) found.push(...words(root.literal));
            else {
                const strings = [];
                evaluate(root.tokens, scope, true, strings);
                for (const string of strings) found.push(...words(string));
            }
        }
    }
    return found.sort();
}
