<script setup lang="ts">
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
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    onUpdated,
    ref,
    useAttrs,
    useId,
    watch,
} from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useLanguageOrRuntime } from '../../lib/pageLanguage';
import type { ElementPassThrough } from '../../lib/passThrough';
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

/**
 * One message as the stream draws it, in `CommentMessage`'s grammar at the card density: a 34px
 * gutter (the face on a group's `first` row, the time on hover or focus on the rows after it), the
 * author at 700 with the time beside the name, and the body as sanitised HTML (`html`, which the
 * caller sanitises) or plain text with `BODY_CLASS`'s rules restated. A mention whose `data-id` is
 * `me` takes the warning wash in place of the info one. An `own` message carries the 3px
 * `--primary` edge at its start; `showState` draws its delivery state (a glyph and a word, never
 * colour alone), and a failed one "Not sent." with Try again and Delete (`resend`, `discard`).
 *
 * Under the pointer or with focus in it, a small toolbar on the popover ground: React (only while
 * the `reaction-picker` slot is given), Reply, Edit (own messages) and More, a menu of Copy text,
 * Copy link (with `linkFor`), the caller's `message-menu` items and Delete (own messages), which
 * Shift+F10 or the menu key on the focused message opens too (after a consumer's `keydown`). A
 * reply's quote is a button that emits `jump` with the original's key. Reactions are toggle chips
 * that emit `react` with the emoji; the add chip opens the `reaction-picker` slot. A deleted
 * message says so in italic and loses its reactions and quote. The message is a tab stop of the
 * stream's roving focus (`tabbable`): only a tabbable message's own controls, the body's links
 * among them, are in the tab order. Exported for a caller showing one message alone; the stream
 * is the only place that groups.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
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
            /** The roving tab stop: the message is `tabindex` 0 and its controls are reachable. */
            tabbable?: boolean;
            /** Words the description starts with: the day, "New". */
            before?: readonly string[];
            /** Draws the toolbar inside the message's top edge, near the stream's top. */
            nearTop?: boolean;
            /** A link to the message, for More's Copy link. */
            linkFor?: (message: ChatMessageItem) => string | undefined;
            /** BCP 47 tag. Left out: the provided language, else the page's, else the runtime's. */
            locale?: string;
            /** IANA zone the time is read in. Left out: the runtime's. */
            timeZone?: string;
            /** Merged over the root's own classes, through `tailwind-merge`. */
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<
            ElementPassThrough,
            'onReact' | 'onReply' | 'onEdit' | 'onDelete' | 'onResend' | 'onDiscard' | 'onJump'
        >
    >(),
    {
        first: true,
        own: false,
        me: undefined,
        showState: true,
        tabbable: true,
        before: undefined,
        nearTop: false,
        linkFor: undefined,
        locale: undefined,
        timeZone: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** A reaction chip, or the picker's choice: the message's key and the emoji. */
    (e: 'react', key: ChatKey, emoji: string): void;
    /** Reply: the message's key. */
    (e: 'reply', key: ChatKey): void;
    /** Edit, own messages only: the message's key. */
    (e: 'edit', key: ChatKey): void;
    /** Delete, own messages only: the message's key. The caller confirms. */
    (e: 'delete', key: ChatKey): void;
    /** A failed message's Try again. */
    (e: 'resend', key: ChatKey): void;
    /** A failed message's Delete. */
    (e: 'discard', key: ChatKey): void;
    /** The quote: the key of the message it answers. */
    (e: 'jump', key: ChatKey): void;
}>();

const slots = defineSlots<{
    /** What React and the add chip open: given the message, `react(emoji)` and `close()`. */
    'reaction-picker'?: (props: {
        message: ChatMessageItem;
        react: (emoji: string) => void;
        close: () => void;
    }) => unknown;
    /** The caller's items in More, given the message. */
    'message-menu'?: (props: { message: ChatMessageItem }) => unknown;
    /** The body drawn by the caller, given the message. */
    body?: (props: { message: ChatMessageItem }) => unknown;
}>();

const attrs = useAttrs();
const labels = useFamilyLabels(CHAT_LABELS);
const locale = useLanguageOrRuntime(() => props.locale);
const uid = useId();
const nameId = `chat-message-${uid}-name`;
const descriptionId = `chat-message-${uid}-description`;

const column = ref<HTMLElement | null>(null);
const pickerOpen = ref(false);
const chipPickerOpen = ref(false);

