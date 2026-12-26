<script setup lang="ts">
import { Card, SunburstChart, TreemapChart, type ShareNode } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { emptyShelf, shelfStock } from '../fixtures/shelfStock';

const euros = (value: number) => `€${value}`;
const path = ref<string[]>([]);
const pressed = ref('Nothing pressed yet.');
function onPress(node: ShareNode | null, holds: ShareNode[]): void {
    pressed.value = node
        ? `Pressed ${node.label}.`
        : `Pressed Other: ${holds.map((item) => item.label).join(', ')}.`;
}
const retries = ref(0);
</script>

<template>
    <FamilyPage
        family="treemap-chart"
        crumb="Data · Treemap and sunburst"
        title="Treemap and sunburst"
        lead="The shares of a hierarchy, drilled into one level at a time and back, drawn in SVG
              so they live in the barrel, with a data table behind each."
    >
        <template #variants>
            <DemoBlock
                title="A treemap"
                note="One level, largest first from the inline start; Bells and Grips fold into a
                      hatched Other. A tile with children goes into them: press it, or ArrowRight;
                      ArrowLeft and the trail go back up."
            >
                <Card class="max-w-2xl p-4">
                    <TreemapChart
                        v-model:path="path"
                        :root="shelfStock"
                        label="Stock value by part"
                        locale="en"
                        :format-value="euros"
                        data-testid="treemap-chart-group"
                        @tile-press="onPress"
                    />
                    <p
                        class="text-muted-foreground mt-3 text-xs"
                        data-testid="treemap-chart-pressed"
                    >
                        Shown: {{ path.length ? path.join(' › ') : 'the whole shelf' }}.
                        {{ pressed }}
                    </p>
                </Card>
            </DemoBlock>

            <DemoBlock
                title="A sunburst"
                note="Two rings round a hole that names the shown part. ArrowRight enters an arc's
                      outer ring; once drilled, the centre goes back up a level."
            >
                <Card class="max-w-2xl p-4">
                    <SunburstChart
                        :root="shelfStock"
                        label="Stock value by part"
                        locale="en"
                        :format-value="euros"
                        data-testid="sunburst-chart"
                    />
                </Card>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock title="Loading" note="Muted blocks in the tiles' place; the chart is busy.">
                <Card class="max-w-2xl p-4">
                    <TreemapChart :root="shelfStock" label="Stock value" locale="en" loading />
                </Card>
            </DemoBlock>
            <DemoBlock
                title="Could not load"
                note="The caller's words, and Try again because a retry is listened for."
            >
                <Card class="max-w-2xl p-4">
                    <TreemapChart
                        :root="shelfStock"
                        label="Stock value"
                        locale="en"
                        error="The stock did not load."
                        data-testid="treemap-chart-error"
                        @retry="retries += 1"
                    />
                </Card>
            </DemoBlock>
            <DemoBlock title="Nothing to draw" note="Every part is at 0.">
                <Card class="max-w-2xl p-4">
                    <SunburstChart :root="emptyShelf" label="Stock value" locale="en" />
                </Card>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Chart or table, by value"
                note='`colourBy="value"` draws the tiles on the sequential scale, with no words;
                      `table="toggle"` adds the Chart and Table choice.'
            >
                <Card class="max-w-2xl p-4">
                    <TreemapChart
                        :root="shelfStock"
                        label="Stock value by part"
                        locale="en"
                        colour-by="value"
                        table="toggle"
                        data-testid="treemap-chart-value"
                    />
                </Card>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { SunburstChart, TreemapChart, type ShareNode } from '@noix-dev/brix-vue';

&lt;TreemapChart v-model:path="path" :root="stock" label="Stock value by part" /&gt;
&lt;SunburstChart :root="stock" label="Stock value by part" /&gt;

`root` is a `{ id, label, value?, children?, role? }` tree. Each level keeps at most
`maxCategories` marks (6); the rest fold into a hatched Other. `colourBy="value"` draws
the treemap on the sequential scale. `@tile-press` and `@arc-press` hand back a leaf.

They are on the root barrel: no subpath is needed, and they use no chart library.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
