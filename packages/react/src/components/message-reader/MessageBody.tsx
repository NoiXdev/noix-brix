import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import {
    MESSAGE_READER_LABELS,
    attachMessageFrame,
    formatLabel,
    messageBaseStyle,
    messageFrameDocument,
    messageFrameLook,
    messageFrameNavigated,
    messageFrameTampered,
    prepareMessageMail,
    type MessageFrameLook,
    type MessageScheme,
    type PreparedMail,
} from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { Callout } from '../callout';
import { Skeleton } from '../empty-state';
import {
    MESSAGE_BODY,
    MESSAGE_BODY_BANNER_ACTION,
    MESSAGE_BODY_EMPTY,
    MESSAGE_BODY_FRAME,
    MESSAGE_BODY_FRAME_MEASURING,
    MESSAGE_BODY_FRAME_PAPER,
    MESSAGE_BODY_SKELETON,
    MESSAGE_READER_HIDDEN,
} from './messageReaderClasses';

export type MessageBodyProps = Omit<ComponentProps<'div'>, 'children' | 'title'> & {
    /** The mail's HTML part. Wins over `text`. Never cleaned by the family. */
    html?: string | null;
    /** The mail's plain-text part, drawn when there is no HTML. */
    text?: string | null;
    /** Each `cid:` reference's `blob:` or `data:` address, by the reference. */
    inlineImages?: Record<string, string>;
    /** Whether remote pictures load. Off: they are taken out and the banner offers them. */
    remoteContent?: boolean;
    /** Whether the banner offers "Always for this sender". */
    allowAlways?: boolean;
    /** `auto` decides per mail; `follow` and `paper` force the dark-mode treatment. */
    scheme?: MessageScheme;
    /** Draws the skeleton: the message is still being fetched. */
    loading?: boolean;
    /** The subject, for the frame's name. */
    subject?: string;
    /** The frame's whole name, in place of "Message: {subject}". */
    title?: string;
    /** A banner button was pressed: the reader asks for the remote pictures. */
    onShowRemote?: (detail: { always: boolean }) => void;
    /**
     * A link in the mail to an `http:`, `https:` or `mailto:` address was pressed, with the parsed
     * address; `event.preventDefault()` keeps the page from opening it.
     */
    onLink?: (detail: { href: string; event: globalThis.MouseEvent }) => void;
    /** The number of remote picture addresses taken out, after each write. */
    onBlocked?: (count: number) => void;
};

type Written = {
    srcDoc: string | null;
    blocked: number;
    paper: boolean;
    colorScheme: 'light' | 'dark';
};

const NOTHING: Written = { srcDoc: null, blocked: 0, paper: false, colorScheme: 'light' };

/** A document with no mail in it: what the frame shows when its loaded document is refused. */
const EMPTY: PreparedMail = {
    kind: 'text',
    document: null,
    text: '',
    blocked: 0,
    coloured: false,
    declaresDark: false,
};

/** The whole document for the mail and the look, as the frame is given it. */
function documentFor(mail: PreparedMail, look: MessageFrameLook, remoteContent: boolean): string {
    return messageFrameDocument(mail, {
        roles: look.roles,
        colorScheme: look.colorScheme,
        remoteContent,
        paper: look.paper,
    });
}

