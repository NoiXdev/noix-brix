<script setup lang="ts">
import { formatLabel } from '@noix-dev/brix-core';
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { menuItemHintClass, menuPanelClass, menuRowClass } from '../menu/menuClasses';
import { RecordAvatar } from '../record-avatar';
import { initialsOf, type MentionBridge, type MentionListState, optionId } from './presets';

/**
 * The rich editor's mention list, private to the family: the menu panel under the caret while a
 * mention is typed, rows in the menu row's shape with a 22px avatar and a second line, and a hint
 * footer.
 *
 * **FOCUS NEVER COMES HERE.** The text keeps it, and names the highlighted option through
 * `aria-activedescendant` (the combobox pattern on a textbox, which the editor's own attributes
 * carry). So a highlighted row is marked with `data-highlighted` by the bridge rather than by a
 * menu engine, and takes the menu row's inset ring from that attribute. A press keeps the focus
 * in the text (`mousedown` is cancelled) and inserts the row; moving the pointer highlights it.
 *
 * The suggestion plugin places the panel at the caret's rectangle (Floating UI), so the panel is
 * teleported to the body and handed to it once drawn.
 *
 * The count is announced through `announce`, once when the list opens and again when its count
 * changes, never per row.
 */

const props = defineProps<{
    bridge: MentionBridge;
    /** Says a line through the family's polite region. */
    announce: (text: string) => void;
}>();

const labels = useUiLabels();
const state = shallowRef<MentionListState>(props.bridge.state());
const unsubscribe = props.bridge.subscribe(() => {
    state.value = props.bridge.state();
});
onBeforeUnmount(() => {
    unsubscribe();
    props.bridge.setListElement(null);
});

const count = computed(() => (state.value.open ? state.value.items.length : 0));
watch(count, (next) => {
    if (next > 0) props.announce(formatLabel(labels.value.editorMentionCount, { count: next }));
});

/** The panel's element, handed to the plugin's positioning while it is drawn. */
function place(element: unknown): void {
    props.bridge.setListElement(element instanceof HTMLElement ? element : null);
}
</script>

<template>
    <Teleport to="body">
        <div
            v-if="state.open"
            :ref="place"
            data-slot="rich-editor-mention-list"
            :class="cn(menuPanelClass, 'absolute top-0 left-0 w-64 min-w-0')"
        >
            <div :id="props.bridge.listId" role="listbox" :aria-label="labels.editorMentionList">
                <div
                    v-for="(item, index) in state.items"
                    :id="optionId(props.bridge.listId, index)"
                    :key="item.id"
                    role="option"
                    :aria-selected="index === state.active ? 'true' : 'false'"
                    :data-highlighted="index === state.active ? '' : undefined"
                    :class="cn(menuRowClass, 'gap-2.5 whitespace-nowrap')"
                    @mousedown.prevent
                    @pointermove="props.bridge.highlight(index)"
                    @click="props.bridge.choose(index)"
                >
                    <RecordAvatar
                        shape="round"
                        :src="item.avatarUrl"
                        :initials="initialsOf(item.label)"
                        class="size-[22px] text-[9px]"
                    />
                    <span class="grid min-w-0 gap-px">
                        <span class="truncate">{{ item.label }}</span>
                        <small v-if="item.secondary" :class="cn(menuItemHintClass, 'truncate')">{{
                            item.secondary
                        }}</small>
                    </span>
                </div>
            </div>
            <div aria-hidden="true" class="text-muted-foreground px-2.5 pt-1.5 pb-1 text-[11px]">
                {{ labels.editorMentionHint }}
            </div>
        </div>
    </Teleport>
</template>
