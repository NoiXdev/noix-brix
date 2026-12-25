<script setup lang="ts">
import {
    CHAT_LABELS,
    formatLabel,
    type ChatAttachment,
    type ChatKey,
    type ChatMessageItem,
    type ChatQuote,
} from '@noix-dev/brix-core';
import { computed, nextTick, onMounted, ref, useAttrs, useId, watch } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useListened } from '../../lib/listened';
import type { ElementPassThrough } from '../../lib/passThrough';
import { Button } from '../button';
import { CommentAttachment } from '../comments';
import { isBlankBody } from '../comments/commentBody';
import { AtSignIcon, PenLineIcon, XIcon } from '../icon';
import { RichEditor, type RichEditorExposed, type RichEditorMentions } from '../rich-editor';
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

/**
 * The box a chat message is written in: `CommentComposer`'s box, a header bar while replying or
 * editing, a `RichEditor` without its toolbar (with `mentions`, the editor's own list), the
 * staged files, and a footer of the caller's `actions`, the hint, the counter and Send.
 *
 * **It ships behind its own door, `@noix-dev/brix-vue/chat-composer`**, for the comment
 * composer's reason: it renders `RichEditor`, whose tiptap packages are optional peers, and
 * `pnpm proof` fails any module of the root barrel that reaches that family (ADR 0014). The list,
 * the stream and a single message stay in the barrel.
 *
 * KEYS. Enter sends and Shift+Enter breaks the line (`enterSends`, default true; the editor's
 * `submitKey`); with `enterSends` false Enter breaks the line and only Send sends. Ctrl or Cmd+Enter
 * sends either way. Nothing is sent during an input method's composition, while the mention list
 * is open (its Enter inserts), from an empty box, over `limit`, while `busy`, `disabled` or
 * `disabledReason`, and a second time until the text changes or `busy` falls (the comment
 * composer's re-entry latch). ArrowUp in an empty box emits `edit-last`; the caller passes the
 * reader's latest editable message as `editing`, which draws the bar and fills the box. Escape
 * in the editor emits `cancel` while replying or editing (and cancels the key, so a dialog round
 * it stays open); otherwise it is left to what is around.
 *
 * DRAFT. An edit that starts fills the box with the message and keeps what was written before;
 * when `editing` goes back to `null` without a save (a cancel), that draft is given back through
 * `update:modelValue`. After a save the box is left as the caller sets it, also where `busy` falls
 * before the edit ends. A save is forgotten once the text changes during the edit or the reader
 * cancels it after `busy` has fallen, so a cancel after a save that failed gives the draft back;
 * a cancel while the save is in flight keeps it.
 *
 * FOCUS. A reply or an edit that starts moves focus into the editor; `focus()` is exposed for a
 * caller that opens a conversation. Returning focus to the message a cancelled reply came from is
 * the caller's, which knows it.
 *
 * `disabled` fades the box whole and takes the editor out of the tab order. `disabledReason`
 * (which wins over `disabled`) keeps the editor a tab stop, read-only and `aria-disabled`,
 * described by the reason, printed under the box at full strength; the half goes on the words and
 * the buttons, never on the box, so the focus ring stays whole. Below 480px of its own width the
 * hint and the mention button go and Send is its glyph, still named "Send".
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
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
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'onSubmit' | 'onCancel'>
    >(),
    {
        mentions: undefined,
        replyTo: null,
        editing: null,
        attachments: () => [],
        limit: undefined,
        enterSends: true,
        hint: true,
        busy: false,
        disabled: false,
        disabledReason: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** The message as HTML, on every edit, and the edited message's text as an edit starts. */
    'update:modelValue': [html: string];
    /** Send or Save: the body, the key being answered, and while editing the edited key. */
    submit: [payload: { body: string; replyTo?: ChatKey; editing?: ChatKey }];
    /** Escape in the editor, or the bar's cross: cancel the reply or the edit. */
    cancel: [];
    /** ArrowUp in an empty box: edit the reader's latest message. */
    'edit-last': [];
    /** The attach button, drawn while this is listened for and not editing. */
    attach: [];
    /** A staged file's remove button: the file and its place. */
    'remove-attachment': [attachment: ChatAttachment, index: number];
}>();

defineSlots<{
    /** The caller's buttons at the footer's start (an emoji button). */
    actions?: () => unknown;
}>();

const attrs = useAttrs();
const listened = useListened();
const labels = useFamilyLabels(CHAT_LABELS);
const uid = useId();
const barId = `chat-composer-${uid}-bar`;
const reasonId = `chat-composer-${uid}-reason`;
const root = ref<HTMLElement | null>(null);
const editor = ref<RichEditorExposed | null>(null);

const reason = computed(() =>
    props.disabledReason !== undefined && props.disabledReason !== ''
        ? props.disabledReason
        : undefined,
);
const off = computed(() => reason.value === undefined && props.disabled);
const readonly = computed(() => reason.value !== undefined || props.disabled);
const editingKey = computed(() => props.editing?.key);
const limitState = computed(() =>
    textLimitState(textLength(props.modelValue), props.limit ?? null),
);
const over = computed(() => limitState.value === 'over');
const empty = computed(() => isBlankBody(props.modelValue) && props.attachments.length === 0);
const canSend = computed(() => !readonly.value && !empty.value && !over.value);
const attachable = computed(() => editingKey.value === undefined && listened('onAttach'));

