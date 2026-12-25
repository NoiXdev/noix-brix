<script setup lang="ts">
/**
 * A screen that stops the reader because the application cannot go on: the server cannot be
 * reached, or the system is in maintenance. Presentational: what it says and when it shows are
 * the caller's (`createReachability` in core is the store a "connection lost" screen is wired
 * to; the component reads none of it).
 *
 * **Two forms, one set of parts.** `mode="page"` (the default) replaces the page: a `main` (or
 * a `div`, `as`) on `--background` that fills the viewport's height and centres its content,
 * with an `h1`. It takes no layer, draws no role and manages no focus: there is nothing behind it
 * to trap. `mode="overlay"` covers a page that is still there, so the reader can see their work
 * is not gone: it is portalled to the body on layer 70 (ADR 0018, the rung for a screen that
 * blocks the whole application), or into the application's portal target where one is provided
 * (`createPortalTarget`, `providePortalTarget`; in place for `null`), over a 55% black scrim blurred 3px, darker than a dialog's 40%
 * so it reads as a different thing over an open dialog. Its panel is the dialog's panel look on
 * `--popover`, an `alertdialog` named by the title and described by the message and then the
 * `notice` (each while it is drawn), `aria-modal`, with an `h2`. The page form describes nothing.
 *
 * **The overlay takes everything** (`blockDocument` in core): the rest of the page is `inert`,
 * whatever arrives later with it (inside a target or in place, every sibling of the layer and of
 * its ancestors); Escape is taken before a dialog or a menu under it can close; Tab wraps inside
 * the panel; there is no close button. It lifts only when the caller lifts it (`open` false, or
 * unmounting it). Focus moves to the first control of the `action` slot, or to the panel when there
 * is none, once, when the overlay is put up, so a link in the `notice` never takes it, and on
 * lifting returns to the element that had it. Nothing the caller changes while it is up moves the
 * focus (a probe that starts and fails every few seconds would otherwise have the alertdialog read
 * again each time); only a focus that has left the panel altogether is brought back. The layer
 * takes the pointer back (`pointer-events-auto`) from a modal dialog, menu or select under it,
 * whose engine sets `pointer-events: none` on the body.
 *
 * **The parts.** A 44px tile in `tone` (`info` by default, `warning` for a lost connection,
 * `neutral` while reconnecting, its glyph in `--muted-foreground`), with its glyph standing still;
 * a `logo` slot drawn in the tile's place, above the title (an image in it is capped at 40px
 * high); the title; `message`; `status`, a line such as "Expected back at 14:00" or "Trying again
 * in 12 s" that is not live unless `statusLive` is given, with the 14px spinner before it under
 * `statusSpinner`; and the `action` slot. Between the message and the status, the `notice` slot
 * holds an operator's note (paragraphs, a link to a status page) in the reason note's look,
 * `--foreground` on `--muted`, start-aligned, at the message's 44ch in the page form and the
 * panel's inner width in the overlay; its links are styled by the slot, and it is not live. A slot
 * that renders nothing draws no notice.
 *
 * **`busy` keeps the action mounted**: a check is running, so give the action's `Button`
 * `loading` (it stays focusable and refuses the press, which is what "cannot be pressed
 * twice" needs). Without an action, `busy` draws the 28px spinner in its place, in `--primary`.
 *
 * **What is announced.** `announce` is written into a polite `status` region that exists before
 * it has text, visually hidden: the caller passes "Reconnecting…" when a retry starts and
 * "Connected" on recovery (the `blockingReconnecting` and `blockingConnected` labels). It is drawn
 * just before the root, in both forms (in the overlay form beside the layer in the body, outside
 * the hold), and stays there while `open` is false, so "Connected" is heard after the screen has
 * lifted. Keep the component mounted with `open` false for that. Each time `busy` turns on with
 * the words unchanged, the family empties the region and writes them again 100 ms later, so a
 * caller that keeps passing "Reconnecting…" is heard once per attempt and clears nothing itself;
 * new words are written at once.
 *
 * **`statusLive` makes the visible `status` line the live region**, for a screen whose line
 * already says what is happening ("Trying again in 12 s"): the line carries `role="status"` and
 * `aria-live="polite"`, so the caller states the words once and what is seen and what is heard
 * cannot drift apart. It is off by default, because a ticking countdown should not be read out:
 * with it, a line that changes every second is read every second, and a line whose text never
 * changes is not read on arrival (pass `announce` for that). In the page form the hidden region
 * above is then drawn only when `announce` is also given. In the overlay form it is always drawn,
 * because the hold makes everything outside the panel inert and a region that first appeared
 * after it was taken (an `announce` given later) would never be heard. A listener hears the
 * visible line whenever its text changes and `announce` as described above. The overlay's
 * `aria-describedby` still names the message and the `notice`, never the status line.
 *
 * Consumer attributes and the class land on the root: the `main` in the page form, the layer in
 * the overlay form. The component renders two roots in both forms (the status region and the
 * screen), so a `<Transition>` or `v-show` on it does nothing: put it on an element around it.
 */
