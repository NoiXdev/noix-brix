<script setup lang="ts">
import {
    Button,
    MenuCheckboxItem,
    MenuContent,
    MenuGroup,
    MenuItem,
    MenuLabel,
    MenuRadioGroup,
    MenuRadioItem,
    MenuRoot,
    MenuSeparator,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
    menuItemHintClass,
    menuLabelClass,
} from '@noix-dev/brix-vue';
import { computed, nextTick, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { appears, byTestId, goes, need } from '../lib/mediaDrive';
import { pointerHighlight } from '../lib/pointerHighlight';

const chosen = ref('nothing yet');
const density = ref('comfortable');
const controlled = ref(false);
const saved = ref('none yet');
const movedTo = ref('nowhere yet');
const showParts = ref(true);
const showLabour = ref(false);
const showNotes = ref<boolean | 'indeterminate'>('indeterminate');

/** Keep the menu open after a tickable row is chosen, so several can be ticked in one pass. */
const keepOpen = (event: Event): void => event.preventDefault();

/** What the three tickable rows add up to, with the third state read as "some of them". */
const shownColumns = computed(() => {
    const names: string[] = [];
    if (showParts.value) names.push('parts');
    if (showLabour.value) names.push('labour');
    if (showNotes.value === 'indeterminate') names.push('some notes');
    else if (showNotes.value) names.push('notes');
    return names.length > 0 ? names.join(' · ') : 'nothing';
});

/**
 * What the page hands the contrast instrument on top of the resting page. The menu draws nothing
 * until it is open and reka portals every panel to `document.body`, so without these states the
 * `--popover` ground — in dark a *lighter* ground than the page — would be measured as a page
 * with no menu on it.
 *
 * There are five, because the surfaces this family publishes are five different grounds and one
 * open menu reads only the first of them:
 *
 * - the first menu of "Variants", with its first row highlighted: the wash, the inset ring and
 *   the switched hint ink, all over the panel;
 * - the cascade one level in: a SUB-PANEL, which is a panel drawn over another panel, so its
 *   own ring and shadow sit on `--popover` and not on `--background`, with a row of it
 *   highlighted and the sub-trigger's chevron at rest behind it;
 * - the cascade two levels in, where that pairing repeats a level deeper and the middle panel
 *   is the ground rather than the page;
 * - the tickable menu, whose tick glyph is drawn on `--popover` and, on the highlighted row, on
 *   the accent wash; one of its rows is in the third state, which draws the tick as well;
 * - the labelled menu, whose group heading is `--muted-foreground` over the panel at 10px, the
 *   smallest text this family draws and the one with the least headroom.
 *
 * The open is the keyboard's (ArrowDown on the trigger, ArrowRight into a sub-panel: a `keydown`
 * is the same event in a browser and in jsdom), and the highlight is put on **by pointer** and
 * insisted on, because a focus-driven highlight never appears in a pane. Every lookup happens
 * when the state is **driven**, not when it is declared, and each throws, naming the identifier
 * it looked for, when the surface is absent: the walk prints a throw as "Not measured", which is
 * an answer, where a clean page that never opened its menu is not.
 *
 * The waiting and the throwing are `lib/mediaDrive`'s, which both sibling drivers import and a
 * suite of its own covers. This page had its own shorter copy, without the "a state was left
 * open" guard that the data driver's panels carry.
 *
 * EVERY KEY IS FOLLOWED BY TWO `nextTick`s BEFORE ANYTHING IS POLLED, and that is not a
 * nicety. reka mounts a panel through a `Presence`, so it is there a tick or two after the
 * key, and both of those ticks are microtasks — but the poll that would otherwise wait for it
 * is a `setTimeout`, and a browser pane that is not the focused tab throttles timers to
 * roughly one second each. Measured in the pane: a `setTimeout(…, 100)` returned after 988ms,
 * which made the two-level cascade spend about a second per panel and miss the walk's own
 * 2000ms deadline — reported as "Not measured" for a state that opens in milliseconds when
 * the ticks are awaited first. The ticks cost nothing and the poll stays as the backstop.
 */
const MEASURED = 'menu-measured';
const rowId = `${MEASURED}-row`;
const panelId = `${MEASURED}-panel`;

/** Two of them: reka's `Presence` mounts a panel a tick or two after the key. */
async function ticks(): Promise<void> {
    await nextTick();
    await nextTick();
}

function key(element: HTMLElement, name: string): void {
    element.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
    );
}

