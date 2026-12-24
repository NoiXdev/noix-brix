<script setup lang="ts">
import {
    Button,
    FormField,
    IDLE_TIMER_ORANGE_MS,
    IdleTimer,
    Input,
    SESSION_WARNING_MS,
    SessionDialogs,
    type SessionEndReason,
    type SessionPhase,
    provideUiLabels,
} from '@noix-dev/brix-vue';
import { defineComponent, nextTick, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';

/**
 * The page stands in for the application: it holds the four values a session monitor would
 * hand the components (phase, time left, end reason, a request in flight) as plain refs, and
 * answers their three events. No monitor runs here, so every state can be set by hand and held.
 */
const RESTING_MS = 7_182_000;

const phase = ref<SessionPhase>('active');
const remainingMs = ref(SESSION_WARNING_MS);
const reason = ref<SessionEndReason | null>(null);
/** The application's own sentence for an end the three reasons do not name. */
const endedText = ref<string | undefined>(undefined);
const OTHER_END = 'The bench was handed to the next shift, so this session was closed.';
const busy = ref(false);
const chipMs = ref(RESTING_MS);
const note = ref('Chain waxed');
const lastAnswer = ref('Nothing answered yet.');
/** The next sign-out from the warning fails, and the warning says so under its countdown. */
const signOutFails = ref(false);
const signOutError = ref<string | undefined>(undefined);

function showWarning(): void {
    remainingMs.value = 90_000;
    signOutError.value = undefined;
    signOutFails.value = false;
    phase.value = 'warning';
}

function showEnded(why: SessionEndReason, text?: string): void {
    reason.value = why;
    endedText.value = text;
    phase.value = 'ended';
}

/** Stands in for the keep-alive round trip, so the locked buttons can be watched. */
function stay(): void {
    signOutError.value = undefined;
    busy.value = true;
    lastAnswer.value = 'Stay signed in: request sent.';
    setTimeout(() => {
        busy.value = false;
        phase.value = 'active';
        lastAnswer.value = 'Stay signed in: the session was extended.';
    }, 900);
}

function logout(): void {
    if (signOutFails.value) {
        signOutError.value = undefined;
        lastAnswer.value = 'Sign out now: the request failed.';
        setTimeout(() => {
            signOutError.value = 'Signing out failed. Check the connection and try again.';
        }, 400);
        return;
    }
    lastAnswer.value = 'Sign out now: the application would log out.';
    showEnded('idle');
}

function signIn(): void {
    lastAnswer.value = 'Sign in again: the application would redirect.';
    phase.value = 'active';
}

/**
 * Signing in again in place: Pavel Idris was signed out after 30 minutes and signs in again in
 * the ended dialog's body. The password is checked by the page; "spokes" is the right one.
 */
const againPhase = ref<SessionPhase>('active');
const signedInAgain = ref(false);
const checking = ref(false);
const password = ref('');
const passwordError = ref<string | undefined>(undefined);
const signingIn = ref(false);

function endForPavel(): void {
    password.value = '';
    passwordError.value = undefined;
    signedInAgain.value = false;
    againPhase.value = 'ended';
}

function submitPassword(): void {
    if (signingIn.value) return;
    passwordError.value = undefined;
    signingIn.value = true;
    setTimeout(() => {
        signingIn.value = false;
        if (password.value !== 'spokes') {
            passwordError.value = 'That password is not right. Try again.';
            return;
        }
        // What the monitor's `reauthenticated(lifetime)` does: the clock runs, the flag is set.
        againPhase.value = 'active';
        signedInAgain.value = true;
    }, 700);
}

function showChecking(): void {
    remainingAgain.value = 0;
    againPhase.value = 'warning';
    checking.value = true;
    setTimeout(() => {
        checking.value = false;
    }, 1500);
}

const remainingAgain = ref(0);

/** The kiosk at the counter: a ten-second warning in its own words, with no sign-out. */
const kioskPhase = ref<SessionPhase>('active');
const kioskMs = ref(10_000);
const KioskWords = defineComponent({
    setup(_, { slots }) {
        provideUiLabels({ warningTitle: 'Still there?', warningStay: 'Keep going' });
        return () => slots.default?.();
    },
});

const find = (testid: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);

async function until(present: boolean, testid: string): Promise<void> {
    await nextTick();
    for (let tries = 0; tries < 20 && (find(testid) !== null) !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

function opening(label: string, testid: string, set: () => void, undo: () => void) {
    return {
        name: label,
        open: async () => {
            set();
            await until(true, testid);
            if (find(testid) === null) {
                throw new Error(`no element with data-testid "${testid}" on the page after open`);
            }
        },
        close: async () => {
            undo();
            await until(false, testid);
        },
    };
}

/**
 * Both dialogs are absent until the phase asks for them and reka teleports them to the body,
 * so without a declared state the walk measures a page with no dialog on it. The chip is on the
 * page already, in both tones at once (the fixed pair under "The idle chip"), so the resting
 * walk reads both inks and no state is declared for them: the instrument refuses a state that
 * opens nothing, and says so. Each state throws, naming the test id it looked for, when it is
 * not on the page.
 */
const openStates: OpenState[] = [
    opening('the warning dialog', 'session-warning', showWarning, () => {
        phase.value = 'active';
    }),
    opening(
        'the signed-out dialog',
        'session-ended',
        () => showEnded('idle'),
        () => {
            phase.value = 'active';
        },
    ),
    // The second dialog's ended state while the page checks the password: the primary busy,
    // "Sign out" unavailable. Opened without the round trip, so nothing signs Pavel in.
    opening(
        'the ended dialog while signing in',
        'session-ended',
        () => {
            signingIn.value = true;
            againPhase.value = 'ended';
        },
        () => {
            signingIn.value = false;
            againPhase.value = 'active';
        },
    ),
];
</script>

<template>
    <FamilyPage
        family="session"
        crumb="Application · Session"
        title="Session"
        :open-states="openStates"
        lead="A chip that counts down to the sign-out, and the two dialogs of a session's life: a
              warning two minutes before the end and a notice once it has ended. Both only draw
              what they are given and emit what the reader chose. The clock, the keep-alive
              request and the redirect are the application's, so this page holds the values by
              hand."
    >
        <template #variants>
            <DemoBlock
                title="The idle chip"
                note="Whole minutes while a minute or more is left, seconds in the last one. From
                      five minutes (inclusive) it turns to the warning tone; one millisecond
                      above, it rests. `warn-from-ms` moves that point: the last chip in the first
                      row warns from ten minutes. `collapsed` puts the unit under the number. The chip sits
                      on the page background, which is the ground its ink is measured on."
            >
                <div class="mb-4 flex flex-wrap items-center gap-4">
                    <IdleTimer :remaining-ms="RESTING_MS" />
                    <IdleTimer :remaining-ms="IDLE_TIMER_ORANGE_MS + 1" />
                    <IdleTimer :remaining-ms="IDLE_TIMER_ORANGE_MS" />
                    <IdleTimer :remaining-ms="59_000" />
                    <IdleTimer :remaining-ms="IDLE_TIMER_ORANGE_MS" collapsed />
                    <IdleTimer
                        data-testid="chip-warn-from"
                        :remaining-ms="9 * 60_000"
                        :warn-from-ms="10 * 60_000"
                    />
                </div>
                <div class="flex flex-wrap items-center gap-4">
                    <IdleTimer :remaining-ms="chipMs" />
                    <IdleTimer :remaining-ms="chipMs" collapsed />
                    <Button variant="outline" @click="chipMs = RESTING_MS">Two hours</Button>
                    <Button variant="outline" @click="chipMs = IDLE_TIMER_ORANGE_MS + 1">
                        Five minutes and a bit
                    </Button>
                    <Button variant="outline" @click="chipMs = IDLE_TIMER_ORANGE_MS">
                        Five minutes
                    </Button>
                    <Button variant="outline" @click="chipMs = 59_000">59 seconds</Button>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Warning and signed out"
                note="Neither closes on Escape or a press outside: the phase is the application's,
                      so the only way out is an answer. The warning's focus opens on staying
                      signed in, not on signing out. A stay request in flight locks both buttons
                      without closing anything. When the sign-out request fails, the page hands the
                      warning an `error`, drawn under the countdown as an alert; the second button
                      shows it."
            >
                <div class="flex flex-wrap items-center gap-3">
                    <Button variant="outline" @click="showWarning">Show the warning</Button>
                    <Button
                        variant="outline"
                        data-testid="warning-fails"
                        @click="
                            showWarning();
                            signOutFails = true;
                        "
                    >
                        Warning, sign-out fails
                    </Button>
                    <Button variant="outline" @click="showEnded('idle')">Ended: inactivity</Button>
                    <Button variant="outline" @click="showEnded('expired')">Ended: expired</Button>
                    <Button variant="outline" @click="showEnded('elsewhere')">
                        Ended: elsewhere
                    </Button>
                    <Button variant="outline" @click="showEnded('idle', OTHER_END)">
                        Ended: other wording
                    </Button>
                    <span class="text-muted-foreground text-sm">{{ lastAnswer }}</span>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Over a form with unsaved input"
                note="The case that decides the warning's wording: someone is typing when it
                      appears. Show the warning, then stay signed in; what was typed is still
                      there. The dialogs are the only instance on the page."
            >
                <div class="grid max-w-xl gap-3">
                    <FormField v-slot="{ id }" label="Job note">
                        <Input :id="id" v-model="note" />
                    </FormField>
                    <div class="flex items-center gap-2">
                        <IdleTimer :remaining-ms="chipMs" />
                        <Button variant="outline" @click="showWarning">Show the warning</Button>
                    </div>
                </div>
                <SessionDialogs
                    :phase="phase"
                    :remaining-ms="remainingMs"
                    :reason="reason"
                    :busy="busy"
                    :ended-text="endedText"
                    :error="signOutError"
                    @stay="stay"
                    @logout="logout"
                    @sign-in="signIn"
                />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Signing in again in place"
                note="Pavel Idris was signed out after 30 minutes. The ended dialog holds the page's own
                      password form, so the work on the page survives; the primary submits that
                      form. The right password is spokes; a wrong one says so in the field. Once
                      signed in again the dialog stays open in its success state, worded by the page, until Close; while
                      the page checks the password the primary is busy and Sign out unavailable. The
                      check at zero shows the spinner in place of the countdown; this one gets no
                      answer, so it ends as a failed check."
            >
                <div class="flex flex-wrap gap-2">
                    <Button variant="outline" data-testid="again-end" @click="endForPavel">
                        Sign Pavel out after 30 minutes
                    </Button>
                    <Button variant="outline" data-testid="again-check" @click="showChecking">
                        Show the check at zero
                    </Button>
                    <Button
                        variant="outline"
                        data-testid="again-kiosk"
                        @click="kioskPhase = 'warning'"
                    >
                        Show the kiosk's warning
                    </Button>
                </div>
                <SessionDialogs
                    :phase="againPhase"
                    :remaining-ms="remainingAgain"
                    reason="idle"
                    ended-text="Pavel Idris, you were signed out after 30 minutes without activity. Sign in to carry on where you were."
                    ended-again-title="Back at the bench"
                    ended-again-text="Your bench notes are kept. If a save failed, save again."
                    sign-in-form="sign-in-again"
                    :signed-in-again="signedInAgain"
                    :checking="checking"
                    :busy="signingIn"
                    @stay="againPhase = 'active'"
                    @logout="againPhase = 'active'"
                    @acknowledge="signedInAgain = false"
                >
                    <form id="sign-in-again" class="grid gap-2" @submit.prevent="submitPassword">
                        <FormField v-slot="{ id }" label="Password" :error="passwordError">
                            <Input
                                :id="id"
                                v-model="password"
                                type="password"
                                autocomplete="current-password"
                                data-testid="again-password"
                            />
                        </FormField>
                    </form>
                </SessionDialogs>
                <KioskWords>
                    <SessionDialogs
                        :phase="kioskPhase"
                        :remaining-ms="kioskMs"
                        reason="idle"
                        :warning-ms="10_000"
                        hide-logout
                        @stay="kioskPhase = 'active'"
                    />
                </KioskWords>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>const session = createSessionMonitor({ storageKey: 'my-app.session', keepAlive, logout, signInAgain });
onMounted(() =&gt; session.start(lifetimeMinutes)); onBeforeUnmount(session.stop);

&lt;IdleTimer :remaining-ms="session.remainingMs.value" /&gt;
&lt;SessionDialogs :phase="session.phase.value" :remaining-ms="session.remainingMs.value"
  :reason="session.reason.value" @stay="session.stayLoggedIn()"
  @logout="session.logoutNow()" @sign-in="session.signInAgain()" /&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
