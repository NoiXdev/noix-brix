<script setup lang="ts">
import { computed, useAttrs, useId } from 'vue';
import EngineChild from '../../lib/EngineChild.vue';
import {
    MenuContent,
    MenuItem,
    MenuRoot,
    MenuSeparator,
    MenuTrigger,
    menuItemHintClass,
} from '../menu';
import { RecordAvatar } from '../record-avatar';

/**
 * The person's account at the edge of the shell: a round avatar that opens a panel with who
 * they are, a few rows, and, set apart at the bottom, the row for leaving.
 *
 * **It composes the package's `menu/` family and nothing private.** The root, trigger, panel,
 * rows and separator are the published parts, so the keyboard contract a menu promises to
 * assistive technology (ArrowDown opens it with focus on the first enabled row, the arrow keys
 * move and stop at the ends, Home and End jump, Enter chooses, Escape closes and hands focus
 * back) is supplied by them and not rebuilt here. There is no close helper of our own, on
 * purpose: one that returns focus to the trigger unconditionally yanks focus back from
 * whatever the person clicked elsewhere on the page. The menu parts hand focus back only when
 * the menu was closed from the inside, **and only when the menu is not modal**: a modal menu
 * swallows the outside click (the page behind is inert), so nothing else was clicked and the
 * trigger is where focus belongs. A header menu should not swallow it, because the person who
 * clicks another control means to use it with that one click, so the root is `modal=false` and
 * the control they clicked keeps the focus it took. What it costs is named here so no one has to
 * rediscover it: the body keeps scrolling behind the open panel, and a press outside lands on
 * whatever it hit instead of being spent on closing the menu. A pointer click opens the panel with
 * focus on the panel itself, and ArrowDown moves from there to the first row; ArrowDown on the
 * trigger opens onto that row directly.
 *
 * **The avatar is round here, and this is the one case `RecordAvatar`'s own docblock makes
 * room for.** That component argues a circle reads as a person's account, so a record gets a
 * rounded square; this stands for exactly a person's account, so it takes `shape="round"`,
 * in the trigger and in the identity alike.
 *
 * The identity is the picture, the name and the quiet line under it. Initials are drawn from
 * the name (the first letter of its first two words) when there is no image: the caller
 * derives nothing. The trigger shows the avatar only and is named for the person.
 *
 * Application state enters by props and leaves by events: it knows no store, route or sign-out
 * call. `select` carries the id of the row chosen, the leaving row's included; a disabled row
 * reports nothing. The leaving row is the destructive ink at rest, and while highlighted it
 * takes the menu's ordinary highlighted ink (the menu rows' own classes decide that, as
 * `RowActions`'s danger row does).
 *
 * ATTRIBUTES go to the trigger, which is the only element this family owns on the page: the
 * root is the menu's own, which draws no element, so a consumer's `class`, `id`, `data-*` and
 * `aria-*` would otherwise land nowhere (and Vue would warn about a fragment root). They merge
 * with the trigger's own, and the trigger's `type`, `data-slot` and accessible name stay the
 * family's. The panel is not reachable from outside, which is the same call `Dropdown` makes.
 *
 * A hint on a **disabled** row drops the quiet ink and keeps the size, for the reason
 * `RowActions` gives and `DropdownItems` repeats: the row is already at `opacity-50`.
 *
 * THE HINT IS NAMED. A row that draws a hint carries `aria-describedby` pointing at it, as the
 * rows of `RowActions` and `Dropdown` do, whether or not the row is disabled: a disabled row is
 * skipped by the arrow keys, so the reason it gives would otherwise reach only a pointer. The id
 * is built from the instance's `useId` and the row's position, never from the row's `id` (which
 * is the consumer's and may hold a space), so two instances on a page never share one.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<{
    /**
     * The person's name: it names the trigger, heads the menu and gives the initials without an
     * image.
     */
    name: string;
    /** The quiet line under the name: a role, an address, a tenant. */
    secondary?: string;
    /** An image for the identity; initials are drawn from `name` when absent. */
    image?: string;
    /** The menu's rows, in order: each an `id`, a `label`, and optionally a hint or disabled. */
    items: { id: string; label: string; hint?: string; disabled?: boolean }[];
    /** The row for leaving, drawn apart and in the destructive ink. */
    leave?: { id: string; label: string };
}>();

