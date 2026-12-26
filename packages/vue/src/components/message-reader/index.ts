/**
 * One received message in two parts: a header with its subject, sender, date, recipients and
 * actions, and a body that draws its HTML or plain text in a sandboxed frame sized to its content.
 */
export { default as MessageBody } from './MessageBody.vue';
export type { MessageBodyProps } from './props';
export { default as MessageHeader } from './MessageHeader.vue';
export type { MessageHeaderProps } from './props';
export type { MessageAction } from './types';
export type { MessageAddress, MessageScheme } from '@noix-dev/brix-core';
