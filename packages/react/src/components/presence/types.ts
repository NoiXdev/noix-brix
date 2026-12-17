/** One person in an `AvatarGroup`: data rather than a slotted avatar, so the group can count and name them. */
export interface AvatarGroupPerson {
    /** The person's name: their initials, their first name in the printed sentence, and the group's name. */
    name: string;
    /** Their picture. Null, undefined or empty all mean "no picture". */
    src?: string | null;
    /** Replaces the initials derived from `name`. */
    initials?: string;
}
