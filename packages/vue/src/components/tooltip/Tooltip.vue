<script setup lang="ts">
import type { PortalTarget } from '@noix-dev/brix-core';
import type { TooltipContentProps } from 'reka-ui';
import {
    cloneVNode,
    Comment,
    Fragment,
    getCurrentInstance,
    h,
    isVNode,
    nextTick,
    onBeforeUnmount,
    onMounted,
    onUpdated,
    ref,
    useId,
    watch,
} from 'vue';
import type { FunctionalComponent, HTMLAttributes, VNode } from 'vue';
import {
    TooltipArrow,
    TooltipContent,
    TooltipPortal,
    TooltipProvider,
    TooltipRoot,
    TooltipTrigger,
} from 'reka-ui';
import { cn } from '../../lib/cn';
import { usePortalBinding } from '../../lib/portalTarget';
import EngineChild from '../../lib/EngineChild.vue';
import { skipWindow } from './skipWindow';
import type { PopoverContentPassThrough } from '../../lib/passThrough';

/**
 * A short hint for a control that takes focus: it opens on hover and on keyboard focus and
 * closes on Escape. It describes; it never holds an action, and it is never the only way to
 * reach a fact. The content is text, or text with a keycap beside it, and nothing in it can be
 * pressed or tabbed to.
 *
 * `trigger` must have ONE root element. It is the tooltip's anchor and its trigger at once, so
 * that element receives `aria-describedby` while the tooltip is open, `data-state` and the
 * pointer and focus listeners. **The shell owns `data-state` on that element, and adds to
 * `aria-describedby` (or, with `as="label"`, `aria-labelledby`) without replacing what the child
 * already says**: its own ids stay first and the tooltip's id follows, only while open for a
 * description; everything else on it (`id`, `class`, `onClick`, `aria-label`, `disabled`, its ref) is kept.
 *
 * WHAT IT SAYS TO ASSISTIVE TECHNOLOGY. By default the tooltip is a **description**: the open
 * tooltip is the element `aria-describedby` names. For an icon-only trigger with no name of its
 * own, `as="label"` makes it the **name** instead: `aria-labelledby` names a hidden copy of the
 * content that is in the document whether or not the tooltip is open, so the control has its
 * name before anyone points at it. A label is read once, so the open tooltip is not also a
 * description then.
 *
 * A listener given to the tooltip itself keeps the engine's route, so it runs in the engine's order and
 * not consumer-first (the trigger, the one element a consumer's listeners usually reach, is
 * composed consumer-first).
 *
 * WHEN IT OPENS. After the pointer has rested on the trigger for `delay` milliseconds (500), at
 * once on keyboard focus (a press that takes focus with the pointer does not open it), and with
 * no delay when the pointer moves on to another tooltip's trigger within 300 ms of the last
 * tooltip closing (the skip window, fixed, kept by the family across every instance). It stays
 * open while the pointer is over the tooltip itself, and closes on Escape: from inside a dialog
 * or a popover panel the Escape closes the tooltip and not the surface, because the tooltip is
 * the topmost layer. `disabled` keeps it shut however the open state is driven, and closes one
 * that is open, at mount too.
 *
 * ONLY WHILE THE TEXT IS CUT: `only-when-truncated` makes the tooltip exist only while its trigger
 * is cut, for a text drawn with `truncate` or a `line-clamp` whose whole wording is the tooltip.
 * The shell measures the trigger element itself (cut when `scrollWidth > clientWidth` or
 * `scrollHeight > clientHeight`; a component trigger, such as a `Button` or a link, by its root
 * element) after mount, after every render of the tooltip, when the pointer enters it or focus
 * arrives, as the tooltip is about to open, once the page's fonts finish loading (where the
 * browser has `document.fonts`) and whenever that element's size changes (one `ResizeObserver`, on
 * that element only; without the class, on the other occasions only). A text that a component
 * inside the trigger changes, with no resize, is therefore caught at the next pointer or focus. While it fits, the tooltip behaves as `disabled` does and says nothing at
 * all: it does not open, an open one closes and reports it, no `aria-describedby` is written and,
 * with `as="label"`, no hidden copy is drawn and no id is appended to `aria-labelledby`. While it
 * is cut it is the tooltip above. Prefer `as="label"` for a cut text, so its whole wording is read
 * once. A trigger that does not take focus on its own (a `span`, with no `tabindex` of the child's)
 * is given `tabindex="0"` while it is cut, and only then, so a keyboard user reaches the full text;
 * give that element the recipe's focus ring with its gap (`outline-none focus-visible:ring-2
 * focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`). A
 * natively focusable trigger keeps its own tab order. A trigger cut by an ancestor's clip rather
 * than by its own overflow is not seen as cut.
 *
 * A DISABLED CONTROL. A natively `disabled` control takes no focus and no pointer events, so a
 * tooltip on it is unreachable by keyboard and does not open by pointer either. Two patterns, in
 * this order: say why next to the control in text (a hint, as `RowActions` does for a disabled
 * row); or keep the control focusable. A `Button` does that itself when it is given
 * `disabledReason`: it stays a tab stop with `aria-disabled`, refuses its actions, draws its own
 * fade and shows the reason in a tooltip of its own, so it needs no `Tooltip` around it. Any other
 * control takes `aria-disabled="true"` instead of `disabled`, refuses the action in its own
 * handler, and draws the recipe's fade (`opacity-50`) itself. Never wrap a disabled control in a
 * focusable element to carry a tooltip.
 *
 * WHO OWNS THE OPEN STATE. `v-model:open` follows the user and lets the caller say otherwise.
 * `open` given with no `update:open` listener holds the tooltip as the caller says: hover,
 * focus, Escape and another tooltip opening change nothing, as with a controlled `open` in the
 * React family. Leave both out and the tooltip keeps its own state.
 *
 * WHERE IT GOES: `side` (default `top`), `align` (default `center`) and `side-offset` (default
 * 6) are declared props, and the tooltip flips to the opposite side and shifts along the edge
 * when it would leave the viewport. With no portal target (`portal-target`, or one provided) it
 * is portalled to `document.body` on the top layer of the scale in ADR 0018, so no `overflow` on
 * an ancestor clips it and it shows above a dialog or a popover panel that holds its trigger. The pointer is a 12 by 6 triangle on the tooltip's own
 * fill.
 *
 * `class` REPLACES what it collides with rather than landing beside it (the string goes
 * through `cn`), so a `max-w-80` of your own widens the 240px a long hint wraps at.
 *
 * Its ground is `--foreground` and its ink `--background`, a pairing the contract gates at 4.5:1
 * (`pairs`), so every theme and mode keeps it readable, and it is separated from the page by
 * its fill alone.
 *
 * @slot trigger - - The element that opens the tooltip: ONE element, which becomes the trigger.
 * @slot content - - What the tooltip says: text, or text with a `Keycap`.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** Keeps the tooltip shut however the open state is driven, and closes an open one. */
            disabled?: boolean;
            /** Whether the tooltip describes the trigger (the default) or names it. */
            as?: 'description' | 'label';
            /** Merged over the tooltip's own classes, through `tailwind-merge`. */
            class?: HTMLAttributes['class'];
            /** Which side of the trigger the tooltip prefers. */
            side?: TooltipContentProps['side'];
            /** How the tooltip lines up with the trigger along that side. */
            align?: TooltipContentProps['align'];
            /** The gap between the trigger and the tooltip, in pixels. */
            sideOffset?: TooltipContentProps['sideOffset'];
            /** Milliseconds the pointer rests on the trigger before the tooltip opens. */
            delay?: number;
            /** Lets the tooltip exist only while its trigger's text is cut (its own overflow). */
            onlyWhenTruncated?: boolean;
            /**
             * Where the tooltip is drawn: a selector, an element, or `null` for in place, where it is
             * declared. Unset, the provided target (`createPortalTarget`, `providePortalTarget`), else
             * `document.body`. Give a selector under server rendering, where no element exists yet. Inside a
             * target the stacking layers rank the overlays against one another, and against the rest of the
             * page only if the target is not inside a lower stacking context; in place, an ancestor with
             * `overflow: hidden` clips it.
             */
            portalTarget?: PortalTarget;
        } & /* @vue-ignore */ Omit<
            PopoverContentPassThrough,
            // The engine's tooltip content fires only Escape and a press outside.
            'onOpenAutoFocus' | 'onCloseAutoFocus' | 'onFocusOutside' | 'onInteractOutside'
        >
    >(),
    { as: 'description', side: 'top', align: 'center', sideOffset: 6, delay: 500 },
);

