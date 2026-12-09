<script setup lang="ts">
import {
    Button,
    FormField,
    Input,
    Pagination,
    Table,
    TableBody,
    TableCell,
    TableEmpty,
    TableHead,
    TableHeader,
    TableRow,
} from '@noix-dev/brix-vue';
import { SHOW_ALL_LIMIT, type PerPageChoice } from '@noix-dev/brix-core';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { spareParts } from '../fixtures/workshop';
import type { OpenState } from '../lib/measureContrast';

// The first demo: a controlled pager over a made-up total, the way a list view holds one. The
// pager reports what was asked for; this page applies it, and a pick of "all" becomes the
// server's cap rather than a stored size.
const total = 312;
const page = ref(2);
const perPage = ref(25);
const showAll = ref(false);
const lastPage = computed(() => Math.max(1, Math.ceil(total / perPage.value)));

// Your own sizes: a list view that offers its own steps and words its own range.
const ownSizes = [10, 25, 50, 100] as const;
const ownTotal = 412;
const ownPage = ref(1);
const ownPerPage = ref<number>(100);
const ownLastPage = computed(() => Math.max(1, Math.ceil(ownTotal / ownPerPage.value)));
function jobsRange(from: number, to: number, count: number): string {
    return count === 0 ? 'No jobs' : `${from}–${to} of ${count} jobs`;
}
function setOwnPerPage(choice: (typeof ownSizes)[number] | 'all'): void {
    ownPerPage.value = choice === 'all' ? SHOW_ALL_LIMIT : choice;
    ownPage.value = 1;
}

// Numbered page buttons: the parts on the shelf, 287 of them, twelve pages of 25.
const shelfTotal = 287;
const shelfPage = ref(7);
const shelfLastPage = Math.ceil(shelfTotal / 25);

function setPerPage(choice: PerPageChoice): void {
    showAll.value = choice === 'all';
    perPage.value = choice === 'all' ? SHOW_ALL_LIMIT : choice;
    // The list resets to its first page itself; the pager never also says so.
    page.value = 1;
}

// The stress case: a list a filter narrows while this page still holds the page it was on.
// It does NOT clamp its own page, on purpose: the pager is the thing shown, and a parent that
// is slow to correct itself is exactly the case it must not lie in.
const PART_PAGE_SIZE = 5;
const filter = ref('');
const partsPage = ref(3);
const matching = computed(() =>
    spareParts.filter((part) =>
        part.name.toLowerCase().includes(filter.value.trim().toLowerCase()),
    ),
);
const partsLastPage = computed(() =>
    Math.max(1, Math.ceil(matching.value.length / PART_PAGE_SIZE)),
);
const visibleParts = computed(() =>
    matching.value.slice((partsPage.value - 1) * PART_PAGE_SIZE, partsPage.value * PART_PAGE_SIZE),
);

/**
 * What the page hands the contrast instrument on top of the resting page. The page-size menu
 * and the show-all prompt draw nothing until they are open, and reka portals both to
 * `document.body`, so without these states the menu panel and the dialog panel (`--popover`, a
 * different ground from the page and in dark a lighter one) would be measured as a page with
 * neither on it.
 *
 * Both are driven the way a person drives them, through the first pager of "Variants": the
 * menu is opened by a key on its button (reka opens a pointer on `pointerdown` and a keyboard
 * on `keydown`, and a key is the same event in a browser and in jsdom), and the prompt is that
 * menu's "show all" row chosen with Enter, which is the only route the component has to it.
 *
 * Every lookup happens when the state is **driven**, not when it is declared: the first walk
 * runs inside `onMounted`, before anything here is captured. Each throws, naming the
 * identifier it looked for, when it is absent: a state that quietly does nothing is measured as
 * a clean surface under its own name, and the walk prints a throw as "Not measured".
 */
const MEASURED = 'pager-measured';
const triggerId = 'page-size-select';
const menuRowId = 'page-size-option-all';
const promptId = 'page-show-all-dialog';

const byId = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const triggerOfMeasured = (): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${MEASURED}"] [data-testid="${triggerId}"]`);

