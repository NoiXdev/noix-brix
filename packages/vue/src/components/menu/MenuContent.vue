<script setup lang="ts">
import type { PortalTarget } from '@noix-dev/brix-core';
import type { DropdownMenuContentEmits, DropdownMenuContentProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { provide, useTemplateRef } from 'vue';
import { reactiveOmit, unrefElement } from '@vueuse/core';
import { DropdownMenuContent, DropdownMenuPortal, useForwardPropsEmits } from 'reka-ui';
import { cn } from '../../lib/cn';
import { usePortalBinding } from '../../lib/portalTarget';
import { menuPanelClass } from './menuClasses';
import { SUB_PANEL_HOST } from './subPanelHost';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The panel of a dropdown menu, with the portal that draws it. Composes inside a `MenuRoot`,
 * after its `MenuTrigger`.
 *
 * With no portal target (`portal-target`, or one provided) the panel lands as a child of
 * `document.body`, which is also the only place the playground's contrast walk can see it (a
 * portal aimed at a container inside the application shell is invisible to it). It aligns to the end of its trigger and sits four
 * pixels off it; both are defaults a family can pass over. `class` reaches the panel, and
 * a `min-w-*` replaces the default floor.
 *
 * It is one of the menu family's parts (`MenuRoot`, `MenuTrigger`, `MenuGroup`, `MenuLabel`,
 * `MenuRadioGroup`, the rows, and `MenuSub` with its own trigger and panel are the others),
 * exported from the package barrel.
 *
 * @slot default - - The rows, groups, separators and sub-menus the panel holds.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        DropdownMenuContentProps & {
            class?: HTMLAttributes['class'];
            /**
             * Where the panel is drawn: a selector, an element, or `null` for in place, where it is
             * declared. Unset, the provided target (`createPortalTarget`, `providePortalTarget`), else
             * `document.body`. Give a selector under server rendering, where no element exists yet. Inside a
             * target the stacking layers rank the overlays against one another, and against the rest of the
             * page only if the target is not inside a lower stacking context; in place, an ancestor with
             * `overflow: hidden` clips it.
             */
            portalTarget?: PortalTarget;
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'role' | 'tabindex' | 'dir'>
    >(),
    { align: 'end', sideOffset: 4 },
);
const emits = defineEmits<DropdownMenuContentEmits>();

const delegatedProps = reactiveOmit(props, 'class', 'portalTarget');
const forwarded = useForwardPropsEmits(delegatedProps, emits);
const portal = usePortalBinding(() => props.portalTarget);

// The sub-panels inside are drawn where this panel is, beside it (see `subPanelHost.ts`).
const panel = useTemplateRef<unknown>('panel');
provide(SUB_PANEL_HOST, () => {
    const element = unrefElement(panel.value as never) as HTMLElement | null | undefined;
    return element?.parentElement ?? null;
});
</script>

<template>
    <DropdownMenuPortal v-bind="portal">
        <DropdownMenuContent
            ref="panel"
            data-slot="menu-content"
            v-bind="{ ...$attrs, ...forwarded }"
            :class="cn(menuPanelClass, props.class)"
        >
            <slot />
        </DropdownMenuContent>
    </DropdownMenuPortal>
</template>
