<script setup lang="ts">
import { useAttrs, type HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';

defineOptions({ inheritAttrs: false });

/**
 * A table and the box that scrolls it. The box is `overflow-x-auto`, and a scrolling axis
 * makes the other one clip too — so the container clips vertically whether or not anything
 * ever scrolls that way.
 *
 * **It therefore owes the focus ring's 4px**, the same way the scrolling tab list does
 * (CLAUDE.md, "Focus"): `py-1` for the ring, an equal `-my-1` so nothing moves. A table cell
 * holds focusable controls — a checkbox, a row-actions kebab — and in the first and the last
 * row they sit against the clip. Measured on the playground before this was paid: the header
 * checkbox's halo was cut **2.3px** of its 4 at the top, and the kebab in the last row of the
 * density tables **2.9px** at the bottom. The dense density is what makes it bite, since it
 * takes a cell's `padding-block` down to 1px.
 *
 * The inline axis is not paid here and does not need to be: `TableCell` and `TableHead` carry
 * `px-2.5`, ten pixels, and density never touches it, so a control in the first or the last
 * column has more room than the ring asks for. The one carve-out is a cell's
 * `[&:has([role=checkbox])]:pr-0` — a checkbox in the **last** column would sit flush against
 * the right clip. There is no such table in the catalogue today; a container around one pays
 * `px-1 -mx-1` through `containerClass`, which is why that prop reaches this element.
 *
 * `class` lands on the table, and so do `aria-label`, `aria-labelledby` and `aria-rowcount`,
 * because they name or count the table and not the box that scrolls it; every other attribute
 * lands on the container, the root element.
 *
 * @slot default - - The table's parts: a `TableHeader`, a `TableBody` and an optional
 * `TableFooter` and `TableCaption`.
 */
const props = defineProps<
    {
        class?: HTMLAttributes['class'];
        /** Classes for the scrolling wrapper around the table, e.g. a top border. */
        containerClass?: HTMLAttributes['class'];
        /**
         * Rows are on their way. Sets `aria-busy` on the table so assistive technology does not
         * read a half-filled table as the finished one; `TableEmpty`'s own `loading` is what
         * tells the reader that nothing is missing yet.
         */
        loading?: boolean;
    } & /* @vue-ignore */ ElementPassThrough
>();

// The two names and the row count go to the table, which they name and count; everything else
// stays on the container, after the container's own attributes, where a fallthrough attribute
// always landed. An empty string, `null` or `false` writes nothing; a number is written as text.
const TABLE_ATTRS = ['aria-label', 'aria-labelledby', 'aria-rowcount'] as const;
const attrs = useAttrs();
// A function, not a `computed`: the attributes object is not reactive, and the render that reads
// it re-runs whenever it changes.
function containerAttrs(): Record<string, unknown> {
    const out: Record<string, unknown> = { ...attrs };
    for (const name of TABLE_ATTRS) {
        delete out[name];
    }
    return out;
}
function tableName(name: (typeof TABLE_ATTRS)[number]): string | undefined {
    const value = attrs[name];
    return value === undefined || value === null || value === false || value === ''
        ? undefined
        : String(value);
}
</script>

<template>
    <div
        data-slot="table-container"
        :class="cn('relative -my-1 w-full overflow-x-auto py-1', props.containerClass)"
        v-bind="containerAttrs()"
    >
        <table
            data-slot="table"
            :aria-label="tableName('aria-label')"
            :aria-labelledby="tableName('aria-labelledby')"
            :aria-rowcount="tableName('aria-rowcount')"
            :aria-busy="props.loading ? 'true' : undefined"
            :class="cn('w-full caption-bottom text-[12.5px]', props.class)"
        >
            <slot />
        </table>
    </div>
</template>
