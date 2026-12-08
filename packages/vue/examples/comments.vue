<script setup lang="ts">
import { CommentMessage, CommentThread, type CommentNode } from '@noix-dev/brix-vue';

const comments: CommentNode[] = [
    {
        id: 1,
        author: 'Mara Quist',
        body: '<p>The rear wheel runs out of true.</p>',
        timestamp: 'Today, 9:12',
        answers: [{ id: 2, author: 'Tom Lind', body: '<p>Trued, ready for pickup.</p>' }],
    },
];
</script>

<template>
    <CommentThread :comments="comments" />
    <CommentMessage author="Ines Roos" body="<p>Brake pads ordered.</p>" />
</template>
