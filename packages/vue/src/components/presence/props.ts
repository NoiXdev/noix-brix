// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { AvatarGroupPerson } from './types';
import type { Presence } from '@noix-dev/brix-core';

export interface AvatarProps {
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
}

export interface PresenceChipProps {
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
}

export interface AvatarGroupProps {
    /** Everyone in the group, in order. */
    people: readonly AvatarGroupPerson[];
    /** Faces drawn before the counter. */
    max?: number;
    /** 22, 28, 34 or 44px, as `Avatar`. */
    size?: 'xs' | 'sm' | 'md' | 'lg';
    /** Prints "Nadia, Finn and 4 more" beside the stack, which then is hidden. */
    summary?: boolean;
}
