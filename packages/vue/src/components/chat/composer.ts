// The chat composer's door (ADR 0014), reached as `@noix-dev/brix-vue/chat-composer`.
//
// It is behind a door for the comment composer's reason: it carries no library itself, but it
// statically imports `RichEditor`, whose tiptap packages are optional peers, and `pnpm proof`
// fails any module of the root barrel whose graph reaches that family. `ConversationList`,
// `ChatStream` and `ChatMessage` reach no library and stay in the barrel, and the types the
// composer takes (`ChatAttachment`, `ChatQuote`, `ChatMessageItem`) are exported from there, so a
// type-only import of them compiles away. One name, which `entry.test.ts` holds to.
export { default as ChatComposer } from './ChatComposer.vue';
export type { ChatComposerProps } from './composerProps';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from '../../attributes';
