<script setup lang="ts">
import type { PrimitiveProps } from 'reka-ui';
import type { Component, FunctionalComponent, HTMLAttributes, SetupContext, VNode } from 'vue';
import type { ButtonVariants } from '.';
import { Primitive } from 'reka-ui';
import {
    computed,
    Fragment,
    getCurrentInstance,
    h,
    mergeProps,
    onBeforeUnmount,
    onMounted,
    onUpdated,
    ref,
    Text,
    useAttrs,
    useId,
} from 'vue';
import { cn } from '../../lib/cn';
import Spinner from '../spinner/Spinner.vue';
import { Tooltip } from '../tooltip';
import { buttonVariants } from '.';
import {
    busyButtonClass,
    busySpinnerClass,
    isBusySquare,
    joinIds,
    reasonButtonClass,
    reasonOf,
    refuseKey,
    refusePointer,
    refusePress,
} from './busy';
import type { ButtonPassThrough } from '../../lib/passThrough';

/**
 * A button for an action, in one of several variants and sizes.
 *
 * **Loading.** `loading` says a request the button started is running. The button carries
 * `aria-busy="true"`, `aria-disabled="true"` and `data-loading`, draws a `Spinner` as its first
 * child and does nothing a press or a key would start. Capture-phase listeners on the button,
 * bound only while busy, refuse: the click and the middle click (`auxclick`), with their default,
 * so neither a form submit nor a link's navigation, in a new tab or not, happens; Enter and Space,
 * with their default (the click a browser makes of them); ArrowDown and ArrowUp; and the pointer
 * going down, which keeps its default, so a press still focuses the button. A refused event goes
 * no further: no listener on the button runs after the guard, the consumer's own `@click`,
 * `@keydown`, `@pointerdown` and their `.capture` forms included, and nothing bubbles from it, so
 * a menu, a select or a popover trigger the button is the child of opens nothing either. This
 * is the one place a part's own listener runs before the consumer's (ADR 0025, `GUARD_FIRST`):
 * a handler that ran first could not be told the press was refused. A capture-phase listener on
 * an ancestor, the document or the window has already seen the event by then, with
 * `defaultPrevented` still `false`. Tab, Shift+Tab and Escape pass, and so do hover and focus, so
 * a tooltip over the button still opens.
 *
 * It stays focusable and in the tab order, and it is drawn at full strength: busy is not
 * unavailable, and faded a default button's label reads 2.20 to 3.45 against its fill
 * (CLAUDE.md, "Disabled"). The spinner takes the box the button draws an unsized glyph at
 * (16px at the default size, 12px at `xs`, 14px at `sm`, 18px at `xl`) and draws its arc 1px
 * inside it, 14px at the default size as the approved page draws it. A leading icon marked
 * `data-icon="inline-start"` is hidden while busy and the spinner takes its place, so a button
 * whose icon is unsized keeps its exact width; an unmarked label gains the spinner and its gap,
 * 20px at the default size. On the four `icon` sizes the spinner replaces the glyph: every other
 * child stays in the DOM, visually hidden and out of the flow, so a name it carries is still
 * read, and the square keeps its size; a bare text among them (`×`, a digit) is wrapped in a
 * `span` while busy, so it is hidden the same way. The slot content is not mounted again when
 * `loading` flips. The name is unchanged and the button announces nothing; saying what the
 * request does is the caller's (a toast, a `Spinner` with words). `disabled` with `loading` is
 * natively disabled and still busy. With `as` the same holds on the element drawn; with
 * `asChild` the attributes, the cursor class and the guard land on the child, and no spinner is
 * drawn into it and nothing of it is hidden, because its content is the caller's. Without
 * `loading` the button is exactly what it was.
 *
 * **Disabled with a reason.** `disabledReason` disables the button and says why, and a reason
 * that is not empty wins over a native `disabled` beside it, which is then not written. The button
 * is `aria-disabled="true"` and `data-disabled-reason`, stays focusable and in the tab order, and
 * refuses what `loading` refuses, with the same capture-phase guard, so no consumer listener for a
 * click, a middle click, Enter, Space, ArrowDown, ArrowUp or the pointer going down runs, a form is
 * not submitted, a link is not followed and a menu or popover trigger opens nothing. The reason is
 * a hidden element inside the button, after its content (`hidden`, `data-slot="button-reason"`),
 * so it is no part of the name, and its id follows the consumer's own in `aria-describedby`; it is
 * shown in a tooltip on hover and on keyboard focus, as a description and never the name, so with
 * `tooltip` beside it the `aria-label` stays on the button and the tooltip shows the reason. The
 * open tooltip is not added to the description, so the reason is read once. The tooltip does not
 * wrap the button: it is anchored to it from inside, so a reason that arrives, changes or leaves
 * leaves the button and its content mounted and the focus where it was, as a flip of `loading`
 * does. The reason's id is taken only while a reason is there, so the button reaches its
 * description a render after the reason arrives, and without one no id is taken. With `asChild`
 * the content is the caller's and nothing is put inside it: the reason is then an element after
 * the child, the child is the tooltip's trigger, and a reason that arrives or leaves mounts the
 * child again. The fade is the approved page's proposal B and is keyed on the reason, never on
 * `aria-disabled` (which `loading` also writes): the element is not given `opacity-50`; each
 * variant's fill, edge and ink are drawn at half strength, a glyph drawn in the ink with them, so
 * the focus ring the button draws stays whole; `cursor: not-allowed`, no hover fill and no press
 * movement. A reason beside `loading` wins: the button is faded and not busy. An empty or blank
 * string is no reason, and without one the button is exactly what it was.
 *
 * **Type.** A native `<button>` the family draws carries `type="button"` unless the consumer
 * gives a `type` of its own, so a button inside a `<form>` no longer submits it by default: a
 * button that should submit says `type="submit"`. This changed: before it, a bare `Button` in a
 * form was the browser's implicit submit. With `as` naming another element, or with `asChild`,
 * no `type` is written.
 *
 * **Its own tooltip.** `tooltip` gives an icon-only button a tooltip that shows its accessible
 * name on hover and on keyboard focus, from the button's own `aria-label`. The tooltip names the
 * button (`Tooltip as="label"`): the `aria-label` moves to the tooltip's hidden copy, which
 * `aria-labelledby` points at, so the name is read once and the open tooltip is not also a
 * description. Without an `aria-label` there is nothing to show, and `tooltip` draws nothing:
 * the button is exactly what it was. Every other attribute and listener stays on the button.
 *
 * @slot default - - The button's content: a label, a glyph or both.
 */

