// The chat composer's door (ADR 0014), reached as `@noix-dev/brix-react/chat-composer`.
//
// It is behind a door for the comment composer's reason: it carries no library itself, but it
// statically imports `RichEditor`, whose tiptap packages are optional peers, and no module of the
// root barrel may reach that family. `ConversationList`, `ChatStream` and `ChatMessage` reach no
// library and stay in the barrel, and the types the composer takes are exported from there, so a
// type-only import of them compiles away. One name, which `entry.test.ts` holds to.

/** The box a chat message is written in, behind its own door with the rich editor. */
export { ChatComposer } from './ChatComposer';
export type { ChatComposerProps } from './ChatComposer';
