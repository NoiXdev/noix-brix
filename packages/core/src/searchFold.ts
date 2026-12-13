/**
 * The one spelling a search compares in, shared by every matcher of an option list, in core and in
 * both component packages, so that a person who types without accents finds what is written with
 * them, and the other way round.
 */

/**
 * A text as a search compares it, folded in exactly three steps: lower case that does not depend
 * on the locale; `ß` (and its capital) written as `ss`; and canonical decomposition (NFD) with
 * every combining mark taken off. So `Müller Straße` and `muller strasse` meet, and a letter
 * written with a combining mark meets the same letter written precomposed.
 *
 * Nothing else is folded. A letter with no canonical decomposition keeps its own spelling: `ø`,
 * `ł`, `æ` and the dotless `ı` are not `o`, `l`, `ae` or `i`, so `Søren` is not found by
 * `soren`. And the marks are taken off in every script, not only the Latin one: a vowel sign or
 * a virama of another script goes too, so a search in such a script may find more than it should.
 *
 * Fold both the term and the text it is looked for in. The length can change, so an offset into
 * the folded text is not one into the original: a matcher that marks where a term was found keeps
 * its own comparison.
 */
export function foldSearch(text: string): string {
    return text.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/\p{M}/gu, '');
}
