<script setup lang="ts">
import { Button, FormField, Input, PopoverPanel } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import PortalBench from '../components/PortalBench.vue';
import TurnedKiosk from '../components/TurnedKiosk.vue';
import type { OpenState } from '../lib/measureContrast';
import { closePicker, inside, openPicker } from '../lib/popoverDrive';

const picked = ref('none yet');
const menuOpen = ref(false);
const stateOpen = ref(false);
const formOpen = ref(false);
const saved = ref('none yet');
const benchOpen = ref(false);
const inPlaceOpen = ref(false);

function choose(name: string): void {
    picked.value = name;
    menuOpen.value = false;
}

/**
 * The panel is portalled and drawn only while open, so the page hands the contrast
 * instrument one state: the panel open over a short list. It opens by a click on the
 * trigger, found by the trailing word of its `aria-label`, and throws when the panel does
 * not appear or already stood open.
 */
const openStates: OpenState[] = [
    {
        name: 'the popover panel open on a list of actions',
        open: async () => {
            const panel = await openPicker('Actions');
            inside(panel, 'button', 'action in the panel');
        },
        close: () => closePicker('Actions'),
    },
];
</script>

<template>
    <FamilyPage
        family="popover-panel"
        crumb="Structure & overlays · Popover panel"
        title="Popover panel"
        :open-states="openStates"
        lead="The shell a dropdown hangs on. Put one button in `trigger` and anything in `panel`:
              the shell opens it on a click, closes it on Escape or a press outside, returns
              focus to the trigger, and draws the panel four pixels below it in the popover
              roles. The pickers, the filter menu and the column menu are built on it."
    >
        <template #variants>
            <DemoBlock
                title="A list of actions"
                note="The trigger is the consumer's own button, and it is also the anchor: the
                      panel lands under it. The panel is named by its trigger, so give the
                      trigger a label that says what opens."
            >
                <div class="flex items-center gap-3">
                    <PopoverPanel v-model:open="menuOpen">
                        <template #trigger>
                            <Button variant="outline" aria-label="Open, Actions">Actions</Button>
                        </template>
                        <template #panel>
                            <div class="grid w-44 gap-1">
                                <Button variant="ghost" size="sm" @click="choose('Rename')"
                                    >Rename</Button
                                >
                                <Button variant="ghost" size="sm" @click="choose('Duplicate')"
                                    >Duplicate</Button
                                >
                                <Button variant="ghost" size="sm" @click="choose('Archive')"
                                    >Archive</Button
                                >
                            </div>
                        </template>
                    </PopoverPanel>
                    <p class="text-muted-foreground text-sm">
                        Chosen: <b class="text-foreground">{{ picked }}</b>
                    </p>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Drawn into a frame, or in place"
                note="`portal-target` says where the panel is drawn: a selector or an element
                      puts it there, `null` draws it where it is declared, and unset it goes to
                      the page's body or to the target the application provided with
                      `createPortalTarget`. The first panel lands in the framed bench below;
                      the second stays beside its trigger, where a clipping ancestor would cut
                      it off."
            >
                <div class="grid gap-3">
                    <div class="flex flex-wrap items-center gap-3">
                        <PopoverPanel v-model:open="benchOpen" portal-target="#repair-bench-frame">
                            <template #trigger>
                                <Button variant="outline">Parts on the bench</Button>
                            </template>
                            <template #panel>
                                <p class="w-52 text-sm">Chain, cassette, two brake pads.</p>
                            </template>
                        </PopoverPanel>
                        <PopoverPanel v-model:open="inPlaceOpen" :portal-target="null">
                            <template #trigger>
                                <Button variant="outline">Parts in place</Button>
                            </template>
                            <template #panel>
                                <p class="w-52 text-sm">Drawn beside its trigger.</p>
                            </template>
                        </PopoverPanel>
                    </div>
                    <div
                        id="repair-bench-frame"
                        data-testid="repair-bench-frame"
                        class="border-border relative ml-8 min-h-16 rounded-lg border border-dashed p-3"
                    >
                        <p class="text-muted-foreground text-xs">The repair bench</p>
                    </div>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Every overlay in a frame, or in place"
                note="A subtree given a target with `providePortalTarget` sends every overlay in
                      it there, not only the popover panel: the dialog, the dropdown menu, the
                      select list and the tooltip of the first bench land in the back bench
                      below it. The second bench is given `null`, so each is drawn where it is
                      declared, inside the front bench."
            >
                <div class="grid gap-4">
                    <PortalBench kind="target" />
                    <PortalBench kind="in-place" />
                </div>
            </DemoBlock>
            <DemoBlock
                title="A kiosk turned on its side"
                note="A screen mounted in portrait turns the application with `transform:
                      rotate()`. The kiosk below is given a target inside the turned box and
                      `providePortalTarget(target, { rotation })`, so the select list, the date
                      and time pickers, the menu and the context menu open beside their controls
                      as the box sees them. Turn it with the buttons."
            >
                <TurnedKiosk />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Disabled, and driven from outside"
                note="`disabled` keeps the panel shut however the open state is set. The second
                      button toggles the same `v-model:open` the shell reports into."
            >
                <div class="flex flex-wrap items-center gap-3">
                    <PopoverPanel disabled>
                        <template #trigger>
                            <Button variant="outline" disabled>Unavailable</Button>
                        </template>
                        <template #panel>
                            <p class="text-sm">Never shown.</p>
                        </template>
                    </PopoverPanel>
                    <PopoverPanel v-model:open="stateOpen">
                        <template #trigger>
                            <Button variant="outline">Details</Button>
                        </template>
                        <template #panel>
                            <p class="w-52 text-sm">Closes on Escape, or on a press outside.</p>
                        </template>
                    </PopoverPanel>
                    <Button variant="ghost" @click="stateOpen = !stateOpen">
                        {{ stateOpen ? 'Close it' : 'Open it' }}
                    </Button>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A panel with a field in a form"
                note="Content that takes focus keeps it until the panel closes, and Escape hands
                      focus back to the trigger rather than submitting the form."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="saved = 'Saved'">
                    <FormField label="Name">
                        <template #default="{ id }">
                            <Input :id="id" />
                        </template>
                    </FormField>
                    <PopoverPanel v-model:open="formOpen">
                        <template #trigger>
                            <Button type="button" variant="outline" class="w-fit"
                                >Add a note</Button
                            >
                        </template>
                        <template #panel>
                            <div class="grid w-64 gap-2">
                                <FormField label="Note">
                                    <template #default="{ id }">
                                        <Input :id="id" />
                                    </template>
                                </FormField>
                                <Button type="button" size="sm" @click="formOpen = false"
                                    >Done</Button
                                >
                            </div>
                        </template>
                    </PopoverPanel>
                    <div class="flex items-center gap-2">
                        <Button type="submit">Save</Button>
                        <Button type="button" variant="outline" @click="saved = 'Cancelled'"
                            >Cancel</Button
                        >
                    </div>
                    <p class="text-muted-foreground text-xs">Last action: {{ saved }}</p>
                </form>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { PopoverPanel } from '@noix-dev/brix-vue';

&lt;PopoverPanel v-model:open="open"&gt;
  &lt;template #trigger&gt;&lt;button type="button"&gt;Actions&lt;/button&gt;&lt;/template&gt;
  &lt;template #panel&gt;...&lt;/template&gt;
&lt;/PopoverPanel&gt;

`trigger` takes ONE root element: it is the anchor and the trigger at once. The panel is
non-modal and named by its trigger, so there is no label prop.

`side`, `align` and `side-offset` say where the panel goes — `align="end"` for a panel that
hangs off the right of its trigger, the default being `start` and a four-pixel gap. `class`
is merged over the panel's own, so `class="max-w-none p-0"` gives an unpadded, wider panel
rather than two padding classes fighting in the cascade. Everything else the engine offers
(`collision-padding`, `@open-auto-focus`) falls through onto the panel.

`aria-expanded`, `aria-controls` and `data-state` on your trigger element are the shell's: a
value you write there is dropped, so the trigger always says what the panel is doing.

`portal-target` moves the panel: a selector or an element draws it there, `null` in place.
Unset, it reads the application's target (`app.use(createPortalTarget('#frame'))`, or
`providePortalTarget` for a subtree), else the body. Give a selector under server rendering.

It is on the root barrel: no subpath is needed.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
