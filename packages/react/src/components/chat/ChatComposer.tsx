import {
    CHAT_LABELS,
    formatLabel,
    takeFileDrag,
    type ChatAttachment,
    type ChatKey,
    type ChatMessageItem,
    type ChatQuote,
} from '@noix-dev/brix-core';
import { useEffect, useId, useImperativeHandle, useRef, useState } from 'react';
import type { ComponentProps, ComponentPropsWithRef, KeyboardEvent, ReactNode, Ref } from 'react';
import { cn } from '../../lib/cn';
import { createConfirmGuard } from '../../lib/confirmGuard';
import { useFamilyLabels } from '../../lib/familyLabels';
import { whenAnswered } from '../../lib/whenAnswered';
import { useControllableState } from '../../lib/useControllableState';
import { Button } from '../button';
import { CommentAttachment } from '../comments';
import { isBlankBody } from '../comments/commentBody';
import { AtSignIcon, PenLineIcon, XIcon } from '../icon';
import { RichEditor, type RichEditorMentions } from '../rich-editor';
import { TextLimitCounter, textLength, textLimitState } from '../textarea';
import {
    CHAT_COMPOSER,
    CHAT_COMPOSER_ATTACHMENTS,
    CHAT_COMPOSER_BAR,
    CHAT_COMPOSER_BAR_ICON,
    CHAT_COMPOSER_BAR_LINE,
    CHAT_COMPOSER_BAR_TITLE,
    CHAT_COMPOSER_BAR_WORDS,
    CHAT_COMPOSER_BOX,
    CHAT_COMPOSER_DISABLED,
    CHAT_COMPOSER_EDITOR,
    CHAT_COMPOSER_END,
    CHAT_COMPOSER_FADED,
    CHAT_COMPOSER_FOOT,
    CHAT_COMPOSER_HINT,
    CHAT_COMPOSER_INVALID,
    CHAT_COMPOSER_MENTION,
    CHAT_COMPOSER_REASON,
    CHAT_COMPOSER_SEND_WORD,
    CHAT_COMPOSER_STAGED,
} from './chatClasses';

/** What the composer's `ref` holds. */
interface ChatComposerHandle {
    /** Focuses the editor's writing area, at its end. */
    readonly focus: () => void;
}

/** What `onSubmit` is given. */
interface ChatComposerSubmit {
    body: string;
    replyTo?: ChatKey;
    editing?: ChatKey;
}

export type ChatComposerProps = Omit<
    ComponentProps<'div'>,
    'children' | 'defaultValue' | 'onSubmit' | 'ref'
> & {
    /**
     * The message as HTML: `''` while it is empty, as the editor reports it (and a caller clearing
     * it writes `''`). Give it and the caller owns it; a parent that stops leaves it.
     */
    value?: string;
    /** The message as HTML, on every edit, and the edited message's text as an edit starts. */
    onValueChange?: (html: string) => void;
    /** The starting message while the composer keeps its own. */
    defaultValue?: string;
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
    /**
     * Send or Save: the body, the key being answered, and while editing the edited key. A promise
     * returned from here lets the same text be sent again once it settles, half a second
     * after the press at the earliest.
     */
    onSubmit?: (payload: ChatComposerSubmit) => void | Promise<unknown>;
    /** Escape in the editor, or the bar's cross: cancel the reply or the edit. */
    onCancel?: () => void;
    /** ArrowUp in an empty box: edit the reader's latest message. */
    onEditLast?: () => void;
    /** The attach button, drawn while this is given and not editing. */
    onAttach?: () => void;
    /** A staged file's remove button: the file and its place. */
    onRemoveAttachment?: (attachment: ChatAttachment, index: number) => void;
    /** The caller's buttons at the footer's start (an emoji button). */
    actions?: ReactNode;
    /** Focuses the editor from the caller. */
    ref?: Ref<ChatComposerHandle>;
};

function escapeHtml(text: string): string {
    return text
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;');
}

type EditorHandle =
    NonNullable<ComponentPropsWithRef<typeof RichEditor>['ref']> extends Ref<infer H> ? H : never;

