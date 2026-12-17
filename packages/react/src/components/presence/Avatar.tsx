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
import { AvatarFace } from './AvatarFace';
import {
    AVATAR_BADGE,
    AVATAR_ROOT,
    avatarBadgeSizeClass,
    avatarBadgeToneClass,
    avatarBoxClass,
    avatarCutClass,
    avatarGlyphClass,
    avatarSize,
} from './presenceClasses';

// `role` is the avatar's own: `img` when it is named and none when it is hidden.
export type AvatarProps = Omit<ComponentPropsWithRef<'span'>, 'children' | 'role'> & {
    /** The person's name: the accessible name, and the initials when there is no picture. */
    name: string;
    /** The picture. Null, undefined or empty all mean "no picture". */
    src?: string | null;
    /** Replaces the initials derived from `name`. */
    initials?: string;
    /** 22, 28, 34 or 44px; the badge is 8, 10, 12 or 14px. */
    size?: 'xs' | 'sm' | 'md' | 'lg';
    /** Draws the badge. Without it, or with `hidden`, no badge and no state in the name. */
    presence?: Presence;
    /** Replaces the state word in the name. */
    state?: string;
    /** Hides the avatar from assistive technology, for a row that prints the name and the state. */
    decorative?: boolean;
};

/**
 * A person's round avatar: their picture, or their initials on the theme's primary mix, with an
 * optional presence badge on its edge at the bottom end. Presentational: no focus, no input, no
 * event, no children, nothing moves and nothing is announced.
 *
 * THE BADGE is the state role of its presence: available `--success` with a tick, busy a solid
 * `--destructive`, in a meeting `--destructive` with a centre dot, away `--warning` with clock
 * hands, do not disturb `--destructive` with a bar, unknown the status dot's hollow ring. The
 * glyph is drawn from the 10px badge up; at `xs` (22px) the badge is 8px and keeps fill against
 * hollow only, and the name says which state it is. The face is CUT OUT round the badge with a CSS
 * mask (a 2px gap, 1.5px at 22px), so the badge is read against whatever the avatar sits on: a
 * hovered row, a selected row, a picture. The badge against the page, a card, the navigation
 * column, its hovered row and a popover is measured in `contract.json`; any other ground a host
 * puts it on is the host's to measure.
 *
 * THE NAME: the avatar is `role="img"`, named "Nadia Kraus, Available" (`presenceName`), its
 * letters and its badge hidden. `state` replaces the word, as a status dot's `state` does.
 * `hidden` is a viewer who may not see presence: no badge, no word, no attribute, the same avatar
 * as one given no presence, so nothing on it says that a presence exists. A presence this family
 * does not know is drawn as `unknown`. `decorative` hides the whole avatar from assistive
 * technology, for a row that prints the name and the state beside it; a blank name with nothing to
 * say is hidden the same way.
 *
 * The initials are core's `initialsOf(name)` (the first letter of the first two words, the user
 * menu's rule), and `initials` replaces them. A picture that fails to load leaves the initials.
 * `className` lands on the root and replaces what it collides with.
 */
export function Avatar({
    name,
    src,
    initials,
    size: given,
    presence: givenPresence,
    state,
    decorative = false,
    className,
    ...rest
}: AvatarProps) {
    const labels = useFamilyLabels(PRESENCE_LABELS);
    const size = avatarSize(given);
    const normal = normalizePresence(givenPresence);
    // The presence drawn as a badge: none for no presence and for `hidden`.
    const shown = normal === undefined || normal === 'hidden' ? undefined : normal;
    const word =
        shown === undefined ? '' : state?.trim() ? state.trim() : labels[PRESENCE_WORD_KEYS[shown]];
    const person = name.trim();
    const label =
        word === ''
            ? person
            : person === ''
              ? word
              : formatLabel(labels.presenceName, { name: person, state: word });
    const silent = decorative || label === '';
    // The glyph each state draws in its badge; busy's solid fill and unknown's ring draw none.
    const glyph =
        size === 'xs' || shown === undefined || shown === 'busy' || shown === 'unknown'
            ? undefined
            : shown;

    return (
        <span
            {...rest}
            data-slot="avatar"
            data-size={size}
            data-presence={shown}
            role={silent ? undefined : 'img'}
            aria-label={silent ? undefined : label}
            aria-hidden={silent ? 'true' : undefined}
            className={cn(AVATAR_ROOT, avatarBoxClass(size), className)}
        >
            <AvatarFace
                initials={initials ?? initialsOf(name)}
                src={src}
                className={shown === undefined ? undefined : avatarCutClass(size)}
            />
            {shown ? (
                <span
                    data-slot="avatar-badge"
                    aria-hidden="true"
                    className={cn(
                        AVATAR_BADGE,
                        avatarBadgeSizeClass(size),
                        avatarBadgeToneClass(presenceTone(shown) ?? 'neutral'),
                    )}
                >
                    {glyph ? (
                        <svg
                            data-slot="avatar-glyph"
                            data-glyph={glyph}
                            viewBox="0 0 12 12"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                            focusable="false"
                            className={avatarGlyphClass(size)}
                        >
                            {glyph === 'available' ? (
                                <path d="M3 6.2l2 2 4-4.4" />
                            ) : glyph === 'meeting' ? (
                                <circle cx="6" cy="6" r="2" fill="currentColor" stroke="none" />
                            ) : glyph === 'away' ? (
                                <path d="M6 3v3.2l2 1.3" />
                            ) : (
                                <path d="M3 6h6" />
                            )}
                        </svg>
                    ) : null}
                </span>
            ) : null}
        </span>
    );
}
