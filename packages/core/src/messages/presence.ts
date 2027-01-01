import { formatLabel } from '../labels/format';

/**
 * What the presence families of both component packages compute without a framework: the states
 * a person's presence takes, the semantic tone each is drawn in, the label key of each state's
 * word, the initials and the first name drawn from a name, and how a stack of faces splits into
 * the faces it draws and the people its counter counts. It lives here so that the Vue and React
 * packages hold one copy.
 */

/**
 * Every presence, in the order a legend lists them. `meeting` is derived (from a calendar, say)
 * where the others are set or observed. `hidden` is a viewer who may not see presence: it draws no
 * badge and says nothing about presence on an avatar.
 */
export const PRESENCES = [
    'available',
    'busy',
    'meeting',
    'away',
    'do-not-disturb',
    'unknown',
    'hidden',
] as const;

/** A person's presence. */
export type Presence = (typeof PRESENCES)[number];

/** The semantic tone a presence is drawn in: the state roles, with no role of its own. */
export type PresenceTone = 'success' | 'warning' | 'danger' | 'neutral';

const TONES: Record<Exclude<Presence, 'hidden'>, PresenceTone> = {
    available: 'success',
    busy: 'danger',
    meeting: 'danger',
    away: 'warning',
    'do-not-disturb': 'danger',
    unknown: 'neutral',
};

/**
 * The tone `presence` is drawn in, or `null` for `hidden`, which draws no tone at all. Three states
 * share `danger`, so the tone alone never says which state it is: the glyph and the word do.
 */
export function presenceTone(presence: Presence): PresenceTone | null {
    return presence === 'hidden' ? null : TONES[presence];
}

/** Whether `value` is a presence this family knows. */
export function isPresence(value: unknown): value is Presence {
    return typeof value === 'string' && (PRESENCES as readonly string[]).includes(value);
}

/**
 * The presence a component draws for what it was given: `undefined` and `null` stay no presence,
 * a presence stays itself, and any other value is drawn as `unknown`, as a status dot draws a tone
 * it does not know as its neutral one. It is never drawn as `hidden`, which only the caller may say.
 */
export function normalizePresence(value: unknown): Presence | undefined {
    if (value === undefined || value === null) return undefined;
    return isPresence(value) ? value : 'unknown';
}

/** The label key of each presence's word, in the presence family's labels. */
export const PRESENCE_WORD_KEYS = Object.freeze({
    available: 'presenceAvailable',
    busy: 'presenceBusy',
    meeting: 'presenceMeeting',
    away: 'presenceAway',
    'do-not-disturb': 'presenceDoNotDisturb',
    unknown: 'presenceUnknown',
    hidden: 'presenceHidden',
} as const satisfies Record<Presence, string>);

/**
 * The initials drawn for `name`: the first letter of each of its first two words, upper-cased.
 * Words are split on white space, so a hyphenated surname is one word. The first letter is the
 * first code point, so an emoji or a letter outside the Basic Multilingual Plane is kept whole,
 * while a letter written as a base and a combining mark keeps its base only. A name of only white
 * space gives no initials.
 */
export function initialsOf(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => Array.from(word)[0]?.toUpperCase() ?? '')
        .join('');
}

/** The first word of `name`, as a stack's printed sentence names a person; `''` for a blank name. */
export function firstNameOf(name: string): string {
    return name.split(/\s+/).find(Boolean) ?? '';
}

/** The faces a stack of `total` people draws, and how many its counter counts. */
export interface AvatarGroupSplit {
    /** How many faces are drawn, from the first person on. */
    faces: number;
    /** How many people the counter counts; `0` draws no counter. */
    more: number;
}

/**
 * How a stack of `total` people splits for `max` faces: every face when there are at most
 * `max + 1` people, since a counter of "+1" would take the place of the one face it hides;
 * otherwise `max` faces and a counter of the rest. `max` is taken as a whole number of at least 1,
 * and one that is not a finite number is the default, 3.
 */
export function avatarGroupSplit(total: number, max = 3): AvatarGroupSplit {
    const people = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
    const shown = Number.isFinite(max) ? Math.max(1, Math.floor(max)) : 3;
    if (people <= shown + 1) return { faces: people, more: 0 };
    return { faces: shown, more: people - shown };
}

/**
 * The names a stack is called by when nothing is printed: every person's name, trimmed, blank ones
 * left out, joined by a comma. A comma rather than a language's "and", because the label contract
 * holds no list pattern and the names are read in one breath either way.
 */
export function avatarGroupNames(names: readonly string[]): string {
    return names
        .map((name) => name.trim())
        .filter(Boolean)
        .join(', ');
}

/**
 * The people a stack draws: everyone whose name is not blank, in order. A person with no name
 * would be a face nobody is told about, so a stack skips them everywhere: no face, no count, no
 * name.
 */
export function avatarGroupPeople<T extends { name: string }>(people: readonly T[]): T[] {
    return people.filter((person) => person.name.trim() !== '');
}

/** The sentence a stack prints with `summary`, in three parts so the names can be set apart. */
export interface AvatarGroupSummaryParts {
    /** The template's text before the names, filled. */
    before: string;
    /** The first names of the people whose faces are drawn, joined by a comma. */
    names: string;
    /** The template's text after the names, filled. */
    after: string;
}

/**
 * The sentence a stack prints beside itself with `summary`, split round the names: the first
 * names of the people whose faces are drawn, joined by a comma, and, when the counter counts
 * anyone, `template` (the `avatarGroupSummary` label, "{names} and {count} more") filled with that
 * count on both sides of `{names}`. With no counter the sentence is the first names alone. A
 * template without `{names}` is put after the names, with a space. The names are set apart at the
 * first `{names}` only: a second one in the same template is left in `after` as written, because
 * the names are one part and are printed once. Blank names are left out.
 */
export function avatarGroupSummaryParts(
    shownNames: readonly string[],
    more: number,
    template: string,
): AvatarGroupSummaryParts {
    const names = shownNames.map(firstNameOf).filter(Boolean).join(', ');
    if (more <= 0) return { before: '', names, after: '' };
    const at = template.indexOf('{names}');
    if (at === -1)
        return { before: '', names, after: ` ${formatLabel(template, { count: more })}` };
    return {
        before: formatLabel(template.slice(0, at), { count: more }),
        names,
        after: formatLabel(template.slice(at + '{names}'.length), { count: more }),
    };
}
