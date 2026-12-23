<script setup lang="ts">
import { createReachability, DEFAULT_UI_LABELS, formatLabel } from '@noix-dev/brix-core';
import { BlockingScreen, Button, FormField, Input } from '@noix-dev/brix-vue';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';

const labels = DEFAULT_UI_LABELS;

/**
 * THE STORE. Core's reachability store, wired to the page form the way an application wires it:
 * the screen reads `status` and `retryAt` in a subscription and prints them. The fake server
 * answers from its third probe, so the backoff can be watched (3 s, then 6 s) and "Try now"
 * shortens it. Nothing here is announced but the two words the labels give.
 */
const probes = ref(0);
const reachability = createReachability({
    probe: () =>
        new Promise<boolean>((resolve) => {
            probes.value += 1;
            setTimeout(() => resolve(probes.value >= 3), 800);
        }),
    onRecover: () => {
        announce.value = labels.blockingConnected;
    },
});
const now = ref(Date.now());
const status = ref(reachability.status);
const retryAt = ref(reachability.retryAt);
const announce = ref('');
const stopListening = reachability.subscribe(() => {
    if (reachability.status === 'checking') announce.value = labels.blockingReconnecting;
    status.value = reachability.status;
    retryAt.value = reachability.retryAt;
    now.value = Date.now();
});
const tick = setInterval(() => (now.value = Date.now()), 250);
onMounted(() => reachability.start());
onBeforeUnmount(() => {
    stopListening();
    reachability.stop();
    clearInterval(tick);
});
const countdown = computed(() =>
    retryAt.value === null
        ? undefined
        : formatLabel(labels.blockingRetryIn, {
              seconds: Math.max(0, Math.ceil((retryAt.value - now.value) / 1000)),
          }),
);
function loseConnection(): void {
    probes.value = 0;
    announce.value = '';
    reachability.lost();
}

/**
 * THE OVERLAY covers the whole playground, so it is drawn by a button and lifts itself: "Try
 * now" runs a fake retry of 1.2 s and then the overlay lifts and says "Connected".
 */
const overlayOpen = ref(false);
const overlayBusy = ref(false);
const overlayAnnounce = ref('');
let retryTimer: ReturnType<typeof setTimeout> | undefined;
function showOverlay(): void {
    overlayAnnounce.value = '';
    overlayBusy.value = false;
    overlayOpen.value = true;
}
function retryOverlay(): void {
    overlayBusy.value = true;
    overlayAnnounce.value = labels.blockingReconnecting;
    retryTimer = setTimeout(() => {
        overlayOpen.value = false;
        overlayBusy.value = false;
        overlayAnnounce.value = labels.blockingConnected;
    }, 1200);
}
onBeforeUnmount(() => clearTimeout(retryTimer));
const note = ref('Front brake pads worn to 1 mm');

const findOverlay = (): HTMLElement | null =>
    document.querySelector<HTMLElement>('[data-slot="blocking-screen"][data-mode="overlay"]');
const openStates: OpenState[] = [
    {
        name: 'the overlay, shown',
        open: async () => {
            showOverlay();
            await new Promise((resolve) => setTimeout(resolve, 30));
            if (findOverlay() === null) {
                throw new Error('no blocking overlay on the page after open');
            }
        },
        close: () => {
            overlayOpen.value = false;
        },
    },
];
</script>

