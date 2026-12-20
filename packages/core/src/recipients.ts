/**
 * One recipient of a message: an address, which is its identity, and what a field shows for it.
 * Two recipients are the same when their addresses are equal ignoring case (`recipientKey`).
 */
export interface Recipient {
    /** The address, kept as given; compared trimmed and ignoring case. */
    address: string;
    /** The display name a chip shows; the address is shown when there is none. */
    name?: string;
    /** The face a chip and a suggestion row draw; the initials come from the caller. */
    avatar?: { src?: string | null; initials: string };
    /** Marks a group (a list address); `count` is how many members it has, as the caller knows. */
    group?: { count: number };
}

/** A recipient offered as a suggestion; a disabled one is shown and skipped by the keys. */
export interface RecipientSuggestion extends Recipient {
    /** Shows the row without letting it be picked. */
    disabled?: boolean;
}

/** The separators a recipient field commits on and splits a paste by: a comma and a semicolon. */
export const RECIPIENT_SEPARATORS: readonly string[] = Object.freeze([',', ';']);

const ADDRESS = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/;

/**
 * Whether a text reads as an address: one `@`, a local part, a domain with a dot, no spaces, and
 * none of the characters that structure a recipient list (`<`, `>`, `"`, `,` and `;`), so that a
 * bracket left unbalanced or text beside one is refused. Deliberately loose otherwise, so that no
 * real address is refused; the text is not trimmed first.
 */
export function isRecipientAddress(text: string): boolean {
    return ADDRESS.test(text);
}

/** The form two recipients are compared in: the address, trimmed and in lower case. */
export function recipientKey(recipient: Pick<Recipient, 'address'>): string {
    return recipient.address.trim().toLowerCase();
}

/** What a recipient is called: its trimmed name when it has one, else its address. */
export function recipientLabel(recipient: Pick<Recipient, 'address' | 'name'>): string {
    const name = recipient.name?.trim();
    return name ? name : recipient.address;
}

interface Scan {
    quoted: boolean;
    bracketed: boolean;
}

// Walks a text and calls `visit` for every character outside quotes and angle brackets, so the
// split and the open check read quoting the same way. A backslash inside quotes escapes the next
// character; a quote inside angle brackets is part of the address.
function scan(text: string, visit?: (index: number) => number | void): Scan {
    const state: Scan = { quoted: false, bracketed: false };
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (state.quoted) {
            if (char === '\\') i++;
            else if (char === '"') state.quoted = false;
            continue;
        }
        if (state.bracketed) {
            if (char === '>') state.bracketed = false;
            continue;
        }
        if (char === '"') {
            state.quoted = true;
            continue;
        }
        if (char === '<') {
            state.bracketed = true;
            continue;
        }
        const skip = visit?.(i);
        if (typeof skip === 'number') i += skip;
    }
    return state;
}

/**
 * Whether a text holds an unclosed double quote or angle bracket, so that a separator typed after
 * it is part of a name or an address rather than the end of a recipient.
 */
export function recipientTextIsOpen(text: string): boolean {
    const state = scan(text);
    return state.quoted || state.bracketed;
}

/**
 * Splits a text on the separators and on line breaks that stand outside double quotes and angle
 * brackets. The parts are returned untrimmed, empty ones included, in order.
 */
export function splitRecipientText(
    text: string,
    separators: readonly string[] = RECIPIENT_SEPARATORS,
): string[] {
    const marks = separators.filter((separator) => separator.length > 0);
    const parts: string[] = [];
    let start = 0;
    scan(text, (i) => {
        if (text[i] === '\n') {
            const end = i > start && text[i - 1] === '\r' ? i - 1 : i;
            parts.push(text.slice(start, end));
            start = i + 1;
            return;
        }
        const mark = marks.find((separator) => text.startsWith(separator, i));
        if (mark === undefined) return;
        parts.push(text.slice(start, i));
        start = i + mark.length;
        return mark.length - 1;
    });
    parts.push(text.slice(start));
    return parts;
}

