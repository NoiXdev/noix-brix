<script setup lang="ts">
import { DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { computed, useAttrs, watch } from 'vue';
import { cn } from '../../lib/cn';
import {
    DIALOG_EDGE_TRANSITION,
    DIALOG_EDGES,
    edgeTakesWidth,
    type DialogEdge,
} from './dialogEdges';
import { DEFAULT_DIALOG_SIZE, DIALOG_SIZES, type DialogSize } from './dialogSizes';
import { TOAST_HOST_ATTRIBUTE } from './toastHost';

/**
 * The overlay composition with nothing on it: a panel over a scrim, and no padding, no grid, no
 * gap, no header row and no close button. `Dialog` is this plus its chrome; a surface that wants
 * none of that — a command window, which is a search field and a list and has no heading — mounts
 * this and draws what it wants. Controlled: `open` in, `update:open` out, and no trigger.
 *
 * **This is the overlay composition the rest of the package builds on**: reka's `DialogRoot`
 * around a `DialogPortal` holding a `DialogOverlay` and a `DialogContent`. The portal has no
 * `to`, so the surface lands as a child of `document.body`, which is also the only place the
 * playground's contrast walk can see it (a portal aimed at a container inside the application
 * shell is invisible to it). Reka stacks layers itself: with two dialogs open, Escape and an
 * outside press reach the innermost only, and focus goes back to whatever held it when that
 * dialog opened — `Dialog.test.ts` drives both rather than assuming them.
 *
 * COLOUR. The panel is `--popover`: the role for a surface that floats over the page. It is
 * the same colour as `--card` in all six theme/mode pairs, so the choice moves no pixel and
 * is made on meaning. It is **not** `--background`, and that matters in dark, where the
 * popover is lighter than the page: every figure for text inside the panel is taken against
 * the panel.
 *
 * THE SCRIM is a fixed swatch, deliberately. `bg-black/40` is the one fixed-palette utility
 * left in this family: a scrim's whole job is to darken whatever is behind it, and black is
 * the end of the scale in both modes. There is no `--overlay` role, and no pair in the gate
 * could express one — a pair is ink on a ground, and a scrim is neither. The measurements
 * and the reasoning are in the task report for this port; the short form is that no scrim
 * colour at any alpha separates a dark panel from a dark page by 3:1 (black itself tops out
 * at 1.26), so the role would be a colour nothing can check that changes nothing in dark.
 *
 * NAME IT. Reka names a dialog from a `DialogTitle` it finds in the content, and a surface
 * with no heading has none. Give it a `label`, drawn as a visually hidden title, or render a
 * `DialogTitle` of your own in the slot; a surface that has neither is announced as "dialog"
 * and nothing else. (`Dialog` warns about this in development; the surface does not, because it
 * cannot see a title nested inside a component of yours.)
 *
 * DESCRIPTION. Reka generates an `aria-describedby` id on every dialog and logs its "Missing
 * `Description`" warning when nothing in the content carries that id. The surface keeps the id by
 * default, so a surface that draws a `DialogDescription` is linked without being asked, and one
 * that draws it wrongly is warned about, in development, rather than left unlinked in silence.
 * A surface that draws no description passes `:described="false"`, which clears the id and the
 * warning with it. A consumer's own `aria-describedby` attribute is never erased, whatever
 * `described` says. A surface that describes itself with *visible* text, not a `DialogDescription`,
 * links it with its own `aria-describedby`.
 *
 * ROLE. A consumer's `role="alertdialog"` replaces reka's `role="dialog"`: attributes are
 * merged after reka's own, and `Dialog.test.ts` mounts it, on the surface and on `Dialog`, to prove it. There is no `role` prop.
 * **Pass it conditionally**: a `role` attribute whose value is `undefined` is still a present key
 * in the attributes spread here, and erases reka's `role="dialog"` rather than falling back to
 * it. Spread an object only when you have a role (`v-bind="cond ? { role: 'alertdialog' } : {}"`).
 *
 * `class` reaches the panel only; the overlay takes none. It merges after the surface's own
 * classes, so a caller's `max-w-sm` wins over the `size` step's width. `size` names the width
 * (see `dialogSizes.ts`); it is the one axis the surface takes.
 */
// The root is reka's renderless DialogRoot, so fallthrough attributes (a data-testid) would be
// dropped; they belong on the content element.
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<{
        open: boolean;
        class?: HTMLAttributes['class'];
        /**
         * Keeps the dialog open on Escape and on a click outside, for content a slip must not lose.
         * A control of the caller's own still closes it.
         */
        persistent?: boolean;
        /**
         * Names a surface that draws no heading of its own, as a visually hidden title.
         * A surface whose slot renders its own `DialogTitle` needs none.
         */
        label?: string;
        /**
         * Says whether anything in this surface describes it. Reka generates an
         * `aria-describedby` id on every dialog; the default keeps it, so a surface that draws a
         * description is linked without being asked. A surface that draws none passes `false`,
         * which clears the id and with it reka's "Missing `Description`" warning.
         */
        described?: boolean;
        /**
         * The panel's width, as a named step of `DIALOG_SIZES`. Width only: the panel's maximum
         * height is fixed and there is no height prop. The default is the width the dialog has
         * always had. A caller's own `class` still wins over the step. A top or bottom edge is
         * full width and ignores it, with a development warning; cap such a sheet with
         * `class="max-w-md"` instead.
         */
        size?: DialogSize;
        /**
         * Draws the panel from an edge instead of the middle. Absent is the centred dialog, which
         * is not the same as `'end'`: see `dialogEdges.ts`. The size step governs a side panel
         * (`start`, `end`) and is ignored by a top or bottom one.
         */
        edge?: DialogEdge;
    }>(),
    { described: true },
);
const emits = defineEmits<{
    (e: 'update:open', value: boolean): void;
    /**
     * reka's own, forwarded: it fires once the content has mounted and reka is
     * about to focus its first focusable element. A caller that wants the focus
     * elsewhere (a destructive dialog putting it on the way out) calls
     * preventDefault() here and focuses its own element.
     */
    (e: 'openAutoFocus', event: Event): void;
    /**
     * reka's own, forwarded: it fires as the content goes away and reka is about to hand the
     * focus back. A dialog opened from a plain button has no trigger for reka to return it to
     * (the focus would fall to the page), so a caller calls preventDefault() here and focuses
     * the element it was opened from.
     */
    (e: 'closeAutoFocus', event: Event): void;
}>();
defineSlots<{ default?: () => unknown }>();

