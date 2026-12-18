<script setup lang="ts">
import { ref } from 'vue';
import { NavSidebar, TreeNav, TreeNavSection, type TreeNavRow } from '@noix-dev/brix-vue';

const rows: TreeNavRow[] = [
    { key: 'inbox', label: 'Inbox', to: '/mail/inbox', count: 3, strong: true },
    { key: 'drafts', label: 'Drafts', to: '/mail/drafts' },
    { key: 'sent', label: 'Sent', to: '/mail/sent' },
    { key: 'suppliers', label: 'Suppliers', to: '/mail/suppliers' },
    { key: 'tyres', parentKey: 'suppliers', label: 'Tyres', to: '/mail/tyres', count: 2 },
    { key: 'bench', label: 'Bench notes', to: '/mail/bench' },
];
const open = ref<string[]>([]);
</script>

<template>
    <NavSidebar aria-label="Mail">
        <TreeNavSection title="Front desk">
            <TreeNav v-model:open="open" :rows="rows" current="inbox" />
        </TreeNavSection>
    </NavSidebar>
</template>
