<script setup lang="ts">
import {
    Card,
    FormField,
    Input,
    RelativeTime,
    Sparkline,
    StatSummary,
    StatTile,
} from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

// The link tiles lead to the page itself: the only route of this family.
const HERE = '/stat-tile';

const open = [3, 5, 4, 7, 6, 9, 8, 7, 9, 10, 12, 11, 14, 15];
const waiting = [2, 3, 3, 4, 3, 5, 4, 6, 5, 6, 7, 6, 7, 7];
const bench = [30, 32, 31, 33, 30, 32, 31, 32, 31, 33, 30, 32, 31, 31];
const overdue = [5, 5, 4, 4, 4, 3, 3, 3, 3, 2, 3, 2, 2, 2];

// The last reading of the stale tiles: twelve minutes before the page was opened.
const lastReading = new Date(Date.now() - 12 * 60_000).toISOString();

const retries = ref(0);
const pressed = ref(0);

// The form: a summary strip above the lines it adds up.
const RATE = 10;
const PADS = 12.4;
const TUBES = 6.3;
const hours = ref('3.5');
const pads = ref('2');
const tubes = ref('2');

const num = (text: string) => {
    const n = Number(text);
    return Number.isFinite(n) && n > 0 ? n : 0;
};
const partsTotal = computed(() => num(pads.value) * PADS + num(tubes.value) * TUBES);
const total = computed(() => num(hours.value) * RATE + partsTotal.value);
const money = (n: number) => n.toFixed(2);
</script>