/** The inline pictures by their entries, so a new map with the same entries writes nothing. */
function imagesKeyOf(images: Readonly<Record<string, string>> | undefined): string {
    return JSON.stringify(Object.entries(images ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/**
 * A received message's HTML, or its plain text, drawn inside a sandboxed frame that runs nothing,
 * fetches nothing until the reader allows remote pictures, opens links only through the page, and
 * is as tall as its content, so the page scrolls once.
 *
 * IT IS NOT A CLEANER. Cleaning the HTML with an allow list stays the caller's, before it is passed
 * in, and is recommended although the frame holds without it: a mail shown outside this frame (a
 * preview, a print view) has only the cleaner. The frame is the second line, never the only one.
 *
 * THE BOUNDARY is three layers, each of which holds if another fails. The frame is
 * `sandbox="allow-same-origin"` and nothing else, written after every prop, so no prop widens it:
 * no script runs, no form is sent, no window opens and the mail cannot navigate the page. Its
 * document opens with a policy (`default-src 'none'`, inline styles, and `data:` and `blob:`
 * pictures, with `https:` pictures only while `remoteContent` is on) and a `no-referrer` rule. And
 * before the mail is written, core's pass removes every `<meta>`, `<base>`, `<link>`, `<template>`,
 * script, event attribute and nested document (`<iframe>`, `<object>`, `<embed>` and their kind,
 * counted nowhere), maps each `cid:` picture through `inlineImages`, and takes out every remote
 * picture address the reader has not allowed, leaving a box of the picture's size with its alt
 * text. Shown pictures are only absolute `https:` addresses whose origin, as written, is not the
 * page's: a relative or a same-origin one is taken out as if blocked. That judges the address, not
 * where it leads, and is no boundary: a redirect back to the page's origin, a same-site host of
 * another name and an alias of the page's host still reach the page's server, so a reader serves
 * nothing that changes state on a GET. Once loaded, the frame's document is
 * checked for anything the pass removed; if one is found, an empty document is written and a
 * status says so. A navigation the frame should never have made is undone on every load. The page
 * around the frame must allow `style-src 'unsafe-inline'` and `img-src data: blob:` (and `https:`
 * for shown pictures), or the mail is drawn plainer, never less safe.
 *
 * REMOTE PICTURES are blocked unless `remoteContent` is true. While any were taken out, a neutral
 * `Callout` banner above the frame says how many, with "Show them" (`onShowRemote` with `{ always:
 * false }`) and, with `allowAlways`, "Always for this sender" (`{ always: true }`). The family
 * shows nothing by itself: the caller sets `remoteContent`. When it turns true after a press,
 * focus moves to the body's wrapper (never into the mail) and a polite status says so.
 * `onBlocked` reports the count after each write.
 *
 * LINKS are never followed by the frame, an SVG link and one in a shadow tree included. A press on
 * one (Enter, a click, a modified or middle press) with an `http:`, `https:` or `mailto:` address
 * calls `onLink` with the parsed address and the event; unless the caller calls
 * `event.preventDefault()`, an `http:` or `https:` address opens in a new tab with `noopener` and
 * `noreferrer`. `mailto:` is reported only, an in-mail `#anchor` scrolls to its target, and any
 * other address is dropped without a call.
 *
 * DARK MODE goes as far as the mail allows (`scheme`, `auto` by default): plain text, a mail with
 * no colours of its own and a mail that declares `color-scheme: light dark` follow the page's
 * mode; a mail that sets its own colours is drawn on a light paper while the page is dark, the
 * theme's light `--background` with its light roles, read from the theme's light rule. `follow`
 * and `paper` force either. A base style written first into the frame, at the lowest specificity,
 * gives the mail the theme's ink, link, quote and focus ring as resolved colours, and is written
 * again when the theme or the mode changes. Where the theme's light rule cannot be read, the paper
 * is a fixed white with near-black ink and a blue link, never the page's dark roles.
 *
 * THE SIZE is the content's: the frame is never wider than its host, a wider mail scrolls sideways
 * inside it, and its height follows the content. A mail that sizes itself to its window and so
 * grows without end, by any step, is stopped after three growths in a row that answer the frame's
 * own resize, and that one frame scrolls on its own until its width changes.
 *
 * STATES. With neither `html` nor `text` the body draws one line, "This message has no content.",
 * and no frame. Until the frame has loaded and been measured once, and while `loading`, four
 * skeleton lines stand in for it. The document is written once mounted, because its base style
 * needs the resolved roles.
 *
 * The frame is named "Message: {subject}" (`subject`, or "(no subject)"), or by `title`. Other props
 * and `className` land on the root, never on the frame.
 */
export function MessageBody({
    html = null,
    text = null,
    inlineImages,
    remoteContent = false,
    allowAlways = false,
    scheme = 'auto',
    loading = false,
    subject = '',
    title,
    onShowRemote,
    onLink,
    onBlocked,
    className,
    ...rest
}: MessageBodyProps) {
    const labels = useFamilyLabels(MESSAGE_READER_LABELS);
    const root = useRef<HTMLDivElement>(null);
    const frame = useRef<HTMLIFrameElement>(null);
    const [written, setWritten] = useState<Written>(NOTHING);
    const [height, setHeight] = useState<number | null>(null);
    const [status, setStatus] = useState('');

    const prepared = useRef<PreparedMail | null>(null);
    // How the mail is drawn now, and the document as it should be now, with the current base
    // style: a re-theme updates it without touching `srcDoc`, which would load the frame again,
    // and a rewrite after a navigation writes this one.
    const look = useRef<MessageFrameLook | null>(null);
    const current = useRef<string | null>(null);
    const rewrote = useRef(false);
    const detach = useRef<(() => void) | null>(null);
    const pendingShown = useRef(false);
    const latest = useRef({ onLink, onBlocked, scheme, height, inlineImages, remoteContent });
    useLayoutEffect(() => {
        latest.current = { onLink, onBlocked, scheme, height, inlineImages, remoteContent };
    });

    // A caller that passes a new map with the same entries on every render writes nothing again.
    const imagesKey = imagesKeyOf(inlineImages);

    const hasMail = (html ?? '').trim() !== '' || (text ?? '').trim() !== '';
    const measuring = height === null;
    const banner = hasMail && !loading && !remoteContent && written.blocked > 0;
    const frameTitle =
        title ??
        formatLabel(labels.messageReaderFrameTitle, {
            subject: subject.trim() || labels.messageReaderNoSubject,
        });

    // A press on "Show them" is for the mail it was made on.
    useEffect(() => {
        pendingShown.current = false;
    }, [html, text]);

    // Prepares the mail and writes the frame's document, once mounted and after each change.
    useEffect(() => {
        if (root.current === null) return;
        rewrote.current = false;
        setStatus('');
        const mail = prepareMessageMail(
            { html, text },
            {
                remoteContent,
                inlineImages: latest.current.inlineImages,
                blockedImageLabel: labels.messageReaderBlockedImage,
                pageUrl: document.baseURI,
            },
        );
        prepared.current = mail;
        if (mail === null) {
            look.current = null;
            current.current = null;
            setWritten(NOTHING);
            return;
        }
        const drawn = messageFrameLook(root.current, mail, scheme);
        look.current = drawn;
        current.current = documentFor(mail, drawn, remoteContent);
        setWritten({
            srcDoc: current.current,
            blocked: mail.blocked,
            paper: drawn.paper,
            colorScheme: drawn.colorScheme,
        });
        latest.current.onBlocked?.(mail.blocked);
    }, [html, text, remoteContent, imagesKey, scheme, labels]);

    // Writes the base style again in place, after the theme or the mode changed, and remembers it.
    useEffect(() => {
        const host = root.current;
        if (typeof MutationObserver === 'undefined' || host === null) return;
        const retheme = () => {
            const mail = prepared.current;
            if (mail === null || root.current === null) return;
            const drawn = messageFrameLook(root.current, mail, latest.current.scheme);
            look.current = drawn;
            current.current = documentFor(mail, drawn, latest.current.remoteContent);
            setWritten((now) => ({ ...now, paper: drawn.paper, colorScheme: drawn.colorScheme }));
            const style = frame.current?.contentDocument?.querySelector(
                'head > style[data-brix-base]',
            );
            if (style) {
                style.textContent = messageBaseStyle(drawn.roles, drawn.colorScheme, drawn.paper);
            }
        };
        const observer = new MutationObserver(retheme);
        const watched = { attributes: true, attributeFilter: ['class', 'data-brix-theme'] };
        observer.observe(document.documentElement, watched);
        const themed = host.closest('[data-brix-theme]');
        if (themed && themed !== document.documentElement) observer.observe(themed, watched);
        return () => observer.disconnect();
    }, []);

    useEffect(() => () => detach.current?.(), []);

    // Once remote pictures are shown after a press: the status, and focus on the wrapper.
    useEffect(() => {
        if (!remoteContent || !pendingShown.current) return;
        pendingShown.current = false;
        setStatus(labels.messageReaderShown);
        root.current?.focus({ preventScroll: true });
    }, [remoteContent, labels]);

    const empty = () =>
        look.current === null
            ? null
            : documentFor(EMPTY, look.current, latest.current.remoteContent);

    const onLoad = () => {
        const element = frame.current;
        if (element === null || !element.hasAttribute('srcdoc')) return;
        detach.current?.();
        detach.current = null;
        if (messageFrameNavigated(element)) {
            // Every navigation is undone. A rewrite that is itself navigated away is not tried
            // again: the empty document is written instead, which nothing in it can move.
            const next = rewrote.current ? empty() : current.current;
            rewrote.current = true;
            if (next !== null) element.setAttribute('srcdoc', next);
            return;
        }
        rewrote.current = false;
        if (messageFrameTampered(element)) {
            const next = empty();
            if (next !== null) element.setAttribute('srcdoc', next);
            setStatus(labels.messageReaderUnsafe);
            return;
        }
        detach.current = attachMessageFrame(
            element,
            {
                link: (detail) => latest.current.onLink?.(detail),
                height: (next) => setHeight(next),
            },
            latest.current.height ?? 0,
        );
    };

    const showRemote = (always: boolean) => () => {
        pendingShown.current = true;
        onShowRemote?.({ always });
    };

    return (
        <div
            {...rest}
            ref={root}
            data-slot="message-body"
            tabIndex={-1}
            className={cn(MESSAGE_BODY, className)}
        >
            {banner && (
                <div data-slot="message-body-banner">
                    <Callout
                        variant="banner"
                        tone="neutral"
                        title={labels.messageReaderBlocked}
                        icon={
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
                                <path d="M3 3l18 18" />
                                <path d="M21 15V5H9M3 7v12h14" />
                                <path d="m3 16 5-5 3 3" />
                            </svg>
                        }
                        actions={
                            <>
                                <button
                                    type="button"
                                    data-remote="show"
                                    className={MESSAGE_BODY_BANNER_ACTION}
                                    onClick={showRemote(false)}
                                >
                                    {labels.messageReaderShowRemote}
                                </button>
                                {allowAlways && (
                                    <button
                                        type="button"
                                        data-remote="always"
                                        className={MESSAGE_BODY_BANNER_ACTION}
                                        onClick={showRemote(true)}
                                    >
                                        {labels.messageReaderAlwaysShow}
                                    </button>
                                )}
                            </>
                        }
                    >
                        {formatLabel(labels.messageReaderBlockedCount, { count: written.blocked })}
                    </Callout>
                </div>
            )}
            {!hasMail ? (
                <p className={MESSAGE_BODY_EMPTY}>{labels.messageReaderEmpty}</p>
            ) : (
                <>
                    {(measuring || loading) && (
                        <div className={MESSAGE_BODY_SKELETON}>
                            <Skeleton lines={4} />
                        </div>
                    )}
                    <iframe
                        ref={frame}
                        data-slot="message-body-frame"
                        className={cn(
                            MESSAGE_BODY_FRAME,
                            (measuring || loading) && MESSAGE_BODY_FRAME_MEASURING,
                            written.paper && MESSAGE_BODY_FRAME_PAPER,
                        )}
                        style={{
                            height: `${loading ? 0 : (height ?? 0)}px`,
                            colorScheme: written.colorScheme,
                        }}
                        data-scheme={written.paper ? 'paper' : 'follow'}
                        title={frameTitle}
                        srcDoc={written.srcDoc ?? undefined}
                        sandbox="allow-same-origin"
                        onLoad={onLoad}
                    />
                </>
            )}
            <span role="status" className={MESSAGE_READER_HIDDEN}>
                {status}
            </span>
        </div>
    );
}