/** Whether the tooltip is open, as `v-model:open`. */
const open = defineModel<boolean>('open', { default: false });

const portal = usePortalBinding(() => props.portalTarget);

const nameId = useId();

/**
 * The trigger's element, set by the shell's ref on it. The ref runs on every patch of the
 * trigger, so a text the trigger slot changes without a render of the shell is measured too,
 * once the patch is in the document. A component trigger (a `Button`, a link) hands the ref its
 * instance, whose root element is the one measured.
 */
let triggerEl: HTMLElement | null = null;
let queued = false;
function elementOf(value: unknown): HTMLElement | null {
    if (value instanceof HTMLElement) return value;
    const root = (value as { $el?: unknown } | null)?.$el;
    return root instanceof HTMLElement ? root : null;
}
function setTrigger(value: unknown): void {
    triggerEl = elementOf(value);
    if (!props.onlyWhenTruncated || queued) return;
    queued = true;
    void nextTick(() => {
        queued = false;
        track();
    });
}
/** Whether the child gave a `tabindex` of its own, read as the trigger is wired. */
let childTabIndex = false;
/** Whether the trigger's text is cut, and whether it has been measured once. */
const cut = ref(false);
const measured = ref(false);
/** Whether a cut trigger needs a tab stop of the shell's: decided once per element. */
const stop = ref(false);
let decidedFor: HTMLElement | null = null;
/** Whether the last render wrote the shell's `tabindex` on the trigger. */
let wrote = false;

