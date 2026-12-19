<script setup lang="ts">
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
 * `no-referrer` rule. And before the mail is written, core's pass removes every `<meta>`, `<base>`
 * and `<link>` of the mail's, maps each `cid:` picture through `inlineImages`, and while remote
 * content is blocked takes out every remote picture address, leaving a box of the picture's size
 * with its alt text. The page around the frame must allow `style-src 'unsafe-inline'` and `img-src
 * data: blob:` (and `https:` for shown pictures), or the mail is drawn plainer, never less safe.
 *
 * REMOTE PICTURES are blocked unless `remoteContent` is true. While any were taken out, a neutral
 * `Callout` banner above the frame says how many, with "Show them" (`show-remote` with `{ always:
 * false }`) and, with `allowAlways`, "Always for this sender" (`{ always: true }`). The family
 * shows nothing by itself: the caller sets `remoteContent`. When it turns true after a press,
 * focus moves to the body's wrapper (never into the mail) and a polite status says so. `blocked`
 * reports the count after each write.
 *
 * LINKS are never followed by the frame. A press on one (Enter, a click, a modified or middle
 * press) emits `link` with the address as written and the event; unless the caller calls
 * `event.preventDefault()`, an `http:` or `https:` address opens in a new tab with `noopener` and
 * `noreferrer`. `mailto:` is emitted only, an in-mail `#anchor` scrolls to its target, and any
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
    /** A link in the mail was pressed; `event.preventDefault()` keeps the page from opening it. */
    (e: 'link', detail: { href: string; event: MouseEvent }): void;
    /** The number of remote pictures taken out, after each write. */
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
let rewrites = 0;
let detach: (() => void) | null = null;
let pendingShown = false;

/** Where the body sits now, and the roles its base style is written with. */
function environment(mail: PreparedMail) {
    const host = root.value!;
    const env = messageFrameEnvironment(host);
    const scheme = resolveMessageScheme(mail, props.scheme);
    const onPaper = scheme === 'paper' && env.dark;
    const light = onPaper && env.theme ? readThemeLightRule(document, env.theme) : null;
    return {
        paper: onPaper,
        colorScheme: (env.dark && scheme === 'follow' ? 'dark' : 'light') as 'light' | 'dark',
        roles: readMessageRoles(host, light),
    };
}

/** Prepares the mail and writes the frame's document. */
function write(): void {
    if (root.value === null) return;
    rewrites = 0;
    prepared = prepareMessageMail(
        { html: props.html, text: props.text },
        {
            remoteContent: props.remoteContent,
            inlineImages: props.inlineImages,
            blockedImageLabel: labels.value.messageReaderBlockedImage,
        },
    );
    if (prepared === null) {
        srcdoc.value = null;
        blocked.value = 0;
        return;
    }
    const env = environment(prepared);
    paper.value = env.paper;
    colorScheme.value = env.colorScheme;
    blocked.value = prepared.blocked;
    srcdoc.value = messageFrameDocument(prepared, {
        roles: env.roles,
        colorScheme: env.colorScheme,
        remoteContent: props.remoteContent,
        paper: env.paper,
    });
    emit('blocked', prepared.blocked);
}

/** Writes the base style again in place, after the theme or the mode changed. */
function retheme(): void {
    if (prepared === null || root.value === null) return;
    const env = environment(prepared);
    paper.value = env.paper;
    colorScheme.value = env.colorScheme;
    const style = frame.value?.contentDocument?.querySelector('head > style[data-brix-base]');
    if (style) style.textContent = messageBaseStyle(env.roles, env.colorScheme, env.paper);
}

function onLoad(): void {
    const element = frame.value;
    if (element === null || !element.hasAttribute('srcdoc')) return;
    detach?.();
    detach = null;
    if (messageFrameNavigated(element)) {
        if (rewrites < 1 && srcdoc.value !== null) {
            rewrites += 1;
            element.setAttribute('srcdoc', srcdoc.value);
        }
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

watch(
    () => [props.html, props.text, props.remoteContent, props.inlineImages, props.scheme],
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
