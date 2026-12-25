<script setup lang="ts">
import { PointMap } from '@noix-dev/brix-vue/point-map';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { need, until } from '../lib/mediaDrive';
import { MARKERS, VANS } from '../fixtures/vans';
import {
    STAND_IN_ATTRIBUTION,
    STAND_IN_TILES,
    STAND_IN_TILES_DARK,
} from '../fixtures/standInTiles';

/** The workshop's door, where an empty map opens. */
const WORKSHOP = { lat: 50.937531, lng: 6.960279 };
/** A tile template no tile can be drawn from, for the failed state. */
const BROKEN_TILES = 'data:image/png;base64,{z}{x}{y}';

const chosen = ref('none');
const failure = ref('none');
const map = ref<InstanceType<typeof PointMap> | null>(null);

const popup = (): HTMLElement | null =>
    document.querySelector<HTMLElement>('[data-slot="point-map-popup"]');

/** Van 3's popup, opened by a press on its marker as a reader opens it. */
const openStates: OpenState[] = [
    {
        name: "Van 3's popup open",
        open: async () => {
            if (popup() !== null)
                throw new Error('a popup was already open: a state was left open');
            const marker = need('pm-vans').querySelector<HTMLElement>(
                '[data-slot="point-map-marker"][data-id="van-3"]',
            );
            if (marker === null)
                throw new Error('the map draws no marker for Van 3: it never loaded');
            marker.click();
            if (!(await until(() => popup() !== null))) {
                throw new Error("a press on Van 3's marker did not open its popup");
            }
        },
        close: async () => {
            const open = popup();
            if (open === null) return;
            open.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            if (!(await until(() => popup() === null))) {
                throw new Error('Escape did not close the popup');
            }
        },
    },
];
</script>

<template>
    <FamilyPage
        family="point-map"
        :open-states="openStates"
        crumb="Display · Point map"
        title="Point map"
        lead="A map of many places, each a marker in a state or a colour tone with a popup of its
              own, over tiles the application names. These maps draw stand-in tiles made on the
              page, so nothing is fetched."
    >
        <template #variants>
            <DemoBlock
                title="Five vans and a pick-up point"
                note="Press a marker, or Tab to the markers and press Enter, to open its popup. The
                      arrows move between the markers in the list's order; Escape closes the
                      popup. The map fits the points once, and again on Show all."
            >
                <div class="grid max-w-xl gap-2">
                    <PointMap
                        ref="map"
                        data-testid="pm-vans"
                        label="Vans on the road"
                        :tile-url="STAND_IN_TILES"
                        :tile-url-dark="STAND_IN_TILES_DARK"
                        :attribution="STAND_IN_ATTRIBUTION"
                        :points="VANS"
                        @select="chosen = $event"
                    >
                        <template #popup="{ point }">
                            <span>Job 1047 · cargo bike, at the customer's door</span>
                            <a :href="`#${point.id}`">Open the van's jobs</a>
                        </template>
                    </PointMap>
                    <p class="text-muted-foreground text-xs">Chosen: {{ chosen }}</p>
                </div>
            </DemoBlock>
            <DemoBlock
                title="The markers"
                note="Each state tone with its glyph, a colour tone with a plain dot, and a point
                      with no tone, the location map's pin."
            >
                <PointMap
                    class="max-w-xl"
                    label="Markers"
                    :tile-url="STAND_IN_TILES"
                    :tile-url-dark="STAND_IN_TILES_DARK"
                    :attribution="STAND_IN_ATTRIBUTION"
                    :points="MARKERS"
                />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock title="One point" note="Opens at zoom 15, as the location map opens.">
                <PointMap
                    class="max-w-xl"
                    label="The depot"
                    :tile-url="STAND_IN_TILES"
                    :tile-url-dark="STAND_IN_TILES_DARK"
                    :attribution="STAND_IN_ATTRIBUTION"
                    :points="VANS.slice(4, 5)"
                />
            </DemoBlock>
            <DemoBlock
                title="No points"
                note="The view at the centre and zoom 3, with a line on an opaque plate."
            >
                <PointMap
                    class="max-w-xl"
                    label="No vans"
                    :tile-url="STAND_IN_TILES"
                    :tile-url-dark="STAND_IN_TILES_DARK"
                    :attribution="STAND_IN_ATTRIBUTION"
                    :center="WORKSHOP"
                    :points="[]"
                />
            </DemoBlock>
            <DemoBlock
                title="Tiles that cannot be drawn"
                note="When no first tile can be drawn the map says so and reports it."
            >
                <div class="grid max-w-xl gap-2">
                    <PointMap
                        :tile-url="BROKEN_TILES"
                        :attribution="STAND_IN_ATTRIBUTION"
                        label="Unreachable map"
                        :points="VANS"
                        @load-error="failure = 'reported'"
                    />
                    <p class="text-muted-foreground text-xs">Load error: {{ failure }}</p>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock title="Fit from outside" note="The exposed fit() brings every point back.">
                <button
                    type="button"
                    class="text-primary-on-wash text-sm underline"
                    @click="map?.fit()"
                >
                    Show every van
                </button>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { PointMap } from '@noix-dev/brix-vue/point-map';

&lt;PointMap
    label="Vans on the road"
    tile-url="https://tiles.example/{z}/{x}/{y}.png"
    attribution="Tiles © Example Maps"
    :points="vans"
    @select="(id) =&gt; (open = id)"
&gt;
    &lt;template #popup="{ point }"&gt;
        &lt;RouterLink :to="`/vans/${point.id}`"&gt;Open the van's jobs&lt;/RouterLink&gt;
    &lt;/template&gt;
&lt;/PointMap&gt;

The map library is an optional peer: install leaflet. The tiles are always yours.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
