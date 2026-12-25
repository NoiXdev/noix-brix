<script setup lang="ts">
import { SESSION_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import {
    type ComponentPublicInstance,
    computed,
    nextTick,
    ref,
    useAttrs,
    useSlots,
    watch,
} from 'vue';
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    SESSION_WARNING_MS,
    type SessionEndReason,
    type SessionPhase,
    formatRemaining,
} from '../../lib/sessionMonitor';
import { Button } from '../button';
import { Dialog } from '../dialog';
import { CircleAlertIcon, CircleCheckIcon, TriangleAlertIcon } from '../icon';
import { Spinner } from '../spinner';

/**
 * The two dialogs of a session's life, driven by the monitor's phase: a warning while the
 * client deadline is two minutes away, and a notice once the session has ended. State enters by
 * props and leaves by events: the component owns no timer and no open flag, so the phase is the
 * only thing that can open or close either dialog, and it cannot drift from it.
 *
 * The ownership rule is ADR 0017.
 *
 * - `warning` opens the warning: a countdown, a bar that follows it, and two answers, `stay`
 *   and `logout`;
 * - `ended` opens the notice, whose body names why (`reason`: inactivity, expiry, or a sign-out
 *   in another window; no reason at all reads as inactivity) and whose one answer is `signIn`;
 * - `stopped` and `active` draw nothing. The two are never open together.
 *
 * `busy` is a request in flight: the primary turns busy (`Button`'s `loading`, a spinner and
 * `aria-disabled`, still focusable). In the warning it is the stay request and the other button is
 * disabled. In the ended dialog it is the application's sign-in ("signing in"): the primary is
 * busy and refuses a second press, so a body's form is not submitted twice, and "Sign out" is
 * unavailable (`aria-disabled`, faded to `opacity-50`, still focusable, its press ignored). Nothing
 * closes either dialog, busy or not: Escape and a press outside do nothing.
 *
 * SIGNING IN AGAIN IN PLACE. The ended dialog takes a body (the default slot), drawn under the
 * reason in the text column: typically the application's own sign-in form. With a body the
 * footer draws "Sign out" (`endedSignOut`, emits `logout`) beside the primary, unless
 * `hideLogout`. `signInForm` names a form in the body: the primary is then `type="submit"` with
 * `form` set to it, so pressing it submits the application's form, and `signIn` is not emitted.
 * On open, focus goes to the first enabled field in the body, else to the primary. Once the
 * application has signed the person in again (the monitor's `reauthenticated()`), pass
 * `signedInAgain`: while it is true and the phase is `active` the same dialog stays open in its
 * success state, with the success tile, `endedAgainTitle` as its name, `endedAgainText`, and one
 * "Close" button with focus, which emits `acknowledge` (call the monitor's `acknowledge()`). The
 * props of the same names replace those two catalogue words in this state only, in the dialog and
 * in what is said aloud, as `endedText` replaces the reason sentence; a blank one is absent.
 *
 * CHECKING. `checking` (the monitor's `confirming`) swaps the warning's countdown and bar for a
 * 14px spinner and `warningChecking`, which also becomes the dialog's description; both buttons
 * are disabled, so focus moves to the panel (also when the warning opens already checking), and
 * back to "Stay signed in" when `checking` ends with the warning still open. The line is said once,
 * as the description the focused panel reads; it carries no live region of its own. When `checking`
 * ends with the warning still at zero, the check failed (a rejection, or the monitor's
 * `confirmTimeoutMs` ran out; an `expired` answer keeps the monitor `confirming` through the
 * logout it starts, so the warning stays checking until it ends): the buttons are usable again and `warningCheckFailed` is drawn under
 * the countdown and said through a polite status region, mounted empty when the check starts and
 * kept while the warning is open, so its words arrive into a region that was already there. `hideLogout` draws
 * the warning with "Stay signed in" alone (a kiosk's short warning).
 *
 * SAID ALOUD. The success state's title and text are also said through a status region in the
 * ended dialog, mounted empty while the dialog holds a body, because a moved focus inside one
 * dialog does not read its changed name again.
 *
 * COMPOSITION. Each is `Dialog` and nothing else, the way `ConfirmDialog` composes it: the
 * overlay, the portal, the focus trap and the stacking are its. `hideClose` and `persistent`
 * together, because Escape and a press outside must not dismiss a dialog that is answered with
 * its own buttons, and `role="alertdialog"` because both interrupt.
 *
 * FOCUS. The ended dialog has one button, which reka focuses on its own. The warning's focus
 * opens on staying signed in, the safe answer to a dialog that appears while someone is typing;
 * reka's own default would take the first button, which is the sign-out. The event is cancelled
 * and the focus placed, so reordering the footer cannot make signing out the default.
 *
 * ATTRIBUTES. The attributes you pass land on the ended dialog's panel, the one that holds your
 * body; the warning takes none, so an `id` never names two elements while one dialog closes and
 * the other opens. Its `role` and `title` are the component's own.
 *
 * COLOUR. Roles only, no `dark:` branch. The tone rides in a 44px tile: a 10% `--warning` wash
 * with `--warning-on-wash` ink for the warning, the same shape in `--primary` for the ended
 * dialog. The panel is `--popover`, lighter than the page in dark; the tile's glyph is not text
 * and the words are `--foreground` and `--muted-foreground`, so no text rests on a wash here.
 * The bar is a tint and a fill of `--warning` with nothing read on it (the number beside it is
 * the reading).
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<
    {
        /**
         * The monitor's phase, which alone opens the dialogs: `warning` the warning, `ended` the
         * notice, `stopped` and `active` nothing.
         */
        phase: SessionPhase;
        /** Milliseconds until the client deadline; the warning counts it down. */
        remainingMs: number;
        /** Why the session ended; picks the ended dialog's body. */
        reason: SessionEndReason | null;
        /**
         * A request is in flight: the stay request in the warning, the application's sign-in in the
         * ended dialog. The primary turns busy and the other button unavailable.
         */
        busy?: boolean;
        /**
         * The warning window the monitor was given, so the bar measures it. `SESSION_WARNING_MS`
         * when absent or not a finite number of zero or more, as the monitor reads it; 0 draws an
         * empty bar.
         */
        warningMs?: number;
        /** Replaces the ended dialog's reason sentence, for an end the three reasons do not name. */
        endedText?: string;
        /**
         * Replaces `endedAgainTitle`, the success state's name, in the dialog and in what is said
         * aloud. A blank string counts as absent.
         */
        endedAgainTitle?: string;
        /**
         * Replaces `endedAgainText`, the success state's sentence, in the dialog and in what is
         * said aloud (so a caller can say what was kept). A blank string counts as absent.
         */
        endedAgainText?: string;
        /** The id of a form in the body: the primary then submits it and emits no `signIn`. */
        signInForm?: string;
        /** The person signed in again in place: with phase `active`, the success state stays open. */
        signedInAgain?: boolean;
        /** A `confirmExpiry` question is out: the warning shows the checking line. */
        checking?: boolean;
        /** Draws no sign-out button, in the warning or beside a body. */
        hideLogout?: boolean;
        /**
         * A sentence for a request the warning started that failed, such as the sign-out: drawn
         * under the countdown as an alert while the warning is open. Blank or absent draws
         * nothing.
         */
        error?: string;
    } & /* @vue-ignore */ Omit<ElementPassThrough, 'role' | 'title'>
