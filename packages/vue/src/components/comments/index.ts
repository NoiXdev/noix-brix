/** Comments and their answers: one message, a thread with a level filter, and a box to write in. */

// The comment family.
//
// **Reached from `src/index.ts`, which is one of the two things that make this directory a
// family** — the other is the `exports` map entry for `./comment-composer` pointing into it, so
// `family-facts.mjs` would find this directory through either door alone. A directory becomes a
// family the moment the public surface reaches it, and four things move together when it does:
// `facts.generated.json` gains an entry, the catalogue spec's three counted sentences each gain
// a family, `catalogue.ts` needs a shipped entry, and `catalogue.test.ts` holds that entry to a
// route and a page. Exporting from here alone reddens `numbers:check` and `catalogue.test.ts`
// with no page to show for it, which is why the export, the page, the route and the counts
// arrived in one commit rather than one per artefact.
//
// `CommentComposer` is deliberately NOT here either: it renders `RichEditor`, which
// carries three editor packages as optional peers, and `pnpm proof` fails any module of the root
// barrel whose graph reaches that family (ADR 0014). It ships from `./composer.ts`, behind
// `@noix-dev/brix-vue/comment-composer`, the way `ImageUpload` ships behind its own door for importing
// the cropper dialog while `FileUpload` stays in the barrel.
export { default as CommentMessage } from './CommentMessage.vue';
export type { CommentMessageProps } from './props';
export { default as CommentThread } from './CommentThread.vue';
export type { CommentEntryAttributes, CommentThreadProps } from './props';
export { default as CommentAttachments } from './CommentAttachments.vue';
export type { CommentAttachmentsProps } from './props';
export { default as CommentAttachment } from './CommentAttachment.vue';
export type { CommentAttachmentProps } from './props';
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