const system = computed(() => props.message.kind === 'system');
const deleted = computed(() => props.message.deleted === true);
const author = computed(() => props.message.author?.name ?? '');
const time = computed(() =>
    formatChatClock(props.message.date, { locale: locale.value, timeZone: props.timeZone }),
);
const edited = computed(() =>
    props.message.edited === undefined
        ? null
        : formatChatClock(props.message.edited, { locale: locale.value, timeZone: props.timeZone }),
);
const state = computed(() => (props.own ? props.message.state : undefined));
const stateText = computed(() => (state.value ? chatStateText(state.value, labels.value) : ''));
const number = (value: number) => new Intl.NumberFormat(locale.value).format(value);

const name = computed(() =>
    formatLabel(labels.value.chatMessageName, {
        author: author.value,
        time: time.value?.text ?? '',
    }),
);
const description = computed(() =>
    chatMessageDescription(
        props.message,
        {
            before: [...(props.before ?? []), ...(deleted.value ? [labels.value.chatDeleted] : [])],
            edited: edited.value?.text,
            state: stateText.value,
        },
        labels.value,
    ),
);

const reactions = computed(() => (deleted.value ? [] : (props.message.reactions ?? [])));
const quote = computed(() => (deleted.value ? undefined : props.message.replyTo));
const picker = computed(() => slots['reaction-picker'] !== undefined && !deleted.value);
const link = computed(() => props.linkFor?.(props.message));

function react(emoji: string): void {
    emit('react', props.message.key, emoji);
}

function copyText(): void {
    void writeToClipboard(chatPlainText(props.message));
}

function copyLink(): void {
    if (link.value) void writeToClipboard(link.value);
}

// Only the tabbable message's own controls are tab stops; a mention of the reader is marked
// `data-me`, which draws the warning wash. Both are written into the body once it is drawn.
function syncStops(): void {
    const element = column.value;
    if (!element) return;
    chatBodyTabStops(element, props.tabbable);
    for (const mention of element.querySelectorAll<HTMLElement>('[data-type="mention"]')) {
        const mine = props.me !== undefined && mention.getAttribute('data-id') === String(props.me);
        mention.toggleAttribute('data-me', mine);
    }
}
onMounted(syncStops);
onUpdated(syncStops);
watch(
    () => props.tabbable,
    () => void nextTick(syncStops),
);

/** Shift+F10 or the menu key on the message itself opens its More menu. */
const menuOpen = ref(false);
function onKeydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget || props.message.deleted) return;
    if ((event.key === 'F10' && event.shiftKey) || event.key === 'ContextMenu') {
        event.preventDefault();
        menuOpen.value = true;
    }
}

/**
 * The toolbar stays drawn from a panel's closing until the focus has moved on: the engine hands
 * the focus back to the trigger as the panel goes, and a hidden trigger cannot take it. Let go at
 * the next focus anywhere, or after a second when nothing takes it.
 */
const returning = ref(false);
let releaseTimer: ReturnType<typeof setTimeout> | undefined;
function release(): void {
    returning.value = false;
    clearTimeout(releaseTimer);
    releaseTimer = undefined;
    if (typeof document !== 'undefined') document.removeEventListener('focusin', release, true);
}
watch(
    () => menuOpen.value || pickerOpen.value,
    (open, was) => {
        if (open) {
            release();
            return;
        }
        if (!was || typeof document === 'undefined') return;
        returning.value = true;
        document.addEventListener('focusin', release, true);
        releaseTimer = setTimeout(release, 1000);
    },
    { flush: 'sync' },
);
onBeforeUnmount(release);
const held = computed(() => menuOpen.value || pickerOpen.value || returning.value);

const rootAttrs = (): Record<string, unknown> =>
    consumerFirst({ ...attrs, class: undefined }, { onKeydown: onKeydown as Listener });
</script>

