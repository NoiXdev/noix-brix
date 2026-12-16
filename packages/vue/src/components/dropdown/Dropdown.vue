<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { Button } from '../button';
import EngineChild from '../../lib/EngineChild.vue';
import { MenuContent, MenuRoot, MenuTrigger } from '../menu';
import type { DropdownItem } from './dropdown';
import DropdownItems from './DropdownItems.vue';
import type { PlainButtonPassThrough } from '../../lib/passThrough';

/**
 * A dropdown menu written as data: a trigger, a panel, and `items` that say what is in it
 * (actions with an optional hint and danger ink, separators, headings that wrap their rows,
 * radio lists, tickable rows and nested sub-menus). The common menu is an array and nothing
 * else, and the callbacks live inside the items, in the shape `RowActions` already uses.
 *
 * IT COMPOSES `../menu` AND NOTHING PRIVATE. Every part it draws, and the two look strings for
 * the hint and the heading, are the ones the menu family publishes, so the page a consumer
 * would build by hand from those parts is this component without the loop. That is the point of
 * the family: it is the proof that the published parts are enough. The only other import is the
 * `Button` of the default trigger.
 *
 * WHAT AN ITEMS ARRAY CANNOT EXPRESS is a row whose content is not a string: a swatch beside
 * the label, an avatar, a hint that is a keyboard-shortcut component. Labels and hints are
 * text. A menu with such a row composes the `menu/` parts directly (`MenuRoot`, `MenuItem`, ...)
 * and puts what it likes inside the row; the two are not mixed.
 *
 * The trigger is a plain outline `Button` named by `label` unless the `trigger` slot supplies
 * its content, in which case `label` becomes the button's accessible name (an icon-only trigger
 * has no text of its own). The panel takes `side` and `align` (defaults are `MenuContent`'s:
 * below, aligned to the end) and `panelClass`, which reaches the panel and replaces its `min-w-*`
 * floor. Sub-panels take no alignment: `MenuSubContent` offers none.
 *
 * Attributes (`id`, `aria-*`, `data-*`) and `class` land on the trigger, and a consumer's
 * attribute beats the family's own default: its `aria-label` replaces the one the `trigger` slot
 * case sets. The one exception is `type`, which is always `button`: a trigger that submitted a
 * form would be a defect. The root is a fragment (a trigger and a panel), so without this
 * forwarding every attribute would be dropped. Do not pass `aria-expanded`, `aria-controls` or
 * `data-state`: the trigger's own state attributes come from the menu engine and a consumer's
 * value would replace them. The panel is reached by `panelClass`, never by `class`.
 *
 * OPEN STATE. Controlled when `open` is given: the panel follows it and `update:open` says what
 * the user asked for. With no `open`, the component holds its own, and still emits.
 *
 * TICKABLE ROWS KEEP THE PANEL OPEN. A `check` row flips and leaves the panel where it is, so
 * several can be ticked in a row; the item's `closeOnSelect` brings back the close-on-choice a
 * menu row otherwise has. A `radio` row closes the panel, as picking one option should.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /**
             * What the panel holds, in order: actions, links, separators, headings, radio lists,
             * tickable rows and sub-menus.
             */
            items: DropdownItem[];
            /** Accessible name of a trigger with no text of its own. */
            label?: string;
            /** Where the panel sits against the trigger. Forwarded to the panel. */
            side?: 'top' | 'right' | 'bottom' | 'left';
            /** How the panel lines up with the trigger along that side. Forwarded to the panel. */
            align?: 'start' | 'center' | 'end';
            /**
             * Controlled when given; otherwise the component holds its own open state. Decide which
             * at mount: the engine fixes controlled-or-not at setup, so a dropdown mounted with
             * `open` undefined ignores the prop for good, even once it becomes a boolean.
             */
            open?: boolean;
            /** Classes for the panel. `class` itself lands on the trigger. */
            panelClass?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<PlainButtonPassThrough, 'type'>
    >(),
    { label: undefined, side: undefined, align: undefined, open: undefined, panelClass: undefined },
);

// The engine's trigger is drawn as-child over `EngineChild`, which draws the `Button` and runs a
// consumer's handler before the engine's on it (`lib/EngineChild.vue`). The consumer's attributes
// win every name, as they did on the `Button`, and `type` stays `button`.

const emit = defineEmits<{
    /** Called with what the user asked for, whether or not the dropdown is controlled. */
    (e: 'update:open', value: boolean): void;
}>();

defineSlots<{
    /** The trigger's content. A plain `Button` when absent. */
    trigger?: (props: { open: boolean }) => unknown;
}>();
</script>

<template>
    <MenuRoot
        v-slot="{ open: isOpen }"
        v-bind="props.open === undefined ? {} : { open: props.open }"
        @update:open="emit('update:open', $event)"
    >
        <MenuTrigger as-child>
            <EngineChild
                :as="Button"
                variant="outline"
                :aria-label="$slots.trigger ? props.label : undefined"
                :consumer="{ ...$attrs, type: 'button' }"
            >
                <slot name="trigger" :open="isOpen">{{ props.label }}</slot>
            </EngineChild>
        </MenuTrigger>
        <MenuContent
            v-bind="{
                ...(props.side === undefined ? {} : { side: props.side }),
                ...(props.align === undefined ? {} : { align: props.align }),
            }"
            :class="props.panelClass"
        >
            <DropdownItems :items="props.items" />
        </MenuContent>
    </MenuRoot>
</template>
