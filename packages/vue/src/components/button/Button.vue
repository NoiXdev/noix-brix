<script setup lang="ts">
import type { PrimitiveProps } from 'reka-ui';
import type { FunctionalComponent, HTMLAttributes, VNode } from 'vue';
import type { ButtonVariants } from '.';
import { Primitive } from 'reka-ui';
import { computed, Fragment, h, mergeProps, Text, useAttrs } from 'vue';
import { cn } from '../../lib/cn';
import Spinner from '../spinner/Spinner.vue';
import { Tooltip } from '../tooltip';
import { buttonVariants } from '.';
import {
    busyButtonClass,
    busySpinnerClass,
    isBusySquare,
    refuseKey,
    refusePointer,
    refusePress,
} from './busy';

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
     * How the button is drawn: `default`, `outline`, `secondary`, `ghost`, `destructive`, `link` or
     * `brand`.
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
    class?: HTMLAttributes['class'];
}

// The attributes are bound by hand on the drawn element, in the place Vue's fallthrough put them,
// so that the tooltip, a root with no element of its own, can wrap it.
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<Props>(), {
    as: 'button',
    loading: false,
    tooltip: false,
});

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
const Content: FunctionalComponent<{ busy: boolean; square: boolean; spinnerClass: string }> = (
    own,
    { slots },
) => [
    ...(own.busy
        ? [h(Spinner, { key: 'spinner', 'data-icon': 'inline-start', class: own.spinnerClass })]
        : []),
    h(
        Fragment,
        { key: 'content' },
        own.busy && own.square ? wrapText(slots.default?.()) : slots.default?.(),
    ),
];
Content.props = ['busy', 'square', 'spinnerClass'];

/** The name the tooltip shows: the button's own `aria-label`, when it asks for one and has one. */
function tipName(): string | null {
    const name = attrs['aria-label'];
    return props.tooltip && typeof name === 'string' && name.trim() !== '' ? name : null;
}

/**
 * The drawn element, with its own attributes in the order the template wrote them, the consumer's
 * after them (where fallthrough put them) and, under a tooltip, the tooltip's wiring last. Its
 * `aria-label` stays behind when the tooltip names the button.
 */
const Drawn: FunctionalComponent = (_own, { attrs: wiring, slots }) => {
    const consumer: Record<string, unknown> = { ...attrs };
    if (tipName() !== null) delete consumer['aria-label'];
    // The tooltip's trigger writes a `type` of `undefined` on a child it does not draw; a name it
    // gives no value takes nothing away from the button.
    const given = Object.fromEntries(Object.entries(wiring).filter(([, v]) => v !== undefined));
    return h(
        Primitive,
        mergeProps(
            {
                'data-slot': 'button',
                'data-variant': props.variant,
                'data-size': props.size,
                as: props.as,
                asChild: props.asChild,
                'aria-busy': props.loading ? 'true' : undefined,
                'aria-disabled': props.loading ? 'true' : undefined,
                'data-loading': props.loading ? '' : undefined,
                class: cn(
                    buttonVariants({ variant: props.variant, size: props.size }),
                    props.loading && busyButtonClass(props.size, props.asChild),
                    props.class,
                ),
                ...defaultType.value,
                ...(props.loading ? BUSY_GUARD : {}),
            },
            consumer,
            given,
        ),
        () =>
            props.asChild
                ? slots.default?.()
                : h(
                      Content,
                      {
                          busy: props.loading,
                          square: isBusySquare(props.size),
                          spinnerClass: busySpinnerClass(props.size),
                      },
                      () => slots.default?.(),
                  ),
    );
};
Drawn.inheritAttrs = false;
</script>

<template>
    <Tooltip v-if="tipName() !== null" as="label">
        <template #trigger>
            <Drawn><slot /></Drawn>
        </template>
        <template #content>{{ tipName() }}</template>
    </Tooltip>
    <Drawn v-else><slot /></Drawn>
</template>