/**
 * The box a chat message is written in: `CommentComposer`'s box, a header bar while replying or
 * editing, a `RichEditor` without its toolbar (with `mentions`, the editor's own list), the
 * staged files, and a footer of the caller's `actions`, the hint, the counter and Send.
 *
 * **It ships behind its own door, `@noix-dev/brix-react/chat-composer`**, for the comment
 * composer's reason: it renders `RichEditor`, whose tiptap packages are optional peers, and
 * `pnpm proof` fails any module of the root barrel that reaches that family (ADR 0014).
 *
 * KEYS. Enter sends and Shift+Enter breaks the line (`enterSends`, default true; the editor's
 * `submitKey`); with `enterSends` false Enter breaks the line and only Send sends. Ctrl or Cmd+Enter
 * sends either way. Nothing is sent during an input method's composition, while the mention list
 * is open, from an empty box, over `limit`, while `busy`, `disabled` or `disabledReason`, and a
 * second time until the text changes, `busy` falls or the promise `onSubmit` returned settles
 * (the comment composer's re-entry latch).
 * ArrowUp in an empty box calls `onEditLast`. Escape in the editor calls `onCancel` while replying
 * or editing (and cancels the key); otherwise it is left to what is around.
 *
 * FOCUS. A reply or an edit that starts moves focus into the editor; the `ref`'s `focus()` is for
 * a caller that opens a conversation. Returning focus to the message a cancelled reply came from is
 * the caller's, which knows it.
 *
 * DRAFT. An edit that starts fills the box with the message and keeps what was written before;
 * when `editing` goes back to `null` without a save (a cancel), that draft is given back through
 * `onValueChange`. After a save the box is left as the caller sets it, also where `busy` falls
 * before the edit ends. A save is forgotten once the text changes during the edit or the reader
 * cancels it after `busy` has fallen, so a cancel after a save that failed gives the draft back;
 * a cancel while the save is in flight keeps it.
 *
 * `disabled` fades the box whole and takes the editor out of the tab order. `disabledReason`
 * (which wins over `disabled`) keeps the editor a tab stop, read-only and `aria-disabled`,
 * described by the reason, printed under the box at full strength; the half goes on the words and
 * the buttons, never on the box. Below 480px of its own width the hint and the mention button go
 * and Send is its glyph, still named "Send". `className` and the other attributes land on the root.
 */
