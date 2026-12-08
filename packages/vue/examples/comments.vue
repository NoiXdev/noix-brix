<script setup lang="ts">
import {
    Button,
    CommentMessage,
    CommentThread,
    isBlankBody,
    type CommentNode,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';

const comments = ref<CommentNode[]>([
    {
        id: 1,
        author: 'Mara Quist',
        body: '<p>The rear wheel runs out of true.</p>',
        timestamp: 'Today, 9:12',
        answers: [{ id: 2, author: 'Tom Lind', body: '<p>Trued, ready for pickup.</p>' }],
    },
]);
// The draft as an editor reports it: `<p></p>` is what an untouched one holds.
const draft = ref('<p>Brake pads ordered.</p>');

function post(): void {
    if (isBlankBody(draft.value)) return;
    comments.value.push({ id: comments.value.length + 1, author: 'Ines Roos', body: draft.value });
    draft.value = '<p></p>';
}
</script>

<template>
    <CommentThread :comments="comments" />
    <CommentMessage v-if="!isBlankBody(draft)" author="Ines Roos" :body="draft" />
    <Button :disabled="isBlankBody(draft)" @click="post">Post note</Button>
</template>
