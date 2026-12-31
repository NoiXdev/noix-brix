<script setup lang="ts">
import {
    Button,
    Checkbox,
    FormField,
    Label,
    Select,
    SelectContent,
    SelectField,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
} from '@noix-dev/brix-vue';
import { nextTick, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { pointerHighlight } from '../lib/pointerHighlight';

const priority = ref('normal');
const mechanic = ref('');
const long = ref('');
const size = ref('default');
const chosenBike = ref('');
const ownScroll = ref('');
const keep = ref(true);
const frame = ref('');
const frameChecked = ref('');
const category = ref<string | null>(null);
const kind = ref<string | null>(null);
const jobKinds = [
    { value: 'service', label: 'Full service', group: 'Workshop' },
    { value: 'repair', label: 'Repair', group: 'Workshop' },
    { value: 'warranty', label: 'Warranty repair', group: 'Workshop' },
    { value: 'sale', label: 'Part sale', group: 'Shop' },
    { value: 'order', label: 'Part order', group: 'Shop' },
    { value: 'note', label: 'Counter note' },
];

const frameSizes = [
    { value: 's', label: 'Small' },
    { value: 'm', label: 'Medium' },
    { value: 'l', label: 'Large' },
    { value: 'xl', label: 'XL', disabled: true },
];
const partCategories = [
    { value: 'tyres', label: 'Tyres' },
    { value: 'brakes', label: 'Brakes' },
    { value: 'drivetrain', label: 'Drivetrain' },
];

const mechanics = ['Ines Carvalho', 'Tomas Weber', 'Priya Nair', 'Jonas Lindqvist'];
const parts = Array.from({ length: 30 }, (_, i) => `Spoke ${i + 1}`);

/**
 * What the page hands the contrast instrument on top of the resting page. Everything the
 * dropdown draws — the items, the tick on the chosen one, the group labels and the separator —
 * is reka's portaled content: it is not in the DOM until the list opens, and it lands on
 * `document.body` rather than inside the page, so these two states are the only way the
 * measurement sees it at all.
 *
 * Driven through `v-model:open` rather than by clicking the trigger, because reka owns the
 * open state and a controlled flag is the one way to put it where we want it and take it back.
 *
 * **And the pointer goes onto one row**, which is the part that was missing. Opening the list
 * draws resting rows and nothing else, so `SelectItem`'s highlighted surface — the wash, the
 * inset ring and `--accent-foreground` on it — was never on the page while the walk ran, and
 * two clean panels here were evidence about the resting rows alone. `pointerHighlight` drives
 * it and **throws** when the attribute does not appear, which is the only honest answer on
 * this family: reka reads `SelectItem`'s highlight from `isFocused`, so it needs a real
 * `focus` event and therefore a document that has focus. A walk taken in an unfocused pane
 * now says "Not measured" where it used to report the page clean.
 *
 * The open flag itself cannot throw, because there is nothing to look up: it either mounts
 * reka's portal or it does not, and the walk's own "opened nothing" refusal is what says so.
 */
const plainOpen = ref(false);
const groupedOpen = ref(false);

/**
 * Why this family, alone of the five, can still fail with the pointer on the row: reka reads
 * `SelectItem`'s highlight from `isFocused`, so it needs a real `focus` event and therefore a
 * document that has focus. A menu row does not, which is why only this caller passes it.
 */
const FOCUS_NOTE =
    'reka takes this one from a real focus event, so a document without focus cannot show it';

function row(id: string): HTMLElement {
    const el = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    if (!el) throw new Error(`no option row with data-testid "${id}" on the page after open`);

    return el;
}

const openStates: OpenState[] = [
    {
        name: 'the list open, one row highlighted',
        open: async () => {
            plainOpen.value = true;
            await nextTick();
            await pointerHighlight(
                row('select-measured-item'),
                'data-highlighted',
                'the option row "Normal"',
                FOCUS_NOTE,
            );
        },
        close: async () => {
            plainOpen.value = false;
            await nextTick();
        },
    },
    {
        name: 'the grouped list open, one row highlighted',
        open: async () => {
            groupedOpen.value = true;
            await nextTick();
            await pointerHighlight(
                row('select-measured-group-item'),
                'data-highlighted',
                'the grouped option row "Ines Carvalho"',
                FOCUS_NOTE,
            );
        },
        close: async () => {
            groupedOpen.value = false;
            await nextTick();
        },
    },
];
</script>

<template>
    <FamilyPage
        family="select"
        crumb="Controls · Select"
        title="Select"
        :open-states="openStates"
        lead="Pick one option from a list that opens under the field. The list is a real listbox:
              Enter or the arrow keys open it, the arrows and the first letter of an option move
              through it, Enter chooses and Escape closes. The arrow at the end of the field and
              the tick beside the chosen option are drawn by the package and can be replaced."
    >
        <template #variants>
            <DemoBlock
                title="A plain list, and one with groups"
                note="The first select starts on a value; the second starts empty and shows its
                      placeholder. Groups carry a small label and are divided by a separator."
            >
                <div class="flex flex-wrap items-start gap-4">
                    <!-- These two carry the page's open states, so the contrast instrument can
                         put their lists on the page and read them. -->
                    <Select v-model="priority" v-model:open="plainOpen">
                        <SelectTrigger class="w-48" aria-label="Priority">
                            <SelectValue placeholder="Priority" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="low">Low</SelectItem>
                            <!-- The row the open state puts the pointer on, so the highlighted
                                 item is measured and not only the resting rows. -->
                            <SelectItem value="normal" data-testid="select-measured-item"
                                >Normal</SelectItem
                            >
                            <SelectItem value="urgent">Urgent</SelectItem>
                        </SelectContent>
                    </Select>
                    <Select v-model="mechanic" v-model:open="groupedOpen">
                        <SelectTrigger class="w-56" aria-label="Mechanic">
                            <SelectValue placeholder="Assign a mechanic" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectLabel>On the bench today</SelectLabel>
                                <SelectItem value="ines" data-testid="select-measured-group-item"
                                    >Ines Carvalho</SelectItem
                                >
                                <SelectItem value="tomas">Tomas Weber</SelectItem>
                            </SelectGroup>
                            <SelectSeparator />
                            <SelectGroup>
                                <SelectLabel>Off today</SelectLabel>
                                <SelectItem value="priya">Priya Nair</SelectItem>
                                <SelectItem value="jonas">Jonas Lindqvist</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Two heights"
                note="`default` is the compact field of a dense screen; `sm` is for a toolbar."
            >
                <div class="flex items-center gap-4">
                    <Select v-model="size">
                        <SelectTrigger class="w-40" aria-label="Default height">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="default">Default</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                    </Select>
                    <Select v-model="size">
                        <SelectTrigger size="sm" class="w-40" aria-label="Small height">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="default">Default</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </DemoBlock>
            <DemoBlock
                title="One tag"
                note="`SelectField` draws the same select from an options array, at full width. XL is
                      out of stock and cannot be chosen. The second field is invalid."
            >
                <div class="grid max-w-xs gap-4">
                    <FormField label="Frame size">
                        <template #default="{ id, describedBy }">
                            <SelectField
                                :id="id"
                                v-model="frame"
                                :aria-describedby="describedBy"
                                :options="frameSizes"
                            />
                        </template>
                        <template #note>
                            <span class="text-muted-foreground text-xs"
                                >Measured from the seat tube.</span
                            >
                        </template>
                    </FormField>
                    <FormField label="Frame size, checked" error="Choose a frame size.">
                        <template #default="{ id, describedBy }">
                            <SelectField
                                :id="id"
                                v-model="frameChecked"
                                :aria-describedby="describedBy"
                                aria-invalid="true"
                                :options="frameSizes"
                            />
                        </template>
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="An empty entry"
                note="`emptyLabel` puts a leading entry in the list that stands for no value: choosing
                      All gives `null`, and the trigger shows All while nothing is chosen."
            >
                <div class="grid max-w-xs gap-4">
                    <FormField label="Category">
                        <template #default="{ id, describedBy }">
                            <SelectField
                                :id="id"
                                v-model="category"
                                :aria-describedby="describedBy"
                                empty-label="All"
                                :options="partCategories"
                            />
                        </template>
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Groups"
                note="An option's `group` puts it under a heading. Counter note belongs to no group and
                      is drawn where it first stands."
            >
                <div class="grid max-w-xs gap-4">
                    <FormField label="Kind of job">
                        <template #default="{ id, describedBy }">
                            <SelectField
                                :id="id"
                                v-model="kind"
                                :aria-describedby="describedBy"
                                empty-label="All"
                                :options="jobKinds"
                            />
                        </template>
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Focus, open, disabled and invalid"
                note="Tab to the first field for the ring: `--ring` is the same colour as
                      `--primary` in most themes, so it stands 2px off the edge on a gap of
                      `--background`. The resting edge is `--muted-foreground`; `--input` is too
                      faint against the page to be the only boundary a control has. Press Enter
                      or the down arrow to open it."
            >
                <div class="flex flex-wrap items-start gap-4">
                    <Select v-model="priority">
                        <SelectTrigger class="w-48" aria-label="Focus me with the Tab key">
                            <SelectValue placeholder="Priority" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="low">Low</SelectItem>
                            <SelectItem value="normal">Normal</SelectItem>
                            <SelectItem value="urgent">Urgent</SelectItem>
                        </SelectContent>
                    </Select>
                    <Select disabled model-value="normal">
                        <SelectTrigger class="w-48" aria-label="Disabled">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="normal">Normal</SelectItem>
                        </SelectContent>
                    </Select>
                    <Select>
                        <SelectTrigger class="w-48" aria-label="Invalid" aria-invalid="true">
                            <SelectValue placeholder="Pick a priority" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="normal">Normal</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </DemoBlock>
            <DemoBlock
                title="A long list scrolls"
                note="Thirty options do not fit under the field. The list keeps to the room the
                      window has, and a chevron appears at its top or bottom edge while there is
                      more to scroll to."
            >
                <Select v-model="long">
                    <SelectTrigger class="w-48" aria-label="Spoke">
                        <SelectValue placeholder="Choose a spoke" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem v-for="part in parts" :key="part" :value="part">
                            {{ part }}
                        </SelectItem>
                    </SelectContent>
                </Select>
            </DemoBlock>
            <DemoBlock
                title="Your own scroll arrows"
                note="Through `SelectContent` the two scroll arrows are the `scroll-up-icon` and
                      `scroll-down-icon` slots. Open the list and press End to see the up arrow,
                      or open it and look at the bottom edge for the down one."
            >
                <Select v-model="ownScroll">
                    <SelectTrigger class="w-48" aria-label="Spoke with its own scroll arrows">
                        <SelectValue placeholder="Choose a spoke" />
                    </SelectTrigger>
                    <SelectContent>
                        <template #scroll-up-icon>
                            <span aria-hidden="true">▲ more above</span>
                        </template>
                        <template #scroll-down-icon>
                            <span aria-hidden="true">▼ more below</span>
                        </template>
                        <SelectItem v-for="part in parts" :key="part" :value="part">
                            {{ part }}
                        </SelectItem>
                    </SelectContent>
                </Select>
            </DemoBlock>
            <DemoBlock
                title="Your own arrow and tick"
                note="The trigger's arrow is the `icon` slot and the tick on the chosen option is
                      `indicator-icon`. A slot replaces the glyph; it does not add a second one."
            >
                <Select v-model="chosenBike">
                    <SelectTrigger class="w-56" aria-label="Bike">
                        <SelectValue placeholder="Choose a bike" />
                        <template #icon>
                            <span aria-hidden="true">▾</span>
                        </template>
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="cargo">
                            Cargo bike
                            <template #indicator-icon>
                                <span aria-hidden="true">●</span>
                            </template>
                        </SelectItem>
                        <SelectItem value="road">
                            Road bike
                            <template #indicator-icon>
                                <span aria-hidden="true">●</span>
                            </template>
                        </SelectItem>
                    </SelectContent>
                </Select>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A select among its neighbours"
                note="The field hands the select its id, so a click on the label focuses it and a
                      screen reader reads the pair as one."
            >
                <div class="grid max-w-xl gap-3">
                    <FormField v-slot="{ id, describedBy }" label="Assigned mechanic">
                        <Select v-model="mechanic">
                            <SelectTrigger :id="id" :aria-describedby="describedBy" class="w-full">
                                <SelectValue placeholder="Choose a mechanic" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem v-for="name in mechanics" :key="name" :value="name">
                                    {{ name }}
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    </FormField>
                    <Label>
                        <Checkbox v-model="keep" />
                        Keep the old parts for the customer
                    </Label>
                    <div class="flex items-center gap-2">
                        <Button>Save</Button>
                        <Button variant="outline">Cancel</Button>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;Select v-model="priority"&gt;
    &lt;SelectTrigger&gt;&lt;SelectValue placeholder="Priority" /&gt;&lt;/SelectTrigger&gt;
    &lt;SelectContent&gt;
        &lt;SelectItem value="low"&gt;Low&lt;/SelectItem&gt;
    &lt;/SelectContent&gt;
&lt;/Select&gt;

Four glyphs are slots: `icon` on SelectTrigger, `indicator-icon` on SelectItem, and
`scroll-up-icon` and `scroll-down-icon` on SelectContent.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
