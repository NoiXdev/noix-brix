// The comment composer's door (ADR 0014), reached as `@noix-dev/brix-react/comment-composer`.
//
// It is behind a door for the reason `ImageUpload` is: not because it carries a library itself,
// but because it statically imports a family that does. `CommentComposer` renders `RichEditor`,
// which carries `@tiptap/core`, `@tiptap/starter-kit` and `@tiptap/extension-link` as optional
// peers, and no module of the root barrel may reach that family.
//
// `CommentMessage` and `CommentThread` reach no library and stay in the barrel, the way
// `FileUpload` does beside `ImageUpload`.
//
// **One name, and no prop types beside it.** `CommentLevel` and `CommentNode` are exported from
// the root barrel, and a type-only import compiles away, so a consumer behind this door names them
// from `@noix-dev/brix-react` without any module of this family's graph reaching their bundle. The
// types of the editor's own props and of its JSON are the rich editor door's.

/** The box a comment is written in, behind its own door with the rich editor. */
export { CommentComposer } from './CommentComposer';
export type { CommentComposerEditorProps, CommentComposerProps } from './CommentComposer';
