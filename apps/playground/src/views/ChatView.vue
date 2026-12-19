<script setup lang="ts">
import {
    ChatStream,
    ConversationList,
    FrameListDetail,
    MenuItem,
    type ChatKey,
    type ChatMessageItem,
    type ChatQuote,
} from '@noix-dev/brix-vue';
import { ChatComposer } from '@noix-dev/brix-vue/chat-composer';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import {
    CHAT_ME,
    CHAT_NOW,
    chatConversations,
    chatMessages,
    chatStateMessages,
    olderChatMessages,
} from '../fixtures/chat';

/**
 * The approved page of stage 13 (`docs/design/stage-13-chat.html`): the list and the stream in a
 * list–detail frame, the stream's states, older messages that load and fail once, arrivals while
 * scrolled up, the list's states, and the composer, which is behind its own door, under the
 * stream and in its own states. Every day and time is read against one fixed present.
 */
const now = CHAT_NOW;
const me = CHAT_ME;
const log = ref('nothing yet');

// The frame: the list beside the conversation a reader opened.
const active = ref<ChatKey | null>('team');
const opened = ref<ChatKey | null>('team');
const query = ref('');
const shown = computed(() => {
    const term = query.value.trim().toLowerCase();
    return term === ''
        ? chatConversations
        : chatConversations.filter((c) => c.name.toLowerCase().includes(term));
});
const conversation = computed(() => chatConversations.find((c) => c.key === opened.value) ?? null);
const messages = ref<ChatMessageItem[]>([...chatMessages]);
function react(key: ChatKey, emoji: string): void {
    messages.value = messages.value.map((message) => {
        if (message.key !== key) return message;
        const reactions = [...(message.reactions ?? [])];
        const at = reactions.findIndex((reaction) => reaction.emoji === emoji);
        if (at < 0) return message;
        const one = reactions[at]!;
        const count = one.count + (one.mine ? -1 : 1);
        if (count === 0) reactions.splice(at, 1);
        else reactions[at] = { ...one, count, mine: !one.mine };
        return { ...message, reactions };
    });
    log.value = `react ${String(key)} ${emoji}`;
}

// Arrivals: a button that adds a message from someone else, as if it came in.
let arrived = 0;
function arrive(): void {
    arrived += 1;
    messages.value = [
        ...messages.value,
        {
            key: `in-${arrived}`,
            author: { id: 'pavel', name: 'Pavel Idris' },
            date: new Date(Date.parse(now) - 60_000 + arrived * 1000).toISOString(),
            text: `Arrival ${arrived}: the next bike is on the stand.`,
        },
    ];
}

// The composer under the stream: a reply, an edit of the reader's own message, and a send.
const NORA = { id: me, name: 'Nora Albers' };
const draft = ref('');
const replyTo = ref<ChatQuote | null>(null);
const editing = ref<ChatMessageItem | null>(null);
const mentions = {
    items: async (query: string) =>
        ['Jonas Brecht', 'Ingrid Sorokin', 'Pavel Idris', 'Mara Linden']
            .filter((name) => name.toLowerCase().includes(query.toLowerCase()))
            .map((label) => ({ id: label.toLowerCase().replace(' ', '-'), label })),
};
function startReply(key: ChatKey): void {
    const message = messages.value.find((m) => m.key === key);
    if (message === undefined) return;
    editing.value = null;
    replyTo.value = {
        key,
        author: message.author?.name ?? '',
        text: message.text ?? '',
    };
    log.value = `reply ${String(key)}`;
}
function startEdit(key: ChatKey): void {
    replyTo.value = null;
    editing.value = messages.value.find((m) => m.key === key) ?? null;
    log.value = `edit ${String(key)}`;
}
function editLast(): void {
    const mine = messages.value.filter((m) => m.author?.id === me && !m.deleted);
    const last = mine.at(-1);
    if (last !== undefined) startEdit(last.key);
}
function cancelComposer(): void {
    replyTo.value = null;
    editing.value = null;
    draft.value = '';
    log.value = 'cancel';
}
let sent = 0;
function submit(payload: { body: string; replyTo?: ChatKey; editing?: ChatKey }): void {
    const text = payload.body
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    if (payload.editing !== undefined) {
        messages.value = messages.value.map((m) =>
            m.key === payload.editing ? { ...m, html: payload.body, text, edited: now } : m,
        );
    } else {
        sent += 1;
        const quoted = replyTo.value;
        messages.value = [
            ...messages.value,
            {
                key: `mine-${sent}`,
                author: NORA,
                date: new Date(Date.parse(now) + sent * 1000).toISOString(),
                html: payload.body,
                text,
                state: 'sent',
                ...(quoted ? { replyTo: quoted } : {}),
            },
        ];
    }
    log.value = payload.editing !== undefined ? `save ${String(payload.editing)}` : 'send';
    replyTo.value = null;
    editing.value = null;
    draft.value = '';
}
const overDraft = ref('<p>The rear hub needs new bearings, and the chain is worn past 0.75.</p>');

