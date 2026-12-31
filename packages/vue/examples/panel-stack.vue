<script setup lang="ts">
import { Button, FormField, PanelStack, Textarea, type PanelStackPanel } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const customers = ['Ida Brandt', 'Otto Lind'];
const notes = ref<PanelStackPanel[]>([]);

function write(name: string): void {
    const others = notes.value.filter((note) => note.id !== name);
    notes.value = [...others, { id: name, title: `Note to ${name}` }];
}
// Ask here first when the note has a draft.
function close(id: string): void {
    notes.value = notes.value.filter((note) => note.id !== id);
}
</script>

<template>
    <Button v-for="name in customers" :key="name" @click="write(name)">Write to {{ name }}</Button>
    <PanelStack :panels="notes" @close="close">
        <template #panel="{ panel }">
            <FormField v-slot="{ attrs }" label="Message">
                <Textarea v-bind="attrs" :default-value="`Dear ${panel.id},`" />
            </FormField>
        </template>
    </PanelStack>
</template>
