// The rich editor's door (ADR 0014). The family carries `@tiptap/vue-3`,
// `@tiptap/starter-kit` and `@tiptap/extension-link` as optional peers, so it stays off the
// root barrel: a consumer who imports a button must not install an editor. Its three presets add
// five more, each loaded by `import()` only for its prop: `@tiptap/extension-mention` and
// `@tiptap/suggestion` (mentions), `@tiptap/extension-table` (tables), `@tiptap/extension-image`
// and `@tiptap/pm` (uploads).
//
// Only the editor leaves, with the two types its props name. `RichEditorLinkDialog` is how this
// family asks for a URL and is of no use without it — exporting it would publish a surface
// nobody asked for, and one that reaches the library through nothing but its sibling.
export { default as RichEditor } from './RichEditor.vue';
export type { RichEditorAction } from './action';
export type { RichEditorMentionItem, RichEditorMentions, RichEditorUpload } from './presets';
export type { RichEditorFeature } from '@noix-dev/brix-core';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from '../../attributes';
