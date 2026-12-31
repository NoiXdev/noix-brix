<script setup lang="ts">
import {
    Button,
    DEFAULT_DIALOG_EDGE,
    DEFAULT_DIALOG_SIZE,
    Dialog,
    DIALOG_EDGES,
    DIALOG_SIZES,
    DialogSurface,
    edgeTakesWidth,
    FormField,
    Input,
    RadioGroup,
    Textarea,
    type DialogEdge,
    type DialogSize,
    type RadioOption,
} from '@noix-dev/brix-vue';
import { nextTick, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import SwitchStrip from '../components/SwitchStrip.vue';
import { repairJobs } from '../fixtures/workshop';
import type { OpenState } from '../lib/measureContrast';

const headline = repairJobs[0];

const plain = ref(false);
const described = ref(false);
const persistent = ref(false);
const custom = ref(false);
const scrapping = ref(false);
const keepIt = ref<InstanceType<typeof Button> | null>(null);
const long = ref(false);
const outer = ref(false);
const inner = ref(false);
const editing = ref(false);
const bare = ref(false);
const sized = ref(false);
const size = ref<DialogSize>(DEFAULT_DIALOG_SIZE);
const sizeSteps = (Object.keys(DIALOG_SIZES) as DialogSize[]).map((step) => ({
    id: step,
    label: step,
}));

function openAt(step: DialogSize): void {
    size.value = step;
    sized.value = true;
}

/**
 * One dialog, drawn in whichever of five positions the reader picks. `undefined` is the centred
 * dialog and is not the same as `'end'`: the surface only reads an edge when it is given one.
 */
type Position = 'centred' | DialogEdge;
// Keyed by the position type, so a sixth edge in `DIALOG_EDGES` is a compile error here until it
// has a label, and the opener row reads the package's own list rather than a copy of it.
const POSITION_LABELS: Record<Position, string> = {
    centred: 'Centred',
    end: 'Slide-over',
    start: 'Leading edge',
    top: 'Top',
    bottom: 'Bottom',
};
const positions: { id: Position; label: string }[] = [
    'centred' as Position,
    DEFAULT_DIALOG_EDGE,
    ...(Object.keys(DIALOG_EDGES) as DialogEdge[]).filter((e) => e !== DEFAULT_DIALOG_EDGE),
].map((id) => ({ id, label: POSITION_LABELS[id] }));
const slid = ref(false);
const position = ref<Position>(DEFAULT_DIALOG_EDGE);
const edgeOf = (at: Position): DialogEdge | undefined => (at === 'centred' ? undefined : at);

// A top or bottom sheet is full width and takes no size step; passing one warns in development.
const widthStep = (at: Position): DialogSize | undefined => {
    const edge = edgeOf(at);
    return edge === undefined || edgeTakesWidth(edge) ? 'sm' : undefined;
};

function openAtPosition(at: Position): void {
    position.value = at;
    slid.value = true;
}
// The two phone forms. "New job" fills a phone below `sm` and starts the caret in its first field;
// "Move job" is a bottom sheet at every width. Narrow the window under 640px to see the first.
const booking = ref(false);
const moving = ref(false);
const customer = ref('Mara Linden');
const bike = ref('City bike, 2019');
const work = ref('Brake service, front and rear. Check the chain.');
const collectBy = ref('Fri 12 Dec 2026');
const bench = ref('bench-1');
const benches: RadioOption[] = [
    { value: 'bench-1', label: 'Bench 1', description: 'Pavel Idris' },
    { value: 'bench-2', label: 'Bench 2', description: 'Hannah Voss' },
    { value: 'shelf', label: 'Waiting shelf', description: 'No mechanic' },
];

const note = ref('Replace the rear brake pads and true the wheel.');
const tag = ref('W-1042');

const lines = Array.from(
    { length: 24 },
    (_, i) => `Checklist step ${i + 1}: log it in the job book.`,
);

/**
 * What the page hands the contrast instrument on top of the resting page. A dialog draws
 * nothing until it is open, and reka teleports it to `document.body`, so without this state the
 * panel — which is `--popover`, a different ground from the page, and in dark a lighter one —
 * would be measured as a page with no dialog on it.
 *
 * The first state opens the first dialog of "Variants" through its flag. That one has a title, a
 * description, body text in the ink roles and a footer with two buttons, which is everything
 * the family draws. The second opens the bare surface, which is the same panel with no padding
 * and no chrome: its one line of text is measured on the panel and nothing else.
 *
 * `surface()` throws, naming what it looked for, when the content is not on the page after the
 * open. A state that quietly does nothing is measured as a clean surface under its own name,
 * which is worse than no answer; the walk prints a throw as "Not measured".
 */
const MEASURED = 'dialog-measured';
const MEASURED_SURFACE = 'dialog-surface-measured';
const MEASURED_SIZE = 'dialog-size-measured';
const MEASURED_EDGE = 'dialog-edge-measured';

const find = (id: string = MEASURED): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

/** Reka mounts its content through a Presence on the next tick or two; wait for it, briefly. */
async function until(present: boolean, id: string = MEASURED): Promise<void> {
    await nextTick();
    for (let tries = 0; tries < 20 && (find(id) !== null) !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

const openStates: OpenState[] = [
    {
        name: 'the dialog open',
        open: async () => {
            plain.value = true;
            await until(true);
            if (find() === null) {
                throw new Error(`no dialog with data-testid "${MEASURED}" on the page after open`);
            }
        },
        close: async () => {
            plain.value = false;
            await until(false);
        },
    },
    {
        name: 'the full step open',
        open: async () => {
            openAt('full');
            await until(true, MEASURED_SIZE);
            if (find(MEASURED_SIZE) === null) {
                throw new Error(
                    `no dialog with data-testid "${MEASURED_SIZE}" on the page after open`,
                );
            }
        },
        close: async () => {
            sized.value = false;
            await until(false, MEASURED_SIZE);
        },
    },
    {
        // The trailing-edge panel. It mounts off-screen inside `@starting-style` and slides in,
        // and an off-screen element does not tick its transition, so a reading taken in the frame
        // it opens could be of the pre-state. The walk reads computed colour only, never a
        // rectangle, and waits out running transitions itself (`stillSettling`), so the poll for
        // presence is all this state owes it.
        name: 'the slide-over open',
        open: async () => {
            openAtPosition('end');
            await until(true, MEASURED_EDGE);
            if (find(MEASURED_EDGE) === null) {
                throw new Error(
                    `no dialog with data-testid "${MEASURED_EDGE}" on the page after open`,
                );
            }
        },
        close: async () => {
            slid.value = false;
            await until(false, MEASURED_EDGE);
        },
    },
    {
        name: 'the bare surface open',
        open: async () => {
            bare.value = true;
            await until(true, MEASURED_SURFACE);
            if (find(MEASURED_SURFACE) === null) {
                throw new Error(
                    `no surface with data-testid "${MEASURED_SURFACE}" on the page after open`,
                );
            }
        },
        close: async () => {
            bare.value = false;
            await until(false, MEASURED_SURFACE);
        },
    },
];
</script>

<template>
    <FamilyPage
        family="dialog"
        crumb="Structure & overlays · Dialog"
        title="Dialog"
        :open-states="openStates"
        lead="A modal panel over a dimmed page: a title, a body that scrolls, an optional footer row
              and a close button. It is controlled: you hold a flag and it says when to clear it.
              Escape and a press outside close it, focus is kept inside while it is open and goes
              back to what held it when it closes. The cross is drawn by the package and can be
              replaced."
    >
        <template #variants>
            <DemoBlock
                title="A plain dialog, and one with a description"
                note="The panel is `--popover`, the colour of anything that floats over the page, and
                      the page behind it is dimmed by a black scrim. The description is read out by a
                      screen reader and not shown; the body and the footer are yours."
            >
                <div class="flex flex-wrap gap-3">
                    <Button @click="plain = true">Open the job summary</Button>
                    <Button variant="outline" @click="described = true">
                        Open one with a description
                    </Button>
                </div>

                <Dialog
                    v-model:open="plain"
                    :data-testid="MEASURED"
                    title="Job summary"
                    description="The summary of job W-1042, for the customer's file."
                >
                    <div class="grid gap-2 text-sm">
                        <p>{{ headline?.service }} · {{ headline?.bike }}</p>
                        <p class="text-muted-foreground">{{ headline?.note }}</p>
                    </div>
                    <template #footer>
                        <Button variant="outline" @click="plain = false">Cancel</Button>
                        <Button @click="plain = false">Save</Button>
                    </template>
                </Dialog>

                <Dialog v-model:open="described" title="No footer, a description">
                    <p class="text-sm">
                        A dialog with no footer slot draws no footer row and no rule above it.
                    </p>
                    <template #description>Read out by a screen reader, never drawn.</template>
                </Dialog>
            </DemoBlock>

            <DemoBlock
                title="Sizes"
                note="Six named widths, `size` on the dialog. `lg` is the default, the width a dialog
                      has always had; `md` is the confirm dialog's, `wide` is 896px between `lg`
                      and `xl`, and `xl` the crop dialog's. The
                      panel is never wider than 95% of the viewport. Below a viewport of 640px the
                      `full` step is the tighter bound and keeps a 16px gutter each side; above it
                      the 95% bound governs and `full` adds nothing. A `class` of your own still
                      wins over the step."
            >
                <SwitchStrip
                    name="dialog-size-open"
                    label="Open at a size"
                    :options="sizeSteps"
                    action
                    @pick="openAt($event as DialogSize)"
                />

                <Dialog
                    v-model:open="sized"
                    :data-testid="MEASURED_SIZE"
                    :size="size"
                    :title="`The ${size} step`"
                    :description="`A dialog at the ${size} step, ${DIALOG_SIZES[size]}.`"
                >
                    <p class="text-sm">
                        This panel is drawn with <code>{{ DIALOG_SIZES[size] }}</code>.
                    </p>
                </Dialog>
            </DemoBlock>

            <DemoBlock
                title="On a phone"
                note='Two opt-in forms. `fullscreen-below="sm"` fills the screen below 640px: edge to
                      edge, `100dvh`, no radius, the body scrolling between the header and the
                      footer, and the footer clear of the home indicator; above it the centred card,
                      unchanged. `sheet` draws a bottom sheet with a handle, an 18px top radius and a
                      cap of `85dvh`; the handle is decoration, and the cross, Escape and the scrim
                      close it. `initial-focus="first-field"` starts the caret in Customer.'
            >
                <div class="flex flex-wrap gap-3">
                    <Button @click="booking = true">New job</Button>
                    <Button variant="outline" @click="moving = true">Move job #1042</Button>
                </div>

                <Dialog
                    v-model:open="booking"
                    title="New job"
                    fullscreen-below="sm"
                    initial-focus="first-field"
                >
                    <div class="grid gap-3.5">
                        <FormField v-slot="{ id }" label="Customer">
                            <Input :id="id" v-model="customer" />
                        </FormField>
                        <FormField v-slot="{ id }" label="Bike">
                            <Input :id="id" v-model="bike" />
                        </FormField>
                        <FormField v-slot="{ id }" label="Work">
                            <Textarea :id="id" v-model="work" />
                        </FormField>
                        <FormField v-slot="{ id }" label="Collect by">
                            <Input :id="id" v-model="collectBy" />
                        </FormField>
                    </div>
                    <template #footer>
                        <Button variant="outline" @click="booking = false">Cancel</Button>
                        <Button @click="booking = false">Book in</Button>
                    </template>
                </Dialog>

                <Dialog v-model:open="moving" title="Move job #1042" sheet>
                    <RadioGroup v-model="bench" group-label="Bench" :options="benches" />
                    <template #footer>
                        <Button variant="outline" @click="moving = false">Cancel</Button>
                        <Button @click="moving = false">Move</Button>
                    </template>
                </Dialog>
            </DemoBlock>

            <DemoBlock
                title="From an edge"
                note='The same dialog, in five positions: `edge` is the one prop that moves it. Centred
                      is what you get with no `edge`; a slide-over is `edge="end"`, the trailing
                      edge, and it mirrors under right-to-left. `start` and `end` follow the reading
                      direction, `top` and `bottom` do not. A size step sets a side panel&apos;s width and
                      a top or bottom panel ignores it: that one is full width and as tall as its
                      content. Only the opening moves, and it moves by translation alone. The
                      switch inside the panel changes position without closing it.'
            >
                <SwitchStrip
                    name="dialog-edge-open"
                    label="Open at a position"
                    :options="positions"
                    action
                    @pick="openAtPosition($event as Position)"
                />

                <Dialog
                    v-model:open="slid"
                    :data-testid="MEASURED_EDGE"
                    :edge="edgeOf(position)"
                    :size="widthStep(position)"
                    title="Job note"
                    description="The same dialog, whichever position it is drawn in."
                >
                    <div class="grid gap-3 text-sm">
                        <SwitchStrip
                            name="dialog-edge-switch"
                            label="Position"
                            :options="positions"
                            :model-value="position"
                            @update:model-value="position = $event as Position"
                        />
                        <p v-for="line in lines" :key="line" class="py-1">{{ line }}</p>
                    </div>
                    <template #footer>
                        <Button variant="outline" @click="slid = false">Cancel</Button>
                        <Button @click="slid = false">Save</Button>
                    </template>
                </Dialog>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Persistent, scrolling, and with its own cross"
                note="A persistent dialog ignores Escape and a press outside, so a half-filled form
                      cannot be lost to a slip; the cross still closes it. A long body scrolls
                      inside the panel and the title and footer stay put — and because a scrolling
                      box clips in both axes, the body pays the focus ring's 4px, which the field
                      at the top of that one is there to show. The third replaces the cross through
                      the `close-icon` slot. The fourth starts the focus on
                      Keep it (`initial-focus` names the button by its template ref), so Enter
                      scraps nothing."
            >
                <div class="flex flex-wrap gap-3">
                    <Button variant="outline" @click="persistent = true">Persistent</Button>
                    <Button variant="outline" @click="long = true">A long body</Button>
                    <Button variant="outline" @click="custom = true">Its own cross</Button>
                    <Button variant="outline" @click="scrapping = true">Scrap a wheel</Button>
                </div>

                <Dialog v-model:open="persistent" title="Unsaved changes" persistent>
                    <p class="text-sm">
                        Escape and a press outside do nothing here. Use the cross or the button.
                    </p>
                    <template #footer>
                        <Button @click="persistent = false">Keep editing</Button>
                    </template>
                </Dialog>

                <Dialog v-model:open="long" title="The job book">
                    <!-- A field at the very top of the scrolling body, which is where the focus
                         ring meets the clip: the body scrolls, so it clips in both axes, and this
                         field's ring has nothing above it to be drawn in unless the body pays the
                         4px. The field is first on purpose — further down the ring is reachable
                         by scrolling, and a check at a size where the condition cannot occur is
                         not a check. -->
                    <FormField v-slot="{ id }" label="Job tag">
                        <Input :id="id" v-model="tag" data-testid="dialog-scroll-field" />
                    </FormField>
                    <p v-for="line in lines" :key="line" class="py-1 text-sm">{{ line }}</p>
                    <template #footer>
                        <Button @click="long = false">Done</Button>
                    </template>
                </Dialog>

                <Dialog v-model:open="custom" title="A different glyph">
                    <p class="text-sm">The close button holds whatever the slot gives it.</p>
                    <template #close-icon>
                        <span aria-hidden="true">✕</span>
                    </template>
                </Dialog>

                <Dialog v-model:open="scrapping" title="Scrap the wheel?" :initial-focus="keepIt">
                    <p class="text-sm">The rear wheel of job #1042 leaves the shelf for good.</p>
                    <template #footer>
                        <Button ref="keepIt" variant="outline" @click="scrapping = false"
                            >Keep it</Button
                        >
                        <Button variant="destructive" @click="scrapping = false">Scrap</Button>
                    </template>
                </Dialog>
            </DemoBlock>

            <DemoBlock
                title="One dialog on top of another"
                note="Open the outer one, then the inner one from inside it. Escape closes the inner
                      one only, and focus goes back to the button that opened it; a second Escape
                      closes the outer one."
            >
                <Button variant="outline" @click="outer = true">Open the outer dialog</Button>
                <Dialog v-model:open="outer" title="Outer dialog">
                    <p class="mb-3 text-sm">Open another one from here.</p>
                    <Button variant="outline" @click="inner = true">Open the inner dialog</Button>
                    <Dialog v-model:open="inner" title="Inner dialog">
                        <p class="text-sm">Escape closes this one and leaves the outer open.</p>
                    </Dialog>
                </Dialog>
            </DemoBlock>

            <DemoBlock
                title="The bare surface"
                note="The panel and the scrim with nothing on them: no padding, no heading, no close
                      button. `Dialog` is this plus its chrome. Whatever is mounted inside draws its
                      own edge, and names the surface through `label` when it has no heading."
            >
                <Button variant="outline" @click="bare = true">Open the bare surface</Button>
                <DialogSurface
                    v-model:open="bare"
                    :data-testid="MEASURED_SURFACE"
                    label="A bare surface"
                    :described="false"
                    size="sm"
                >
                    <div class="flex items-center justify-between gap-3 p-3 text-sm">
                        <p>Nothing here but what the page drew.</p>
                        <Button size="sm" variant="outline" @click="bare = false">Close</Button>
                    </div>
                </DialogSurface>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A form inside a dialog"
                note="The usual job: edit one record without leaving the list. Fields sit on the
                      panel, whose colour is `--popover`; the footer holds the pair of buttons."
            >
                <Button variant="outline" @click="editing = true">Edit the note</Button>
                <Dialog v-model:open="editing" title="Edit the job note">
                    <FormField v-slot="{ id }" label="Note">
                        <Input :id="id" v-model="note" />
                    </FormField>
                    <template #footer>
                        <Button variant="outline" @click="editing = false">Cancel</Button>
                        <Button @click="editing = false">Save</Button>
                    </template>
                </Dialog>
            </DemoBlock>
        </template>

        <template #usage>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;Dialog v-model:open="open" title="Job summary"&gt;
  &lt;p&gt;Body&lt;/p&gt;
  &lt;template #footer&gt;&lt;Button @click="open = false"&gt;Done&lt;/Button&gt;&lt;/template&gt;
&lt;/Dialog&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
