import type { ComponentPropsWithRef } from 'react';
import {
    PRESENCE_LABELS,
    avatarGroupNames,
    avatarGroupPeople,
    avatarGroupSplit,
    avatarGroupSummaryParts,
    formatLabel,
    initialsOf,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { AvatarFace } from './AvatarFace';
import type { AvatarGroupPerson } from './types';
import {
    AVATAR_GROUP,
    AVATAR_GROUP_MORE,
    AVATAR_GROUP_STACK,
    AVATAR_GROUP_SUMMARY,
    AVATAR_GROUP_SUMMARY_NAMES,
    AVATAR_ROOT,
    avatarBoxClass,
    avatarGroupCutClass,
    avatarGroupOverlapClass,
    avatarSize,
} from './presenceClasses';

// `role` is the group's own: `img` when it is named by its people and none otherwise.
export type AvatarGroupProps = Omit<ComponentPropsWithRef<'span'>, 'children' | 'role'> & {
    /** Everyone in the group, in order. */
    people: readonly AvatarGroupPerson[];
    /** Faces drawn before the counter. */
    max?: number;
    /** 22, 28, 34 or 44px, as `Avatar`. */
    size?: 'xs' | 'sm' | 'md' | 'lg';
    /** Prints "Nadia, Finn and 4 more" beside the stack, which then is hidden. */
    summary?: boolean;
};

/**
 * A stack of faces for a group or the people on a job: each face after the first overlaps the one
 * before by 28% of a face and the face before is cut out round it, as an `Avatar` is cut out round
 * its badge. No badges: the overlap would cover them, and a stack says who, not how they are. No
 * press, no focus, no event of its own, no children.
 *
 * `max` faces are drawn (3 by default) and a counter of the rest, `--muted` with `--foreground`
 * "+3", follows them; with exactly `max + 1` people the last face is drawn instead of "+1".
 *
 * THE NAME: with nothing printed the stack is `role="img"` named by every person in it, in order,
 * joined by a comma, so a screen reader hears the names the counter hides. With `summary` the
 * sentence "Nadia, Finn and 4 more" (the first word of each drawn name, then `avatarGroupSummary`)
 * is printed beside the stack and read, and the faces are hidden; with nobody behind a counter the
 * sentence is the first names alone (core's `avatarGroupSummaryParts`). A person whose name is
 * blank is skipped everywhere: no face, no count, no name. An empty group draws an empty root with
 * no role.
 *
 * The faces are cut with masks, written per reading direction, so the stack overlaps the same way
 * in a right-to-left page. `className` lands on the root and replaces what it collides with.
 */
export function AvatarGroup({
    people: given,
    max = 3,
    size: givenSize,
    summary = false,
    className,
    ...rest
}: AvatarGroupProps) {
    const labels = useFamilyLabels(PRESENCE_LABELS);
    const size = avatarSize(givenSize);
    // Everyone with a name: a person whose name is blank is skipped everywhere.
    const people = avatarGroupPeople(given);
    const split = avatarGroupSplit(people.length, max);
    const faces = people.slice(0, split.faces);
    const name = avatarGroupNames(people.map((person) => person.name));
    const sentence = avatarGroupSummaryParts(
        faces.map((person) => person.name),
        split.more,
        labels.avatarGroupSummary,
    );
    const named = !summary && name !== '';
    // How many parts the stack draws: the faces and the counter, if any.
    const parts = faces.length + (split.more > 0 ? 1 : 0);

    return (
        <span
            {...rest}
            data-slot="avatar-group"
            data-size={size}
            role={named ? 'img' : undefined}
            aria-label={named ? name : undefined}
            className={cn(AVATAR_GROUP, className)}
        >
            {parts > 0 ? (
                <span
                    data-slot="avatar-group-stack"
                    aria-hidden={summary ? 'true' : undefined}
                    className={AVATAR_GROUP_STACK}
                >
                    {faces.map((person, index) => (
                        <span
                            key={index}
                            data-slot="avatar-group-face"
                            className={cn(
                                AVATAR_ROOT,
                                avatarBoxClass(size),
                                index > 0 && avatarGroupOverlapClass(size),
                            )}
                        >
                            <AvatarFace
                                initials={person.initials ?? initialsOf(person.name)}
                                src={person.src}
                                className={cn(index < parts - 1 && avatarGroupCutClass(size))}
                            />
                        </span>
                    ))}
                    {split.more > 0 ? (
                        <span
                            data-slot="avatar-group-face"
                            className={cn(
                                AVATAR_ROOT,
                                avatarBoxClass(size),
                                faces.length > 0 && avatarGroupOverlapClass(size),
                            )}
                        >
                            <span data-slot="avatar-group-more" className={AVATAR_GROUP_MORE}>
                                {formatLabel(labels.avatarGroupMore, { count: split.more })}
                            </span>
                        </span>
                    ) : null}
                </span>
            ) : null}
            {summary && sentence.names !== '' ? (
                <span data-slot="avatar-group-summary" className={AVATAR_GROUP_SUMMARY}>
                    {sentence.before}
                    <span className={AVATAR_GROUP_SUMMARY_NAMES}>{sentence.names}</span>
                    {sentence.after}
                </span>
            ) : null}
        </span>
    );
}
