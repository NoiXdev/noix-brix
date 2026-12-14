<script setup lang="ts">
import { formatLabel, RICH_EDITOR_LABELS } from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, shallowRef, watch } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { usePortalBinding } from '../../lib/portalTarget';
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
 * teleported to the body (or the application's portal target) and handed to it once drawn. It is 256px wide whatever its rows hold, and
 * its rows scroll inside 16rem, keeping the active one in view. Over a modal `Dialog` it takes the
 * pointer back (`pointer-events-auto`: the dialog takes it off the body), at the menu's layer, and
 * marks itself as a layer of the overlay engine's (`data-dismissable-layer`): one drawn after the
 * dialog's own counts as inside it, so a press on a row does not dismiss the dialog around the
 * editor. The engine reads the attribute only; the list joins none of its stacks.
 *
 * While a newer query is answered the rows are the older one's: the list says it is busy
 * (`aria-busy`), and neither a key nor a press inserts one of them.
 *
 * The count is announced through `announce`, once when the list opens and again when its count
 * changes, never per row.
 */

const props = defineProps<{
    bridge: MentionBridge;
    /** Says a line through the family's polite region. */
    announce: (text: string) => void;
}>();

const labels = useFamilyLabels(RICH_EDITOR_LABELS);
// The application's portal target, where one is provided; `body` otherwise.
const portal = usePortalBinding();
const state = shallowRef<MentionListState>(props.bridge.state());
const unsubscribe = props.bridge.subscribe(() => {
    state.value = props.bridge.state();
});
onBeforeUnmount(() => {
    unsubscribe();
    props.bridge.setListElement(null);
});

const count = computed(() => (state.value.open ? state.value.items.length : 0));

// The active row stays in view as the arrows walk past the scrolled edge.
watch(
    () => [state.value.open, state.value.active] as const,
    async ([open, active]) => {
        if (!open) return;
        await nextTick();
        document
            .getElementById(optionId(props.bridge.listId, active))
            ?.scrollIntoView?.({ block: 'nearest' });
    },
);
watch(count, (next) => {
    if (next > 0) props.announce(formatLabel(labels.value.editorMentionCount, { count: next }));
});

/** The panel's element, handed to the plugin's positioning while it is drawn. */
function place(element: unknown): void {
    props.bridge.setListElement(element instanceof HTMLElement ? element : null);
}
</script>

<template>
    <Teleport :to="portal.to ?? 'body'" :disabled="portal.disabled" :defer="portal.defer">
        <div
            v-if="state.open"
            :ref="place"
            data-slot="rich-editor-mention-list"
            data-dismissable-layer
            :class="cn(menuPanelClass, 'pointer-events-auto absolute top-0 left-0 w-64 min-w-0')"
        >
            <div
                :id="props.bridge.listId"
                role="listbox"
                :aria-label="labels.editorMentionList"
                :aria-busy="state.busy ? 'true' : undefined"
                class="max-h-64 overflow-y-auto"
            >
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