const emit = defineEmits<{
    /** Called with the id of the row chosen, the leaving row's included. */
    (e: 'select', id: string): void;
    /** Called with what the menu asks for as it opens and closes. The menu keeps its own state. */
    (e: 'update:open', open: boolean): void;
}>();

/** This instance's prefix for hint ids, so two menus on a page never share one. */
const uid = useId();

/** A hint's own id, so the row can point `aria-describedby` at it. */
function hintId(index: number): string {
    return `${uid}-hint-i:${index}`;
}

/**
 * The quiet text beside a label. On a disabled row it is the row's own ink at the row's own fade
 * and nothing more: muted ink under `opacity-50` is the pairing `RowActions` measured and
 * rejected (see `hintClass` in `row-actions/RowActions.vue` for the figures, which are not
 * restated here).
 */
function hintClass(disabled: boolean | undefined): string {
    return disabled === true ? 'text-[11px]' : menuItemHintClass;
}

// The engine's trigger is drawn as-child over `EngineChild`, which draws the button and runs a
// consumer's handler before the engine's on it (`lib/EngineChild.vue`). The consumer's attributes
// win every name but the three the family owns (`TRIGGER_OWNS`), as they did on the button, and
// the consumer's class still comes first in the class list.
const TRIGGER_OWNS = ['data-slot', 'aria-label', 'type'];
const attrs = useAttrs();
/** What the consumer passed, but its class, which the template writes ahead of the family's. */
function consumerAttrs(): Record<string, unknown> {
    return Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class'));
}

const initials = computed(() =>
    props.name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => Array.from(word)[0]?.toUpperCase() ?? '')
        .join(''),
);
</script>

<template>
    <MenuRoot :modal="false" @update:open="(open: boolean) => emit('update:open', open)">
        <MenuTrigger as-child>
            <EngineChild
                as="button"
                :consumer="consumerAttrs()"
                :own-wins="TRIGGER_OWNS"
                type="button"
                data-slot="user-menu-trigger"
                :aria-label="name"
                :class="[
                    attrs.class,
                    'focus-visible:ring-ring focus-visible:ring-offset-background rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                ]"
            >
                <RecordAvatar
                    shape="round"
                    :src="image"
                    :initials="initials"
                    class="size-8 text-xs"
                />
            </EngineChild>
        </MenuTrigger>
        <MenuContent>
            <div data-slot="user-menu-identity" class="flex items-center gap-3 px-2.5 py-2">
                <RecordAvatar shape="round" :src="image" :initials="initials" class="size-10" />
                <div class="min-w-0">
                    <div class="text-popover-foreground truncate text-[13px] font-semibold">
                        {{ name }}
                    </div>
                    <div
                        v-if="secondary"
                        data-slot="user-menu-secondary"
                        class="text-muted-foreground truncate text-[11px]"
                    >
                        {{ secondary }}
                    </div>
                </div>
            </div>
            <MenuSeparator v-if="items.length > 0" />
            <MenuItem
                v-for="(item, index) in items"
                :key="item.id"
                :data-testid="`user-menu-${item.id}`"
                :disabled="item.disabled"
                :aria-describedby="item.hint ? hintId(index) : undefined"
                @select="emit('select', item.id)"
            >
                <span>{{ item.label }}</span>
                <span
                    v-if="item.hint"
                    :id="hintId(index)"
                    data-slot="user-menu-hint"
                    :class="hintClass(item.disabled)"
                >
                    {{ item.hint }}
                </span>
            </MenuItem>
            <template v-if="leave">
                <MenuSeparator />
                <MenuItem
                    :data-testid="`user-menu-${leave.id}`"
                    class="text-destructive"
                    @select="emit('select', leave.id)"
                >
                    <span>{{ leave.label }}</span>
                </MenuItem>
            </template>
        </MenuContent>
    </MenuRoot>
</template>
