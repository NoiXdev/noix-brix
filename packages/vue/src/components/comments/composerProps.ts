// The composer's props types, apart from the barrel's `props.ts`: they name the rich editor's own,
// and a module the barrel reaches must not reach the editor's library, not even for a type, so
// only the composer's door (`composer.ts`) re-exports them.
import type { CommentLevel } from './commentLevels';
import type { RichEditorFormat, RichEditorProps, RichEditorValue } from '../rich-editor';

/**
 * What a caller may set on the editor inside the composer: its features, its presets, its
 * extensions and its keys, each as `RichEditor` documents it. The rest is the composer's: the body
 * and its changes (`modelValue`, `format`), whether it can be edited (`disabled`), the area's name
 * (`bodyLabel`), the send key's report (`submit`), and the box, so `invalid` is not one of them.
 */
export type CommentComposerEditorProps = Pick<
    RichEditorProps,
    | 'features'
    | 'preserve'
    | 'trailingParagraph'
    | 'extensions'
    | 'toolbarActions'
    | 'mentions'
    | 'tables'
    | 'mergeFields'
    | 'upload'
    | 'allowImageSrc'
    | 'isAllowedLink'
    | 'placeholder'
    | 'submitKey'
> & {
    /** `RichEditor`'s `escape`. */
    onEscape?: (event: KeyboardEvent) => void;
    /** `RichEditor`'s `preset-error`. */
    onPresetError?: (error: unknown) => void;
};

export interface CommentComposerProps<F extends RichEditorFormat = 'html'> {
    /**
     * The body as HTML: `''` while it is empty, as the editor reports it (and a caller
     * clearing it writes `''`). With `format="json"`, the editor library's JSON, and `null`
     * clears it.
     */
    modelValue: RichEditorValue<F>;
    /**
     * The form the body is bound, reported and sent in: `html` (the default) or `json`. Read once;
     * remount with a `key` to bind the other.
     */
    format?: F;
    /**
     * Props for the editor inside, in one object: `features`, `mentions`, `upload`, `extensions`
     * and the others `CommentComposerEditorProps` names. Read when `RichEditor` reads each, so most
     * of them once. `submitKey` `enter` makes a plain Enter send.
     */
    editorProps?: CommentComposerEditorProps;
    /** The levels a comment can be posted at; a choice is drawn when there are two or more. */
    levels?: readonly CommentLevel[];
    /** The chosen level's key. Controlled; without it the composer names the narrowest. */
    level?: string;
    /**
     * The level of the comment being answered. `undefined` is a new comment, so nothing
     * constrains the choice; a key that is not in `levels` is an unknown parent, and then
     * only the narrowest level stays enabled.
     */
    parentLevel?: string;
    /** The consumer's own in-flight flag. Falling true to false releases the re-entry latch. */
    busy?: boolean;
    /**
     * Disables the level choice and the send button, and makes the editor read-only: the text can
     * be selected and copied, not changed, and its toolbar is disabled.
     */
    disabled?: boolean;
    /**
     * The most characters, with a counter drawn from it: of the HTML string, as the server
     * measures it, or with `format="json"` of the text the document holds, because most of JSON's
     * own length is structure. It draws the count and refuses nothing.
     */
    limit?: number;
    /** The send button's text; the contract's `commentsSend` when not given. */
    sendLabel?: string;
    /** The send button's text while `busy`; the contract's `commentsSending` when not given. */
    sendingLabel?: string;
    /** The level choice's accessible name; the contract's `commentsLevelName` when not given. */
    levelName?: string;
    /** The writing area's accessible name; the contract's `commentsBody` when not given. */
    bodyLabel?: string;
    class?: string;
}
