<script setup lang="ts">
import { Button, FormField, IpField, type IpFieldProps } from '@noix-dev/brix-vue';
import { reactive, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

interface Demo {
    label: string;
    hint: string | undefined;
    start: string;
    options: IpFieldProps;
}
/** The fields of a block, each with the value it holds. */
const demos = (list: Demo[]) => reactive(list.map((each) => ({ ...each, value: each.start })));

const kinds = demos([
    { label: 'Gateway', hint: undefined, start: '192.0.2.1', options: {} },
    {
        label: 'Bench network',
        hint: undefined,
        start: '192.0.2.0/24',
        options: { kinds: ['network'] },
    },
    {
        label: 'Addresses for guests',
        hint: undefined,
        start: '192.0.2.0-192.0.2.127',
        options: { kinds: ['range', 'network'] },
    },
    {
        label: 'Camera network',
        hint: undefined,
        start: '2001:db8:0:1::/64',
        options: { kinds: ['network'], versions: [6] },
    },
]);
const previews = demos([
    {
        label: 'Workshop network',
        hint: undefined,
        start: '192.0.2.64/26',
        options: { kinds: ['network'], preview: 'details' },
    },
    { label: 'Till', hint: undefined, start: '10.0.0.12', options: { preview: 'details' } },
    {
        label: 'Store room network',
        hint: undefined,
        start: '192.0.2.0/25',
        options: { kinds: ['network'], preview: 'none', prefixMenu: false },
    },
]);
const limits = demos([
    {
        label: 'Lift controller',
        hint: 'Try 198.51.100.4.',
        start: '192.0.2.20',
        options: { within: '192.0.2.0/24' },
    },
    {
        label: 'Free address',
        hint: 'Try 192.0.2.1.',
        start: '192.0.2.30',
        options: { exclude: ['192.0.2.1', '192.0.2.50-192.0.2.60'] },
    },
    {
        label: 'Branch network',
        hint: 'Try 10.0.0.0/8.',
        start: '10.20.0.0/16',
        options: { kinds: ['network'], minPrefix: 16, maxPrefix: 28 },
    },
    {
        label: 'Address with its network',
        hint: 'Try 192.0.2.37/24.',
        start: '192.0.2.9/24',
        options: { kinds: ['network'], hostPart: 'keep' },
    },
]);

const kept = ref('192.0.2.0/24');
const saved = ref('none yet');
</script>

<template>
    <FamilyPage
        family="ip-field"
        crumb="Controls · IP field"
        title="IP field"
        lead="A text field for an IP address, a network or a range, in either version. It reads the text when the field is left, writes it in one clean form, and says what a network holds."
    >
        <template #variants>
            <DemoBlock
                title="What it takes"
                note="One address, a network or a range, or several of them. The size at the end of a network opens a list with each mask and how many addresses it holds."
            >
                <div class="grid max-w-3xl items-start gap-4 sm:grid-cols-2">
                    <div v-for="each in kinds" :key="each.label">
                        <FormField v-slot="{ attrs }" :label="each.label" :hint="each.hint">
                            <IpField v-bind="{ ...attrs, ...each.options }" v-model="each.value" />
                        </FormField>
                        <p class="text-muted-foreground mt-1 font-mono text-xs wrap-anywhere">
                            Value: {{ each.value || 'empty' }}
                        </p>
                    </div>
                </div>
            </DemoBlock>
            <DemoBlock
                title="What stands under it"
                note="One line by default, the whole table, or nothing."
            >
                <div class="grid max-w-3xl items-start gap-4 sm:grid-cols-2">
                    <div v-for="each in previews" :key="each.label">
                        <FormField v-slot="{ attrs }" :label="each.label" :hint="each.hint">
                            <IpField v-bind="{ ...attrs, ...each.options }" v-model="each.value" />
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
                note="Each refusal names the rule, keeps the text and leaves the value empty. An address inside a network becomes the network, and the field says so."
            >
                <div class="grid max-w-3xl items-start gap-4 sm:grid-cols-2">
                    <div v-for="each in limits" :key="each.label">
                        <FormField v-slot="{ attrs }" :label="each.label" :hint="each.hint">
                            <IpField v-bind="{ ...attrs, ...each.options }" v-model="each.value" />
                        </FormField>
                        <p class="text-muted-foreground mt-1 font-mono text-xs wrap-anywhere">
                            Value: {{ each.value || 'empty' }}
                        </p>
                    </div>
                </div>
            </DemoBlock>
            <DemoBlock title="Disabled" note="The box fades to half; the value stays.">
                <div class="grid max-w-sm">
                    <FormField v-slot="{ attrs }" label="Network of the new branch" disabled>
                        <IpField v-bind="attrs" model-value="192.0.2.0/24" :kinds="['network']" />
                    </FormField>
                </div>
            </DemoBlock>
        </template>
        <template #form>
            <DemoBlock
                title="A network in a form"
                note="Enter reads the text, as leaving the field does. While it is refused, Save is blocked."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="saved = kept || 'empty'">
                    <FormField v-slot="{ attrs }" label="Network of the new branch" required>
                        <IpField
                            v-bind="attrs"
                            v-model="kept"
                            name="network"
                            :kinds="['network']"
                        />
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
                ><code>import { FormField, IpField } from '@noix-dev/brix-vue';
import { readIp } from '@noix-dev/brix-core';

&lt;FormField v-slot="{ attrs }" label="Network of the new branch"&gt;
    &lt;IpField v-bind="attrs" v-model="network" :kinds="['network']" /&gt;
&lt;/FormField&gt;

The value is one clean text, or '' while there is none. Core's `readIp`, `ipContains`, `ipOverlaps`
and `ipRangeToNetworks` read and compare the same texts, for a table or a server.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
