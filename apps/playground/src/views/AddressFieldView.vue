<script setup lang="ts">
import { AddressField, Button } from '@noix-dev/brix-vue';
import type { PostalAddress } from '@noix-dev/brix-core';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { closeAddress, openAddress } from '../lib/popoverDrive';

const filled = ref<PostalAddress | null>({
    street: 'Lindenallee',
    houseNumber: '14',
    postalCode: '80331',
    city: 'München',
    country: 'Germany',
});
const empty = ref<PostalAddress | null>(null);
const disabled = ref<PostalAddress | null>({
    street: 'Hafenstrasse',
    houseNumber: '3',
    postalCode: '20457',
    city: 'Hamburg',
    country: 'Germany',
});
const refused = ref<PostalAddress | null>(null);

/** A customer reached through a shop, with no country stored: the default stands in for it. */
const workshop = ref<PostalAddress | null>({
    street: 'Mill Lane',
    houseNumber: '4',
    addition: 'c/o Riverside Cycles\nRear entrance, courtyard',
    postalCode: '10115',
    city: 'Berlin',
    country: '',
});

const billing = ref<PostalAddress | null>(null);
const saved = ref('none yet');

/**
 * What the page hands the contrast instrument on top of the resting page. The dialog is drawn
 * only while open and is portalled to `document.body`, so its six-column grid, its labels and
 * its footer are absent from the page until one of these runs.
 *
 * - **Open on a filled address**: the dialog with every input holding a part.
 * - **Open on an empty address**: the same dialog with its inputs blank, which is the one
 *   state where the inputs' placeholder-less empty ground is on screen.
 *
 * Each opens by a click on the field's own button, found by the field's label, and closes
 * through the dialog's cross. A dialog that does not appear throws, naming it.
 */
const openStates: OpenState[] = [
    {
        name: 'the address dialog open on a filled address',
        open: () => openAddress('Delivery'),
        close: () => closeAddress(),
    },
    {
        name: 'the address dialog open on an empty address',
        open: () => openAddress('Billing'),
        close: () => closeAddress(),
    },
];
</script>

<template>
    <FamilyPage
        family="address-field"
        crumb="More pickers · Address field"
        title="Address field"
        :open-states="openStates"
        lead="A postal address, read as a summary and edited in a dialog. The field shows the
              address as lines, or says there is none, and one button opens the five parts on a
              six-column grid. The model is the five parts, or `null` for no address; a
              `summary` prop lets a server's own formatting win over the one built here."
    >
        <template #variants>
            <DemoBlock
                title="A filled summary and an empty one"
                note="The two fields carry different labels, because the button's name is composed
                      from the label. Open either to see the dialog: street and city take four
                      columns, the number and postcode two, the country the whole row."
            >
                <div class="grid max-w-xl gap-4">
                    <AddressField v-model="filled" label="Delivery" />
                    <AddressField v-model="empty" label="Billing" />
                </div>
            </DemoBlock>
            <DemoBlock
                title="An extra line and a default country"
                note="The extra line holds a care-of name and where to find the door, and its
                      lines follow the street in the summary. The stored country is empty, so the
                      dialog opens on Germany, and saving it unchanged hands nothing back."
            >
                <AddressField
                    v-model="workshop"
                    label="Pick-up"
                    with-addition
                    default-country="Germany"
                    class="max-w-xl"
                />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Disabled, and refused"
                note="A disabled field keeps its summary and cannot open. A `field-errors` entry
                      is named in one alert under the summary, and again beside its input when
                      the dialog is open."
            >
                <div class="grid max-w-xl gap-4">
                    <AddressField v-model="disabled" label="Locked" disabled />
                    <AddressField
                        v-model="refused"
                        label="Refused"
                        :field-errors="{ postalCode: 'This postcode does not exist.' }"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock title="An address in a form" note="The field carries its own heading.">
                <form class="grid max-w-xl gap-3" @submit.prevent="saved = 'Saved'">
                    <AddressField v-model="billing" label="Invoice address" />
                    <div class="flex items-center gap-2">
                        <Button type="submit">Save</Button>
                        <Button type="button" variant="outline" @click="saved = 'Cancelled'"
                            >Cancel</Button
                        >
                    </div>
                    <p class="text-muted-foreground text-xs">Last action: {{ saved }}</p>
                </form>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { AddressField } from '@noix-dev/brix-vue';

&lt;AddressField v-model="address" label="Delivery" :field-errors="errors" /&gt;

`PostalAddress` and its helpers come from `@noix-dev/brix-core`. The country is free text.
It is on the root barrel: no subpath is needed.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
