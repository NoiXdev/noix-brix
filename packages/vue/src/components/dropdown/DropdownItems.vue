<script setup lang="ts">
import {
    MenuCheckboxItem,
    MenuGroup,
    MenuItem,
    MenuLabel,
    MenuRadioGroup,
    MenuRadioItem,
    MenuSeparator,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    menuItemHintClass,
    menuLabelClass,
} from '../menu';
import { menuHref } from '@noix-dev/brix-core';
import { useId } from 'vue';
import { useAnchorDoor, type DrawnLink } from '../../lib/routerLink';
import type { DropdownItem } from './dropdown';

/**
 * One list of a `Dropdown`'s items, drawn from the `menu/` parts and nothing else. It is its own
 * component because a `heading` wraps a list and a `sub` holds one, so drawing a list means
 * drawing lists: the template renders itself for each nested `items` array, and `Dropdown.vue`
 * is left with the trigger and the panel. It is not exported from the barrel; the family's
 * public surface is `Dropdown` and the `DropdownItem` type.
 *
 * KEYS. A row with a `testid` is keyed on it, and every other entry on its position. A label
 * would collide (two "Delete" rows in two groups are ordinary), and a position alone lets Vue
 * move one row's danger ink, disabled state and focus onto a neighbour when the list changes,
 * which is the reason `RowAction.testid` doubles as a key.
 *
 * A TICKABLE ROW KEEPS THE PANEL OPEN unless its `closeOnSelect` is set: reka closes a menu after
 * any `select` that is not default-prevented, and the canonical tickable menu is a column or
 * filter list where several rows are ticked in a row. A radio list is left to close, since
 * picking the one option ends the choice.
 *
 * LINK ROWS. A `link` item is the menu row drawn as-child over an anchor, resolved by
 * `useAnchorDoor`, as `RowActions` draws its link rows: an in-app path goes to the application's
 * link door, else its `RouterLink`, anything else (an absolute address, a new tab, a download) is a plain anchor, so a
 * modified or middle press is the browser's, and `_blank` adds `rel="noopener"`. A disabled row,
 * and one whose `href` is empty or can run script (`@noix-dev/brix-core`'s `menuHref`), is drawn
 * disabled with no `href`, because a browser follows a disabled anchor that has one.
 *
 * COLOUR. A `danger` row is `text-destructive`, the ink `RowActions` uses, and only while it is
 * enabled: the shared disabled form is `opacity-50` over the ordinary ink, and a tinted disabled
 * row would read as a different kind of unavailable. The highlighted ink wins over it by the
 * row's own `data-highlighted:text-accent-foreground`, which is what keeps the label legible on
 * the accent wash.
 */
defineProps<{ items: DropdownItem[] }>();

/**
 * This list's own prefix for hint ids. Every nested list is another instance and so takes
 * another prefix: a key is only unique within its list, and one prefix shared down the tree
 * gave a hinted row at index 0 of a sub-menu the id of the one at index 0 above it, so its
 * `aria-describedby` named the wrong row's hint. (`useId` is also unique across dropdowns.)
 */
const uid = useId();

/** A new `DropdownItem` kind that is not drawn above is a type error here, not a blank row. */
function unreachable(item: never): never {
    throw new Error(`a dropdown item of an unknown kind: ${JSON.stringify(item)}`);
}

/** The render key: the `testid` where there is one, the position otherwise. */
function keyOf(item: DropdownItem, index: number): string {
    return 'testid' in item && item.testid !== undefined ? `t:${item.testid}` : `i:${index}`;
}

/**
 * A hint's own id, so the row can point `aria-describedby` at it. It is built from the position
 * and never from the `testid`: `aria-describedby` is a list of ids separated by spaces, and a
 * consumer string interpolated into one (`'delete job'`) names two ids that do not exist and
 * unlinks the hint without a sound. The `testid` stays the render key only.
 */
function hintId(index: number): string {
    return `${uid}-hint-i:${index}`;
}

/**
 * A hinted row's label id, built the same way. The row is named by its label alone
 * (`aria-labelledby`), so the hint beside it is its description and not also part of its name.
 */
function labelId(index: number): string {
    return `${uid}-label-i:${index}`;
}

