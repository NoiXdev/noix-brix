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
} from '@noix-dev/brix-vue';
import { nextTick, ref } from 'vue';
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

function showWarning(): void {
    remainingMs.value = 90_000;
    phase.value = 'warning';
}

function showEnded(why: SessionEndReason, text?: string): void {
    reason.value = why;
    endedText.value = text;
    phase.value = 'ended';
}

/** Stands in for the keep-alive round trip, so the locked buttons can be watched. */
function stay(): void {
    busy.value = true;
    lastAnswer.value = 'Stay signed in: request sent.';
    setTimeout(() => {
        busy.value = false;
        phase.value = 'active';
        lastAnswer.value = 'Stay signed in: the session was extended.';
    }, 900);
}

function logout(): void {
    lastAnswer.value = 'Sign out now: the application would log out.';
    showEnded('idle');
}

function signIn(): void {
    lastAnswer.value = 'Sign in again: the application would redirect.';
    phase.value = 'active';
}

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
                      without closing anything."
            >
                <div class="flex flex-wrap items-center gap-3">
                    <Button variant="outline" @click="showWarning">Show the warning</Button>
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
                    @stay="stay"
                    @logout="logout"
                    @sign-in="signIn"
                />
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