const contentAttributes = computed(() => {
    const described = [
        props.replyTo || props.editing ? barId : undefined,
        reason.value === undefined ? undefined : reasonId,
    ].filter(Boolean);
    return {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': props.label,
        ...(described.length > 0 ? { 'aria-describedby': described.join(' ') } : {}),
        ...(reason.value === undefined
            ? {}
            : { 'aria-disabled': 'true', 'aria-readonly': 'true', tabindex: '0' }),
        ...(over.value ? { 'aria-invalid': 'true' } : {}),
    } as Record<string, string>;
});

/** The draft an edit replaced, and the edit a save was sent for. */
let draft: string | undefined;
let saved: ChatKey | undefined;

// The re-entry latch: set when `submit` goes, cleared by an edit or by `busy` falling. A text
// change while the edit goes on (a save that failed, written again) also forgets the save, and so
// does the composer's own `cancel` once `busy` has fallen, so the draft comes back after either; an
// edit that ends in the same change keeps it. `busy` falling forgets nothing: it falls after a save
// that worked too, and the caller may end the edit in a later update.
const latched = ref(false);
function forget(): void {
    if (editingKey.value !== undefined) saved = undefined;
}
watch(
    () => props.modelValue,
    () => {
        latched.value = false;
        forget();
    },
);
watch(
    () => props.busy,
    (now, before) => {
        if (before === true && now !== true) latched.value = false;
    },
);

/**
 * Escape, the bar's cross or Cancel: the reader cancels, so a save that has come back is
 * forgotten. While `busy` the save is still in flight and may work, so it is kept.
 */
function cancel(): void {
    if (props.busy !== true) forget();
    emit('cancel');
}

function send(): void {
    if (props.busy || latched.value || !canSend.value) return;
    latched.value = true;
    saved = editingKey.value;
    emit('submit', {
        body: props.modelValue,
        ...(props.replyTo ? { replyTo: props.replyTo.key } : {}),
        ...(editingKey.value === undefined ? {} : { editing: editingKey.value }),
    });
}

function onEscape(event: KeyboardEvent): void {
    if (event.defaultPrevented || (!props.replyTo && !props.editing)) return;
    event.preventDefault();
    cancel();
}

/** ArrowUp in an empty box, with no modifier and outside a composition: `edit-last`. */
function onKeydown(event: KeyboardEvent): void {
    if (
        event.key !== 'ArrowUp' ||
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229 ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        readonly.value ||
        !isBlankBody(props.modelValue) ||
        !(event.target instanceof HTMLElement) ||
        event.target.closest('[contenteditable]')?.getAttribute('contenteditable') !== 'true'
    )
        return;
    event.preventDefault();
    emit('edit-last');
}

function escapeHtml(text: string): string {
    return text
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;');
}

/** Focuses the editor's writing area, at its end. */
function focus(): void {
    const area = root.value?.querySelector<HTMLElement>('[contenteditable]');
    const running = editor.value?.editor;
    if (running && !readonly.value) running.commands.focus('end');
    else area?.focus();
}

// An edit that starts fills the box, and keeps the draft that was there; an edit that ends
// without a save gives it back. A reply or an edit that starts takes the focus.
watch(editingKey, (key, before) => {
    if (key === undefined) {
        const back = before !== undefined && saved !== before ? draft : undefined;
        draft = undefined;
        saved = undefined;
        if (back !== undefined) emit('update:modelValue', back);
        return;
    }
    if (key === before || !props.editing) return;
    if (before === undefined) draft = props.modelValue;
    saved = undefined;
    const message = props.editing;
    emit('update:modelValue', message.html ?? `<p>${escapeHtml(message.text ?? '')}</p>`);
});
let mounted = false;
onMounted(() => (mounted = true));
watch(
    () => [props.replyTo?.key, editingKey.value] as const,
    ([reply, edit], [replyBefore, editBefore]) => {
        if (!mounted) return;
        if (
            (reply !== undefined && reply !== replyBefore) ||
            (edit !== undefined && edit !== editBefore)
        )
            void nextTick(focus);
    },
);

function mention(): void {
    editor.value?.insertText('@');
}

const rootAttrs = (): Record<string, unknown> => ({ ...attrs, class: undefined });

defineExpose({
    /** Focuses the editor's writing area. */
    focus,
});
</script>

