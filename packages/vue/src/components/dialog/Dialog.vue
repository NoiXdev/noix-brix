<script setup lang="ts">
import { DIALOG_LABELS, focusDialogTarget, type PortalTarget } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { DialogClose, DialogDescription, DialogTitle } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { onBeforeUnmount, onMounted, ref, useAttrs, useSlots, useTemplateRef, watch } from 'vue';
import { cn } from '../../lib/cn';
import { Button } from '../button';
// A cycle, deliberately: `ConfirmDialog` is a `Dialog`. Neither module reads the other while it is
// evaluated, only while it renders, so the import order does not matter.
import ConfirmDialog from '../confirm-dialog/ConfirmDialog.vue';
import { XIcon } from '../icon';
import { DIALOG_SAFE_AREA_FOOTER, DIALOG_SAFE_AREA_TOP, type DialogEdge } from './dialogEdges';
import {
    useDialogFullscreen,
    type DialogFullscreenBelow,
    type DialogInitialFocus,
} from './dialogPhone';
import type { DialogSize } from './dialogSizes';
import DialogSurface from './DialogSurface.vue';
import type { ElementPassThrough } from '../../lib/passThrough';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * A modal panel over a scrim: a title, a body that scrolls, an optional footer row and a close
 * button. Controlled — `open` in, `update:open` out — and it has no trigger of its own, so the
 * opener is whatever the caller already has.
 *
 * It is `DialogSurface` plus its chrome: the surface owns the overlay composition, the colour,
 * the scrim, `persistent`, the toast-host exception, the description wiring and the role, and
 * its docblock carries what was measured about each. `Dialog` contributes the grid, the gap and
 * the padding through the surface's `class`, so the content element is one element and carries
 * the same classes it always has. With neither a heading nor a close button there is nothing for
 * a header row to hold, so it is not drawn and the grid has two rows instead of three.
 *
 * AN EDGE IS A MODE OF THIS SAME COMPONENT. `edge` draws the panel against a side or the top or
 * bottom of the viewport instead of the middle, so a slide-over is a `Dialog` with `edge="end"`:
 * the same title, body and footer, the same props, the same events, and the header row, the
 * scrolling body and the footer are untouched. This component adds no geometry for it; it only
 * hands the prop to the surface. The two switches keep their meanings from an edge, too:
 * `hideClose` still removes only the close button, and `persistent` still holds the panel open
 * against Escape and a press outside while the close button keeps working.
 *
 * ON A PHONE, two opt-in forms, handed to the surface like `edge`: `fullscreenBelow` fills the
 * screen below a breakpoint (header, body and footer stay the grid's rows, the body scrolls
 * between them; the header clears the top safe area), and `sheet` draws a bottom sheet with a
 * handle above the header. In either, the footer adds the bottom safe area. The footer row is the
 * shipped end-aligned row that wraps. `initialFocus` names where the focus starts: `close` (the
 * close button, else the panel), `panel`, or `first-field` (the first field in the body a person
 * can see and focus, by core's rule, else the panel). Absent, the
 * engine's own choice stands, which is the close button when it is drawn. A caller's
 * `openAutoFocus` that prevents the default still wins.
 *
 * The close glyph is `close-icon`, a named slot (ADR 0013).
 *
 * THE ACCESSIBLE NAME has three routes, and one must resolve or the dialog is announced as
 * "dialog" and nothing else (a warning says so in development):
 *   - the `title` prop;
 *   - the `title` slot, for a heading that holds more than a string (a glyph beside the words);
 *   - an `aria-label` attribute, for a dialog that shows no heading. It reaches the content
 *     element because `inheritAttrs` is off, and is also passed to the surface as its `label`,
 *     drawn as a visually hidden title so reka's own title check is satisfied. **If a `title`
 *     or a `title` slot is also given, the label is ignored**: the visible heading names the
 *     dialog.
 *
 * ASKING BEFORE DISCARDING. `confirmDiscard` is for a dialog that holds input a dismissal would
 * lose. While it is true, Escape, a press outside and the close button do not ask to close: they
 * open a `ConfirmDialog` in the danger tone over this one, "Discard changes?", whose words are the
 * `dialogDiscardTitle`, `dialogDiscardKeep` and `dialogDiscardConfirm` labels of the contract.
 * "Keep editing" holds the focus as it opens, and it is what Escape and a press outside mean
 * there: the question goes and the focus goes back to where it was in this dialog. "Discard"
 * emits `discard` and then `update:open` with `false`, in that order, and the focus returns where
 * this dialog's own close returns it. A close the caller makes itself (its Save or Cancel setting
 * `open` to false) is never asked about. With `persistent`, Escape and a press outside still do
 * nothing, and the close button asks. The question is drawn only while the prop is true, so a
 * dialog without it renders exactly what it rendered before.
 *
 * `hideClose` drops the close button for a dialog that must be answered with its own buttons.
 * It does not stop Escape or a press outside from closing it: a confirm dialog wants
 * `hideClose` **and** `persistent`.
 *
 * `aria-describedby`: a consumer's own value is kept, never erased. Reka looks for its own
 * description element whenever that attribute is present, so passing one without a
 * `description` (or a `description` slot) makes reka log its "Missing `Description`" warning.
 * Give a `description` instead, or accept the warning.
 *
 * `class` reaches the panel only; the overlay takes none.
 *
 * `label` AND `described` ARE NOT ATTRIBUTES HERE. Attributes are forwarded to the surface with
 * `v-bind`, and the surface declares those two as props, which the dialog then sets itself (from
 * `aria-label` and from its description). A `label="..."` on a `Dialog` is therefore absorbed as
 * a prop and overridden: it names nothing and reaches no element, and no warning says so. Use
 * `aria-label` to name a dialog that shows no heading.
 *
 * @slot title - - The heading, in place of the `title` text: a node that holds more, such as a
 * glyph beside the words.
 * @slot description - - Read out by a screen reader and not drawn, in place of the `description`
 * text.
 * @slot default - - The body, which scrolls when it is taller than the panel.
 * @slot footer - - The row under the body, set off by a rule. Not drawn when it is not given.
 * @slot close-icon - - The close button's glyph, in place of the package's cross.
 */
