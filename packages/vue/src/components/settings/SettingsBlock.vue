<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { SETTINGS_BLOCK } from './settingsClasses';

/**
 * Free content inside a `SettingsCard`, for what is not a setting: a note, an empty state, a short
 * explanation. It takes a settings row's padding and its `--border` rule, and the first thing in
 * the card takes no rule, as a first row does. It sets no type: a note in it is the caller's (12.5px
 * in `--muted-foreground` reads as the card's description does), and an `EmptyState` in it keeps
 * its own padding.
 *
 * The attributes you pass and `class` land on the block.
 *
 * @slot default - - The content.
 */
const props = defineProps<
    { class?: HTMLAttributes['class'] } & /* @vue-ignore */ ElementPassThrough
>();
</script>

<template>
    <div data-slot="settings-block" :class="cn(SETTINGS_BLOCK, props.class)"><slot /></div>
</template>