<template>
    <div
        v-bind="rootAttrs()"
        role="article"
        data-slot="chat-message"
        :data-chat-key="String(message.key)"
        :data-own="own ? '' : undefined"
        :data-state="state"
        :tabindex="tabbable ? 0 : -1"
        :aria-labelledby="nameId"
        :aria-describedby="description ? descriptionId : undefined"
        :class="
            cn(
                CHAT_MESSAGE,
                first && CHAT_MESSAGE_FIRST,
                own && CHAT_MESSAGE_OWN,
                own && first && CHAT_MESSAGE_OWN_FIRST,
                props.class,
            )
        "
    >
        <span :id="nameId" :class="CHAT_SR_ONLY">{{ name }}</span>
        <span v-if="description" :id="descriptionId" :class="CHAT_SR_ONLY">{{ description }}</span>
        <span :class="CHAT_GUTTER" aria-hidden="true">
            <Avatar
                v-if="first && message.author"
                size="md"
                decorative
                :name="message.author.name"
                :initials="message.author.initials"
                :src="message.author.src"
            />
            <time v-else-if="!system" :datetime="time?.iso" :class="CHAT_GUTTER_TIME">{{
                time?.text
            }}</time>
        </span>
        <div ref="column" data-slot="chat-message-column" class="min-w-0">
            <div v-if="first" aria-hidden="true" :class="CHAT_MESSAGE_HEAD">
                <span data-slot="chat-message-author" :class="CHAT_AUTHOR">{{ author }}</span>
                <time :datetime="time?.iso" :class="CHAT_TIME">{{ time?.text }}</time>
                <span v-if="edited && !deleted" :class="CHAT_EDITED" :title="edited.text">{{
                    labels.chatEdited
                }}</span>
            </div>
            <button
                v-if="quote"
                type="button"
                data-slot="chat-quote"
                :aria-label="formatLabel(labels.chatReplyTo, { name: quote.author })"
                :class="CHAT_QUOTE"
                @click="emit('jump', quote.key)"
            >
                <span :class="CHAT_QUOTE_AUTHOR">{{ quote.author }}</span>
                <span :class="CHAT_QUOTE_TEXT">{{ quote.text }}</span>
            </button>
            <p v-if="deleted" data-slot="chat-deleted" :class="CHAT_DELETED">
                {{ labels.chatDeleted }}
            </p>
            <slot v-else-if="slots.body" name="body" :message="message" />
            <!-- eslint-disable vue/no-v-html -- The consumer sanitises the body; this family
                 draws it as given, as CommentMessage does. -->
            <div
                v-else-if="message.html !== undefined"
                data-slot="chat-body"
                :class="cn(CHAT_BODY, message.state === 'sending' && CHAT_BODY_PENDING)"
                v-html="message.html"
            />
            <!-- eslint-enable vue/no-v-html -->
            <p
                v-else
                data-slot="chat-body"
                :class="
                    cn(CHAT_BODY, CHAT_BODY_TEXT, message.state === 'sending' && CHAT_BODY_PENDING)
                "
            >
                {{ message.text ?? ''
                }}<span v-if="!first && edited" :class="CHAT_EDITED" :title="edited.text">{{
                    ` ${labels.chatEdited}`
                }}</span>
            </p>
            <ul
                v-if="!deleted && (message.attachments?.length ?? 0) > 0"
                data-slot="chat-attachments"
                :class="CHAT_ATTACHMENTS"
            >
                <li v-for="file in message.attachments" :key="file.href">
                    <CommentAttachment
                        :name="file.name"
                        :href="file.href"
                        :size="file.size"
                        :preview-url="file.previewUrl"
                        :type="file.type"
                    />
                </li>
            </ul>
            <div v-if="reactions.length > 0" data-slot="chat-reactions" :class="CHAT_REACTIONS">
                <Chip
                    v-for="reaction in reactions"
                    :key="reaction.emoji"
                    kind="toggle"
                    :label="reaction.emoji"
                    :count="reaction.count"
                    :pressed="reaction.mine === true"
                    :aria-label="chatReactionName(reaction, labels, number)"
                    @update:pressed="react(reaction.emoji)"
                />
                <PopoverPanel v-if="picker" v-model:open="chipPickerOpen" side="top" align="start">
                    <template #trigger>
                        <Chip
                            kind="toggle"
                            label=""
                            :pressed="chipPickerOpen"
                            :aria-label="labels.chatAddReaction"
                        >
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
                                    <path d="M22 11v1a10 10 0 1 1-9-10" />
                                    <path d="M8 14s1.5 2 4 2 4-2 4-2" />
                                    <path d="M9 9h.01M15 9h.01M16 5h6M19 2v6" />
                                </svg>
                            </template>
                        </Chip>
                    </template>
                    <template #panel>
                        <slot
                            name="reaction-picker"
                            :message="message"
                            :react="
                                (emoji: string) => {
                                    react(emoji);
                                    chipPickerOpen = false;
                                }
                            "
                            :close="() => (chipPickerOpen = false)"
                        />
                    </template>
                </PopoverPanel>
            </div>
            <div
                v-if="state && showState && state !== 'failed'"
                data-slot="chat-state"
                :class="CHAT_MESSAGE_FOOT"
                aria-hidden="true"
            >
                <span :class="cn(CHAT_STATE, state === 'read' && CHAT_STATE_READ)">
                    <ClockIcon v-if="state === 'sending'" :class="CHAT_STATE_ICON" />
                    <CheckIcon v-else-if="state === 'sent'" :class="CHAT_STATE_ICON" />
                    <svg
                        v-else
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        focusable="false"
                        :class="CHAT_STATE_ICON"
                    >
                        <path d="M18 6 7 17l-5-5" />
                        <path d="m22 10-7.5 7.5L13 16" />
                    </svg>
                    {{ stateText }}
                </span>
            </div>
            <div v-if="state === 'failed'" data-slot="chat-failed" :class="CHAT_FAILED">
                <CircleAlertIcon aria-hidden="true" :class="CHAT_FAILED_ICON" />
                <span>{{ labels.chatNotSent }}</span>
                <button
                    type="button"
                    :class="CHAT_FAILED_ACTION"
                    @click="emit('resend', message.key)"
                >
                    {{ labels.chatResend }}
                </button>
                <button
                    type="button"
                    :class="CHAT_FAILED_ACTION"
                    @click="emit('discard', message.key)"
                >
                    {{ labels.chatDiscard }}
                </button>
            </div>
            <div
                v-if="!system && !deleted"
                role="toolbar"
                data-slot="chat-message-toolbar"
                :data-held="held ? '' : undefined"
                :aria-label="name"
                :class="cn(CHAT_TOOLBAR, nearTop && CHAT_TOOLBAR_INSIDE)"
            >
                <PopoverPanel v-if="picker" v-model:open="pickerOpen" side="top" align="end">
                    <template #trigger>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            :aria-label="labels.chatReact"
                            :class="CHAT_TOOLBAR_BUTTON"
                        >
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
                                <path d="M22 11v1a10 10 0 1 1-9-10" />
                                <path d="M8 14s1.5 2 4 2 4-2 4-2" />
                                <path d="M9 9h.01M15 9h.01M16 5h6M19 2v6" />
                            </svg>
                        </Button>
                    </template>
                    <template #panel>
                        <slot
                            name="reaction-picker"
                            :message="message"
                            :react="
                                (emoji: string) => {
                                    react(emoji);
                                    pickerOpen = false;
                                }
                            "
                            :close="() => (pickerOpen = false)"
                        />
                    </template>
                </PopoverPanel>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    data-testid="chat-reply"
                    :aria-label="labels.chatReply"
                    :class="CHAT_TOOLBAR_BUTTON"
                    @click="emit('reply', message.key)"
                >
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
                        <path d="M9 14 4 9l5-5" />
                        <path d="M4 9h10a6 6 0 0 1 6 6v4" />
                    </svg>
                </Button>
                <Button
                    v-if="own"
                    variant="ghost"
                    size="icon-sm"
                    data-testid="chat-edit"
                    :aria-label="labels.chatEdit"
                    :class="CHAT_TOOLBAR_BUTTON"
                    @click="emit('edit', message.key)"
                >
                    <PenLineIcon aria-hidden="true" />
                </Button>
                <MenuRoot v-model:open="menuOpen">
                    <MenuTrigger as-child>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            data-testid="chat-more"
                            :aria-label="labels.moreActions"
                            :class="CHAT_TOOLBAR_BUTTON"
                        >
                            <EllipsisIcon aria-hidden="true" />
                        </Button>
                    </MenuTrigger>
                    <MenuContent align="end">
                        <MenuItem data-testid="chat-copy-text" @select="copyText">{{
                            labels.chatCopyText
                        }}</MenuItem>
                        <MenuItem v-if="link" data-testid="chat-copy-link" @select="copyLink">{{
                            labels.chatCopyLink
                        }}</MenuItem>
                        <slot name="message-menu" :message="message" />
                        <template v-if="own">
                            <MenuSeparator />
                            <MenuItem
                                data-testid="chat-delete"
                                @select="emit('delete', message.key)"
                                >{{ labels.chatDelete }}</MenuItem
                            >
                        </template>
                    </MenuContent>
                </MenuRoot>
            </div>
        </div>
    </div>
</template>