// The root is reka's renderless DialogRoot, so fallthrough attributes (a data-testid) would be
// dropped; they belong on the content element.
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** Whether the dialog is open. */
            open: boolean;
            /** The heading, and the dialog's accessible name. */
            title?: string;
            /** Read out by a screen reader and not drawn. */
            description?: string;
            class?: HTMLAttributes['class'];
            /** The close button's accessible name. Defaults to the `close` label of the contract. */
            closeLabel?: string;
            /**
             * Keeps the dialog open on Escape and on a click outside, for content a slip must not lose.
             * The X and the caller's own buttons still close it.
             */
            persistent?: boolean;
            /**
             * Draws no close button. Escape and a press outside still close it: pair it with
             * `persistent` for a dialog that must be answered with its own buttons.
             */
            hideClose?: boolean;
            // | step   | class                      | width                           |
            // | ------ | -------------------------- | ------------------------------- |
            // | `sm`   | `max-w-sm`                 | 384px                           |
            // | `md`   | `max-w-md`                 | 448px                           |
            // | `lg`   | `max-w-2xl` (the default)  | 672px                           |
            // | `wide` | `max-w-4xl`                | 896px                           |
            // | `xl`   | `max-w-5xl`                | 1024px                          |
            // | `full` | `max-w-[calc(100vw-2rem)]` | the viewport less a 16px gutter |

            /**
             * The panel's width, a named step of `DIALOG_SIZES`; the surface owns it. Left out, it is
             * `lg`. Width only: there is no height prop.
             *
             * `sm` is at most 384px wide, `md` 448px, `lg` 672px, `wide` 896px and `xl` 1024px; `full` is at most the
             * viewport less a 16px gutter. Below its step's limit the panel takes 95% of the viewport's
             * width.
             *
             * The names are this package's, not Tailwind's: `sm` and `md` match Tailwind's own, but `lg`
             * is `2xl` and `xl` is `5xl`, so do not read a step as the Tailwind class of the same name.
             */
            size?: DialogSize;
            // The edges and their rules are in `dialogEdges.ts`.

            /**
             * Draws the panel from an edge instead of the middle: a slide-over is `'end'`, the trailing
             * edge. Forwarded to the surface, which owns the geometry; absent is the centred dialog, and
             * that is not the same as `'end'`. A size step governs a side panel and a top or bottom one
             * ignores it.
             */
            edge?: DialogEdge;
            /**
             * Below this breakpoint the dialog fills the screen: edge to edge, `100dvh` (which follows
             * the browser's bars, not the on-screen keyboard), no radius, the header and the footer clear
             * of the safe area. Above it the centred card, unchanged. Ignored with `edge` or `sheet`.
             */
            fullscreenBelow?: DialogFullscreenBelow;
            /**
             * Draws the dialog as a bottom sheet, a phone part: full width at every viewport, a handle
             * above the header, an 18px top radius, at most `85dvh` tall. It takes the bottom edge, so
             * `edge` is ignored beside it, and `size` is dropped, with a development warning.
             */
            sheet?: boolean;
            /**
             * Draws the sheet's handle row. `false` drops it: the grid takes no row for it and the panel
             * keeps its ordinary top padding, and everything else of the sheet stays. Ignored without
             * `sheet`.
             */
            sheetHandle?: boolean;
            /**
             * Where the focus starts as the dialog opens: `close`, `panel` or `first-field`. Absent, the
             * engine's first focusable, which is the close button when it is drawn.
             */
            initialFocus?: DialogInitialFocus;
            /**
             * Where the dialog is drawn: a selector, an element, or `null` for in place, where it is
             * declared. Forwarded to the surface; unset, the provided target, else `document.body`. See
             * `DialogSurface`.
             */
            portalTarget?: PortalTarget;
            /**
             * Asks "Discard changes?" before Escape, a press outside or the close button closes the
             * dialog; only "Discard" then asks to close. A close the caller makes itself is never asked
             * about. With `persistent`, Escape and a press outside do nothing and the close button asks.
             */
            confirmDiscard?: boolean;
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'title'>
    >(),
    { sheetHandle: true },
);
const emits = defineEmits<{
    /** Every request to open or close, with the state asked for: a dismissal asks for `false`. */
    (e: 'update:open', value: boolean): void;
    // reka's own event, forwarded.

    /**
     * Fires once the content has mounted and the dialog is
     * about to focus its first focusable element — the close X. A caller that
     * wants the focus elsewhere (a destructive dialog putting it on the way
     * out) calls preventDefault() here and focuses its own element.
     */
    (e: 'openAutoFocus', event: Event): void;
    // reka's own event, forwarded.

    /**
     * Fires as the content goes away and the dialog is about to hand the
     * focus back: to the element that held the focus as the dialog opened (a plain button
     * that opened it gets it back), or, when that element has left the document, to the trigger
     * of the menu whose row opened it. A caller that wants it elsewhere calls preventDefault()
     * here and focuses its own element; no fallback is tried then.
     */
    (e: 'closeAutoFocus', event: Event): void;
    /**
     * With `confirmDiscard`: the reader answered "Discard". Emitted with no argument, before the
     * `update:open` with `false` that asks to close.
     */
    (e: 'discard'): void;
}>();