<template>
    <div
        ref="root"
        v-bind="rootAttrs()"
        data-slot="chat-composer"
        :class="cn(CHAT_COMPOSER, props.class)"
    >
        <div
            data-slot="chat-composer-box"
            :aria-invalid="over ? 'true' : undefined"
            :class="
                cn(CHAT_COMPOSER_BOX, over && CHAT_COMPOSER_INVALID, off && CHAT_COMPOSER_DISABLED)
            "
        >
            <div
                v-if="replyTo || editing"
                :id="barId"
                data-slot="chat-composer-bar"
                :class="CHAT_COMPOSER_BAR"
            >
                <PenLineIcon v-if="editing" aria-hidden="true" :class="CHAT_COMPOSER_BAR_ICON" />
                <svg
                    v-else
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    :class="CHAT_COMPOSER_BAR_ICON"
                >
                    <path d="m9 17-5-5 5-5" />
                    <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
                </svg>
                <span :class="CHAT_COMPOSER_BAR_WORDS">
                    <span :class="CHAT_COMPOSER_BAR_TITLE">{{
                        editing
                            ? labels.chatEditing
                            : formatLabel(labels.chatReplyingTo, { name: replyTo?.author ?? '' })
                    }}</span>
                    <span :class="CHAT_COMPOSER_BAR_LINE">{{
                        editing
                            ? enterSends
                                ? labels.chatEditingHint
                                : labels.chatEditingHintModEnter
                            : replyTo?.text
                    }}</span>
                </span>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    data-testid="chat-composer-cancel"
                    :aria-label="editing ? labels.chatCancelEdit : labels.chatCancelReply"
                    @click="cancel()"
                >
                    <XIcon aria-hidden="true" />
                </Button>
            </div>
            <RichEditor
                ref="editor"
                :model-value="modelValue"
                :mentions="mentions"
                :content-attributes="contentAttributes"
                :placeholder="label"
                :readonly="readonly"
                :invalid="over"
                :submit-key="enterSends ? 'enter' : 'mod-enter'"
                :class="cn(CHAT_COMPOSER_EDITOR, reason !== undefined && CHAT_COMPOSER_FADED)"
                @update:model-value="emit('update:modelValue', $event)"
                @submit="send"
                @escape="onEscape"
                @keydown="onKeydown"
            />
            <ul
                v-if="attachments.length > 0"
                data-slot="chat-composer-attachments"
                :class="CHAT_COMPOSER_ATTACHMENTS"
            >
                <li
                    v-for="(file, index) in attachments"
                    :key="`${file.name}-${index}`"
                    :class="CHAT_COMPOSER_STAGED"
                >
                    <CommentAttachment
                        :name="file.name"
                        :href="file.href"
                        :size="file.size"
                        :preview-url="file.previewUrl"
                        :type="file.type"
                    />
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        data-testid="chat-composer-remove"
                        :aria-label="formatLabel(labels.chatRemoveAttachment, { name: file.name })"
                        :disabled="readonly"
                        @click="emit('remove-attachment', file, index)"
                    >
                        <XIcon aria-hidden="true" />
                    </Button>
                </li>
            </ul>
            <div data-slot="chat-composer-foot" :class="CHAT_COMPOSER_FOOT">
                <Button
                    v-if="attachable"
                    variant="ghost"
                    size="icon-sm"
                    data-testid="chat-composer-attach"
                    :aria-label="labels.chatAttach"
                    :disabled="readonly"
                    :class="reason !== undefined && CHAT_COMPOSER_FADED"
                    @click="emit('attach')"
                >
                    <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    >
                        <path
                            d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"
                        />
                    </svg>
                </Button>
                <Button
                    v-if="mentions"
                    variant="ghost"
                    size="icon-sm"
                    data-testid="chat-composer-mention"
                    :aria-label="labels.chatMention"
                    :disabled="readonly"
                    :class="cn(CHAT_COMPOSER_MENTION, reason !== undefined && CHAT_COMPOSER_FADED)"
                    @click="mention"
                >
                    <AtSignIcon aria-hidden="true" />
                </Button>
                <slot name="actions" />
                <span v-if="hint && enterSends && !editing" :class="CHAT_COMPOSER_HINT">{{
                    labels.chatHint
                }}</span>
                <div :class="CHAT_COMPOSER_END">
                    <TextLimitCounter :count="textLength(modelValue)" :limit="limit ?? null" />
                    <Button
                        v-if="editing"
                        variant="outline"
                        size="sm"
                        data-testid="chat-composer-cancel-edit"
                        :class="reason !== undefined && CHAT_COMPOSER_FADED"
                        @click="cancel()"
                        >{{ labels.cancel }}</Button
                    >
                    <Button
                        size="sm"
                        data-testid="chat-composer-send"
                        :disabled="!canSend"
                        :aria-busy="busy ? 'true' : undefined"
                        :class="reason !== undefined && CHAT_COMPOSER_FADED"
                        @click="send"
                    >
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            class="hidden @max-[480px]/chat-composer:block"
                        >
                            <path d="m22 2-7 20-4-9-9-4Z" />
                            <path d="M22 2 11 13" />
                        </svg>
                        <span :class="CHAT_COMPOSER_SEND_WORD">{{
                            editing ? labels.chatSave : labels.chatSend
                        }}</span>
                    </Button>
                </div>
            </div>
        </div>
        <p
            v-if="reason !== undefined"
            :id="reasonId"
            data-slot="chat-composer-reason"
            :class="CHAT_COMPOSER_REASON"
        >
            {{ reason }}
        </p>
    </div>
</template>
