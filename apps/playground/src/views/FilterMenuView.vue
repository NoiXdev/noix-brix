<script setup lang="ts">
import { Button, FilterCheckMenu, Input, Label } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { stageOptions, STAGE_FOLD } from '../fixtures/stageFilter';
import { filterEmptyState, filterMenuState } from '../lib/dataDrive';
import type { OpenState } from '../lib/measureContrast';

/**
 * The menu the open states drive is the full one: a group, a search field, a tail behind the
 * reveal, counts, and a selection so the reset, the count badge and the trigger's own wash are
 * on screen. The selection is a group's one child and a leaf, so the group is indeterminate and
 * the badge counts one entry.
 */
const DRIVEN = 'filter-driven-trigger';

const full = ref<string[]>(['in-workshop', 'ready']);
const unfiltered = ref<string[]>([]);
const summary = ref<string[]>(['intake', 'ready']);
const flat = ref<string[]>([]);

const flatOptions = stageOptions.filter((option) => option.children === undefined);
const summaryLabel = computed(() => `Only: ${summary.value.length} stages`);
const query = ref('');

const openStates: OpenState[] = [filterMenuState(DRIVEN), filterEmptyState(DRIVEN)];
</script>

<template>
    <FamilyPage
        family="filter-check-menu"
        crumb="Data · Filter menu"
        title="Filter menu"
        :open-states="openStates"
        lead="A filter dropdown of checkboxes: one level of grouping, a count beside each entry, an
              optional search field, an optional tail behind a reveal, and a reset. The model is the
              flat list of selected values, and an empty selection means unfiltered."
    >
        <template #variants>
            <DemoBlock
                title="With a group, a search field and a tail"
                note="Open it: the first group expands to its two stages, the reveal brings in the
                      finished jobs under their divider, and typing narrows every entry, the tail
                      included. The selection is one child and one leaf, so the group's box is
                      indeterminate and the badge counts one entry."
            >
                <div class="flex items-center gap-3">
                    <FilterCheckMenu
                        v-model="full"
                        label="Job stage"
                        :options="stageOptions"
                        :collapse-after="STAGE_FOLD"
                        collapse-label="Finished jobs from here"
                        searchable
                        :data-testid="DRIVEN"
                    />
                    <p class="text-muted-foreground text-sm">
                        Selected: <b class="text-foreground">{{ full.join(', ') || 'nothing' }}</b>
                    </p>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Nothing selected, and a trigger that says what is"
                note="With nothing selected the menu is unfiltered and the trigger is plain. A trigger
                      label can summarise the selection instead of repeating the heading."
            >
                <div class="flex flex-wrap items-center gap-3">
                    <FilterCheckMenu
                        v-model="unfiltered"
                        label="Job stage"
                        :options="stageOptions"
                    />
                    <FilterCheckMenu
                        v-model="summary"
                        label="Job stage"
                        :trigger-label="summaryLabel"
                        :options="flatOptions"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Flat, without counts"
                note="Entries with no `count` draw none, and a menu with no `collapseAfter` has no
                      reveal."
            >
                <FilterCheckMenu
                    v-model="flat"
                    label="Stage"
                    :options="flatOptions.map(({ count: _count, ...option }) => option)"
                />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="In a filter bar"
                note="Beside a search field and a button, which is where the trigger's height and
                      border are judged."
            >
                <div class="flex flex-wrap items-end gap-3">
                    <div class="grid gap-1.5">
                        <Label for="filter-bar-query">Search jobs</Label>
                        <Input
                            id="filter-bar-query"
                            v-model="query"
                            class="w-56"
                            placeholder="Tag, bike or customer"
                        />
                    </div>
                    <FilterCheckMenu
                        v-model="unfiltered"
                        label="Job stage"
                        :options="stageOptions"
                    />
                    <Button variant="outline" size="sm" @click="query = ''">Clear</Button>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;FilterCheckMenu
  v-model="stages"
  label="Job stage"
  :options="options"
  :collapse-after="3"
  searchable
/&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