const labels = useFamilyLabels(DIALOG_LABELS);
const fullscreen = useDialogFullscreen(props);
const bodyEl = useTemplateRef<HTMLElement>('body');
const closeButton = useTemplateRef<{ $el: HTMLElement }>('close');

// The caller's listener runs first; one that prevents the default has placed the focus itself.
function onOpenAutoFocus(event: Event): void {
    emits('openAutoFocus', event);
    if (props.initialFocus === undefined || event.defaultPrevented) {
        return;
    }
    const panel = event.target;
    if (!(panel instanceof HTMLElement)) {
        return;
    }
    event.preventDefault();
    focusDialogTarget(props.initialFocus, {
        panel,
        body: bodyEl.value,
        close: closeButton.value?.$el ?? null,
    });
}
const slots = useSlots();
const attrs = useAttrs();

// With `confirmDiscard`, a dismissal the surface reports (Escape, a press outside, the close
// button) opens the question instead of asking to close. The surface reports nothing when the
// caller sets `open` itself, which is why such a close is never asked about.
const asking = ref(false);
function onSurfaceOpen(open: boolean): void {
    if (!open && props.confirmDiscard) {
        asking.value = true;
        return;
    }
    emits('update:open', open);
}
let discarding = false;
function onDiscard(): void {
    discarding = true;
    asking.value = false;
    emits('discard');
    emits('update:open', false);
}
// The question and this dialog close together on Discard. Left alone, the question would hand the
// focus back into this dialog as it goes, and the focus would be lost with it; held here, the focus
// goes where this dialog's own close sends it. Keep editing, and a Discard the caller answered by
// keeping this dialog open, leave the question's return alone.
function onQuestionClosed(event: Event): void {
    const closing = discarding && !props.open;
    discarding = false;
    if (closing) {
        event.preventDefault();
    }
}
watch(
    () => props.open,
    (open) => {
        if (!open) asking.value = false;
    },
);
// A question the caller withdraws (`confirmDiscard` turned false while it was open) is gone, not
// set aside: turned true again, nothing is asked until the next dismissal.
watch(
    () => props.confirmDiscard,
    (confirm) => {
        if (!confirm) asking.value = false;
    },
);
// The question as a list of none or one rather than a `v-if`: a false `v-if` leaves a comment
// node in the panel, and a dialog without `confirmDiscard` renders what it rendered before.
// It is nested in the panel so that the engine stacks it over this dialog: Escape and a press
// outside reach the question only while it is open. It is portalled like any dialog, at the same
// layer (ADR 0018), and drawn after this one, so it lies on top. It is drawn where this dialog is:
// the dialog's own `portal-target` reaches the question's `Dialog` through `ConfirmDialog`, which
// hands it on, and left unset it stays unset, so both read the provided target.
const discardQuestion = (): string[] => (props.confirmDiscard ? ['discard'] : []);

