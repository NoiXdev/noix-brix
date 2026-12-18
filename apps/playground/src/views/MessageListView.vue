<script setup lang="ts">
import {
    Button,
    Chip,
    Dropdown,
    FrameListDetail,
    MessageList,
    MessageListHead,
    type DropdownItem,
    type MessageListItem,
    type SelectionKey,
} from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { MESSAGES_NOW, olderMessages, workshopMessages } from '../fixtures/messages';

/**
 * The approved page of stage 11 (`docs/design/stage-11-message-list.html`): the rows in every
 * state, the head and the selection bar with a caller's actions, the end that loads more, the
 * loading, empty and failed states, and the list in a list–detail frame with its head drawn
 * apart. Every date is read against one fixed present, so the page never drifts. The densities
 * and the touch size are the playground's appearance switches.
 */
const now = MESSAGES_NOW;
const log = ref('nothing yet');

// Every row state at once: the second row active, the fourth and fifth checked.
const stateActive = ref<SelectionKey | null>('m2');
const stateSelected = ref<SelectionKey[]>(['m4', 'm5']);

// The head and the bar: a caller's filter chip, a count and a sort.
const unreadOnly = ref(false);
const headSelected = ref<SelectionKey[]>(['m1', 'm3', 'm6']);
const headActive = ref<SelectionKey | null>(null);
const headMessages = computed(() =>
    unreadOnly.value ? workshopMessages.filter((m) => m.unread) : workshopMessages,
);

function act(action: string, keys: SelectionKey[]): void {
    log.value = `${action} ${keys.length}`;
}
const moreActions = (keys: SelectionKey[]): DropdownItem[] => [
    { kind: 'action', label: 'Mark as read', handler: () => act('read', keys) },
    { kind: 'action', label: 'Move to Done', handler: () => act('move', keys) },
    { kind: 'action', label: 'Delete', handler: () => act('delete', keys) },
];

// The end: a folder of 64, loaded eight at a time, the third page failing once.
const PAGE = 8;
const TOTAL = 64;
const paged = ref<MessageListItem[]>([...workshopMessages]);
const pagedBusy = ref(false);
const pagedFailed = ref(false);
let failedOnce = false;
function loadMore(): void {
    if (pagedBusy.value) return;
    pagedFailed.value = false;
    pagedBusy.value = true;
    setTimeout(() => {
        pagedBusy.value = false;
        const page = paged.value.length / PAGE - 1;
        if (page === 1 && !failedOnce) {
            failedOnce = true;
            pagedFailed.value = true;
            return;
        }
        paged.value = [...paged.value, ...olderMessages(page, PAGE)];
    }, 600);
}

// The frame: the list beside the message a reader chose.
const frameActive = ref<SelectionKey | null>('m1');
const frameSelected = ref<SelectionKey[]>([]);
const chosen = computed(
    () => workshopMessages.find((message) => message.key === frameActive.value) ?? null,
);
</script>

