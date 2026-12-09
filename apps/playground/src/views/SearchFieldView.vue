<script setup lang="ts">
import { FormField, SearchField } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const empty = ref('');
const filled = ref('chain 11');
const customer = ref('Voss');
const searched = ref<string | null>(null);
</script>

<template>
    <FamilyPage
        family="search-field"
        crumb="Controls · Search field"
        title="Search field"
        lead="A search input in the field box every text field draws, with a clear button while
              there is text. It asks for a search a moment after the last key, at once on Enter,
              and at once when the text is cleared; Escape clears it and is left alone on an
              empty field."
    >
        <template #variants>
            <DemoBlock
                title="Empty and with a value"
                note="The clear button exists only while there is text. Type, wait a quarter of a
                      second, and the search below is asked for."
            >
                <div class="flex flex-wrap items-start gap-6">
                    <SearchField
                        v-model="empty"
                        class="w-[260px]"
                        label="Search parts"
                        placeholder="Search parts"
                        @search="searched = $event"
                    />
                    <SearchField
                        v-model="filled"
                        class="w-[260px]"
                        label="Search parts"
                        placeholder="Search parts"
                        @search="searched = $event"
                    />
                </div>
                <p class="text-muted-foreground mt-3 text-sm" data-testid="searched">
                    {{ searched === null ? 'No search yet.' : `Searched for “${searched}”.` }}
                </p>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Disabled and invalid"
                note="Disabled fades the whole box; invalid draws the destructive edge, which stays
                      while the field has focus."
            >
                <div class="flex flex-wrap items-start gap-6">
                    <SearchField
                        class="w-[260px]"
                        label="Search parts, disabled"
                        placeholder="Search parts"
                        disabled
                    />
                    <SearchField
                        model-value="chain 11"
                        class="w-[260px]"
                        label="Search parts, invalid"
                        aria-invalid="true"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Inside a form field"
                note="Outside a table, with a visible label: the field's attributes reach the input."
            >
                <FormField v-slot="{ attrs }" label="Find a customer" class="max-w-[260px]">
                    <SearchField v-model="customer" v-bind="attrs" />
                </FormField>
            </DemoBlock>
        </template>

        <template #usage>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;SearchField v-model="query" label="Search parts" @search="load" /&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
