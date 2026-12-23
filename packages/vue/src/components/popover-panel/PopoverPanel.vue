<script setup lang="ts">
import type { PortalTarget } from '@noix-dev/brix-core';
import type { PopoverContentProps } from 'reka-ui';
import {
    cloneVNode,
    Comment,
    Fragment,
    h,
    isVNode,
    onBeforeUpdate,
    shallowRef,
    useAttrs,
} from 'vue';
import type { FunctionalComponent, HTMLAttributes, VNode } from 'vue';
import { PopoverAnchor, PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui';
import { cn } from '../../lib/cn';
import EngineChild, { splitForContent } from '../../lib/EngineChild.vue';
import { consumerFirst } from '../../lib/consumerFirst';
import { holdEscape } from '../../lib/escapeHold';
import { isLayerEscape } from '../../lib/layerEscape';
import { usePortalBinding } from '../../lib/portalTarget';
import type { PopoverContentPassThrough } from '../../lib/passThrough';

/**
 * The panel a picker field hangs its content on. A family renders its field into `trigger` and
 * its content into `panel`, and never imports reka-ui itself: this component is the whole of its
 * contact with the popover engine.
 *
 * `trigger` must have ONE root element. It is the popover's anchor and its trigger at once, so
 * that element receives `aria-expanded`, `data-state` and the click handler, and (from reka-ui
 * 2.12) an `aria-controls` that names the panel only while the panel is rendered and is absent
 * otherwise, instead of dangling at nothing.
 *
 * **The shell, and not the consumer, owns `aria-expanded`, `aria-controls` and `data-state` on
 * that element.** The trigger is rendered `as-child`, so reka merges with
 * `mergeProps(shell, child)` and a child's attribute would win; the shell therefore takes those
 * three names off the vnodes in `trigger` before reka sees them, so the trigger always says what
 * the panel is doing. This holds for an element and for a component that forwards its
 * attributes onto its root, and for what a consuming family forwards onto it (`ColourPicker`,
 * `IconPicker`, `FilterCheckMenu`, `NotificationList`). Everything else on the child (`id`,
 * `class`, `onClick`, `aria-label`, `disabled`, its ref) is kept. The React shell does the same.
 *
 * WHAT THE PANEL IS: a non-modal dialog (`role="dialog"`, no `aria-modal`), NAMED BY ITS TRIGGER
 * (`aria-labelledby` points at it), so the trigger's own label ("Choose a colour") is the panel's
 * name. There is deliberately no label prop. reka merges its own `role` and `aria-labelledby`
 * AFTER any attribute a consumer passes, and `aria-labelledby` outranks `aria-label`, so a label
 * passed here could never take effect. Name the trigger instead. Do not patch the attributes
 * from outside either: `role="region"` would add a landmark per open picker.
 *
 * WHERE THE PANEL GOES, and it is three declared props rather than three attributes that happen
 * to fall through: `side` (default `bottom`), `align` (default `start`, where the engine's own
 * default is `center`) and `side-offset` (default `4`). An end-aligned bell panel is
 * `align="end"`, and a caller reading this docblock can see that it is possible. Everything else
 * the engine offers — `collision-padding`, `avoid-collisions`, `@open-auto-focus`, which two
 * in-house callers use to take the first focus themselves — still falls through `$attrs` onto
 * the panel, and `PopoverPanel.test.ts` holds that it reaches it.
 *
 * `class` REPLACES what it collides with rather than landing beside it: the panel's own string
 * goes through `cn`, so `p-0` on a notification list unpads the panel and a `max-w-*` of your
 * own widens it, the way `MenuContent` answers the same question for the menu family.
 *
 * Behaviour the shell owns:
 *
 * - Non-modal. There is no backdrop, so two pickers opened in turn never leave a stack of
 *   overlays swallowing each other's clicks; a click outside closes the panel and reaches
 *   whatever it landed on.
 * - No tab stop of its own, and no focus trap. Whatever the family puts in `panel` decides how
 *   many stops there are: a grid keeps one (a roving tabindex, `tabindex="-1"` on all but the
 *   current cell). The engine's focus scope loops Tab inside the panel: on a panel with one
 *   stop, Tab and Shift+Tab are taken and focus stays there (`TimePicker` without `footer`; its
 *   suite pins it), on a panel with several the loop takes Tab on the last and Shift+Tab on the
 *   first (`TimePicker` with `footer`), and
 *   a family that wants Tab to close the panel handles the key itself (`FilterCheckMenu`).
 * - Escape closes it and focus returns to the trigger. `disabled` keeps it shut however the
 *   open state is driven.
 * - An Escape pressed inside the open panel is claimed there (`preventDefault()`) and closes the
 *   panel alone: a container of the application's own that closes on a `document` keydown and
 *   skips a cancelled key stays open. A consumer's `escape-key-down` still hears it first and can
 *   keep the panel open with `preventDefault()`; it now runs at the panel, in the bubble phase,
 *   before any listener on the document. A key a control inside the panel already claimed, a
 *   layer drawn in place inside the panel and a layer above it (a tooltip on a control in it) are
 *   left alone. A held Escape closes the panel and nothing round it: its repeats are swallowed
 *   until the key is up. A shut panel leaves Escape to whatever holds it.
 *
 * With no portal target (`portal-target`, or one provided) the panel is portalled to
 * `document.body`, the one place the playground's contrast walk can see it, and it lands four
 * pixels off its trigger. In place (`null`) it is drawn beside the trigger, inside the component,
 * where an ancestor with `overflow: hidden` clips it. `--popover` ground, `--border` edge and
 * `--radius` are role tokens, so every theme and mode restyles it with no rule of its own.
 *
 * @slot trigger - - The element that opens the panel: ONE element, which becomes the trigger.
 * @slot panel - - What the panel holds.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** Keeps the panel shut however the open state is driven, and disables the trigger. */
            disabled?: boolean;
            /** Replaces the panel's own padding, radius and caps, through `tailwind-merge`. */
            class?: HTMLAttributes['class'];
            /** Which side of the trigger the panel takes. */
            side?: PopoverContentProps['side'];
            /** How the panel lines up with the trigger along that side. */
            align?: PopoverContentProps['align'];
            /** The gap between the trigger and the panel, in pixels. */
            sideOffset?: PopoverContentProps['sideOffset'];
            /**
             * Where the panel is drawn: a selector, an element, or `null` for in place, where it is
             * declared. Unset, the provided target (`createPortalTarget`, `providePortalTarget`), else
             * `document.body`. Give a selector under server rendering, where no element exists yet. Inside a
             * target the stacking layers rank the overlays against one another, and against the rest of the
             * page only if the target is not inside a lower stacking context; in place, an ancestor with
             * `overflow: hidden` clips it.
             */
            portalTarget?: PortalTarget;
        } & /* @vue-ignore */ Omit<PopoverContentPassThrough, 'role'>
    >(),
    { side: 'bottom', align: 'start', sideOffset: 4 },
);

