<script setup lang="ts">
import { formatMergeField, type MergeField, RICH_EDITOR_LABELS } from '@noix-dev/brix-core';
import type { Editor } from '@tiptap/vue-3';
import { computed } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { BracesIcon, ChevronDownIcon } from '../icon';
import {
    MenuContent,
    MenuGroup,
    MenuItem,
    MenuLabel,
    MenuRoot,
    MenuSeparator,
    MenuTrigger,
    menuItemHintClass,
    menuLabelClass,
} from '../menu';
import { menuItemLayoutClass } from '../menu/menuClasses';
import { groupMergeFields } from './fieldMenu';

/**
 * The rich editor's "Field" menu, private to the family: one toolbar button, a braces glyph and the
 * word "Field", that opens the shipped `Menu`. The fields without a group come first, under no
 * heading; then each group, under its name, in the order its first field appears, with a
 * separator between them. Each row is a field's label with its `{{token}}` as a monospace hint.
 *
 * Choosing a row inserts the field's chip at the caret, over the selection, and says so. The menu
 * returns the focus to the text, caret and all, rather than to its button, as the table menu does.
 */

const props = defineProps<{
    /** The running editor, or nothing before it is built and while it is read-only. */
    editor: Editor | undefined;
    /** Whether the caret is in a code block, where no chip goes: the button is disabled there. */
    inCode: boolean;
    /** The fields, read live, less those whose token could not be read back. */
    fields: readonly MergeField[];
    /** The toolbar button's look, the family's. */
    toolClass: string;
}>();

const emit = defineEmits<{
    /** A field was chosen and its chip inserted. */
    inserted: [field: MergeField];
}>();

const labels = useFamilyLabels(RICH_EDITOR_LABELS);

const groups = computed(() => groupMergeFields(props.fields));

/** Inserts the chosen field's chip, which takes the focus back to the text. */
function choose(field: MergeField): void {
    const editor = props.editor;
    if (editor === undefined || editor.isDestroyed) return;
    editor
        .chain()
        .focus()
        .insertContent({ type: 'mergeField', attrs: { token: field.token } })
        .run();
    emit('inserted', field);
}

/** Hands the focus back to the text when the menu closes. */
function returnFocus(event: Event): void {
    event.preventDefault();
    const editor = props.editor;
    if (editor !== undefined && !editor.isDestroyed) editor.commands.focus();
}
</script>

<template>
    <MenuRoot>
        <MenuTrigger as-child>
            <Button
                type="button"
                variant="ghost"
                size="sm"
                :class="props.toolClass"
                data-testid="rich-editor-fields"
                :aria-label="labels.editorMergeField"
                :disabled="props.editor === undefined || props.inCode || groups.length === 0"
            >
                <BracesIcon />
                <span>{{ labels.editorMergeFieldButton }}</span>
                <ChevronDownIcon class="-ms-px size-3" />
            </Button>
        </MenuTrigger>
        <!-- Named by its trigger, as the table menu is: a label of its own would say it twice. -->
        <MenuContent
            align="start"
            data-testid="rich-editor-fields-menu"
            @close-auto-focus="returnFocus"
        >
            <template v-for="(group, index) in groups" :key="group.name ?? ''">
                <MenuSeparator v-if="index > 0" />
                <MenuGroup>
                    <MenuLabel v-if="group.name !== undefined" :class="menuLabelClass">{{
                        group.name
                    }}</MenuLabel>
                    <MenuItem
                        v-for="field in group.fields"
                        :key="field.token"
                        :class="menuItemLayoutClass"
                        @select="choose(field)"
                    >
                        <span>{{ field.label }}</span>
                        <span :class="cn(menuItemHintClass, 'font-mono text-[10.5px]')">{{
                            formatMergeField(field.token)
                        }}</span>
                    </MenuItem>
                </MenuGroup>
            </template>
        </MenuContent>
    </MenuRoot>
</template>
