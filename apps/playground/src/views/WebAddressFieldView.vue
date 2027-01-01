<script setup lang="ts">
import { Button, FormField, WebAddressField, type WebAddressFieldProps } from '@noix-dev/brix-vue';
import { reactive, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

interface Demo {
    label: string;
    hint: string | undefined;
    start: string;
    options: WebAddressFieldProps;
}
/** The fields of a block, each with the value it holds. */
const demos = (list: Demo[]) => reactive(list.map((each) => ({ ...each, value: each.start })));

const kinds = demos([
    { label: 'Shop', hint: undefined, start: 'https://shop.example.com/parts', options: {} },
    {
        label: 'Printer page',
        hint: undefined,
        start: 'http://printer.example.com',
        options: { schemes: ['https', 'http'] },
    },
    {
        label: 'Supplier domain',
        hint: 'Paste a whole address.',
        start: 'example.org',
        options: { kind: 'domain' },
    },
]);
const levels = demos([
    {
        label: 'Branch page',
        hint: undefined,
        start: 'kiel.shop.example.com',
        options: { kind: 'domain', within: 'example.com', maxLevels: 2 },
    },
    {
        label: 'Choose your subdomain',
        hint: undefined,
        start: 'kiel.example.com',
        options: { kind: 'domain', within: 'example.com', suffix: true, maxLevels: 1 },
    },
    {
        label: 'Certificate name',
        hint: undefined,
        start: '*.example.com',
        options: { kind: 'domain', wildcard: true },
    },
]);
const limits = demos([
    {
        label: 'Secure only',
        hint: 'Try http://example.com.',
        start: 'https://example.com',
        options: {},
    },
    {
        label: 'No path',
        hint: 'Try example.com/parts.',
        start: 'https://example.com',
        options: { path: false, port: false },
    },
    {
        label: 'No subdomain',
        hint: 'Try www.example.com.',
        start: 'example.com',
        options: { kind: 'domain', within: 'example.com', maxLevels: 0 },
    },
    {
        label: 'Letters beyond ASCII',
        hint: 'Try fahrräder.example.',
        start: '',
        options: { kind: 'domain' },
    },
]);

const PAGE = 'https://example.com';
const kept = ref(PAGE);
const saved = ref('none yet');
</script>

<template>
    <FamilyPage
        family="web-address-field"
        crumb="Controls · Web address field"
        title="Web address field"
        lead="A text field for a domain or a whole web address. It reads the text when the field is left, writes it in one clean form, and says how the domain is built where it knows it."
    >
        <template #variants>
            <DemoBlock
                title="What it takes"
                note="A whole address with its scheme in front, a choice of scheme where both are taken, or a domain alone."
            >
                <div class="grid max-w-3xl items-start gap-4 sm:grid-cols-2">
                    <div v-for="each in kinds" :key="each.label">
                        <FormField v-slot="{ attrs }" :label="each.label" :hint="each.hint">
                            <WebAddressField
                                v-bind="{ ...attrs, ...each.options }"
                                v-model="each.value"
                            />
                        </FormField>
                        <p class="text-muted-foreground mt-1 font-mono text-xs wrap-anywhere">
                            Value: {{ each.value || 'empty' }}
                        </p>
                    </div>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Subdomains"
                note="With a domain of your own the field counts the levels in front of it, or takes the front part alone."
            >
                <div class="grid max-w-3xl items-start gap-4 sm:grid-cols-2">
                    <div v-for="each in levels" :key="each.label">
                        <FormField v-slot="{ attrs }" :label="each.label" :hint="each.hint">
                            <WebAddressField
                                v-bind="{ ...attrs, ...each.options }"
                                v-model="each.value"
                            />
                        </FormField>
                        <p class="text-muted-foreground mt-1 font-mono text-xs wrap-anywhere">
                            Value: {{ each.value || 'empty' }}
                        </p>
                    </div>
                </div>
            </DemoBlock>
        </template>
        <template #states>
            <DemoBlock
                title="Limits"
                note="Each refusal names the rule, keeps the text and leaves the value empty. A scheme that is not taken is changed, and the field says so."
            >
                <div class="grid max-w-3xl items-start gap-4 sm:grid-cols-2">
                    <div v-for="each in limits" :key="each.label">
                        <FormField v-slot="{ attrs }" :label="each.label" :hint="each.hint">
                            <WebAddressField
                                v-bind="{ ...attrs, ...each.options }"
                                v-model="each.value"
                            />
                        </FormField>
                        <p class="text-muted-foreground mt-1 font-mono text-xs wrap-anywhere">
                            Value: {{ each.value || 'empty' }}
                        </p>
                    </div>
                </div>
            </DemoBlock>
            <DemoBlock title="Disabled" note="The box fades to half; the value stays.">
                <div class="grid max-w-sm">
                    <FormField v-slot="{ attrs }" label="Page of the workshop" disabled>
                        <WebAddressField v-bind="attrs" :model-value="PAGE" />
                    </FormField>
                </div>
            </DemoBlock>
        </template>
        <template #form>
            <DemoBlock
                title="An address in a form"
                note="Enter reads the text, as leaving the field does. While it is refused, Save is blocked."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="saved = kept || 'empty'">
                    <FormField v-slot="{ attrs }" label="Page of the workshop" required>
                        <WebAddressField v-bind="attrs" v-model="kept" name="page" />
                    </FormField>
                    <div class="flex items-center gap-2"><Button type="submit">Save</Button></div>
                    <p class="text-muted-foreground text-xs">Last saved: {{ saved }}</p>
                </form>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { FormField, WebAddressField } from '@noix-dev/brix-vue';
import { readWebAddress } from '@noix-dev/brix-core';

&lt;FormField v-slot="{ attrs }" label="Page of the workshop"&gt;
    &lt;WebAddressField v-bind="attrs" v-model="page" :schemes="['https', 'http']" /&gt;
&lt;/FormField&gt;

The value is one clean text, or '' while there is none. Core's `readWebAddress` reads the same
texts, for a table or a server. No server is asked whether a domain exists.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
