<script setup lang="ts">
import { Badge } from '@noix-dev/brix-vue';
</script>

<template>
    <FamilyPage family="badge" title="Badge">
        <Badge size="md" :bold="false">Same as its default</Badge>
        <Badge tone="loud" :count="5">Not the default</Badge>
        <Badge :round="isRound">Bound to something unknowable</Badge>
        <Badge :muted="false">An absent boolean is false</Badge>
        <Badge limit="10">A numeric default, set as text</Badge>
    </FamilyPage>
</template>
