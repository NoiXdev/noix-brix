<script setup lang="ts">
import { ref } from 'vue';
import { MessageBody, MessageHeader, type MessageAction } from '@noix-dev/brix-vue';

const actions: MessageAction[] = [
    { key: 'reply', label: 'Reply' },
    { key: 'forward', label: 'Forward' },
    { key: 'archive', label: 'Archive' },
];
const html =
    '<p>On the first climb the chain jumped twice.</p><img src="https://spokeworks.example/chain.jpg" alt="The chain">';
const remote = ref(false);
const pressed = ref('');
</script>

<template>
    <article>
        <MessageHeader
            subject="Gravel bike: chain still skipping"
            :from="{ name: 'Mara Linden', address: 'mara@spokeworks.example' }"
            :to="[{ name: 'Bench desk', address: 'bench@spokeworks.example' }]"
            date="2026-12-18T08:42:00Z"
            :actions="actions"
            @action="(key) => (pressed = key)"
        />
        <MessageBody
            :html="html"
            subject="Gravel bike: chain still skipping"
            :remote-content="remote"
            @show-remote="remote = true"
        />
    </article>
</template>
