<script setup lang="ts">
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
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useAttrs, watch } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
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

defineOptions({ inheritAttrs: false });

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
 * `sandbox="allow-same-origin"` and nothing else, written after every attribute, so no prop and no
 * attribute widens it: no script runs, no form is sent, no window opens and the mail cannot
 * navigate the page. Its document opens with a policy (`default-src 'none'`, inline styles, and
 * `data:` and `blob:` pictures, with `https:` pictures only while `remoteContent` is on) and a
 * `no-referrer` rule. And before the mail is written, core's pass removes every `<meta>`, `<base>`,
 * `<link>`, `<template>`, script, event attribute and nested document (`<iframe>`, `<object>`,
 * `<embed>` and their kind, counted nowhere), maps each `cid:` picture through `inlineImages`, and
 * takes out every remote picture address the reader has not allowed, leaving a box of the
 * picture's size with its alt text. Shown pictures are only absolute `https:` addresses whose
 * origin, as written, is not the page's: a relative or a same-origin one is taken out as if
 * blocked. That judges the address, not where it leads, and is no boundary: a redirect back to the
 * page's origin, a same-site host of another name and an alias of the page's host still reach the
 * page's server, so a reader serves nothing that changes state on a GET. Once loaded,
 * the frame's document is checked for anything the pass removed; if one is found, an empty
 * document is written and a status says so. A navigation the frame should never have made is
 * undone on every load. The page around the frame must allow `style-src 'unsafe-inline'` and
 * `img-src data: blob:` (and `https:` for shown pictures), or the mail is drawn plainer, never less
 * safe.
 *
 * REMOTE PICTURES are blocked unless `remoteContent` is true. While any were taken out, a neutral
 * `Callout` banner above the frame says how many, with "Show them" (`show-remote` with `{ always:
 * false }`) and, with `allowAlways`, "Always for this sender" (`{ always: true }`). The family
 * shows nothing by itself: the caller sets `remoteContent`. When it turns true after a press,
 * focus moves to the body's wrapper (never into the mail) and a polite status says so. `blocked`
 * reports the count after each write.
 *
 * LINKS are never followed by the frame, an SVG link and one in a shadow tree included. A press on
 * one (Enter, a click, a modified or middle press) with an `http:`, `https:` or `mailto:` address
 * emits `link` with the parsed address and the event; unless the caller calls
 * `event.preventDefault()`, an `http:` or `https:` address opens in a new tab with `noopener` and
 * `noreferrer`. `mailto:` is emitted only, an in-mail `#anchor` scrolls to its target, and any
 * other address is dropped without an event.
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
 * skeleton lines stand in for it. A server draws the frame without its document; it is written on
 * mount, because its base style needs the resolved roles.
 *
 * The frame is named "Message: {subject}" (`subject`, or "(no subject)"), or by `title`. Attributes
 * and `class` land on the root, never on the frame.
 */