/** Whether the tooltip is quiet because its text fits. */
const fits = (): boolean => props.onlyWhenTruncated && !cut.value;
/** Whether the tooltip is kept shut, by `disabled` or because its text fits. */
const shut = (): boolean => props.disabled || fits();

let observer: ResizeObserver | undefined;
let observed: HTMLElement | null = null;
let fonts: FontFaceSet | undefined;
let alive = true;

function measure(): void {
    const el = triggerEl;
    if (!props.onlyWhenTruncated || !el) {
        cut.value = false;
        // Measured again from nothing when the prop is turned on, so that an open tooltip is not
        // read as "measured and fits" before the new measurement lands.
        if (!props.onlyWhenTruncated) measured.value = false;
        return;
    }
    if (decidedFor !== el) {
        // The element's own tab order, without the shell's: an element that replaces a cut
        // trigger is created with the shell's `tabindex` already on it, so that one is read off a
        // copy that does not carry it.
        decidedFor = el;
        const own = wrote ? (el.cloneNode(false) as HTMLElement) : el;
        if (wrote) own.removeAttribute('tabindex');
        stop.value = own.tabIndex < 0 && !childTabIndex;
    }
    cut.value = el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight;
    measured.value = true;
}

/**
 * One observer on the trigger alone, and a measurement when the pointer enters it or focus
 * arrives, only while the prop is on. A resize observer sees the element's box and not its
 * scroll size, so a text that became cut inside an unchanged box is caught there.
 */
function observe(): void {
    const el = props.onlyWhenTruncated ? triggerEl : null;
    if (el === observed) return;
    observer?.disconnect();
    observed?.removeEventListener('pointerenter', measure);
    observed?.removeEventListener('focusin', measure);
    observed = el;
    if (!el) return;
    el.addEventListener('pointerenter', measure);
    el.addEventListener('focusin', measure);
    if (typeof ResizeObserver === 'undefined') return;
    observer ??= new ResizeObserver(measure);
    observer.observe(el);
}

