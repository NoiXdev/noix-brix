/** Comments and their answers: one message, a thread with a level filter, and a box to write in. */

// The comment family, as the Vue family's `comments/index.ts` exports it.
//
// `CommentComposer` is deliberately NOT here: it renders `RichEditor`, which carries three
// editor packages as optional peers, and no module of the root barrel may reach that family
// (ADR 0014). It ships from `./composer.ts`, behind `@noix-dev/brix-react/comment-composer`, the
// way `ImageUpload` ships behind its own door for importing the crop dialog while `FileUpload`
// stays in the barrel. Nothing exported here imports the composer.
export { CommentMessage } from './CommentMessage';
export type { CommentMessageProps } from './CommentMessage';
export { CommentThread } from './CommentThread';
export type { CommentEntryAttributes, CommentThreadProps } from './CommentThread';
export { CommentAttachments } from './CommentAttachments';
export type { CommentAttachmentsProps } from './CommentAttachments';
export { CommentAttachment } from './CommentAttachment';
export type { CommentAttachmentProps } from './CommentAttachment';
export type {
    CommentEntryContext,
    CommentEvent,
    CommentNode,
    CommentThreadEntry,
} from './commentNode';
export {
    levelByKey,
    levelOptions,
    levelTone,
    narrowestLevel,
    toneBadge,
    toneInk,
    type CommentLevel,
    type CommentTone,
} from './commentLevels';
export { isBlankBody } from './commentBody';