import { blockDocument, type BlockedDocument } from '@noix-dev/brix-core';
import {
    computed,
    onBeforeUnmount,
    ref,
    useAttrs,
    useId,
    useSlots,
    useTemplateRef,
    watch,
} from 'vue';
import { type ClassValue, cn } from '../../lib/cn';
import { usePortalBinding } from '../../lib/portalTarget';
import { hasContent } from '../../lib/slotContent';
import { stateToneClasses } from '../badge';
import { InfoIcon, LoaderCircleIcon, WifiOffIcon } from '../icon';
import { Spinner } from '../spinner';
import type { ElementPassThrough } from '../../lib/passThrough';

defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The heading: "Connection lost", "Back shortly". */
            title: string;
            /** The heading's element; `h1` in the page form, `h2` in the overlay form. */
            titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
            /** The sentence under the title. */
            message?: string;
            /** A line under the message, such as a countdown. Not announced unless `statusLive`. */
            status?: string;
            /**
             * Makes the visible `status` line a polite live region (`role="status"`), so its words
             * are said once. In the page form the hidden region is then drawn only when `announce` is
             * given too.
             */
            statusLive?: boolean;
            /** Draws the 14px spinner before `status`, as beside "Trying again in 12 s". */
            statusSpinner?: boolean;
            /** The tile's tone, drawn when no `logo` slot is given. */
            tone?: 'warning' | 'neutral' | 'info';
            /**
             * A check is running. The action stays mounted (give its `Button` `loading`); without an
             * action, the 28px spinner is drawn in its place.
             */
            busy?: boolean;
            /**
             * Written into a polite status region that exists before it has text, and written again
             * each time `busy` turns on, so the same words are heard once per attempt.
             */
            announce?: string;
            /** The page form's root element. */
            as?: 'main' | 'div';
            /** `page` replaces the page; `overlay` covers it on layer 70 and holds it inert. */
            mode?: 'page' | 'overlay';
            /** False draws nothing but the status region, so an announcement outlives the screen. */
            open?: boolean;
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'title'>
    >(),
    {
        titleAs: undefined,
        message: undefined,
        status: undefined,
        statusLive: false,
        statusSpinner: false,
        tone: 'info',
        busy: false,
        announce: undefined,
        as: 'main',
        mode: 'page',
        open: true,
    },
);

defineSlots<{
    /** The control that acts now, such as "Try now". Kept while `busy`: give it `loading`. */
    action?: () => unknown;
    /** A logo drawn in the tile's place, above the title. */
    logo?: () => unknown;
    /**
     * An operator's note under the message, such as "Bookings made before 9:00 are safe" and a link
     * to a status page. In the overlay form it describes the panel after the message.
     */
    notice?: () => unknown;
}>();

const attrs = useAttrs();
const slots = useSlots();
const titleId = useId();
const messageId = useId();
const noticeId = useId();
const panel = useTemplateRef<HTMLElement>('panel');
const live = useTemplateRef<HTMLElement>('live');
const layer = useTemplateRef<HTMLElement>('layer');
const actionBox = useTemplateRef<HTMLElement>('actionBox');
// The overlay form goes where the application's portal target says; the page form is never moved.
const portal = usePortalBinding();

const overlay = computed(() => props.mode === 'overlay');
const heading = computed(() => props.titleAs ?? (overlay.value ? 'h2' : 'h1'));

const ROOT_PAGE = 'bg-background grid min-h-svh place-items-center content-center p-6 text-center';
const ROOT_OVERLAY = 'pointer-events-auto fixed inset-0 z-70 grid place-items-center p-5';
const SCRIM = 'absolute inset-0 bg-black/55 backdrop-blur-[3px]';
const CONTENT_PAGE = 'grid justify-items-center';
const CONTENT_OVERLAY =
    'bg-popover text-popover-foreground ring-foreground/10 relative grid w-[380px] max-w-full justify-items-center gap-2 rounded-2xl px-6 pt-7 pb-6 text-center shadow-xl ring-1 focus:outline-none';
