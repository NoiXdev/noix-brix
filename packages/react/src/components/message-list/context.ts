import { createContext } from 'react';

/**
 * What a `MessageList` gives the head it draws: a way to put focus back on its listbox when the
 * selection bar's clear button, which held it, goes away. Private to the family: a head drawn
 * outside a list (`externalHead`) finds nothing and focuses its own box instead.
 */
export const MessageListFocus = createContext<(() => void) | null>(null);