const TRIGGER_STATE = [
    'aria-expanded',
    'aria-controls',
    'data-state',
    'ariaExpanded',
    'ariaControls',
    'dataState',
];

/**
 * The vnodes of `nodes` without the three state names in their props. Fragments (the `slot`
 * outlet is one) are flattened, so the result holds the element or component itself.
 */
function withoutTriggerState(nodes: VNode[]): VNode[] {
    return nodes.flatMap((node) => {
        if (!isVNode(node) || node.type === Comment) return [node];
        if (node.type === Fragment && Array.isArray(node.children)) {
            return withoutTriggerState(node.children as VNode[]);
        }
        if (!node.props || !TRIGGER_STATE.some((name) => name in node.props!)) return [node];
        const clone = cloneVNode(node);
        const props = { ...node.props };
        for (const name of TRIGGER_STATE) delete props[name];
        clone.props = props;
        // A compiled child names its dynamic props, and the removed ones must not be patched
        // from that list. FULL_PROPS (16) makes the renderer diff every prop instead and ignore
        // the list; the other bits (text, class, style) stay, so nothing else goes stale and
        // this does not lean on reka cloning the vnode again. A hoisted or bailed-out node
        // (a negative flag) is mounted whole and never patched by name.
        if (clone.patchFlag > 0) clone.patchFlag |= 16;
        (clone as unknown as { dynamicProps: string[] | null }).dynamicProps = null;
        return [clone];
    });
}

/**
 * The anchor and the trigger around the `trigger` slot, built here so that reka's `as-child`
 * merge sees the slot's own vnodes (stripped of the three names) and not a wrapper: through a
 * wrapper component, reka's attributes would fall through over the child's `id`, `aria-label`
 * and the rest, and the child would no longer win on anything. The slot is handed to it as its
 * children (`<Trigger><slot name="trigger" /></Trigger>`), so that a parent re-rendering with a
 * new `trigger` slot function (one that closes over a scoped-slot value or a `v-for` item)
 * re-renders it too; a functional component with no children is skipped by that update.
 *
 * Between the engine's trigger and the slot's element sits `EngineChild`, as-child: it merges the
 * engine's attributes onto that element as the engine's own as-child did (the element's winning),
 * and composes the element's listeners, which are the consumer's, with the engine's, so that a
 * consumer's click handler runs before the engine's toggle (`lib/EngineChild.vue`).
 */