const TILE = 'grid size-11 place-items-center rounded-xl [&_svg]:size-5';
const TILE_PAGE = 'mb-2';
const TILE_OVERLAY = 'mb-1';
/** The tile's tones: the semantic tones, but the quiet state's glyph is the secondary ink. */
const TILE_TONES = {
    warning: stateToneClasses.warning,
    info: stateToneClasses.info,
    neutral: 'bg-muted text-muted-foreground',
} as const;
const LOGO =
    'font-heading mb-3.5 flex items-center gap-2 text-[17px] font-extrabold [&_img]:max-h-10';
const TITLE_PAGE = 'text-foreground text-[22px] font-bold';
const TITLE_OVERLAY = 'text-[17px] font-bold';
const MESSAGE_PAGE = 'text-muted-foreground mt-1.5 max-w-[44ch] text-sm';
const MESSAGE_OVERLAY = 'text-muted-foreground max-w-[36ch] text-[13.5px]';
/**
 * The notice: the reason note's look, `--foreground` on `--muted`, start-aligned, with the
 * caller's paragraphs spaced and its links styled here, each with the recipe's ring.
 */
const NOTICE =
    'bg-muted text-foreground w-full rounded-lg px-3 py-2.5 text-start text-[13px] leading-[1.45] [&_p+p]:mt-1.5 [&_a]:text-primary-on-wash [&_a]:underline [&_a]:underline-offset-2 [&_a]:rounded-xs [&_a]:outline-none [&_a:focus-visible]:ring-2 [&_a:focus-visible]:ring-ring [&_a:focus-visible]:ring-offset-2 [&_a:focus-visible]:ring-offset-background';
/** The message's measure in the page form. */
const NOTICE_PAGE = 'mt-3.5 max-w-[44ch]';
/** The panel's `gap-2` is the rest; `w-full` is the panel's inner width. */
const NOTICE_OVERLAY = 'mt-1';
const STATUS_PAGE = 'text-muted-foreground mt-3.5 text-[12.5px] tabular-nums';
const STATUS_OVERLAY = 'text-muted-foreground text-[12.5px] tabular-nums';
const STATUS_SPINNING = 'inline-flex items-center gap-2';
const ACTION_PAGE = 'mt-3.5 flex gap-2';
const ACTION_OVERLAY = 'mt-2.5 flex gap-2';
const BUSY = 'size-7 text-primary';
const STATUS_ARC = 'text-primary';

// Slot presence is read per render: `useSlots()` is not reactive.
const hasLogo = () => hasContent(slots.logo);
const hasNotice = () => hasContent(slots.notice);
/** The overlay is described by the message and then the notice, each while it is drawn. */
const describedBy = () =>
    overlay.value
        ? [props.message && messageId, hasNotice() && noticeId].filter(Boolean).join(' ') ||
          undefined
        : undefined;
const hasOwnAction = () => hasContent(slots.action);
const hasAction = () => props.busy || hasOwnAction();

let hold: BlockedDocument | null = null;
function release(): void {
    hold?.release();
    hold = null;
}
watch(
    [() => overlay.value && props.open, panel],
    ([holding, element]) => {
        if (!holding || !element) {
            release();
            return;
        }
        if (hold) return;
        // The opening focus is the action's first control, or the panel: never a notice link.
        hold = blockDocument(
            element,
            live.value ? [live.value] : [],
            layer.value ?? undefined,
            actionBox.value,
        );
    },
    { immediate: true, flush: 'post' },
);
// Nothing a probe changes moves the focus; only a focus that left the panel (the caller took
// its control away) is brought back, and never while the focus is still inside.
watch(
    () => [props.busy, props.status, props.title],
    () => {
        const active = document.activeElement;
        if (hold && panel.value && !(active instanceof Node && panel.value.contains(active))) {
            hold.focusInside();
        }
    },
    { flush: 'post' },
);

/**
 * How long the status region stays empty before an attempt's words are written again: long
 * enough for a screen reader to see two changes, not one it can merge away.
 */
