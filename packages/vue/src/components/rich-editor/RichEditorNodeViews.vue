<script setup lang="ts">
import type { Editor } from '@tiptap/vue-3';
import { computed, onBeforeUnmount, shallowRef } from 'vue';
import { type NodeViewEntry, nodeViewsOf, type RichEditorNode } from './nodeViews';

/**
 * The consumer's own nodes, each drawn by its component through a `Teleport` into the element the
 * library placed in the text (`nodeViews.ts`). Private to the family: rendered by `RichEditor`, so
 * that a component reads the plugins and injections around the editor.
 */
const props = defineProps<{ editor: Editor; editable: boolean }>();

const list = nodeViewsOf(props.editor);
const entries = shallowRef(list.entries());
onBeforeUnmount(
    list.subscribe(() => {
        entries.value = list.entries();
    }),
);

// One object per entry and `editable`, so a node nothing happened to is not drawn again.
let handed = new WeakMap<NodeViewEntry, RichEditorNode>();
let handedEditable = props.editable;
const drawn = computed(() => {
    if (handedEditable !== props.editable) {
        handed = new WeakMap();
        handedEditable = props.editable;
    }
    return entries.value.map((entry) => {
        const node = handed.get(entry) ?? { ...entry.node, editable: props.editable };
        handed.set(entry, node);
        return { ...entry, node };
    });
});
</script>

<template>
    <Teleport v-for="entry in drawn" :key="entry.key" :to="entry.dom">
        <component :is="entry.component" :node="entry.node" />
    </Teleport>
</template>
