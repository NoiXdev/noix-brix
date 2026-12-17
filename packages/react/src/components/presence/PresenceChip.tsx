import type { ComponentPropsWithRef } from 'react';
import {
    PRESENCE_LABELS,
    PRESENCE_WORD_KEYS,
    formatLabel,
    initialsOf,
    normalizePresence,
    presenceTone,
    type Presence,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { stateToneDotClasses } from '../badge';
import { EyeOffIcon, PenLineIcon } from '../icon';
import { STATUS_DOT_HOLLOW } from '../status-dot/statusDotClasses';
import { Tooltip } from '../tooltip';
import { AvatarFace } from './AvatarFace';
import {
    PRESENCE_CHIP,
    PRESENCE_CHIP_DOT,
    PRESENCE_CHIP_FACE,
    PRESENCE_CHIP_FOCUS,
    PRESENCE_CHIP_GLYPH,
    PRESENCE_CHIP_HIDDEN_WORD,
    PRESENCE_CHIP_LEAD_DOT,
    PRESENCE_CHIP_MANUAL,
    PRESENCE_CHIP_NAME,
    PRESENCE_CHIP_SEPARATOR,
    PRESENCE_CHIP_UNTIL,
    PRESENCE_CHIP_WITH_FACE,
    PRESENCE_CHIP_WORD,
} from './presenceClasses';

// `title` is drawn in a tooltip rather than as the native hint, and `tabIndex` is the chip's own:
// `0` with a title and none without one.
export type PresenceChipProps = Omit<
    ComponentPropsWithRef<'span'>,
    'children' | 'title' | 'tabIndex'
> & {
    /** The state: its dot and its word. */
    presence: Presence;
    /** Draws the face form: a 20px face, the name, then the dot and the word. */
    name?: string;
    /** The face's picture, in the face form. */
    src?: string | null;
    /** The time the state ends, already formatted by the caller ("14:30"). */
    until?: string;
    /** Set by hand: the pencil, and "set by hand" read. */
    manual?: boolean;
    /** Replaces the label contract's word. */
    state?: string;
    /** A tooltip that describes the chip; the chip then becomes a tab stop. */
    title?: string;
};

/**
 * A person's presence as one fact in a row of others: the status dot, the state word, an optional
 * "until" time and a pencil when the state was set by hand; with `name`, a 20px face and the name
 * before them. `CHIP_BASE`'s shape on the timer chip's resting ground, the 40% `--muted` wash, where
 * the words are gated pairs over the page, a card and a popover. The dot is the status dot's, in
 * the state's role; the WORDS carry the state, printed for every state, available included.
 *
 * It is read in order, "Busy until 14:30, set by hand": the dot, the face, the separator and the
 * pencil are hidden, and "set by hand" is read but not printed. `until` is a time the caller has
 * already formatted ("14:30"), printed through the label contract ("until {time}"). `hidden` prints
 * "Status hidden" with a crossed eye and no dot, so it is never mistaken for unknown, and says
 * nothing else: no time and no pencil. A presence this family does not know is drawn as `unknown`.
 * `state` replaces the word of any state.
 *
 * The name truncates (`CHIP_LABEL`'s `min-w-0 truncate`); the dot, the word and the time never
 * shrink. In a compact or dense table the chip is 20px high and the face form folds to the dot,
 * by a rule in the tokens' `density.css`, which reads the chip's direct children by their slots.
 *
 * With `title` the chip is the trigger of a `Tooltip` that describes it, so it becomes a tab stop
 * with the recipe's focus ring and gap; hover changes no fill, because nothing happens on a press.
 * Without it, nothing is focusable. No role, no event of its own, no children, nothing moves and
 * nothing is announced. `className` lands on the root and replaces what it collides with.
 */
export function PresenceChip({
    presence: given,
    name,
    src,
    until: givenUntil,
    manual: givenManual = false,
    state,
    title,
    className,
    ...rest
}: PresenceChipProps) {
    const labels = useFamilyLabels(PRESENCE_LABELS);
    const presence = normalizePresence(given) ?? 'unknown';
    const hidden = presence === 'hidden';
    const word = state?.trim() ? state.trim() : labels[PRESENCE_WORD_KEYS[presence]];
    const person = name?.trim() ?? '';
    const until =
        !hidden && givenUntil?.trim()
            ? formatLabel(labels.presenceUntil, { time: givenUntil.trim() })
            : '';
    const manual = !hidden && givenManual;
    const tone = presenceTone(presence);
    const dotClass = cn(
        PRESENCE_CHIP_DOT,
        tone === 'neutral' || tone === null ? STATUS_DOT_HOLLOW : stateToneDotClasses[tone],
    );
    const titled = Boolean(title?.trim());

    return (
        <Tooltip
            as="description"
            disabled={!titled}
            content={title}
            trigger={
                <span
                    {...rest}
                    data-slot="presence-chip"
                    data-presence={presence}
                    data-face={person !== '' ? '' : undefined}
                    tabIndex={titled ? 0 : undefined}
                    className={cn(
                        PRESENCE_CHIP,
                        person !== '' && PRESENCE_CHIP_WITH_FACE,
                        titled && PRESENCE_CHIP_FOCUS,
                        className,
                    )}
                >
                    {person !== '' ? (
                        <>
                            {hidden ? null : (
                                <span
                                    data-slot="presence-chip-lead-dot"
                                    aria-hidden="true"
                                    className={cn(dotClass, PRESENCE_CHIP_LEAD_DOT)}
                                />
                            )}
                            <AvatarFace
                                data-slot="presence-chip-face"
                                aria-hidden="true"
                                initials={initialsOf(person)}
                                src={src}
                                className={PRESENCE_CHIP_FACE}
                            />
                            <span data-slot="presence-chip-name" className={PRESENCE_CHIP_NAME}>
                                {person}
                            </span>
                            <span
                                data-slot="presence-chip-separator"
                                aria-hidden="true"
                                className={PRESENCE_CHIP_SEPARATOR}
                            >
                                ·
                            </span>
                        </>
                    ) : null}
                    {hidden ? (
                        <>
                            <EyeOffIcon
                                data-slot="presence-chip-glyph"
                                className={PRESENCE_CHIP_GLYPH}
                            />
                            <span
                                data-slot="presence-chip-word"
                                className={PRESENCE_CHIP_HIDDEN_WORD}
                            >
                                {` ${word}`}
                            </span>
                        </>
                    ) : (
                        <>
                            <span
                                data-slot="presence-chip-dot"
                                aria-hidden="true"
                                className={dotClass}
                            />
                            <span data-slot="presence-chip-word" className={PRESENCE_CHIP_WORD}>
                                {` ${word}`}
                            </span>
                            {until ? (
                                <span
                                    data-slot="presence-chip-until"
                                    className={PRESENCE_CHIP_UNTIL}
                                >
                                    {` ${until}`}
                                </span>
                            ) : null}
                            {manual ? (
                                <>
                                    <PenLineIcon
                                        data-slot="presence-chip-glyph"
                                        className={PRESENCE_CHIP_GLYPH}
                                    />
                                    <span
                                        data-slot="presence-chip-manual"
                                        className={PRESENCE_CHIP_MANUAL}
                                    >
                                        {`, ${labels.presenceManual}`}
                                    </span>
                                </>
                            ) : null}
                        </>
                    )}
                </span>
            }
        />
    );
}
