<script setup lang="ts">
import type { CSSProperties } from 'vue';
import { cn } from '../../lib/cn';
import type { DrawnLink } from '../../lib/routerLink';
import { Checkbox } from '../checkbox';
import type { RowMenuAction } from '../row-actions/rowActions';
import RowActionsMenu from '../row-actions/RowActionsMenu.vue';
import { Tooltip } from '../tooltip';
import {
    TILE,
    TILE_CELL,
    TILE_CHOSEN,
    TILE_CURRENT,
    TILE_DRAGGED,
    TILE_DROP,
    TILE_FOOT,
    TILE_HOVER,
    TILE_LINK,
    TILE_MENU,
    TILE_OPENS,
    TILE_PICTURE,
    TILE_PLATE,
    TILE_PREVIEW,
    TILE_SECONDARY,
    TILE_SECONDARY_DROP,
    TILE_TEXT,
    TILE_TITLE,
} from './tileGridClasses';

/**
 * One tile of a `TileGrid`: a grid row with one cell that holds the picture, the box on its plate,
 * the words and the menu button. Private to the family: every press, key and drag on it is the
 * grid's, which finds the tile by `data-tile-key`. None of its controls is a tab stop; the tile is.
 */
defineProps<{
    /** The tile's key as text, which the grid finds it by. */
    tileKey: string;
    /** The prefix of the ids of its words. */
    id: string;
    /** The tile's place in the whole list, from 1. */
    place: number;
    stop: boolean;
    current: boolean;
    /** `null` where nothing can be chosen. */
    chosen: boolean | null;
    /** Whether this tile may be chosen. */
    choosable: boolean;
    boxLabel: string;
    opens: boolean;
    marked: boolean;
    dragged: boolean;
    draggable: boolean;
    previewStyle: CSSProperties;
    /** Whether the grid's tiles have a second line, and whether this one says anything on it. */
    second: boolean;
    secondShown: boolean;
    link: DrawnLink | null;
    actions: RowMenuAction[];
    menuLabel: string;
    menuOpen: boolean;
    menuPoint: { x: number; y: number } | null;
    /** The tile's element, for the menu to hand the focus back to. */
    self: () => HTMLElement | null;
    /** The whole title, while it is cut short. */
    cut: string | null;
}>();
const emit = defineEmits<{
    menuOpen: [open: boolean];
    menuPoint: [point: { x: number; y: number } | null];
}>();
defineSlots<{
    preview?: () => unknown;
    title?: () => unknown;
    secondary?: () => unknown;
}>();
defineOptions({ inheritAttrs: false });
</script>

<template>
    <Tooltip as="description" :disabled="cut === null || menuOpen">
        <template #trigger>
            <div
                role="row"
                data-slot="tile-grid-tile"
                :data-tile-key="tileKey"
                :data-state="chosen === true ? 'selected' : undefined"
                :data-menu-open="menuOpen ? '' : undefined"
                :data-drop="marked ? '' : undefined"
                :tabindex="stop ? 0 : -1"
                :aria-rowindex="place"
                :aria-selected="chosen === null || !choosable ? undefined : chosen"
                :aria-current="current ? 'true' : undefined"
                :aria-labelledby="secondShown ? `${id}-title ${id}-second` : `${id}-title`"
                :draggable="draggable || undefined"
                :class="
                    cn(
                        TILE,
                        TILE_HOVER,
                        opens && TILE_OPENS,
                        chosen === true && TILE_CHOSEN,
                        current && TILE_CURRENT,
                        marked && TILE_DROP,
                        dragged && TILE_DRAGGED,
                    )
                "
            >
                <div role="gridcell" data-slot="tile-grid-cell" :class="TILE_CELL">
                    <div :class="TILE_PICTURE">
                        <div
                            data-slot="tile-grid-preview"
                            :class="TILE_PREVIEW"
                            :style="previewStyle"
                        >
                            <slot name="preview" />
                        </div>
                        <label
                            v-if="chosen !== null"
                            data-slot="tile-grid-plate"
                            data-selection-cell=""
                            :class="TILE_PLATE"
                        >
                            <Checkbox
                                tabindex="-1"
                                :model-value="chosen"
                                :disabled="!choosable"
                                :aria-label="boxLabel"
                            />
                        </label>
                    </div>
                    <div data-slot="tile-grid-foot" :class="TILE_FOOT">
                        <div :class="TILE_TEXT">
                            <span
                                v-if="link === null"
                                :id="`${id}-title`"
                                data-slot="tile-grid-title"
                                :class="TILE_TITLE"
                                ><slot name="title"
                            /></span>
                            <component
                                :is="link.is"
                                v-else
                                v-bind="{ ...link.bind, ...link.on }"
                                :id="`${id}-title`"
                                tabindex="-1"
                                :draggable="draggable ? false : undefined"
                                data-slot="tile-grid-title"
                                :class="cn(TILE_TITLE, TILE_LINK)"
                                ><slot name="title"
                            /></component>
                            <span
                                v-if="second"
                                :id="`${id}-second`"
                                data-slot="tile-grid-secondary"
                                :class="cn(TILE_SECONDARY, marked && TILE_SECONDARY_DROP)"
                                ><slot name="secondary"
                            /></span>
                        </div>
                        <span v-if="actions.length > 0" data-actions-cell="" class="contents">
                            <RowActionsMenu
                                :actions="actions"
                                :menu-label="menuLabel"
                                :open="menuOpen"
                                :point="menuPoint"
                                :return-focus="self"
                                @update:open="emit('menuOpen', $event)"
                                @update:point="emit('menuPoint', $event)"
                            >
                                <template #trigger>
                                    <button
                                        type="button"
                                        tabindex="-1"
                                        data-slot="tile-grid-menu"
                                        :aria-label="menuLabel"
                                        :class="TILE_MENU"
                                    >
                                        ⋮
                                    </button>
                                </template>
                            </RowActionsMenu>
                        </span>
                    </div>
                </div>
            </div>
        </template>
        <template #content>{{ cut }}</template>
    </Tooltip>
</template>
