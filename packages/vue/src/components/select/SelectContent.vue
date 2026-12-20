<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import type { PortalTarget } from '@noix-dev/brix-core';
import type { SelectContentEmits, SelectContentProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { computed, useAttrs } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { SelectContent, SelectPortal, SelectViewport, useForwardPropsEmits } from 'reka-ui';
import { cn } from '../../lib/cn';
import { usePortalBinding, usePortalTurned } from '../../lib/portalTarget';
import SelectScrollDownButton from './SelectScrollDownButton.vue';
import SelectScrollUpButton from './SelectScrollUpButton.vue';

/**
 * The list a trigger opens, portalled to the body unless a portal target says otherwise
 * (`portal-target`, or one provided). `position` is `item-aligned` (the default: the
 * list opens over the trigger with the chosen option on it) or `popper` (it opens under it and
 * takes the trigger's width). Under a provided target said to be turned (`rotation`), the list
 * opens under its trigger whatever `position` says, because only that positioning is mapped through
 * the turn (ADR 0030's amendment).
 */

defineOptions({
    inheritAttrs: false,
});

const props = withDefaults(
    defineProps<
        SelectContentProps & {
            class?: HTMLAttributes['class'];
            /**
             * Where the list is drawn: a selector, an element, or `null` for in place, where it is
             * declared. Unset, the provided target (`createPortalTarget`, `providePortalTarget`), else
             * `document.body`. Give a selector under server rendering, where no element exists yet. Inside a
             * target the stacking layers rank the overlays against one another, and against the rest of the
             * page only if the target is not inside a lower stacking context; in place, an ancestor with
             * `overflow: hidden` clips it.
             */
            portalTarget?: PortalTarget;
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'dir' | 'role'>
    >(),
    {
        position: 'item-aligned',
        align: 'center',
    },
);
const emits = defineEmits<SelectContentEmits>();

defineSlots<{
    /** The options, groups, labels and separators the list holds. */
    default?: () => unknown;
    /** Replaces the arrow on the scroll-up button. Defaults to the package's own chevron. */
    'scroll-up-icon'?: () => unknown;
    /** Replaces the arrow on the scroll-down button. Defaults to the package's own chevron. */
    'scroll-down-icon'?: () => unknown;
}>();

const delegatedProps = reactiveOmit(props, 'class', 'portalTarget');

const forwarded = useForwardPropsEmits(delegatedProps, emits);
const portal = usePortalBinding(() => props.portalTarget);
const turned = usePortalTurned(() => props.portalTarget);
// The engine's `item-aligned` positioning measures the screen itself, outside the positioning layer
// the turn is mapped in, so a turned target takes the positioning that is mapped.
const listPosition = computed(() => (turned.value ? 'popper' : props.position));

// The engine registers a consumer's listener for an event its own list also handles (keydown,
// contextmenu) on the list twice, through two of its layers, so each ran twice per event. Every
// listener the consumer passes is therefore guarded to run once per event object: the second
// registration finds the event already seen and does nothing. The order and everything else stay
// the engine's. One guard per key, position in the consumer's array and handler, kept across
// renders, so a handler given for the capture and the bubble phase of one event still runs in
// each, and one given twice in an array runs twice.
const attrs = useAttrs();
const guards = new Map<string, WeakMap<object, unknown>>();

function oncePerEvent(slot: string, handler: unknown): unknown {
    if (typeof handler !== 'function') return handler;
    let byHandler = guards.get(slot);
    if (!byHandler) guards.set(slot, (byHandler = new WeakMap()));
    let guarded = byHandler.get(handler);
    if (!guarded) {
        const seen = new WeakSet<object>();
        guarded = (...args: unknown[]): unknown => {
            const event = args[0];
            if (typeof event === 'object' && event !== null) {
                if (seen.has(event)) return undefined;
                seen.add(event);
            }
            return (handler as (...rest: unknown[]) => unknown)(...args);
        };
        byHandler.set(handler, guarded);
    }
    return guarded;
}

const guardedAttrs = () => {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(attrs)) {
        result[key] = !/^on[A-Z]/.test(key)
            ? value
            : Array.isArray(value)
              ? value.map((handler, at) => oncePerEvent(`${key}#${at}`, handler))
              : oncePerEvent(`${key}#0`, value);
    }
    return result;
};
</script>

<template>
    <SelectPortal v-bind="portal">
        <SelectContent
            data-slot="select-content"
            :data-align-trigger="listPosition === 'item-aligned'"
            v-bind="{ ...guardedAttrs(), ...forwarded }"
            :position="listPosition"
            :class="
                cn(
                    'bg-popover text-popover-foreground data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 ring-foreground/10 min-w-36 rounded-lg shadow-md ring-1 duration-100 data-[side=inline-start]:slide-in-from-right-2 data-[side=inline-end]:slide-in-from-left-2 relative z-50 max-h-(--reka-select-content-available-height) origin-(--reka-select-content-transform-origin) overflow-x-hidden overflow-y-auto data-[align-trigger=true]:animate-none',
                    listPosition === 'popper' &&
                        'data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1',
                    props.class,
                )
            "
        >
            <SelectScrollUpButton>
                <template v-if="$slots['scroll-up-icon']" #icon>
                    <slot name="scroll-up-icon" />
                </template>
            </SelectScrollUpButton>
            <SelectViewport
                :data-position="listPosition"
                :class="
                    cn(
                        'data-[position=popper]:h-(--reka-select-trigger-height) data-[position=popper]:w-full data-[position=popper]:min-w-(--reka-select-trigger-width)',
                    )
                "
            >
                <slot />
            </SelectViewport>
            <SelectScrollDownButton>
                <template v-if="$slots['scroll-down-icon']" #icon>
                    <slot name="scroll-down-icon" />
                </template>
            </SelectScrollDownButton>
        </SelectContent>
    </SelectPortal>
</template>
