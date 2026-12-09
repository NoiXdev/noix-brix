// The rich editor's door (ADR 0014). The family carries `@tiptap/core`, `@tiptap/starter-kit`
// and `@tiptap/extension-link` as optional peers, so it stays off the root barrel: a consumer who
// imports a button must not install an editor. Its three presets add five more, each loaded by
// `import()` only for its prop: `@tiptap/extension-mention` and `@tiptap/suggestion` (mentions),
// `@tiptap/extension-table` (tables), `@tiptap/extension-image` and `@tiptap/pm` (uploads).
//
// Only the editor leaves, with the two types its props name. `RichEditorLinkDialog` is how this
// family asks for a URL and is of no use without it — exporting it would publish a surface
// nobody asked for, and one that reaches the library through nothing but its sibling.

/** A rich text editor, behind its own door with the editor library. */
export { RichEditor } from './RichEditor';
export type { RichEditorAction } from './action';
export type { RichEditorMentionItem, RichEditorMentions, RichEditorUpload } from './presets';
export type { RichEditorFeature } from '@noix-dev/brix-core';
