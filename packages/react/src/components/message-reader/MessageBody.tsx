import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import {
    MESSAGE_READER_LABELS,
    attachMessageFrame,
    formatLabel,
    messageBaseStyle,
    messageFrameDocument,
    messageFrameEnvironment,
    messageFrameNavigated,
    prepareMessageMail,
    readMessageRoles,
    readThemeLightRule,
    resolveMessageScheme,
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
    /** A link in the mail was pressed; `event.preventDefault()` keeps the page from opening it. */
    onLink?: (detail: { href: string; event: globalThis.MouseEvent }) => void;
    /** The number of remote pictures taken out, after each write. */
    onBlocked?: (count: number) => void;
};

type Written = {
    srcDoc: string | null;
    blocked: number;
    paper: boolean;
    colorScheme: 'light' | 'dark';
};

const NOTHING: Written = { srcDoc: null, blocked: 0, paper: false, colorScheme: 'light' };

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
 * before the mail is written, core's pass removes every `<meta>`, `<base>` and `<link>` of the
 * mail's, maps each `cid:` picture through `inlineImages`, and while remote content is blocked
 * takes out every remote picture address, leaving a box of the picture's size with its alt text.
 * The page around the frame must allow `style-src 'unsafe-inline'` and `img-src data: blob:` (and
 * `https:` for shown pictures), or the mail is drawn plainer, never less safe.
 *
 * REMOTE PICTURES are blocked unless `remoteContent` is true. While any were taken out, a neutral
 * `Callout` banner above the frame says how many, with "Show them" (`onShowRemote` with `{ always:
 * false }`) and, with `allowAlways`, "Always for this sender" (`{ always: true }`). The family
 * shows nothing by itself: the caller sets `remoteContent`. When it turns true after a press,
 * focus moves to the body's wrapper (never into the mail) and a polite status says so.
 * `onBlocked` reports the count after each write.
 *
 * LINKS are never followed by the frame. A press on one (Enter, a click, a modified or middle
 * press) calls `onLink` with the address as written and the event; unless the caller calls
 * `event.preventDefault()`, an `http:` or `https:` address opens in a new tab with `noopener` and
 * `noreferrer`. `mailto:` is reported only, an in-mail `#anchor` scrolls to its target, and any
 * other address is dropped.
 *
 * DARK MODE goes as far as the mail allows (`scheme`, `auto` by default): plain text, a mail with
 * no colours of its own and a mail that declares `color-scheme: light dark` follow the page's
 * mode; a mail that sets its own colours is drawn on a light paper while the page is dark, the
 * theme's light `--background` with its light roles, read from the theme's light rule. `follow`
 * and `paper` force either. A base style written first into the frame, at the lowest specificity,
 * gives the mail the theme's ink, link, quote and focus ring as resolved colours, and is written
 * again when the theme or the mode changes.
 *
 * THE SIZE is the content's: the frame is never wider than its host, a wider mail scrolls sideways
 * inside it, and its height follows the content. A mail that sizes itself to its window and so
 * grows without end is stopped after three equal growths, and that one frame scrolls on its own.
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
    const rewrites = useRef(0);
    const detach = useRef<(() => void) | null>(null);
    const pendingShown = useRef(false);
    const latest = useRef({ onLink, onBlocked, scheme, height, inlineImages });
    useLayoutEffect(() => {
        latest.current = { onLink, onBlocked, scheme, height, inlineImages };
    });

    // A caller that passes a new map with the same entries on every render writes nothing again.
    const imagesKey = inlineImages ? JSON.stringify(inlineImages) : '';

    const hasMail = (html ?? '').trim() !== '' || (text ?? '').trim() !== '';
    const measuring = height === null;
    const banner = hasMail && !loading && !remoteContent && written.blocked > 0;
    const frameTitle =
        title ??
        formatLabel(labels.messageReaderFrameTitle, {
            subject: subject.trim() || labels.messageReaderNoSubject,
        });

    /** Where the body sits now, and the roles its base style is written with. */
    const environment = useCallback((mail: PreparedMail) => {
        const host = root.current!;
        const env = messageFrameEnvironment(host);
        const resolved = resolveMessageScheme(mail, latest.current.scheme);
        const onPaper = resolved === 'paper' && env.dark;
        const light = onPaper && env.theme ? readThemeLightRule(document, env.theme) : null;
        return {
            paper: onPaper,
            colorScheme: (env.dark && resolved === 'follow' ? 'dark' : 'light') as 'light' | 'dark',
            roles: readMessageRoles(host, light),
        };
    }, []);

    // Prepares the mail and writes the frame's document, once mounted and after each change.
    useEffect(() => {
        if (root.current === null) return;
        rewrites.current = 0;
        const mail = prepareMessageMail(
            { html, text },
            {
                remoteContent,
                inlineImages: latest.current.inlineImages,
                blockedImageLabel: labels.messageReaderBlockedImage,
            },
        );
        prepared.current = mail;
        if (mail === null) {
            setWritten(NOTHING);
            return;
        }
        const env = environment(mail);
        setWritten({
            srcDoc: messageFrameDocument(mail, {
                roles: env.roles,
                colorScheme: env.colorScheme,
                remoteContent,
                paper: env.paper,
            }),
            blocked: mail.blocked,
            paper: env.paper,
            colorScheme: env.colorScheme,
        });
        latest.current.onBlocked?.(mail.blocked);
    }, [html, text, remoteContent, imagesKey, scheme, labels, environment]);

    // Writes the base style again in place, after the theme or the mode changed.
    useEffect(() => {
        const host = root.current;
        if (typeof MutationObserver === 'undefined' || host === null) return;
        const retheme = () => {
            const mail = prepared.current;
            if (mail === null || root.current === null) return;
            const env = environment(mail);
            setWritten((current) => ({
                ...current,
                paper: env.paper,
                colorScheme: env.colorScheme,
            }));
            const style = frame.current?.contentDocument?.querySelector(
                'head > style[data-brix-base]',
            );
            if (style) style.textContent = messageBaseStyle(env.roles, env.colorScheme, env.paper);
        };
        const observer = new MutationObserver(retheme);
        const watched = { attributes: true, attributeFilter: ['class', 'data-brix-theme'] };
        observer.observe(document.documentElement, watched);
        const themed = host.closest('[data-brix-theme]');
        if (themed && themed !== document.documentElement) observer.observe(themed, watched);
        return () => observer.disconnect();
    }, [environment]);

    useEffect(() => () => detach.current?.(), []);

    // Once remote pictures are shown after a press: the status, and focus on the wrapper.
    useEffect(() => {
        if (!remoteContent || !pendingShown.current) return;
        pendingShown.current = false;
        setStatus(labels.messageReaderShown);
        root.current?.focus({ preventScroll: true });
    }, [remoteContent, labels]);

    const onLoad = () => {
        const element = frame.current;
        if (element === null || !element.hasAttribute('srcdoc')) return;
        detach.current?.();
        detach.current = null;
        if (messageFrameNavigated(element)) {
            if (rewrites.current < 1 && written.srcDoc !== null) {
                rewrites.current += 1;
                element.setAttribute('srcdoc', written.srcDoc);
            }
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
