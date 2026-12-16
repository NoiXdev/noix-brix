<script setup lang="ts">
import { safeHref, USER_MENU_LABELS } from '@noix-dev/brix-core';
import { computed, useAttrs, useId } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import EngineChild from '../../lib/EngineChild.vue';
import type { PlainButtonPassThrough } from '../../lib/passThrough';
import { useLinkDoor } from '../../lib/routerLink';
import type { DrawnLink } from '../../lib/routerLink';
import {
    MenuContent,
    MenuItem,
    MenuLabel,
    MenuRadioGroup,
    MenuRadioItem,
    MenuRoot,
    MenuSeparator,
    MenuTrigger,
    menuItemHintClass,
    menuLabelClass,
} from '../menu';
import { ChevronsUpDownIcon, ExternalLinkIcon } from '../icon';
import { RecordAvatar } from '../record-avatar';
import { leavesSite, opensNewTab } from './outsideLink';
import type { UserMenuItem } from './userMenuItem';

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
 * with the trigger's own, and the trigger's `type`, `data-slot`, `data-trigger` (`row` or
 * `avatar`, which of the two is drawn) and accessible name stay the family's. The panel is not
 * reachable from outside, which is the same call `Dropdown` makes.
 *
 * A hint on a **disabled** row drops the quiet ink and keeps the size, for the reason
 * `RowActions` gives and `DropdownItems` repeats: the row is already at `opacity-50`.
 *
 * THE HINT IS NAMED. A row that draws a hint carries `aria-describedby` pointing at it, as the
 * rows of `RowActions` and `Dropdown` do, whether or not the row is disabled: a disabled row is
 * skipped by the arrow keys, so the reason it gives would otherwise reach only a pointer. The id
 * is built from the instance's `useId` and the row's position, never from the row's `id` (which
 * is the consumer's and may hold a space), so two instances on a page never share one.
 *
 * LINK AND RADIO ROWS (`UserMenuItem`). A `link` row is the menu row drawn as-child over an
 * anchor: `to` through the door the navigation row uses (`lib/routerLink.ts`), `href` always a
 * plain anchor whose address passes core's `safeHref` (http, https or a relative path; anything
 * else, `javascript:`, `mailto:` and `tel:` included, draws the row with no `href`). A row with
 * `download` draws the attribute (empty for `true`, the file name for a string), may also name a
 * `blob:` address, and is a plain anchor even with `to`, because a router link cannot save a file. A `radio` row is a heading over a set of options, drawn with `MenuRadioGroup`,
 * `MenuLabel` and `MenuRadioItem`, and reports through `choose`. A row with no `kind` is today's
 * action row. `side` and `align` place the panel; they default to below the trigger, aligned to
 * its end, as before.
 *
 * THE ROW TRIGGER (`trigger="row"`) is for a navigation column's footer: a full-width button of a
 * 28px avatar, the name, the quiet line and an up-down chevron, on `--sidebar` with
 * `--sidebar-accent` under the pointer and while the menu is open, and the navigation row's inset
 * focus ring (the button sits flush in the column, where an outset ring would clip). It is named
 * by `name` alone and described by `secondary`, after a consumer's own `aria-describedby` ids,
 * which are kept. Without `side` it opens upward, since a footer
 * sits at the foot of the column. A column that collapses to its rail passes `trigger="avatar"`
 * while it is collapsed (the footer slot is handed `collapsed`). The default is `avatar`, today's
 * round trigger.
 *
 * OUTSIDE LINKS. A link row whose `href` leaves the page's site (an `http` or `https` address on
 * another origin) draws the external glyph after its label, hidden from assistive technology; a
 * link row whose `target` is `_blank` adds ", opens in a new tab" (`menuLinkNewTab`) to its name
 * in a visually hidden span. A `to` row, a row on the page's own origin and a malformed address
 * draw neither.
 *
 * THE APPEARANCE SWITCH is a recipe, not a prop: a `radio` row "Appearance" of light, dark and
 * system, whose value the application reads from core (`initTheme`) and applies on `choose`
 * (`applyTheme`). A radio row keeps the menu open. The menu imports nothing of core's appearance.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<
    {
        /**
         * The person's name: it names the trigger, heads the menu and gives the initials without an
         * image.
         */
        name: string;
        /** The quiet line under the name: a role, an address, a tenant. */
        secondary?: string;
        /** An image for the identity; initials are drawn from `name` when absent. */
        image?: string;
        /**
         * The menu's rows, in order: each an `id`, a `label`, and optionally a hint or disabled. A row
         * may also be a `link` or a `radio` row (see `UserMenuItem`).
         */
        items: UserMenuItem[];
        /** The row for leaving, drawn apart and in the destructive ink. */
        leave?: { id: string; label: string };
        /** The side of the trigger the panel opens on. Below it when absent. */
        side?: 'top' | 'right' | 'bottom' | 'left';
        /** How the panel lines up with the trigger along that side. Its end when absent. */
        align?: 'start' | 'center' | 'end';
        /**
         * The trigger's shape: `avatar` (today's round avatar) or `row`, the full-width row of a
         * navigation column's footer, which opens upward when `side` is absent.
         */
        trigger?: 'avatar' | 'row';
    } & /* @vue-ignore */ Omit<PlainButtonPassThrough, 'name' | 'type'>
