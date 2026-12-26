// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { MessageAction } from './types';
import type { MessageAddress, MessageScheme } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface MessageBodyProps {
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
    class?: HTMLAttributes['class'];
}

export interface MessageHeaderProps {
    /** The subject. Empty draws "(no subject)". */
    subject?: string;
    /** The subject's heading level, 1 to 6. The look is the same at every level. */
    headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
    /** The sender. */
    from: MessageAddress;
    /** A picture address for the sender's face; without it, the initials. */
    face?: string | null;
    /** The To list, drawn when given and not empty. */
    to?: MessageAddress[];
    /** The Cc list, drawn when given and not empty. */
    cc?: MessageAddress[];
    /** The Bcc list. The caller gives it only where the reader may see it. */
    bcc?: MessageAddress[];
    /** The reader's own address or addresses, drawn as "me". */
    self?: string | string[];
    /** How many names each list shows while folded. */
    collapseAfter?: number;
    /** When the message arrived, as a `Date`, epoch milliseconds or an ISO string. */
    date?: Date | number | string;
    /** The present, which decides what "today" is. Read from the clock when left out. */
    now?: Date | number | string;
    /** BCP 47 tag for the date. Left out: the provider's language, else the page's. */
    locale?: string;
    /** IANA zone the calendar day is read in. Left out: the runtime's. */
    timeZone?: string;
    /** Replaces the date's text; the `datetime` stays the ISO time. */
    formatDate?: (date: Date, context: { now: Date; locale: string; timeZone?: string }) => string;
    /** The number of attachments, for the meta line; 0 draws none. */
    attachments?: number;
    /** The actions, in order. */
    actions?: MessageAction[];
    /** How many actions are buttons before "More", icon-only ones counted. */
    visibleActions?: number;
    /**
     * How many actions are buttons before "More" while the header is narrower than 480px,
     * icon-only ones counted; at least 1, and a value that is not a finite number is 1.
     */
    narrowVisibleActions?: number;
    class?: HTMLAttributes['class'];
}
