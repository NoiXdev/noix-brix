<script setup lang="ts">
import { Button, FormField, TimeZoneSelect } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

/** The workshop's partner shops, in four zones, read on a fixed winter day. */
const shops = [
    'Europe/Berlin',
    'Europe/Lisbon',
    'Europe/London',
    'Europe/Helsinki',
    'America/New_York',
];
const winter = new Date('2026-01-15T12:00:00Z');
const summer = new Date('2026-07-15T12:00:00Z');

const any = ref<string | null>(null);
const shop = ref<string | null>('Europe/Lisbon');
const inSummer = ref<string | null>('Europe/Lisbon');
const lost = ref<string | null>('Atlantis/Harbour');
const pickup = ref<string | null>('Europe/Berlin');
</script>

<template>
    <FamilyPage
        family="time-zone-select"
        crumb="Controls · Time zone select"
        title="Time zone select"
        lead="A search select of time zones, grouped by region and named by city, each with its
              generic name and its offset now. The device's own zone comes first."
    >
        <template #variants>
            <DemoBlock
                title="Every zone the browser knows"
                note="Type a city, a name or an offset: +2, UTC-5 and new york all find zones."
            >
                <div class="grid max-w-md gap-3">
                    <TimeZoneSelect v-model="any" />
                </div>
            </DemoBlock>
            <DemoBlock
                title="A few zones, in winter and in summer"
                note="The offset is read for a date, so Lisbon is UTC+00:00 in January and UTC+01:00
                      in July."
            >
                <div class="grid max-w-md gap-3">
                    <TimeZoneSelect v-model="shop" :zones="shops" :now="winter" />
                    <TimeZoneSelect v-model="inSummer" :zones="shops" :now="summer" />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="A stored zone the list does not hold"
                note="Shown as stored and marked unavailable; nothing changes until a zone is picked."
            >
                <div class="grid max-w-md gap-3">
                    <TimeZoneSelect v-model="lost" :zones="shops" :now="winter" />
                    <TimeZoneSelect :model-value="null" :zones="shops" disabled />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock title="In a form" note="The field carries the form field's label.">
                <form class="grid max-w-sm gap-3" @submit.prevent>
                    <FormField v-slot="{ id }" label="Pick-up time zone">
                        <TimeZoneSelect :id="id" v-model="pickup" />
                    </FormField>
                    <div><Button type="submit" size="sm">Save</Button></div>
                </form>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
