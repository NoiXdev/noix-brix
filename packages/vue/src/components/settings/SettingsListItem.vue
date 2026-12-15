<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { inject, useSlots, type HTMLAttributes, type Slot } from 'vue';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import {
    SETTINGS_ITEM_ACTIONS,
    SETTINGS_ITEM_ACTIONS_PAST_GLYPH,
    SETTINGS_ITEM_ACTIONS_PAST_TILE,
    SETTINGS_ITEM_ACTIONS_UNDER_MENU,
    SETTINGS_ITEM_ICON_ROWS,
    SETTINGS_ITEM_ICON_TRAY,
    SETTINGS_ITEM_MENU,
    SETTINGS_ITEM_META,
    SETTINGS_ITEM_ROWS,
    SETTINGS_ITEM_TEXT,
    SETTINGS_ITEM_TITLE,
    SETTINGS_ITEM_TRAY,
} from './settingsClasses';
import { SETTINGS_LIST_VARIANT } from './settingsList';

/**
 * One item of a `SettingsList`: a glyph, a title, a muted meta line, and the caller's actions or a
 * menu. It draws as its list says (`rows` outside one). The title wraps rather than truncating,
 * because what tells two items apart is as often at the end of a name as at the start.
 *
 * `actions` holds buttons (`outline`, `sm`): below `sm` they go under the text, indented to it.
 * `menu` holds one menu trigger (a `Dropdown`, a kebab) and stays at the end of the first line at
 * every width; with both given, below `sm` the actions are drawn after the menu, so the visual
 * order differs from the focus order there. An action whose name has to say which item it acts on
 * (a kebab, "More for Workshop laptop") is the caller's to name. The icon's container is hidden
 * from assistive technology, so a glyph is decoration: what it would say belongs in the title or
 * the meta line.
 *
 * Nothing here is focusable and nothing listens: the controls are the caller's. The attributes you
 * pass and `class` land on the `li`.
 *
 * @slot title - - The title, in place of the `title` prop.
 * @slot meta - - The meta line, in place of the `meta` prop.
 * @slot icon - - The glyph: an icon.
 * @slot actions - - The caller's buttons.
 * @slot menu - - One menu trigger, kept at the end of the first line.
 */
const props = withDefaults(
    defineProps<
        {
            /** The item's name. The `title` slot wins over it. */
            title: string;
            /** A muted line under the title. The `meta` slot wins over it. */
            meta?: string;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'title'>
    >(),
    { meta: undefined },
);

defineSlots<{
    title?: () => unknown;
    meta?: () => unknown;
    icon?: () => unknown;
    actions?: () => unknown;
    menu?: () => unknown;
}>();
const slots = useSlots();
const variant = inject(SETTINGS_LIST_VARIANT, undefined);

// Read per render, never in a `computed`: a slot's content is not reactive state.
function filled(name: 'title' | 'meta' | 'icon' | 'actions' | 'menu'): boolean {
    return hasContent(slots[name] as Slot | undefined);
}
function tray(): boolean {
    return variant?.value === 'tray';
}
function actionsClass(): string {
    return cn(
        SETTINGS_ITEM_ACTIONS,
        filled('icon') &&
            (tray() ? SETTINGS_ITEM_ACTIONS_PAST_GLYPH : SETTINGS_ITEM_ACTIONS_PAST_TILE),
        filled('menu') && SETTINGS_ITEM_ACTIONS_UNDER_MENU,
    );
}
</script>

<template>
    <li
        data-slot="settings-list-item"
        :class="cn(tray() ? SETTINGS_ITEM_TRAY : SETTINGS_ITEM_ROWS, props.class)"
    >
        <span
            v-if="filled('icon')"
            data-slot="settings-list-item-icon"
            aria-hidden="true"
            :class="tray() ? SETTINGS_ITEM_ICON_TRAY : SETTINGS_ITEM_ICON_ROWS"
            ><slot name="icon"
        /></span>
        <div :class="SETTINGS_ITEM_TEXT">
            <div data-slot="settings-list-item-title" :class="SETTINGS_ITEM_TITLE">
                <slot v-if="filled('title')" name="title" /><template v-else>{{ title }}</template>
            </div>
            <div
                v-if="filled('meta') || meta"
                data-slot="settings-list-item-meta"
                :class="SETTINGS_ITEM_META"
            >
                <slot v-if="filled('meta')" name="meta" /><template v-else>{{ meta }}</template>
            </div>
        </div>
        <div
            v-if="filled('actions')"
            data-slot="settings-list-item-actions"
            :class="actionsClass()"
        >
            <slot name="actions" />
        </div>
        <div v-if="filled('menu')" data-slot="settings-list-item-menu" :class="SETTINGS_ITEM_MENU">
            <slot name="menu" />
        </div>
    </li>
</template>
