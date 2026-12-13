/**
 * The one spelling a search compares in, shared by every matcher of an option list, in core and in
 * both component packages, so that a person who types without accents finds what is written with
 * them, and the other way round.
 */

/**
 * A text as a search compares it: lower case that does not depend on the locale, `ß` (and its
 * capital) written as `ss`, and every diacritic taken off after canonical decomposition, so
 * `Müller Straße` and `muller strasse` meet. Fold both the term and the text it is looked for in.
 * The length can change, so an offset into the folded text is not one into the original: a
 * matcher that marks where a term was found keeps its own comparison.
 */
export function foldSearch(text: string): string {
    return text.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/\p{M}/gu, '');
}
