<script setup lang="ts">
import { Button, FormField, Input, SearchSelect } from '@noix-dev/brix-vue';
import type { SearchSelectOption } from '@noix-dev/brix-vue';
import { computed, nextTick, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { pointerHighlight } from '../lib/pointerHighlight';

const customers = [
    { value: 1, label: 'Ines Carvalho' },
    { value: 2, label: 'Tomas Weber' },
    { value: 3, label: 'Priya Nair' },
    { value: 4, label: 'Jonas Lindqvist' },
    { value: 5, label: 'Marta Okafor' },
    { value: 6, label: 'Dev Patel' },
    { value: 7, label: 'Lena Fischer', disabled: true },
    { value: 8, label: 'Sam Brooks' },
    { value: 9, label: 'Noor Haddad' },
    { value: 10, label: 'Ola Berg' },
];

const empty = ref<number | string | null>(null);
const chosen = ref<number | string | null>(3);
const focus = ref<number | string | null>(null);
const locked = ref<number | string | null>(null);
const lockedWithValue = ref<number | string | null>(2);

// Quick-create: the page owns the list, so a created entry is appended to it.
const created = ref([...customers]);
const creating = ref<number | string | null>(null);
function onCreate(name: string): void {
    const value = created.value.length + 1;
    created.value.push({ value, label: name });
    creating.value = value;
}

// Server filtering: the control reports the term after a quarter of a second, the page answers.
const term = ref('');
const served = computed(() =>
    customers.filter((c) => c.label.toLowerCase().includes(term.value.trim().toLowerCase())),
);
const remote = ref<number | string | null>(null);

// A first page: the page answers with four matches at the most and says when there are more.
const PAGE = 4;
const pageTerm = ref('');
const matches = computed(() =>
    customers.filter((c) => c.label.toLowerCase().includes(pageTerm.value.trim().toLowerCase())),
);
const firstPage = computed(() => matches.value.slice(0, PAGE));
const moreText = computed(() =>
    matches.value.length > PAGE
        ? 'More match than are listed. Type on to narrow the search.'
        : undefined,
);
const paged = ref<number | string | null>(null);
const pagedActions = [{ id: 'new', label: 'New customer…', onSelect: () => {} }];

// Parts on the shelf: a sentence under the label, a part number at the row's end, a group.
const shelf: SearchSelectOption[] = [
    {
        value: 'bp-204',
        label: 'Brake pads, disc',
        description: 'Fits two-piston hydraulic calipers',
        hint: 'BP-204',
        group: 'Brakes',
    },
    {
        value: 'rt-160',
        label: 'Rotor, 160 mm',
        description: 'Six-bolt mount',
        hint: 'RT-160',
        group: 'Brakes',
    },
    { value: 'bc-150', label: 'Brake cable', hint: 'BC-150', group: 'Brakes' },
    {
        value: 'ch-110',
        label: 'Chain, 11-speed',
        description: 'Comes with a quick link',
        hint: 'CH-110',
        group: 'Drivetrain',
    },
    { value: 'cs-132', label: 'Cassette, 11 to 32', hint: 'CS-132', group: 'Drivetrain' },
    {
        value: 'it-28',
        label: 'Inner tube, 28 inch',
        description: 'Presta valve',
        hint: 'IT-28',
        group: 'Wheels',
    },
    { value: 'sp-292', label: 'Spoke, 292 mm', hint: 'SP-292', group: 'Wheels', disabled: true },
];
const ungroupedShelf = shelf.map((item) => ({ ...item, group: undefined }));
const part = ref<number | string | null>(null);
const groupedPart = ref<number | string | null>('ch-110');
// A job's mechanic is optional: the list offers no mechanic as its first row.
const mechanicOrNone = ref<number | string | null>(null);

// A tree of places, drawn flat in its own order: the depth indents, the path names.
const places: SearchSelectOption[] = [
    { value: 'workshop', label: 'Workshop', depth: 0, path: 'Workshop' },
    { value: 'bench-1', label: 'Bench 1', depth: 1, path: 'Workshop / Bench 1' },
    { value: 'bench-2', label: 'Bench 2', depth: 1, path: 'Workshop / Bench 2' },
    { value: 'drawer-a', label: 'Drawer A', depth: 2, path: 'Workshop / Bench 2 / Drawer A' },
    { value: 'drawer-b', label: 'Drawer B', depth: 2, path: 'Workshop / Bench 2 / Drawer B' },
    { value: 'store', label: 'Storeroom', depth: 0, path: 'Storeroom' },
    { value: 'shelf-1', label: 'Shelf 1', depth: 1, path: 'Storeroom / Shelf 1' },
    { value: 'rack', label: 'Wall rack', depth: 2, path: 'Storeroom / Shelf 1 / Wall rack' },
    { value: 'crate', label: 'Crate', depth: 3, path: 'Storeroom / Shelf 1 / Wall rack / Crate' },
    {
        value: 'tray',
        label: 'Tray',
        depth: 4,
        path: 'Storeroom / Shelf 1 / Wall rack / Crate / Tray',
    },
    {
        value: 'bag',
        label: 'Bag of spokes',
        depth: 5,
        path: 'Storeroom / Shelf 1 / Wall rack / Crate / Tray / Bag of spokes',
    },
];
const place = ref<number | string | null>('drawer-a');

// A job's status, each with a dot in its own colour; the label carries the meaning.
const statuses: SearchSelectOption[] = [
    { value: 'bench', label: 'On the bench', colour: 'var(--primary)' },
    { value: 'parts', label: 'Waiting for parts', colour: 'var(--warning)' },
    { value: 'ready', label: 'Ready for pick-up', colour: 'var(--success)' },
    { value: 'gone', label: 'Picked up', colour: 'var(--muted-foreground)' },
];
const status = ref<number | string | null>('parts');

// A mechanic's speciality, each with a glyph drawn through the `option-mark` slot.
const GLYPHS: Record<string, string> = {
    wheels: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
    fitting: 'M5 18a3 3 0 1 0 0-6a3 3 0 1 0 0 6M19 18a3 3 0 1 0 0-6a3 3 0 1 0 0 6M5 15l4-7h6l4 7',
    suspension: 'M4 14a8 8 0 0 1 16 0M12 14l4-4',
    frame: 'M3 7h18v12H3zM3 7l3-4h12l3 4',
};
const specialities: SearchSelectOption[] = [
    { value: 'wheels', label: 'Wheels and truing' },
    { value: 'fitting', label: 'Bike fitting' },
    { value: 'suspension', label: 'Suspension service' },
    { value: 'frame', label: 'Frame repair', disabled: true },
];
const speciality = ref<number | string | null>('wheels');

// A mechanic who left: the stored value is kept and marked unavailable.
const mechanics: SearchSelectOption[] = [
    { value: 'ines', label: 'Ines Kowalski' },
    { value: 'tomas', label: 'Tomas Rivera' },
];
const keptMechanic = ref<number | string | null>('jonas');

// A job whose customer was removed: the stored value is kept and shown, never rewritten.
const keptCustomer = ref<number | string | null>(42);

// Search from open: the page answers every term after a short wait, the empty one included.
const opened = ref<SearchSelectOption[]>([]);
const openedLoading = ref(false);
const openedValue = ref<number | string | null>(null);
let answer: ReturnType<typeof setTimeout> | undefined;
function onOpenedSearch(text: string): void {
    openedLoading.value = true;
    clearTimeout(answer);
    answer = setTimeout(() => {
        const needle = text.trim().toLowerCase();
        opened.value = customers.filter((c) => c.label.toLowerCase().includes(needle));
        openedLoading.value = false;
    }, 400);
}

const customer = ref<number | string | null>(null);
const bike = ref('');
const submitted = ref(false);
const customerError = computed(() =>
    submitted.value && customer.value === null ? 'Choose whose bicycle this is.' : undefined,
);

/**
 * What the page hands the contrast instrument on top of the resting page. The whole panel is
 * `v-if`-gated, so until one of these states runs, the search field, the rows, the selected
 * row's weight, the highlighted row's wash and ring, and the quick-create row are all absent
 * from the page — and the create row's ink is the figure slice A had to take by hand.
 *
 * The control owns its open state and exposes no flag for it, so these drive it the way a user
 * does: a click on the trigger opens and closes it, typing into the search field narrows the
 * list, and the **pointer** moves the highlight (`@mousemove` on the row, which is where a
 * pointer user's highlight comes from). `id` reaches the trigger button, which is how the two
 * controls are addressed here without markers of their own.
 *
 * The pointer rather than ArrowDown, and it matters beyond this family: in a browser pane
 * `document.hasFocus()` is false, so a programmatic `.focus()` raises no event and every
 * keyboard-driven highlight in this catalogue was silently absent from its reading.
 * `pointerHighlight` throws when the row does not light up, so that cannot pass as clean.
 *
 * One surface it still cannot reach is the rows' `hover:bg-muted`, because CSS `:hover` comes
 * from real pointer input and not from a dispatched event. That figure is taken by hand.
 *
 * Every helper below throws rather than returning nothing when what it reaches for is absent.
 * A state that quietly does nothing is measured as a clean surface under its own name, which
 * is a worse answer than no answer: the walk prints a throw as "Not measured", and this is the
 * only place that knows what was being looked for.
 */
const WITH_A_VALUE = 'search-select-with-a-value';
const CREATABLE = 'search-select-creatable';
const SHELF = 'search-select-shelf';
const FIRST_PAGE = 'search-select-first-page';
/** Nothing in the list matches it, so the quick-create row is the only row left. */
const UNKNOWN_NAME = 'Alex Nakamura';

function trigger(id: string): HTMLElement {
    const button = document.getElementById(id);
    if (!button) throw new Error(`no search select trigger with id "${id}" on the page`);

    return button;
}

/** Opens the panel and answers with its search field, which only exists while it is open. */
async function openPanel(id: string): Promise<HTMLInputElement> {
    const button = trigger(id);
    if (button.getAttribute('aria-expanded') !== 'true') button.click();
    await nextTick();
    const input = document.querySelector<HTMLInputElement>('[data-testid="search-select-search"]');
    if (!input) throw new Error(`the panel of "${id}" did not open`);

    return input;
}

async function closePanel(id: string): Promise<void> {
    const button = trigger(id);
    if (button.getAttribute('aria-expanded') === 'true') button.click();
    await nextTick();
    if (document.querySelector('[data-testid="search-select-panel"]')) {
        throw new Error(`the panel of "${id}" did not close`);
    }
}

/** Types into the open panel's search field, the way the control's own `input` handler sees it. */
async function searchFor(input: HTMLInputElement, text: string): Promise<void> {
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await nextTick();
}

function row(selector: string, what: string): HTMLElement {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) throw new Error(`no ${what} (${selector}) on the page after the open`);

    return el;
}

