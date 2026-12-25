<script setup lang="ts">
import {
    focusDialogTarget,
    returnFocusTo,
    takeFocusReturn,
    watchOutsidePresses,
    type OutsidePresses,
    type PortalTarget,
} from '@noix-dev/brix-core';
import { DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import {
    computed,
    onBeforeUnmount,
    onBeforeUpdate,
    onMounted,
    shallowRef,
    useAttrs,
    watch,
} from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import EngineChild, { splitForContent } from '../../lib/EngineChild.vue';
import { holdEscape } from '../../lib/escapeHold';
import { isLayerEscape, runListeners } from '../../lib/layerEscape';
import { usePortalBinding } from '../../lib/portalTarget';
import {
    DIALOG_EDGE_TRANSITION,
    DIALOG_EDGES,
    DIALOG_FULLSCREEN,
    DIALOG_SURFACE_SAFE_AREA_TOP,
    DIALOG_HANDLE,
    DIALOG_HANDLE_ROW,
    DIALOG_SHEET,
    edgeTakesWidth,
    type DialogEdge,
} from './dialogEdges';
import {
    useDialogFullscreen,
    type DialogFullscreenBelow,
    type DialogInitialFocus,
} from './dialogPhone';
import { DEFAULT_DIALOG_SIZE, DIALOG_SIZES, type DialogSize } from './dialogSizes';
import { TOAST_HOST_ATTRIBUTE } from './toastHost';
import type { DialogPassThrough } from '../../lib/passThrough';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * The overlay composition with nothing on it: a panel over a scrim, and no padding, no grid, no
 * gap, no header row and no close button. `Dialog` is this plus its chrome; a surface that wants
 * none of that — a command window, which is a search field and a list and has no heading — mounts
 * this and draws what it wants. Controlled: `open` in, `update:open` out, and no trigger.
 *
 * **This is the overlay composition the rest of the package builds on**: reka's `DialogRoot`
 * around a `DialogPortal` holding a `DialogOverlay` and a `DialogContent`. With no portal target
 * (`portal-target`, or one provided with `createPortalTarget` or `providePortalTarget`) the
 * surface lands as a child of `document.body`, which is also the only place the playground's
 * contrast walk can see it (a portal aimed at a container inside the application shell is
 * invisible to it). In place (`null`) the scrim and the panel are drawn where the surface is
 * declared; they are `fixed`, so an ancestor with a transform or a filter becomes what they are
 * placed against. Reka stacks layers itself: with two dialogs open, Escape and an
 * outside press reach the innermost only, and focus goes back to whatever held it when that
 * dialog opened — `Dialog.test.ts` drives both rather than assuming them. A popup that is not
 * modal, opened from inside the surface, takes a press outside by the surface's own rule (PRESS
 * OUTSIDE below).
 *
 * ESCAPE. An Escape pressed inside the open surface is claimed there (`preventDefault()`) and
 * closes the surface alone: a container of the application's own that closes on a `document`
 * keydown and skips a cancelled key stays open. A consumer's `escape-key-down` still hears it
 * first and can keep the surface open with `preventDefault()`, which leaves the key cancelled, as
 * `persistent` does: a dialog that stays open on Escape is still the layer the key was pressed in,
 * and the container under it stays open too. For a key it claims, the consumer's listener runs at
 * the panel, in the bubble phase, before any listener on the document; a key it leaves to the
 * engine reaches it from the window, as before. A key a control inside already claimed (a field
 * closing its list), a composing key and a layer above the surface (a dialog opened from inside
 * it, a tooltip) are left alone. A held Escape closes the surface and nothing round it: its
 * repeats are swallowed until the key is up.
 *
 * PRESS OUTSIDE. A press outside the panel (the scrim) closes the surface, unless a control
 * inside it holds an open popup then and the press shuts it: a picker's panel or list, a menu, a
 * select. That popup is the topmost layer and takes the press alone, so it closes and the
 * surface, and what was typed in it, stays; the next press closes the surface. The engine tells
 * every layer about a press outside it, not only the topmost, so the surface reads, as the
 * pointer goes down, which controls say they hold an open popup (`aria-expanded` on a combobox or
 * on a control that names a popup; a disclosure is not one), holds itself open, and once the
 * press is over closes after all if none of them shut (core's `watchOutsidePresses`): a field
 * whose results are the surface's own content, a command window's, does not keep it open. The
 * close then asks with `update:open` as the engine's would. A toast and `persistent` keep it open
 * as before.
 *
 * FOCUS FROM A MENU ROW. The element that held the focus as the surface opened may have left the
 * document by the time it closes: a menu row whose action opens the dialog is taken away with
 * its menu. Reka skips such an element and, with no trigger of its own here, focuses nothing, so
 * the focus fell to `body`. A menu holds its trigger as a row is chosen
 * (`@noix-dev/brix-core`'s `focusReturn`); the surface takes it as it opens and, when the element
 * it opened from is gone, returns the focus there instead. The surface knows nothing about menus:
 * it takes whatever was held in the task it opened in. A trigger that has gone too is passed
 * over, and the focus is then where reka leaves it. A caller's `closeAutoFocus` runs first; one
 * that calls `preventDefault()` keeps the focus wherever it puts it, and no fallback is tried.
 * Two things differ from the React surface: here a focus the user has already moved out of the
 * closing dialog stays where it is (reka's rule, kept on every path), where the React surface
 * always moves it; and the fallback is tried only when the opener has left the document, where
 * the React surface also tries it when the opener is still there but cannot take the focus.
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
 *
 * ON A PHONE. `fullscreenBelow` draws the panel edge to edge below a breakpoint and the centred
 * card above it; `sheet` draws it from the bottom with a handle and a `85dvh` cap. Both are
 * opt-in and their rules are in `dialogEdges.ts`. `initialFocus` names where the focus starts
 * (core's `focusDialogTarget`); on the surface, which draws no close button, `close` is the panel.
 * Without it the engine's own choice stands and no handler is installed for it.
 *
 * @slot default - - Everything the panel draws: the surface brings no header, body or close
 * button.
 */
// The root is reka's renderless DialogRoot, so fallthrough attributes (a data-testid) would be
// dropped; they belong on the content element.
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** Whether the dialog is open. */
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
             * height is fixed and there is no height prop. The default is `lg`.
             * A caller's own `class` still wins over the step. A top or bottom edge is
             * full width and ignores it, with a development warning; cap such a sheet with
             * `class="max-w-md"` instead.
             */
            size?: DialogSize;
            // The edges and their rules are in `dialogEdges.ts`.

            /**
             * Draws the panel from an edge instead of the middle. Absent is the centred dialog, which
             * is not the same as `'end'`. The size step governs a side panel (`start`, `end`) and is
             * ignored by a top or bottom one.
             */
            edge?: DialogEdge;
            /**
             * Below this breakpoint the panel fills the screen: edge to edge, `100dvh` (which follows
             * the browser's bars, not the on-screen keyboard), no radius. Above it the centred card,
             * unchanged. Ignored with `edge` or `sheet`.
             */
            fullscreenBelow?: DialogFullscreenBelow;
            /**
             * Draws the panel as a bottom sheet, a phone part: full width at every viewport, a handle,
             * an 18px top radius, at most `85dvh` tall. It takes the bottom edge, so `edge` is ignored
             * beside it, and `size` is dropped, with a development warning.
             */
            sheet?: boolean;
            /**
             * Draws the sheet's handle row. `false` drops it, and everything else of the sheet stays.
             * Ignored without `sheet`.
             */
            sheetHandle?: boolean;
            /**
             * Where the focus starts: the close button (here, the panel), the panel itself, or the
             * first field a person can see and focus, else the panel. Absent, the engine's first focusable.
             */
            initialFocus?: DialogInitialFocus;
            /**
             * Where the dialog, its scrim with it, is drawn: a selector, an element, or `null` for in place, where it is
             * declared. Unset, the provided target (`createPortalTarget`, `providePortalTarget`), else
             * `document.body`. Give a selector under server rendering, where no element exists yet. Inside a
             * target the stacking layers rank the overlays against one another, and against the rest of the
             * page only if the target is not inside a lower stacking context; in place, an ancestor with
             * `overflow: hidden` clips it.
             */
            portalTarget?: PortalTarget;
        } & /* @vue-ignore */ Omit<
            DialogPassThrough,
            'portalTarget' | 'onOpenAutoFocus' | 'onCloseAutoFocus'
        >
    >(),
    { described: true, sheetHandle: true },
);
const emits = defineEmits<{
    /** Every request to open or close, with the state asked for: a dismissal asks for `false`. */
    (e: 'update:open', value: boolean): void;
    // reka's own event, forwarded.

    /**
     * Fires once the content has mounted and the dialog is
     * about to focus its first focusable element. A caller that wants the focus
     * elsewhere (a destructive dialog putting it on the way out) calls
     * preventDefault() here and focuses its own element.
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
}>();
defineSlots<{ default?: () => unknown }>();

// The element the focus was on as the surface opened, and what a menu held for it to fall back to
// (see FOCUS FROM A MENU ROW above). Both are read as the surface opens, in the same synchronous
// flush in which reka records its own, and both are spent by the close.
let openedFrom: HTMLElement | null = null;
let fallback: HTMLElement | null = null;
watch(
    () => props.open,
    (open) => {
        if (open && typeof document !== 'undefined') {
            const active = document.activeElement;
            openedFrom = active instanceof HTMLElement && active !== document.body ? active : null;
            fallback = takeFocusReturn();
        }
    },
    { immediate: true, flush: 'sync' },
);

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
    focusDialogTarget(props.initialFocus, { panel });
}

// Runs before reka's own handler, which does nothing once this one has prevented it.
function onCloseAutoFocus(event: Event): void {
    emits('closeAutoFocus', event);
    const recorded = openedFrom;
    const held = fallback;
    openedFrom = null;
    fallback = null;
    if (event.defaultPrevented || held === null || recorded?.isConnected) {
        return;
    }
    // Approximates reka's rule (its `hasFocusLeftScope`, which it does not export): a focus the
    // user has already moved out of the closing dialog stays put. Reka's check also walks shadow
    // roots, treats `documentElement` as `body`, counts a nested focus scope (a portalled layer
    // opened from inside) as inside, and takes a parent scope's answer when that scope is
    // unmounting at the same moment; this one reads the content's DOM only. In those corners the
    // two can disagree, and the only effect is whether the fallback runs.
    const active = document.activeElement;
    const content = event.target;
    if (
        active !== null &&
        active !== document.body &&
        content instanceof Node &&
        !content.contains(active)
    ) {
        return;
    }
    event.preventDefault();
    returnFocusTo([held]);
}

// The panel's element, for the press record below: the engine's content exposes it as `$el`.
const panelRef = shallowRef<{ $el?: unknown } | null>(null);
function panelElement(): Element | null {
    const element = panelRef.value?.$el;
    return element instanceof Element ? element : null;
}

// A press outside while a control inside the panel holds an open popup is the popup's: the
// engine closes the popup from it, and the dialog stays (PRESS OUTSIDE in the docblock). The
// controls are read as the pointer goes down, ahead of the engine (core's `watchOutsidePresses`),
// only while the surface is open and only in the browser.
let presses: OutsidePresses | null = null;
function recordPresses(open: boolean): void {
    presses?.stop();
    presses = open ? watchOutsidePresses(document, panelElement) : null;
}
onMounted(() => watch(() => props.open, recordPresses, { immediate: true }));
onBeforeUnmount(() => recordPresses(false));

// The toast stack sits outside the dialog (see the toast host). Reaching for a toast's close
// button or link while a dialog is open is not "clicking outside": it must not dismiss the
// dialog and lose its input. The toast host marks itself with `TOAST_HOST_ATTRIBUTE`.
function onInteractOutside(event: Event): void {
    const detail = (event as CustomEvent<{ originalEvent?: Event }>).detail;
    const target = detail?.originalEvent?.target ?? event.target;
    if (
        props.persistent ||
        (target instanceof Element && target.closest(`[${TOAST_HOST_ATTRIBUTE}]`) !== null) ||
        // Held for an open popup: the surface closes itself afterwards if the popup did not shut.
        // A consumer's `pointer-down-outside` or `interact-outside` ran first; its veto stands.
        (!event.defaultPrevented &&
            presses?.hold(detail?.originalEvent, () => emits('update:open', false)))
    ) {
        event.preventDefault();
    }
}

// The consumer's `escape-key-down` first, then `persistent`, which keeps the surface open.
function onEscapeKeyDown(event: Event): void {
    runListeners(content().engine.onEscapeKeyDown, event);
    if (props.persistent) {
        event.preventDefault();
    }
}

/** The Escapes the surface claimed on its own element, whose listeners have run already. */
const claimed = new WeakSet<Event>();

/**
 * The engine's attributes, with the Escape listeners kept from hearing a key twice: the surface
 * runs them itself for a key it claims (below), and the engine's window listener emits the same
 * key again afterwards. An Escape the surface did not claim still reaches them by the engine's
 * route.
 */
function engineAttrs(): Record<string, unknown> {
    const rest = { ...content().engine };
    delete rest.onEscapeKeyDown;
    return {
        ...rest,
        onEscapeKeyDown: (event: Event) => {
            if (!claimed.has(event)) onEscapeKeyDown(event);
        },
    };
}

/**
 * An Escape inside the open surface, claimed on the panel's element so that no listener on the
 * document sees it unclaimed (`lib/layerEscape.ts`). The engine then dismisses nothing, so the
 * surface asks to close itself, as the engine would, once the consumer and `persistent` have not
 * kept it open. The focus goes back as on every close.
 */
function onPanelKeydown(given: Event): void {
    const event = given as KeyboardEvent;
    if (!props.open || !isLayerEscape(event)) return;
    claimed.add(event);
    onEscapeKeyDown(event);
    if (event.defaultPrevented) return;
    event.preventDefault();
    emits('update:open', false);
    // A held Escape closes one layer: its repeats go to whatever has the focus then and are
    // swallowed until the key is up (`lib/escapeHold.ts`), so a container round it stays open.
    holdEscape();
}

// A consumer's own `aria-describedby` is theirs and is left alone; reka's id is cleared only when
// the caller says positively that nothing describes the surface.
const attrs = useAttrs();

// A block edge is full width, so the size step has nothing to govern and is dropped. That is the
// right behaviour, but silence plus an obvious override that misfires is a dead end, so say so in
// development. The guard is `process.env.NODE_ENV`, like `Dialog`'s name check.
// A sheet is full width at every viewport too, so a size beside it is dropped the same way.
const sizeIgnored = computed(
    () =>
        props.open &&
        props.size !== undefined &&
        (props.sheet || (!!props.edge && !edgeTakesWidth(props.edge))),
);
watch(
    sizeIgnored,
    (ignored) => {
        if (ignored && process.env.NODE_ENV !== 'production') {
            const where = props.sheet ? 'a sheet' : `a \`${props.edge}\` edge`;
            console.warn(
                `Warning: \`size\` has no effect on ${where}, which is full width. ` +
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
const fullscreen = useDialogFullscreen(props);

// The sheet's handle row, as a list of none or one rather than a `v-if`: a false `v-if` leaves a
// comment node in the panel, and a panel without `sheet` renders exactly what it did before the
// sheet existed (pinned in `DialogPhone.test.ts`). `sheetHandle: false` keeps the list empty.
const handleRows = (): string[] => (props.sheet && props.sheetHandle ? ['handle'] : []);
// One class set: the sheet, else the full-screen form, else the edge or the centred card.
const geometry = (): (string | undefined)[] => {
    if (props.sheet) return [DIALOG_SHEET, DIALOG_EDGE_TRANSITION];
    if (fullscreen.value) return [DIALOG_FULLSCREEN, DIALOG_SURFACE_SAFE_AREA_TOP];
    return [
        known() ? DIALOG_EDGES[props.edge!] : CENTRED,
        known() ? DIALOG_EDGE_TRANSITION : undefined,
        !known() || edgeTakesWidth(props.edge!)
            ? DIALOG_SIZES[props.size ?? DEFAULT_DIALOG_SIZE]
            : undefined,
    ];
};
const contentAttrs = (): Record<string, unknown> => ({
    ...attrs,
    ...(props.described || 'aria-describedby' in attrs ? {} : { 'aria-describedby': undefined }),
});

// The content is drawn `as-child` over `EngineChild`, so that a consumer's listener on it runs
// before the engine's own on the same element (the focus scope's Tab loop). Everything else the
// consumer passes keeps the engine's route and lands as it did (`splitForContent`). The split is
// taken once per render, before it, and read from there by every place the template needs it.
// It is held in a ref because the engine's layers render the slot that reads it in their own
// render, and they do not re-render when only this part's attributes change and the slots it
// was given are stable (a compiled parent template): reading the ref makes them follow it.
const split = shallowRef(splitForContent(DialogContent, contentAttrs()));
onBeforeUpdate(() => (split.value = splitForContent(DialogContent, contentAttrs())));
const content = () => split.value;

const portal = usePortalBinding(() => props.portalTarget);
</script>

<template>
    <DialogRoot :open="open" @update:open="(v: boolean) => emits('update:open', v)">
        <DialogPortal v-bind="portal">
            <!-- The one fixed-palette colour left in this family; see the note above. -->
            <DialogOverlay
                data-testid="dialog-overlay"
                class="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
            />
            <DialogContent
                ref="panelRef"
                v-bind="engineAttrs()"
                as-child
                :class="
                    cn(
                        'fixed z-50 max-h-[90vh] w-[95vw]',
                        'bg-popover text-popover-foreground ring-foreground/10 rounded-2xl shadow-xl ring-1 focus:outline-none',
                        ...geometry(),
                        props.class,
                    )
                "
                @open-auto-focus="onOpenAutoFocus"
                @close-auto-focus="onCloseAutoFocus"
                @interact-outside="onInteractOutside"
            >
                <EngineChild
                    :as="content().as"
                    :as-child="content().asChild"
                    :consumer="consumerFirst(content().listeners, { onKeydown: onPanelKeydown })"
                >
                    <div
                        v-for="row in handleRows()"
                        :key="row"
                        aria-hidden="true"
                        :class="DIALOG_HANDLE_ROW"
                    >
                        <div :class="DIALOG_HANDLE" />
                    </div>
                    <DialogTitle v-if="label" class="sr-only">{{ label }}</DialogTitle>
                    <slot />
                </EngineChild>
            </DialogContent>
        </DialogPortal>
    </DialogRoot>
</template>
