<script setup lang="ts">
import { Card, ContextMenu, FormField, Input, type RowMenuAction } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { DuplicateGlyph, EditGlyph, RemoveGlyph } from '../lib/menuGlyphs';

/** The held wash on a card: the interactive stat tile's hover, while the card's menu is open. */
const HELD_WASH = 'data-[menu-open]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';

const parts = [
    { name: 'Front wheel', detail: 'Rim brake, 28 spokes' },
    { name: 'Rear wheel', detail: 'Disc, 32 spokes' },
    { name: 'Spare tube', detail: '700 x 28' },
];
const done = ref('nothing yet');
const partMenu = (part: string): RowMenuAction[] => [
    { label: 'Rename', icon: EditGlyph, handler: () => (done.value = `rename ${part}`) },
    { label: 'Duplicate', icon: DuplicateGlyph, handler: () => (done.value = `duplicate ${part}`) },
    {
        label: 'Remove',
        icon: RemoveGlyph,
        danger: true,
        handler: () => (done.value = `remove ${part}`),
    },
];
const note = ref('Needs a new rim tape.');
</script>

<template>
    <FamilyPage
        family="context-menu"
        crumb="Structure & overlays · Context menu"
        title="Context menu"
        lead="The row menu on any element: a right-click on it opens the menu at the pointer, and the
              menu key or Shift+F10 opens it at the element's corner. It draws no element of its
              own, and the browser's own menu stays on links, images, fields and selected text."
    >
        <template #variants>
            <DemoBlock
                title="Part cards"
                note="Right-click a card, or focus it and press the menu key. While its menu is open the card keeps its wash; a right-click on another card switches to that card's menu at once."
            >
                <div data-testid="context-menu-cards" class="grid max-w-2xl gap-3 sm:grid-cols-3">
                    <ContextMenu
                        v-for="part in parts"
                        :key="part.name"
                        :actions="partMenu(part.name)"
                    >
                        <Card
                            :data-testid="`part-${part.name}`"
                            tabindex="0"
                            :class="[
                                'focus-visible:ring-ring focus-visible:ring-offset-background p-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                                HELD_WASH,
                            ]"
                        >
                            <span class="block font-medium">{{ part.name }}</span>
                            <span class="text-muted-foreground block text-xs">{{
                                part.detail
                            }}</span>
                        </Card>
                    </ContextMenu>
                </div>
                <p class="text-muted-foreground mt-2 text-sm">Last choice: {{ done }}</p>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="The browser's own menu"
                note="On the link inside this card the browser's menu stays, and so it does on selected text. Everywhere else on the card the part's menu opens."
            >
                <ContextMenu :actions="partMenu('Brake pads')">
                    <Card tabindex="0" :class="['max-w-sm p-4 text-sm', HELD_WASH]">
                        Brake pads, see the
                        <a class="text-primary underline" href="#spec">spec sheet</a>
                    </Card>
                </ContextMenu>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Beside a field"
                note="A field inside a target keeps the browser's menu, so paste still works there. The card takes focus itself, so the ContextMenu key and Shift+F10 reach its menu: a target is focusable, or its actions are reachable elsewhere too."
            >
                <ContextMenu :actions="partMenu('Front wheel')">
                    <Card tabindex="0" :class="['max-w-sm p-4', HELD_WASH]">
                        <FormField label="Workshop note">
                            <Input v-model="note" />
                        </FormField>
                    </Card>
                </ContextMenu>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
