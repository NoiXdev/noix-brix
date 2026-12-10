<script setup lang="ts">
import { Button, FormField, MoneyField } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const price = ref<number | null>(123450);
const priceRefusal = ref<string | null>(null);
const pound = ref<number | null>(4999);
const poundRefusal = ref<string | null>(null);
const credit = ref<number | null>(-1200);
const creditRefusal = ref<string | null>(null);

const unreadable = ref<number | null>(1250);
const unreadableRefusal = ref<string | null>(null);
const negative = ref<number | null>(500);
const negativeRefusal = ref<string | null>(null);
const capped = ref<number | null>(45000);
const cappedRefusal = ref<string | null>(null);

const part = ref<number | null>(2990);
const partRefusal = ref<string | null>(null);
const saved = ref('none yet');

const minor = (value: number | null) => (value === null ? 'empty' : `${value} minor units`);
</script>

<template>
    <FamilyPage
        family="money-field"
        crumb="Controls · Money field"
        title="Money field"
        lead="A text field for an amount of money. It takes either decimal separator and ignores
              grouping while typing, and writes the locale's form when the field is left, with the
              currency's mark on the side the locale puts it. The model is an integer of the
              currency's minor units, or null while the field is empty."
    >
        <template #variants>
            <DemoBlock
                title="Price"
                note="The same field in de-DE and en-GB: the mark follows the locale, after the number
                      in German and before it in British English. A credit takes a negative with a
                      true minus sign and no colour of its own."
            >
                <div class="grid max-w-3xl gap-4 sm:grid-cols-3">
                    <FormField v-slot="{ attrs }" label="Price" :error="priceRefusal ?? undefined">
                        <MoneyField
                            v-bind="attrs"
                            v-model="price"
                            currency="EUR"
                            locale="de-DE"
                            @refusal-change="priceRefusal = $event"
                        />
                    </FormField>
                    <FormField
                        v-slot="{ attrs }"
                        label="Price in pounds"
                        :error="poundRefusal ?? undefined"
                    >
                        <MoneyField
                            v-bind="attrs"
                            v-model="pound"
                            currency="GBP"
                            locale="en-GB"
                            @refusal-change="poundRefusal = $event"
                        />
                    </FormField>
                    <FormField
                        v-slot="{ attrs }"
                        label="Credit"
                        :error="creditRefusal ?? undefined"
                    >
                        <MoneyField
                            v-bind="attrs"
                            v-model="credit"
                            currency="EUR"
                            locale="de-DE"
                            allow-negative
                            @refusal-change="creditRefusal = $event"
                        />
                    </FormField>
                </div>
                <p class="text-muted-foreground mt-2 text-xs">
                    Price: {{ minor(price) }} · In pounds: {{ minor(pound) }} · Credit:
                    {{ minor(credit) }}
                </p>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Refused"
                note="A refusal keeps the text as typed and the value as it was, draws the invalid edge
                      and hands the message to the form field. Leave each field to see it. Nothing is
                      ever rounded: more minor digits than the currency has is refused."
            >
                <div class="grid max-w-3xl gap-4 sm:grid-cols-3">
                    <FormField
                        v-slot="{ attrs }"
                        label="Unreadable"
                        hint="Try 12,3,4."
                        :error="unreadableRefusal ?? undefined"
                    >
                        <MoneyField
                            v-bind="attrs"
                            v-model="unreadable"
                            currency="EUR"
                            locale="de-DE"
                            @refusal-change="unreadableRefusal = $event"
                        />
                    </FormField>
                    <FormField
                        v-slot="{ attrs }"
                        label="No negative"
                        hint="Try -5."
                        :error="negativeRefusal ?? undefined"
                    >
                        <MoneyField
                            v-bind="attrs"
                            v-model="negative"
                            currency="EUR"
                            locale="de-DE"
                            @refusal-change="negativeRefusal = $event"
                        />
                    </FormField>
                    <FormField
                        v-slot="{ attrs }"
                        label="At most 500 euros"
                        hint="Try 600."
                        :error="cappedRefusal ?? undefined"
                    >
                        <MoneyField
                            v-bind="attrs"
                            v-model="capped"
                            currency="EUR"
                            locale="de-DE"
                            :max="50000"
                            @refusal-change="cappedRefusal = $event"
                        />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock title="Disabled" note="The box fades to half; the amount stays.">
                <div class="grid max-w-xs">
                    <FormField v-slot="{ attrs }" label="List price" disabled>
                        <MoneyField
                            v-bind="attrs"
                            :model-value="8900"
                            currency="EUR"
                            locale="de-DE"
                        />
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A price in a form"
                note="Enter writes the amount, as a blur does. While the amount is refused, Save is
                      blocked: the field never posts the amount it showed before."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="saved = minor(part)">
                    <FormField
                        v-slot="{ attrs }"
                        label="Brake pads, per pair"
                        required
                        :error="partRefusal ?? undefined"
                    >
                        <MoneyField
                            v-bind="attrs"
                            v-model="part"
                            currency="EUR"
                            locale="de-DE"
                            name="brakePads"
                            @refusal-change="partRefusal = $event"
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
                ><code>import { FormField, MoneyField } from '@noix-dev/brix-vue';
import { formatMoney, parseMoney } from '@noix-dev/brix-core';

&lt;FormField v-slot="{ attrs }" label="Price" :error="refusal ?? undefined"&gt;
    &lt;MoneyField v-bind="attrs" v-model="cents" currency="EUR" @refusal-change="refusal = $event" /&gt;
&lt;/FormField&gt;

The value is an integer of minor units or null; `min` and `max` are minor units. Without
`locale` the field takes the document's `lang`. Core's `parseMoney` and `formatMoney` read and
write the same forms, for a table cell.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
