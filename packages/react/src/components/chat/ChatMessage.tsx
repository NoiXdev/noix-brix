import {
    CHAT_LABELS,
    chatBodyTabStops,
    chatMessageDescription,
    chatPlainText,
    chatReactionName,
    chatStateText,
    formatChatClock,
    formatLabel,
    writeToClipboard,
    type ChatKey,
    type ChatMessageItem,
} from '@noix-dev/brix-core';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentProps, KeyboardEvent, ReactNode } from 'react';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { Button } from '../button';
import { Chip } from '../chip';
import { CommentAttachment } from '../comments';
import { CheckIcon, CircleAlertIcon, ClockIcon, EllipsisIcon, PenLineIcon } from '../icon';
import { MenuContent, MenuItem, MenuRoot, MenuSeparator, MenuTrigger } from '../menu';
import { PopoverPanel } from '../popover-panel';
import { Avatar } from '../presence';
import {
    CHAT_ATTACHMENTS,
    CHAT_AUTHOR,
    CHAT_BODY,
    CHAT_BODY_PENDING,
    CHAT_BODY_TEXT,
    CHAT_DELETED,
    CHAT_EDITED,
    CHAT_FAILED,
    CHAT_FAILED_ACTION,
    CHAT_FAILED_ICON,
    CHAT_GUTTER,
    CHAT_GUTTER_TIME,
    CHAT_MESSAGE,
    CHAT_MESSAGE_FIRST,
    CHAT_MESSAGE_FOOT,
    CHAT_MESSAGE_HEAD,
    CHAT_MESSAGE_OWN,
    CHAT_MESSAGE_OWN_FIRST,
    CHAT_QUOTE,
    CHAT_QUOTE_AUTHOR,
    CHAT_QUOTE_TEXT,
    CHAT_REACTIONS,
    CHAT_SR_ONLY,
    CHAT_STATE,
    CHAT_STATE_ICON,
    CHAT_STATE_READ,
    CHAT_TIME,
    CHAT_TOOLBAR,
    CHAT_TOOLBAR_BUTTON,
    CHAT_TOOLBAR_INSIDE,
} from './chatClasses';

/** What `reactionPicker` is given: the message, `react(emoji)` and `close()`. */
export interface ChatReactionPickerScope {
    message: ChatMessageItem;
    react: (emoji: string) => void;
    close: () => void;
}

/** The callbacks and render props a message shares with the stream that draws it. */
export interface ChatMessageHandlers {
    /** A reaction chip, or the picker's choice: the message's key and the emoji. */
    onReact?: (key: ChatKey, emoji: string) => void;
    /** Reply: the message's key. */
    onReply?: (key: ChatKey) => void;
    /** Edit, own messages only: the message's key. */
    onEdit?: (key: ChatKey) => void;
    /** Delete, own messages only: the message's key. The caller confirms. */
    onDelete?: (key: ChatKey) => void;
    /** A failed message's Try again. */
    onResend?: (key: ChatKey) => void;
    /** A failed message's Delete. */
    onDiscard?: (key: ChatKey) => void;
    /** The quote: the key of the message it answers. */
    onJump?: (key: ChatKey) => void;
    /** What React and the add chip open. */
    reactionPicker?: (scope: ChatReactionPickerScope) => ReactNode;
    /** The caller's items in More, given the message. */
    messageMenu?: (message: ChatMessageItem) => ReactNode;
    /** The body drawn by the caller, given the message. */
    body?: (message: ChatMessageItem) => ReactNode;
    /** A link to the message, for More's Copy link. */
    linkFor?: (message: ChatMessageItem) => string | undefined;
}

