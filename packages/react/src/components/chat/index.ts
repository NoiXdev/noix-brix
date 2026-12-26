/**
 * Chat: a list of conversations, the stream of one conversation's messages, as rows with the face
 * and the name once per group, and one message with its reactions, its quote, its delivery state
 * and its toolbar. The composer is behind its own door, `@noix-dev/brix-react/chat-composer`.
 */
export { ChatMessage } from './ChatMessage';
export type { ChatMessageProps } from './ChatMessage';
export { ChatStream } from './ChatStream';
export type { ChatStreamProps } from './ChatStream';
export { ConversationList } from './ConversationList';
export type { ConversationListProps } from './ConversationList';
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
