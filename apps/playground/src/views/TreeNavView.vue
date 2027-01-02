<script setup lang="ts">
import {
    Badge,
    FormField,
    Input,
    NavItem,
    NavSidebar,
    TreeNav,
    TreeNavSection,
    type TreeNavMoveRequest,
    type TreeNavRow,
} from '@noix-dev/brix-vue';
import { moveTreeNavRow } from '@noix-dev/brix-core';
import { defineComponent, h, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { treeNavOpenStates } from '../lib/treeNavDrive';

/**
 * The tree navigation's page: one mailbox's folders in a column, the same column as a rail, two
 * mailboxes under their own headings, and the states a row can be in (disabled, refusing a drop,
 * a capped count). Every column is a real `NavSidebar`, because the rows read the column's rail,
 * drawer and count cap from it.
 *
 * Two surfaces are on the page only while something opens them, and the page declares both for
 * the contrast walk (`treeNavDrive.ts`): a row's drop mark under a drag, and a row's menu, which
 * opens from a right-click, Shift+F10 or the kebab of a hovered row. The chip beside the states'
 * tree is something to drag: it carries its name as `text/plain`.
 *
 * The shelf's tree is `movable`: its rows are dragged by pointer, or lifted by the keyboard with
 * the row menu's "Move". A stand-in for the stock list answers every move after a moment: it
 * writes the move back with core's `moveTreeNavRow`, or refuses one into or out of the locked
 * cabinet with a reason, and the row goes back. Each row shows its stock at its end (`row-end`).
 *
 * The parts store's tree holds folders that load their children (`unloaded`): opening one asks
 * for them, and a stand-in for the stock list answers after a moment. Wheels fails on its first
 * ask, to show the failed row and Try again; Tyres and tubes turns out to hold nothing.
 */

const glyph = (d: string) =>
    defineComponent({
        render: () =>
            h(
                'svg',
                {
                    viewBox: '0 0 24 24',
                    fill: 'none',
                    stroke: 'currentColor',
                    'stroke-width': 2,
                    'stroke-linecap': 'round',
                },
                [h('path', { d })],
            ),
    });
const InboxIcon = glyph('M4 13h4l2 3h4l2-3h4M4 13l2-8h12l2 8v6H4v-6Z');
const DraftIcon = glyph('M14 6l4 4-8 8H6v-4l8-8Z');
const SentIcon = glyph('M4 12l16-8-6 16-3-7-7-1Z');
const TrashIcon = glyph('M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13');

const desk: TreeNavRow[] = [
    {
        key: 'inbox',
        label: 'Inbox',
        to: '/tree-nav?folder=inbox',
        icon: InboxIcon,
        count: 12,
        strong: true,
    },
    { key: 'drafts', label: 'Drafts', to: '/tree-nav?folder=drafts', icon: DraftIcon, count: 2 },
    { key: 'sent', label: 'Sent', to: '/tree-nav?folder=sent', icon: SentIcon },
    { key: 'suppliers', label: 'Suppliers', to: '/tree-nav?folder=suppliers' },
    {
        key: 'tyres',
        parentKey: 'suppliers',
        label: 'Tyres and inner tubes',
        to: '/tree-nav?folder=tyres',
        count: 3,
        countTone: 'danger',
    },
    {
        key: 'chains',
        parentKey: 'suppliers',
        label: 'Chains',
        to: '/tree-nav?folder=chains',
        count: 1,
    },
    { key: 'gears', parentKey: 'chains', label: 'Gear cables', to: '/tree-nav?folder=gears' },
    { key: 'customers', label: 'Customers', to: '/tree-nav?folder=customers' },
    {
        key: 'pickups',
        parentKey: 'customers',
        label: 'Pick-ups',
        to: '/tree-nav?folder=pickups',
        count: 5,
    },
    { key: 'trash', label: 'Trash', icon: TrashIcon },
];
const deskOpen = ref<string[]>(['suppliers']);
const railOpen = ref<string[]>([]);
const selected = ref('none yet');

const bench: TreeNavRow[] = [
    {
        key: 'bench-inbox',
        label: 'Inbox',
        to: '/tree-nav?folder=bench-inbox',
        icon: InboxIcon,
        count: 4,
    },
    { key: 'bench-notes', label: 'Bench notes', to: '/tree-nav?folder=bench-notes' },
    {
        key: 'bench-parts',
        parentKey: 'bench-notes',
        label: 'Parts to order',
        to: '/tree-nav?folder=bench-parts',
    },
];
const benchShut = ref(false);
const subject = ref('Your bicycle is ready');

const states: TreeNavRow[] = [
    { key: 'archive', label: 'Archive', to: '/tree-nav?folder=archive', count: 240 },
    {
        key: 'old',
        parentKey: 'archive',
        label: 'Last season',
        to: '/tree-nav?folder=old',
        count: 180,
    },
    {
        key: 'locked',
        label: 'Shared with the front desk',
        to: '/tree-nav?folder=locked',
        disabled: true,
    },
    { key: 'returns', label: 'Returns', to: '/tree-nav?folder=returns' },
    { key: 'trash-2', label: 'Trash', icon: TrashIcon },
];
function carry(event: DragEvent): void {
    event.dataTransfer?.setData('text/plain', 'Rim tape');
}
const statesOpen = ref<string[]>([]);
const dropped = ref('nothing yet');

const shelf = ref<TreeNavRow[]>([
    { key: 'shelf-parts', label: 'Parts', to: '/tree-nav?folder=shelf-parts' },
    {
        key: 'shelf-brakes',
        parentKey: 'shelf-parts',
        label: 'Brake pads',
        to: '/tree-nav?folder=shelf-brakes',
    },
    {
        key: 'shelf-chains',
        parentKey: 'shelf-parts',
        label: 'Chains',
        to: '/tree-nav?folder=shelf-chains',
    },
    { key: 'shelf-tools', label: 'Tools', to: '/tree-nav?folder=shelf-tools' },
    {
        key: 'shelf-spokes',
        parentKey: 'shelf-tools',
        label: 'Spoke keys',
        to: '/tree-nav?folder=shelf-spokes',
    },
    { key: 'shelf-tyres', label: 'Tyres', to: '/tree-nav?folder=shelf-tyres' },
    { key: 'shelf-cabinet', label: 'Locked cabinet', to: '/tree-nav?folder=shelf-cabinet' },
    {
        key: 'shelf-solvents',
        parentKey: 'shelf-cabinet',
        label: 'Solvents',
        to: '/tree-nav?folder=shelf-solvents',
    },
    {
        key: 'shelf-returns',
        label: 'Returns, locked',
        to: '/tree-nav?folder=shelf-returns',
        disabled: true,
    },
]);
const shelfOpen = ref<string[]>(['shelf-parts']);
const moved = ref('nothing yet');
/** How long the stand-in stock list takes to answer a move. */
const SHELF_ANSWER_MS = 400;
/** The stock list's answer: the locked cabinet takes nothing and gives nothing up. */
function move(event: TreeNavMoveRequest): Promise<true | string> {
    return new Promise((resolve) => {
        setTimeout(() => {
            if (event.parentKey === 'shelf-cabinet' || event.from.parentKey === 'shelf-cabinet') {
                moved.value = `${event.row.label} refused`;
                resolve('The locked cabinet stays shut until the stocktake.');
                return;
            }
            shelf.value = moveTreeNavRow(shelf.value, event);
            const parent =
                shelf.value.find((row) => row.key === event.parentKey)?.label ?? 'the top';
            moved.value = `${event.row.label} into ${parent}, at ${event.index + 1}`;
            resolve(true);
        }, SHELF_ANSWER_MS);
    });
}
/** What each shelf holds, shown at its row's end. */
const stock: Record<string, string> = {
    'shelf-brakes': '14',
    'shelf-chains': '6',
    'shelf-spokes': 'Inactive',
    'shelf-solvents': '3',
};

/** The stock list's answers, by folder: what a folder holds once it is asked. */
const STOCK: Record<string, TreeNavRow[]> = {
    'store-brakes': [
        { key: 'store-pads', parentKey: 'store-brakes', label: 'Brake pads' },
        { key: 'store-discs', parentKey: 'store-brakes', label: 'Discs' },
        { key: 'store-cables', parentKey: 'store-brakes', label: 'Brake cables' },
    ],
    'store-wheels': [
        { key: 'store-rims', parentKey: 'store-wheels', label: 'Rims' },
        { key: 'store-hubs', parentKey: 'store-wheels', label: 'Hubs', unloaded: true },
    ],
    'store-hubs': [{ key: 'store-bearings', parentKey: 'store-hubs', label: 'Hub bearings' }],
    'store-tyres': [],
};
const store = ref<TreeNavRow[]>([
    { key: 'store-brakes', label: 'Brakes', unloaded: true },
    { key: 'store-drivetrain', label: 'Drivetrain' },
    { key: 'store-chains', parentKey: 'store-drivetrain', label: 'Chains' },
    { key: 'store-wheels', label: 'Wheels', unloaded: true, count: 3 },
    { key: 'store-tyres', label: 'Tyres and tubes', unloaded: true },
]);
const storeOpen = ref<string[]>([]);
const asked = ref('nothing yet');
/** Wheels fails once, so the failed row and its Try again can be seen. */
let wheelsFailed = false;
function patchStore(key: string, change: Partial<TreeNavRow>): void {
    store.value = store.value.map((row) => (row.key === key ? { ...row, ...change } : row));
}
function loadFolder(key: string): void {
    asked.value = store.value.find((row) => row.key === key)?.label ?? key;
    patchStore(key, { loadError: undefined });
    setTimeout(() => {
        if (key === 'store-wheels' && !wheelsFailed) {
            wheelsFailed = true;
            patchStore(key, { loadError: 'The stock list did not answer' });
            return;
        }
        const children = STOCK[key] ?? [];
        const held = new Set(store.value.map((row) => row.key));
        store.value = [...store.value, ...children.filter((row) => !held.has(row.key))];
        patchStore(key, { unloaded: false });
    }, 1500);
}

const menuNote = ref('none yet');
const actions = (row: TreeNavRow) => [
    { label: 'Mark all read', handler: () => (menuNote.value = `mark ${row.label} read`) },
    { label: 'Rename', handler: () => (menuNote.value = `rename ${row.label}`) },
    { label: 'Empty', danger: true, handler: () => (menuNote.value = `empty ${row.label}`) },
];
</script>

<template>
    <FamilyPage
        family="tree-nav"
        crumb="Structure & overlays · Tree navigation"
        title="Tree navigation"
        :open-states="treeNavOpenStates"
        lead="Folders of any depth for the navigation column: a count on each row, one tab stop for
              the tree, a row menu and rows that take something dragged onto them."
    >
        <template #variants>
            <DemoBlock
                title="In a column"
                note="A shut folder sums its own count and its children's. The tree has one tab stop;
                      the arrows walk it and open folders, and a typed letter moves to a name."
            >
                <div class="flex items-start gap-6">
                    <NavSidebar aria-label="Mail" data-testid="tree-nav-column">
                        <TreeNavSection title="Front desk">
                            <TreeNav
                                v-model:open="deskOpen"
                                :rows="desk"
                                current="tyres"
                                :actions="actions"
                                @select="(key) => (selected = key)"
                            />
                        </TreeNavSection>
                    </NavSidebar>
                    <p class="text-muted-foreground text-sm">
                        Last row selected: {{ selected }}. Last menu choice: {{ menuNote }}.
                    </p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Moving folders"
                note="Drag a folder over the upper or lower quarter of a row to place it beside that
                      row, over its middle to put it inside. From the keyboard, open the row's menu
                      (Shift+F10) and choose Move: the arrows place it, Enter drops and Escape puts
                      it back. The locked row does not move. The stock list answers each move after
                      a moment, and refuses one into or out of the locked cabinet: the folder goes
                      back and the reason is said. Each row shows its stock at its end."
            >
                <div class="flex items-start gap-6">
                    <NavSidebar aria-label="Shelf" data-testid="tree-nav-shelf">
                        <TreeNav
                            v-model:open="shelfOpen"
                            :rows="shelf"
                            aria-label="Shelf"
                            movable
                            @move="move"
                        >
                            <template #row-end="{ row }">
                                <Badge v-if="stock[row.key]" tone="neutral">{{
                                    stock[row.key]
                                }}</Badge>
                            </template>
                        </TreeNav>
                    </NavSidebar>
                    <p class="text-muted-foreground text-sm">Last move: {{ moved }}.</p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Folders that load their children"
                note="Brakes, Wheels and Tyres and tubes are not loaded yet. Opening one asks the stock
                      list, and the spinner turns until it answers. Wheels fails the first time: press
                      Try again. Tyres and tubes holds nothing and becomes a row with no children."
            >
                <div class="flex items-start gap-6">
                    <NavSidebar aria-label="Parts store" data-testid="tree-nav-store">
                        <TreeNav
                            v-model:open="storeOpen"
                            :rows="store"
                            aria-label="Parts store"
                            @load-children="loadFolder"
                        />
                    </NavSidebar>
                    <p class="text-muted-foreground text-sm">Last asked for: {{ asked }}.</p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="In the rail"
                note="The rail draws the top rows that have a glyph, with the count as a mark."
            >
                <NavSidebar aria-label="Mail, narrow" collapsed data-testid="tree-nav-rail">
                    <TreeNavSection title="Front desk">
                        <TreeNav v-model:open="railOpen" :rows="desk" current="inbox" />
                    </TreeNavSection>
                </NavSidebar>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Disabled, capped and taking a drop"
                note="Counts past 99 read 99+. A disabled row cannot be followed or dropped on.
                      Drag the part over a row: it is marked, a shut folder opens after a moment,
                      and a drop on Trash is refused. Scrap bin below the tree is a single
                      navigation row that takes a drop too."
            >
                <div class="flex items-start gap-6">
                    <NavSidebar aria-label="Archive" data-testid="tree-nav-states">
                        <TreeNav
                            v-model:open="statesOpen"
                            :rows="states"
                            aria-label="Archive"
                            :can-drop="(row) => row.key !== 'trash-2'"
                            @drop="({ key }) => (dropped = key)"
                        />
                        <NavItem
                            to="/tree-nav?folder=scrap"
                            :can-drop="() => true"
                            @drop="dropped = 'scrap'"
                            >Scrap bin</NavItem
                        >
                    </NavSidebar>
                    <div class="grid gap-2">
                        <span
                            draggable="true"
                            data-testid="tree-nav-chip"
                            class="border-border bg-card text-foreground w-fit cursor-grab rounded-full border px-3 py-1 text-sm"
                            @dragstart="carry"
                            >Rim tape</span
                        >
                        <p class="text-muted-foreground text-sm">Last drop: {{ dropped }}</p>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Two mailboxes, beside the message being written"
                note="A column is not a form control, so it sits beside the form. Each tree has its own heading; a collapsible heading shuts its tree and
                      prints the tree's sum beside its title."
            >
                <div class="border-border flex max-w-[640px] rounded-xl border">
                    <NavSidebar aria-label="Mailboxes" data-testid="tree-nav-sections">
                        <TreeNavSection title="Front desk" collapsible>
                            <TreeNav :rows="desk.slice(0, 3)" current="inbox" />
                        </TreeNavSection>
                        <TreeNavSection v-model:shut="benchShut" title="Bench" collapsible>
                            <TreeNav :rows="bench" />
                        </TreeNavSection>
                    </NavSidebar>
                    <form class="grid flex-1 content-start gap-2 p-4" @submit.prevent>
                        <FormField label="Subject">
                            <Input v-model="subject" />
                        </FormField>
                    </form>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { NavSidebar, TreeNav, TreeNavSection } from '@noix-dev/brix-vue';

&lt;NavSidebar aria-label="Mail"&gt;
    &lt;TreeNavSection title="Front desk" collapsible&gt;
        &lt;TreeNav v-model:open="open" :rows="rows" :current="folder"
            :actions="menuFor" :can-drop="accepts" @drop="move" /&gt;
    &lt;/TreeNavSection&gt;
&lt;/NavSidebar&gt;

`rows` are flat, `{ key, parentKey?, label, to?, count?, countTone?, strong?,
disabled?, icon?, unloaded?, loadError? }`; a row with no `to` emits `select`,
and an `unloaded` folder that opens emits `load-children` with its key.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
