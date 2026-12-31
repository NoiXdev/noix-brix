// The comment composer's door (ADR 0014), reached as `@noix-dev/brix-vue/comment-composer`.
//
// It is behind a door for the reason `ImageUpload` is: not because it carries a library itself,
// but because it statically imports a family that does. `CommentComposer` renders `RichEditor`,
// which carries `@tiptap/vue-3`, `@tiptap/starter-kit` and `@tiptap/extension-link` as optional
// peers, and `pnpm proof` fails any module of the root barrel whose graph reaches that family.
// Proven rather than assumed: exporting this component from `src/index.ts` on purpose reddens
// that gate, naming both module ids.
//
// `CommentMessage` and `CommentThread` reach no library and stay in the barrel, the way
// `FileUpload` does beside `ImageUpload`.
//
// **One name, and no prop types beside it**, though the plan said "plus the prop types". They
// are not needed here: `CommentLevel` and `CommentNode` are exported from the root barrel, and
// a type-only import compiles away, so a consumer behind this door names them from `@noix-dev/brix-vue`
// without any module of this family's graph reaching their bundle. `date-picker`'s door exports
// `DateFieldGuard` because that whole family is behind a door and the barrel carries none of it
// — not a precedent for re-exporting a type the barrel already has. The narrower door is also
// the one `entry.test.ts` holds to an exact key list.
export { default as CommentComposer } from './CommentComposer.vue';
export type { CommentComposerEditorProps, CommentComposerProps } from './composerProps';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from '../../attributes';
