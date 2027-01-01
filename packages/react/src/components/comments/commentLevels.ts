import { stateToneClasses, toneClasses, type StateTone, type Tone } from '../badge';
import type { SegmentedOption } from '../segmented-choice';

/**
 * What a level and a role pill may be coloured with: one of `Badge`'s hues, or one of its semantic
 * tones, drawn on the theme's own role: `info`, `success`, `warning` and `danger`. `neutral` is the
 * hue of that name, `Badge`'s default, never the semantic tone.
 *
 * Two hues follow the theme's brand rather than their name: `orange` is the theme's second brand
 * colour, which may be green, and `teal` is its primary. A mark that has to read as a warning in
 * every theme takes `warning`.
 */
export type CommentTone = Tone | Exclude<StateTone, 'neutral'>;

/**
 * The visibility-level model: the mechanics the family owns, over a vocabulary the consumer
 * declares.
 *
 * **Nothing here reads meaning out of a key or a label.** A level that leaves the organisation
 * says so with `external`, and how far a level reaches is `reach`. Deriving either from a name
 * is the defect this separation exists to prevent: one of the two implementations this family
 * replaces picks a colour with `value.includes('internal')`, so renaming a level there changes
 * what a reader sees and nothing says it did.
 *
 * Placeholder vocabulary only, everywhere in this package and in the playground. A tenant's own
 * level names are not a design system's wording.
 */
export interface CommentLevel {
    /** The consumer's own key. The family never reads meaning out of it. */
    key: string;
    /** What a reader sees. The consumer's words, never the package's. */
    label: string;
    /** How far it reaches. Lower is more private, so "wider than" is computable. */
    reach: number;
    /** True where the level leaves the organisation. This drives the warning — not the name. */
    external?: boolean;
    /**
     * The marker's badge tone: a hue, or `info`, `success`, `warning` or `danger` on the theme's
     * role. `orange` and `teal` follow the theme's brand colours. Without one the family picks by
     * position; see `levelTone`.
     */
    tone?: CommentTone;
}

/**
 * The narrowest level: the lowest `reach`, and on a tie the earliest declared.
 *
 * The tie-break is declaration order rather than key or label, because ordering by either would
 * make renaming a level move a composer's default — a change of wording that silently changes
 * who can read the next comment.
 */
export function narrowestLevel(levels: readonly CommentLevel[]): CommentLevel | undefined {
    return levels.reduce<CommentLevel | undefined>(
        (narrowest, level) =>
            narrowest === undefined || level.reach < narrowest.reach ? level : narrowest,
        undefined,
    );
}

/**
 * The level with this key, or `undefined` — including for a key the consumer no longer declares.
 *
 * The `null`/`undefined` early return is not redundant with the comparison below it, though it
 * looks it: a level object arriving from untyped data with no `key` of its own would otherwise
 * match a missing key and be returned as the answer.
 */
export function levelByKey(
    levels: readonly CommentLevel[],
    key: string | null | undefined,
): CommentLevel | undefined {
    return key === null || key === undefined
        ? undefined
        : levels.find((level) => level.key === key);
}

/**
 * The tone a level's marker draws. A declared `tone` wins. Otherwise it follows position in
 * reach order: the narrowest is `purple`, the widest is `green`, everything between is `blue`,
 * and a single level is `purple` — it is the narrowest, and nothing is wider than it.
 *
 * It is deliberately not derived from `external`. The warning is what `external` drives; a
 * colour is not a warning, and a consumer whose widest level stays inside the house still wants
 * its widest level to look like the end of the row. Where the two disagree, `tone` is the
 * consumer's override.
 */
export function levelTone(levels: readonly CommentLevel[], level: CommentLevel): CommentTone {
    if (level.tone !== undefined) {
        return level.tone;
    }

    const reaches = levels.map((one) => one.reach);
    const lowest = Math.min(...reaches, level.reach);
    const highest = Math.max(...reaches, level.reach);

    if (level.reach === lowest) {
        return 'purple';
    }

    return level.reach === highest ? 'green' : 'blue';
}

/** Whether a tone is one of the hues; `neutral` is. */
function isHue(tone: CommentTone): tone is Tone {
    return tone in toneClasses;
}

/** The `Badge` prop that draws a tone: `hue` for a hue and for none, `tone` for a semantic one. */
export function toneBadge(
    tone: CommentTone | undefined,
): { hue: Tone | undefined } | { tone: StateTone } {
    return tone === undefined || isHue(tone) ? { hue: tone } : { tone };
}

/**
 * A tone's text utilities, so an edge can draw the same ink as the badge beside it with
 * `bg-current` instead of restating a colour.
 *
 * It reads `badge/index.ts`'s shipped maps rather than holding a second copy: a tone added there
 * cannot leave a level edge with no colour, and a palette change moves both at once. The classes
 * themselves are written literally in that file, which is what makes Tailwind compile them — a
 * class this function returned but nobody wrote would resolve to nothing.
 */
export function toneInk(tone: CommentTone): string {
    return (isHue(tone) ? toneClasses[tone] : stateToneClasses[tone])
        .split(/\s+/)
        .filter((token) => {
            const utility = token.slice(token.lastIndexOf(':') + 1);

            return utility.startsWith('text-');
        })
        .join(' ');
}

/**
 * The options a level switch draws, in the consumer's declaration order.
 *
 * **Not the thread's filter**, which builds its own list: a filter needs an "all levels" entry
 * that is not a level, and it disables nothing — a reader may filter to any level whether or not
 * a reply could reach it.
 *
 * `ceiling` is the reach a reply may not exceed — the level of the comment it answers. Omit it
 * for a new comment, where nothing constrains the choice.
 *
 * **`null` means the ceiling is unknown**, which happens when the comment being answered names a
 * level the consumer no longer declares. Then every level but the narrowest is disabled. Unknown
 * must not quietly mean "no ceiling": that is exactly the silent escalation the guard exists to
 * stop, and the narrowest level is reachable whatever the parent's was.
 *
 * A NUMBER below every declared reach disables every level, the narrowest included. That is not
 * reachable through the intended path — a numeric ceiling is a declared level's own `reach`, so
 * some level always clears it — and a caller that computes one another way gets what it asked
 * for rather than a silent floor.
 */
export function levelOptions(
    levels: readonly CommentLevel[],
    ceiling?: number | null,
): (SegmentedOption & { label: string })[] {
    const narrowest = ceiling === null ? narrowestLevel(levels) : undefined;

    return levels.map((level) => ({
        value: level.key,
        label: level.label,
        disabled:
            ceiling === null ? level !== narrowest : ceiling !== undefined && level.reach > ceiling,
    }));
}
