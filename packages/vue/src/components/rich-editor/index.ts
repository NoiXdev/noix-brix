// The rich editor's door (ADR 0014). The family carries `@tiptap/vue-3`,
// `@tiptap/starter-kit` and `@tiptap/extension-link` as optional peers, so it stays off the
// root barrel: a consumer who imports a button must not install an editor. Its three presets add
// five more, each loaded by `import()` only for its prop: `@tiptap/extension-mention` and
// `@tiptap/suggestion` (mentions), `@tiptap/extension-table` (tables), `@tiptap/extension-image`
// and `@tiptap/pm` (uploads).
//
// The fourth preset, `mergeFields`, needs none of its own: its chip is built from the editor
// library, and its typed trigger reuses `@tiptap/suggestion` and `@tiptap/pm`.
//
// The editor leaves, with the types its props name, and `richEditorNodeView`, which draws a
// consumer's own node with a component of theirs. `RichEditorLinkDialog` is how this
// family asks for a URL and is of no use without it — exporting it would publish a surface
// nobody asked for, and one that reaches the library through nothing but its sibling.
export { default as RichEditor } from './RichEditor.vue';
export type { RichEditorProps } from './props';
export type { RichEditorExposed } from './exposed';
export type { RichEditorAction, RichEditorMenuAction, RichEditorMenuItem } from './action';
export type {
    RichEditorMentionItem,
    RichEditorMentions,
    RichEditorMergeFields,
    RichEditorUpload,
    RichEditorUploadAnswer,
} from './presets';
export { richEditorNodeView } from './nodeViews';
export type { RichEditorNode, RichEditorNodeComponent } from './nodeViews';
export type { RichEditorEmitted, RichEditorFormat, RichEditorJson, RichEditorValue } from './value';
export type { MergeField, RichEditorFeature } from '@noix-dev/brix-core';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from '../../attributes';