export type ChatMessageProps = Omit<ComponentProps<'div'>, 'children'> &
    ChatMessageHandlers & {
        /** The message. */
        message: ChatMessageItem;
        /** The first row of a group: the face and the name are drawn. */
        first?: boolean;
        /** The reader's own message: the edge, Edit and Delete. */
        own?: boolean;
        /** The reader's id, for a mention of the reader. */
        me?: ChatKey;
        /** Draws the delivery state; else it is in the description only. */
        showState?: boolean;
        /** The roving tab stop: the message is `tabIndex` 0 and its controls are reachable. */
        tabbable?: boolean;
        /** Words the description starts with: the day, "New". */
        before?: readonly string[];
        /** Draws the toolbar inside the message's top edge, near the stream's top. */
        nearTop?: boolean;
        /** BCP 47 tag. Left out: the provided language, else the page's, else the runtime's. */
        locale?: string;
        /** IANA zone the time is read in. Left out: the runtime's. */
        timeZone?: string;
    };

const SMILE = (
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
    >
        <path d="M22 11v1a10 10 0 1 1-9-10" />
        <path d="M8 14s1.5 2 4 2 4-2 4-2" />
        <path d="M9 9h.01M15 9h.01M16 5h6M19 2v6" />
    </svg>
);

/**
 * One message as the stream draws it, in `CommentMessage`'s grammar at the card density: a 34px
 * gutter (the face on a group's `first` row, the time on hover or focus on the rows after it), the
 * author at 700 with the time beside the name, and the body as sanitised HTML (`html`, which the
 * caller sanitises) or plain text. A mention whose `data-id` is `me` takes the warning wash in
 * place of the info one. An `own` message carries the 3px `--primary` edge at its start;
 * `showState` draws its delivery state (a glyph and a word, never colour alone), and a failed one
 * "Not sent." with Try again and Delete (`onResend`, `onDiscard`).
 *
 * Under the pointer or with focus in it, a small toolbar on the popover ground: React (only while
 * `reactionPicker` is given), Reply, Edit (own messages) and More, a menu of Copy text, Copy link
 * (with `linkFor`), the caller's `messageMenu` items and Delete (own messages), which Shift+F10 or
 * the menu key on the focused message opens too (after a consumer's `onKeyDown`). A reply's quote
 * is a button that calls `onJump` with the original's key. Reactions are toggle chips that call
 * `onReact` with the emoji; the add chip opens `reactionPicker`. A deleted message says so in
 * italic and loses its reactions and quote. The message is a tab stop of the stream's roving focus
 * (`tabbable`): only a tabbable message's own controls, the body's links among them, are in the
 * tab order. Exported for a caller showing one message alone; the stream is the only place that
 * groups.
 */
