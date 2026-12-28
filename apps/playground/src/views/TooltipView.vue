<script setup lang="ts">
import { Button, Dialog, FormField, Input, Keycap, Tooltip } from '@noix-dev/brix-vue';
import { computed, nextTick, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { until } from '../lib/mediaDrive';

const pinned = ref(false);
// Held by the prop alone while pinned, and left to the user otherwise: an `open` of `false` with no
// listener would hold them shut, as it does in the React family.
const held = computed(() => (pinned.value ? true : undefined));
const driven = ref(false);
const dialogOpen = ref(false);
const note = ref('');
const ordered = ref(false);
const unavailableNote = ref('');

/** The two job titles the cut demo shows in a 12rem box: one fits, one is cut. */
const titles = ['Brake check', 'Front wheel truing and spoke tension check'];

/** The press on an unavailable action: refused in its own handler, with a word on the page. */
function fitWheel(): void {
    unavailableNote.value = ordered.value ? 'Fitting the wheel.' : 'The part is not on the shelf.';
}

/** The recipe's focus ring, with its gap, for a cut text that takes focus. */
const CUT_TEXT =
    'block w-48 truncate rounded-sm text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

const tips = (): number => document.querySelectorAll('[data-slot="tooltip"]').length;

/**
 * A tooltip is portalled and drawn only while it is open, and nothing opens one from outside the
 * way a person does (a pointer that rests, a focus that a hidden pane never delivers). So the
 * page holds four of them open through their `open` prop, one per side, and hands the contrast
 * instrument that one state. It throws when the four do not appear or already stood open.
 */
const openStates: OpenState[] = [
    {
        name: 'a tooltip open on each of the four sides',
        open: async () => {
            if (tips() !== 0) throw new Error('a tooltip was already open: a state was left open');
            pinned.value = true;
            await nextTick();
            if (!(await until(() => tips() === 4))) {
                throw new Error(`${tips()} tooltips open after pinning four, expected 4`);
            }
        },
        close: async () => {
            pinned.value = false;
            await nextTick();
            if (!(await until(() => tips() === 0))) {
                throw new Error(`${tips()} tooltips still open after unpinning them`);
            }
        },
    },
];
</script>

<template>
    <FamilyPage
        family="tooltip"
        crumb="Structure & overlays · Tooltip"
        title="Tooltip"
        :open-states="openStates"
        lead="A short hint for a control that takes focus. It opens on hover and on keyboard
              focus and closes on Escape, it describes and never holds an action, and it is
              never the only way to reach a fact. 500 ms on hover, none on focus, and none when
              the pointer moves on to a neighbour within 300 ms of the last one closing."
    >
        <template #variants>
            <DemoBlock
                title="A name, a shortcut and a truncated value"
                note="Rest the pointer on one for half a second, or tab to it. The middle one
                      carries a keycap, which brings its own face. The right one wraps at 240px,
                      so the hint can say what the cell had to cut off."
            >
                <div class="flex flex-wrap items-center gap-6">
                    <Tooltip as="label">
                        <template #trigger>
                            <Button variant="ghost" size="icon">
                                <span aria-hidden="true">×</span>
                            </Button>
                        </template>
                        <template #content>Delete job</template>
                    </Tooltip>
                    <Tooltip>
                        <template #trigger>
                            <Button variant="outline">Search</Button>
                        </template>
                        <template #content>
                            <span class="inline-flex items-center gap-2">
                                Search the jobs <Keycap :keys="['Ctrl', 'K']" />
                            </span>
                        </template>
                    </Tooltip>
                    <Tooltip>
                        <template #trigger>
                            <span
                                tabindex="0"
                                class="inline-block max-w-[15ch] truncate rounded-sm align-middle"
                                >Chain, 11-speed, nickel plated</span
                            >
                        </template>
                        <template #content>
                            Chain, 11-speed, nickel plated, 116 links, with quick link
                        </template>
                    </Tooltip>
                </div>
            </DemoBlock>

            <DemoBlock
                title="The four sides"
                note="`side` is a preference: the tooltip flips to the opposite side and shifts
                      along the edge when it would leave the viewport. The gap to the trigger is
                      6px. `Show them open` holds all four open, which is also the state the
                      contrast instrument reads."
            >
                <div class="grid gap-4">
                    <div class="flex flex-wrap items-center justify-around gap-10 px-24 py-14">
                        <Tooltip :open="held" side="top">
                            <template #trigger>
                                <Button variant="outline" size="sm">Top</Button>
                            </template>
                            <template #content>top (default)</template>
                        </Tooltip>
                        <Tooltip :open="held" side="bottom">
                            <template #trigger>
                                <Button variant="outline" size="sm">Bottom</Button>
                            </template>
                            <template #content>bottom</template>
                        </Tooltip>
                        <Tooltip :open="held" side="left">
                            <template #trigger>
                                <Button variant="outline" size="sm">Left</Button>
                            </template>
                            <template #content>left</template>
                        </Tooltip>
                        <Tooltip :open="held" side="right">
                            <template #trigger>
                                <Button variant="outline" size="sm">Right</Button>
                            </template>
                            <template #content>right</template>
                        </Tooltip>
                    </div>
                    <Button variant="ghost" class="w-fit" @click="pinned = !pinned">
                        {{ pinned ? 'Put them away' : 'Show them open' }}
                    </Button>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Disabled, driven from outside, and with no wait"
                note="`disabled` keeps it shut however the open state is set, and closes one that is
                      open. The second is driven from outside by `v-model:open`. The third has `delay` of 0: it
                      shows as the pointer arrives."
            >
                <div class="flex flex-wrap items-center gap-6">
                    <Tooltip disabled>
                        <template #trigger>
                            <Button variant="outline">Unavailable</Button>
                        </template>
                        <template #content>Never shown</template>
                    </Tooltip>
                    <Tooltip v-model:open="driven">
                        <template #trigger>
                            <Button variant="outline">Parts on the shelf</Button>
                        </template>
                        <template #content>Counted on Monday mornings</template>
                    </Tooltip>
                    <Button variant="ghost" @click="driven = !driven">
                        {{ driven ? 'Close it' : 'Open it' }}
                    </Button>
                    <Tooltip :delay="0">
                        <template #trigger>
                            <Button variant="outline">No wait</Button>
                        </template>
                        <template #content>Shown as the pointer arrives</template>
                    </Tooltip>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Only when cut"
                note="`only-when-truncated` lets the tooltip exist only while its text is cut. The
                      first title fits its 12rem box and says nothing; the second is cut, so it
                      takes a tab stop and its tooltip, given `as` of `label`, names it with the
                      whole title."
            >
                <ul class="grid gap-2" data-demo="only-when-cut">
                    <li v-for="title in titles" :key="title">
                        <Tooltip only-when-truncated as="label">
                            <template #trigger>
                                <span :class="CUT_TEXT">{{ title }}</span>
                            </template>
                            <template #content>{{ title }}</template>
                        </Tooltip>
                    </li>
                </ul>
            </DemoBlock>
            <DemoBlock
                title="Opened by a press"
                note="`open-on-press` lets a press or a tap on the trigger open the tooltip and the
                      next press close it, so a touch screen reaches it too. Hover and keyboard
                      focus still open it, and a polite live region says what a press opened."
            >
                <div class="flex items-center gap-2 text-sm" data-demo="open-on-press">
                    <span>Bench time</span>
                    <Tooltip open-on-press>
                        <template #trigger>
                            <Button variant="ghost" size="icon-sm" aria-label="About bench time"
                                >i</Button
                            >
                        </template>
                        <template #content>Booked in quarter hours</template>
                    </Tooltip>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Explaining an unavailable action"
                note="A `disabled` button takes no focus and no pointer, so its tooltip could never
                      open. This one stays focusable with `aria-disabled`, refuses the press in its
                      own handler and takes the fade from the page (`opacity-50`)."
            >
                <div class="flex flex-wrap items-center gap-4">
                    <Tooltip>
                        <template #trigger>
                            <Button
                                variant="outline"
                                :aria-disabled="ordered ? undefined : 'true'"
                                :class="ordered ? undefined : 'cursor-not-allowed opacity-50'"
                                @click="fitWheel"
                                >Fit the new wheel</Button
                            >
                        </template>
                        <template #content>{{
                            ordered ? 'Fits the wheel on bench 2' : 'Order the part first'
                        }}</template>
                    </Tooltip>
                    <Button variant="ghost" @click="ordered = !ordered">
                        {{ ordered ? 'Send the part back' : 'Order the part' }}
                    </Button>
                    <span class="text-muted-foreground text-sm" aria-live="polite">{{
                        unavailableNote
                    }}</span>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A hint on the button beside a field"
                note="The button has a visible name of its own, so the tooltip describes it rather
                      than naming it. The field's own note stays under the field, because a tooltip
                      is never the only way to reach a fact."
            >
                <form class="grid max-w-md gap-3" @submit.prevent>
                    <FormField label="Customer note">
                        <template #default="{ id }">
                            <div class="flex items-center gap-2">
                                <Input :id="id" v-model="note" />
                                <Tooltip>
                                    <template #trigger>
                                        <Button type="button" variant="outline">Clear</Button>
                                    </template>
                                    <template #content>Empties the note, nothing is saved</template>
                                </Tooltip>
                            </div>
                        </template>
                    </FormField>
                </form>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock
                title="Inside a dialog, and inside a scrolling panel"
                note="It is portalled to the body on its own layer, so it shows above the dialog and
                      the scrolling box does not clip it. Escape closes the tooltip first and the
                      dialog on the second press."
            >
                <div class="flex flex-wrap items-start gap-6">
                    <Button variant="outline" @click="dialogOpen = true">Open the dialog</Button>
                    <div class="border-border h-24 w-64 overflow-auto rounded-lg border p-3">
                        <div class="grid h-56 content-between">
                            <Tooltip>
                                <template #trigger>
                                    <Button size="sm" variant="outline">Top of the list</Button>
                                </template>
                                <template #content>Not clipped by the box</template>
                            </Tooltip>
                            <Tooltip side="bottom">
                                <template #trigger>
                                    <Button size="sm" variant="outline">End of the list</Button>
                                </template>
                                <template #content>Not clipped by the box</template>
                            </Tooltip>
                        </div>
                    </div>
                </div>
                <Dialog v-model:open="dialogOpen" title="Repair job 1042">
                    <p class="text-sm">New rear tyre and a brake adjustment.</p>
                    <Tooltip>
                        <template #trigger>
                            <Button variant="outline" class="mt-3">Mark as done</Button>
                        </template>
                        <template #content>Moves the job to the finished shelf</template>
                    </Tooltip>
                </Dialog>
            </DemoBlock>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { Tooltip } from '@noix-dev/brix-vue';

&lt;Tooltip&gt;
  &lt;template #trigger&gt;&lt;button type="button"&gt;Delete&lt;/button&gt;&lt;/template&gt;
  &lt;template #content&gt;Removes repair job 1042&lt;/template&gt;
&lt;/Tooltip&gt;

`trigger` takes ONE root element. By default the tooltip is its description (`aria-describedby`,
while it is open); `as="label"` makes it the name, for an icon-only control with none.

`side`, `align` and `side-offset` say where it goes, `delay` the wait on hover, `disabled` keeps
it shut and `v-model:open` drives it. `class` is merged over its own. It holds nothing a reader
could press.

It is on the root barrel: no subpath is needed.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