>();

const emit = defineEmits<{
    /** Called with the id of the row chosen, the leaving row's included. */
    (e: 'select', id: string): void;
    /** Called with a `radio` row's id and the value of the option chosen in it. */
    (e: 'choose', id: string, value: string): void;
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
// win every name but the ones the family owns (`TRIGGER_OWNS`), as they did on the button, and
// the consumer's class still comes first in the class list.
// `aria-describedby` is the family's because it joins the consumer's ids with the secondary line's
// (`describedBy`), so neither takes the other out. `data-trigger` names which of the two triggers
// is drawn, `row` or `avatar`, for the touch size to tell them apart beside the slot they share.
const TRIGGER_OWNS = ['data-slot', 'data-trigger', 'aria-label', 'aria-describedby', 'type'];
const attrs = useAttrs();
/** The consumer's description ids, then the row trigger's secondary line, space-separated. */
function describedBy(): string | undefined {
    const own = attrs['aria-describedby'];
    const ids = [
        typeof own === 'string' ? own.trim() : '',
        props.trigger === 'row' && props.secondary ? secondaryId : '',
    ];
    return ids.filter(Boolean).join(' ') || undefined;
}
/** What the consumer passed, but its class, which the template writes ahead of the family's. */
function consumerAttrs(): Record<string, unknown> {
    return Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class'));
}

// The application's link door, else its registered RouterLink, else a plain anchor:
// `lib/routerLink.ts` is the one door.
const linkDoor = useLinkDoor();
type LinkRow = Extract<UserMenuItem, { kind: 'link' }>;
/** What a link row is drawn with: the door for `to`, a plain anchor for `href`, none disabled. */
function linkOf(item: LinkRow): DrawnLink & { rel?: string } {
    const rel =
        item.target !== undefined && item.target !== '' && item.target.toLowerCase() !== '_self'
            ? 'noopener noreferrer'
            : undefined;
    const none = { is: 'a' as const, bind: {}, on: {}, router: false, rel };
    if (item.disabled === true) return none;
    const saves = item.download !== undefined && item.download !== false;
    if (item.to !== undefined) {
        // A row that saves a file, or opens another tab, is a plain anchor: a router link cannot
        // save one. A route object no link can be drawn for draws no destination.
        const link = linkDoor(item.to, {
            target: item.target,
            download: saves ? (item.download as true | string) : undefined,
        });
        return link === null ? none : { ...link, rel };
    }
    const download: Record<string, string> = saves
        ? { download: item.download === true ? '' : String(item.download) }
        : {};
    // An `href` from a record goes through core's rule: a refused address draws no destination,
    // and a download may also be a `blob:` address.
    const href = safeHref(item.href, saves ? 'download' : 'link');
    return { ...none, bind: href === null ? {} : { href, ...download } };
}

const labels = useFamilyLabels(USER_MENU_LABELS);
const row = computed(() => props.trigger === 'row');
/** The quiet line's id, which a row trigger is described by. */
const secondaryId = `${uid}-secondary`;
const ROW_TRIGGER_CLASS =
    'group/user text-sidebar-foreground hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent flex w-full items-center gap-[9px] rounded-lg px-2 py-1.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';
const AVATAR_TRIGGER_CLASS =
    'focus-visible:ring-ring focus-visible:ring-offset-background rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-2';
/**
 * What a link row draws after its label: the external glyph and the new-tab words, through a
 * `v-for` so a row with neither renders no placeholder and keeps the markup it had.
 */
function linkMarks(item: LinkRow): ('outside' | 'new-tab')[] {
    const marks: ('outside' | 'new-tab')[] = [];
    if (item.to === undefined && leavesSite(safeHref(item.href) ?? undefined))
        marks.push('outside');
    if (opensNewTab(item.target)) marks.push('new-tab');
    return marks;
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
                :data-trigger="row ? 'row' : 'avatar'"
                :aria-label="name"
                :aria-describedby="describedBy()"
                :class="[attrs.class, row ? ROW_TRIGGER_CLASS : AVATAR_TRIGGER_CLASS]"
            >
                <template v-if="row">
                    <RecordAvatar
                        shape="round"
                        :src="image"
                        :initials="initials"
                        class="size-7 text-[11px]"
                    />
                    <span class="grid min-w-0 flex-1">
                        <span class="truncate text-[13px] font-semibold">{{ name }}</span>
                        <span
                            v-if="secondary"
                            :id="secondaryId"
                            class="text-muted-foreground group-hover/user:text-sidebar-accent-foreground group-data-[state=open]/user:text-sidebar-accent-foreground truncate text-[11px]"
                            >{{ secondary }}</span
                        >
                    </span>
                    <ChevronsUpDownIcon class="text-muted-foreground size-[15px]" />
                </template>
                <RecordAvatar
                    v-else
                    shape="round"
                    :src="image"
                    :initials="initials"
                    class="size-8 text-xs"
                />
            </EngineChild>
        </MenuTrigger>
        <MenuContent :side="side ?? (row ? 'top' : 'bottom')" :align="align ?? 'end'">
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
            <template v-for="(item, index) in items" :key="item.id">
                <MenuRadioGroup
                    v-if="item.kind === 'radio'"
                    data-slot="user-menu-radio"
                    :data-testid="`user-menu-${item.id}`"
                    :model-value="item.value"
                    @update:model-value="emit('choose', item.id, String($event))"
                >
                    <MenuLabel :class="menuLabelClass">{{ item.label }}</MenuLabel>
                    <MenuRadioItem
                        v-for="option in item.options"
                        :key="option.value"
                        :value="option.value"
                        :disabled="option.disabled"
                    >
                        {{ option.label }}
                    </MenuRadioItem>
                </MenuRadioGroup>
                <MenuItem
                    v-else-if="item.kind === 'link'"
                    as-child
                    :disabled="item.disabled"
                    :aria-describedby="item.hint ? hintId(index) : undefined"
                    @select="emit('select', item.id)"
                >
                    <component
                        :is="linkOf(item).is"
                        v-bind="{ ...linkOf(item).bind, ...linkOf(item).on }"
                        :data-testid="`user-menu-${item.id}`"
                        :target="item.target"
                        :rel="linkOf(item).rel"
                    >
                        <span>{{ item.label }}</span>
                        <template v-for="mark in linkMarks(item)" :key="mark">
                            <ExternalLinkIcon
                                v-if="mark === 'outside'"
                                aria-hidden="true"
                                class="size-3.5 opacity-80"
                            />
                            <span v-else class="sr-only">, {{ labels.menuLinkNewTab }}</span>
                        </template>
                        <span
                            v-if="item.hint"
                            :id="hintId(index)"
                            data-slot="user-menu-hint"
                            :class="hintClass(item.disabled)"
                        >
                            {{ item.hint }}
                        </span>
                    </component>
                </MenuItem>
                <MenuItem
                    v-else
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
            </template>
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