// The compact size: a filter bar above the jobs list, and the trigger's states at `sm`.
const benchMechanics: SearchSelectOption[] = [
    { value: 'jonas', label: 'Jonas Weber' },
    { value: 'marta', label: 'Marta Okafor' },
    { value: 'dev', label: 'Dev Patel' },
];
const filterQuery = ref('');
const filterStatus = ref<number | string | null>('bench');
const filterMechanic = ref<number | string | null>(null);
const filterCustomer = ref<number | string | null>(null);
function resetFilters(): void {
    filterQuery.value = '';
    filterStatus.value = null;
    filterMechanic.value = null;
    filterCustomer.value = null;
}
const compactChosen = ref<number | string | null>('jonas');
const compactEmpty = ref<number | string | null>(null);

const openStates: OpenState[] = [
    {
        name: 'the list open over a first page, with the line that says more match',
        open: async () => {
            await openPanel(FIRST_PAGE);
            row('[data-slot="search-select-more"]', 'line that says more match');
        },
        close: () => closePanel(FIRST_PAGE),
    },
    {
        // Opening over a value starts the highlight on that value; the pointer then takes it
        // to a row of its own, so this one state covers the plain row, the chosen row and the
        // highlighted row at once.
        name: 'the list open, one row highlighted',
        open: async () => {
            await openPanel(WITH_A_VALUE);
            await pointerHighlight(
                row('[data-testid^="search-select-option-"]', 'option row'),
                'data-active',
                'the first option row',
            );
        },
        close: () => closePanel(WITH_A_VALUE),
    },
    {
        name: 'the create row showing',
        open: async () => {
            await searchFor(await openPanel(CREATABLE), UNKNOWN_NAME);
        },
        close: () => closePanel(CREATABLE),
    },
    {
        name: 'the create row highlighted',
        open: async () => {
            await searchFor(await openPanel(CREATABLE), UNKNOWN_NAME);
            // Nothing matches, so the create row is the only row the pointer can land on.
            await pointerHighlight(
                row('[data-testid="search-select-create"]', 'quick-create row'),
                'data-active',
                'the quick-create row',
            );
        },
        close: () => closePanel(CREATABLE),
    },
    {
        // The grouped shelf over a chosen chain: the headings, the resting second lines and
        // hints, the chosen row's, and the highlighted row's on its accent fill.
        name: 'the grouped list open, a described row highlighted',
        open: async () => {
            await openPanel(SHELF);
            await pointerHighlight(
                row('[data-testid="search-select-option-bp-204"]', 'described row'),
                'data-active',
                'the brake pads row',
            );
        },
        close: () => closePanel(SHELF),
    },
];
</script>