<template>
    <FamilyPage
        family="stat-tile"
        crumb="Data · Stat tile"
        title="Stat tile"
        lead="A number that matters, with its label: the card's surface and ring, a 28px value in
              tabular figures, an optional unit, trend and state, and a slot for a sparkline. Label
              and value are read as one fact."
    >
        <template #variants>
            <DemoBlock
                title="A row of four"
                note="Value, unit, label, trend and a sparkline. The trend is a badge in a tone the
                      caller chooses: up is good in the first tile and bad in the second; the
                      fourth went down and is still the danger tone, because two are overdue. The
                      arrow gives the direction, the tone gives the judgement."
            >
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile
                        label="Open jobs"
                        :value="23"
                        :trend="{ direction: 'up', label: '+4', tone: 'success' }"
                        detail="since last week"
                    >
                        <template #chart><Sparkline decorative :values="open" /></template>
                    </StatTile>
                    <StatTile
                        label="Waiting for parts"
                        :value="7"
                        :trend="{ direction: 'up', label: '+3', tone: 'warning' }"
                        detail="since last week"
                    >
                        <template #chart>
                            <Sparkline decorative :values="waiting" color="--warning" />
                        </template>
                    </StatTile>
                    <StatTile
                        label="Bench time this week"
                        value="31.5"
                        unit="h"
                        :trend="{ direction: 'flat', label: '0' }"
                        detail="no change"
                    >
                        <template #chart><Sparkline decorative :values="bench" /></template>
                    </StatTile>
                    <StatTile
                        label="Overdue"
                        :value="2"
                        :trend="{ direction: 'down', label: '−1', tone: 'danger' }"
                        detail="since last week"
                    >
                        <template #chart>
                            <Sparkline decorative :values="overdue" color="--destructive" />
                        </template>
                    </StatTile>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="States"
                note="A warning state and a danger state, a neutral one for unknown or stale, loading
                      as a skeleton of the tile's own shape, and an error with a retry. A null value
                      draws a dash and says no data."
            >
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile
                        label="Parts below minimum"
                        :value="5"
                        :state="{ label: 'Low', tone: 'warning' }"
                        detail="Brake pads, tubes and 3 more"
                    />
                    <StatTile
                        label="Card reader"
                        :value="null"
                        :state="{ label: 'Offline', tone: 'danger' }"
                        detail="Last seen 3 h ago"
                    />
                    <StatTile
                        label="Workshop printer"
                        :value="null"
                        :state="{ label: 'Unknown', tone: 'neutral' }"
                        detail="Not checked yet"
                    />
                    <StatTile label="Takings today" loading />
                    <StatTile
                        label="Takings today"
                        error="Could not be loaded"
                        @retry="retries += 1"
                    />
                </div>
                <p class="text-muted-foreground mt-3 text-xs" data-testid="stat-tile-retries">
                    Retried {{ retries }} times
                </p>
            </DemoBlock>

            <DemoBlock
                title="The tile as a link, and as a button"
                note="The whole tile is the hit area. A link or a button draws spans instead of a
                      definition list, and an error in one draws no second control: pressing the
                      tile is the caller's own action."
            >
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile label="Open jobs" :value="23" detail="See all open jobs" :to="HERE" />
                    <StatTile
                        label="Ready for pick-up"
                        :value="6"
                        detail="See what is ready"
                        :to="HERE"
                    />
                    <StatTile
                        label="Pressed"
                        :value="pressed"
                        detail="Press the tile to count"
                        @press="pressed += 1"
                    />
                    <StatTile
                        label="Takings today"
                        error="Could not be loaded"
                        :to="HERE"
                        @retry="retries += 1"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="The summary size"
                note="No card of its own: a strip of label and value cells divided by hairlines,
                      16px values, for the head of a record or the foot of a table."
            >
                <StatSummary>
                    <StatTile size="summary" label="Labour" value="3.5" unit="h" />
                    <StatTile size="summary" label="Parts" value="61.40" />
                    <StatTile size="summary" label="Total" value="96.50" />
                </StatSummary>
            </DemoBlock>

            <DemoBlock
                title="No reading yet"
                note="`no-value-label` says what the dash is read as; the visible reason is the
                      detail line."
            >
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile
                        data-demo="no-reading"
                        label="Bench time"
                        :value="null"
                        no-value-label="Not reported yet"
                        detail="Waiting for the first reading"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="A stale value"
                note="The `detail` slot takes the value's age as a `RelativeTime`. The stale tile is
                      neutral; the warning tile's line takes `--warning`. Inside the link the age is
                      not focusable, and the tile names itself with its own `aria-label`."
            >
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile
                        data-demo="stale"
                        label="Tyre pressure, bench 2"
                        value="4.5"
                        unit="bar"
                        :state="{ label: 'Stale', tone: 'neutral' }"
                    >
                        <template #detail><RelativeTime :datetime="lastReading" /></template>
                    </StatTile>
                    <StatTile
                        label="Jobs waiting"
                        :value="7"
                        :state="{ label: 'High', tone: 'warning' }"
                    >
                        <template #chart>
                            <Sparkline decorative :values="waiting" color="--warning" />
                        </template>
                    </StatTile>
                    <StatTile
                        label="Bench time"
                        value="31.5"
                        unit="h"
                        :to="HERE"
                        aria-label="Bench time, 31.5 h, read 12 minutes ago"
                    >
                        <template #detail
                            ><RelativeTime :datetime="lastReading" :focusable="false"
                        /></template>
                    </StatTile>
                </div>
            </DemoBlock>

            <DemoBlock
                title="A toned value"
                note="With `value-tone` the value takes the state's ink, plain on the card: the
                      overdue pick-ups in danger, the jobs waiting for parts in warning. A neutral
                      state mutes it, so an old reading does not look fresh. The badge stays and
                      carries the word. The age is the detail slot: a clock glyph of the page's own
                      before a `RelativeTime`."
            >
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile
                        data-demo="toned-danger"
                        label="Overdue pick-ups"
                        :value="3"
                        value-tone
                        :state="{ label: 'Act now', tone: 'danger' }"
                        detail="Oldest: 6 days"
                    />
                    <StatTile
                        data-demo="toned-warning"
                        label="Waiting for parts"
                        :value="9"
                        value-tone
                        :state="{ label: 'Over target', tone: 'warning' }"
                        detail="Target: 5 or fewer"
                    />
                    <StatTile
                        data-demo="toned-stale"
                        label="Workshop temperature"
                        value="18.5"
                        unit="°C"
                        value-tone
                        :state="{ label: 'Stale', tone: 'neutral' }"
                    >
                        <template #detail
                            ><span class="inline-flex items-center gap-1"
                                ><svg
                                    class="size-3"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="2"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    aria-hidden="true"
                                >
                                    <circle cx="12" cy="12" r="10" />
                                    <path d="M12 6v6l4 2" /></svg
                                ><RelativeTime :datetime="lastReading" /></span
                        ></template>
                    </StatTile>
                </div>
            </DemoBlock>

            <DemoBlock
                title="An accent edge"
                note="With `edge` the tile takes a 3px start edge in a state tone, for the tiles
                      that need attention. The tone drives the edge and nothing else, so the value
                      and the badge stay as the caller sets them. A tile that is loading or in error
                      draws none, and a right-to-left page draws it on the right. The fifth tile has
                      no edge, for comparison."
            >
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
                    <StatTile
                        data-demo="edge-danger"
                        label="Jobs overdue"
                        :value="3"
                        edge="danger"
                    />
                    <StatTile
                        data-demo="edge-warning"
                        label="Waiting for parts"
                        :value="9"
                        edge="warning"
                        @press="() => {}"
                    />
                    <StatTile data-demo="edge-info" label="Due this week" :value="14" edge="info" />
                    <StatTile
                        data-demo="edge-success"
                        label="Ready for pickup"
                        :value="6"
                        edge="success"
                    />
                    <StatTile
                        data-demo="edge-none"
                        label="Bench hours left"
                        value="31.5"
                        unit="h"
                    />
                    <StatTile data-demo="edge-loading" label="Jobs overdue" loading edge="danger" />
                    <StatTile
                        data-demo="edge-error"
                        label="Jobs overdue"
                        error="Could not be loaded"
                        edge="danger"
                    />
                    <div dir="rtl" class="contents">
                        <StatTile
                            data-demo="edge-rtl"
                            label="Jobs overdue"
                            :value="3"
                            edge="danger"
                        />
                    </div>
                </div>
            </DemoBlock>

            <DemoBlock
                title="An edge in a summary strip"
                note="An `edge` on a part of the strip is a 3px bar just inside it: the divider stays and
                      no text moves. A first part, a middle part, a linked part, a strip that wraps
                      and a right-to-left one."
            >
                <div class="grid gap-4">
                    <StatSummary>
                        <StatTile
                            size="summary"
                            data-demo="summary-edge-danger"
                            label="Overdue"
                            :value="4"
                            detail="repairs"
                            edge="danger"
                        />
                        <StatTile size="summary" label="In work" :value="12" detail="repairs" />
                        <StatTile
                            size="summary"
                            data-demo="summary-edge-info"
                            label="Booked"
                            :value="5"
                            detail="this week"
                            edge="info"
                        />
                        <StatTile
                            size="summary"
                            data-demo="summary-edge-warning"
                            label="Waiting for parts"
                            :value="3"
                            detail="since Monday"
                            edge="warning"
                            :to="HERE"
                        />
                    </StatSummary>
                    <StatSummary class="max-w-[320px]">
                        <StatTile size="summary" label="Ready" :value="7" detail="to collect" />
                        <StatTile
                            size="summary"
                            data-demo="summary-edge-wrap-warning"
                            label="Waiting for parts"
                            :value="3"
                            detail="since Monday"
                            edge="warning"
                        />
                        <StatTile
                            size="summary"
                            data-demo="summary-edge-wrap-success"
                            label="Paid"
                            :value="18"
                            detail="this week"
                            edge="success"
                        />
                        <StatTile
                            size="summary"
                            data-demo="summary-edge-wrap-neutral"
                            label="On hold"
                            :value="2"
                            detail="no date"
                            edge="neutral"
                        />
                    </StatSummary>
                    <div dir="rtl">
                        <StatSummary>
                            <StatTile
                                size="summary"
                                data-demo="summary-edge-rtl-danger"
                                label="Overdue"
                                :value="4"
                                detail="repairs"
                                edge="danger"
                            />
                            <StatTile size="summary" label="In work" :value="12" detail="repairs" />
                        </StatSummary>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A summary strip above a job's parts"
                note="The totals follow the three fields below: labour at 10.00 an hour, brake pads
                      at 12.40, inner tubes at 6.30."
            >
                <Card class="max-w-xl gap-4 p-4">
                    <StatSummary data-testid="stat-tile-totals">
                        <StatTile size="summary" label="Labour" :value="hours || '0'" unit="h" />
                        <StatTile size="summary" label="Parts" :value="money(partsTotal)" />
                        <StatTile size="summary" label="Total" :value="money(total)" />
                    </StatSummary>
                    <form class="grid gap-3" @submit.prevent>
                        <FormField label="Labour hours">
                            <template #default="{ id }">
                                <Input :id="id" v-model="hours" type="number" step="0.25" />
                            </template>
                        </FormField>
                        <FormField label="Brake pads, front">
                            <template #default="{ id }">
                                <Input :id="id" v-model="pads" type="number" min="0" />
                            </template>
                        </FormField>
                        <FormField label="Inner tubes 700c">
                            <template #default="{ id }">
                                <Input :id="id" v-model="tubes" type="number" min="0" />
                            </template>
                        </FormField>
                    </form>
                </Card>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { Sparkline, StatSummary, StatTile } from '@noix-dev/brix-vue';

&lt;StatTile
  label="Open jobs"
  :value="23"
  :trend="{ direction: 'up', label: '+4', tone: 'success' }"
  detail="since last week"
&gt;
  &lt;template #chart&gt;&lt;Sparkline decorative :values="closed" /&gt;&lt;/template&gt;
&lt;/StatTile&gt;

&lt;StatSummary&gt;
  &lt;StatTile size="summary" label="Labour" value="3.5" unit="h" /&gt;
&lt;/StatSummary&gt;

You format `value`; null draws a dash. `trend.tone` is yours: the tile never decides that up is
good. `state` is a dotted badge on the label line. With `to` the tile is a link (the registered
`RouterLink`), with a `press` listener a button; both draw spans instead of a definition list.
`loading` and `error` replace the content, and `@retry` draws a button only on a tile that is
not itself a control. The `chart` slot draws in the tile size only.

It is on the root barrel: no subpath is needed.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