// `slots` is not reactive, so a computed over it would be cached for good and a slot that
// appears later would never be seen. These are plain functions, called on every render.
const hasDescription = (): boolean => props.description != null || slots.description != null;
const hasTitleSlot = (): boolean => slots.title != null;
const ariaLabel = (): string | null => {
    const label = attrs['aria-label'];
    return typeof label === 'string' && label.trim() !== '' ? label : null;
};
const isNamed = (): boolean => !!props.title || hasTitleSlot() || ariaLabel() !== null;
const hasHeading = (): boolean => !!props.title || hasTitleSlot();
const hasHeader = (): boolean => hasHeading() || !props.hideClose;
// A sheet's handle row comes first, above the header, so it takes one more `auto` row; the panel's
// top padding is the handle row's own (`pt-0`), so the handle sits at the sheet's top edge. A sheet
// without its handle takes the rows and the padding of a dialog without one.
// Written out in full, because a class built from pieces never compiles.
const hasHandle = (): boolean => props.sheet && props.sheetHandle;
const rows = (): string => {
    if (hasHandle()) {
        return hasHeader()
            ? 'grid-rows-[auto_auto_minmax(0,1fr)_auto]'
            : 'grid-rows-[auto_minmax(0,1fr)_auto]';
    }
    return hasHeader() ? 'grid-rows-[auto_minmax(0,1fr)_auto]' : 'grid-rows-[minmax(0,1fr)_auto]';
};

// Same register as reka's own title warning, which this replaces for the two routes it cannot
// see (the slot and the label are named through `DialogTitle` below and in the surface, so reka
// stays quiet).
//
// It looks again after a grace period instead of at the moment of opening, so a title that
// arrives later (loaded from an API) does not provoke a false alarm, and it is dropped if the
// dialog closes first. The guard is reka's own, `process.env.NODE_ENV`, so both halves of this
// dialog agree about what development means and a consumer's production build stays silent
// under whatever bundler they use. It is deliberately not `import.meta.env`, which a bundler
// other than Vite leaves undefined.
const NAME_GRACE_MS = 1500;
let nameTimer: ReturnType<typeof setTimeout> | undefined;

function stopNameCheck(): void {
    if (nameTimer !== undefined) {
        clearTimeout(nameTimer);
        nameTimer = undefined;
    }
}