>();

const emit = defineEmits<{
    /** The reader chose to stay signed in. */
    stay: [];
    /** The reader chose to sign out now. */
    logout: [];
    /** The reader asked to sign in again after the session ended. */
    signIn: [];
    /** The reader closed the success state after signing in again. */
    acknowledge: [];
}>();

defineSlots<{
    /** The ended dialog's body, under the reason: typically the application's sign-in form. */
    default?: () => unknown;
}>();

const labels = useFamilyLabels(SESSION_LABELS);
const slots = useSlots();
const attrs = useAttrs();

/** A component ref, so the element is behind `$el`. */
const stay = ref<ComponentPublicInstance | null>(null);

function focusStay(event: Event): void {
    event.preventDefault();
    if (props.checking) {
        // Both buttons are disabled: the panel holds the focus, as when the check starts later.
        (event.target as HTMLElement | null)?.focus();
        return;
    }
    (stay.value?.$el as HTMLElement | undefined)?.focus();
}

/** The success state: signed in again while the clock runs. */
const again = computed(() => props.signedInAgain === true && props.phase === 'active');
const endedOpen = computed(() => props.phase === 'ended' || again.value);
const acknowledgeButton = ref<ComponentPublicInstance | null>(null);
/** The check at zero ended with the warning still at zero: it failed or timed out. */
const checkFailed = ref(false);
/** A check has started while this warning was open: its status region stays from then on. */
const checkedOnce = ref(props.checking === true);
/** The success state's words, put into its status region a tick after the region exists. */
const againSaid = ref(false);
const endedBody = ref<HTMLElement | null>(null);
const warningBody = ref<HTMLElement | null>(null);

