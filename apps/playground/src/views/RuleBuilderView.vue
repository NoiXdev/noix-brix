<script setup lang="ts">
import { ruleProblems, ruleWords, RULE_BUILDER_LABELS, type RuleGroup } from '@noix-dev/brix-core';
import { Button, Card, CardContent, Input } from '@noix-dev/brix-vue';
import { RuleBuilder } from '@noix-dev/brix-vue/rule-builder';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { jobFields, keptRules, narrowRules, pickUpRules } from '../fixtures/jobRules';

const main = ref<RuleGroup>(pickUpRules());
const words = computed(() => ruleWords(main.value, jobFields, RULE_BUILDER_LABELS));

const form = ref<RuleGroup>(pickUpRules());
const checked = ref(false);
const saved = ref('');
const problems = computed(() => ruleProblems(form.value, jobFields));
function save(): void {
    checked.value = true;
    saved.value = problems.value.length > 0 ? `${problems.value.length} to fix` : 'Saved';
}

const card = ref<RuleGroup>(pickUpRules());
const rtl = ref<RuleGroup>(narrowRules());
const narrow = ref<RuleGroup>(narrowRules());
const kept = ref<RuleGroup>(keptRules());
const deep = ref<RuleGroup>(pickUpRules());
const own = ref<RuleGroup>({
    key: 'g1',
    match: 'all',
    rules: [{ key: 'r1', field: 'job.note', operator: 'contains', value: 'brake' }],
});
const shown = pickUpRules();
</script>

<template>
    <FamilyPage
        family="rule-builder"
        crumb="Data · Rule builder"
        title="Rule builder"
        lead="Rows of field, operator and value, joined by all or any, with one level of nesting by
              default. Each part is a field of its own and in the tab order; a rule is named by its
              words. The model is a plain group the caller keeps, and a rule the fields do not know
              is kept as it is."
    >
        <template #variants>
            <DemoBlock
                title="On the page"
                note="The approved sample: two rules joined by and, and a nested any-of group whose
                      last rule has no value yet. The line below is the rules in words."
            >
                <div class="grid max-w-3xl gap-3">
                    <RuleBuilder
                        v-model="main"
                        :fields="jobFields"
                        label="Tell the customer when"
                    />
                    <p data-testid="rule-builder-words" class="text-sm">{{ words }}</p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="In a card"
                note="On `--card`: the parts and the group's edge read on the card."
            >
                <Card class="max-w-3xl">
                    <CardContent>
                        <RuleBuilder
                            v-model="card"
                            :fields="jobFields"
                            label="Ready for pick-up when"
                        />
                    </CardContent>
                </Card>
            </DemoBlock>

            <DemoBlock
                title="Right to left"
                note="The group's edge and the parts follow the reading direction."
            >
                <div dir="rtl" class="max-w-3xl">
                    <RuleBuilder v-model="rtl" :fields="jobFields" label="Send a text when" />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Narrow, at the touch size"
                note="Below 520px of its own width a rule stacks its three parts beside the remove
                      button. Under `data-brix-control-size='touch'` the fields take the touch size."
            >
                <div data-brix-control-size="touch" class="max-w-[360px]">
                    <RuleBuilder v-model="narrow" :fields="jobFields" label="Send a text when" />
                </div>
            </DemoBlock>

            <DemoBlock
                title="What the fields do not know"
                note="A field that has left the list and an operator the table does not hold are kept
                      as written, and shown so."
            >
                <div class="max-w-3xl">
                    <RuleBuilder v-model="kept" :fields="jobFields" label="Older rules" />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Two levels of nesting"
                note="`max-depth` 3: a nested group offers a group of its own."
            >
                <div class="max-w-3xl">
                    <RuleBuilder
                        v-model="deep"
                        :fields="jobFields"
                        :max-depth="3"
                        label="Deep rules"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="A value of the caller's"
                note="The `value` slot draws a rule's value; a rule it leaves out keeps the builder's own."
            >
                <div class="max-w-3xl">
                    <RuleBuilder v-model="own" :fields="jobFields" label="Notes">
                        <template #value="{ rule, update, label, invalid, describedBy }">
                            <Input
                                v-if="rule.field === 'job.note'"
                                data-testid="rule-builder-own-value"
                                :model-value="String(rule.value ?? '')"
                                :aria-label="label"
                                :aria-invalid="invalid || undefined"
                                :aria-describedby="describedBy"
                                placeholder="Words in the note"
                                @update:model-value="
                                    (v: string | number) => update(v === '' ? undefined : v)
                                "
                            />
                        </template>
                    </RuleBuilder>
                </div>
            </DemoBlock>

            <DemoBlock title="Read only" note="Every rule in words, at full strength, no buttons.">
                <div class="max-w-3xl">
                    <RuleBuilder
                        :model-value="shown"
                        :fields="jobFields"
                        readonly
                        label="Shown rules"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Rules in a form"
                note="Save shows what is missing with `invalid`; the builder itself never blocks a
                      save, the form decides."
            >
                <form class="grid max-w-3xl gap-3" @submit.prevent="save">
                    <RuleBuilder
                        v-model="form"
                        :fields="jobFields"
                        :invalid="checked && problems.length > 0"
                        label="Send a text when"
                    />
                    <div class="flex items-center gap-2">
                        <Button type="submit" size="sm">Save</Button>
                        <span
                            data-testid="rule-builder-saved"
                            class="text-xs text-muted-foreground"
                        >
                            {{ saved }}
                        </span>
                    </div>
                </form>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