function unquote(name: string): string {
    if (name.length >= 2 && name.startsWith('"') && name.endsWith('"')) {
        return name.slice(1, -1).replace(/\\(["\\])/g, '$1');
    }
    return name;
}

/**
 * Reads one part as `Name <address>`, `"Last, First" <address>` or a bare address, without
 * checking that the address is one. Text after the closing bracket, an unclosed bracket, or
 * brackets that hold no address keep the whole part as the address, so that the check refuses it
 * (its brackets are characters the check never takes); an empty part reads as nothing.
 */
export function readRecipient(part: string): { address: string; name?: string } | undefined {
    const text = part.trim();
    if (text === '') return undefined;
    const open = findBracket(text);
    if (open < 0) return { address: text };
    const close = text.indexOf('>', open);
    if (close < 0 || close !== text.length - 1) return { address: text };
    const address = text.slice(open + 1, close).trim();
    if (address === '') return { address: text };
    const name = unquote(text.slice(0, open).trim()).trim();
    return name ? { name, address } : { address };
}

function findBracket(text: string): number {
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (quoted) {
            if (char === '\\') i++;
            else if (char === '"') quoted = false;
        } else if (char === '"') quoted = true;
        else if (char === '<') return i;
    }
    return -1;
}

/**
 * Reads a pasted or imported list into recipients: split by `splitRecipientText`, each part read
 * by `readRecipient` and kept when its address passes `isRecipientAddress`. The refused parts come
 * back trimmed in `rest`, in order; empty parts are skipped and duplicates are kept.
 */
export function parseRecipients(
    text: string,
    separators: readonly string[] = RECIPIENT_SEPARATORS,
): { recipients: Recipient[]; rest: string[] } {
    const recipients: Recipient[] = [];
    const rest: string[] = [];
    for (const part of splitRecipientText(text, separators)) {
        const read = readRecipient(part);
        if (read === undefined) continue;
        if (isRecipientAddress(read.address)) recipients.push(read);
        else rest.push(part.trim());
    }
    return { recipients, rest };
}

/** What replacing a group by its members gives: the next value and what it took. */
export interface RecipientGroupReplacement<T extends Recipient = Recipient> {
    /** The value with the members in the group's place. */
    next: T[];
    /** The members added, in order. */
    added: T[];
    /** How many members were dropped as duplicates of a recipient already there or of each other. */
    dropped: number;
    /** How many members did not fit under `max`, and were not read. */
    unread: number;
    /** How many members were left out because another field already holds them (`elsewhere`). */
    elsewhere: number;
}

/**
 * Replaces the group at `index` by `members`, in its place and in their order. A member whose
 * address is already a recipient (ignoring case), or repeats an earlier member, is dropped; with
 * `max`, the members that do not fit are not read. A member whose address is in `elsewhere`, the
 * addresses another field of the same group holds (compared ignoring case), is left out and
 * counted apart, so that one recipient never sits in two fields. Answers `undefined` for an index
 * that holds no recipient.
 */
export function replaceRecipientGroup<T extends Recipient>(
    value: readonly T[],
    index: number,
    members: readonly T[],
    max?: number,
    elsewhere?: Iterable<string>,
): RecipientGroupReplacement<T> | undefined {
    if (index < 0 || index >= value.length) return undefined;
    const rest = value.filter((_, at) => at !== index);
    const seen = new Set(rest.map(recipientKey));
    const held = new Set(Array.from(elsewhere ?? [], (address) => recipientKey({ address })));
    const room = max === undefined ? Infinity : Math.max(0, max - rest.length);
    const added: T[] = [];
    let dropped = 0;
    let unread = 0;
    let away = 0;
    for (const member of members) {
        const key = recipientKey(member);
        if (seen.has(key)) {
            dropped++;
            continue;
        }
        seen.add(key);
        if (held.has(key)) {
            away++;
            continue;
        }
        if (added.length >= room) {
            unread++;
            continue;
        }
        added.push(member);
    }
    const next = [...value.slice(0, index), ...added, ...value.slice(index + 1)];
    return { next, added, dropped, unread, elsewhere: away };
}

/**
 * The field a key move reaches from field `from` of `count`, one step in `direction`, passing by
 * the fields `accepts` refuses; `-1` when there is none, so the move clamps at the ends.
 */
export function stepRecipientField(
    count: number,
    from: number,
    direction: 1 | -1,
    accepts: (field: number) => boolean,
): number {
    for (let at = from + direction; at >= 0 && at < count; at += direction) {
        if (accepts(at)) return at;
    }
    return -1;
}

/** A chip's box in viewport coordinates: the subset of `DOMRect` the drop index reads. */
export interface RecipientChipRect {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

/**
 * Where a chip dragged over a field lands among its chips, which wrap in lines: the line nearest
 * the pointer on the block axis, then before the first chip of that line whose midpoint the
 * pointer has not passed in the reading direction, else after the line's last chip. `rects` are
 * the chips in their order, without the dragged one.
 */
export function recipientDropIndex(
    point: { x: number; y: number },
    rects: readonly RecipientChipRect[],
    dir: 'ltr' | 'rtl' = 'ltr',
): number {
    if (rects.length === 0) return 0;
    // The lines, in order: a chip starts a new line when it sits below the previous one's middle.
    const lines: { from: number; to: number; top: number; bottom: number }[] = [];
    rects.forEach((rect, index) => {
        const line = lines.at(-1);
        if (line !== undefined && rect.top < (line.top + line.bottom) / 2) {
            line.to = index;
            line.top = Math.min(line.top, rect.top);
            line.bottom = Math.max(line.bottom, rect.bottom);
        } else {
            lines.push({ from: index, to: index, top: rect.top, bottom: rect.bottom });
        }
    });
    let nearest = lines[0]!;
    let gap = Infinity;
    for (const line of lines) {
        const away = Math.max(line.top - point.y, 0, point.y - line.bottom);
        if (away < gap) {
            gap = away;
            nearest = line;
        }
    }
    for (let index = nearest.from; index <= nearest.to; index++) {
        const rect = rects[index]!;
        const middle = (rect.left + rect.right) / 2;
        if (dir === 'rtl' ? point.x > middle : point.x < middle) return index;
    }
    return nearest.to + 1;
}
