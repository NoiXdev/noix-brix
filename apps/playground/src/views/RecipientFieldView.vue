<script setup lang="ts">
import type { Recipient, RecipientSuggestion } from '@noix-dev/brix-core';
import { Card, FormField, RecipientField, RecipientFieldGroup } from '@noix-dev/brix-vue';
import { nextTick, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { pointerHighlight } from '../lib/pointerHighlight';

const MARA: Recipient = {
    name: 'Mara Linden',
    address: 'mara.linden@example.test',
    avatar: { initials: 'ML' },
};
const HANNAH: Recipient = {
    name: 'Hannah Voss',
    address: 'hannah.voss@example.test',
    avatar: { initials: 'HV' },
};
const TOMAS: Recipient = {
    name: 'Tomás Oyelaran',
    address: 't.oyelaran@example.test',
    avatar: { initials: 'TO' },
};
const JONAS: Recipient = {
    name: 'Jonas Brecht',
    address: 'jonas.brecht@example.test',
    avatar: { initials: 'JB' },
};
const PAVEL: Recipient = {
    name: 'Pavel Idris',
    address: 'pavel.idris@example.test',
    avatar: { initials: 'PI' },
};
const LONG: Recipient = {
    name: 'Aurelia Konstantinou-Whitfield',
    address: 'aurelia.konstantinou-whitfield@example.test',
    avatar: { initials: 'AK' },
};
const TEAM: Recipient = {
    name: 'Workshop team',
    address: 'team@example.test',
    group: { count: 4 },
};
const RIDERS: Recipient = {
    name: 'Riders club',
    address: 'riders@example.test',
    group: { count: 12 },
};
const CONTACTS: Recipient[] = [MARA, HANNAH, TOMAS, JONAS, PAVEL, LONG, TEAM, RIDERS];

const isKnown = (r: Recipient) =>
    CONTACTS.some((c) => c.address.toLowerCase() === r.address.toLowerCase());
const resolve = (address: string) =>
    CONTACTS.find((c) => c.address.toLowerCase() === address.toLowerCase());

const atRest = ref<Recipient[]>([MARA, TOMAS, { address: 'frame.supplier@example.test' }]);
const onCard = ref<Recipient[]>([HANNAH, TEAM]);
const many = ref<Recipient[]>([MARA, HANNAH, TOMAS, JONAS, PAVEL, LONG, TEAM, RIDERS]);
const kinds = ref<Recipient[]>([
    HANNAH,
    { address: 'frame.supplier@example.test' },
    { address: 'jonas.brecht@example' },
    TEAM,
]);
const kindsRefusal = ref<string | null>(null);

const suggested = ref<Recipient[]>([MARA]);
const shown = ref<RecipientSuggestion[]>([]);
const loading = ref(false);
function search(term: string): void {
    const text = term.trim().toLowerCase();
    // No text asks for no rows, so the rows of the text that was there are dropped.
    if (text === '') shown.value = [];
    else
        shown.value = CONTACTS.filter((c) => `${c.name} ${c.address}`.toLowerCase().includes(text));
}

const CLIPBOARD =
    'Mara Linden <mara.linden@example.test>, t.oyelaran@example.test; Hannah Voss <hannah.voss@example>, "Brecht, Jonas" <jonas.brecht@example.test>; spokes@example.test';
const pasted = ref<Recipient[]>([]);
const pasteRefusal = ref<string | null>(null);

const groupTo = ref<Recipient[]>([MARA, TEAM, TOMAS]);
const groupCc = ref<Recipient[]>([HANNAH]);
const groupBcc = ref<Recipient[]>([]);
/** The workshop team's members, after a short wait, as a directory lookup might take. */
const MEMBERS: Record<string, Recipient[]> = {
    'team@example.test': [MARA, JONAS, PAVEL, { ...HANNAH }],
    'riders@example.test': [LONG, TOMAS],
};
const expandGroup = (group: Recipient) =>
    new Promise<Recipient[]>((done) =>
        setTimeout(() => done(MEMBERS[group.address.toLowerCase()] ?? []), 400),
    );

const resting = ref<Recipient[]>([MARA]);
const shut = ref<Recipient[]>([MARA, HANNAH]);
const readOnly = ref<Recipient[]>([MARA, TEAM]);
const required = ref<Recipient[]>([]);
const typed = ref<Recipient[]>([HANNAH]);
const typedRefusal = ref<string | null>(null);
const full = ref<Recipient[]>([MARA, HANNAH, TOMAS]);
const slow = ref<Recipient[]>([MARA]);
/** A check that takes a second and a half, as an address lookup might. */
const slowCommit = () => new Promise<void>((done) => setTimeout(done, 1500));

/**
 * The page's one open state: the suggestion list, opened by typing, with the pointer on its first
 * row, so the resting rows, a heading, the highlighted row and the foot line are on the page
 * together. The pointer rather than the keyboard, for the reason `pointerHighlight` gives.
 */
const FIELD = 'recipient-field-suggestions';

function input(): HTMLInputElement {
    const el = document.getElementById(FIELD) as HTMLInputElement | null;
    if (!el) throw new Error(`no recipient field with id "${FIELD}" on the page`);
    return el;
}

const openStates: OpenState[] = [
    {
        name: 'the suggestions open, a row highlighted',
        open: async () => {
            input().value = 'a';
            input().dispatchEvent(new Event('input', { bubbles: true }));
            search('a');
            await nextTick();
            const row = document.querySelector<HTMLElement>(
                '[data-slot="recipient-field-suggestion"]',
            );
            if (!row) throw new Error('the suggestions of the recipient field did not open');
            await pointerHighlight(row, 'data-active', 'the first suggestion');
        },
        close: async () => {
            input().dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            input().value = '';
            input().dispatchEvent(new Event('input', { bubbles: true }));
            await nextTick();
            if (document.querySelector('[data-slot="recipient-field-panel"]')) {
                throw new Error('the suggestions of the recipient field did not close');
            }
        },
    },
];
</script>

<template>
    <FamilyPage
        family="recipient-field"
        crumb="Controls · Recipient field"
        title="Recipient field"
        :open-states="openStates"
        lead="A field for a list of recipients: chips that show a display name and keep an
              address. The address is in each chip's name and in a tooltip; a chip is known,
              unknown, invalid or a group; suggestions come from the page while typing, and a
              pasted list becomes one chip per address."
    >
        <template #variants>
            <DemoBlock
                title="At rest, on the page"
                note="A known contact has its face; the third chip has no name, so it shows the
                      address, and it is not a contact. Point at a chip, or tab to its remove
                      button, for the address."
            >
                <div class="max-w-md">
                    <FormField v-slot="{ attrs }" label="To">
                        <RecipientField v-bind="attrs" v-model="atRest" :is-known="isKnown" />
                    </FormField>
                </div>
            </DemoBlock>

            <DemoBlock
                title="On a card, and many recipients"
                note="The box grows by one chip height per line; a long name is cut at 16rem and its
                      address stays whole in the name and the tooltip."
            >
                <div class="grid max-w-md gap-4">
                    <Card class="p-4">
                        <FormField v-slot="{ attrs }" label="To">
                            <RecipientField v-bind="attrs" v-model="onCard" :is-known="isKnown" />
                        </FormField>
                    </Card>
                    <FormField v-slot="{ attrs }" label="Notify on pick-up">
                        <RecipientField v-bind="attrs" v-model="many" :is-known="isKnown" />
                    </FormField>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Chip kinds"
                note="Known, unknown (dashed, the at glyph), invalid (outlined in the destructive
                      ink, the alert glyph, and the field's error) and a group with its count. Type
                      `hannah.voss@example.test` for the duplicate."
            >
                <div class="max-w-md">
                    <FormField v-slot="{ attrs }" label="To" :error="kindsRefusal ?? undefined">
                        <RecipientField
                            v-bind="attrs"
                            v-model="kinds"
                            :is-known="isKnown"
                            @refusal-change="kindsRefusal = $event"
                        />
                    </FormField>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Suggestions"
                note="Typing opens the list with nothing highlighted; people and groups under their
                      own headings. A new valid address with no match is offered as the last row."
            >
                <div class="grid max-w-md gap-3">
                    <FormField :id="FIELD" v-slot="{ attrs }" label="To">
                        <RecipientField
                            v-bind="attrs"
                            v-model="suggested"
                            :suggestions="shown"
                            :loading="loading"
                            :is-known="isKnown"
                            placeholder="Add recipients"
                            @search="search"
                        />
                    </FormField>
                    <label class="flex items-center gap-2 text-sm">
                        <input v-model="loading" type="checkbox" /> Loading
                    </label>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Pasting a list"
                :note="`Copy this and paste it into the field: ${CLIPBOARD}`"
            >
                <div class="max-w-md">
                    <FormField v-slot="{ attrs }" label="To" :error="pasteRefusal ?? undefined">
                        <RecipientField
                            v-bind="attrs"
                            v-model="pasted"
                            :is-known="isKnown"
                            :resolve="resolve"
                            @refusal-change="pasteRefusal = $event"
                        />
                    </FormField>
                </div>
            </DemoBlock>

            <DemoBlock
                title="To, Cc and Bcc"
                note="Drag a chip into another field, or press Alt+Arrow Up or Alt+Arrow Down on its
                      remove button. The chevron on the workshop team shows its members, and
                      Replace with members puts them in its place."
            >
                <RecipientFieldGroup class="grid max-w-md gap-3">
                    <FormField v-slot="{ attrs }" label="To">
                        <RecipientField
                            v-bind="attrs"
                            v-model="groupTo"
                            list-label="To"
                            :is-known="isKnown"
                            :expand-group="expandGroup"
                        />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="Cc">
                        <RecipientField
                            v-bind="attrs"
                            v-model="groupCc"
                            list-label="Cc"
                            :is-known="isKnown"
                            :expand-group="expandGroup"
                        />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="Bcc">
                        <RecipientField
                            v-bind="attrs"
                            v-model="groupBcc"
                            list-label="Bcc"
                            :is-known="isKnown"
                            :expand-group="expandGroup"
                        />
                    </FormField>
                </RecipientFieldGroup>
            </DemoBlock>

            <DemoBlock
                title="States"
                note="Resting, disabled, read only, at `max`, and waiting for a slow commit: add a
                      recipient to the last field and the spinner stays for a second and a half."
            >
                <div class="grid max-w-md gap-4">
                    <FormField
                        v-slot="{ attrs }"
                        label="To"
                        hint="Names or addresses, separated by commas."
                    >
                        <RecipientField v-bind="attrs" v-model="resting" />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="To" disabled>
                        <RecipientField v-bind="attrs" v-model="shut" />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="To">
                        <RecipientField v-bind="attrs" v-model="readOnly" readonly />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="Notify on pick-up">
                        <RecipientField v-bind="attrs" v-model="full" :max="3" />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="To">
                        <RecipientField v-bind="attrs" v-model="slow" :commit="slowCommit" />
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="In a form: required, and a refusal as the error"
                note="The first is required and left empty: the page's own error. In the second,
                      type `pavel.idris@` and Enter: the field reports the refusal and the page hands
                      it to the form field's error, so the box keeps its destructive edge under focus."
            >
                <div class="grid max-w-md gap-4">
                    <FormField
                        v-slot="{ attrs }"
                        label="To"
                        required
                        error="Add at least one recipient."
                    >
                        <RecipientField v-bind="attrs" v-model="required" />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="To" :error="typedRefusal ?? undefined">
                        <RecipientField
                            v-bind="attrs"
                            v-model="typed"
                            @refusal-change="typedRefusal = $event"
                        />
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;FormField v-slot="{ attrs }" label="To" :error="refusal ?? undefined"&gt;
    &lt;RecipientField
        v-bind="attrs"
        v-model="recipients"
        :suggestions="shown"
        :is-known="isKnown"
        @search="search"
        @refusal-change="refusal = $event"
    /&gt;
&lt;/FormField&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