interface Props extends PrimitiveProps {
    /**
     * How the button is drawn: `default`, `outline`, `secondary`, `ghost`, `destructive`,
     * `destructive-solid`, `warning`, `link` or `brand`. `destructive-solid`, and `destructive`
     * under the pointer, draw `--destructive-foreground` on a solid `--destructive`, an optional
     * role a theme may bind; unbound it is `--background`.
     */
    variant?: ButtonVariants['variant'];
    /**
     * The button's height and padding; the `icon` sizes make a square button for a single glyph.
     */
    size?: ButtonVariants['size'];
    /**
     * A request the button started is running: busy, presses ignored, a leading spinner, full
     * strength and still focusable.
     */
    loading?: boolean;
    /**
     * Shows the button's `aria-label` in a tooltip on hover and on keyboard focus, as its name,
     * for an icon-only button. Without an `aria-label` it draws nothing.
     */
    tooltip?: boolean;
    /**
     * Disables the button and says why: focusable, presses refused, faded at half strength, the
     * reason a description shown in a tooltip. Wins over `disabled` and `loading`.
     */
    disabledReason?: string;
    class?: HTMLAttributes['class'];
}

// The attributes are bound by hand on the drawn element, in the place Vue's fallthrough put them,
// so that the tooltip, a root with no element of its own, can wrap it.
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<Props & /* @vue-ignore */ ButtonPassThrough>(), {
    as: 'button',
    loading: false,
    tooltip: false,
    disabledReason: undefined,
});

/** The reason the button is disabled, or `null`. */
const reason = computed(() => reasonOf(props.disabledReason));
/** Busy only while loading with no reason: a reason wins. */
const busy = computed(() => props.loading && reason.value === null);

// A native button names `type="button"` so that it does not submit a form it sits in. A
// consumer's own `type` is a fallthrough attribute and wins; the key is left out altogether
// then, so a button that already named its type draws its attributes in the order it did.
const attrs = useAttrs();
const defaultType = computed(() =>
    !props.asChild && props.as === 'button' && attrs.type === undefined ? { type: 'button' } : {},
);

