<script setup lang="ts">
import {
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    FormField,
    Input,
    SearchSelect,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const bike = ref('Gravel 700c, frame 54');
const pickUp = ref('Call before noon');
const tag = ref('');
const hours = ref(2.5);
const email = ref('not-an-address');
const search = ref('');
const part = ref('Chain');
const partQuery = ref('');
const supplier = ref<string | number | null>(null);
const suppliers = [
    { value: 'north', label: 'North Cycle Supply' },
    { value: 'harbour', label: 'Harbour Parts' },
];
</script>

<template>
    <FamilyPage
        family="input"
        crumb="Controls · Input"
        title="Input"
        lead="One field in three geometries: the compact `default` for dense screens, `sm` for a
              filter bar beside a small `Button`, and `lg` for a full-width entry
              surface. Focus, invalid and disabled are the same tokens in all three, so a form keeps
              its behaviour when it changes shape."
    >
        <template #variants>
            <DemoBlock
                title="Every size, every state"
                note="Click into each one: the focus ring is the theme's `--ring`, and the invalid ring
                      is `--destructive` at a lower alpha. Disabled fields also tint their fill."
            >
                <div class="grid gap-6 lg:grid-cols-3">
                    <div class="grid gap-3">
                        <span class="text-muted-foreground text-xs font-semibold">
                            size="default" — 32px high
                        </span>
                        <Input v-model="bike" aria-label="Bike, default size" />
                        <Input
                            placeholder="Empty, with a placeholder"
                            aria-label="Empty, default size"
                        />
                        <Input
                            v-model="email"
                            aria-invalid="true"
                            aria-label="Invalid, default size"
                            type="email"
                        />
                        <Input
                            model-value="Disabled"
                            disabled
                            aria-label="Disabled, default size"
                        />
                        <Input
                            model-value="Read only"
                            readonly
                            aria-label="Read only, default size"
                        />
                        <Input
                            v-model="hours"
                            type="number"
                            step="0.25"
                            aria-label="Booked hours"
                        />
                        <!-- No `type="file"` here on purpose: the component binds `v-model`
                             internally, and a file input is the one kind that cannot be driven
                             that way — its `file:*` classes are therefore not shown. -->
                    </div>
                    <div data-testid="input-sm-states" class="grid content-start gap-3">
                        <span class="text-muted-foreground text-xs font-semibold">
                            size="sm" — 28px high, for a filter bar
                        </span>
                        <Input v-model="part" size="sm" aria-label="Part, small" />
                        <Input size="sm" placeholder="Search parts" aria-label="Empty, small" />
                        <Input
                            v-model="email"
                            size="sm"
                            aria-invalid="true"
                            aria-label="Invalid, small"
                            type="email"
                        />
                        <Input
                            model-value="Archived"
                            size="sm"
                            disabled
                            aria-label="Disabled, small"
                        />
                    </div>
                    <div class="grid gap-3">
                        <span class="text-muted-foreground text-xs font-semibold">
                            size="lg" — 48px high, for an entry surface
                        </span>
                        <Input v-model="pickUp" size="lg" aria-label="Pick-up note, large" />
                        <Input
                            size="lg"
                            placeholder="Empty, with a placeholder"
                            aria-label="Empty, large"
                        />
                        <Input
                            v-model="email"
                            size="lg"
                            aria-invalid="true"
                            aria-label="Invalid, large"
                            type="email"
                        />
                        <Input
                            model-value="Disabled"
                            size="lg"
                            disabled
                            aria-label="Disabled, large"
                        />
                        <Input
                            model-value="Read only"
                            size="lg"
                            readonly
                            aria-label="Read only, large"
                        />
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <p class="text-muted-foreground max-w-3xl text-sm">
                Focus, invalid, disabled and read-only are shown on the fields above, in both sizes.
                Click into one to see the ring.
            </p>
        </template>

        <template #form>
            <DemoBlock
                title="With a label, as a form field"
                note="Each pair is a `form-field` with a `label`, inside the page's form section and page-shape card, so the page-density axis acts on it. On `dense`, from 1280px up, the label moves left of the control; on `compact` the gaps and heights shrink."
            >
                <div class="grid max-w-xl gap-3">
                    <FormField label="Tag number">
                        <template #default="{ id, describedBy }">
                            <Input
                                :id="id"
                                v-model="tag"
                                :aria-describedby="describedBy"
                                placeholder="W-1054"
                            />
                        </template>
                        <template #note>
                            <p class="text-muted-foreground text-xs">
                                The number written on the tag that hangs off the handlebar.
                            </p>
                        </template>
                    </FormField>
                    <FormField label="Customer e-mail">
                        <template #default="{ id, describedBy }">
                            <Input
                                :id="id"
                                v-model="email"
                                type="email"
                                :aria-describedby="describedBy"
                                aria-invalid="true"
                            />
                        </template>
                        <template #note>
                            <p role="alert" class="text-destructive text-xs">
                                That is not an e-mail address.
                            </p>
                        </template>
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="With a checkbox and a pair of buttons"
                note="The same field among the neighbours it usually has."
            >
                <div class="grid max-w-xl gap-3">
                    <FormField v-slot="{ id }" label="Pick-up note">
                        <Input :id="id" v-model="pickUp" />
                    </FormField>
                    <label class="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked />
                        Tell the customer when it is done
                    </label>
                    <div class="flex items-center gap-2">
                        <Button>Save</Button>
                        <Button variant="outline">Cancel</Button>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock
                title="In a card, beside a button"
                note="The field is full width by default, so pairing it with a button is a flex row and
                      nothing else."
            >
                <Card class="max-w-xl">
                    <CardHeader>
                        <CardTitle>Find a job</CardTitle>
                    </CardHeader>
                    <CardContent class="flex items-center gap-2">
                        <Input v-model="search" placeholder="Tag number, customer or bike" />
                        <Button>Search</Button>
                    </CardContent>
                </Card>
            </DemoBlock>

            <DemoBlock
                title="A filter bar in a card"
                note='`size="sm"` beside a `SearchSelect size="sm"`: one 28px row in the header of a
                      card. The text stays 16px below `md`, so a phone does not zoom on focus.'
            >
                <Card class="max-w-xl">
                    <CardHeader>
                        <div
                            data-testid="input-filter-bar"
                            class="flex flex-wrap items-center gap-2"
                        >
                            <CardTitle class="me-auto">Parts on order</CardTitle>
                            <Input
                                v-model="partQuery"
                                size="sm"
                                type="search"
                                placeholder="Search parts"
                                aria-label="Search parts"
                                class="w-[150px]"
                            />
                            <SearchSelect
                                v-model="supplier"
                                size="sm"
                                :options="suppliers"
                                placeholder="Any supplier"
                                aria-label="Supplier"
                                class="w-[160px]"
                            />
                        </div>
                    </CardHeader>
                </Card>
            </DemoBlock>

            <DemoBlock
                title="The entry surface"
                note='`size="lg"` with the `brand` button at `xl`: the one pairing the two
                      larger geometries exist for.'
            >
                <Card class="max-w-sm">
                    <CardContent class="grid gap-3 py-2">
                        <Input
                            size="lg"
                            placeholder="you@example.org"
                            aria-label="E-mail address"
                        />
                        <Input
                            size="lg"
                            type="password"
                            placeholder="Password"
                            aria-label="Password"
                        />
                        <Button variant="brand" size="xl" class="w-full">Sign in</Button>
                    </CardContent>
                </Card>
            </DemoBlock>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;Input v-model="tag" placeholder="W-1054" /&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
