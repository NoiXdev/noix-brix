/**
 * Chat: a list of conversations, the stream of one conversation's messages, as rows with the face
 * and the name once per group, and one message with its reactions, its quote, its delivery state
 * and its toolbar. The composer is behind its own door, `@noix-dev/brix-vue/chat-composer`.
 */
export { default as ChatMessage } from './ChatMessage.vue';
export type { ChatMessageProps } from './props';
export { default as ChatStream } from './ChatStream.vue';
export type { ChatStreamProps } from './props';
export { default as ConversationList } from './ConversationList.vue';
export type { ConversationListProps } from './props';
export type {
    ChatAttachment,
    ChatAuthor,
    ChatConversationItem,
    ChatDeliveryState,
    ChatFace,
    ChatKey,
    ChatMessageItem,
    ChatQuote,
    ChatReaction,
} from '@noix-dev/brix-core';
