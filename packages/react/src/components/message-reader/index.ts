/**
 * One received message in two parts: a header with its subject, sender, date, recipients and
 * actions, and a body that draws its HTML or plain text in a sandboxed frame sized to its content.
 */
export { MessageBody } from './MessageBody';
export type { MessageBodyProps } from './MessageBody';
export { MessageHeader } from './MessageHeader';
export type { MessageHeaderProps } from './MessageHeader';
export type { MessageAction } from './types';
export type { MessageAddress, MessageScheme } from '@noix-dev/brix-core';