const REANNOUNCE_MS = 100;
// An attempt starting under the same words empties the region for a moment, so they are heard
// again; new words cancel that and are written at once. The `busy` watcher is declared first, so
// words that change on the same tick as `busy` win.
const muted = ref(false);
let rewrite: ReturnType<typeof setTimeout> | undefined;
watch(
    () => props.busy,
    (busy, was) => {
        if (!busy || was || !props.announce) return;
        clearTimeout(rewrite);
        muted.value = true;
        rewrite = setTimeout(() => (muted.value = false), REANNOUNCE_MS);
    },
);
watch(
    () => props.announce,
    () => {
        clearTimeout(rewrite);
        muted.value = false;
    },
);
onBeforeUnmount(() => {
    clearTimeout(rewrite);
    release();
});
</script>

<template>
    <Teleport
        :to="portal.to ?? 'body'"
        :disabled="!overlay || portal.disabled"
        :defer="portal.defer"
    >
        <span
            v-if="overlay || !props.statusLive || props.announce"
            ref="live"
            data-slot="blocking-screen-announce"
            role="status"
            aria-live="polite"
            class="sr-only"
            >{{ muted ? '' : props.announce }}</span
        >
        <component
            :is="overlay ? 'div' : props.as"
            v-if="props.open"
            ref="layer"
            v-bind="{ ...attrs, class: undefined }"
            data-slot="blocking-screen"
            :data-mode="props.mode"
            :class="cn(overlay ? ROOT_OVERLAY : ROOT_PAGE, attrs.class as ClassValue)"
        >
            <div
                v-if="overlay"
                data-slot="blocking-screen-scrim"
                :class="SCRIM"
                aria-hidden="true"
            />
            <div
                ref="panel"
                data-slot="blocking-screen-content"
                :role="overlay ? 'alertdialog' : undefined"
                :aria-modal="overlay ? 'true' : undefined"
                :aria-labelledby="overlay ? titleId : undefined"
                :aria-describedby="describedBy()"
                :tabindex="overlay ? -1 : undefined"
                :class="overlay ? CONTENT_OVERLAY : CONTENT_PAGE"
            >
                <div
                    v-if="hasLogo()"
                    data-slot="blocking-screen-logo"
                    :class="cn(!overlay && 'text-foreground', LOGO)"
                >
                    <slot name="logo" />
                </div>
                <span
                    v-else
                    data-slot="blocking-screen-tile"
                    :class="cn(TILE, overlay ? TILE_OVERLAY : TILE_PAGE, TILE_TONES[props.tone])"
                >
                    <WifiOffIcon v-if="props.tone === 'warning'" />
                    <LoaderCircleIcon v-else-if="props.tone === 'neutral'" />
                    <InfoIcon v-else />
                </span>
                <component
                    :is="heading"
                    :id="titleId"
                    data-slot="blocking-screen-title"
                    :class="overlay ? TITLE_OVERLAY : TITLE_PAGE"
                    >{{ props.title }}</component
                >
                <p
                    v-if="props.message"
                    :id="messageId"
                    data-slot="blocking-screen-message"
                    :class="overlay ? MESSAGE_OVERLAY : MESSAGE_PAGE"
                >
                    {{ props.message }}
                </p>
                <div
                    v-if="hasNotice()"
                    :id="noticeId"
                    data-slot="blocking-screen-notice"
                    :class="cn(NOTICE, overlay ? NOTICE_OVERLAY : NOTICE_PAGE)"
                >
                    <slot name="notice" />
                </div>
                <p
                    v-if="props.status"
                    data-slot="blocking-screen-status"
                    :role="props.statusLive ? 'status' : undefined"
                    :aria-live="props.statusLive ? 'polite' : undefined"
                    :class="
                        cn(
                            overlay ? STATUS_OVERLAY : STATUS_PAGE,
                            props.statusSpinner && STATUS_SPINNING,
                        )
                    "
                >
                    <Spinner v-if="props.statusSpinner" size="sm" :class="STATUS_ARC" />
                    {{ props.status }}
                </p>
                <div
                    v-if="hasAction()"
                    ref="actionBox"
                    data-slot="blocking-screen-action"
                    :class="overlay ? ACTION_OVERLAY : ACTION_PAGE"
                >
                    <slot v-if="hasOwnAction()" name="action" />
                    <Spinner v-else :class="BUSY" />
                </div>
            </div>
        </component>
    </Teleport>
</template>