<template>
    <FamilyPage
        family="message-list"
        crumb="Data · Message list"
        title="Message list"
        lead="A dense list of messages: sender, subject, a preview and a date on each row, with
              markers for unread, flagged, attachments, answered or forwarded and a thread count.
              One row is active, the one a reader beside it shows; several can be checked for a
              bulk action, which a bar in place of the head offers. The end loads more. The
              density and the touch size are the playground's appearance switches."
    >
        <template #variants>
            <DemoBlock
                title="Every row state"
                note="Unread rows carry the dot, the bold sender and subject and a date in the full
                      ink. The second row is active (opaque muted and the bar), the fourth and fifth
                      are checked (the row wash and a ticked box). Arrows move the active row,
                      Space checks it, Shift extends, Ctrl or Cmd+A checks every loaded row."
            >
                <div
                    data-testid="states-frame"
                    class="ring-foreground/10 h-[480px] max-w-2xl overflow-hidden rounded-xl ring-1"
                >
                    <MessageList
                        v-model:active="stateActive"
                        v-model:selected="stateSelected"
                        class="h-full"
                        label="Workshop"
                        :messages="workshopMessages"
                        :now="now"
                        :total="workshopMessages.length"
                        @open="(key) => (log = `open ${key}`)"
                    />
                </div>
                <p class="text-muted-foreground mt-2 text-xs" data-testid="message-log">
                    Last action: {{ log }}
                </p>
            </DemoBlock>

            <DemoBlock
                title="Two lines, with faces"
                note="The preview follows the subject behind a dash. Faces are opt-in; every row
                      then draws one, so the senders stay aligned."
            >
                <div class="ring-foreground/10 h-80 max-w-2xl overflow-hidden rounded-xl ring-1">
                    <MessageList
                        class="h-full"
                        label="Workshop, two lines"
                        :messages="workshopMessages"
                        :lines="2"
                        faces
                        :now="now"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Narrow"
                note="Under 400px of the list's own width the preview wraps to two lines and the
                      caller folds its bulk actions into icons and a menu."
            >
                <div
                    data-testid="narrow-frame"
                    class="ring-foreground/10 h-96 w-[360px] overflow-hidden rounded-xl ring-1"
                >
                    <MessageList
                        v-model:selected="headSelected"
                        class="h-full"
                        label="Workshop, narrow"
                        :messages="workshopMessages"
                        :now="now"
                    >
                        <template #selection-actions="{ selected, narrow }">
                            <template v-if="narrow">
                                <Button
                                    variant="outline"
                                    size="icon-sm"
                                    aria-label="Delete"
                                    @click="act('delete', selected)"
                                    ><svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="2"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        aria-hidden="true"
                                    >
                                        <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></svg
                                ></Button>
                                <Dropdown label="More actions" :items="moreActions(selected)" />
                            </template>
                            <template v-else>
                                <Button variant="outline" size="sm">Archive</Button>
                            </template>
                        </template>
                    </MessageList>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="The head and the selection bar"
                note="The caller's head (a filter chip, a count and a sort) gives way to the bar
                      while rows are checked: the count, the caller's actions and a button that
                      clears. Delete is an outline button here, never the destructive variant."
            >
                <div class="ring-foreground/10 h-96 max-w-2xl overflow-hidden rounded-xl ring-1">
                    <MessageList
                        v-model:active="headActive"
                        v-model:selected="headSelected"
                        class="h-full"
                        label="Workshop with a head"
                        :messages="headMessages"
                        :now="now"
                    >
                        <template #head>
                            <Chip v-model:pressed="unreadOnly" label="Unread only" kind="toggle" />
                            <span class="text-muted-foreground text-[12.5px]"
                                >{{ headMessages.length }} messages</span
                            >
                            <span class="text-muted-foreground ms-auto text-[12.5px]"
                                >Newest first</span
                            >
                        </template>
                        <template #selection-actions="{ selected, narrow }">
                            <template v-if="!narrow">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    @click="act('archive', selected)"
                                    >Archive</Button
                                >
                                <Button variant="outline" size="sm" @click="act('delete', selected)"
                                    >Delete</Button
                                >
                            </template>
                            <Dropdown v-else label="More actions" :items="moreActions(selected)" />
                        </template>
                        <template #selection-note>
                            Every loaded message is checked; the folder holds more.
                        </template>
                    </MessageList>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Load more"
                note="Eight at a time out of 64. The third page fails once: the end says so and
                      offers Try again. Appending rows moves nothing."
            >
                <div
                    data-testid="paged-frame"
                    class="ring-foreground/10 h-96 max-w-2xl overflow-hidden rounded-xl ring-1"
                >
                    <MessageList
                        class="h-full"
                        label="Workshop archive"
                        :messages="paged"
                        :now="now"
                        :total="TOTAL"
                        :page-size="PAGE"
                        :has-more="paged.length < TOTAL"
                        :loading-more="pagedBusy"
                        :load-more-error="pagedFailed"
                        @load-more="loadMore"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="First load, empty and failed"
                note="Skeleton rows while the first page loads, the empty state, and the failed
                      state with Try again."
            >
                <div class="grid max-w-4xl gap-3 md:grid-cols-3">
                    <div class="ring-foreground/10 h-64 overflow-hidden rounded-xl ring-1">
                        <MessageList class="h-full" label="Loading" :messages="[]" loading />
                    </div>
                    <div class="ring-foreground/10 h-64 overflow-hidden rounded-xl ring-1">
                        <MessageList
                            class="h-full"
                            label="Empty"
                            :messages="[]"
                            empty-text="New messages from customers land here."
                        />
                    </div>
                    <div class="ring-foreground/10 h-64 overflow-hidden rounded-xl ring-1">
                        <MessageList
                            class="h-full"
                            label="Failed"
                            :messages="[]"
                            error="The folder could not be read."
                            @retry="log = 'retry'"
                        />
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="In a list and detail frame"
                note="The list draws no head of its own (external-head); the page puts
                      MessageListHead in the frame's list head, with the same messages and
                      selection."
            >
                <div class="ring-foreground/10 h-[480px] overflow-hidden rounded-xl ring-1">
                    <FrameListDetail
                        :open="chosen !== null"
                        list-label="Workshop"
                        :detail-label="chosen?.subject"
                        back-label="Workshop"
                        @back="frameActive = null"
                    >
                        <template #list-head>
                            <MessageListHead
                                v-model:selected="frameSelected"
                                class="min-w-0 flex-1 border-b-0"
                                :messages="workshopMessages"
                            >
                                <template #head>
                                    <span class="text-[12.5px] font-semibold">Workshop</span>
                                </template>
                            </MessageListHead>
                        </template>
                        <template #list>
                            <MessageList
                                v-model:active="frameActive"
                                v-model:selected="frameSelected"
                                class="h-full"
                                label="Workshop"
                                external-head
                                :messages="workshopMessages"
                                :now="now"
                            />
                        </template>
                        <template #detail-head>
                            <h2 class="font-heading min-w-0 truncate text-sm font-bold">
                                {{ chosen?.subject }}
                            </h2>
                        </template>
                        <template #detail>
                            <p v-if="chosen" class="max-w-[70ch] text-sm">
                                <strong>{{ chosen.sender }}</strong> wrote: {{ chosen.preview }}
                            </p>
                        </template>
                    </FrameListDetail>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;MessageList
    v-model:active="active"
    v-model:selected="selected"
    label="Workshop"
    :messages="messages"
    :total="total"
    :has-more="messages.length &lt; total"
    :loading-more="busy"
    @load-more="loadMore"
    @open="openMessage"
/&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
