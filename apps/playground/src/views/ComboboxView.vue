<script setup lang="ts">
import { Button, Combobox, FormField, Input } from '@noix-dev/brix-vue';
import { computed, nextTick, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { pointerHighlight } from '../lib/pointerHighlight';

const mechanics = [
    { id: 1, label: 'Ines Carvalho' },
    { id: 2, label: 'Tomas Weber' },
    { id: 3, label: 'Priya Nair' },
    { id: 4, label: 'Jonas Lindqvist' },
    { id: 5, label: 'Marta Okafor' },
    { id: 6, label: 'Dev Patel' },
    { id: 7, label: 'Lena Fischer' },
    { id: 8, label: 'Sam Brooks' },
];

// The list is the caller's: the combobox only reports what was typed, and shows what it is given.
const term = ref('');
const found = computed(() =>
    mechanics.filter((m) => m.label.toLowerCase().includes(term.value.trim().toLowerCase())),
);

// Customers keyed by string ids, as a store that hands out its own keys would.
const customers = [
    { id: 'cus_7f3a', label: 'Ines Carvalho' },
    { id: 'cus_9b21', label: 'Tomas Weber' },
    { id: 'cus_c04d', label: 'Priya Nair' },
    { id: 'cus_e15f', label: 'Marta Okafor' },
];
const customerTerm = ref('');
const foundCustomers = computed(() =>
    customers.filter((c) =>
        c.label.toLowerCase().includes(customerTerm.value.trim().toLowerCase()),
    ),
);
const customerId = ref<string | null>('cus_9b21');

// Quick-create: the page owns the list, so a created customer is appended to it and chosen.
const owners = ref([
    { id: 1, label: 'Ines Carvalho' },
    { id: 2, label: 'Tomas Weber' },
    { id: 3, label: 'Priya Nair' },
]);
const ownerTerm = ref('');
const foundOwners = computed(() =>
    owners.value.filter((o) =>
        o.label.toLowerCase().includes(ownerTerm.value.trim().toLowerCase()),
    ),
);
const owner = ref<number | null>(null);
function addOwner(name: string): void {
    const id = owners.value.length + 1;
    owners.value.push({ id, label: name });
    ownerTerm.value = '';
    owner.value = id;
}

const empty = ref<number | null>(null);
const chosen = ref<number | null>(3);
const focus = ref<number | null>(null);
const locked = ref<number | null>(null);
const lockedWithValue = ref<number | null>(2);

const assignee = ref<number | null>(null);
const bike = ref('');
const submitted = ref(false);
const assigneeError = computed(() =>
    submitted.value && assignee.value === null ? 'Choose who takes this job.' : undefined,
);

/**
 * What the page hands the contrast instrument on top of the resting page. The list is
 * `v-if`-gated, so none of what it draws — the rows, the chosen row's weight, the highlighted
 * row's wash and ring — is in the DOM until the field is open.
 *
 * The control owns its open state and exposes no flag for it, so this drives the control the
 * way a user does: focus and ArrowDown open the list, and the **pointer** then takes the
 * highlight to a row, which is where a pointer user's highlight comes from (`@mouseenter` on
 * the row). `id` reaches the control's `<input>`, which is how the field is addressed here
 * without a marker of its own.
 *
 * The pointer rather than the key for the highlight, and it matters beyond this family: in a
 * browser pane `document.hasFocus()` is false, so a programmatic `.focus()` raises no event
 * and every keyboard-driven highlight in this catalogue was silently absent from its reading.
 * `pointerHighlight` throws when the row does not light up, so that cannot pass as clean.
 *
 * `field()` throws rather than returning nothing when that id misses. A state that quietly
 * does nothing is measured as a clean surface under its own name, which is a worse answer than
 * no answer: the walk prints a throw as "Not measured", and this is the only place that knows
 * what was being looked for.
 */
const MEASURED = 'combobox-with-a-value';

function field(): HTMLInputElement {
    const el = document.getElementById(MEASURED);
    if (!(el instanceof HTMLInputElement)) {
        throw new Error(`no combobox input with id "${MEASURED}" on the page`);
    }

    return el;
}

function press(el: Element, key: string): void {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
}

const CREATABLE = 'combobox-creatable';
/** Nothing in the list matches it, so the quick-create row is the only row left. */
const UNKNOWN_NAME = 'Alex Nakamura';

/** Types into a field the way the control's own `input` handler sees it, which opens the list. */
async function typeInto(id: string, text: string): Promise<HTMLInputElement> {
    const el = document.getElementById(id);
    if (!(el instanceof HTMLInputElement)) {
        throw new Error(`no combobox input with id "${id}" on the page`);
    }
    el.focus({ preventScroll: true });
    el.value = text;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await nextTick();
    return el;
}

function createRow(): HTMLElement {
    const el = document.querySelector<HTMLElement>('[data-testid="combobox-create"]');
    if (!el) throw new Error('no quick-create row (data-testid "combobox-create") after typing');

    return el;
}

async function closeCreatable(): Promise<void> {
    const el = document.getElementById(CREATABLE);
    if (!(el instanceof HTMLInputElement)) {
        throw new Error(`no combobox input with id "${CREATABLE}" on the page`);
    }
    press(el, 'Escape');
    el.blur();
    await nextTick();
}

function firstRow(): HTMLElement {
    const el = document.querySelector<HTMLElement>('[data-testid^="combobox-option-"]');
    if (!el) throw new Error('no option row (data-testid "combobox-option-…") after the open');

    return el;
}

const openStates: OpenState[] = [
    {
        name: 'the list open, one row highlighted',
        open: async () => {
            const input = field();
            input.focus({ preventScroll: true });
            press(input, 'ArrowDown');
            await nextTick();
            await pointerHighlight(firstRow(), 'data-active', 'the first option row');
        },
        close: async () => {
            const input = field();
            press(input, 'Escape');
            input.blur();
            await nextTick();
        },
    },
    {
        name: 'the create row showing',
        open: async () => {
            await typeInto(CREATABLE, UNKNOWN_NAME);
            createRow();
        },
        close: closeCreatable,
    },
    {
        name: 'the create row highlighted',
        open: async () => {
            await typeInto(CREATABLE, UNKNOWN_NAME);
            // Nothing matches, so the create row is the only row the pointer can land on.
            await pointerHighlight(createRow(), 'data-active', 'the quick-create row');
        },
        close: closeCreatable,
    },
];
</script>

<template>
    <FamilyPage
        family="combobox"
        crumb="Controls · Combobox"
        title="Combobox"
        :open-states="openStates"
        lead="A text field that searches a list and picks one entry from it. The package draws the
              list itself, so the keyboard is written out rather than inherited: the down arrow
              opens it and moves down, the up arrow moves up, Home and End jump, Enter chooses the
              highlighted entry, and Escape closes. The list is the caller's; the field only
              reports what was typed."
    >
        <template #variants>
            <DemoBlock
                title="Empty, and with a value chosen"
                note="Typing narrows the list (the page filters it locally and the field reports the
                      term after a quarter of a second). A short caption can sit inside the field.
                      With a value set the field shows its label and a clear button; click or focus
                      it to search again, no need to clear first."
            >
                <div class="grid max-w-md gap-3">
                    <Combobox
                        v-model="empty"
                        :options="found"
                        label="Mechanic"
                        placeholder="Search the bench…"
                        @search="term = $event"
                    />
                    <!-- This one carries the page's open state, so the contrast instrument can
                         put its list on the page and read it. -->
                    <Combobox
                        :id="MEASURED"
                        v-model="chosen"
                        :options="found"
                        label="Mechanic"
                        @search="term = $event"
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="Add a new customer"
                note="With creatable, a name the list does not hold is offered as a last, dashed
                      row. Choosing it, by Enter or a click, reports the trimmed name; the field
                      adds nothing itself. This page appends the new customer to its list and
                      chooses it."
            >
                <div class="grid max-w-md gap-3">
                    <!-- This one carries the page's create-row states. -->
                    <Combobox
                        :id="CREATABLE"
                        v-model="owner"
                        :options="foundOwners"
                        label="Customer"
                        placeholder="Pick or add a customer"
                        creatable
                        @search="ownerTerm = $event"
                        @create="addOwner"
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="String ids"
                note="The ids may be strings. The field reports the id it was given, here a key such
                      as cus_9b21, and compares ids exactly, so 1 and '1' are two values."
            >
                <div class="grid max-w-md gap-3">
                    <Combobox
                        v-model="customerId"
                        :options="foundCustomers"
                        label="Customer"
                        @search="customerTerm = $event"
                    />
                    <p class="text-sm text-muted-foreground">
                        Chosen id: {{ customerId ?? 'none' }}
                    </p>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Focus, loading, no matches and disabled"
                note="Tab to the first field for the ring: `--ring` is the same colour as `--primary`
                      in most themes, so it stands 2px off the edge on a gap of `--background`, and
                      the resting edge is `--muted-foreground`. Press the down arrow to open it, the
                      down and up arrows to move, Enter to choose. The highlighted entry is
                      announced to a screen reader through `aria-activedescendant`."
            >
                <div class="grid max-w-md gap-3">
                    <Combobox
                        v-model="focus"
                        :options="found"
                        label="Focus me"
                        @search="term = $event"
                    />
                    <Combobox
                        :model-value="null"
                        :options="[]"
                        loading
                        label="Loading"
                        placeholder="Click to see the loading row"
                    />
                    <Combobox
                        :model-value="null"
                        :options="[]"
                        label="No matches"
                        placeholder="Click to see the empty row"
                    />
                    <Combobox v-model="locked" :options="found" disabled label="Disabled" />
                    <Combobox
                        v-model="lockedWithValue"
                        :options="found"
                        disabled
                        label="Disabled with a value"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Among its neighbours, with an error"
                note="A form field hands the combobox its `id` and the id of its message, so the label
                      names the input and the error is read with it. Press Save with nothing chosen
                      to see the message."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="submitted = true">
                    <FormField v-slot="{ id }" label="Bicycle">
                        <Input :id="id" v-model="bike" placeholder="Make and frame size" />
                    </FormField>
                    <FormField
                        v-slot="{ id, describedBy }"
                        label="Assigned mechanic"
                        :error="assigneeError"
                    >
                        <Combobox
                            :id="id"
                            v-model="assignee"
                            :options="found"
                            :aria-describedby="describedBy"
                            :aria-invalid="assigneeError ? 'true' : undefined"
                            placeholder="Search the bench…"
                            @search="term = $event"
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
                ><code>&lt;Combobox
    v-model="assignee"
    :options="found"
    :loading="loading"
    @search="(term) =&gt; load(term)"
/&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
