/**
 * A field for a list of recipients: chips that show a display name and keep an address. The
 * address is the recipient's identity and is in each chip's name and tooltip; a chip is known,
 * unknown, invalid or a group, suggestions come from the caller while typing, and a pasted list
 * becomes one chip per address. Fields inside a `RecipientFieldGroup` (To, Cc and Bcc) pass
 * recipients between them, by a pointer and by the keys.
 */
export { RecipientField } from './RecipientField';
export type { RecipientFieldProps } from './RecipientField';
export { RecipientFieldGroup } from './RecipientFieldGroup';
export type { RecipientFieldGroupProps } from './RecipientFieldGroup';
