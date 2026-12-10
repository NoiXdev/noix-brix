<script setup lang="ts">
import {
    ActiveFilters,
    Button,
    Chip,
    ColumnMenu,
    FilterBar,
    FilterCheckMenu,
    ResultCount,
    SearchField,
    type ActiveFilter,
    type DataTableColumn,
    type FilterCheckOption,
} from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const QUICK = ['Ready', 'Waiting for parts', 'Overdue'];
const MECHANICS: FilterCheckOption[] = [
    { key: 'pavel', label: 'Pavel Idris', values: ['pavel'] },
    { key: 'mara', label: 'Mara Linden', values: ['mara'] },
];
const COLUMNS: DataTableColumn[] = [
    { key: 'job', label: 'Job', alwaysVisible: true },
    { key: 'customer', label: 'Customer' },
    { key: 'work', label: 'Work' },
    { key: 'mechanic', label: 'Mechanic' },
];
/** The page's answer: a fixed figure per number of filters, standing in for a real query. */
const SHOWN = [137, 48, 36, 24, 12];

const query = ref('brake');
const pressed = ref<string[]>(['Ready']);
const mechanics = ref<string[]>([]);
const visible = ref(COLUMNS.map((column) => column.key));
const pills = ref<ActiveFilter[]>([
    { id: 'mechanic', label: 'Mechanic: Pavel Idris' },
    { id: 'booked', label: 'Booked: this week' },
]);

const filtered = computed(
    () => query.value !== '' || pressed.value.length > 0 || pills.value.length > 0,
);
const active = computed(
    () => (query.value !== '' ? 1 : 0) + pressed.value.length + pills.value.length,
);
const shown = computed(() => SHOWN[Math.min(active.value, SHOWN.length - 1)]!);

function toggle(name: string, on: boolean): void {
    pressed.value = on
        ? [...pressed.value, name]
        : pressed.value.filter((pressedName) => pressedName !== name);
}
function remove(id: string): void {
    pills.value = pills.value.filter((pill) => pill.id !== id);
}
// The folded bar's quick filters are the page's state: the fold unmounts them while it is shut.
const foldedPressed = ref<string[]>(['Ready']);
function toggleFolded(name: string, on: boolean): void {
    foldedPressed.value = on
        ? [...foldedPressed.value, name]
        : foldedPressed.value.filter((pressedName) => pressedName !== name);
}

function reset(): void {
    query.value = '';
    pressed.value = [];
    pills.value = [];
}
</script>

<template>
    <FamilyPage
        family="filter-bar"
        crumb="Data · Filter bar"
        title="Filter bar"
        lead="The parts of a table's toolbar: a row for the search field, the quick filters, the
              filter menus and the page's actions, and a second row that is there only while
              something is filtered, with the filters as removable pills and the count. Every part
              reports to the page, which filters."
    >
        <template #variants>
            <DemoBlock
                title="The bar in a table's toolbar"
                note="Remove both pills, clear the field and release the quick filter: the second
                      row goes and focus moves to the field. Below the `md` breakpoint the bar
                      folds behind a Filter button."
            >
                <div class="border-border rounded-xl border">
                    <FilterBar label="Filter jobs" :active-count="active" @reset="reset">
                        <template #search>
                            <SearchField v-model="query" label="Search jobs" />
                        </template>
                        <Chip
                            v-for="name in QUICK"
                            :key="name"
                            kind="toggle"
                            :label="name"
                            :pressed="pressed.includes(name)"
                            @update:pressed="toggle(name, $event)"
                        />
                        <FilterCheckMenu
                            v-model="mechanics"
                            label="Mechanic"
                            :options="MECHANICS"
                        />
                        <ColumnMenu v-model:visible-keys="visible" :columns="COLUMNS" />
                        <template #actions>
                            <Button variant="ghost" size="sm">Export</Button>
                            <Button size="sm">New job</Button>
                        </template>
                        <template v-if="filtered" #active>
                            <ActiveFilters :filters="pills" @remove="remove" />
                        </template>
                        <template v-if="filtered" #count>
                            <ResultCount :shown="shown" :total="137" noun="jobs" />
                        </template>
                    </FilterBar>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Nothing filtered"
                note="With nothing filtered the second row is not drawn; the total is the table's
                      own footer."
            >
                <div class="border-border rounded-xl border">
                    <FilterBar label="Filter parts">
                        <template #search>
                            <SearchField label="Search parts" placeholder="Search parts" />
                        </template>
                        <Chip kind="toggle" label="In stock" />
                    </FilterBar>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Folded, as on a phone"
                note="`fold-below` is `2xl` here, so the bar folds on any screen narrower than
                      1536px: the field keeps the first row and Filter carries the count, in its
                      pill and in its name, and the result count and Reset stay under it. Open,
                      the filters and the pills are drawn in the flow between the two."
            >
                <div class="border-border max-w-sm rounded-xl border">
                    <FilterBar label="Filter jobs, folded" fold-below="2xl" :active-count="2">
                        <template #search>
                            <SearchField model-value="brake" label="Search jobs" />
                        </template>
                        <Chip
                            v-for="name in ['Ready', 'Overdue']"
                            :key="name"
                            kind="toggle"
                            :label="name"
                            :pressed="foldedPressed.includes(name)"
                            @update:pressed="toggleFolded(name, $event)"
                        />
                        <template #active>
                            <ActiveFilters
                                :filters="[{ id: 'mechanic', label: 'Mechanic: Pavel Idris' }]"
                            />
                        </template>
                        <template #count>
                            <ResultCount :shown="12" :total="137" noun="jobs" />
                        </template>
                    </FilterBar>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;FilterBar label="Filter jobs" :active-count="2" @reset="clear"&gt;
  &lt;template #search&gt;&lt;SearchField v-model="query" label="Search jobs" /&gt;&lt;/template&gt;
  &lt;template v-if="filtered" #active&gt;
    &lt;ActiveFilters :filters="pills" @remove="drop" /&gt;
  &lt;/template&gt;
  &lt;template v-if="filtered" #count&gt;
    &lt;ResultCount :shown="12" :total="137" noun="jobs" /&gt;
  &lt;/template&gt;
&lt;/FilterBar&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