<template>
    <FamilyPage
        family="blocking-screen"
        crumb="Application · Blocking screen"
        title="Blocking screen"
        :open-states="openStates"
        lead="Stops the reader when the application cannot go on: the server cannot be reached, or
              the system is in maintenance. As a page it replaces the page; as an overlay it
              covers a page that is still there, on the top layer, and holds everything under it
              still. What it says and when it shows are the application's."
    >
        <template #variants>
            <DemoBlock
                title="Maintenance, as a page"
                note="The logo in the tile's place, above an h1; no spinner and no action. The page
                      form fills the viewport's height; here a class gives it the block's."
            >
                <BlockingScreen
                    class="min-h-[340px] rounded-lg"
                    title="Back shortly"
                    message="The booking system is being serviced. Bookings made before 09:00 are safe."
                    status="Expected back at 14:00"
                    status-live
                    as="div"
                    title-as="h3"
                >
                    <template #logo>
                        <svg
                            class="text-primary size-[26px]"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            aria-hidden="true"
                        >
                            <circle cx="12" cy="12" r="9" />
                            <circle cx="12" cy="12" r="2" />
                            <path d="M12 3v7M12 14v7M3 12h7M14 12h7" />
                        </svg>
                        Spoke &amp; Chain
                    </template>
                </BlockingScreen>
            </DemoBlock>
            <DemoBlock
                title="A notice from the workshop"
                note="The notice slot holds an operator's note between the message and the status:
                      the reason note's look, start-aligned at the message's measure, with its
                      links styled by the slot. In the overlay form it describes the panel after
                      the message, and the opening focus stays on the action."
            >
                <BlockingScreen
                    class="min-h-[420px] rounded-lg"
                    as="div"
                    title-as="h3"
                    title="Back shortly"
                    message="The booking calendar is being moved to a new server."
                    status="Expected back at 14:00"
                >
                    <template #notice>
                        <p>
                            Bookings made before 9:00 are safe. Until we are back, call the front
                            desk on 020 7946 0132.
                        </p>
                        <p>
                            <a href="https://status.workshop.example/">
                                See the workshop's status page
                            </a>
                        </p>
                    </template>
                    <template #action>
                        <Button type="button">{{ labels.blockingRetry }}</Button>
                    </template>
                </BlockingScreen>
            </DemoBlock>
            <DemoBlock
                title="The three tones"
                note="Warning for a lost connection, neutral while reconnecting, info (the default)
                      for maintenance without a logo. The glyph stands still: it is a tile, not a
                      spinner."
            >
                <div class="grid gap-3 md:grid-cols-3">
                    <BlockingScreen
                        class="min-h-[220px] rounded-lg"
                        as="div"
                        title-as="h3"
                        tone="warning"
                        title="Connection lost"
                    />
                    <BlockingScreen
                        class="min-h-[220px] rounded-lg"
                        as="div"
                        title-as="h3"
                        tone="neutral"
                        title="Reconnecting…"
                    />
                    <BlockingScreen
                        class="min-h-[220px] rounded-lg"
                        as="div"
                        title-as="h3"
                        title="Back shortly"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Connection lost, wired to the store"
                note="Core's reachability store with a fake server that answers from its third
                      probe. The countdown is the store's retryAt and is never announced; while a
                      probe runs Try now stays where it is, busy, so the focus never moves, and the
                      status region says Reconnecting once per probe and, once, Connected."
            >
                <div class="grid gap-3">
                    <div class="flex flex-wrap items-center gap-3">
                        <Button
                            type="button"
                            variant="outline"
                            :disabled="status !== 'online'"
                            @click="loseConnection"
                        >
                            Lose the connection
                        </Button>
                        <span class="text-muted-foreground text-xs" data-testid="store-status"
                            >Store: {{ status }}, {{ probes }} probes</span
                        >
                    </div>
                    <BlockingScreen
                        class="min-h-[300px] rounded-lg"
                        as="div"
                        title-as="h3"
                        :tone="status === 'checking' ? 'neutral' : 'warning'"
                        :title="status === 'online' ? 'Connected' : 'Connection lost'"
                        message="The workshop server cannot be reached. Nothing you typed is lost."
                        :status="countdown"
                        :status-spinner="countdown !== undefined"
                        :busy="status === 'checking'"
                        :announce="announce"
                    >
                        <template v-if="status !== 'online'" #action>
                            <Button
                                type="button"
                                :loading="status === 'checking'"
                                @click="reachability.retry()"
                            >
                                {{ labels.blockingRetry }}
                            </Button>
                        </template>
                    </BlockingScreen>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Over a form with unsaved input"
                note="The overlay covers the whole playground on layer 70 over a 55% scrim, so the
                      form stays visible and its note is still there. Everything under it is inert
                      and Escape does nothing; Try now retries, and the overlay lifts by itself."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent>
                    <FormField v-slot="{ id }" label="Job note">
                        <Input :id="id" v-model="note" />
                    </FormField>
                    <div class="flex items-center gap-2">
                        <Button type="button" @click="showOverlay">Show the overlay</Button>
                    </div>
                </form>
                <BlockingScreen
                    mode="overlay"
                    :open="overlayOpen"
                    tone="warning"
                    title="Connection lost"
                    message="The workshop server cannot be reached. Nothing you typed is lost."
                    :status="
                        overlayBusy
                            ? undefined
                            : formatLabel(labels.blockingRetryIn, { seconds: 12 })
                    "
                    :status-spinner="!overlayBusy"
                    :busy="overlayBusy"
                    :announce="overlayAnnounce"
                >
                    <template #action>
                        <Button type="button" :loading="overlayBusy" @click="retryOverlay">
                            {{ labels.blockingRetry }}
                        </Button>
                    </template>
                </BlockingScreen>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>const reachability = createReachability({
  probe: (signal) =&gt; fetch('/up', { method: 'HEAD', signal }).then((response) =&gt; response.ok),
});
// start() on mount, stop() on unmount; a failed request or the offline event: lost()

&lt;BlockingScreen mode="overlay" :open="status !== 'online'" tone="warning"
  title="Connection lost" :busy="status === 'checking'" :announce="announce"&gt;
  &lt;template #action&gt;&lt;Button :loading="status === 'checking'"
    @click="reachability.retry()"&gt;Try now&lt;/Button&gt;&lt;/template&gt;
&lt;/BlockingScreen&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
