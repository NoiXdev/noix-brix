<script setup lang="ts">
import type { Editor } from '@tiptap/vue-3';
import { computed, ref } from 'vue';
import { Button } from '../button';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger, menuItemHintClass } from '../menu';
import { menuItemLayoutClass } from '../menu/menuClasses';
import type { RichEditorMenuAction } from './action';

/**
 * A consumer's toolbar menu, private to the family: an action with `items` draws this rather than
 * a button that runs. The trigger has the action button's look (a glyph, named by `label`, no
 * chevron, never pressed); the shipped `Menu` opens under it, aligned to its end, a row per item
 * with its hint. A row's `isDisabled` refuses it; choosing one calls its `run` with the editor.
 *
 * The editor loads this module by `import()` the first time an action with `items` is given, so an
 * editor without one bundles none of it and none of the menu family.
 *
 * On closing, the focus goes back into the text, caret and all, unless the row's `run` moved it
 * somewhere else (a dialog it opened, a field it focused).
 */

const props = defineProps<{
    action: RichEditorMenuAction;
    /** The running editor, or nothing before it is built and while it is read-only. */
    editor: Editor | undefined;
    /** Bumped on every transaction, so a row's `isDisabled` is asked again. */
    transactions: number;
    /** Disables the trigger. */
    disabled: boolean;
    /** The toolbar button's look, the family's. */
    toolClass: string;
}>();

const trigger = ref<{ $el: HTMLElement } | null>(null);
/** Where a row's `run` put the focus, when it put it outside the menu; read as the menu closes. */
let movedTo: HTMLElement | null = null;

const rowDisabled = computed(() => {
    void props.transactions;
    const editor = props.editor;
    return Object.fromEntries(
        props.action.items.map((item) => [
            item.key,
            editor === undefined || (item.isDisabled?.(editor) ?? false),
        ]),
    ) as Record<string, boolean>;
});

/**
 * Calls a row's `run` with the running editor, and notes where it put the focus: the open menu
 * pulls a focus that leaves it straight back, so a field the row focused is noted as it takes the
 * focus and given it again as the menu closes.
 */
function choose(run: (editor: Editor) => void): void {
    const editor = props.editor;
    movedTo = null;
    if (editor === undefined || editor.isDestroyed) return;
    const note = (event: FocusEvent): void => {
        const target = event.target;
        if (
            target instanceof HTMLElement &&
            target.closest('[data-slot="menu-content"]') === null
        ) {
            movedTo = target;
        }
    };
    document.addEventListener('focusin', note, { capture: true });
    try {
        run(editor);
    } finally {
        document.removeEventListener('focusin', note, { capture: true });
    }
}

/** Hands the focus back to the text when the menu closes, unless a row's `run` moved it. */
function returnFocus(event: Event): void {
    event.preventDefault();
    const moved = movedTo;
    movedTo = null;
    if (moved !== null && moved.isConnected) {
        moved.focus();
        return;
    }
    const editor = props.editor;
    if (editor === undefined || editor.isDestroyed) return;
    const active = document.activeElement;
    const button = trigger.value?.$el;
    const stayed =
        active === null ||
        active === document.body ||
        active === button ||
        active.closest('[data-slot="menu-content"]') !== null;
    if (stayed) editor.commands.focus();
}
</script>

<template>
    <MenuRoot>
        <MenuTrigger as-child>
            <Button
                ref="trigger"
                type="button"
                variant="ghost"
                size="icon-sm"
                :class="props.toolClass"
                data-testid="rich-editor-action"
                :data-action="props.action.key"
                :aria-label="props.action.label"
                :disabled="props.disabled || props.editor === undefined"
            >
                <component :is="props.action.icon" />
            </Button>
        </MenuTrigger>
        <!-- Named by its trigger, as the table menu is: a label of its own would say it twice. -->
        <MenuContent align="end" @close-auto-focus="returnFocus">
            <MenuItem
                v-for="item in props.action.items"
                :key="item.key"
                :class="menuItemLayoutClass"
                :disabled="rowDisabled[item.key]"
                @select="choose(item.run)"
            >
                <span>{{ item.label }}</span>
                <span v-if="item.hint" :class="menuItemHintClass">{{ item.hint }}</span>
            </MenuItem>
        </MenuContent>
    </MenuRoot>
</template>
