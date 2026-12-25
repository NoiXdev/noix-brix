<script setup lang="ts">
import { Button, Card, FormField, Input, NumericKeypad, PinField } from '@noix-dev/brix-vue';
import { nextTick, onBeforeUnmount, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

// K1: the pad alone.
const empty = ref('');
const enough = ref('2468');
const busy = ref(false);
const disabled = ref(false);
const started = ref('none yet');
const startValue = ref('');
const wide = ref('');
const onCard = ref('');
const aloneSubmitted = ref('none yet');

// K2: with a text field.
const job = ref('');
const jobError = ref<string | undefined>(undefined);
const opened = ref('none yet');
const JOBS_ON_THE_BENCH = ['1042', '1043', '1057'];

function openJob(value: string): void {
    if (JOBS_ON_THE_BENCH.includes(value)) {
        jobError.value = undefined;
        opened.value = `job ${value}`;
        job.value = '';
        return;
    }
    jobError.value = `No job ${value} on the bench.`;
}

// K3: with a PIN field that only shows the value. The one pad on the page that takes the keys.
const pin = ref('');
const checking = ref(false);
const wrongPin = ref(false);
const signedIn = ref(false);
let check: ReturnType<typeof setTimeout> | undefined;

function signIn(value: string): void {
    checking.value = true;
    wrongPin.value = false;
    check = setTimeout(() => {
        checking.value = false;
        pin.value = '';
        if (value === '2468') signedIn.value = true;
        else wrongPin.value = true;
    }, 800);
}

const bin = ref('');
const found = ref('none yet');

// K4: choosing a PIN and repeating it.
const choice = ref('');
const firstPin = ref<string | null>(null);
const mismatch = ref(false);
const matched = ref(false);
const stepTitle = ref<HTMLElement | null>(null);

async function choose(value: string): Promise<void> {
    if (firstPin.value === null) {
        firstPin.value = value;
        choice.value = '';
        await nextTick();
        stepTitle.value?.focus({ preventScroll: true });
        return;
    }
    if (value === firstPin.value) {
        matched.value = true;
        mismatch.value = false;
        return;
    }
    mismatch.value = true;
    choice.value = '';
}

onBeforeUnmount(() => clearTimeout(check));
</script>

<template>
    <FamilyPage
        family="numeric-keypad"
        crumb="More pickers · Numeric keypad"
        title="Numeric keypad"
        lead="An on-screen number pad for a touch screen with no keyboard: twelve keys, 1 to 9, then
              backspace, 0 and OK, that type a string of digits. It has no display of its own: pair
              it with a field or a read-only PIN field on the same model. One pad on a page takes
              the digits a hardware keyboard types; on this page that is the sign-in pad, and every
              other pad passes `hardware-keys` false."
    >
        <template #variants>
            <DemoBlock
                title="The pad alone"
                note="The phone layout: 1 2 3 on top, 0 below 8. OK stays unavailable, still
                      reachable, until the value reaches `min-length`. Press and hold a key to see
                      its pressed look; a quick tap holds it for 120ms."
            >
                <div class="flex flex-wrap items-start gap-8">
                    <div class="grid gap-2">
                        <p class="text-muted-foreground text-xs">Empty · OK unavailable</p>
                        <NumericKeypad
                            v-model="empty"
                            :min-length="4"
                            :max-length="4"
                            :hardware-keys="false"
                            aria-label="Empty pad"
                            @submit="aloneSubmitted = $event"
                        />
                    </div>
                    <div class="grid gap-2">
                        <p class="text-muted-foreground text-xs">Enough digits · OK available</p>
                        <NumericKeypad
                            v-model="enough"
                            :min-length="4"
                            :busy="busy"
                            :disabled="disabled"
                            :hardware-keys="false"
                            aria-label="Pad with enough digits"
                            @submit="aloneSubmitted = $event"
                        />
                        <label class="flex items-center gap-2 text-sm">
                            <input v-model="busy" type="checkbox" /> Busy
                        </label>
                        <label class="flex items-center gap-2 text-sm">
                            <input v-model="disabled" type="checkbox" /> Disabled
                        </label>
                    </div>
                    <div class="grid gap-2">
                        <p class="text-muted-foreground text-xs">An action in OK's place</p>
                        <NumericKeypad
                            v-model="startValue"
                            :min-length="4"
                            :hardware-keys="false"
                            aria-label="Pad with an action"
                        >
                            <template #action="{ value, ready }">
                                <Button :disabled="!ready" @click="started = value">Start</Button>
                            </template>
                        </NumericKeypad>
                    </div>
                </div>
                <p class="text-muted-foreground mt-2 text-xs">
                    Last OK: {{ aloneSubmitted }}. Last start: {{ started }}.
                </p>
            </DemoBlock>
            <DemoBlock
                title="A wider pad, and a pad on a card"
                note="Given a width, the keys share it and keep their height. On a card the focus
                      ring's gap stays the page's colour."
            >
                <div class="flex flex-wrap items-start gap-8">
                    <NumericKeypad
                        v-model="wide"
                        class="w-80"
                        :hardware-keys="false"
                        aria-label="Wider pad"
                    />
                    <Card class="p-4">
                        <NumericKeypad
                            v-model="onCard"
                            :hardware-keys="false"
                            aria-label="Pad on a card"
                        />
                    </Card>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="With a text field"
                note="The field and the pad share one model. The field takes `inputmode` none, so a
                      touch screen opens no keyboard of its own over the pad, and a hardware
                      keyboard still types into it. The pad is named after the field. Try 1099."
            >
                <div class="grid max-w-xs gap-3">
                    <FormField
                        v-slot="field"
                        label="Job number"
                        hint="4 to 6 digits, on the job card."
                        :error="jobError"
                    >
                        <Input v-model="job" v-bind="field.attrs" inputmode="none" />
                        <NumericKeypad
                            v-model="job"
                            :min-length="4"
                            :max-length="6"
                            :hardware-keys="false"
                            :labels="{ numericKeypadSubmit: 'Open' }"
                            :aria-labelledby="field.attrs['aria-labelledby']"
                            @submit="openJob"
                        />
                    </FormField>
                    <p class="text-muted-foreground text-xs">Opened: {{ opened }}.</p>
                </div>
            </DemoBlock>
            <DemoBlock
                title="With a PIN field that only shows the value"
                note="The bench screen's sign-in, at the touch size. This pad takes the digits a
                      hardware keyboard types. OK checks for 800ms; 2468 signs in, any other PIN
                      is refused."
            >
                <div data-brix-control-size="touch">
                    <Card class="grid w-fit gap-4 p-6">
                        <div>
                            <h3 class="text-lg font-semibold">Sign in at the bench</h3>
                            <p class="text-muted-foreground text-sm">Enter your four-digit PIN.</p>
                        </div>
                        <PinField
                            :model-value="pin"
                            label="Mechanic PIN"
                            :length="4"
                            :interactive="false"
                        />
                        <p v-if="wrongPin" role="alert" class="text-destructive text-sm">
                            Wrong PIN. Try again.
                        </p>
                        <p v-if="signedIn" class="text-sm">Signed in.</p>
                        <NumericKeypad
                            v-model="pin"
                            :max-length="4"
                            :min-length="4"
                            :busy="checking"
                            :labels="{ numericKeypadSubmit: 'Sign in' }"
                            aria-label="Mechanic PIN pad"
                            @submit="signIn"
                        />
                    </Card>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Not masked"
                note="Unmasked, the readout shows the digits, and says them to a screen reader."
            >
                <div class="grid w-fit gap-4">
                    <div>
                        <h3 class="font-semibold">Shelf bin</h3>
                        <p class="text-muted-foreground text-sm">Scan or key the bin number.</p>
                    </div>
                    <PinField
                        :model-value="bin"
                        label="Bin number"
                        :length="4"
                        :interactive="false"
                        :masked="false"
                    />
                    <NumericKeypad
                        v-model="bin"
                        :max-length="4"
                        :min-length="4"
                        :hardware-keys="false"
                        :labels="{ numericKeypadSubmit: 'Find' }"
                        aria-label="Bin number pad"
                        @submit="found = `bin ${$event}`"
                    />
                    <p class="text-muted-foreground text-xs">Found: {{ found }}.</p>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Choosing a PIN and repeating it"
                note="One pad and one readout, used twice: the page keeps the first PIN, clears the
                      value, moves the focus to the new title and compares on the second OK."
            >
                <div class="grid w-fit gap-4">
                    <div>
                        <h3 ref="stepTitle" tabindex="-1" class="font-semibold outline-none">
                            {{ firstPin === null ? 'Choose your PIN' : 'Repeat the PIN' }}
                        </h3>
                        <p class="text-muted-foreground text-sm">
                            {{
                                firstPin === null
                                    ? 'Four digits. You sign in with it at every bench.'
                                    : 'Enter the same four digits again.'
                            }}
                        </p>
                    </div>
                    <PinField
                        :model-value="choice"
                        label="New PIN"
                        :length="4"
                        :interactive="false"
                    />
                    <p v-if="mismatch" role="alert" class="text-destructive text-sm">
                        The PINs do not match. Enter the PIN again.
                    </p>
                    <p
                        v-if="matched"
                        class="text-success-on-wash flex items-center gap-1.5 text-sm"
                    >
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                            class="size-4 shrink-0"
                        >
                            <path d="M20 6 9 17l-5-5" />
                        </svg>
                        The PINs match
                    </p>
                    <NumericKeypad
                        v-model="choice"
                        :max-length="4"
                        :min-length="4"
                        :hardware-keys="false"
                        :labels="{ numericKeypadSubmit: firstPin === null ? 'Next' : 'Save' }"
                        aria-label="New PIN pad"
                        @submit="choose"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { NumericKeypad, PinField } from '@noix-dev/brix-vue';

&lt;PinField :model-value="pin" :length="4" :interactive="false" /&gt;
&lt;NumericKeypad v-model="pin" :max-length="4" :min-length="4" @submit="signIn" /&gt;

The pad takes a hardware keyboard's digits while it is mounted; pass `:hardware-keys="false"`
to every pad but one. It is on the root barrel: no subpath is needed.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
