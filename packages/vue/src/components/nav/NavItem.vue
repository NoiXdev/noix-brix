<script setup lang="ts">
import type { VNode } from 'vue';
import {
    Comment,
    Fragment,
    Text,
    computed,
    inject,
    onActivated,
    onBeforeUnmount,
    onDeactivated,
    ref,
    useAttrs,
    useSlots,
    watch,
} from 'vue';
import { isNavCount } from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import { anchorOptionsOf, useLinkDoor, type DrawnLink } from '../../lib/routerLink';
import { NAV_CHAIN } from './navChain';
import {
    NAV_RAIL_NUMBER_MAX,
    navCountClass,
    navCountToneClass,
    navIconClass,
    navIconCurrentClass,
    navIconRailClass,
    navIconRestClass,
    navLabelClass,
    navRowBarlessClass,
    navRowClass,
    navRowCollapsedClass,
    navRowCurrentClass,
    navRowDepthClass,
    navRowDropClass,
    navRowInteractiveClass,
    navRailDotClass,
    navRailDotToneClass,
    navRailNumberClass,
} from './navClasses';
import type { NavCountTone } from './navNode';
import {
    NAV_COLLAPSED,
    NAV_COUNTS,
    NAV_COUNT_CAP,
    NAV_DEPTH,
    NAV_DRAWER,
    NAV_FOLLOWED,
    NAV_GROUP,
    followsInPlace,
} from './navRegistry';
import type { NavEntry } from './navRegistry';
import type { LinkPassThrough } from '../../lib/passThrough';
import type { NavItemProps } from './props';
import { useRowDrop } from './useRowDrop';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * One row of the navigation column. With `to` it is a link drawn through the application's link
 * door (`createLinkDoor`, `provideLinkDoor`): the door's component, which must pass the row's
 * class, attributes and listeners on to its anchor; with no door, the consumer's registered
 * `RouterLink` where there is one (handed `to`), otherwise a plain anchor (handed `href`). `to`
 * may be a route object, which only a door's component or its `href` can draw; an address
 * outside the application, a `target` other than `_self` and a `download` are always a plain
 * anchor. Without `to`, or with a route object no link can be drawn for, it is a
 * non-interactive `div`, so a dead anchor takes no tab stop.
 *
 * A ROW IN A RAIL NEEDS AN ICON: the label is dropped from view there, so a row with no `#icon`
 * draws an empty box. The name it keeps instead comes from `label`, or from the default slot's
 * TEXT — and the second half has a hole, so it is stated as a limit and not as a guarantee.
 * `textOf` below descends Text nodes, fragments and arrays; a COMPONENT vnode yields nothing,
 * which is the ordinary i18n idiom (`<NavItem to="/a"><Trans /></NavItem>`). Such a row in a rail
 * has no accessible name at all: no `aria-label`, no `title`, no hidden text — and a shut
 * ancestor then prints a bare `·`, because the empty string it registers is not `undefined` and
 * `NavGroup`'s `??` fallback never fires. **`label` IS REQUIRED whenever the row's content is
 * anything but text**, and development warns when a rail row can derive no name (below), on
 * `Dialog`'s precedent for the same kind of silent miss.
 *
 * WHAT THE ROW DOES NOT TAKE FROM `$attrs`. `aria-current`, `aria-label` and `title` are bound
 * after it, so the explicit bindings win — INCLUDING when they are `undefined`, which discards a
 * consumer's own value rather than falling back to it. Do not flip the order to "fix" that:
 * `aria-current` is this family's, driven by `current`, and a consumer able to overwrite it could
 * mark a second current row in the same menu. So the spec's "or reads `aria-current` from the
 * element it renders" is not available — pass `current` — and a `RouterLink`'s own `aria-current`
 * does not survive either, which is settled rather than open: measured against a real router,
 * `destination` is spread after `$attrs` and the explicit binding after that, so `NavItem`'s
 * value wins. What has NOT been looked at is the `router-link-active` class a `RouterLink` adds
 * by concatenation: it lands on the row beside this family's own classes and is a second marking
 * mechanism nothing here knows about.
 *
 * A DROP TARGET (`canDrop`). Something dragged with native drag and drop is asked about on every
 * `dragenter` and `dragover` over the row, with the native event. A row that takes it draws the tree
 * navigation's mark (`data-drop-target`), claims the drag (core's `claimDrop`) and hears the drop
 * through `@drop`, which is then called for a drop it took and for no other; a refusal draws nothing
 * and sets the drop effect to `none`. Read what is carried with core's `readDragItems`. A row in the
 * rail is a target too; none is in a drawer or with `aria-disabled`. Dropping has no key of its own,
 * so offer the same through an action.
 *
 * THE ICON BOX SIZES ITS DIRECT SVG CHILD (15px open, 16px in a rail, as the record does), so a
 * size class on that svg does not win. An svg nested deeper is not reached.
 *
 * A CURRENT ROW INSIDE A FLYOUT KEEPS ITS INK AND DROPS THE BAR, because the bar marks the edge
 * of a column and a panel has no such edge. The ink is the gated cue and stands alone there; see
 * `navRowBarlessClass` for the reasoning and the figure that was never drawn.
 *
 * The label is `label` when given and otherwise the default slot's text, because a group
 * header has to print it. In a collapsed rail the label is dropped from view and the row keeps
 * its name: a link takes `aria-label` and `title`; a row with no `to` is a `div`, on which ARIA
 * prohibits `aria-label`, so it keeps the label as visually hidden text instead (and a `title`
 * for the pointer).
 *
 * A DRAWER THAT CLOSES ON NAVIGATION (`NavSidebar`'s `closeOnNavigate`) is told by the row when a
 * press on its link follows it in place (see `followsInPlace` in `navRegistry.ts`). Only then does
 * the row bind a click listener of its own, and it runs after the consumer's (ADR 0025); a row
 * anywhere else binds none.
 *
 * A COUNT (`count`, a finite number above 0) is drawn at the row's end: an opaque pill in the
 * column, in `neutral` (`--foreground` on `--muted`) or `danger` (`--destructive-foreground`, which
 * is `--background` where a theme leaves it unbound, on `--destructive`). Its visible text is
 * `aria-hidden` and capped by the column's `countCap` (`99+`); a screen reader hears `countLabel`,
 * else the full number, from a visually hidden span after the label, so a capped count is read as
 * the real one. In the rail a danger count up to `NAV_RAIL_NUMBER_MAX` (9) is a number on the icon
 * and anything else a dot, and the row's `aria-label` carries the count after the label. A count of
 * 0 or less, or one that is not a
 * finite number, draws nothing and adds nothing to the column's `waiting`. No count, no markup:
 * a row without one renders exactly what it rendered before counts existed.
 *
 * @slot icon - - The leading glyph. A row in a rail needs one. The row draws the svg at 15px in an
 * open column and 16px in the rail, whatever its class says. A glyph from
 * `@noix-dev/brix-vue/icons` fits: each draws a 2px stroke and no fill, except where its own
 * docblock names its deviation. An icon of your own matches them on a 24 by 24 grid with a 2px
 * stroke in `currentColor`, round caps and round joins, and no fill.
 * @slot default - - The row's text, hidden in a rail.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<NavItemProps & /* @vue-ignore */ Omit<LinkPassThrough, 'title'>>();

const slots = useSlots();
const attrs = useAttrs();

// The application's link door, else its registered RouterLink, else a plain anchor:
// `lib/routerLink.ts` is the one door.
const linkDoor = useLinkDoor();

// The row's link, or `null` for a `div`. A function called on every render, because attrs (where
// a consumer's `target` and `download` arrive) are not reactive.
function drawn(): DrawnLink | null {
    return linkDoor(props.to, anchorOptionsOf(attrs));
}

const followed = inject(NAV_FOLLOWED, ref(null));
// The row's attributes, with its own click after the consumer's where the door routes the press
// or a drawer asks to be told.
function bound(link: DrawnLink | null): Record<string, unknown> {
    const all = { ...attrs, ...link?.bind };
    const tell = followed.value;
    const press = link?.on.onClick;
    if (link === null || (!tell && !press)) return all;
    return consumerFirst(all, {
        onClick: (event: Event) => {
            // Read before the door's own press, which cancels the event it routes.
            const follows = tell !== null && followsInPlace(event, link.router);
            press?.(event);
            if (follows) tell();
        },
    });
}

const depth = inject(NAV_DEPTH, ref(0));
const collapsed = inject(NAV_COLLAPSED, ref(false));
// Inside a flyout panel a current row keeps its ink and drops the bar: the bar marks a column's
// edge and a panel has none (see `navRowBarlessClass`). The chain never appears or goes while a
// row is mounted, so this is read once and not reactively.
const inPanel = inject(NAV_CHAIN, null) !== null;

function textOf(nodes: VNode[] | undefined): string {
    let out = '';
    for (const node of nodes ?? []) {
        if (node.type === Comment) continue;
        if (node.type === Text || typeof node.children === 'string') {
            out += String(node.children);
        } else if (node.type === Fragment && Array.isArray(node.children)) {
            out += textOf(node.children as VNode[]);
        } else if (Array.isArray(node.children)) {
            out += textOf(node.children as VNode[]);
        }
    }
    return out;
}

const text = computed(() => (props.label ?? textOf(slots.default?.())).trim());

const drawer = inject(NAV_DRAWER, ref(false));
const drop = useRowDrop(
    () =>
        drawer.value || attrs['aria-disabled'] === true || attrs['aria-disabled'] === 'true'
            ? undefined
            : props.canDrop,
    () => text.value,
);

const cap = inject(NAV_COUNT_CAP, ref(undefined));
const shown = computed(() => isNavCount(props.count));
const tone = computed<NavCountTone>(() => props.countTone ?? 'neutral');
// What a screen reader hears: the caller's words, else the full number, never the cap.
const spoken = computed(() => (shown.value ? (props.countLabel ?? String(props.count)) : ''));
// The row's name in the rail, where no label is drawn: the label, then the count.
const railName = computed(() =>
    shown.value && text.value ? `${text.value}, ${spoken.value}` : text.value,
);
interface CountPart {
    key: string;
    class: string;
    text?: string;
    hidden?: boolean;
}
// The count's elements, drawn through a `v-for` so a row without a count renders no placeholder
// comment and its markup stays what it was.
const countParts = computed<CountPart[]>(() => {
    if (!shown.value) return [];
    const count = props.count!;
    if (collapsed.value) {
        if (tone.value === 'danger' && count <= NAV_RAIL_NUMBER_MAX) {
            return [{ key: 'number', class: navRailNumberClass, text: String(count) }];
        }
        return [{ key: 'dot', class: cn(navRailDotClass, navRailDotToneClass[tone.value]) }];
    }
    const limit = cap.value;
    const visible = limit !== undefined && count > limit ? `${limit}+` : String(count);
    return [
        { key: 'count', class: cn(navCountClass, navCountToneClass[tone.value]), text: visible },
        { key: 'spoken', class: 'sr-only', text: spoken.value, hidden: false },
    ];
});

const counts = inject(NAV_COUNTS, null);
const counted = computed(() => (shown.value ? props.count! : 0));
let uncount: (() => void) | undefined = counts?.register(counted);
function uncountRow(): void {
    uncount?.();
    uncount = undefined;
}
onBeforeUnmount(uncountRow);
onDeactivated(uncountRow);
onActivated(() => {
    uncount ??= counts?.register(counted);
});

const entry = computed<Readonly<NavEntry>>(() => ({
    label: text.value,
    current: !!props.current,
}));
const group = inject(NAV_GROUP, null);
let withdraw: (() => void) | undefined = group?.register(entry);
// A cached (KeepAlive) item is deactivated, not unmounted, and must stop naming a page in a
// shut ancestor while it is out of sight.
function leave(): void {
    withdraw?.();
    withdraw = undefined;
}
onBeforeUnmount(leave);
onDeactivated(leave);
onActivated(() => {
    withdraw ??= group?.register(entry);
});

/**
 * THE WARNING FOR A RAIL ROW THAT HAS NO NAME, which is the one case where this component can
 * draw something a screen reader cannot read at all: `collapsed` drops the label from view, and
 * `textOf` finds nothing in a slot whose child is a component. For a row with `to` that is WCAG
 * 4.1.2 and 2.4.4, and silent — the row still draws its icon, so nothing looks wrong. A row with
 * no `to` is a non-interactive `div` and neither criterion applies to it as stated; the advice
 * (pass `label`) holds there as well, because the visually hidden name it keeps comes from it.
 *
 * `Dialog`'s shape exactly, and for its reasons: the same `process.env.NODE_ENV` guard, so a
 * consumer's production build stays quiet under whatever bundler they use and the two components
 * agree about what development means; and the same grace period, because a label loaded from an
 * API arrives after the first render and a check at that moment would cry wolf. It is dropped
 * when the name turns up, so the warning is only printed for a row that is still nameless.
 *
 * NOT ON A SERVER. `onBeforeUnmount` never runs there, so a timer scheduled during a server
 * render is never cleared: one per nameless rail row per request, each holding the process's
 * event loop for the grace period. `NavSidebar` guards its `document` read the same way.
 *
 * THE MESSAGE SAYS WHEN THE CONSUMER DID PASS A NAME. `aria-label` and `title` given as
 * attributes are discarded (see above), so a consumer who plainly named the row would otherwise
 * be told it has no name without being told why, which is how a warning gets learned as noise.
 */
const NAME_GRACE_MS = 1500;
let nameTimer: ReturnType<typeof setTimeout> | undefined;

function stopNameCheck(): void {
    if (nameTimer !== undefined) {
        clearTimeout(nameTimer);
        nameTimer = undefined;
    }
}

const nameless = computed(() => collapsed.value && text.value === '');

watch(
    nameless,
    (missing) => {
        stopNameCheck();
        if (!missing || process.env.NODE_ENV === 'production') {
            return;
        }
        if (typeof document === 'undefined') return;
        nameTimer = setTimeout(() => {
            nameTimer = undefined;
            if (!nameless.value) return;
            const dropped = (['aria-label', 'title'] as const).filter((name) => name in attrs);
            console.warn(
                'Warning: a `NavItem` in a collapsed rail has no accessible name.\n\n' +
                    'The rail draws no labels, and the default slot yielded no text to keep as one — ' +
                    'a component in the slot (an i18n `<Trans />`) renders none that can be read here. ' +
                    'Pass `label`.' +
                    (dropped.length > 0
                        ? `\n\nThe ${dropped.map((name) => `\`${name}\``).join(' and ')} passed as ` +
                          'an attribute is not used: `NavItem` sets its own name from `label` and ' +
                          'discards that attribute.'
                        : ''),
            );
        }, NAME_GRACE_MS);
    },
    { immediate: true },
);
onBeforeUnmount(stopNameCheck);
</script>

<template>
    <component
        :is="drawn()?.is ?? 'div'"
        v-bind="drop.bind(bound(drawn()))"
        data-slot="nav-item"
        :data-drop-target="drop.marked.value ? '' : undefined"
        :aria-current="current ? 'page' : undefined"
        :aria-label="collapsed && drawn() && text ? railName : undefined"
        :title="collapsed && text ? text : undefined"
        :class="
            cn(
                navRowClass,
                navRowDepthClass(depth),
                drawn() && navRowInteractiveClass,
                current && navRowCurrentClass,
                current && inPanel && navRowBarlessClass,
                collapsed && navRowCollapsedClass,
                drop.marked.value && navRowDropClass,
                props.class,
            )
        "
    >
        <span
            v-if="$slots.icon"
            data-slot="nav-icon"
            :class="
                cn(
                    navIconClass,
                    current ? navIconCurrentClass : navIconRestClass,
                    collapsed && navIconRailClass,
                )
            "
        >
            <slot name="icon" />
        </span>
        <span v-if="!collapsed" :class="navLabelClass"><slot /></span>
        <span v-else-if="!drawn()" class="sr-only">{{ railName }}</span>
        <template v-for="part in countParts" :key="part.key">
            <span v-if="part.hidden === false" :class="part.class">{{ part.text }}</span>
            <span v-else aria-hidden="true" :class="part.class">{{ part.text }}</span>
        </template>
    </component>
</template>
