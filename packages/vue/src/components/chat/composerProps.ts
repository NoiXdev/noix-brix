// The composer's props type, apart from the barrel's `props.ts`: it names the rich editor's
// mention list, and a module the barrel reaches must not reach the editor's library, not even
// for a type, so only the composer's door (`composer.ts`) re-exports it.
import type { RichEditorMentions } from '../rich-editor';
import type { ChatAttachment, ChatMessageItem, ChatQuote } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface ChatComposerProps {
    /**
     * The message as HTML: `''` while it is empty, as the editor reports it (and a
     * caller clearing it writes `''`).
     */
    modelValue: string;
    /** The editor's name and placeholder: "Message Workshop team". */
    label: string;
    /** The rich editor's mention list. */
    mentions?: RichEditorMentions;
    /** The message being answered: draws the bar. */
    replyTo?: ChatQuote | null;
    /** The reader's message being edited: draws the bar and fills the box. */
    editing?: ChatMessageItem | null;
    /** The files the caller has taken for the next message. */
    attachments?: readonly ChatAttachment[];
    /** Characters of the HTML, as the server measures them. With it, a counter. */
    limit?: number;
    /** Enter sends and Shift+Enter breaks the line; false on a phone. */
    enterSends?: boolean;
    /** Draws "Enter to send, Shift+Enter for a new line" in the footer. */
    hint?: boolean;
    /** The caller's in-flight flag: nothing is sent while it is true. */
    busy?: boolean;
    /** Fades the box whole and makes the editor read-only. */
    disabled?: boolean;
    /** Why the reader cannot write here; wins over `disabled` and keeps the editor a stop. */
    disabledReason?: string;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}