/**
 * The quiet text beside a label. On a disabled row it drops the quiet ink and keeps the size:
 * the row is already at `opacity-50`, and muted ink under that fade is the pairing `RowActions`
 * measured and avoided (see `hintClass` in `row-actions/RowActions.vue` for the figures, which
 * are not restated here).
 */
function hintClass(disabled: boolean | undefined): string {
    return disabled === true ? 'text-[11px]' : menuItemHintClass;
}

type LinkItem = Extract<DropdownItem, { kind: 'link' }>;

const anchorDoor = useAnchorDoor();

/** Whether a link row can be followed: enabled, and with somewhere to go. */
function linkLive(item: LinkItem): boolean {
    return item.disabled !== true && menuHref(item.href) !== null;
}

/** What a link row is drawn with; a row that cannot be followed is an anchor with no `href`. */
function linkDoor(item: LinkItem): DrawnLink {
    if (!linkLive(item)) return { is: 'a', bind: {}, on: {}, router: false };
    return anchorDoor(item.href, { target: item.target, download: item.download });
}

/** reka reports `true`, `false` or `'indeterminate'`; the item model has no third state. */
function ticked(next: boolean | 'indeterminate'): boolean {
    return next === true;
}
</script>

<template>
    <template v-for="(item, index) in items" :key="keyOf(item, index)">
        <MenuItem
            v-if="item.kind === 'action'"
            :data-testid="item.testid"
            :disabled="item.disabled"
            :class="item.danger === true && item.disabled !== true ? 'text-destructive' : undefined"
            :aria-labelledby="item.hint === undefined ? undefined : labelId(index)"
            :aria-describedby="item.hint === undefined ? undefined : hintId(index)"
            @select="item.handler()"
        >
            <span :id="item.hint === undefined ? undefined : labelId(index)">{{ item.label }}</span>
            <span
                v-if="item.hint !== undefined"
                :id="hintId(index)"
                :class="hintClass(item.disabled)"
            >
                {{ item.hint }}
            </span>
        </MenuItem>

        <MenuItem
            v-else-if="item.kind === 'link'"
            as-child
            :data-testid="item.testid"
            :disabled="!linkLive(item)"
            :class="item.danger === true && linkLive(item) ? 'text-destructive' : undefined"
            :aria-labelledby="item.hint === undefined ? undefined : labelId(index)"
            :aria-describedby="item.hint === undefined ? undefined : hintId(index)"
        >
            <component
                :is="linkDoor(item).is"
                v-bind="{ ...linkDoor(item).bind, ...linkDoor(item).on }"
            >
                <span :id="item.hint === undefined ? undefined : labelId(index)">{{
                    item.label
                }}</span>
                <span
                    v-if="item.hint !== undefined"
                    :id="hintId(index)"
                    :class="hintClass(!linkLive(item))"
                >
                    {{ item.hint }}
                </span>
            </component>
        </MenuItem>

        <MenuSeparator v-else-if="item.kind === 'separator'" />

        <MenuGroup v-else-if="item.kind === 'heading'">
            <MenuLabel :class="menuLabelClass">{{ item.label }}</MenuLabel>
            <DropdownItems :items="item.items" />
        </MenuGroup>

        <MenuRadioGroup
            v-else-if="item.kind === 'radio'"
            :model-value="item.value"
            @update:model-value="item.onSelect(String($event))"
        >
            <MenuRadioItem
                v-for="option in item.options"
                :key="option.value"
                :value="option.value"
                :disabled="option.disabled"
            >
                {{ option.label }}
            </MenuRadioItem>
        </MenuRadioGroup>

        <MenuCheckboxItem
            v-else-if="item.kind === 'check'"
            :model-value="item.checked"
            :data-testid="item.testid"
            :disabled="item.disabled"
            @select="
                (event: Event) => {
                    if (item.closeOnSelect !== true) event.preventDefault();
                }
            "
            @update:model-value="item.onChange(ticked($event))"
        >
            {{ item.label }}
        </MenuCheckboxItem>

        <MenuSub v-else-if="item.kind === 'sub'">
            <MenuSubTrigger :disabled="item.disabled">{{ item.label }}</MenuSubTrigger>
            <MenuSubContent>
                <DropdownItems :items="item.items" />
            </MenuSubContent>
        </MenuSub>

        <template v-else>{{ unreachable(item) }}</template>
    </template>
</template>
