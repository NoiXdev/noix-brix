<script setup lang="ts">
import { Button, FormField, LocationField } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

type Point = { lat: number; lng: number } | null;

/** Two places of the workshop, which the stand-in map panel offers in place of a map. */
const PLACES = [
    { name: 'Workshop door', point: { lat: 50.937531, lng: 6.960279 } },
    { name: 'Supplier depot', point: { lat: 50.9413, lng: 6.9583 } },
];

const pickUp = ref<Point>({ lat: 50.937531, lng: 6.960279 });
const pickUpRefusal = ref<string | null>(null);
const dropOff = ref<Point>(null);

const refused = ref<Point>(null);
const refusedRefusal = ref<string | null>(null);
const rounded = ref<Point>(null);

const located = ref<Point>(null);
const locatedRefusal = ref<string | null>(null);
const locateError = ref('none');

const picked = ref<Point>(null);
const inline = ref<Point>({ lat: 50.9413, lng: 6.9583 });

const booked = ref<Point>({ lat: 50.937531, lng: 6.960279 });
const bookedRefusal = ref<string | null>(null);
const saved = ref('none yet');

const place = (value: Point) => (value === null ? 'empty' : `${value.lat}, ${value.lng}`);
</script>

<template>
    <FamilyPage
        family="location-field"
        crumb="Controls · Location field"
        title="Location field"
        lead="Two typed boxes for a place's latitude and longitude in decimal degrees, usable with no
              map at all. A comma reads as a decimal mark, a pasted pair fills both boxes, and the
              value is written rounded to a precision once both boxes read and are in range. The
              model is { lat, lng }, or null while the field is empty."
    >
        <template #variants>
            <DemoBlock
                title="Pick-up and drop-off"
                note="Type 50,9375 or paste 50.937531, 6.960279 into either box. Leave the boxes, or
                      press Enter, and the point is written. Clear empties both boxes."
            >
                <div class="grid max-w-3xl gap-4 sm:grid-cols-2">
                    <FormField
                        v-slot="{ attrs }"
                        label="Pick-up point"
                        :error="pickUpRefusal ?? undefined"
                    >
                        <LocationField
                            v-bind="attrs"
                            v-model="pickUp"
                            @refusal-change="pickUpRefusal = $event"
                        />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="Drop-off point" optional>
                        <LocationField
                            v-bind="attrs"
                            v-model="dropOff"
                            :placeholder="{ lat: '50.94', lng: '6.96' }"
                        />
                    </FormField>
                </div>
                <p class="text-muted-foreground mt-2 text-xs">
                    Pick-up point: {{ place(pickUp) }} · Drop-off point: {{ place(dropOff) }}
                </p>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Refused and rounded"
                note="A refusal keeps the text as typed and the value as it was, draws the invalid
                      edge and hands the message to the form field. The rounding is said under the
                      boxes, never silent."
            >
                <div class="grid max-w-3xl gap-4 sm:grid-cols-2">
                    <FormField
                        v-slot="{ attrs }"
                        label="Out of range"
                        hint="Try 91 as the latitude."
                        :error="refusedRefusal ?? undefined"
                    >
                        <LocationField
                            v-bind="attrs"
                            v-model="refused"
                            @refusal-change="refusedRefusal = $event"
                        />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="Two decimal places" hint="Try 50.93753.">
                        <LocationField v-bind="attrs" v-model="rounded" :precision="2" />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Disabled and read-only"
                note="Disabled fades the boxes to half; read-only draws a dashed edge and no actions."
            >
                <div class="grid max-w-3xl gap-4 sm:grid-cols-2">
                    <FormField v-slot="{ attrs }" label="Bench location" disabled>
                        <LocationField v-bind="attrs" :model-value="pickUp" />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="Stored location">
                        <LocationField v-bind="attrs" :model-value="pickUp" readonly />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Use my location"
                note="Drawn only where the browser offers geolocation in a secure context. A fix
                      fills the boxes and says its accuracy; a failure says why and that typing
                      still works."
            >
                <div class="grid max-w-md gap-2">
                    <FormField
                        v-slot="{ attrs }"
                        label="Breakdown point"
                        :error="locatedRefusal ?? undefined"
                    >
                        <LocationField
                            v-bind="attrs"
                            v-model="located"
                            locate
                            @refusal-change="locatedRefusal = $event"
                            @locate-error="locateError = $event"
                        />
                    </FormField>
                    <p class="text-muted-foreground text-xs">
                        Last locate error: {{ locateError }}
                    </p>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A map the application brings"
                note="The map slot is drawn behind Pick on map, in a dialog that edits a draft. This
                      stand-in offers two places instead of a map; Use this location hands the draft
                      back."
            >
                <div class="grid max-w-md gap-2">
                    <FormField v-slot="{ attrs }" label="Collection point">
                        <LocationField v-bind="attrs" v-model="picked">
                            <template #map="{ update, disabled }">
                                <div class="flex flex-wrap gap-2">
                                    <Button
                                        v-for="entry in PLACES"
                                        :key="entry.name"
                                        type="button"
                                        variant="outline"
                                        :disabled="disabled"
                                        @click="update(entry.point)"
                                    >
                                        {{ entry.name }}
                                    </Button>
                                </div>
                            </template>
                        </LocationField>
                    </FormField>
                    <p class="text-muted-foreground text-xs">
                        Collection point: {{ place(picked) }}
                    </p>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Inline"
                note="With mapLayout inline the slot is drawn under the boxes, and the two are one
                      value."
            >
                <div class="grid max-w-md gap-2">
                    <FormField v-slot="{ attrs }" label="Delivery point">
                        <LocationField v-bind="attrs" v-model="inline" map-layout="inline">
                            <template #map="{ update, disabled }">
                                <div class="flex flex-wrap gap-2">
                                    <Button
                                        v-for="entry in PLACES"
                                        :key="entry.name"
                                        type="button"
                                        variant="outline"
                                        :disabled="disabled"
                                        @click="update(entry.point)"
                                    >
                                        {{ entry.name }}
                                    </Button>
                                </div>
                            </template>
                        </LocationField>
                    </FormField>
                    <p class="text-muted-foreground text-xs">Delivery point: {{ place(inline) }}</p>
                </div>
            </DemoBlock>
            <DemoBlock
                title="A place in a form"
                note="Enter writes the point, as leaving the boxes does. The hidden inputs post
                      pickup[lat] and pickup[lng]."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="saved = place(booked)">
                    <FormField
                        v-slot="{ attrs }"
                        label="Pick-up point"
                        required
                        :error="bookedRefusal ?? undefined"
                    >
                        <LocationField
                            v-bind="attrs"
                            v-model="booked"
                            name="pickup"
                            @refusal-change="bookedRefusal = $event"
                        />
                    </FormField>
                    <div class="flex items-center gap-2">
                        <Button type="submit">Save</Button>
                    </div>
                    <p class="text-muted-foreground text-xs">Last saved: {{ saved }}</p>
                </form>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { FormField, LocationField } from '@noix-dev/brix-vue';

&lt;FormField v-slot="{ attrs }" label="Pick-up point" :error="refusal ?? undefined"&gt;
    &lt;LocationField v-bind="attrs" v-model="point" locate @refusal-change="refusal = $event" /&gt;
&lt;/FormField&gt;

The value is { lat, lng } in decimal degrees, or null. The reader and the writer are core's
parseCoordinate and formatCoordinate. The map slot is given value, update, disabled, readonly, layout and label.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
