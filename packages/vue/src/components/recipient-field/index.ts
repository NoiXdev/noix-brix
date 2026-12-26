/**
 * A field for a list of recipients: chips that show a display name and keep an address. The
 * address is the recipient's identity and is in each chip's name and tooltip; a chip is known,
 * unknown, invalid or a group, suggestions come from the caller while typing, and a pasted list
 * becomes one chip per address. Fields inside a `RecipientFieldGroup` (To, Cc and Bcc) pass
 * recipients between them, by a pointer and by the keys.
 */
export { default as RecipientField } from './RecipientField.vue';
export type { RecipientFieldProps } from './props';
export { default as RecipientFieldGroup } from './RecipientFieldGroup.vue';
export type { RecipientFieldGroupProps } from './props';