// The guard runs in the capture phase on the button itself, ahead of every listener on it (a
// consumer's among them, which Vue merges after the part's own), and stops the refused event there.
const BUSY_GUARD = {
    onClickCapture: refusePress,
    onAuxclickCapture: refusePress,
    onKeydownCapture: refuseKey,
    onPointerdownCapture: refusePointer,
};

// A bare text the slot draws, wrapped in a span so that a busy square's rule, which reaches
// element children only, hides it as it hides a glyph. Elements are passed through as they are,
// so they stay mounted when `loading` flips; a fragment is rebuilt only when it holds such a text.
function wrapText(nodes: VNode[] | undefined): VNode[] {
    return (nodes ?? []).map((node) => {
        if (node.type === Text) {
            return String(node.children).trim() === '' ? node : h('span', String(node.children));
        }
        if (node.type === Fragment && Array.isArray(node.children)) {
            const inner = node.children as VNode[];
            const wrapped = wrapText(inner);
            return wrapped.some((child, i) => child !== inner[i])
                ? h(Fragment, { key: node.key ?? undefined }, wrapped)
                : node;
        }
        return node;
    });
}

// The content, with the spinner before it while busy. Both are keyed, so a flip of `loading`
// adds or removes the spinner and leaves the slot content mounted, and a button that is not busy
// draws nothing more than its slot. A busy square also wraps a bare text of its slot.
// With a reason, the reason's parts follow the content, keyed as well, so a reason that arrives or
// leaves leaves the slot content mounted too.
const Content: FunctionalComponent<{
    busy: boolean;
    square: boolean;
    spinnerClass: string;
    reasoned: boolean;
    tip: boolean;
}> = (own, { slots }) => [
    ...(own.busy
        ? [h(Spinner, { key: 'spinner', 'data-icon': 'inline-start', class: own.spinnerClass })]
        : []),
    h(
        Fragment,
        { key: 'content' },
        own.busy && own.square ? wrapText(slots.default?.()) : slots.default?.(),
    ),
    ...(own.reasoned ? [h(ReasonParts, { key: 'reason', tip: own.tip })] : []),
];
Content.props = ['busy', 'square', 'spinnerClass', 'reasoned', 'tip'];

/** The button's own `aria-label`, when it asks for a tooltip and has a name to show in one. */
function tipLabel(): string | null {
    const name = attrs['aria-label'];
    return props.tooltip && typeof name === 'string' && name.trim() !== '' ? name : null;
}

/** The name the tooltip shows, when it names the button: never beside a reason. */
function tipName(): string | null {
    return reason.value === null ? tipLabel() : null;
}

/**
 * The id of the reason's hidden element, taken by that element's own component while a reason is
 * there, so a button without one takes no id and every other id on the page stays what it was.
 */
const reasonId = ref<string | null>(null);

/**
 * The drawn element, with its own attributes in the order the template wrote them, the consumer's
 * after them (where fallthrough put them) and, under a tooltip, the tooltip's wiring last. Its
 * `aria-label` stays behind when the tooltip names the button.
 */
const Drawn: FunctionalComponent<{ reasonId?: string }> = (own, { attrs: wiring, slots }) => {
    const consumer: Record<string, unknown> = { ...attrs };
    if (tipName() !== null) delete consumer['aria-label'];
    // A reason wins over a native `disabled`, which would take the button out of the tab order.
    if (reason.value !== null) delete consumer.disabled;
    const describedBy = own.reasonId ?? reasonId.value;
    // The tooltip's trigger writes a `type` of `undefined` on a child it does not draw; a name it
    // gives no value takes nothing away from the button.
    const given = Object.fromEntries(Object.entries(wiring).filter(([, v]) => v !== undefined));
    const refused = busy.value || reason.value !== null;
    return h(
        Primitive,
        mergeProps(
            {
                'data-slot': 'button',
                'data-variant': props.variant,
                'data-size': props.size,
                as: props.as,
                asChild: props.asChild,
                'aria-busy': busy.value ? 'true' : undefined,
                'aria-disabled': refused ? 'true' : undefined,
                'data-loading': busy.value ? '' : undefined,
                class: cn(
                    buttonVariants({ variant: props.variant, size: props.size }),
                    busy.value && busyButtonClass(props.size, props.asChild),
                    reason.value !== null && reasonButtonClass(props.variant),
                    props.class,
                ),
                ...defaultType.value,
                ...(refused ? BUSY_GUARD : {}),
            },
            consumer,
            given,
            // Last, so the description is the consumer's ids and the reason's, and the open
            // tooltip, which the wiring would add, is not: the reason is read once.
            reason.value !== null
                ? {
                      'data-disabled-reason': '',
                      ...(describedBy
                          ? { 'aria-describedby': joinIds(attrs['aria-describedby'], describedBy) }
                          : {}),
                  }
                : {},
        ),
        () =>
            props.asChild
                ? slots.default?.()
                : h(
                      Content,
                      {
                          busy: busy.value,
                          square: isBusySquare(props.size),
                          spinnerClass: busySpinnerClass(props.size),
                          reasoned: reason.value !== null,
                          // Under the `tooltip` wrapper, that tooltip shows the reason instead.
                          tip: tipLabel() === null,
                      },
                      () => slots.default?.(),
                  ),
    );
};
Drawn.inheritAttrs = false;
Drawn.props = ['reasonId'];