// The toast stack sits outside the dialog (see the toast host). Reaching for a toast's close
// button or link while a dialog is open is not "clicking outside": it must not dismiss the
// dialog and lose its input. The toast host marks itself with `TOAST_HOST_ATTRIBUTE`.
function onInteractOutside(event: Event): void {
    const detail = (event as CustomEvent<{ originalEvent?: Event }>).detail;
    const target = detail?.originalEvent?.target ?? event.target;
    if (
        props.persistent ||
        (target instanceof Element && target.closest(`[${TOAST_HOST_ATTRIBUTE}]`) !== null)
    ) {
        event.preventDefault();
    }
}

function onEscapeKeyDown(event: Event): void {
    if (props.persistent) {
        event.preventDefault();
    }
}

// A consumer's own `aria-describedby` is theirs and is left alone; reka's id is cleared only when
// the caller says positively that nothing describes the surface.
const attrs = useAttrs();

// A block edge is full width, so the size step has nothing to govern and is dropped. That is the
// right behaviour, but silence plus an obvious override that misfires is a dead end, so say so in
// development. The guard is `process.env.NODE_ENV`, like `Dialog`'s name check.
const sizeIgnored = computed(
    () => props.open && props.size !== undefined && !!props.edge && !edgeTakesWidth(props.edge),
);
watch(
    sizeIgnored,
    (ignored) => {
        if (ignored && process.env.NODE_ENV !== 'production') {
            console.warn(
                `Warning: \`size\` has no effect on a \`${props.edge}\` edge, which is full width. ` +
                    'Cap it with a class such as `max-w-md` instead.',
            );
        }
    },
    { immediate: true },
);

// An edge the map does not know (a dynamic `edge="right"`) falls back to the centred dialog rather
// than leaving a `fixed` box with no insets.
const CENTRED = 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2';
const known = (): boolean => !!props.edge && props.edge in DIALOG_EDGES;
const contentAttrs = (): Record<string, unknown> => ({
    ...attrs,
    ...(props.described || 'aria-describedby' in attrs ? {} : { 'aria-describedby': undefined }),
});
</script>

<template>
    <DialogRoot :open="open" @update:open="(v: boolean) => emits('update:open', v)">
        <DialogPortal>
            <!-- The one fixed-palette colour left in this family; see the note above. -->
            <DialogOverlay
                data-testid="dialog-overlay"
                class="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
            />
            <DialogContent
                v-bind="contentAttrs()"
                :class="
                    cn(
                        'fixed z-50 max-h-[90vh] w-[95vw]',
                        'bg-popover text-popover-foreground ring-foreground/10 rounded-2xl shadow-xl ring-1 focus:outline-none',
                        known() ? DIALOG_EDGES[edge!] : CENTRED,
                        known() ? DIALOG_EDGE_TRANSITION : undefined,
                        !known() || edgeTakesWidth(edge!)
                            ? DIALOG_SIZES[size ?? DEFAULT_DIALOG_SIZE]
                            : undefined,
                        props.class,
                    )
                "
                @open-auto-focus="(e: Event) => emits('openAutoFocus', e)"
                @close-auto-focus="(e: Event) => emits('closeAutoFocus', e)"
                @interact-outside="onInteractOutside"
                @escape-key-down="onEscapeKeyDown"
            >
                <DialogTitle v-if="label" class="sr-only">{{ label }}</DialogTitle>
                <slot />
            </DialogContent>
        </DialogPortal>
    </DialogRoot>
</template>
