import type { SelectionKey } from './selection';

// Letters and digits pass through; every other character, the hyphen and the underscore included,
// becomes `_`, its code point in hex and a closing `_`. The escape ends in a mark that no hex digit
// and no passed-through character can be, so it reads back one way only, and the hyphen never
// appears inside a part, so the separators between the parts cannot be forged by a scope or a key.
function idSafe(text: string): string {
    let out = '';
    for (const char of text) {
        out += /[A-Za-z0-9]/.test(char) ? char : `_${char.codePointAt(0)!.toString(16)}_`;
    }
    return out;
}

/**
 * The id of the panel a row opens, built from a scope that is unique to the table and the row's
 * key, so rows keyed `1` and `'1'`, and rows of two tables on one page, get ids of their own.
 * The scope is the framework's own id for the table instance; Vue counts those per application, so
 * two separately mounted Vue applications on one page give equal scopes unless each sets
 * `app.config.idPrefix`.
 */
export function rowPanelId(scope: string, key: SelectionKey): string {
    return `${idSafe(scope)}-panel-${typeof key === 'number' ? 'n' : 's'}-${idSafe(String(key))}`;
}
