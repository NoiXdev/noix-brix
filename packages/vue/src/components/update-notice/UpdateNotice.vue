<script setup lang="ts">
import { UPDATE_NOTICE_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useAttrs } from 'vue';
import { XIcon } from '../icon';
import { type ClassValue, cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * Tells the reader a newer build is deployed. It takes one boolean and emits two events, and it
 * never reloads the page itself: the page may hold unsaved input, so what a reload means is the
 * application's call. `reload` and `dismiss` are what to listen for; pair them with
 * `createUpdateCheck`, whose `available` is this component's prop and whose `dismiss` answers
 * the second event.
 *
 * Bottom-left, `z-40`: above the page and below `Dialog` (`z-50`) and the toast stack. Absent
 * until `available`, like a toast, so a page that has to look at it declares an open state.
 *
 * A consumer places it with `class`, as in `<UpdateNotice class="left-60" />`. The class is merged
 * with `cn()`, so it replaces `left-4` rather than sitting beside it, where the stylesheet's order
 * would pick the winner. A move to the **opposite edge** of either axis has to clear the default
 * itself, because `bottom-*` and `top-*` are different merge groups (as are `left-*` and
 * `right-*`) and a bare `top-4` therefore leaves the notice pinned bottom *and* top, stretched
 * the height of the viewport: `<UpdateNotice class="bottom-auto top-4" />` is the working form.
 * Position stays an attribute (ADR 0017).
 *
 * The consumer's spread sits **above** the component's own attributes in the template, not below:
 * `mergeProps` lets the later value win for an ordinary attribute, and `role="status"` is the
 * live region this family exists to announce from. Class, style and listeners still flow either
 * way, because `mergeProps` concatenates those.
 *
 * The close glyph is a named slot, `close-icon` (ADR 0013), and the default is the drawn
 * `XIcon`, where the upstream had the literal character.
 *
 * COLOUR. The ground is solid `--primary`. The title is `--primary-foreground` at full strength,
 * the second line and the dismiss glyph are the same ink at 85%, and the reload button inverts
 * the pair: a `--primary-foreground` ground with `--primary` ink.
 *
 * The 85% is the measured floor, not a taste. The upstream drew 75% and 60%; over the themes'
 * declared values 75% fails 4.5:1 in three of six readings and 60% fails it in all six. 85% is
 * the last share whose worst reading clears it (noix, dark, 4.54), and `contract.json` holds it
 * as an `indicators` entry whose site is this file. It is an sRGB alpha, a class of the form
 * `text-primary-foreground/85`, because the gate measures an sRGB composite: a perceptual
 * `color-mix` is a different colour, and in dark it can read further from the ground than the
 * pure ink does. The test holds the class and refuses the mix.
 *
 * The reload button needs no entry of its own. Contrast is symmetric, so the full-strength pair
 * the gate already holds (`--primary-foreground` on `--primary`) is its reading backwards. The
 * shadow is a mix of `--primary` in sRGB, never a hex, so it follows the theme.
 *
 * @slot close-icon - - The dismiss control's glyph, in place of the package's cross.
 */
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();

defineProps<
    {
        /** Whether a newer build is known and not dismissed. False draws nothing. */
        available: boolean;
    } & /* @vue-ignore */ Omit<ElementPassThrough, 'role'>
>();
defineEmits<{
    /** The reader asked for the reload. Nothing has been reloaded. */
    reload: [];
    /** The reader waved the notice away. */
    dismiss: [];
}>();

const labels = useFamilyLabels(UPDATE_NOTICE_LABELS);
</script>

<template>
    <div
        v-if="available"
        v-bind="{ ...attrs, class: undefined }"
        role="status"
        data-testid="update-notice"
        :class="
            cn(
                'bg-primary text-primary-foreground ring-primary-foreground/15 fixed bottom-4 left-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-[10px] py-2.5 pr-3 pl-3.5 text-[13px] shadow-[0_8px_24px_color-mix(in_srgb,var(--primary)_30%,transparent)] ring-1',
                attrs.class as ClassValue,
            )
        "
    >
        <div class="min-w-0">
            <b data-testid="update-title" class="block font-bold">{{ labels.updateTitle }}</b>
            <span data-testid="update-text" class="text-primary-foreground/85 block text-xs">{{
                labels.updateText
            }}</span>
        </div>
        <button
            type="button"
            data-testid="update-reload"
            class="bg-primary-foreground text-primary hover:bg-primary-foreground/90 focus-visible:ring-primary-foreground focus-visible:ring-offset-primary flex-none cursor-pointer rounded-md px-3 py-1.5 text-[13px] font-semibold focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            @click="$emit('reload')"
        >
            {{ labels.updateReload }}
        </button>
        <button
            type="button"
            data-testid="update-dismiss"
            :aria-label="labels.dismiss"
            class="text-primary-foreground/85 hover:text-primary-foreground focus-visible:ring-primary-foreground grid size-5 flex-none cursor-pointer place-items-center rounded focus-visible:ring-2 focus-visible:outline-none"
            @click="$emit('dismiss')"
        >
            <slot name="close-icon"><XIcon class="size-3.5" stroke-width="2.4" /></slot>
        </button>
    </div>
</template>
