<script setup lang="ts">
import type { PrimitiveProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import type { ButtonVariants } from '.';
import { Primitive } from 'reka-ui';
import { cn } from '../../lib/cn';
import Spinner from '../spinner/Spinner.vue';
import { buttonVariants } from '.';

/**
 * A button for an action, in one of several variants and sizes.
 *
 * **Loading.** `loading` says a request the button started is running. The button carries
 * `aria-busy="true"`, `aria-disabled="true"` and `data-loading`, draws a small `Spinner` as its
 * first child and ignores presses: a capture-phase click listener calls `preventDefault()` and
 * `stopImmediatePropagation()`, so neither a form submit, nor a link's navigation, nor any click
 * handler of the consumer's runs, and Enter and Space on a native button end there too, because
 * the browser turns them into that click. It stays focusable and in the tab order, and it is
 * drawn at full strength: busy is not unavailable, and faded a default button's label reads 2.20
 * to 3.45 against its fill (CLAUDE.md, "Disabled"). A leading icon marked
 * `data-icon="inline-start"` is hidden while busy, so the spinner takes its place; a button with
 * no marked icon grows by the spinner and its gap. The name is unchanged and the button announces
 * nothing; saying what the request does is the caller's (a toast, a `Spinner` with words).
 * `disabled` with `loading` is natively disabled and still busy. With `as` the same holds on the
 * element drawn; with `asChild` the attributes, the classes and the guard land on the child, and
 * no spinner is drawn into it, because its content is the caller's. Without `loading` the button
 * is exactly what it was.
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

// The guard runs in the capture phase on the button itself, ahead of every bubble-phase listener
// on it (a consumer's `@click` among them), and stops the press there.
function stopPress(event: Event): void {
    event.preventDefault();
    event.stopImmediatePropagation();
}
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
                props.loading &&
                    'aria-busy:cursor-progress aria-busy:[&>[data-icon=inline-start]:not([data-slot=spinner])]:hidden',
                props.class,
            )
        "
        v-bind="props.loading ? { onClickCapture: stopPress } : {}"
    >
        <template v-if="props.loading && !asChild">
            <Spinner size="sm" data-icon="inline-start" />
            <slot />
        </template>
        <slot v-else />
    </Primitive>
</template>
