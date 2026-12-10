<script setup lang="ts">
import { FormField, Input, JsonViewer, type JsonPath } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { jobPayload, largeStock, oddKeys } from '../fixtures/payloads';

const stock = largeStock();
const pin = (path: JsonPath) => String(path.at(-1)).endsWith('_pin');
const status = ref('ready');
const edited = computed(() => ({ ...jobPayload, status: status.value }));
const term = ref('brake');
const expression = ref('.parts[] | select(.quantity > 1) | .name');
</script>

<template>
    <FamilyPage
        family="json-viewer"
        crumb="Data · JSON viewer"
        title="JSON viewer"
        lead="A parsed value on the code surface, in the code editor's colours: every object and array
              folds, values a page must not show are never drawn, and each line copies its value or
              its path."
    >
        <template #variants>
            <DemoBlock
                title="A job payload"
                note="The phone number and the pick-up PIN are masked, so no line above them offers Copy value, the root included; the parts start folded. Hover or focus a line for its copy buttons."
            >
                <JsonViewer
                    :value="jobPayload"
                    :masked-paths="['customer.phone', 'customer.pickup_pin']"
                    :initially-collapsed="['parts']"
                    label="Job payload, JSON"
                />
            </DemoBlock>

            <DemoBlock
                title="Folded by depth"
                note="initiallyCollapsed as a number: 1 folds every node below the root."
            >
                <JsonViewer
                    :value="jobPayload"
                    :initially-collapsed="1"
                    label="Job payload, folded"
                />
            </DemoBlock>

            <DemoBlock
                title="Masked by a predicate"
                note="isMasked hides every key that ends in _pin, wherever it sits."
            >
                <JsonViewer :value="jobPayload" :is-masked="pin" label="Job payload, PINs hidden" />
            </DemoBlock>

            <DemoBlock
                title="Fold all"
                note="foldAll draws Expand all and Collapse all; Collapse all folds every node below the root."
            >
                <JsonViewer :value="jobPayload" fold-all label="Job payload, fold all" />
            </DemoBlock>

            <DemoBlock
                title="Search"
                note="searchable marks keys and values. Enter or ArrowDown goes to the next hit, Shift+Enter or ArrowUp to the previous, and the path to the current hit unfolds. The phone number is masked, so it is never searched."
            >
                <JsonViewer
                    v-model:search="term"
                    :value="jobPayload"
                    :masked-paths="['customer.phone', 'customer.pickup_pin']"
                    :initially-collapsed="1"
                    searchable
                    label="Job payload, searchable"
                />
            </DemoBlock>

            <DemoBlock
                title="Filter"
                note="filterable reads a subset of jq: fields, indices, [], .., |, select() with comparisons, keys and length. An expression that does not read draws an error line and keeps the last result."
            >
                <JsonViewer
                    v-model:filter="expression"
                    :value="jobPayload"
                    :masked-paths="['customer.phone', 'customer.pickup_pin']"
                    filterable
                    label="Job payload, filterable"
                />
            </DemoBlock>

            <DemoBlock
                title="Search, filter and fold all"
                note="With both fields on, one field and a Search | Filter switch: the search runs over what the filter shows."
            >
                <JsonViewer
                    :value="stock"
                    :initially-collapsed="1"
                    class="max-h-96"
                    fold-all
                    searchable
                    filterable
                    label="Stock list, with every tool"
                />
            </DemoBlock>

            <DemoBlock
                title="Odd keys"
                note="A key with a dot, a space, a quote, only digits or nothing at all is written in brackets in its path."
            >
                <JsonViewer :value="oddKeys" label="Keys a path brackets" />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="A large document"
                note="2 000 parts, folded at depth 1: a folded subtree is not mounted. Unfold the parts and every line is drawn; nothing is windowed."
            >
                <JsonViewer
                    :value="stock"
                    :initially-collapsed="1"
                    class="max-h-96"
                    label="Stock list"
                />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="What a save sends"
                note="The field edits the status, and the viewer shows the payload a save would send, without line numbers."
            >
                <FormField label="Status">
                    <template #default="{ id, describedBy }">
                        <Input :id="id" v-model="status" :aria-describedby="describedBy" />
                    </template>
                </FormField>
                <JsonViewer
                    class="mt-3"
                    :value="edited"
                    :masked-paths="['customer.phone', 'customer.pickup_pin']"
                    :initially-collapsed="['parts', 'bike']"
                    :line-numbers="false"
                    label="The payload a save sends"
                />
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