export function ChatComposer({
    value,
    onValueChange,
    defaultValue,
    label,
    mentions,
    replyTo = null,
    editing = null,
    attachments = [],
    limit,
    enterSends = true,
    hint = true,
    busy = false,
    disabled = false,
    disabledReason,
    onSubmit,
    onCancel,
    onEditLast,
    onAttach,
    onRemoveAttachment,
    actions,
    className,
    ref,
    onDragEnter,
    onDragOver,
    onDrop,
    ...rest
}: ChatComposerProps) {
    const labels = useFamilyLabels(CHAT_LABELS);
    const uid = useId();
    const barId = `chat-composer-${uid}-bar`;
    const reasonId = `chat-composer-${uid}-reason`;
    const root = useRef<HTMLDivElement | null>(null);
    const editor = useRef<EditorHandle | null>(null);
    const [body, setBody] = useControllableState<string>({
        value,
        defaultValue: defaultValue ?? '',
        onChange: onValueChange,
        keepOnRelease: true,
    });

    const reason =
        disabledReason !== undefined && disabledReason !== '' ? disabledReason : undefined;
    const off = reason === undefined && disabled;
    const readonly = reason !== undefined || disabled;
    const editingKey = editing?.key;
    const over = textLimitState(textLength(body), limit ?? null) === 'over';
    const empty = isBlankBody(body) && attachments.length === 0;
    const canSend = !readonly && !empty && !over;
    const attachable = editingKey === undefined && onAttach !== undefined;

    const described = [
        replyTo || editing ? barId : undefined,
        reason === undefined ? undefined : reasonId,
    ].filter(Boolean);
    const contentAttributes: Record<string, string> = {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
        ...(described.length > 0 ? { 'aria-describedby': described.join(' ') } : {}),
        ...(reason === undefined
            ? {}
            : { 'aria-disabled': 'true', 'aria-readonly': 'true', tabindex: '0' }),
        ...(over ? { 'aria-invalid': 'true' } : {}),
    };

    /** The draft an edit replaced, and the key a save was sent for. */
    const draft = useRef<string | undefined>(undefined);
    const saved = useRef<ChatKey | undefined>(undefined);

    // The re-entry latch: set when `onSubmit` goes, cleared by a different body or `busy` falling.
    // A different body while the edit goes on (a save that failed, written again) also forgets the
    // save, and so does the composer's own `onCancel` once `busy` has fallen, so the draft comes
    // back after either; an edit that ends in the same render keeps it. `busy` falling forgets
    // nothing: it falls after a save that worked too, and the caller may end the edit in a later
    // render.
    const latched = useRef(false);
    const latchedBody = useRef<string | null>(null);
    const sends = useRef(0);
    // The second press of a double click, where the promise of the first has settled by then.
    const [guard] = useState(createConfirmGuard);
    function forget(): void {
        if (editingKey !== undefined) saved.current = undefined;
    }
    useEffect(() => {
        if (body === latchedBody.current) return;
        latched.current = false;
        latchedBody.current = null;
        guard.release();
        forget();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [body]);
    const busyBefore = useRef(busy);
    useEffect(() => {
        if (busyBefore.current === true && busy !== true) {
            latched.current = false;
            latchedBody.current = null;
            guard.release();
        }
        busyBefore.current = busy;
    }, [busy, guard]);

    /**
     * Escape, the bar's cross or Cancel: the reader cancels, so a save that has come back is
     * forgotten. While `busy` the save is still in flight and may work, so it is kept.
     */
    function cancel(): void {
        if (busy !== true) forget();
        onCancel?.();
    }

    function send(): void {
        if (busy || latched.current || !canSend || !guard.take()) return;
        latched.current = true;
        saved.current = editingKey;
        latchedBody.current = body;
        sends.current += 1;
        const sent = sends.current;
        whenAnswered(
            () =>
                onSubmit?.({
                    body,
                    ...(replyTo ? { replyTo: replyTo.key } : {}),
                    ...(editingKey === undefined ? {} : { editing: editingKey }),
                }),
            () => {
                // As `busy` falling, and for this send only.
                if (sent !== sends.current) return;
                latched.current = false;
                latchedBody.current = null;
            },
        );
    }

    function onEscape(event: globalThis.KeyboardEvent): void {
        if (event.defaultPrevented || (!replyTo && !editing)) return;
        event.preventDefault();
        cancel();
    }

    /** ArrowUp in an empty box, with no modifier and outside a composition: `onEditLast`. */
    function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        const target = event.target instanceof HTMLElement ? event.target : null;
        if (
            event.key !== 'ArrowUp' ||
            event.defaultPrevented ||
            event.nativeEvent.isComposing ||
            event.keyCode === 229 ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            readonly ||
            !isBlankBody(body) ||
            target?.closest('[contenteditable]')?.getAttribute('contenteditable') !== 'true'
        )
            return;
        event.preventDefault();
        onEditLast?.();
    }

    function focus(): void {
        const running = editor.current?.editor;
        if (running && !readonly) running.commands.focus('end');
        else root.current?.querySelector<HTMLElement>('[contenteditable]')?.focus();
    }
    useImperativeHandle(ref, () => ({ focus }));

    // An edit that starts fills the box, and keeps the draft that was there; an edit that ends
    // without a save gives it back.
    const editedBefore = useRef(editingKey);
    useEffect(() => {
        const before = editedBefore.current;
        editedBefore.current = editingKey;
        if (editingKey === undefined) {
            const back =
                before !== undefined && saved.current !== before ? draft.current : undefined;
            draft.current = undefined;
            saved.current = undefined;
            if (back !== undefined) setBody(back);
            return;
        }
        if (editingKey === before || !editing) return;
        if (before === undefined) draft.current = body;
        saved.current = undefined;
        setBody(editing.html ?? `<p>${escapeHtml(editing.text ?? '')}</p>`);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editingKey]);

    // A reply or an edit that starts takes the focus.
    const started = useRef({ reply: replyTo?.key, edit: editingKey });
    useEffect(() => {
        const was = started.current;
        started.current = { reply: replyTo?.key, edit: editingKey };
        if (
            (replyTo?.key !== undefined && replyTo.key !== was.reply) ||
            (editingKey !== undefined && editingKey !== was.edit)
        )
            focus();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [replyTo?.key, editingKey]);

    return (
        <div
            {...rest}
            onDragEnter={(event) => {
                onDragEnter?.(event);
                takeFileDrag(event.nativeEvent);
            }}
            onDragOver={(event) => {
                onDragOver?.(event);
                takeFileDrag(event.nativeEvent);
            }}
            onDrop={(event) => {
                onDrop?.(event);
                takeFileDrag(event.nativeEvent);
            }}
            ref={root}
            data-slot="chat-composer"
            className={cn(CHAT_COMPOSER, className)}
        >
            <div
                data-slot="chat-composer-box"
                aria-invalid={over ? 'true' : undefined}
                className={cn(
                    CHAT_COMPOSER_BOX,
                    over && CHAT_COMPOSER_INVALID,
                    off && CHAT_COMPOSER_DISABLED,
                )}
            >
                {replyTo || editing ? (
                    <div id={barId} data-slot="chat-composer-bar" className={CHAT_COMPOSER_BAR}>
                        {editing ? (
                            <PenLineIcon aria-hidden="true" className={CHAT_COMPOSER_BAR_ICON} />
                        ) : (
                            <svg
                                aria-hidden="true"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className={CHAT_COMPOSER_BAR_ICON}
                            >
                                <path d="m9 17-5-5 5-5" />
                                <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
                            </svg>
                        )}
                        <span className={CHAT_COMPOSER_BAR_WORDS}>
                            <span className={CHAT_COMPOSER_BAR_TITLE}>
                                {editing
                                    ? labels.chatEditing
                                    : formatLabel(labels.chatReplyingTo, {
                                          name: replyTo?.author ?? '',
                                      })}
                            </span>
                            <span className={CHAT_COMPOSER_BAR_LINE}>
                                {editing
                                    ? enterSends
                                        ? labels.chatEditingHint
                                        : labels.chatEditingHintModEnter
                                    : replyTo?.text}
                            </span>
                        </span>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            data-testid="chat-composer-cancel"
                            aria-label={editing ? labels.chatCancelEdit : labels.chatCancelReply}
                            onClick={cancel}
                        >
                            <XIcon aria-hidden="true" />
                        </Button>
                    </div>
                ) : null}
                <RichEditor
                    ref={editor}
                    value={body}
                    onValueChange={setBody}
                    mentions={mentions}
                    contentAttributes={contentAttributes}
                    placeholder={label}
                    readonly={readonly}
                    invalid={over}
                    submitKey={enterSends ? 'enter' : 'mod-enter'}
                    className={cn(
                        CHAT_COMPOSER_EDITOR,
                        reason !== undefined && CHAT_COMPOSER_FADED,
                    )}
                    onSubmit={send}
                    onEscape={onEscape}
                    onKeyDown={onKeyDown}
                />
                {attachments.length > 0 ? (
                    <ul data-slot="chat-composer-attachments" className={CHAT_COMPOSER_ATTACHMENTS}>
                        {attachments.map((file, index) => (
                            <li key={`${file.name}-${index}`} className={CHAT_COMPOSER_STAGED}>
                                <CommentAttachment
                                    name={file.name}
                                    href={file.href}
                                    size={file.size}
                                    previewUrl={file.previewUrl}
                                    type={file.type}
                                />
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    data-testid="chat-composer-remove"
                                    aria-label={formatLabel(labels.chatRemoveAttachment, {
                                        name: file.name,
                                    })}
                                    disabled={readonly}
                                    onClick={() => onRemoveAttachment?.(file, index)}
                                >
                                    <XIcon aria-hidden="true" />
                                </Button>
                            </li>
                        ))}
                    </ul>
                ) : null}
                <div data-slot="chat-composer-foot" className={CHAT_COMPOSER_FOOT}>
                    {attachable ? (
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            data-testid="chat-composer-attach"
                            aria-label={labels.chatAttach}
                            disabled={readonly}
                            className={cn(reason !== undefined && CHAT_COMPOSER_FADED)}
                            onClick={() => onAttach?.()}
                        >
                            <svg
                                aria-hidden="true"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                            </svg>
                        </Button>
                    ) : null}
                    {mentions ? (
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            data-testid="chat-composer-mention"
                            aria-label={labels.chatMention}
                            disabled={readonly}
                            className={cn(
                                CHAT_COMPOSER_MENTION,
                                reason !== undefined && CHAT_COMPOSER_FADED,
                            )}
                            onClick={() => editor.current?.insertText('@')}
                        >
                            <AtSignIcon aria-hidden="true" />
                        </Button>
                    ) : null}
                    {actions}
                    {hint && enterSends && !editing ? (
                        <span className={CHAT_COMPOSER_HINT}>{labels.chatHint}</span>
                    ) : null}
                    <div className={CHAT_COMPOSER_END}>
                        <TextLimitCounter count={textLength(body)} limit={limit ?? null} />
                        {editing ? (
                            <Button
                                variant="outline"
                                size="sm"
                                data-testid="chat-composer-cancel-edit"
                                className={cn(reason !== undefined && CHAT_COMPOSER_FADED)}
                                onClick={cancel}
                            >
                                {labels.cancel}
                            </Button>
                        ) : null}
                        <Button
                            size="sm"
                            data-testid="chat-composer-send"
                            disabled={!canSend}
                            aria-busy={busy ? 'true' : undefined}
                            className={cn(reason !== undefined && CHAT_COMPOSER_FADED)}
                            onClick={send}
                        >
                            <svg
                                aria-hidden="true"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="hidden @max-[480px]/chat-composer:block"
                            >
                                <path d="m22 2-7 20-4-9-9-4Z" />
                                <path d="M22 2 11 13" />
                            </svg>
                            <span className={CHAT_COMPOSER_SEND_WORD}>
                                {editing ? labels.chatSave : labels.chatSend}
                            </span>
                        </Button>
                    </div>
                </div>
            </div>
            {reason !== undefined ? (
                <p id={reasonId} data-slot="chat-composer-reason" className={CHAT_COMPOSER_REASON}>
                    {reason}
                </p>
            ) : null}
        </div>
    );
}
