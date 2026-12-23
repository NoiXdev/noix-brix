<script setup lang="ts">
import { remapIconGroups } from '@noix-dev/brix-core';
import { Button, FormField, IconPicker } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { closePicker, inside, openPicker } from '../lib/popoverDrive';

const mechanicSymbol = ref('');
const chosen = ref('🏆');
const empty = ref('');
/** A symbol the catalogue does not hold, so the panel puts it in a group of its own on top. */
const foreign = ref('🪁');
const disabled = ref('🎯');
const invalid = ref('');

/** The built-in groups under ids an application stores, headed by its own words. */
const ownGroups = remapIconGroups({ places: 'locations', office: 'paperwork', symbols: 'signs' });
const ownHeadings = { locations: 'Locations', paperwork: 'Paperwork', signs: 'Signs' };
const ride = ref('🚴');

/** A catalogue of the workshop's own, each entry with a name a reader speaks in place of the symbol. */
const jobSigns = [
    { symbol: '🔧', group: 'bench', keys: ['spanner'], name: 'Wheel truing' },
    { symbol: '🛞', group: 'bench', keys: ['tyre'], name: 'Tyre change' },
    { symbol: '🚲', group: 'bench', keys: ['cycle'] },
];
const jobSign = ref('🔧');
const ownSign = ref('');

const badge = ref('🎉');
const sign = ref('');
const saved = ref('none yet');

/**
 * What the page hands the contrast instrument on top of the resting page. The panel is
 * portalled and drawn only while open, so the search field, the grouped grid and the "No
 * symbol" entry are absent from the page until one of these runs.
 *
 * - **Open on a catalogue symbol**: the search field, the group headings and the grid, with
 *   the chosen cell filled by `--primary`.
 * - **Open on a symbol the catalogue lacks**: the same, with the synthetic "Currently chosen"
 *   group on top of the grid. It is the only state that puts that heading on the page.
 * - **Open on no symbol**: the "No symbol" entry pressed, so its semibold ink is read.
 *
 * The chosen cell's ink is an emoji on `--primary`, and the walk reads text ink, not glyphs:
 * that pairing is not measurable here and is taken by hand, or not at all.
 *
 * Each opens by a click on the field's own button, found by the field's label, and throws
 * when the panel does not appear or the thing the state exists to show is not in it.
 */
const openStates: OpenState[] = [
    {
        name: 'the icon panel open on a catalogue symbol',
        open: async () => {
            const panel = await openPicker('Trophy');
            inside(panel, '[role="option"][aria-selected="true"]', 'chosen cell');
            inside(panel, 'input[role="combobox"]', 'search field');
        },
        close: () => closePicker('Trophy'),
    },
    {
        name: 'the icon panel open on a symbol outside the catalogue',
        open: async () => {
            const panel = await openPicker('Kite');
            inside(panel, '[role="group"]', 'group');
            if (!panel.textContent?.includes('Currently chosen')) {
                throw new Error('the open panel has no "Currently chosen" group');
            }
        },
        close: () => closePicker('Kite'),
    },
    {
        name: 'the icon panel open on no symbol',
        open: async () => {
            const panel = await openPicker('Pin');
            inside(panel, 'button[aria-pressed="true"]', 'pressed "No symbol" entry');
        },
        close: () => closePicker('Pin'),
    },
];
</script>

<template>
    <FamilyPage
        family="icon-picker"
        crumb="More pickers · Icon picker"
        title="Icon picker"
        :open-states="openStates"
        lead="One symbol from a searchable catalogue of 190, in ten groups. The model
              is the symbol itself, an empty string for none. A stored symbol the catalogue does
              not hold is kept, and shown in a group of its own at the top of the panel, so the
              field never loses what it was given."
    >
        <template #variants>
            <DemoBlock
                title="A symbol, none, and a symbol outside the catalogue"
                note="Open the second to see the top group. The three fields carry different
                      labels because the button's name is composed from the label."
            >
                <div class="grid max-w-xl gap-4">
                    <IconPicker v-model="chosen" label="Trophy" class="w-64" />
                    <IconPicker v-model="foreign" label="Kite" class="w-64" />
                    <IconPicker v-model="empty" label="Pin" class="w-64" />
                </div>
            </DemoBlock>
            <DemoBlock
                title="Your own group ids"
                note="The built-in groups under the ids an application stores (places, office and
                      symbols as locations, paperwork and signs), headed by its own words. The
                      search folds umlauts to their digraphs here: try fahrraeder."
            >
                <IconPicker
                    v-model="ride"
                    v-bind="ownGroups"
                    label="Workshop sign"
                    :group-names="ownHeadings"
                    :search-names="{ '🚴': ['fahrräder'] }"
                    fold-digraphs
                    class="w-64"
                />
            </DemoBlock>
            <DemoBlock
                title="Spoken names"
                note="An entry with a name is announced by it, and the symbol stays its visible text.
                      The name is searched too: try truing. The last entry has none, so a reader
                      speaks its symbol."
            >
                <IconPicker
                    v-model="jobSign"
                    label="Job sign"
                    :icons="jobSigns"
                    :group-names="{ bench: 'Bench' }"
                    class="w-64"
                />
            </DemoBlock>
            <DemoBlock
                title="A symbol of your own"
                note="With allow-custom, a search that is one emoji offers it as a symbol of its
                      own: type 🦄 and press Enter. An emoji the catalogue holds is shown once, in
                      its group."
            >
                <IconPicker v-model="ownSign" label="Bench sign" allow-custom class="w-64" />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Disabled, and refused"
                note="A disabled field keeps its symbol and cannot open. An `error` turns the
                      border and ring and is announced with the field."
            >
                <div class="grid max-w-xl gap-4">
                    <IconPicker v-model="disabled" label="Locked" disabled class="w-64" />
                    <IconPicker
                        v-model="invalid"
                        label="Required"
                        required
                        error="Choose a symbol for the category."
                        class="w-64"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock title="Symbols in a form" note="The field carries its own label and hint.">
                <form class="grid max-w-xl gap-3" @submit.prevent="saved = 'Saved'">
                    <IconPicker v-model="badge" label="Badge" hint="Shown beside the title." />
                    <IconPicker v-model="sign" label="Sign" />
                    <div class="flex items-center gap-2">
                        <Button type="submit">Save</Button>
                        <Button type="button" variant="outline" @click="saved = 'Cancelled'"
                            >Cancel</Button
                        >
                    </div>
                    <p class="text-muted-foreground text-xs">Last action: {{ saved }}</p>
                </form>
            </DemoBlock>
            <DemoBlock
                title="Inside a form field"
                note="Inside a `FormField` the field draws the label, the hint, the marker and the
                      error, and the picker draws none of its own: it takes the field's wiring,
                      and its trigger is named after the field's label."
            >
                <div class="grid max-w-xl gap-3">
                    <FormField
                        label="Mechanic symbol"
                        hint="Shown beside the mechanic on the board."
                        required
                        :error="mechanicSymbol ? undefined : 'Choose a symbol for the mechanic.'"
                    >
                        <IconPicker v-model="mechanicSymbol" class="w-64" />
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { IconPicker } from '@noix-dev/brix-vue';

&lt;IconPicker v-model="symbol" label="Badge" :search-names="{ '🏆': ['pokal'] }" /&gt;

The model is the symbol, or an empty string. The button is named
"Choose a symbol, &lt;label&gt;". `search-names` adds search words in the reader's language.
It is on the root barrel: no subpath is needed.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