function armNameCheck(open: boolean): void {
    stopNameCheck();
    if (!open || process.env.NODE_ENV === 'production') {
        return;
    }
    nameTimer = setTimeout(() => {
        nameTimer = undefined;
        if (props.open && !isNamed()) {
            console.warn(
                'Warning: `Dialog` requires a title for the component to be accessible for screen reader users.\n\n' +
                    'Give it a `title` prop, a `title` slot or an `aria-label` attribute.',
            );
        }
    }, NAME_GRACE_MS);
}

// Armed once the dialog has mounted, never in `setup`: a server render runs `setup` and never
// mounts or unmounts, so a timer armed there would outlive the render, one per request.
watch(() => props.open, armNameCheck);
onMounted(() => armNameCheck(props.open));
onBeforeUnmount(stopNameCheck);
</script>

<template>
    <DialogSurface
        v-bind="attrs"
        :open="open"
        :persistent="persistent"
        :described="hasDescription()"
        :size="size"
        :edge="edge"
        :fullscreen-below="fullscreenBelow"
        :sheet="sheet"
        :sheet-handle="sheetHandle"
        :portal-target="portalTarget"
        :label="hasHeading() ? undefined : (ariaLabel() ?? undefined)"
        :class="
            cn(
                'grid gap-4 p-6',
                rows(),
                hasHandle() && 'pt-0',
                fullscreen && DIALOG_SAFE_AREA_TOP,
                props.class,
            )
        "
        @update:open="onSurfaceOpen"
        @open-auto-focus="onOpenAutoFocus"
        @close-auto-focus="(e: Event) => emits('closeAutoFocus', e)"
    >
        <div v-if="hasHeader()" class="flex items-start justify-between gap-4">
            <DialogTitle v-if="hasHeading()" class="text-primary text-lg font-bold tracking-tight">
                <slot name="title">{{ title }}</slot>
            </DialogTitle>
            <!-- `Button` is the recipe's own site for the focus ring (full strength, on
                 a `--background` gap), so the close button inherits it rather than
                 restating it. -->
            <DialogClose v-if="!hideClose" as-child>
                <Button
                    ref="close"
                    variant="ghost"
                    size="icon-sm"
                    class="text-muted-foreground ml-auto shrink-0"
                    :aria-label="closeLabel ?? labels.close"
                    data-testid="dialog-close"
                >
                    <slot name="close-icon">
                        <XIcon />
                    </slot>
                </Button>
            </DialogClose>
        </div>
        <!-- Screen-reader-only description: supplies an accessible description and
             silences reka's "Missing Description" warning without altering the visuals. It
             sits outside the header row, so a dialog without one draws no row for it. -->
        <DialogDescription v-if="hasDescription()" class="sr-only">
            <slot name="description">{{ description }}</slot>
        </DialogDescription>
        <!-- The scrolling body clips in both axes (a scrolling axis makes the other clip too), so
             it owes the focus ring's 4px the way the scrolling tab list does: `p-1` for the
             ring, an equal `-m-1` so nothing moves. A field in a dialog is the ordinary
             case — the "form inside a dialog" demo is one — and before this was paid its
             ring was cut on all four sides, measured on the playground. The panel's own
             `p-6` and the grid's `gap-4` absorb the negative margin, so no edge moves. -->
        <div ref="body" class="-m-1 min-h-0 overflow-y-auto p-1">
            <slot />
        </div>
        <div
            v-if="$slots.footer"
            data-testid="dialog-footer"
            :class="
                cn(
                    'border-border flex flex-wrap items-center justify-end gap-2 border-t pt-4',
                    (sheet || fullscreen) && DIALOG_SAFE_AREA_FOOTER,
                )
            "
        >
            <slot name="footer" />
        </div>
        <ConfirmDialog
            v-for="question in discardQuestion()"
            :key="question"
            :open="asking"
            :portal-target="portalTarget"
            tone="danger"
            :title="labels.dialogDiscardTitle"
            :cancel-label="labels.dialogDiscardKeep"
            :confirm-label="labels.dialogDiscardConfirm"
            @update:open="(v: boolean) => (asking = v)"
            @confirm="onDiscard"
            @close-auto-focus="onQuestionClosed"
        />
    </DialogSurface>
</template>