/**
 * The tooltip's trigger for a reason drawn inside the button: it draws nothing of its own and hands
 * the engine the button it sits in, the element its own comment node is a child of, so the
 * tooltip opens and is placed against the button without wrapping it. A wrapper would make a
 * reason that arrives or leaves mount the button again, and the focus on it would be lost. The
 * engine's listeners, which reach it as attributes, are bound on the button.
 */
const ReasonAnchor: Component = {
    inheritAttrs: false,
    setup(_own: unknown, { attrs: given, expose }: SetupContext) {
        const self = getCurrentInstance();
        const host = (): HTMLElement | null =>
            (self?.vnode.el as Node | null | undefined)?.parentElement ?? null;
        // The engine and the shell read the trigger's element from `$el`.
        expose({
            get $el() {
                return host();
            },
        });
        let bound: [HTMLElement, string, EventListener][] = [];
        function unbind(): void {
            for (const [el, type, fn] of bound) el.removeEventListener(type, fn);
            bound = [];
        }
        function bind(): void {
            unbind();
            const el = host();
            if (!el) return;
            for (const [key, value] of Object.entries(given)) {
                if (!/^on[A-Z]/.test(key)) continue;
                const type = key.slice(2).toLowerCase();
                for (const fn of [value].flat()) {
                    if (typeof fn !== 'function') continue;
                    el.addEventListener(type, fn as EventListener);
                    bound.push([el, type, fn as EventListener]);
                }
            }
        }
        onMounted(bind);
        onUpdated(bind);
        onBeforeUnmount(unbind);
        return () => null;
    },
};

/**
 * A reason's parts inside the button: its hidden element, which the button's `aria-describedby`
 * names (`hidden`, so it is no part of the button's name), and the tooltip that shows it on hover
 * and on keyboard focus, unless the `tooltip` wrapper shows it. The id is taken here, so only a
 * button with a reason takes one.
 */
const ReasonParts: Component = {
    props: ['tip'],
    setup(own: Record<string, unknown>) {
        const id = useId();
        reasonId.value = id;
        onBeforeUnmount(() => {
            if (reasonId.value === id) reasonId.value = null;
        });
        return () => [
            ...(own.tip
                ? [
                      h(Tooltip, null, {
                          trigger: () => h(ReasonAnchor),
                          content: () => reason.value,
                      }),
                  ]
                : []),
            h('span', { id, hidden: true, 'data-slot': 'button-reason' }, reason.value ?? ''),
        ];
    },
};

/**
 * The button drawn with `asChild` and a reason, whose content is the caller's, so nothing can be
 * put inside it: the button as a tooltip's trigger, the reason as the tooltip's text, and the
 * reason's own hidden element after it. A reason that arrives or leaves mounts the child again.
 */
const Reasoned: Component = {
    inheritAttrs: false,
    setup(_own: unknown, { slots }: SetupContext) {
        const id = useId();
        return () => [
            h(Tooltip, null, {
                trigger: () => h(Drawn, { reasonId: id }, () => slots.default?.()),
                content: () => reason.value,
            }),
            h('span', { id, hidden: true, 'data-slot': 'button-reason' }, reason.value ?? ''),
        ];
    },
};
</script>

<template>
    <Reasoned v-if="reason !== null && props.asChild"><slot /></Reasoned>
    <Tooltip v-else-if="tipLabel() !== null" :as="reason === null ? 'label' : 'description'">
        <template #trigger>
            <Drawn><slot /></Drawn>
        </template>
        <template #content>{{ reason ?? tipLabel() }}</template>
    </Tooltip>
    <Drawn v-else><slot /></Drawn>
</template>
