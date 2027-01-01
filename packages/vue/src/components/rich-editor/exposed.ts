import type { Editor } from '@tiptap/vue-3';

/**
 * What a template ref on the editor reaches: its `defineExpose`. The editor is generic over the
 * form of its value, and a generic component has no instance type, so a caller that wrote
 * `InstanceType<typeof RichEditor>` types its ref with this instead:
 * `ref<RichEditorExposed | null>(null)`. `Editor` is `@tiptap/vue-3`'s, a peer the caller has
 * installed.
 */
export interface RichEditorExposed {
    /**
     * The running editor, for a command this toolbar does not carry: `getHTML()`, `isEmpty`,
     * `commands.clearContent()`, `commands.focus()`. `undefined` until the editor is built after
     * the mount, and again once it is destroyed.
     */
    readonly editor: Editor | undefined;
    /**
     * Inserts `text` over the selection as plain text — never parsed as HTML — leaves the caret
     * after it and focuses the editor. An empty string does nothing, so it does not delete the
     * selection either; so does a call before the editor is built or after it is destroyed.
     */
    readonly insertText: (text: string) => void;
    /**
     * Uploads files to the caret, as a paste would: a consumer's own toolbar action with a file
     * input reaches the upload this way from the keyboard. Does nothing without `upload`, before
     * the editor is built and once it is destroyed.
     */
    readonly insertFiles: (files: readonly File[]) => void;
    /**
     * Inserts a merge field's chip for `token` over the selection, leaves the caret after it,
     * focuses the editor and announces it, as the menu does; a token the list does not hold is
     * inserted as an unknown chip. Returns whether it inserted the chip. Refuses, and returns
     * `false`, for a token of the wrong shape, without `mergeFields`, before its run time has
     * arrived, while the editor is not editable, while the selection sits in code, and before it
     * is built or once destroyed.
     */
    readonly insertMergeField: (token: string) => boolean;
    /**
     * Closes the list under the caret, mentions or merge fields, and leaves what was typed as text,
     * as Escape does; a query still waiting for its answer ends too. It opens again at the next
     * trigger. Moves no focus, and does nothing while no list is open or asked for.
     */
    readonly closeSuggestions: () => void;
}
