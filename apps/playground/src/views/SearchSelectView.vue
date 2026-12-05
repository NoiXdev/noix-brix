<script setup lang="ts">
import { Button, FormField, Input, SearchSelect } from '@noix-dev/brix-vue';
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

const openStates: OpenState[] = [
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
];
</script>

<template>
    <FamilyPage
        family="search-select"
        crumb="Controls · Search select"
        title="Search select"
        :open-states="openStates"
        lead="A button that opens a searchable list and picks one entry from it. Open it and focus
              is in the search field: the down and up arrows move (and wrap), Home and End jump,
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