const props = withDefaults(
    defineProps<
        {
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
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'title'>
    >(),
    {
        html: null,
        text: null,
        inlineImages: undefined,
        remoteContent: false,
        allowAlways: false,
        scheme: 'auto',
        loading: false,
        subject: '',
        title: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** A banner button was pressed: the reader asks for the remote pictures. */
    (e: 'show-remote', detail: { always: boolean }): void;
    /**
     * A link in the mail to an `http:`, `https:` or `mailto:` address was pressed, with the parsed
     * address; `event.preventDefault()` keeps the page from opening it.
     */
    (e: 'link', detail: { href: string; event: MouseEvent }): void;
    /** The number of remote picture addresses taken out, after each write. */
    (e: 'blocked', count: number): void;
}>();

const attrs = useAttrs();
const labels = useFamilyLabels(MESSAGE_READER_LABELS);

const root = ref<HTMLElement | null>(null);
const frame = ref<HTMLIFrameElement | null>(null);
/** The document the frame is given; `null` on the server and before mount. */
const srcdoc = ref<string | null>(null);
/** The content's height, once measured. */
const height = ref<number | null>(null);
const blocked = ref(0);
const paper = ref(false);
const colorScheme = ref<'light' | 'dark'>('light');
const status = ref('');

const hasMail = computed(
    () => (props.html ?? '').trim() !== '' || (props.text ?? '').trim() !== '',
);
const measuring = computed(() => height.value === null);
const banner = computed(
    () => hasMail.value && !props.loading && !props.remoteContent && blocked.value > 0,
);
const frameTitle = computed(
    () =>
        props.title ??
        formatLabel(labels.value.messageReaderFrameTitle, {
            subject: props.subject.trim() || labels.value.messageReaderNoSubject,
        }),
);

let prepared: PreparedMail | null = null;
/** How the mail is drawn now: its look, kept for a rewrite and for the empty document. */
let look: MessageFrameLook | null = null;
/**
 * The document as it should be now, with the current base style. A re-theme updates it without
 * touching the bound `srcdoc`, which would load the frame again; a rewrite after a navigation
 * writes this one.
 */
let written: string | null = null;
/** Whether the last load was a rewrite of the document after a navigation. */
let rewrote = false;
let detach: (() => void) | null = null;
let pendingShown = false;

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
function documentFor(mail: PreparedMail, current: MessageFrameLook): string {
    return messageFrameDocument(mail, {
        roles: current.roles,
        colorScheme: current.colorScheme,
        remoteContent: props.remoteContent,
        paper: current.paper,
    });
}

/** Prepares the mail and writes the frame's document. */
function write(): void {
    if (root.value === null) return;
    rewrote = false;
    status.value = '';
    prepared = prepareMessageMail(
        { html: props.html, text: props.text },
        {
            remoteContent: props.remoteContent,
            inlineImages: props.inlineImages,
            blockedImageLabel: labels.value.messageReaderBlockedImage,
            pageUrl: document.baseURI,
        },
    );
    if (prepared === null) {
        srcdoc.value = null;
        written = null;
        blocked.value = 0;
        return;
    }
    look = messageFrameLook(root.value, prepared, props.scheme);
    paper.value = look.paper;
    colorScheme.value = look.colorScheme;
    blocked.value = prepared.blocked;
    written = documentFor(prepared, look);
    srcdoc.value = written;
    emit('blocked', prepared.blocked);
}

/** Writes the base style again in place, after the theme or the mode changed, and remembers it. */
function retheme(): void {
    if (prepared === null || root.value === null) return;
    look = messageFrameLook(root.value, prepared, props.scheme);
    paper.value = look.paper;
    colorScheme.value = look.colorScheme;
    written = documentFor(prepared, look);
    const style = frame.value?.contentDocument?.querySelector('head > style[data-brix-base]');
    if (style) style.textContent = messageBaseStyle(look.roles, look.colorScheme, look.paper);
}

/** Puts a document in the frame without the bound `srcdoc`, which still names the mail's. */
function put(element: HTMLIFrameElement, html: string): void {
    element.setAttribute('srcdoc', html);
}

function onLoad(): void {
    const element = frame.value;
    if (element === null || !element.hasAttribute('srcdoc')) return;
    detach?.();
    detach = null;
    if (messageFrameNavigated(element)) {
        // Every navigation is undone. A rewrite that is itself navigated away is not tried again:
        // the empty document is written instead, which nothing in it can move.
        if (!rewrote && written !== null) {
            rewrote = true;
            put(element, written);
        } else if (look !== null) {
            put(element, documentFor(EMPTY, look));
        }
        return;
    }
    rewrote = false;
    if (messageFrameTampered(element)) {
        if (look !== null) put(element, documentFor(EMPTY, look));
        status.value = labels.value.messageReaderUnsafe;
        return;
    }
    detach = attachMessageFrame(
        element,
        {
            link: (detail) => emit('link', detail),
            height: (next) => {
                height.value = next;
            },
        },
        height.value ?? 0,
    );
}

function showRemote(always: boolean): void {
    pendingShown = true;
    emit('show-remote', { always });
}

let mutations: MutationObserver | null = null;
onMounted(() => {
    write();
    if (typeof MutationObserver === 'undefined' || root.value === null) return;
    mutations = new MutationObserver(() => retheme());
    const watched = { attributes: true, attributeFilter: ['class', 'data-brix-theme'] };
    mutations.observe(document.documentElement, watched);
    const themed = root.value.closest('[data-brix-theme]');
    if (themed && themed !== document.documentElement) mutations.observe(themed, watched);
});
onBeforeUnmount(() => {
    mutations?.disconnect();
    detach?.();
});

/** The inline pictures by their entries, so a new object with the same entries writes nothing. */
const imagesKey = computed(() =>
    JSON.stringify(Object.entries(props.inlineImages ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))),
);
watch(
    () => [props.html, props.text],
    () => {
        pendingShown = false;
    },
);
watch(
    () => [props.html, props.text, props.remoteContent, imagesKey.value, props.scheme],
    () => write(),
);
watch(
    () => props.remoteContent,
    async (shown) => {
        if (!shown || !pendingShown) return;
        pendingShown = false;
        status.value = labels.value.messageReaderShown;
        await nextTick();
        root.value?.focus({ preventScroll: true });
    },
);
</script>

<template>
    <div
        ref="root"
        v-bind="{ ...attrs, class: undefined }"
        data-slot="message-body"
        tabindex="-1"
        :class="cn(MESSAGE_BODY, props.class)"
    >
        <div v-if="banner" data-slot="message-body-banner">
            <Callout variant="banner" tone="neutral" :title="labels.messageReaderBlocked">
                <template #icon>
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                        focusable="false"
                    >
                        <path d="M3 3l18 18" />
                        <path d="M21 15V5H9M3 7v12h14" />
                        <path d="m3 16 5-5 3 3" />
                    </svg>
                </template>
                {{ formatLabel(labels.messageReaderBlockedCount, { count: blocked }) }}
                <template #actions>
                    <button
                        type="button"
                        data-remote="show"
                        :class="MESSAGE_BODY_BANNER_ACTION"
                        @click="showRemote(false)"
                    >
                        {{ labels.messageReaderShowRemote }}
                    </button>
                    <button
                        v-if="props.allowAlways"
                        type="button"
                        data-remote="always"
                        :class="MESSAGE_BODY_BANNER_ACTION"
                        @click="showRemote(true)"
                    >
                        {{ labels.messageReaderAlwaysShow }}
                    </button>
                </template>
            </Callout>
        </div>
        <p v-if="!hasMail" :class="MESSAGE_BODY_EMPTY">{{ labels.messageReaderEmpty }}</p>
        <template v-else>
            <div v-if="measuring || props.loading" :class="MESSAGE_BODY_SKELETON">
                <Skeleton :lines="4" />
            </div>
            <iframe
                ref="frame"
                data-slot="message-body-frame"
                :class="
                    cn(
                        MESSAGE_BODY_FRAME,
                        (measuring || props.loading) && MESSAGE_BODY_FRAME_MEASURING,
                        paper && MESSAGE_BODY_FRAME_PAPER,
                    )
                "
                :style="{ height: `${props.loading ? 0 : (height ?? 0)}px`, colorScheme }"
                :data-scheme="paper ? 'paper' : 'follow'"
                :title="frameTitle"
                :srcdoc="srcdoc ?? undefined"
                sandbox="allow-same-origin"
                @load="onLoad"
            />
        </template>
        <span role="status" :class="MESSAGE_READER_HIDDEN">{{ status }}</span>
    </div>
</template>
