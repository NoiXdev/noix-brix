<script setup lang="ts">
import { moveTreeRow } from '@noix-dev/brix-core';
import {
    Card,
    CardContent,
    FormField,
    SortableTree,
    type SortableTreeAction,
    type SortableTreeMoveRequest,
    type SortableTreeNode,
} from '@noix-dev/brix-vue';
import { defineComponent, h, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import {
    categoryMovable,
    partCategories,
    partCategoriesOpen,
    refuseIntoBrakes,
    storageAreas,
} from '../fixtures/partCategories';

/** A row action's glyph: one 24px stroke path, as the page draws it. */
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
                    'aria-hidden': 'true',
                },
                [h('path', { d })],
            ),
    });
const AddIcon = glyph('M12 5v14M5 12h14');
const RemoveIcon = glyph('M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13');

/** One tree's state: its rows, its open rows and its selection. */
function tree(rows: SortableTreeNode[], open: string[], selected: string | null = null) {
    return { rows: ref(rows.slice()), open: ref(open.slice()), selected: ref(selected) };
}
const page = tree(partCategories, partCategoriesOpen, 'pads');
const card = tree(partCategories, partCategoriesOpen, 'pads');
const rtl = tree(partCategories, partCategoriesOpen);
const refused = tree(partCategories, partCategoriesOpen);
const waiting = tree(partCategories, partCategoriesOpen);
const storage = tree(storageAreas, ['front', 'back']);
const form = tree(partCategories.slice(0, 7), partCategoriesOpen);

const lastAction = ref('');
const actions = (row: SortableTreeNode): SortableTreeAction[] => [
    {
        key: 'add',
        label: 'Add a sub-category',
        icon: AddIcon,
        onSelect: () => (lastAction.value = `Add a sub-category under ${row.label}`),
    },
    {
        key: 'remove',
        label: 'Remove',
        icon: RemoveIcon,
        danger: true,
        onSelect: () => (lastAction.value = `Remove ${row.label}`),
    },
];

/** The caller that keeps every move: it writes the rows. */
const keep = (state: ReturnType<typeof tree>) => (move: SortableTreeMoveRequest) => {
    state.rows.value = moveTreeRow(state.rows.value, move);
};
/** Brakes holds brake parts only: a row from elsewhere is refused there, with the reason. */
function refuse(move: SortableTreeMoveRequest): string | void {
    const reason = refuseIntoBrakes(refused.rows.value, move);
    if (reason !== undefined) return reason;
    refused.rows.value = moveTreeRow(refused.rows.value, move);
}
/** A caller that takes a second and a half to answer, as a server would. */
function wait(move: SortableTreeMoveRequest): Promise<boolean> {
    return new Promise((resolve) =>
        setTimeout(() => {
            waiting.rows.value = moveTreeRow(waiting.rows.value, move);
            resolve(true);
        }, 1500),
    );
}
</script>

<template>
    <FamilyPage
        family="sortable-tree"
        crumb="Data · Sortable tree"
        title="Sortable tree"
        lead="A tree on a page or in a card whose rows a person reorders and moves under any other
              row, a leaf included. The tree is one tab stop: the arrows walk it, Enter selects a
              row, and Space lifts it, the arrows carry it and Space drops it. A pointer drags a row
              by its handle: the top and bottom quarters of a row place it beside, the middle half
              takes it in. Every drop asks the caller, who keeps it, refuses it with a reason or
              answers later."
    >
        <template #variants>
            <DemoBlock
                title="On the page"
                note="Pads is selected: the opaque `--muted` and a 3px `--primary` bar. A row's
                      buttons are pointer targets with no tab stop, mirrored in its menu (Shift+F10),
                      which `Move` heads. Tools cannot be lifted: a lock in the handle's place, and
                      it still takes rows into it."
            >
                <div class="max-w-md">
                    <SortableTree
                        v-model:open="page.open.value"
                        v-model:selected="page.selected.value"
                        label="Part categories"
                        :rows="page.rows.value"
                        :actions="actions"
                        :movable="categoryMovable"
                        @move="keep(page)"
                    />
                    <p
                        data-testid="sortable-tree-last-action"
                        class="mt-2 text-xs text-muted-foreground"
                    >
                        {{ lastAction }}
                    </p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="In a card"
                note="`surface='card'` gives the copy a pointer drags the card's ground. The rows
                      read the same on `--card`."
            >
                <Card class="max-w-md">
                    <CardContent>
                        <SortableTree
                            v-model:open="card.open.value"
                            v-model:selected="card.selected.value"
                            label="Part categories, in a card"
                            surface="card"
                            :rows="card.rows.value"
                            :actions="actions"
                            :movable="categoryMovable"
                            @move="keep(card)"
                        />
                    </CardContent>
                </Card>
            </DemoBlock>

            <DemoBlock
                title="Right to left"
                note="The indent, the chevron, the drop line's dot and the into arrow all start from
                      the start edge; ArrowLeft goes into the row above and ArrowRight out."
            >
                <div dir="rtl" class="max-w-md">
                    <SortableTree
                        v-model:open="rtl.open.value"
                        v-model:selected="rtl.selected.value"
                        label="Part categories, right to left"
                        :rows="rtl.rows.value"
                        @move="keep(rtl)"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="A refused move"
                note="Brakes holds brake parts only. A row from elsewhere dropped in it goes back
                      home, the reason is said and drawn under the tree for 6 seconds or until the
                      next lift."
            >
                <div class="max-w-md">
                    <SortableTree
                        v-model:open="refused.open.value"
                        v-model:selected="refused.selected.value"
                        label="Part categories, Brakes refuses"
                        :rows="refused.rows.value"
                        @move="refuse"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="An answer that waits"
                note="The caller answers after a second and a half. Meanwhile the row is drawn at its
                      new place, `aria-busy`, with the spinner in its buttons' place, and no row can
                      be lifted."
            >
                <div class="max-w-md">
                    <SortableTree
                        v-model:open="waiting.open.value"
                        v-model:selected="waiting.selected.value"
                        label="Part categories, answered later"
                        :rows="waiting.rows.value"
                        :actions="actions"
                        @move="wait"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="An empty tree"
                note="One line in the sortable list's empty look, or the caller's `empty` slot."
            >
                <div class="max-w-md">
                    <SortableTree label="Storage areas, none yet" :rows="[]" />
                </div>
            </DemoBlock>

            <DemoBlock
                title="At 360px and the touch size"
                note="Under `data-brix-control-size='touch'` a row is 44px and a button 36px. Below
                      `sm`, and where there is no hover, the buttons fold into the kebab, which opens
                      the row's menu."
            >
                <div data-brix-control-size="touch" class="max-w-[360px]">
                    <SortableTree
                        v-model:open="storage.open.value"
                        v-model:selected="storage.selected.value"
                        label="Storage areas"
                        :rows="storage.rows.value"
                        :actions="actions"
                        @move="keep(storage)"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="In a form"
                note="A field's label names the tree through `label`, the way a radio group takes
                      its `groupLabel`: a tree is not a labelable element."
            >
                <div class="max-w-md">
                    <FormField label="Where the new part goes">
                        <template #default>
                            <SortableTree
                                v-model:open="form.open.value"
                                v-model:selected="form.selected.value"
                                label="Where the new part goes"
                                :rows="form.rows.value"
                                @move="keep(form)"
                            />
                        </template>
                    </FormField>
                </div>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
