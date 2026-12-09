<script setup lang="ts">
import type { PrimitiveProps } from 'reka-ui';
import type { FunctionalComponent, HTMLAttributes } from 'vue';
import type { ButtonVariants } from '.';
import { Primitive } from 'reka-ui';
import { Fragment, h } from 'vue';
import { cn } from '../../lib/cn';
import Spinner from '../spinner/Spinner.vue';
import { buttonVariants } from '.';
import { busyButtonClass, busySpinnerClass, refuseKey, refusePointer, refusePress } from './busy';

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
 * (16px at the default size, 12px at `xs`, 14px at `sm`, 18px at `xl`). A leading icon marked
 * `data-icon="inline-start"` is hidden while busy and the spinner takes its place, so a button
 * whose icon is unsized keeps its exact width; an unmarked label gains the spinner and its gap,
 * 20px at the default size. On the four `icon` sizes the spinner replaces the glyph: every other
 * child stays in the DOM, visually hidden and out of the flow, so a name it carries is still
 * read, and the square keeps its size. The slot content is not mounted again when `loading`
 * flips. The name is unchanged and the button announces nothing; saying what the request does is
 * the caller's (a toast, a `Spinner` with words). `disabled` with `loading` is natively disabled
 * and still busy. With `as` the same holds on the element drawn; with `asChild` the attributes,
 * the classes and the guard land on the child, and no spinner is drawn into it, because its
 * content is the caller's. Without `loading` the button is exactly what it was.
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
    class?: HTMLAttributes['class'];
}

const props = withDefaults(defineProps<Props>(), {
    as: 'button',
    loading: false,
});

// The guard runs in the capture phase on the button itself, ahead of every listener on it (a
// consumer's among them, which Vue merges after the part's own), and stops the refused event there.
const BUSY_GUARD = {
    onClickCapture: refusePress,
    onAuxclickCapture: refusePress,
    onKeydownCapture: refuseKey,
    onPointerdownCapture: refusePointer,
};

// The content, with the spinner before it while busy. Both are keyed, so a flip of `loading`
// adds or removes the spinner and leaves the slot content mounted, and a button that is not busy
// draws nothing more than its slot.
const Content: FunctionalComponent<{ busy: boolean; spinnerClass: string }> = (own, { slots }) => [
    ...(own.busy
        ? [h(Spinner, { key: 'spinner', 'data-icon': 'inline-start', class: own.spinnerClass })]
        : []),
    h(Fragment, { key: 'content' }, slots.default?.()),
];
Content.props = ['busy', 'spinnerClass'];
</script>

<template>
    <Primitive
        data-slot="button"
        :data-variant="variant"
        :data-size="size"
        :as="as"
        :as-child="asChild"
        :aria-busy="props.loading ? 'true' : undefined"
        :aria-disabled="props.loading ? 'true' : undefined"
        :data-loading="props.loading ? '' : undefined"
        :class="
            cn(
                buttonVariants({ variant, size }),
                props.loading && busyButtonClass(size),
                props.class,
            )
        "
        v-bind="props.loading ? BUSY_GUARD : {}"
    >
        <slot v-if="asChild" />
        <Content v-else :busy="props.loading" :spinner-class="busySpinnerClass(size)">
            <slot />
        </Content>
    </Primitive>
</template>