const Trigger: FunctionalComponent = (_props, { slots }) =>
    h(PopoverAnchor, { asChild: true }, () => [
        h(PopoverTrigger, { asChild: true, disabled: props.disabled }, () => [
            h(EngineChild, { asChild: true, consumer: {} }, () =>
                withoutTriggerState(slots.default?.() ?? []),
            ),
        ]),
    ]);

// The panel is drawn `as-child` over `EngineChild` too, so that a consumer's listener on it runs
// before the engine's own on the same element (the focus scope's Tab loop). Everything else the
// consumer passes keeps the engine's route and lands as it did (`splitForContent`). The split is
// taken once per render, before it, and read from there by every place the template needs it.
// It is held in a ref because the engine's layers render the slot that reads it in their own
// render, and they do not re-render when only this part's attributes change and the slots it
// was given are stable (a compiled parent template): reading the ref makes them follow it.
const attrs = useAttrs();
const split = shallowRef(splitForContent(PopoverContent, attrs));
onBeforeUpdate(() => (split.value = splitForContent(PopoverContent, attrs)));
const content = () => split.value;

const portal = usePortalBinding(() => props.portalTarget);

/** Runs a listener value as Vue holds it: a function, or an array of them, in order. */
function run(value: unknown, ...args: unknown[]): void {
    if (Array.isArray(value)) for (const item of value) run(item, ...args);
    else if (typeof value === 'function') (value as (...rest: unknown[]) => void)(...args);
}

/** The Escapes the panel claimed on its own element, whose consumer listener has run already. */
const claimed = new WeakSet<Event>();

/**
 * The engine's attributes, with a consumer's `escape-key-down` kept from hearing an Escape twice:
 * the panel calls it itself for a key it claims (below), and the engine's window listener emits
 * the same key again afterwards. An Escape the panel did not claim (focus on the trigger) still
 * reaches it by the engine's route.
 */
function engineAttrs(): Record<string, unknown> {
    const { onEscapeKeyDown, ...rest } = content().engine;
    if (!onEscapeKeyDown) return rest;
    return {
        ...rest,
        onEscapeKeyDown: (event: Event) => {
            if (!claimed.has(event)) run(onEscapeKeyDown, event);
        },
    };
}

/**
 * An Escape inside the open panel, claimed on the panel's element so that no listener on the
 * document sees it unclaimed (`lib/layerEscape.ts`). The engine then dismisses nothing, so the
 * panel does what the engine would: the consumer's `escape-key-down` first, which may veto, then
 * its `dismiss`, then the close, which returns focus to the trigger as the engine's close does.
 */
function onPanelKeydown(given: Event): void {
    const event = given as KeyboardEvent;
    if (!isLayerEscape(event)) return;
    const engine = content().engine;
    claimed.add(event);
    run(engine.onEscapeKeyDown, event);
    if (event.defaultPrevented) return;
    event.preventDefault();
    run(engine.onDismiss);
    open.value = false;
    // A held Escape closes one layer: its repeats go to the trigger and are swallowed until the
    // key is up (`lib/escapeHold.ts`), so a container round the picker does not close on them.
    holdEscape();
}

/** Whether the panel is open, as `v-model:open`. */
const open = defineModel<boolean>('open', { default: false });

/**
 * The panel's own look and size. A consumer `class` is merged over this with `cn`, so a class
 * in any of these groups replaces the one written here instead of fighting it in the cascade.
 */
const PANEL =
    'z-50 max-h-(--reka-popover-content-available-height) max-w-(--reka-popover-content-available-width) overflow-y-auto rounded-[var(--radius)] border border-border bg-popover p-2 text-popover-foreground shadow-[0_12px_32px_color-mix(in_oklab,var(--foreground)_16%,transparent)] outline-none';
</script>

<template>
    <PopoverRoot :open="open && !disabled" @update:open="(next) => (open = next)">
        <Trigger><slot name="trigger" /></Trigger>
        <PopoverPortal v-bind="portal">
            <PopoverContent
                data-slot="popover-panel"
                :side="side"
                :align="align"
                :side-offset="sideOffset"
                v-bind="engineAttrs()"
                as-child
                :class="cn(PANEL, props.class)"
            >
                <EngineChild
                    :as="content().as"
                    :as-child="content().asChild"
                    :consumer="consumerFirst(content().listeners, { onKeydown: onPanelKeydown })"
                >
                    <slot name="panel" />
                </EngineChild>
            </PopoverContent>
        </PopoverPortal>
    </PopoverRoot>
</template>