/**
 * Opens the menu `trigger` names, the keyboard's way, and waits for its panel. Throws when the
 * panel is already there before the key: a state left open would otherwise be measured again
 * under the next state's name.
 */
async function openMenu(trigger: string, panel: string): Promise<HTMLElement> {
    if (byTestId(panel) !== null) {
        throw new Error(`the panel "${panel}" was already open: a state was left open`);
    }
    const button = need(trigger);
    button.focus({ preventScroll: true });
    key(button, 'ArrowDown');
    await ticks();

    return appears(panel, `ArrowDown on "${trigger}"`);
}

/** Steps into the sub-panel a sub-trigger opens, and waits for it. */
async function intoSub(trigger: string, panel: string): Promise<HTMLElement> {
    const row = need(trigger);
    row.focus({ preventScroll: true });
    key(row, 'ArrowRight');
    await ticks();

    return appears(panel, `ArrowRight on "${trigger}"`);
}

/** Escape, deepest panel first, until every one of them has gone. */
async function closeMenu(...panels: string[]): Promise<void> {
    for (const panel of [...panels].reverse()) {
        const open = byTestId(panel);
        if (open === null) continue;
        key(open, 'Escape');
        await ticks();
        await goes(panel, `Escape on "${panel}"`);
    }
}

/** Throws, naming `what`, unless `selector` matches inside `scope`. */
function inside(scope: HTMLElement, selector: string, what: string): HTMLElement {
    const found = scope.querySelector<HTMLElement>(selector);
    if (found === null) throw new Error(`no ${what} (${selector}) in the open panel`);

    return found;
}

const CASCADE_PANEL = 'menu-cascade-panel';
const CASCADE_SUB = 'menu-cascade-sub';
const CASCADE_DEEP = 'menu-cascade-deep';

const openStates: OpenState[] = [
    {
        name: 'the menu open, the first row highlighted',
        open: async () => {
            await openMenu(MEASURED, panelId);
            await pointerHighlight(need(rowId), 'data-highlighted', `the menu row "${rowId}"`);
        },
        close: () => closeMenu(panelId),
    },
    {
        name: 'the cascade one level in, a sub-panel over the menu',
        open: async () => {
            await openMenu('menu-cascade', CASCADE_PANEL);
            const sub = await intoSub('menu-cascade-bench', CASCADE_SUB);
            // The ground this state exists for: the sub-panel is a sibling of the panel
            // holding its trigger, not a descendant, and it is drawn over it.
            if (need(CASCADE_PANEL).contains(sub)) {
                throw new Error('the sub-panel is inside the panel above it, not over it');
            }
            await pointerHighlight(
                need('menu-cascade-bench-one'),
                'data-highlighted',
                'the first row of the sub-panel',
            );
        },
        close: () => closeMenu(CASCADE_PANEL, CASCADE_SUB),
    },
    {
        name: 'the cascade two levels in, a panel over a panel over the menu',
        open: async () => {
            await openMenu('menu-cascade', CASCADE_PANEL);
            await intoSub('menu-cascade-bench', CASCADE_SUB);
            await intoSub('menu-cascade-store', CASCADE_DEEP);
            await pointerHighlight(
                need('menu-cascade-rack'),
                'data-highlighted',
                'the first row of the deepest panel',
            );
        },
        close: () => closeMenu(CASCADE_PANEL, CASCADE_SUB, CASCADE_DEEP),
    },
    {
        name: 'the tickable menu open, a tick drawn and a row in the third state',
        open: async () => {
            const panel = await openMenu('menu-tickable', 'menu-tickable-panel');
            // The tick is the glyph this state is for, and a row that is off draws none: read
            // it off a row that is on rather than off the panel, so an unticked panel refuses.
            inside(need('menu-tickable-parts'), 'svg', 'tick on the row that is on');
            const mixed = inside(panel, '[aria-checked="mixed"]', 'row in the third state');
            inside(mixed, 'svg', 'tick on the row in the third state');
            await pointerHighlight(
                need('menu-tickable-parts'),
                'data-highlighted',
                'the ticked row of the tickable menu',
            );
        },
        close: () => closeMenu('menu-tickable-panel'),
    },
    {
        name: 'the labelled menu open, its group heading over the panel',
        open: async () => {
            const panel = await openMenu('menu-labelled', 'menu-labelled-panel');
            const heading = need('menu-labelled-heading');
            if (!panel.contains(heading)) {
                throw new Error('the group heading is not inside the panel that was opened');
            }
        },
        close: () => closeMenu('menu-labelled-panel'),
    },
];
</script>

