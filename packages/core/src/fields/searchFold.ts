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
 * the folded text is not one into the original: to mark where a term was found, use
 * `splitMatches`, which leads each find back to the text as it is written.
 */
export function foldSearch(text: string): string {
    return text.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/\p{M}/gu, '');
}

/** A run of text, and whether the query matched it. */
export interface MatchSegment {
    text: string;
    match: boolean;
}

/** A letter, a digit or a mark: what a word is made of. */
const WORD = /[\p{L}\p{N}\p{M}]/u;
/** Scripts written without a space between words: beside such a character, any place may start one. */
const UNSPACED =
    /[\p{scx=Han}\p{scx=Hira}\p{scx=Kana}\p{scx=Thai}\p{scx=Lao}\p{scx=Khmer}\p{scx=Mymr}]/u;

/** `foldSearch`, with the two lower-case sigmas as one: which is written depends on the place. */
const foldMatch = (text: string): string => foldSearch(text).replace(/ς/g, 'σ');

/**
 * Splits `text` into the runs the query matches and the runs it does not, to draw the matches
 * marked. The query is split on white space into terms, and both sides are compared as
 * `foldSearch` folds them, so `muller` marks `Müller` and `strasse` marks `Straße`; the segments
 * hold the text as it is written, and joined they are the text.
 *
 * A term is marked where it starts a word, and only a term that starts no word of this text is
 * marked inside one: `an` marks one place in `Hartmann, Anna`, the start of the first name, and in
 * `Hartmann` alone it marks the `an` inside. A term that begins with something other than a letter
 * or a digit counts as a start anywhere, and so does any place in a script written without spaces.
 * Where two terms begin at one place the longer wins, so `ab abc` marks `abc` in `abcd`.
 *
 * A character is marked whole or not at all, with the marks written after it: `s` marks `ß`. The
 * result is plain text and nothing here builds markup, so a query that contains markup is drawn as
 * the characters it is.
 */
export function splitMatches(text: string, query: string): MatchSegment[] {
    const terms = [...new Set(query.split(/\s+/).map(foldMatch))]
        .filter((term) => term !== '')
        .sort((a, b) => b.length - a.length);
    if (terms.length === 0 || text === '') {
        return [{ text, match: false }];
    }

    // The folded text, and for each of its units where the character it came from starts and ends
    // in `text`. A mark that folds to nothing belongs to the character before it.
    let folded = '';
    const from: number[] = [];
    const to: number[] = [];
    /** The folded offsets at which a word starts. */
    const starts = new Set<number>();
    let at = 0;
    let before = '';
    for (const character of text) {
        const units = foldMatch(character);
        const end = at + character.length;
        if (units === '') {
            for (let unit = to.length - 1; unit >= 0 && to[unit] === at; unit -= 1) {
                to[unit] = end;
            }
        } else {
            if (!WORD.test(before) || !WORD.test(character) || UNSPACED.test(before + character)) {
                starts.add(folded.length);
            }
            folded += units;
            for (let unit = 0; unit < units.length; unit += 1) {
                from.push(at);
                to.push(end);
            }
            // A mark leaves it: after an emoji and its variation selector a word can start.
            before = character;
        }
        at = end;
    }

    /** The terms that start a word somewhere in this text: only those places are theirs. */
    const atStart = new Set(
        terms.filter((term) => [...starts].some((start) => folded.startsWith(term, start))),
    );

    const segments: MatchSegment[] = [];
    let cursor = 0;
    let unit = 0;
    while (unit < folded.length) {
        const found = terms.find(
            (term) => folded.startsWith(term, unit) && (starts.has(unit) || !atStart.has(term)),
        );
        if (found === undefined) {
            unit += 1;
            continue;
        }
        const start = from[unit]!;
        const end = to[unit + found.length - 1]!;
        if (start > cursor) {
            segments.push({ text: text.slice(cursor, start), match: false });
        }
        segments.push({ text: text.slice(start, end), match: true });
        cursor = end;
        // On to the next whole character: a find may end inside one (`s` in `ß`).
        unit += found.length;
        while (unit < folded.length && from[unit]! < end) {
            unit += 1;
        }
    }
    if (cursor < text.length) {
        segments.push({ text: text.slice(cursor), match: false });
    }
    return segments;
}
