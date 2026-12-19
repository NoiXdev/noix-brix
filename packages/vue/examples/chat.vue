<script setup lang="ts">
import { ref } from 'vue';
import {
    ChatStream,
    ConversationList,
    type ChatConversationItem,
    type ChatKey,
    type ChatMessageItem,
} from '@noix-dev/brix-vue';

const conversations: ChatConversationItem[] = [
    { key: 'team', name: 'Workshop team', kind: 'room', unread: 2 },
    { key: 'mara', name: 'Mara Linden', kind: 'direct' },
];
const mara = { id: 'mara', name: 'Mara Linden' };
const messages = ref<ChatMessageItem[]>([
    { key: 'm1', author: mara, date: '2026-12-18T08:30:00Z', text: 'Is the gravel bike ready?' },
    {
        key: 'm2',
        author: { id: 'me', name: 'Nora Albers' },
        date: '2026-12-18T08:32:00Z',
        text: 'Thursday at nine.',
        state: 'read',
    },
]);
const active = ref<ChatKey | null>('mara');
</script>

<template>
    <ConversationList
        v-model:active="active"
        label="Conversations"
        :conversations="conversations"
    />
    <ChatStream label="Messages with Mara Linden" :messages="messages" me="me" />
</template>
