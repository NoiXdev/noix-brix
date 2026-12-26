/** A person's round avatar with an optional presence badge on its edge. */
export { default as Avatar } from './Avatar.vue';
export type { AvatarProps } from './props';
/** A person's presence as a chip: the dot, the state word, an optional time and a set-by-hand mark. */
export { default as PresenceChip } from './PresenceChip.vue';
export type { PresenceChipProps } from './props';
/** A stack of faces for a group, with a counter for the people it does not draw. */
export { default as AvatarGroup } from './AvatarGroup.vue';
export type { AvatarGroupProps } from './props';
export type { AvatarGroupPerson } from './types';
export type { Presence } from '@noix-dev/brix-core';