/** Measured again once the page's fonts have loaded, where the browser says when that is. */
function watchFonts(): void {
    if (fonts || !props.onlyWhenTruncated || typeof document === 'undefined') return;
    fonts = (document as { fonts?: FontFaceSet }).fonts;
    if (!fonts) return;
    fonts.addEventListener('loadingdone', measure);
    void fonts.ready?.then(() => {
        if (alive) measure();
    });
}

function track(): void {
    measure();
    observe();
    watchFonts();
}
onMounted(track);
onUpdated(track);
// Turned on: measured before the render, so the render reads the new state at once.
watch(
    () => props.onlyWhenTruncated,
    (on) => {
        if (on) track();
    },
);
onBeforeUnmount(() => {
    alive = false;
    observer?.disconnect();
    observer = undefined;
    observed?.removeEventListener('pointerenter', measure);
    observed?.removeEventListener('focusin', measure);
    observed = null;
    fonts?.removeEventListener('loadingdone', measure);
    fonts = undefined;
});
const tipId = useId();

const TRIGGER_STATE = [
    'aria-describedby',
    'aria-labelledby',
    'data-state',
    'ariaDescribedby',
    'ariaLabelledby',
    'dataState',
];

/** `own` and `extra` as one space-separated list of ids, the consumer's first. */
function ids(own: unknown, extra: string | undefined): string | undefined {
    const list = [typeof own === 'string' ? own.trim() : '', extra ?? ''].filter(Boolean);
    return list.length > 0 ? list.join(' ') : undefined;
}

/**
 * The vnodes of `nodes` with the trigger's wiring written onto them, as `PopoverPanel` does for its
 * trigger: the library merges a child's attributes over its own, so the child is given the final
 * value. `data-state` is taken off it (the shell owns it). The child's own `aria-describedby` and
 * `aria-labelledby` stay, and the tooltip's id is appended to the one that names it: the open
 * tooltip to the description, or the always-present hidden copy to the label (the engine's own
 * description is then not added, because a label is read once).
 */
function wired(nodes: VNode[], describedBy: (own: unknown) => string | undefined): VNode[] {
    return nodes.flatMap((node) => {
        if (!isVNode(node) || node.type === Comment) return [node];
        if (node.type === Fragment && Array.isArray(node.children)) {
            return wired(node.children as VNode[], describedBy);
        }
        // The trigger's element, for the measurement: a ref of the shell's own beside the child's.
        const clone = cloneVNode(node, { ref: setTrigger }, true);
        const own = { ...(node.props ?? {}) };
        childTabIndex = own.tabindex !== undefined || own.tabIndex !== undefined;
        const labelled = own['aria-labelledby'] ?? own.ariaLabelledby;
        const described = own['aria-describedby'] ?? own.ariaDescribedby;
        for (const name of TRIGGER_STATE) delete own[name];
        clone.props = {
            ...own,
            'aria-describedby': describedBy(described),
            'aria-labelledby':
                props.as === 'label' && !fits() ? ids(labelled, nameId) : ids(labelled, undefined),
        };
        wrote = stop.value && cut.value;
        if (wrote) clone.props.tabindex = '0';
        // Make the renderer diff every prop and ignore the compiled list of dynamic ones, so the
        // removed names are not patched back (the popover shell's reasoning, unchanged).
        if (clone.patchFlag > 0) clone.patchFlag |= 16;
        (clone as unknown as { dynamicProps: string[] | null }).dynamicProps = null;
        return [clone];
    });
}

/**
 * The trigger around the `trigger` slot, built here so that reka's `as-child` merge sees the
 * slot's own vnodes and not a wrapper (see `PopoverPanel`).
 */
const Trigger: FunctionalComponent = (_props, { slots }) =>
    h(TooltipTrigger, { asChild: true }, () => [
        h(EngineChild, { asChild: true, consumer: {} }, () =>
            wired(slots.default?.() ?? [], (own) =>
                ids(own, props.as === 'description' && open.value && !shut() ? tipId : undefined),
            ),
        ),
    ]);

