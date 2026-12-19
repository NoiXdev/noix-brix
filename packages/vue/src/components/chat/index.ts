/**
 * Chat: a list of conversations, the stream of one conversation's messages, as rows with the face
 * and the name once per group, and one message with its reactions, its quote, its delivery state
 * and its toolbar. The composer is behind its own door, `@noix-dev/brix-vue/chat-composer`.
 */
export { default as ChatMessage } from './ChatMessage.vue';
export { default as ChatStream } from './ChatStream.vue';
export { default as ConversationList } from './ConversationList.vue';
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