/** Reka mounts its content through a Presence on the next tick or two; wait for it, briefly. */
async function until(find: () => HTMLElement | null, present: boolean): Promise<void> {
    for (let tries = 0; tries < 30 && (find() !== null) !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

const key = (target: HTMLElement, name: string): void => {
    target.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
    );
};

async function openMenu(): Promise<HTMLElement> {
    const button = triggerOfMeasured();
    if (button === null) {
        throw new Error(
            `no size button with data-testid "${triggerId}" inside "${MEASURED}" on the page`,
        );
    }
    button.focus({ preventScroll: true });
    key(button, 'ArrowDown');
    await until(() => byId(menuRowId), true);
    const row = byId(menuRowId);
    if (row === null) {
        throw new Error(`no menu row with data-testid "${menuRowId}" on the page after open`);
    }
    return row;
}

const openStates: OpenState[] = [
    {
        name: 'the page-size menu open',
        open: async () => {
            await openMenu();
        },
        close: async () => {
            const row = byId(menuRowId);
            if (row === null) {
                return;
            }
            key(row, 'Escape');
            await until(() => byId(menuRowId), false);
        },
    },
    {
        name: 'the show-all prompt open',
        open: async () => {
            const row = await openMenu();
            // Focus the row, then choose it: Enter is what chooses a row from a keyboard.
            row.focus({ preventScroll: true });
            key(row, 'Enter');
            await until(() => byId(promptId), true);
            if (byId(promptId) === null) {
                throw new Error(`no prompt with data-testid "${promptId}" on the page after open`);
            }
        },
        close: async () => {
            const prompt = byId(promptId);
            if (prompt === null) {
                return;
            }
            key(prompt, 'Escape');
            await until(() => byId(promptId), false);
        },
    },
];
</script>

<template>
    <FamilyPage
        family="pagination"
        crumb="Structure & overlays · Pagination"
        title="Pagination"
        :open-states="openStates"
        lead="The strip under a list: which entries are showing, an optional switch for how many
              per page, and the two arrows. It reports what was asked for and holds nothing: the
              page, the size and the fetching are the list's. It never shows a page that does not
              exist, and picking every entry asks first, because that loads five hundred rows."
    >
        <template #variants>
            <DemoBlock
                title="With the size switch, and without"
                note="The first has the switch: a button that names the size in use opens a short
                      menu above it, with a tick on the current size and 'show all' set apart below
                      a line. Arrow keys walk the rows and commit nothing; Enter or a click
                      chooses. Choosing 'show all' asks first. The second has no switch."
            >
                <div class="grid max-w-xl gap-4">
                    <Pagination
                        :data-testid="MEASURED"
                        :current-page="page"
                        :last-page="lastPage"
                        :total="total"
                        :per-page="perPage"
                        :show-all="showAll"
                        page-size-switch
                        @update:page="page = $event"
                        @update:per-page="setPerPage"
                    />
                    <Pagination :current-page="2" :last-page="4" :total="83" :per-page="25" />
                </div>
            </DemoBlock>

            <DemoBlock
                title="With numbered page buttons"
                note="The page text becomes a row of page buttons: seven places at most, the first
                      and the last page always, the current one with a primary edge, an ellipsis
                      for the pages left out. The arrows stay. The second pager sits in a narrow
                      card: below 30rem of its own width the row folds back to the page text."
            >
                <div class="grid max-w-xl gap-4" data-testid="pagination-page-buttons">
                    <Pagination
                        :current-page="shelfPage"
                        :last-page="shelfLastPage"
                        :total="shelfTotal"
                        :per-page="25"
                        page-buttons
                        @update:page="shelfPage = $event"
                    />
                    <div class="border-border max-w-64 rounded-lg border p-3">
                        <Pagination
                            :current-page="shelfPage"
                            :last-page="shelfLastPage"
                            :total="shelfTotal"
                            :per-page="25"
                            page-buttons
                            @update:page="shelfPage = $event"
                        />
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Nothing, one page, and a page past the end"
                note="No entries reads as page 1 of 1 and both arrows are off. One page keeps its
                      whole range and has nowhere to go. The third is a pager that was handed page 7
                      of a result that now has 2: it shows page 2, with that page's range, and its
                      arrow steps from there."
            >
                <div class="grid max-w-xl gap-4">
                    <Pagination :current-page="1" :last-page="0" :total="0" :per-page="25" />
                    <Pagination :current-page="1" :last-page="1" :total="10" :per-page="25" />
                    <Pagination :current-page="7" :last-page="2" :total="40" :per-page="25" />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Showing everything, past the cap"
                note="While the list shows all, the switch reads 'All'. With more than the cap
                      behind it a line says so, and the arrows still walk what is left."
            >
                <div class="grid max-w-xl gap-4">
                    <Pagination
                        :current-page="1"
                        :last-page="3"
                        :total="1234"
                        :per-page="500"
                        show-all
                        page-size-switch
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Your own sizes and wording"
                note="The first offers 10, 25, 50 and 100 and words its own range. The second was
                      handed 200, a size it does not offer: the button names 200 and no row is
                      ticked."
            >
                <div class="grid max-w-xl gap-4">
                    <Pagination
                        :current-page="ownPage"
                        :last-page="ownLastPage"
                        :total="ownTotal"
                        :per-page="ownPerPage"
                        :page-sizes="ownSizes"
                        :range-label="jobsRange"
                        page-size-switch
                        @update:page="ownPage = $event"
                        @update:per-page="setOwnPerPage"
                    />
                    <Pagination
                        :current-page="1"
                        :last-page="3"
                        :total="412"
                        :per-page="200"
                        :page-sizes="ownSizes"
                        :range-label="jobsRange"
                        page-size-switch
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Its own glyphs"
                note="The arrows and the chevron on the size button are slots. These replace all three."
            >
                <div class="grid max-w-xl gap-4">
                    <Pagination
                        :current-page="2"
                        :last-page="4"
                        :total="83"
                        :per-page="25"
                        page-size-switch
                    >
                        <template #previous-icon><span aria-hidden="true">&larr;</span></template>
                        <template #next-icon><span aria-hidden="true">&rarr;</span></template>
                        <template #trigger-icon><span aria-hidden="true">+</span></template>
                    </Pagination>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Under a list that a filter narrows"
                note="The list holds page 3 of three. Narrow it with the filter and this page does
                      not correct its own page, so the page it holds is past the end. The pager shows
                      the last page, steps back from there, and asks this page for it once with
                      `update:page`; this demo applies that, as a real list does, so the table moves
                      to the last page that has rows. Hold page 3 puts it past the end again, and
                      the pager asks once more."
            >
                <div class="grid max-w-xl gap-3">
                    <FormField v-slot="{ id }" label="Filter the parts">
                        <Input :id="id" v-model="filter" placeholder='Try "brake"' />
                    </FormField>
                    <Table container-class="border-border rounded-lg border">
                        <TableHeader>
                            <TableRow>
                                <TableHead>Shelf</TableHead>
                                <TableHead>Part</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <TableEmpty v-if="visibleParts.length === 0" :colspan="2">
                                Nothing on this page.
                            </TableEmpty>
                            <TableRow v-for="part in visibleParts" :key="part.sku">
                                <TableCell class="font-mono text-xs">{{ part.sku }}</TableCell>
                                <TableCell>{{ part.name }}</TableCell>
                            </TableRow>
                        </TableBody>
                    </Table>
                    <Pagination
                        :current-page="partsPage"
                        :last-page="partsLastPage"
                        :total="matching.length"
                        :per-page="PART_PAGE_SIZE"
                        @update:page="partsPage = $event"
                    />
                    <div class="flex gap-2">
                        <Button variant="outline" size="sm" @click="partsPage = 3">
                            Hold page 3
                        </Button>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;Pagination
  :current-page="page"
  :last-page="lastPage"
  :total="total"
  :per-page="perPage"
  :show-all="showAll"
  page-size-switch
  @update:page="page = $event"
  @update:per-page="setPerPage"
/&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