/**
 * The tooltip's own look and size: the inverted pairing (`--background` on `--foreground`), a
 * 6px radius, 12px type, on the top layer. The fade is the opening one (`delayed-open`) and is
 * off under reduced motion. A hover open always fades, even inside the skip window, where it only
 * skips the wait; only an open by keyboard focus is instant and has no fade.
 */
const TIP =
    'z-60 w-max max-w-60 rounded-md bg-foreground px-[9px] py-[5px] text-xs leading-[1.35] font-medium break-words text-background select-none motion-safe:data-[state=delayed-open]:animate-in motion-safe:data-[state=delayed-open]:fade-in-0';

/** The pointer: a triangle on the tooltip's own fill. */
const POINTER = 'fill-foreground';

/**
 * The text of the open tooltip, which the engine writes into the hidden copy a screen reader
 * announces. The engine reads it from the element before its text is in the document and says
 * nothing; it is read here, from the span that holds the content, after each render, and handed
 * over as the engine's `aria-label`.
 */
const spoken = ref('');
function say(vnode: VNode): void {
    spoken.value = (vnode.el as HTMLElement | null)?.textContent?.trim() ?? '';
}

/** What the family's one skip window says: no wait for a neighbour just after a close. */
const wait = () => (skipWindow.skipping.value ? 0 : props.delay);

const instance = getCurrentInstance();

/**
 * Whether the caller gave `open` and no `update:open` listener. The model would then take the
 * user's request as its own local value, and the tooltip would close although the caller still
 * says open; a controlled prop is the truth, as it is in the React family, so nothing is written.
 */
function heldByProp(): boolean {
    const given = instance?.vnode.props ?? {};
    return given.open !== undefined && !('onUpdate:open' in given);
}

function onOpenChange(next: boolean): void {
    if (props.onlyWhenTruncated && !props.disabled) {
        // Measured again as the engine asks, so a text that became cut since the last
        // measurement opens, and one that now fits does not.
        if (next) measure();
        if (fits() && !open.value) return;
    }
    if (!next) skipWindow.closed();
    if (heldByProp()) return;
    open.value = next;
}

// Disabling an open tooltip closes the shell's own state too, and reports it, so that enabling it
// again does not show a tooltip nobody is on the trigger for. It runs at mount as well, so a
// tooltip that mounts open and disabled is closed and reported at once.
// A tooltip whose text is found to fit is closed the same way, once it has been measured.
// Not on a server: the skip window there is module state every request would share, and its
// timer would outlive the render. The server draws such a tooltip shut anyway (`shut()`), which
// is what the client's first render draws once its own setup has closed it.
watch(
    () => props.disabled || (props.onlyWhenTruncated && measured.value && !cut.value),
    (now) => {
        if (typeof document === 'undefined') return;
        if (now && open.value) onOpenChange(false);
    },
    { immediate: true },
);
</script>

<template>
    <TooltipProvider :delay-duration="wait()" :skip-delay-duration="0">
        <TooltipRoot
            :open="open && !shut()"
            :delay-duration="wait()"
            :disabled="props.disabled"
            @update:open="onOpenChange"
        >
            <Trigger><slot name="trigger" /></Trigger>
            <span v-if="as === 'label' && !fits()" :id="nameId" hidden data-slot="tooltip-name"
                ><slot name="content"
            /></span>
            <TooltipPortal v-bind="portal">
                <TooltipContent
                    v-bind="$attrs"
                    data-slot="tooltip"
                    :side="side"
                    :align="align"
                    :side-offset="sideOffset"
                    :aria-label="spoken"
                    :class="cn(TIP, props.class)"
                >
                    <span :id="tipId" @vue:mounted="say" @vue:updated="say"
                        ><slot name="content"
                    /></span>
                    <TooltipArrow :class="POINTER" :width="12" :height="6" />
                </TooltipContent>
            </TooltipPortal>
        </TooltipRoot>
    </TooltipProvider>
</template>