// Older messages: six at a time, the second page failing once.
const PAGE = 6;
const older = ref<ChatMessageItem[]>(chatStateMessages.slice(0, 2));
const olderPage = ref(0);
const olderBusy = ref(false);
const olderFailed = ref(false);
let failedOnce = false;
function loadOlder(): void {
    if (olderBusy.value) return;
    olderFailed.value = false;
    olderBusy.value = true;
    setTimeout(() => {
        olderBusy.value = false;
        if (olderPage.value === 1 && !failedOnce) {
            failedOnce = true;
            olderFailed.value = true;
            return;
        }
        older.value = [...olderChatMessages(olderPage.value, PAGE), ...older.value];
        olderPage.value += 1;
    }, 600);
}
</script>

<template>
    <FamilyPage
        family="chat"
        crumb="Application · Chat"
        title="Chat"
        lead="Conversations between people: a list of them, and the messages of one as rows with
              the face and the name once per group, never bubbles. The stream follows new messages
              only at the bottom, keeps its place when older ones load, and says what arrived in a
              status of its own. The composer, behind its own door, sends on Enter."
    >
        <template #variants>
            <DemoBlock
                title="The conversation list"
                note="The pinned room above the rest; unread is weight, ink and a count, a mention
                      is the @ pill, a muted conversation's count is outlined, a direct row names
                      its person's presence. Arrows move the active row, Enter opens it, a letter
                      jumps by name."
            >
                <div
                    data-testid="list-frame"
                    class="ring-foreground/10 h-[440px] max-w-sm overflow-hidden rounded-xl ring-1"
                >
                    <ConversationList
                        class="h-full"
                        label="Chats, every row"
                        :conversations="chatConversations"
                        :now="now"
                        @open="(key) => (log = `open ${String(key)}`)"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="A message in every state"
                note="Delivered, deleted, a file, sending and failed with Try again and Delete.
                      Only the latest own message and any still sending or failed draw a state."
            >
                <div
                    class="ring-foreground/10 h-[440px] max-w-2xl overflow-hidden rounded-xl ring-1"
                >
                    <ChatStream
                        class="h-full"
                        label="Messages with Mara Linden"
                        :messages="chatStateMessages"
                        :me="me"
                        :now="now"
                        @resend="(key) => (log = `resend ${String(key)}`)"
                        @discard="(key) => (log = `discard ${String(key)}`)"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Older messages"
                note="Six at a time. The second page fails once: the top says so and offers Try
                      again. The first message in view stays where it was."
            >
                <div
                    data-testid="older-frame"
                    class="ring-foreground/10 h-80 max-w-2xl overflow-hidden rounded-xl ring-1"
                >
                    <ChatStream
                        class="h-full"
                        label="Older messages"
                        :messages="older"
                        :me="me"
                        :now="now"
                        :has-older="olderPage < 3"
                        :loading-older="olderBusy"
                        :older-error="olderFailed"
                        @load-older="loadOlder"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="The composer's states"
                note="Over its limit the box takes the invalid edge and Send is off; with a reason
                      the editor stays a tab stop, read-only, and the reason is printed under it;
                      disabled fades the box whole."
            >
                <div class="grid max-w-2xl gap-4">
                    <ChatComposer
                        v-model="overDraft"
                        data-testid="composer-over"
                        label="Message Mara Linden"
                        :limit="40"
                    />
                    <ChatComposer
                        data-testid="composer-reason"
                        model-value=""
                        label="Message Old stock room"
                        disabled-reason="You left this room. Ask Jonas to add you again."
                    />
                    <ChatComposer
                        data-testid="composer-disabled"
                        model-value=""
                        label="Message Workshop team"
                        disabled
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="First load, empty and failed"
                note="Skeleton messages and rows while the first page loads, the start of a
                      conversation, and the failed states with Try again."
            >
                <div class="grid max-w-4xl gap-3 md:grid-cols-3">
                    <div class="ring-foreground/10 h-64 overflow-hidden rounded-xl ring-1">
                        <ChatStream class="h-full" label="Loading" :messages="[]" loading />
                    </div>
                    <div class="ring-foreground/10 h-64 overflow-hidden rounded-xl ring-1">
                        <ChatStream class="h-full" label="New conversation" :messages="[]" />
                    </div>
                    <div class="ring-foreground/10 h-64 overflow-hidden rounded-xl ring-1">
                        <ChatStream
                            class="h-full"
                            label="Failed"
                            :messages="[]"
                            error="The conversation could not be read."
                            @retry="log = 'retry'"
                        />
                    </div>
                    <div class="ring-foreground/10 h-64 overflow-hidden rounded-xl ring-1">
                        <ConversationList
                            class="h-full"
                            label="Loading"
                            :conversations="[]"
                            loading
                        />
                    </div>
                    <div class="ring-foreground/10 h-64 overflow-hidden rounded-xl ring-1">
                        <ConversationList class="h-full" label="Empty" :conversations="[]" />
                    </div>
                    <div class="ring-foreground/10 h-64 overflow-hidden rounded-xl ring-1">
                        <ConversationList
                            class="h-full"
                            label="Failed"
                            :conversations="[]"
                            error="The conversations could not be read."
                            @retry="log = 'retry list'"
                        />
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="In a list and detail frame"
                note="The pinned room above the rest; unread is weight, ink and a count, a mention
                      is the @ pill, a muted conversation's count is outlined. The stream's own
                      messages carry the primary edge, and only the latest one its state. Arrows
                      move between messages, Enter goes into one, Escape comes back."
            >
                <div
                    data-testid="chat-frame"
                    class="ring-foreground/10 h-[560px] overflow-hidden rounded-xl ring-1"
                >
                    <FrameListDetail
                        :open="conversation !== null"
                        list-label="Chats"
                        :detail-label="conversation?.name"
                        back-label="Chats"
                        @back="opened = null"
                    >
                        <template #list>
                            <ConversationList
                                v-model:active="active"
                                v-model:query="query"
                                class="h-full"
                                label="Chats"
                                :conversations="shown"
                                :now="now"
                                @open="(key) => (opened = key)"
                            />
                        </template>
                        <template #detail-head>
                            <h2 class="font-heading min-w-0 truncate text-sm font-bold">
                                {{ conversation?.name }}
                            </h2>
                        </template>
                        <template #detail>
                            <div class="flex h-full flex-col">
                                <ChatStream
                                    class="min-h-0 flex-1"
                                    :label="`Messages in ${conversation?.name ?? ''}`"
                                    :messages="messages"
                                    :me="me"
                                    last-seen="c6"
                                    :typing="['Ingrid Sorokin']"
                                    :now="now"
                                    @react="react"
                                    @reply="startReply"
                                    @edit="startEdit"
                                    @delete="(key) => (log = `delete ${String(key)}`)"
                                    @jump="(key) => (log = `jump ${String(key)}`)"
                                >
                                    <template #message-menu="{ message }">
                                        <MenuItem @select="log = `pin ${String(message.key)}`"
                                            >Pin message</MenuItem
                                        >
                                    </template>
                                </ChatStream>
                                <ChatComposer
                                    v-model="draft"
                                    data-testid="frame-composer"
                                    class="p-3"
                                    :label="`Message ${conversation?.name ?? ''}`"
                                    :mentions="mentions"
                                    :reply-to="replyTo"
                                    :editing="editing"
                                    @submit="submit"
                                    @cancel="cancelComposer"
                                    @edit-last="editLast"
                                    @attach="log = 'attach'"
                                />
                            </div>
                        </template>
                    </FrameListDetail>
                </div>
                <div class="mt-2 flex items-center gap-3 text-xs">
                    <button
                        type="button"
                        data-testid="arrive"
                        class="ring-foreground/10 rounded-md px-2 py-1 ring-1"
                        @click="arrive"
                    >
                        A message arrives
                    </button>
                    <p class="text-muted-foreground" data-testid="chat-log">
                        Last action: {{ log }}
                    </p>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;ConversationList v-model:active="active" label="Chats" :conversations="conversations" @open="open" /&gt;
&lt;ChatStream
    label="Messages in Workshop team"
    :messages="messages"
    :me="me"
    :has-older="hasOlder"
    @load-older="loadOlder"
    @seen="markSeen"
/&gt;
&lt;!-- import { ChatComposer } from '@noix-dev/brix-vue/chat-composer' --&gt;
&lt;ChatComposer v-model="draft" label="Message Workshop team" :reply-to="replyTo" @submit="send" /&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
