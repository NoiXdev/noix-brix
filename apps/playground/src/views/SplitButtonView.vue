<script setup lang="ts">
import {
    Card,
    CardContent,
    FormField,
    Input,
    SplitButton,
    type SplitButtonItem,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { repairJobs } from '../fixtures/workshop';
import type { OpenState } from '../lib/measureContrast';
import { pointerHighlight } from '../lib/pointerHighlight';

const headline = repairJobs[0];

const primary: SplitButtonItem = { value: 'save', label: 'Save' };
// The first two carry a hint and the third none, so the page shows a row with its quiet text
// at rest and a row without any; the first is the one the keyboard lands on when it opens.
const items: SplitButtonItem[] = [
    { value: 'show', label: 'Save and view', hint: 'Job page' },
    { value: 'edit', label: 'Save and keep editing', hint: 'Stay here' },
    { value: 'new', label: 'Save and add another' },
];
const longItems: SplitButtonItem[] = [
    {
        value: 'archive',
        label: 'Save, archive the previous revision and notify the workshop',
        hint: 'Takes a moment',
    },
    { value: 'draft', label: 'Save as a draft' },
];

const chosen = ref('nothing yet');

/** The busy demo: the main part runs a pretend request for two seconds after a press. */
const closing: SplitButtonItem = { value: 'close', label: 'Save and close' };
const busy = ref(false);
function startBusy(): void {
    busy.value = true;
    setTimeout(() => (busy.value = false), 2000);
}
const note = ref(headline?.note ?? '');

/**
 * What the page hands the contrast instrument on top of the resting page. The menu draws
 * nothing until it is open, and reka portals it to `document.body`, so without this state the
 * panel — which is `--popover`, a different ground from the page and in dark a lighter one —
 * would be measured as a page with no menu on it.
 *
 * The state opens the first split button of "Variants" the way a keyboard does: ArrowDown on
 * the arrow. It is a key rather than a click because reka opens a pointer on `pointerdown` and
 * a keyboard on `keydown`, and a key is the same event in a browser and in jsdom.
 *
 * **The highlight is then put on the first row by pointer, and insisted on.** The key open
 * focuses that row, which was meant to carry the highlighted surface (the wash, the inset ring
 * and the hint's switched ink) into the reading — but in a pane `document.hasFocus()` is false,
 * so the `focus()` reka performs raises no event and `data-highlighted` never appeared. This
 * page reported clean without that surface in it. `pointerHighlight` sets reka's
 * `highlightedElement` directly, which needs no focus at all, and it also reads the **hover**
 * highlight a focus-driven open never reaches; it throws if the attribute is still absent.
 *
 * Both lookups happen when the state is **driven**, not when it is declared: the first walk
 * runs inside `onMounted`, before anything here is captured. `surface()` throws, naming what
 * it looked for, when the menu is not on the page after the open: a state that quietly does
 * nothing is measured as a clean surface under its own name, and the walk prints a throw as
 * "Not measured".
 */
const MEASURED = 'split-measured';
const surfaceId = `${MEASURED}-item-show`;

const trigger = (): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${MEASURED}-menu"]`);
const surface = (): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${surfaceId}"]`);

/** Reka mounts its content through a Presence on the next tick or two; wait for it, briefly. */
async function until(present: boolean): Promise<void> {
    for (let tries = 0; tries < 30 && (surface() !== null) !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

const openStates: OpenState[] = [
    {
        name: 'the menu open, the first row highlighted',
        open: async () => {
            const arrow = trigger();
            if (arrow === null) {
                throw new Error(`no trigger with data-testid "${MEASURED}-menu" on the page`);
            }
            arrow.focus({ preventScroll: true });
            arrow.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
            );
            await until(true);
            const row = surface();
            if (row === null) {
                throw new Error(
                    `no menu row with data-testid "${surfaceId}" on the page after open`,
                );
            }
            await pointerHighlight(row, 'data-highlighted', `the menu row "${surfaceId}"`);
        },
        close: async () => {
            const row = surface();
            if (row === null) {
                return;
            }
            row.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            await until(false);
        },
    },
];
</script>

<template>
    <FamilyPage
        family="split-button"
        crumb="Structure & overlays · Split button"
        title="Split button"
        :open-states="openStates"
        lead="A filled primary button with an arrow joined to it. The main part does the usual
              thing; the arrow opens a menu of the alternatives. It only reports what was chosen,
              and what each choice does is yours. From the keyboard the arrow opens the menu with
              the first row focused, the up and down keys stop at the ends, Enter chooses and
              Escape closes it and returns to the arrow."
    >
        <template #variants>
            <DemoBlock
                title="The main part, the arrow and the menu"
                note="Open the menu with a click, or focus the arrow and press the down key. The panel
                      is `--popover`, a row carries a quiet hint at its right, and the row under
                      focus takes a wash and an inset ring. The last thing chosen is shown below."
            >
                <div class="flex flex-wrap items-center gap-4">
                    <SplitButton
                        :primary="primary"
                        :items="items"
                        :testid="MEASURED"
                        @select="chosen = $event"
                    />
                    <p class="text-muted-foreground text-sm">
                        Chosen: <b class="text-foreground">{{ chosen }}</b>
                    </p>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Disabled, no alternatives, and its own arrow"
                note="Disabled fades both parts to half and neither opens anything. With no items it is
                      one plain button with both corners rounded. The third replaces the chevron
                      through the `trigger-icon` slot."
            >
                <div class="flex flex-wrap items-center gap-4">
                    <SplitButton :primary="primary" :items="items" testid="split-off" disabled />
                    <SplitButton :primary="primary" :items="[]" testid="split-plain" />
                    <SplitButton :primary="primary" :items="items" testid="split-own">
                        <template #trigger-icon>
                            <span aria-hidden="true">+</span>
                        </template>
                    </SplitButton>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Busy"
                note="`loading` busies the main part as a busy `Button`: a leading spinner, presses
                      ignored, focus and full strength kept. The arrow fades and opens nothing,
                      because its menu would offer the same request again. Press the main part: it
                      is busy for two seconds."
            >
                <SplitButton
                    :primary="closing"
                    :items="items"
                    testid="split-busy"
                    :loading="busy"
                    @select="startBusy"
                />
            </DemoBlock>

            <DemoBlock
                title="A long entry, and inside a card that clips"
                note="A long label does not wrap: the panel grows to hold it. A card clips what
                      overflows it, and the menu is not clipped, because it is drawn on the page and
                      not inside the card. The button sits at the card's right edge, so the panel
                      opens leftwards from the arrow."
            >
                <div class="flex flex-wrap items-start gap-4">
                    <SplitButton :primary="primary" :items="longItems" testid="split-long" />
                    <Card class="w-72">
                        <CardContent class="flex justify-end">
                            <SplitButton :primary="primary" :items="items" testid="split-card" />
                        </CardContent>
                    </Card>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="As a form's submit"
                note="The usual job: one save that can also say where to go next. The fields and the
                      button sit on the page."
            >
                <form class="grid max-w-md gap-3" @submit.prevent>
                    <FormField v-slot="{ id }" label="Pick-up note">
                        <Input :id="id" v-model="note" />
                    </FormField>
                    <div>
                        <SplitButton
                            :primary="primary"
                            :items="items"
                            testid="split-form"
                            @select="chosen = $event"
                        />
                    </div>
                </form>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;SplitButton
  :primary="{ value: 'save', label: 'Save' }"
  :items="[{ value: 'show', label: 'Save and view', hint: 'Job page' }]"
  testid="save"
  @select="onSelect"
/&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
