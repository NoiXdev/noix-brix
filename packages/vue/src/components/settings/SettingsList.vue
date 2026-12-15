<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { provide, toRef, type HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { SETTINGS_LIST, SETTINGS_LIST_ROWS, SETTINGS_LIST_TRAY } from './settingsClasses';
import { SETTINGS_LIST_VARIANT } from './settingsList';

/**
 * A list of things a setting holds (devices, keys, addresses), drawn inside a `SettingsCard` under
 * the row it belongs to. Its items are `SettingsListItem`s.
 *
 * `variant="rows"` (the default) draws each item as a full-width row with a settings row's padding
 * and rule, its glyph in a tile; `tray` draws the items inside the card's padding on a 40%
 * `--muted` tray, with no rule between them and a bare glyph.
 *
 * The caller names the list: `aria-label`, or `aria-labelledby` pointing at its row's label, so
 * the count of its items is announced under that name. It carries `role="list"`, because a
 * browser is known to drop the list role of a list drawn with `list-style: none` (not verified
 * here). Buttons a caller puts in a `tray` item sit on the tray's wash, and that pairing is the
 * caller's to check. The attributes you pass and `class` land on the `ul`.
 *
 * @slot default - - The `SettingsListItem`s.
 */
const props = withDefaults(
    defineProps<
        {
            /** `rows` draws full-width items under rules; `tray` draws them on a tray. */
            variant?: 'rows' | 'tray';
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { variant: 'rows' },
);

provide(SETTINGS_LIST_VARIANT, toRef(props, 'variant'));
</script>

<template>
    <ul
        role="list"
        data-slot="settings-list"
        :data-variant="variant"
        :class="
            cn(
                SETTINGS_LIST,
                variant === 'tray' ? SETTINGS_LIST_TRAY : SETTINGS_LIST_ROWS,
                props.class,
            )
        "
    >
        <slot />
    </ul>
</template>
