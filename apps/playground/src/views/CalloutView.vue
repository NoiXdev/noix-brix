<script setup lang="ts">
import { ref } from 'vue';
import { Button, Callout } from '@noix-dev/brix-vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const waiting = ref(true);
const cardDismissed = ref(false);
const stocktake = ref(true);
const announced = ref<number[]>([]);

function announce(): void {
    announced.value = [...announced.value, announced.value.length + 1];
}
</script>

<template>
    <FamilyPage
        family="callout"
        crumb="Display · Callout"
        title="Callout"
        lead="A notice inside a page, in the five state tones the badge draws: a wash of the state
              role under its own ink, with an edge at 40%. The tone is never the only signal: each
              has its own glyph, and the title is words. Glyph, title, body, actions and dismiss
              are each optional."
    >
        <template #variants>
            <DemoBlock
                title="The five tones"
                note="Every word is the tone's one on-wash ink; the title is set apart by weight. An
                      action is an outline small `Button`, or a link in the callout's own ink. The
                      dismiss control only reports: the page decides what hiding means."
            >
                <div class="grid max-w-2xl gap-3">
                    <Callout tone="info" title="This is a trial run">
                        Nothing is booked out of stock until the job is confirmed.
                    </Callout>
                    <Callout tone="success" title="Parts have arrived">
                        All three parts for job #1042 are on the shelf.
                    </Callout>
                    <Callout
                        v-if="waiting"
                        tone="warning"
                        title="Waiting for a part for 9 days"
                        dismissible
                        @dismiss="waiting = false"
                    >
                        The rear derailleur for job #1043 has not been delivered.
                        <template #actions>
                            <Button variant="outline" size="sm">Order elsewhere</Button>
                            <a href="#tell" @click.prevent>Tell the customer</a>
                        </template>
                    </Callout>
                    <Button v-else variant="outline" size="sm" @click="waiting = true">
                        Show the dismissed notice again
                    </Button>
                    <Callout tone="danger" title="The invoice could not be sent">
                        The customer has no email address on file.
                        <template #actions>
                            <Button variant="outline" size="sm">Add an address</Button>
                        </template>
                    </Callout>
                    <Callout tone="neutral" title="Closed on Mondays">
                        Jobs dropped off on a Monday are booked in on Tuesday.
                    </Callout>
                </div>
            </DemoBlock>

            <DemoBlock
                title="The banner"
                note="A strip between the top bar and the page: no radius, one edge, the whole
                      width. Text, link and dismiss share a row and wrap under each other when
                      the strip is narrow. It is washed, never solid."
            >
                <div class="border-border max-w-3xl overflow-hidden rounded-lg border">
                    <div
                        class="bg-card border-border flex items-center gap-4 border-b px-4 py-2.5 text-sm"
                    >
                        <b>Workshop</b>
                        <span class="text-muted-foreground">Jobs</span>
                        <span class="text-muted-foreground">Customers</span>
                        <span class="text-muted-foreground">Parts</span>
                    </div>
                    <Callout
                        v-if="stocktake"
                        variant="banner"
                        tone="warning"
                        title="Stocktake in progress."
                        dismissible
                        @dismiss="stocktake = false"
                    >
                        Part counts may be out of date until 14:00.
                        <template #actions>
                            <a href="#counted" @click.prevent>See what is counted</a>
                        </template>
                    </Callout>
                    <div class="grid gap-3 p-4">
                        <span class="bg-muted h-3 w-2/5 rounded"></span>
                        <span class="bg-muted h-3 w-3/4 rounded"></span>
                    </div>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Three sizes"
                note="`md` is the default. `lg` is a page's lead message. `display` is for a screen
                      read from across the workshop: the title at 28px, the body at 22px, and no
                      actions or dismiss, because nobody touches a wall screen."
            >
                <div class="grid gap-4" data-demo="callout-sizes">
                    <Callout tone="info" title="Pick-ups move to the side door">
                        <p>From Monday, collect finished bikes at the side door on Mill Lane.</p>
                        <template #actions><a href="#sizes">See the map</a></template>
                    </Callout>
                    <Callout size="lg" tone="info" title="Pick-ups move to the side door">
                        <p>From Monday, collect finished bikes at the side door on Mill Lane.</p>
                        <template #actions><a href="#sizes">See the map</a></template>
                    </Callout>
                    <Callout size="display" tone="warning" title="Bench 2 is closed today">
                        <p>The truing stand is being recalibrated.</p>
                        <p>Wheel jobs go to bench 4 until 17:00.</p>
                    </Callout>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Announced"
                note='A callout that is there from the start has no role. For one that appears later the
                      page keeps a live region (`role="status"`) mounted from the start and puts
                      the callout into it: text added to a region that already exists may be
                      announced, a region inserted already filled is announced unreliably. Not
                      tried in a screen reader.'
            >
                <div class="grid max-w-2xl gap-3">
                    <div>
                        <Button size="sm" variant="outline" @click="announce">
                            Book the job in
                        </Button>
                    </div>
                    <div role="status" data-testid="live-region" class="grid gap-3">
                        <Callout
                            v-for="id in announced"
                            :key="id"
                            tone="success"
                            :title="`Job #${1050 + id} is booked in`"
                        />
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="On a card"
                note="This section is itself a card, so the notices below sit on `--card`. A body
                      with no title, a title with no glyph, and a title with a dismiss control."
            >
                <div class="grid gap-3">
                    <Callout tone="warning"
                        >Body only: one line, no title. The glyph still names the tone.</Callout
                    >
                    <Callout tone="info" hide-icon title="No icon">
                        The title carries the meaning alone.
                    </Callout>
                    <Callout
                        v-if="!cardDismissed"
                        tone="danger"
                        title="Title only"
                        dismissible
                        @dismiss="cardDismissed = true"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { Button, Callout } from '@noix-dev/brix-vue';

&lt;Callout tone="warning" title="Waiting for a part" dismissible @dismiss="open = false"&gt;
  The rear derailleur has not been delivered.
  &lt;template #actions&gt;&lt;Button variant="outline" size="sm"&gt;Order elsewhere&lt;/Button&gt;&lt;/template&gt;
&lt;/Callout&gt;

`tone` is neutral, info (the default), success, warning or danger. `variant="banner"` draws the
full-width strip. `title` is a prop or a slot (the slot wins); `title-as` makes it a heading.
The `icon` slot replaces the tone's glyph and `hide-icon` removes it. There is no role until you
give one, and no dismissed state: `@dismiss` is yours to act on.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
