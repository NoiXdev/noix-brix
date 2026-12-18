<script setup lang="ts">
import { ref } from 'vue';
import { MessageList, type MessageListItem } from '@noix-dev/brix-vue';

const messages: MessageListItem[] = [
    {
        key: 'm1',
        sender: 'Mara Linden',
        subject: 'Gravel bike: chain still skipping',
        preview: 'On the first climb the chain jumped twice.',
        date: '2026-12-18T08:42:00Z',
        unread: true,
    },
    {
        key: 'm2',
        sender: 'Hannah Voss',
        subject: 'Cargo bike collection on Tuesday',
        date: '2026-12-17T12:00:00Z',
    },
    {
        key: 'm3',
        sender: 'Lena Hartwig',
        subject: 'Tandem wheel build',
        date: '2026-11-30T09:15:00Z',
    },
];
const active = ref<string | number | null>(null);
const selected = ref<(string | number)[]>([]);
const opened = ref<string | number | null>(null);
</script>

<template>
    <MessageList
        v-model:active="active"
        v-model:selected="selected"
        label="Workshop"
        :messages="messages"
        @open="(key) => (opened = key)"
    />
</template>