<template>
    <FamilyPage
        family="menu"
        crumb="Structure & overlays · Menu"
        title="Menu"
        :open-states="openStates"
        lead="The parts of a dropdown menu, each one yours to place. A root holds the open state,
              a trigger opens it, a content draws the panel on the popover roles, and rows,
              radio rows, tickable rows and separators fill it. A sub-menu is three more parts
              and nests as deep as you like. The arrow keys move between rows and stop at the
              ends, ArrowRight and ArrowLeft step into and out of a sub-panel, Enter chooses,
              and Escape closes the menu and returns to the trigger."
    >
        <template #variants>
            <DemoBlock
                title="Root, trigger, content and rows"
                note="The trigger is your own button (`as-child`), and the panel aligns to its end.
                      A row carries a quiet hint at the right, which switches ink with the row's
                      highlight when it is given `menuItemHintClass`. A separator is a hairline
                      between groups."
            >
                <div class="flex flex-wrap items-center gap-4">
                    <MenuRoot>
                        <MenuTrigger as-child>
                            <Button variant="outline" :data-testid="MEASURED">Actions</Button>
                        </MenuTrigger>
                        <MenuContent :data-testid="panelId">
                            <MenuItem :data-testid="rowId" @select="chosen = 'Rename'">
                                <span>Rename</span>
                                <span :class="menuItemHintClass">F2</span>
                            </MenuItem>
                            <MenuItem @select="chosen = 'Duplicate'">
                                <span>Duplicate</span>
                                <span :class="menuItemHintClass">Ctrl D</span>
                            </MenuItem>
                            <MenuSeparator />
                            <MenuItem @select="chosen = 'Archive'">Archive</MenuItem>
                        </MenuContent>
                    </MenuRoot>
                    <p class="text-muted-foreground text-sm">
                        Chosen: <b class="text-foreground">{{ chosen }}</b>
                    </p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="A group with a heading"
                note="`MenuLabel` is the heading and `MenuGroup` is what makes it one: the group is
                      named by the label inside it. The label carries no styling, so it takes your
                      `class`. A label outside a group has no id and labels nothing."
            >
                <MenuRoot :modal="false">
                    <MenuTrigger as-child>
                        <Button variant="outline" data-testid="menu-labelled">Sort</Button>
                    </MenuTrigger>
                    <MenuContent align="start" data-testid="menu-labelled-panel">
                        <MenuGroup>
                            <MenuLabel :class="menuLabelClass" data-testid="menu-labelled-heading"
                                >Sort by</MenuLabel
                            >
                            <MenuItem>Name</MenuItem>
                            <MenuItem>Date</MenuItem>
                        </MenuGroup>
                    </MenuContent>
                </MenuRoot>
            </DemoBlock>

            <DemoBlock
                title="A radio group"
                note="`MenuRadioGroup` holds the chosen value as a `v-model`, and each
                      `MenuRadioItem` draws a tick when it is the one. The tick is a slot, so it
                      can be your own glyph."
            >
                <div class="flex flex-wrap items-center gap-4">
                    <MenuRoot :modal="false">
                        <MenuTrigger as-child>
                            <Button variant="outline">Density</Button>
                        </MenuTrigger>
                        <MenuContent class="min-w-40">
                            <MenuRadioGroup v-model="density">
                                <MenuRadioItem value="compact">Compact</MenuRadioItem>
                                <MenuRadioItem value="comfortable">Comfortable</MenuRadioItem>
                                <MenuRadioItem value="spacious">Spacious</MenuRadioItem>
                            </MenuRadioGroup>
                        </MenuContent>
                    </MenuRoot>
                    <p class="text-muted-foreground text-sm">
                        Density: <b class="text-foreground">{{ density }}</b>
                    </p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="A sub-menu, three levels deep"
                note="`MenuSub` holds one sub-panel's open state, `MenuSubTrigger` is the row that
                      opens it and `MenuSubContent` is the panel. Nest another `MenuSub` inside
                      that panel for a further level. By keyboard: ArrowRight, Enter or Space on
                      the row opens the panel and moves into it, ArrowLeft closes that one level
                      and comes back to its row, and Escape anywhere closes the lot and returns
                      to the button. The chevron is a slot."
            >
                <div class="flex flex-wrap items-center gap-4">
                    <MenuRoot :modal="false">
                        <MenuTrigger as-child>
                            <Button variant="outline" data-testid="menu-cascade">Move job</Button>
                        </MenuTrigger>
                        <MenuContent align="start" :data-testid="CASCADE_PANEL">
                            <MenuItem @select="movedTo = 'kept where it is'"
                                >Keep where it is</MenuItem
                            >
                            <MenuSeparator />
                            <MenuSub>
                                <MenuSubTrigger data-testid="menu-cascade-bench"
                                    >To a bench</MenuSubTrigger
                                >
                                <MenuSubContent class="min-w-48" :data-testid="CASCADE_SUB">
                                    <MenuItem
                                        data-testid="menu-cascade-bench-one"
                                        @select="movedTo = 'bench one'"
                                        >Bench one</MenuItem
                                    >
                                    <MenuItem @select="movedTo = 'bench two'">Bench two</MenuItem>
                                    <MenuSeparator />
                                    <MenuSub>
                                        <MenuSubTrigger data-testid="menu-cascade-store"
                                            >Back of the shop</MenuSubTrigger
                                        >
                                        <MenuSubContent
                                            class="min-w-44"
                                            :data-testid="CASCADE_DEEP"
                                        >
                                            <MenuItem
                                                data-testid="menu-cascade-rack"
                                                @select="movedTo = 'the wheel rack'"
                                                >Wheel rack</MenuItem
                                            >
                                            <MenuItem @select="movedTo = 'the frame rack'"
                                                >Frame rack</MenuItem
                                            >
                                        </MenuSubContent>
                                    </MenuSub>
                                </MenuSubContent>
                            </MenuSub>
                        </MenuContent>
                    </MenuRoot>
                    <p class="text-muted-foreground text-sm">
                        Moved to: <b class="text-foreground">{{ movedTo }}</b>
                    </p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Tickable rows"
                note="`MenuCheckboxItem` takes a `v-model` that is `true`, `false` or
                      `'indeterminate'` — the third draws the tick and reports itself as mixed.
                      Choosing a row closes the menu like any row does, so these three prevent
                      the select, which keeps the menu open and lets several be ticked in one
                      pass."
            >
                <div class="flex flex-wrap items-center gap-4">
                    <MenuRoot :modal="false">
                        <MenuTrigger as-child>
                            <Button variant="outline" data-testid="menu-tickable">Columns</Button>
                        </MenuTrigger>
                        <MenuContent
                            align="start"
                            class="min-w-48"
                            data-testid="menu-tickable-panel"
                        >
                            <MenuGroup>
                                <MenuLabel :class="menuLabelClass">Show</MenuLabel>
                                <MenuCheckboxItem
                                    v-model="showParts"
                                    data-testid="menu-tickable-parts"
                                    @select="keepOpen"
                                    >Parts</MenuCheckboxItem
                                >
                                <MenuCheckboxItem v-model="showLabour" @select="keepOpen"
                                    >Labour</MenuCheckboxItem
                                >
                                <MenuCheckboxItem
                                    v-model="showNotes"
                                    data-testid="menu-tickable-notes"
                                    @select="keepOpen"
                                    >Notes</MenuCheckboxItem
                                >
                            </MenuGroup>
                        </MenuContent>
                    </MenuRoot>
                    <p class="text-muted-foreground text-sm">
                        Shown: <b class="text-foreground">{{ shownColumns }}</b>
                    </p>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="A disabled row, and driven from outside"
                note="A disabled row fades and chooses nothing. The second menu's root takes
                      `v-model:open`, and the button beside it toggles the same state."
            >
                <div class="flex flex-wrap items-center gap-4">
                    <MenuRoot>
                        <MenuTrigger as-child>
                            <Button variant="outline">With a disabled row</Button>
                        </MenuTrigger>
                        <MenuContent>
                            <MenuItem>Available</MenuItem>
                            <MenuItem disabled>Not available</MenuItem>
                        </MenuContent>
                    </MenuRoot>
                    <MenuRoot v-model:open="controlled" :modal="false">
                        <MenuTrigger as-child>
                            <Button variant="outline">Controlled</Button>
                        </MenuTrigger>
                        <MenuContent>
                            <MenuItem>One</MenuItem>
                            <MenuItem>Two</MenuItem>
                        </MenuContent>
                    </MenuRoot>
                    <Button variant="ghost" @click="controlled = !controlled">
                        {{ controlled ? 'Close it' : 'Open it' }}
                    </Button>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Beside a form's actions"
                note="A menu button sits among the form's own buttons without submitting it: the
                      trigger is a plain button, and choosing a row only reports what was chosen."
            >
                <form class="flex flex-wrap items-center gap-2" @submit.prevent="saved = 'Saved'">
                    <Button type="submit">Save</Button>
                    <MenuRoot>
                        <MenuTrigger as-child>
                            <Button type="button" variant="outline">More</Button>
                        </MenuTrigger>
                        <MenuContent align="start">
                            <MenuItem @select="saved = 'Saved as a draft'"
                                >Save as a draft</MenuItem
                            >
                            <MenuItem @select="saved = 'Discarded'">Discard changes</MenuItem>
                        </MenuContent>
                    </MenuRoot>
                    <p class="text-muted-foreground text-xs">Last action: {{ saved }}</p>
                </form>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { MenuRoot, MenuTrigger, MenuContent, MenuItem, MenuSub,
         MenuSubTrigger, MenuSubContent, MenuCheckboxItem } from '@noix-dev/brix-vue';

&lt;MenuRoot&gt;
  &lt;MenuTrigger as-child&gt;&lt;button type="button"&gt;Actions&lt;/button&gt;&lt;/MenuTrigger&gt;
  &lt;MenuContent&gt;
    &lt;MenuItem @select="rename"&gt;Rename&lt;/MenuItem&gt;
    &lt;MenuCheckboxItem v-model="pinned"&gt;Pinned&lt;/MenuCheckboxItem&gt;
    &lt;MenuSub&gt;
      &lt;MenuSubTrigger&gt;Move to&lt;/MenuSubTrigger&gt;
      &lt;MenuSubContent&gt;
        &lt;MenuItem @select="move('first')"&gt;First&lt;/MenuItem&gt;
      &lt;/MenuSubContent&gt;
    &lt;/MenuSub&gt;
  &lt;/MenuContent&gt;
&lt;/MenuRoot&gt;

The parts compose in that order. MenuRadioItem goes inside a MenuRadioGroup, a MenuSub
nests inside a MenuSubContent for a further level, and `menuItemHintClass` styles a row's
quiet hint. All of it is on the root barrel.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