function focusAcknowledge(): void {
    (acknowledgeButton.value?.$el as HTMLElement | undefined)?.focus();
}

/** On open: Close in the success state, else the body's first enabled field, else the engine's. */
function focusEnded(event: Event): void {
    if (again.value) {
        event.preventDefault();
        focusAcknowledge();
        return;
    }
    const field = endedBody.value?.querySelector<HTMLElement>(
        'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])',
    );
    if (field) {
        event.preventDefault();
        field.focus();
    }
}

watch(again, async (now, before) => {
    if (now && !before) {
        await nextTick();
        focusAcknowledge();
    }
});

watch(
    again,
    async (now) => {
        if (!now) {
            againSaid.value = false;
            return;
        }
        await nextTick();
        againSaid.value = again.value;
    },
    { immediate: true },
);

watch(
    () => [props.checking === true, props.phase, props.remainingMs] as const,
    ([now, phase, left], [before]) => {
        if (now) checkedOnce.value = true;
        if (phase !== 'warning') checkedOnce.value = false;
        if (now || phase !== 'warning' || left > 0) checkFailed.value = false;
        else if (before) checkFailed.value = true;
    },
);

watch(
    () => props.checking === true,
    async (now, before) => {
        if (now === before || props.phase !== 'warning') return;
        await nextTick();
        if (now) warningBody.value?.closest<HTMLElement>('[role="alertdialog"]')?.focus();
        else (stay.value?.$el as HTMLElement | undefined)?.focus();
    },
);

/**
 * The ended dialog's sign-out, beside a body: drawn through a `v-for`, so a dialog without one
 * renders no placeholder and keeps the markup it had.
 */
const endedLogout = computed<string[]>(() =>
    slots.default !== undefined && props.hideLogout !== true ? ['logout'] : [],
);

/** Unavailable while signing in: the press is ignored, the button keeps its focus. */
function pressEndedLogout(): void {
    if (!props.busy) emit('logout');
}

/*
 * The parts below are drawn through a `v-for` for the reason `endedLogout` is: a dialog that does
 * not use them renders no placeholder and keeps the markup it had.
 */
const failedLine = computed<string[]>(() => (checkFailed.value ? ['failed'] : []));
// A `v-for`, not a `v-if`: a `v-if` leaves a comment node in the markup `again.test.ts` pins.
const errorLine = computed<string[]>(() => (props.error?.trim() ? ['error'] : []));
const checkRegion = computed<string[]>(() => (checkedOnce.value ? ['region'] : []));
const againRegion = computed<string[]>(() =>
    slots.default !== undefined || again.value ? ['region'] : [],
);

function pressSignIn(): void {
    if (props.signInForm === undefined) emit('signIn');
}

const countdown = computed(() => formatRemaining(props.remainingMs));
/** The window as the monitor reads it: an invalid value is the default, and 0 an empty bar. */
const barPercent = computed(() => {
    const given = props.warningMs;
    const span =
        typeof given === 'number' && Number.isFinite(given) && given >= 0
            ? given
            : SESSION_WARNING_MS;
    return span > 0 ? Math.min(100, Math.max(0, (props.remainingMs / span) * 100)) : 0;
});
/** The success state's words: the caller's, unless blank, else the catalogue's. */
const againTitle = computed(() => props.endedAgainTitle?.trim() || labels.value.endedAgainTitle);
const againText = computed(() => props.endedAgainText?.trim() || labels.value.endedAgainText);
const endedText = computed(() => {
    if (props.endedText !== undefined) return props.endedText;
    switch (props.reason) {
        case 'expired':
            return labels.value.endedExpired;
        case 'elsewhere':
            return labels.value.endedElsewhere;
        default:
            return labels.value.endedIdle;
    }
});
</script>