<template>
    <FamilyPage
        family="search-select"
        crumb="Controls · Search select"
        title="Search select"
        :open-states="openStates"
        lead="A button that opens a searchable list and picks one entry from it. Open it and focus
              is in the search field: the down and up arrows move, Home and End jump,
              Enter chooses, Escape closes, and Tab closes and carries on. Focus always lands back
              on the button. A chosen value has its own clear button, a real button in the tab
              order, and the search can offer to create what it did not find."
    >
        <template #variants>
            <DemoBlock
                title="Empty, with a value, and creatable"
                note="With a value set, a clear button sits beside the arrow. Type a name that is not
                      in the list into the creatable one and a dashed row offers to create it; the
                      page appends it and selects it."
            >
                <div class="grid max-w-md gap-3">
                    <SearchSelect
                        v-model="empty"
                        :options="customers"
                        placeholder="Pick a customer"
                        search-placeholder="Search customers…"
                    />
                    <!-- These two carry the page's open states, so the contrast instrument can
                         put their panels on the page and read them. -->
                    <SearchSelect :id="WITH_A_VALUE" v-model="chosen" :options="customers" />
                    <SearchSelect
                        :id="CREATABLE"
                        v-model="creating"
                        :options="created"
                        creatable
                        placeholder="Pick or create a customer"
                        @create="onCreate"
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="Filtered by the caller"
                note="With `serverFilter` the control stops filtering and reports the term; the page
                      answers with a shorter list. Here the page filters the same ten customers."
            >
                <div class="grid max-w-md gap-3">
                    <SearchSelect
                        v-model="remote"
                        :options="served"
                        server-filter
                        placeholder="Search the customer book"
                        @search="term = $event"
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="More match than are listed"
                note="The page answers a term with the first four of its matches, and while there are more it gives `more-text`. The line stays under the scrolling options and above the action, wraps where it has to, and is read with the number of options listed; the arrow keys pass it by."
            >
                <div class="grid max-w-xs gap-3">
                    <SearchSelect
                        :id="FIRST_PAGE"
                        v-model="paged"
                        :options="firstPage"
                        server-filter
                        search-on-open
                        :more-text="moreText"
                        :actions="pagedActions"
                        placeholder="Search the first page"
                        @search="pageTerm = $event"
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="Descriptions and hints"
                note="A sentence under the label and a part number at the row's end; the search
                      matches both, so typing BP-204 finds the pads. The row is named by its label
                      and described by the other two."
            >
                <div class="grid max-w-md gap-3">
                    <SearchSelect
                        v-model="part"
                        :options="ungroupedShelf"
                        placeholder="Pick a part"
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="Groups"
                note="The same parts under Brakes, Drivetrain and Wheels. The keyboard walks the rows
                      in the order they are drawn and passes over the disabled spoke; a group whose
                      parts are all filtered out loses its heading."
            >
                <div class="grid max-w-md gap-3">
                    <SearchSelect
                        :id="SHELF"
                        v-model="groupedPart"
                        :options="shelf"
                        placeholder="Pick a part"
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="A none row"
                note="A first row that chooses no value, shown with or without a choice and marked chosen
                      while nothing is chosen. The keyboard reaches it like any row; it is not drawn
                      while a term is typed, so the first row after typing is the first match."
            >
                <div class="grid max-w-md gap-3">
                    <SearchSelect
                        id="search-select-none-row"
                        v-model="mechanicOrNone"
                        :options="customers"
                        none-option="No mechanic yet"
                        placeholder="Assign a mechanic"
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="A tree of places"
                note="A flat list in tree order: each level indents one step, up to four, and each
                      row is named by its path; a deeper row starts with a muted marker. Type a
                      term and the matches are shown flat, by their path, the ancestors muted."
            >
                <div class="grid max-w-md gap-3">
                    <SearchSelect v-model="place" :options="places" placeholder="Pick a place" />
                </div>
            </DemoBlock>
            <DemoBlock
                title="A mark before the label"
                note="An option's `colour` draws a dot, and the `option-mark` slot a glyph, in the
                      rows and in the closed trigger. A mark is decoration: the label says what it
                      means."
            >
                <div class="grid max-w-md gap-3">
                    <SearchSelect v-model="status" :options="statuses" placeholder="Job status" />
                    <SearchSelect
                        v-model="speciality"
                        :options="specialities"
                        placeholder="Speciality"
                    >
                        <template #option-mark="{ option }">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                class="size-4"
                            >
                                <path :d="GLYPHS[String(option.value)]" />
                            </svg>
                        </template>
                    </SearchSelect>
                </div>
            </DemoBlock>
            <DemoBlock
                title="An unavailable value"
                note="A mechanic who left the workshop is no longer offered. With
                      `selectedUnavailable` the kept value is drawn in italic with a neutral tag."
            >
                <div class="grid max-w-md gap-3">
                    <SearchSelect
                        v-model="keptMechanic"
                        :options="mechanics"
                        selected-label="Jonas Brandt"
                        selected-unavailable
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="A kept value"
                note="This job's customer was removed from the book. The stored value is kept and
                      shown with the caller's own text; nothing changes until a customer is picked."
            >
                <div class="grid max-w-md gap-3">
                    <SearchSelect
                        v-model="keptCustomer"
                        :options="customers"
                        selected-label="Former customer (removed)"
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="Search from open"
                note="With `serverFilter` and `searchOnOpen`, opening the list asks the page for the
                      empty term at once, so the first page loads without typing. The page answers
                      after a short wait."
            >
                <div class="grid max-w-md gap-3">
                    <SearchSelect
                        v-model="openedValue"
                        :options="opened"
                        :loading="openedLoading"
                        server-filter
                        search-on-open
                        placeholder="Open to load the customer book"
                        @search="onOpenedSearch"
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="The compact size, for a filter bar"
                note='`size="sm"` draws the trigger 28px tall, the height of `Button size="sm"`, with
                      14px glyphs and the clear button moved in with them. The text, the edge, the
                      ring, the invalid edge and the fade are those of the default size, and the
                      list it opens is the same list. The bar is drawn by the page, `flex flex-wrap
                      gap-2`: 8px is the room of two rings, and on a phone it wraps.'
            >
                <div data-testid="compact-filter-bar" class="flex flex-wrap items-center gap-2">
                    <Input
                        v-model="filterQuery"
                        size="sm"
                        type="search"
                        placeholder="Search jobs"
                        aria-label="Search jobs"
                        class="w-[200px]"
                    />
                    <SearchSelect
                        v-model="filterStatus"
                        size="sm"
                        :options="statuses"
                        placeholder="Any status"
                        aria-label="Status"
                        class="w-[150px]"
                    />
                    <SearchSelect
                        v-model="filterMechanic"
                        size="sm"
                        :options="benchMechanics"
                        placeholder="Any mechanic"
                        aria-label="Mechanic"
                        class="w-[150px]"
                    />
                    <SearchSelect
                        v-model="filterCustomer"
                        size="sm"
                        :options="customers"
                        placeholder="Any customer"
                        aria-label="Customer"
                        class="w-[150px]"
                    />
                    <Button size="sm" variant="outline" @click="resetFilters">Reset</Button>
                    <Button size="sm">Save view</Button>
                </div>
                <div data-testid="compact-trigger-states" class="mt-4 grid max-w-[180px] gap-3">
                    <SearchSelect
                        v-model="compactChosen"
                        size="sm"
                        :options="benchMechanics"
                        aria-label="Mechanic, chosen"
                    />
                    <SearchSelect
                        v-model="compactEmpty"
                        size="sm"
                        :options="benchMechanics"
                        placeholder="Any mechanic"
                        aria-label="Mechanic, empty"
                    />
                    <SearchSelect
                        v-model="compactEmpty"
                        size="sm"
                        :options="benchMechanics"
                        placeholder="Pick a mechanic"
                        aria-invalid="true"
                        aria-label="Mechanic, invalid"
                    />
                    <SearchSelect
                        :model-value="'jonas'"
                        size="sm"
                        :options="benchMechanics"
                        disabled
                        aria-label="Mechanic, disabled"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Focus, loading, no matches and disabled"
                note="Tab to the first control for the ring: `--ring` is the same colour as `--primary`
                      in most themes, so it stands 2px off the edge on a gap of `--background`, and
                      the resting edge is `--muted-foreground`. Press the down arrow to open it; the
                      highlighted entry carries a ring as well as a wash, because the wash alone is
                      barely there. One entry (Lena Fischer) is disabled, and the keyboard passes
                      over it."
            >
                <div class="grid max-w-md gap-3">
                    <SearchSelect v-model="focus" :options="customers" placeholder="Focus me" />
                    <SearchSelect
                        :model-value="null"
                        :options="[]"
                        loading
                        placeholder="Click to see the loading row"
                    />
                    <SearchSelect
                        :model-value="null"
                        :options="[]"
                        placeholder="Click to see the empty row"
                    />
                    <SearchSelect
                        v-model="locked"
                        :options="customers"
                        disabled
                        placeholder="Disabled"
                    />
                    <SearchSelect v-model="lockedWithValue" :options="customers" disabled />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Among its neighbours, with an error"
                note="A form field hands the control its `id` and the id of its message, and both land
                      on the button, so the label names it and the error is read with it. Press Save
                      with nothing chosen to see the message."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="submitted = true">
                    <FormField v-slot="{ id }" label="Bicycle">
                        <Input :id="id" v-model="bike" placeholder="Make and frame size" />
                    </FormField>
                    <FormField v-slot="{ id, describedBy }" label="Customer" :error="customerError">
                        <SearchSelect
                            :id="id"
                            v-model="customer"
                            :options="customers"
                            :aria-describedby="describedBy"
                            :aria-invalid="customerError ? 'true' : undefined"
                            placeholder="Pick a customer"
                        />
                    </FormField>
                    <div class="flex items-center gap-2">
                        <Button type="submit">Save</Button>
                        <Button type="button" variant="outline" @click="submitted = false">
                            Cancel
                        </Button>
                    </div>
                </form>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;SearchSelect
    v-model="customer"
    :options="[{ value: 1, label: 'Ines Carvalho' }]"
    creatable
    @create="(name) =&gt; addCustomer(name)"
&gt;
    &lt;template #chevron-icon&gt;…&lt;/template&gt;
&lt;/SearchSelect&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