export function ChatMessage({
    message,
    first = true,
    own = false,
    me,
    showState = true,
    tabbable = true,
    before,
    nearTop = false,
    linkFor,
    locale: localeProp,
    timeZone,
    onReact,
    onReply,
    onEdit,
    onDelete,
    onResend,
    onDiscard,
    onJump,
    reactionPicker,
    messageMenu,
    body,
    className,
    onKeyDown: consumerKeyDown,
    ...rest
}: ChatMessageProps) {
    const labels = useFamilyLabels(CHAT_LABELS);
    const provided = useUiLanguage();
    const locale =
        localeProp ||
        provided ||
        (typeof document !== 'undefined' ? document.documentElement.lang : '') ||
        new Intl.DateTimeFormat().resolvedOptions().locale;
    const uid = useId();
    const nameId = `chat-message-${uid}-name`;
    const descriptionId = `chat-message-${uid}-description`;
    const column = useRef<HTMLDivElement | null>(null);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [chipPickerOpen, setChipPickerOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    // The toolbar stays drawn from a panel's closing until the focus has moved on: the engine
    // hands the focus back to the trigger as the panel goes, and a hidden trigger cannot take it.
    // Let go at the next focus anywhere, or after a second when nothing takes it.
    const [returning, setReturning] = useState(false);
    useEffect(() => {
        if (!returning) return;
        const release = () => setReturning(false);
        document.addEventListener('focusin', release, true);
        const timer = setTimeout(release, 1000);
        return () => {
            document.removeEventListener('focusin', release, true);
            clearTimeout(timer);
        };
    }, [returning]);
    const changePicker = (open: boolean) => {
        setPickerOpen(open);
        setReturning(!open);
    };
    const changeMenu = (open: boolean) => {
        setMenuOpen(open);
        setReturning(!open);
    };
    const held = menuOpen || pickerOpen || returning;

    const system = message.kind === 'system';
    const deleted = message.deleted === true;
    const author = message.author?.name ?? '';
    const time = formatChatClock(message.date, { locale, timeZone });
    const edited =
        message.edited === undefined ? null : formatChatClock(message.edited, { locale, timeZone });
    const state = own ? message.state : undefined;
    const stateText = state ? chatStateText(state, labels) : '';
    const number = (value: number) => new Intl.NumberFormat(locale).format(value);

    const name = formatLabel(labels.chatMessageName, { author, time: time?.text ?? '' });
    const description = chatMessageDescription(
        message,
        {
            before: [...(before ?? []), ...(deleted ? [labels.chatDeleted] : [])],
            edited: edited?.text,
            state: stateText,
        },
        labels,
    );

    const reactions = deleted ? [] : (message.reactions ?? []);
    const quote = deleted ? undefined : message.replyTo;
    const picker = reactionPicker !== undefined && !deleted;
    const link = linkFor?.(message);

    const react = (emoji: string) => onReact?.(message.key, emoji);

    // Only the tabbable message's own controls are tab stops; a mention of the reader is marked
    // `data-me`, which draws the warning wash. Both are written into the body once it is drawn.
    useLayoutEffect(() => {
        const element = column.current;
        if (!element) return;
        chatBodyTabStops(element, tabbable);
        for (const mention of element.querySelectorAll<HTMLElement>('[data-type="mention"]')) {
            const mine = me !== undefined && mention.getAttribute('data-id') === String(me);
            mention.toggleAttribute('data-me', mine);
        }
    });

    /** Shift+F10 or the menu key on the message itself opens its More menu. */
    function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        consumerKeyDown?.(event);
        if (event.target !== event.currentTarget || message.deleted) return;
        if ((event.key === 'F10' && event.shiftKey) || event.key === 'ContextMenu') {
            event.preventDefault();
            setMenuOpen(true);
        }
    }

    const pickerPanel = (close: () => void) =>
        reactionPicker?.({
            message,
            react: (emoji) => {
                react(emoji);
                close();
            },
            close,
        });

    let content: ReactNode;
    if (deleted) {
        content = (
            <p data-slot="chat-deleted" className={CHAT_DELETED}>
                {labels.chatDeleted}
            </p>
        );
    } else if (body) {
        content = body(message);
    } else if (message.html !== undefined) {
        content = (
            <div
                data-slot="chat-body"
                className={cn(CHAT_BODY, message.state === 'sending' && CHAT_BODY_PENDING)}
                // The consumer sanitises the body; this family draws it as given, as
                // CommentMessage does.
                dangerouslySetInnerHTML={{ __html: message.html }}
            />
        );
    } else {
        content = (
            <p
                data-slot="chat-body"
                className={cn(
                    CHAT_BODY,
                    CHAT_BODY_TEXT,
                    message.state === 'sending' && CHAT_BODY_PENDING,
                )}
            >
                {message.text ?? ''}
                {!first && edited ? (
                    <span className={CHAT_EDITED} title={edited.text}>
                        {` ${labels.chatEdited}`}
                    </span>
                ) : null}
            </p>
        );
    }

    return (
        <div
            {...rest}
            role="article"
            data-slot="chat-message"
            data-chat-key={String(message.key)}
            data-own={own ? '' : undefined}
            data-state={state}
            tabIndex={tabbable ? 0 : -1}
            aria-labelledby={nameId}
            aria-describedby={description ? descriptionId : undefined}
            className={cn(
                CHAT_MESSAGE,
                first && CHAT_MESSAGE_FIRST,
                own && CHAT_MESSAGE_OWN,
                own && first && CHAT_MESSAGE_OWN_FIRST,
                className,
            )}
            onKeyDown={onKeyDown}
        >
            <span id={nameId} className={CHAT_SR_ONLY}>
                {name}
            </span>
            {description ? (
                <span id={descriptionId} className={CHAT_SR_ONLY}>
                    {description}
                </span>
            ) : null}
            <span className={CHAT_GUTTER} aria-hidden="true">
                {first && message.author ? (
                    <Avatar
                        size="md"
                        decorative
                        name={message.author.name}
                        initials={message.author.initials}
                        src={message.author.src}
                    />
                ) : !system ? (
                    <time dateTime={time?.iso} className={CHAT_GUTTER_TIME}>
                        {time?.text}
                    </time>
                ) : null}
            </span>
            <div ref={column} data-slot="chat-message-column" className="min-w-0">
                {first ? (
                    <div aria-hidden="true" className={CHAT_MESSAGE_HEAD}>
                        <span data-slot="chat-message-author" className={CHAT_AUTHOR}>
                            {author}
                        </span>
                        <time dateTime={time?.iso} className={CHAT_TIME}>
                            {time?.text}
                        </time>
                        {edited && !deleted ? (
                            <span className={CHAT_EDITED} title={edited.text}>
                                {labels.chatEdited}
                            </span>
                        ) : null}
                    </div>
                ) : null}
                {quote ? (
                    <button
                        type="button"
                        data-slot="chat-quote"
                        aria-label={formatLabel(labels.chatReplyTo, { name: quote.author })}
                        className={CHAT_QUOTE}
                        onClick={() => onJump?.(quote.key)}
                    >
                        <span className={CHAT_QUOTE_AUTHOR}>{quote.author}</span>
                        <span className={CHAT_QUOTE_TEXT}>{quote.text}</span>
                    </button>
                ) : null}
                {content}
                {!deleted && (message.attachments?.length ?? 0) > 0 ? (
                    <ul data-slot="chat-attachments" className={CHAT_ATTACHMENTS}>
                        {message.attachments!.map((file) => (
                            <li key={file.href}>
                                <CommentAttachment
                                    name={file.name}
                                    href={file.href}
                                    size={file.size}
                                    previewUrl={file.previewUrl}
                                    type={file.type}
                                />
                            </li>
                        ))}
                    </ul>
                ) : null}
                {reactions.length > 0 ? (
                    <div data-slot="chat-reactions" className={CHAT_REACTIONS}>
                        {reactions.map((reaction) => (
                            <Chip
                                key={reaction.emoji}
                                kind="toggle"
                                label={reaction.emoji}
                                count={reaction.count}
                                pressed={reaction.mine === true}
                                aria-label={chatReactionName(reaction, labels, number)}
                                onPressedChange={() => react(reaction.emoji)}
                            />
                        ))}
                        {picker ? (
                            <PopoverPanel
                                open={chipPickerOpen}
                                onOpenChange={setChipPickerOpen}
                                side="top"
                                align="start"
                                trigger={
                                    <Chip
                                        kind="toggle"
                                        label=""
                                        pressed={chipPickerOpen}
                                        aria-label={labels.chatAddReaction}
                                        icon={SMILE}
                                    />
                                }
                                panel={pickerPanel(() => setChipPickerOpen(false))}
                            />
                        ) : null}
                    </div>
                ) : null}
                {state && showState && state !== 'failed' ? (
                    <div data-slot="chat-state" className={CHAT_MESSAGE_FOOT} aria-hidden="true">
                        <span className={cn(CHAT_STATE, state === 'read' && CHAT_STATE_READ)}>
                            {state === 'sending' ? (
                                <ClockIcon className={CHAT_STATE_ICON} />
                            ) : state === 'sent' ? (
                                <CheckIcon className={CHAT_STATE_ICON} />
                            ) : (
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    focusable="false"
                                    className={CHAT_STATE_ICON}
                                >
                                    <path d="M18 6 7 17l-5-5" />
                                    <path d="m22 10-7.5 7.5L13 16" />
                                </svg>
                            )}
                            {stateText}
                        </span>
                    </div>
                ) : null}
                {state === 'failed' ? (
                    <div data-slot="chat-failed" className={CHAT_FAILED}>
                        <CircleAlertIcon aria-hidden="true" className={CHAT_FAILED_ICON} />
                        <span>{labels.chatNotSent}</span>
                        <button
                            type="button"
                            className={CHAT_FAILED_ACTION}
                            onClick={() => onResend?.(message.key)}
                        >
                            {labels.chatResend}
                        </button>
                        <button
                            type="button"
                            className={CHAT_FAILED_ACTION}
                            onClick={() => onDiscard?.(message.key)}
                        >
                            {labels.chatDiscard}
                        </button>
                    </div>
                ) : null}
                {!system && !deleted ? (
                    <div
                        role="toolbar"
                        data-slot="chat-message-toolbar"
                        data-held={held ? '' : undefined}
                        aria-label={name}
                        className={cn(CHAT_TOOLBAR, nearTop && CHAT_TOOLBAR_INSIDE)}
                    >
                        {picker ? (
                            <PopoverPanel
                                open={pickerOpen}
                                onOpenChange={changePicker}
                                side="top"
                                align="end"
                                trigger={
                                    <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label={labels.chatReact}
                                        className={CHAT_TOOLBAR_BUTTON}
                                    >
                                        {SMILE}
                                    </Button>
                                }
                                panel={pickerPanel(() => changePicker(false))}
                            />
                        ) : null}
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            data-testid="chat-reply"
                            aria-label={labels.chatReply}
                            className={CHAT_TOOLBAR_BUTTON}
                            onClick={() => onReply?.(message.key)}
                        >
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                                focusable="false"
                            >
                                <path d="M9 14 4 9l5-5" />
                                <path d="M4 9h10a6 6 0 0 1 6 6v4" />
                            </svg>
                        </Button>
                        {own ? (
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                data-testid="chat-edit"
                                aria-label={labels.chatEdit}
                                className={CHAT_TOOLBAR_BUTTON}
                                onClick={() => onEdit?.(message.key)}
                            >
                                <PenLineIcon aria-hidden="true" />
                            </Button>
                        ) : null}
                        <MenuRoot open={menuOpen} onOpenChange={changeMenu}>
                            <MenuTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    data-testid="chat-more"
                                    aria-label={labels.moreActions}
                                    className={CHAT_TOOLBAR_BUTTON}
                                >
                                    <EllipsisIcon aria-hidden="true" />
                                </Button>
                            </MenuTrigger>
                            <MenuContent align="end">
                                <MenuItem
                                    data-testid="chat-copy-text"
                                    onSelect={() => void writeToClipboard(chatPlainText(message))}
                                >
                                    {labels.chatCopyText}
                                </MenuItem>
                                {link ? (
                                    <MenuItem
                                        data-testid="chat-copy-link"
                                        onSelect={() => void writeToClipboard(link)}
                                    >
                                        {labels.chatCopyLink}
                                    </MenuItem>
                                ) : null}
                                {messageMenu?.(message)}
                                {own ? (
                                    <>
                                        <MenuSeparator />
                                        <MenuItem
                                            data-testid="chat-delete"
                                            onSelect={() => onDelete?.(message.key)}
                                        >
                                            {labels.chatDelete}
                                        </MenuItem>
                                    </>
                                ) : null}
                            </MenuContent>
                        </MenuRoot>
                    </div>
                ) : null}
            </div>
        </div>
    );
}