<template>
    <Dialog
        :open="props.phase === 'warning'"
        :title="labels.warningTitle"
        :description="props.checking ? labels.warningChecking : labels.warningText"
        persistent
        hide-close
        role="alertdialog"
        data-testid="session-warning"
        size="md"
        @open-auto-focus="focusStay"
    >
        <div ref="warningBody" class="flex items-start gap-3">
            <span
                data-testid="session-warning-tile"
                class="bg-warning/10 text-warning-on-wash flex size-11 shrink-0 items-center justify-center rounded-xl"
            >
                <TriangleAlertIcon class="size-5" />
            </span>
            <div class="flex min-w-0 flex-1 flex-col gap-2.5">
                <p class="text-muted-foreground text-sm">{{ labels.warningText }}</p>
                <template v-if="!props.checking">
                    <p
                        data-testid="session-countdown"
                        class="text-foreground text-2xl font-semibold tabular-nums"
                    >
                        {{ countdown }}
                    </p>
                    <div
                        class="bg-warning/10 h-1.5 overflow-hidden rounded-full"
                        aria-hidden="true"
                    >
                        <div
                            data-testid="session-countdown-bar"
                            class="bg-warning h-full rounded-full"
                            :style="{ width: `${barPercent}%` }"
                        />
                    </div>
                </template>
                <p v-else data-testid="session-checking" class="flex items-center gap-2">
                    <Spinner size="sm" class="text-primary" />
                    <span class="text-muted-foreground text-sm">{{ labels.warningChecking }}</span>
                </p>
                <p
                    v-for="part in failedLine"
                    :key="part"
                    data-testid="session-check-failed"
                    aria-hidden="true"
                    class="text-destructive text-sm"
                >
                    {{ labels.warningCheckFailed }}
                </p>
                <p
                    v-for="part in errorLine"
                    :key="part"
                    role="alert"
                    data-testid="session-error"
                    class="text-destructive text-sm"
                >
                    {{ props.error }}
                </p>
                <p v-for="part in checkRegion" :key="part" role="status" class="sr-only">
                    {{ checkFailed ? labels.warningCheckFailed : '' }}
                </p>
            </div>
        </div>

        <template #footer>
            <Button
                v-if="!props.hideLogout"
                type="button"
                variant="outline"
                data-testid="session-logout"
                :disabled="props.busy || props.checking"
                @click="emit('logout')"
            >
                {{ labels.warningLogout }}
            </Button>
            <Button
                ref="stay"
                type="button"
                data-testid="session-stay"
                :loading="props.busy"
                :disabled="props.checking"
                @click="emit('stay')"
            >
                {{ labels.warningStay }}
            </Button>
        </template>
    </Dialog>

    <Dialog
        v-bind="attrs"
        :open="endedOpen"
        :title="again ? againTitle : labels.endedTitle"
        :description="again ? againText : endedText"
        persistent
        hide-close
        role="alertdialog"
        data-testid="session-ended"
        size="md"
        @open-auto-focus="focusEnded"
    >
        <div class="flex items-start gap-3">
            <p v-for="part in againRegion" :key="part" role="status" class="sr-only">
                {{ againSaid ? `${againTitle}. ${againText}` : '' }}
            </p>
            <span
                v-if="again"
                data-testid="session-ended-tile"
                class="bg-success/10 text-success-on-wash flex size-11 shrink-0 items-center justify-center rounded-xl"
            >
                <CircleCheckIcon class="size-5" />
            </span>
            <span
                v-else
                data-testid="session-ended-tile"
                class="bg-primary/10 text-primary-on-wash flex size-11 shrink-0 items-center justify-center rounded-xl"
            >
                <CircleAlertIcon class="size-5" />
            </span>
            <div v-if="slots.default && !again" ref="endedBody" class="grid min-w-0 flex-1 gap-2.5">
                <p data-testid="session-ended-reason" class="text-muted-foreground text-sm">
                    {{ endedText }}
                </p>
                <slot />
            </div>
            <p v-else data-testid="session-ended-reason" class="text-muted-foreground text-sm">
                {{ again ? againText : endedText }}
            </p>
        </div>

        <template #footer>
            <Button
                v-if="again"
                ref="acknowledgeButton"
                type="button"
                data-testid="session-acknowledge"
                @click="emit('acknowledge')"
            >
                {{ labels.close }}
            </Button>
            <template v-else>
                <Button
                    v-for="part in endedLogout"
                    :key="part"
                    type="button"
                    variant="outline"
                    data-testid="session-ended-logout"
                    :aria-disabled="props.busy ? 'true' : undefined"
                    :class="props.busy ? 'opacity-50' : undefined"
                    @click="pressEndedLogout"
                >
                    {{ labels.endedSignOut }}
                </Button>
                <Button
                    :type="props.signInForm !== undefined ? 'submit' : 'button'"
                    :form="props.signInForm"
                    data-testid="session-sign-in"
                    :loading="props.busy"
                    @click="pressSignIn"
                >
                    {{ labels.endedSignIn }}
                </Button>
            </template>
        </template>
    </Dialog>
</template>
