<script setup lang="ts">
import { FormField, LocationField } from '@noix-dev/brix-vue';
import { LocationMap } from '@noix-dev/brix-vue/location-map';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import {
    STAND_IN_ATTRIBUTION,
    STAND_IN_TILES,
    STAND_IN_TILES_DARK,
} from '../fixtures/standInTiles';

type Point = { lat: number; lng: number } | null;

/** The workshop's door, where the maps open. */
const WORKSHOP = { lat: 50.937531, lng: 6.960279 };
/** A tile template no tile can be drawn from, for the failed state. */
const BROKEN_TILES = 'data:image/png;base64,{z}{x}{y}';

const pickUp = ref<Point>(null);
const delivery = ref<Point>({ lat: 50.9413, lng: 6.9583 });
const bare = ref<Point>(WORKSHOP);
const failure = ref('none');

const place = (value: Point) => (value === null ? 'empty' : `${value.lat}, ${value.lng}`);
</script>

<template>
    <FamilyPage
        family="location-map"
        crumb="Controls · Location map"
        title="Location map"
        lead="A map that sets a place with a press, a drag of its marker or the arrow keys, over
              tiles the application names. It fills a location field's map slot, behind Pick on
              map or under the boxes. These maps draw stand-in tiles made on the page, so nothing
              is fetched."
    >
        <template #variants>
            <DemoBlock
                title="In the field's dialog"
                note="Pick on map opens the dialog. Press the map, drag the marker, or focus the map
                      and use the arrows; plus and minus zoom, and the wheel zooms here."
            >
                <div class="grid max-w-md gap-2">
                    <FormField v-slot="{ attrs }" label="Pick-up point">
                        <LocationField v-bind="attrs" v-model="pickUp">
                            <template #map="{ value, update, ...state }">
                                <LocationMap
                                    :model-value="value"
                                    :tile-url="STAND_IN_TILES"
                                    :tile-url-dark="STAND_IN_TILES_DARK"
                                    :attribution="STAND_IN_ATTRIBUTION"
                                    :center="WORKSHOP"
                                    v-bind="state"
                                    @update:model-value="update"
                                />
                            </template>
                        </LocationField>
                    </FormField>
                    <p class="text-muted-foreground text-xs">Pick-up point: {{ place(pickUp) }}</p>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Under the boxes"
                note="Inline, the map and the boxes are one value. The wheel scrolls the page; hold
                      Ctrl or Command to zoom."
            >
                <div class="grid max-w-md gap-2">
                    <FormField v-slot="{ attrs }" label="Delivery point">
                        <LocationField v-bind="attrs" v-model="delivery" map-layout="inline">
                            <template #map="{ value, update, ...state }">
                                <LocationMap
                                    :model-value="value"
                                    :tile-url="STAND_IN_TILES"
                                    :tile-url-dark="STAND_IN_TILES_DARK"
                                    :attribution="STAND_IN_ATTRIBUTION"
                                    v-bind="state"
                                    @update:model-value="update"
                                />
                            </template>
                        </LocationField>
                    </FormField>
                    <p class="text-muted-foreground text-xs">
                        Delivery point: {{ place(delivery) }}
                    </p>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Read-only"
                note="Shows the place and sets nothing: no press, no drag, no keys and no tab stop.
                      The map still pans and zooms."
            >
                <LocationMap
                    class="max-w-md"
                    :model-value="WORKSHOP"
                    :tile-url="STAND_IN_TILES"
                    :tile-url-dark="STAND_IN_TILES_DARK"
                    :attribution="STAND_IN_ATTRIBUTION"
                    label="Workshop"
                    readonly
                />
            </DemoBlock>
            <DemoBlock title="Disabled" note="Fades to half and stops the panning and zooming.">
                <LocationMap
                    class="max-w-md"
                    :model-value="WORKSHOP"
                    :tile-url="STAND_IN_TILES"
                    :tile-url-dark="STAND_IN_TILES_DARK"
                    :attribution="STAND_IN_ATTRIBUTION"
                    label="Bench location"
                    disabled
                />
            </DemoBlock>
            <DemoBlock
                title="Tiles that cannot be drawn"
                note="When no first tile can be drawn the map says so, and the boxes still take the
                      coordinates."
            >
                <div class="grid max-w-md gap-2">
                    <LocationMap
                        :tile-url="BROKEN_TILES"
                        :attribution="STAND_IN_ATTRIBUTION"
                        label="Unreachable map"
                        @load-error="failure = 'reported'"
                    />
                    <p class="text-muted-foreground text-xs">Load error: {{ failure }}</p>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="On its own"
                note="Without a field the map keeps a v-model of its own. The attribution may be
                      parts of text and web links."
            >
                <div class="grid max-w-md gap-2">
                    <LocationMap
                        v-model="bare"
                        :tile-url="STAND_IN_TILES"
                        :tile-url-dark="STAND_IN_TILES_DARK"
                        :attribution="[
                            { text: 'Stand-in tiles' },
                            { text: 'about the playground', href: 'https://example.test/about' },
                        ]"
                        label="Supplier depot"
                    />
                    <p class="text-muted-foreground text-xs">Marker: {{ place(bare) }}</p>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { LocationMap } from '@noix-dev/brix-vue/location-map';

&lt;LocationField v-model="point"&gt;
    &lt;template #map="{ value, update, ...state }"&gt;
        &lt;LocationMap
            :model-value="value"
            tile-url="https://tiles.example/{z}/{x}/{y}.png"
            attribution="Tiles © Example Maps"
            v-bind="state"
            @update:model-value="update"
        /&gt;
    &lt;/template&gt;
&lt;/LocationField&gt;

The map library is an optional peer: install leaflet. The tiles are always yours.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
