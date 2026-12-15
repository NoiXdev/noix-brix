<script setup lang="ts">
/**
 * The plainest container in the package: a border, a radius, padding and the page surface, with
 * no head and no divider.
 *
 * Two authorities, each fixing something different:
 *
 * - The approved design record (`docs/design/wave-3-layout.html`, "The containers") fixes WHAT a
 *   `Box` is: bordered, rounded, padded, with no head and no divider. That absence is what
 *   separates it from `Card`, which has a header, a footer and a ring. The record is a schematic
 *   drawn at reduced scale (9px radius, 11px/12px padding), so its figures are not shipping
 *   figures and are not used here.
 * - `Card` fixes HOW BIG. Card is `rounded-xl` with `py-4` and `px-4` on its parts, so a `Box`
 *   beside a `Card` shares its radius and padding step (`rounded-xl`, `p-4`), though not its
 *   content inset: a `border border-border` line (the record's `1px solid var(--border)`) takes
 *   1px of the padding where Card draws a foreground ring outside the box.
 * - The record paints `.uibox` with `var(--background)`, the page surface, so `Box` carries
 *   `bg-background` where `Card` carries `bg-card`. On a tinted ground the two therefore differ.
 *
 * Border, radius and padding are fixed by the record, so none is a prop: `class`, merged through
 * `cn`, is how a caller overrides one. There is no `size` step like Card's `data-[size=sm]`.
 *
 * `data-slot="box"` is deliberate. `form-section`, `page-head`, `page-identity`, `status-band`,
 * `record-fields` and `collab-block` stay the application's markup (wave 2), and a container
 * claiming one of those names would change the density axis of every consuming page.
 *
 * @slot default - - The box's content.
 */
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';

const props = defineProps<
    {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();
</script>

<template>
    <div
        data-slot="box"
        :class="cn('border-border bg-background rounded-xl border p-4', props.class)"
    >
        <slot />
    </div>
</template>
