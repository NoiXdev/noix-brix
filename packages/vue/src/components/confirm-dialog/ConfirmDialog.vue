<script setup lang="ts">
import { CONFIRM_DIALOG_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import {
    Comment,
    type ComponentPublicInstance,
    computed,
    Fragment,
    mergeProps,
    ref,
    Text,
    useAttrs,
    useSlots,
    type VNode,
    watch,
} from 'vue';
import { createConfirmGuard } from '../../lib/confirmGuard';
import { Button } from '../button';
import { Dialog } from '../dialog';
import { Skeleton } from '../empty-state';
import { InfoIcon } from '../icon';
import { withoutDiscard } from '../dialog/discardAttrs';
import type { DialogPassThrough } from '../../lib/passThrough';
import type { ConfirmDialogProps } from './props';

/**
 * The one question asked before something that is hard to take back.
 *
 * Deleting and changing a record's state both go through it, which is why the tone is a prop
 * rather than two components: the shape of the question is the same, only the colour of the
 * answer differs.
 *
 * It does not close itself on confirm. The caller does, once the server has agreed: a refusal
 * ("this job still has parts on order") has to be able to keep the dialog open and say so,
 * with the reader's decision still on screen. `error` is where that refusal is shown.
 *
 * COMPOSITION. This is `Dialog` and nothing else: the overlay, the portal, the focus trap and
 * the stacking are its, and a class passed here reaches its panel. Three of its props are used
 * on purpose.
 *
 * - `hideClose` — the dialog is answered with its own two buttons, so there is no cross.
 * - `persistent`, **while `busy`** — Escape and a press outside must not dismiss a dialog whose
 *   action is in flight, because the refusal that might come back would have nowhere to show.
 *   When nothing is running they still dismiss it, which is the same as Cancel. With
 *   `cancelWhileBusy` the dialog is not persistent while busy either: Cancel, Escape and a press
 *   outside all ask for `false`, and abandoning the request is the caller's.
 * - `role="alertdialog"` when `tone` is `danger`: a destructive confirmation interrupts, and an
 *   alert dialog is announced as one. It rides in as an attribute (`Dialog` has no `role`
 *   prop; reka binds its own `dialog` before the consumer's attributes, so this wins). A
 *   neutral confirmation keeps reka's `dialog`.
 *
 * BUSY. While `busy` the confirm button is `Button`'s `loading`, not natively disabled: it carries
 * `aria-busy`, `aria-disabled` and `data-loading`, draws a spinner before its label, stays
 * focusable and at full strength, and refuses every press, so the focus of the reader who pressed
 * it stays on it. A caller that found the busy button with `:disabled`, `[disabled]` or
 * `toBeDisabled()` finds nothing now: it matches `[data-loading]`, `[aria-busy=true]` or
 * `toHaveAttribute('aria-disabled', 'true')` instead. Cancel is natively disabled while busy,
 * unless `cancelWhileBusy` keeps it live.
 *
 * A DOUBLE PRESS. A press of either button that reports shuts out the next one for 500 ms
 * (`CONFIRM_GUARD_MS`), or until the dialog closes or is opened again, whichever comes first. Two
 * presses in one tick are one report because the caller's `busy` cannot lock the buttons between
 * them (Vue draws on the next flush), and a real double click is one report whatever the parent
 * draws in between: a redraw does not end the window. Cancel is held the same way, since two
 * presses on it asked to close twice (probed). The two buttons share one window, so a Cancel
 * pressed within it after a Confirm that reported does nothing; Escape and a press outside still
 * close. After the window a press reports again even if nothing changed, so the buttons are never
 * dead; anything that has to hold longer is the caller's `busy`. A refusal that comes back within
 * the window does not end it either, so a retry pressed then is not heard; the button reports again
 * once the 500 ms are over. The window is a timestamp comparison, so nothing runs after unmount.
 * The one exception is `cancelWhileBusy` while busy: there Cancel is how the reader abandons the
 * request a Confirm started, so it ends the window and reports at once; a second Cancel inside the
 * new window is still one report.
 *
 * PENDING. `pending` says that what confirming affects is still being looked up. The confirm button
 * is then `Button`'s `disabledReason` with `pendingLabel` (else the `confirmPending` label, which a
 * blank `pendingLabel` gives as well): faded, `aria-disabled`, focusable, described by the reason,
 * and it refuses every press and key, so `confirm` is never emitted. Two `Skeleton` lines in a hairline box
 * stand where the warning goes, in the warning's own box, so a warning of two lines takes the same
 * height; they stand still under reduced motion. A `warning` given beside `pending` waits: it may
 * be the last answer's, so it is neither drawn nor read until `pending` ends. The dialog's
 * screen-reader description says the reason in the warning's place, so it never reads a consequence
 * that is empty or stale. Then the warning takes the place and a polite live region, there since
 * the lookup began, says it once; without a warning the placeholder goes and nothing is said.
 * Cancel, Escape and a press outside stay live and the focus does not move.
 * - The moment the answer lands opens a window of its own for the confirm button: a press within
 *   `CONFIRM_GUARD_MS` of it is not reported, because it was aimed at the held button and would
 *   answer a warning nobody has read. Cancel is not held by it, and a refused press opens none.
 * - `busy` wins: a request is running, so the reader has confirmed already, and the dialog is drawn
 *   as without `pending`. An `error` is drawn beside the placeholder as ever.
 *
 * FOCUS. Enter must not delete. reka hands the focus to the first focusable element of the
 * content when it opens, and `Dialog` forwards that event; here it is cancelled and the focus
 * goes to Cancel, the way out. That does not depend on where the buttons sit in the markup:
 * reordering the footer cannot make the destructive button the default.
 *
 * AFTER A REFUSAL. When `busy` ends while the dialog is open and an `error` is set, or an `error`
 * arrives later, before the dialog closes or turns busy again, the focus stays where it is if it is
 * anywhere inside the dialog, and moves to the confirm button when it has fallen outside it (to the
 * body, after a browser blurred a disabled Cancel) or onto the panel itself, where a focus trap
 * puts a focus it lost. The reader can try again or Tab to Cancel. A `busy` that ends with no
 * `error` moves nothing: the caller closes the dialog then.
 *
 * COLOUR. Everything here is a role, measured against the panel (`--popover`), which in dark is
 * *lighter* than the page, so no figure taken against `--background` applies:
 * - the warning band is `--destructive` at full strength as its edge (4.90-6.86:1 against the
 *   panel; the source's pale edge, and a halved one, measure 1.5-2.1:1) around a 10% wash of the
 *   same role carrying `--destructive-on-wash` ink (5.42-6.17:1). The wash is 10% in both
 *   modes: 20% would pull the ink to 3.83-4.91:1 in dark;
 * - the refusal is `--destructive` text on the bare panel (4.90-6.86:1);
 * - the subject sits in a `--muted` tint inside a `--border` hairline, which is decoration
 *   (1.23-1.37:1) around text that carries the information (`--foreground`, 13.5-19.3:1).
 * - the destructive button is `Button`'s own `destructive-solid` variant with no colour of its own,
 *   so it looks the same here as on a page: `--destructive-foreground` (`--background` where a
 *   theme leaves it unbound) on a solid `--destructive`, 4.90-7.50:1, and 5.81-8.04:1 under the
 *   pointer, where the fill mixes toward `--foreground`.
 * - the progress line is `--primary` on a `--muted` track, 4px high, and the label under it is
 *   `--muted-foreground` text; the bar is a graphic (3:1), the label is the text.
 * No `dark:` utility is written in this file; the roles already flip.
 *
 * PROGRESS. While `busy`, a `progress` that is not `undefined` draws a line after the description,
 * subject, warning, note and refusal and before the buttons: a `role="progressbar"` (0 to 100, named by
 * the dialog's title through `aria-label`, because reka generates the title's id and does not hand
 * it out) and, when `progressLabel` is given, that text under it, also as `aria-valuetext`. A
 * fraction below 0 reads as 0 and above 1 as 1; `null` and `NaN` are indeterminate, a bar that
 * sweeps and stands still under `prefers-reduced-motion`, with no `aria-valuenow`. Nothing closes
 * or confirms by itself when it reaches 1: that stays the caller's.
 *
 * NOTE. `note` is advice that is neither the one-line `description` nor a consequence of
 * confirming: "if you do not recognise this device, change your password". A string draws one
 * paragraph, a list one paragraph per string (empty strings draw nothing, and so does an empty
 * list), all in `data-slot="confirm-dialog-note"`, after the warning and before the refusal:
 * what happens, to what, what it costs, what to know, what went wrong. It is neutral in every
 * `tone`: the description's own `--muted-foreground` on the panel at the warning's 12px
 * (5.51:1 at worst, kingfisher light) behind a 14px info glyph in the same ink, which is
 * decoration (`aria-hidden`; 5.49:1 against the panel at worst) and says "an aside" to a sighted
 * reader. Neither is a new pairing in the contract. The dialog's screen-reader description is the
 * description, the warning and the note, in the order drawn, else the title, because the focus
 * lands on Cancel and nothing in the body is read unless the reader moves through it; that
 * describes the warning for the first time too. A note is not live,
 * unless `announceNote` is set: a polite region, there and empty from the opening on, then says the
 * whole note each time its words change while the dialog is open.
 *
 * DESCRIPTION WITH MARKUP. The default slot takes the place of `description` when it is given, for
 * a sentence that names what it acts on in bold ("<strong>Front desk tablet</strong> is signed out
 * right away."). It is drawn in the same box: a `<p>` in the description's `--muted-foreground` at
 * 14px, which the caller's markup inherits, so it is not a new look and needs no pairing of its
 * own. It joins the dialog's screen-reader description as `description` does, followed by the
 * warning and the note, which is why it is drawn twice: once in the box and once inside the hidden
 * description. It must therefore hold phrasing elements only, a `<strong>`, an `<em>` or a
 * `<code>`, never a block (the box is a `<p>`), and no `id`, no `ref`, no control and no component
 * with state or side effects: each would exist twice. A slot that draws nothing (a `v-if` that is
 * false, a comment) counts as absent: no empty box is drawn, and the description falls back as
 * without it. `note` keeps its own place below it, the plain-text aside behind its glyph.
 *
 * TITLE, SUBJECT AND WARNING WITH ELEMENTS. The slots of those names take the place of the props,
 * for a name that needs break points (`<wbr>`) or a part in bold, in the same box and ink. Each
 * holds phrasing elements only, and one that draws nothing counts as absent. `title` stays asked
 * for: it names the progress line, and describes the dialog where nothing else does. The warning
 * slot is drawn in the band, in the hidden description and, after `pending`, in the live region, so
 * the description slot's rule (no `id`, `ref`, control or state) is its rule too.
 *
 * @slot default - - The description, with inline markup such as `<strong>`, in place of
 * `description`. Phrasing elements only: no `id`, `ref`, control or stateful component.
 * @slot title - - The question with elements, in place of the `title` text, which still names the
 * progress line. Phrasing elements only.
 * @slot subject - - What is acted on with elements, such as break points in a long name, in place
 * of the `subject` text. Phrasing elements only.
 * @slot warning - - The consequence with elements, in place of the `warning` text. Phrasing elements
 * only: no `id`, `ref`, control or stateful component.
 */
const props = withDefaults(
    defineProps<ConfirmDialogProps & /* @vue-ignore */ Omit<DialogPassThrough, 'title'>>(),
    { tone: 'default' },
);

const emit = defineEmits<{
    /** Every request to open or close, with the state asked for: a dismissal asks for `false`. */
    (e: 'update:open', value: boolean): void;
    /**
     * The reader pressed the confirming button. The dialog stays open until the caller closes it.
     */
    (e: 'confirm'): void;
}>();

const labels = useFamilyLabels(CONFIRM_DIALOG_LABELS);

const PENDING = 'border-border rounded-[10px] border px-2.5 py-1.5 text-xs';
const NOTE =
    'text-muted-foreground grid grid-cols-[14px_minmax(0,1fr)] gap-x-2 gap-y-1 text-xs leading-[1.45]';
const NOTE_GLYPH = 'row-span-full mt-0.5 size-3.5';
const NOTE_LINE = 'col-start-2';

/** The note as its non-empty paragraphs. */
const noteLines = computed<string[]>(() => {
    const given = props.note;
    const lines = given === undefined ? [] : typeof given === 'string' ? [given] : given;

    return lines.filter((line) => line !== '');
});

const slots = useSlots();

/** Whether vnodes draw anything: a comment, an empty text and an empty fragment do not. */
function drawsSomething(nodes: VNode[]): boolean {
    return nodes.some((node) => {
        if (node.type === Comment) return false;
        if (node.type === Text) return String(node.children ?? '') !== '';
        if (node.type === Fragment) {
            return Array.isArray(node.children) && drawsSomething(node.children as VNode[]);
        }
        return true;
    });
}

/**
 * Whether a slot draws anything. Asked on every render, because `slots` is not reactive and a
 * slot that draws nothing (a `v-if` that is false) counts as absent.
 */
function hasSlot(name: 'default' | 'title' | 'subject' | 'warning'): boolean {
    const slot = slots[name];
    return slot !== undefined && drawsSomething(slot());
}
const hasDescriptionSlot = (): boolean => hasSlot('default');

/** Whether the button is held: a lookup is running, and no request is. */
const held = computed<boolean>(() => !!props.pending && !props.busy);

/** Why it is held. A blank text is none, and would leave the button live. */
const heldReason = computed<string>(() =>
    props.pendingLabel?.trim() ? props.pendingLabel : labels.value.confirmPending,
);

/** What the note's live region says: the note from its first change since the dialog opened. */
const noteSaid = ref('');
watch([() => props.open, () => noteLines.value.join(' ')], ([open, text], [wasOpen]) => {
    noteSaid.value = open && wasOpen ? text : '';
});

/** What is read in the warning's place: the reason while held, never the last answer's warning. */
const consequence = computed<string | undefined>(() =>
    held.value ? heldReason.value : props.warning,
);

/**
 * Whether the button has been held since the dialog opened. The live region is drawn from then on,
 * so it is there, and empty, before the warning it says.
 */
const wasHeld = ref(false);
watch(
    [() => props.open, held],
    ([open, now]) => {
        wasHeld.value = open && (wasHeld.value || now);
    },
    { immediate: true },
);

/** What a description slot is followed by in the screen-reader description. */
const spokenAfterSlot = computed<string>(() =>
    [consequence.value, ...noteLines.value].filter((part): part is string => !!part).join(' '),
);

/** What a warning slot is followed by there. */
const spokenNote = computed<string>(() => noteLines.value.join(' '));

/** What a screen reader hears on opening: the description, the warning and the note, as drawn. */
const spokenDescription = computed<string>(
    () =>
        [props.description, consequence.value, ...noteLines.value]
            .filter((part): part is string => !!part)
            .join(' ') || props.title,
);

/** The whole percentage of a measured line, `null` while it is indeterminate. */
const percent = computed<number | null>(() => {
    const fraction = props.progress;
    if (fraction === undefined || fraction === null || Number.isNaN(fraction)) {
        return null;
    }

    return Math.round(Math.min(1, Math.max(0, fraction)) * 100);
});

const guard = createConfirmGuard();
/** The confirm button's own window, opened when an answer lands (PENDING). */
const landed = createConfirmGuard();
/**
 * Whether the window that is open, if one is, was opened by a Confirm. It is cleared where the
 * window ends early and when Cancel reports; after the 500 ms it may stay set, which is harmless,
 * because all it does is let Cancel release a window that has already ended.
 */
let confirmOpenedWindow = false;
watch(
    () => props.open,
    () => {
        guard.release();
        landed.release();
        confirmOpenedWindow = false;
    },
);
watch(held, (now) => {
    landed.release();
    if (!now && !props.busy) landed.take();
});

function answer(report: () => void): void {
    if (guard.take()) {
        report();
    }
}

function confirmPress(): void {
    if (held.value || !landed.take()) return;
    landed.release();
    answer(() => {
        confirmOpenedWindow = true;
        emit('confirm');
    });
}

/** Cancel, which under `cancelWhileBusy` abandons a running request inside a Confirm's window. */
function cancelPress(): void {
    if (props.busy && props.cancelWhileBusy && confirmOpenedWindow) guard.release();
    answer(() => {
        confirmOpenedWindow = false;
        emit('update:open', false);
    });
}

/** Component refs, so the elements are behind `$el`. */
const cancel = ref<ComponentPublicInstance | null>(null);
const confirmButton = ref<ComponentPublicInstance | null>(null);

/**
 * After a refusal the focus returns to the confirm button when it fell out of the dialog. The
 * refusal is pending from the moment `busy` ends while the dialog is open until an `error` is set,
 * or until the dialog closes or turns busy again, so an `error` set a tick after `busy` ends still
 * counts. Read after the redraw, so the button is no longer busy when it takes the focus.
 */
let refusalPending = false;
watch(
    [() => props.busy, () => props.open, () => props.error],
    ([busy, open, error], [wasBusy]) => {
        if (busy || !open) {
            refusalPending = false;
            return;
        }
        if (wasBusy) refusalPending = true;
        if (!refusalPending || !error) return;
        refusalPending = false;
        const button = confirmButton.value?.$el as HTMLElement | undefined;
        if (!button) return;
        const panel = button.closest('[role="dialog"], [role="alertdialog"]');
        const active = document.activeElement;
        if (active && active !== document.body && active !== panel && panel?.contains(active))
            return;
        button.focus();
    },
    { flush: 'post' },
);

function focusTheWayOut(event: Event): void {
    event.preventDefault();
    (cancel.value?.$el as HTMLElement | undefined)?.focus();
}
// The plain dialog's discard question is not this family's: `withoutDiscard` keeps
// `confirm-discard` and a `discard` listener off the inner `Dialog`, and every other attribute
// reaches it as it did when it fell through.
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
// The family's own listeners are merged ahead of the consumer's attributes, so a consumer's
// listener for the same event runs after the family's own, as it did when it fell through.
const dialogBindings = (): Record<string, unknown> =>
    mergeProps(
        {
            'onUpdate:open': (v: boolean) => emit('update:open', v),
            onOpenAutoFocus: focusTheWayOut,
        },
        props.tone === 'danger' ? { role: 'alertdialog' } : {},
        withoutDiscard(attrs),
    );
</script>

<template>
    <Dialog
        :open="props.open"
        :title="props.title"
        :description="spokenDescription"
        :persistent="props.busy && !props.cancelWhileBusy"
        hide-close
        size="md"
        v-bind="dialogBindings()"
    >
        <template v-if="hasSlot('title')" #title><slot name="title" /></template>
        <template v-if="!held && hasSlot('warning')" #description>
            <template v-if="hasDescriptionSlot()"><slot />{{ ' ' }}</template>
            <template v-else-if="props.description">{{ `${props.description} ` }}</template>
            <slot name="warning" />{{ spokenNote ? ` ${spokenNote}` : '' }}
        </template>
        <template v-else-if="hasDescriptionSlot()" #description>
            <slot />{{ spokenAfterSlot ? ` ${spokenAfterSlot}` : '' }}
        </template>
        <div class="flex flex-col gap-2.5">
            <p
                v-if="hasDescriptionSlot() || props.description"
                class="text-muted-foreground text-sm"
            >
                <slot v-if="hasDescriptionSlot()" />
                <template v-else>{{ props.description }}</template>
            </p>
            <p
                v-if="hasSlot('subject') || props.subject"
                data-testid="confirm-dialog-subject"
                class="border-border bg-muted/30 rounded-[10px] border px-2.5 py-2 text-sm font-semibold"
            >
                <slot v-if="hasSlot('subject')" name="subject" />
                <template v-else>{{ props.subject }}</template>
            </p>
            <div v-if="held" data-slot="confirm-dialog-pending" :class="PENDING">
                <Skeleton :lines="2" width="88%" />
            </div>
            <p
                v-else-if="hasSlot('warning') || props.warning"
                data-testid="confirm-dialog-warning"
                class="border-destructive bg-destructive/10 text-destructive-on-wash rounded-[10px] border px-2.5 py-1.5 text-xs"
            >
                <slot v-if="hasSlot('warning')" name="warning" />
                <template v-else>{{ props.warning }}</template>
            </p>
            <span v-if="wasHeld" role="status" aria-live="polite" class="sr-only"
                ><slot v-if="!held && hasSlot('warning')" name="warning" /><template v-else>{{
                    held ? '' : props.warning
                }}</template></span
            >
            <div v-if="noteLines.length > 0" data-slot="confirm-dialog-note" :class="NOTE">
                <InfoIcon :class="NOTE_GLYPH" />
                <p v-for="(line, index) in noteLines" :key="index" :class="NOTE_LINE">
                    {{ line }}
                </p>
            </div>
            <span v-if="props.announceNote" role="status" aria-live="polite" class="sr-only">{{
                noteSaid
            }}</span>
            <p
                v-if="props.error"
                role="alert"
                data-testid="confirm-dialog-error"
                class="text-destructive text-xs"
            >
                {{ props.error }}
            </p>
            <div v-if="props.busy && props.progress !== undefined" class="flex flex-col gap-1.5">
                <span
                    data-slot="confirm-progress"
                    role="progressbar"
                    :aria-label="props.title"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    :aria-valuenow="percent ?? undefined"
                    :aria-valuetext="props.progressLabel"
                    class="bg-muted relative block h-1 w-full overflow-hidden rounded-full"
                >
                    <span
                        v-if="percent === null"
                        class="bg-primary animate-table-progress absolute inset-y-0 left-0 w-1/3 rounded-full motion-reduce:translate-x-full motion-reduce:animate-none"
                    />
                    <span
                        v-else
                        class="bg-primary block h-full rounded-full"
                        :style="{ width: `${percent}%` }"
                    />
                </span>
                <p
                    v-if="props.progressLabel"
                    data-testid="confirm-progress-label"
                    class="text-muted-foreground text-xs tabular-nums"
                >
                    {{ props.progressLabel }}
                </p>
            </div>
        </div>

        <template #footer>
            <Button
                ref="cancel"
                type="button"
                variant="outline"
                data-testid="confirm-dialog-cancel"
                :disabled="props.busy && !props.cancelWhileBusy"
                @click="cancelPress"
            >
                {{ props.cancelLabel ?? labels.cancel }}
            </Button>
            <Button
                ref="confirmButton"
                type="button"
                :variant="props.tone === 'danger' ? 'destructive-solid' : 'default'"
                data-testid="confirm-dialog-confirm"
                :loading="props.busy"
                :disabled-reason="held ? heldReason : undefined"
                @click="confirmPress"
            >
                {{ props.confirmLabel ?? labels.confirm }}
            </Button>
        </template>
    </Dialog>
</template>
