<script setup lang="ts">
import type { HTMLAttributes, VNode } from 'vue';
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
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import { useLinkDoor } from '../../lib/routerLink';
import { NAV_CHAIN } from './navChain';
import {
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
    navRowInteractiveClass,
} from './navClasses';
import { NAV_COLLAPSED, NAV_DEPTH, NAV_FOLLOWED, NAV_GROUP, followsInPlace } from './navRegistry';
import type { NavEntry } from './navRegistry';

/**
 * One row of the navigation column. With `to` it is a link: the consumer's registered
 * `RouterLink` where there is one (handed `to`), otherwise a plain anchor (handed `href`).
 * Without `to` it is a non-interactive `div`, so a dead anchor takes no tab stop.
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
 * @slot icon - - The leading glyph. A row in a rail needs one.
 * @slot default - - The row's text, hidden in a rail.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<{
    /** The destination. With it the row is a link; without it a non-interactive `div`. */
    to?: string;
    /** The current page: drawn as the current row and announced as `aria-current="page"`. */
    current?: boolean;
    /** The row's name, where its content is not plain text; required for such a row in a rail. */
    label?: string;
    class?: HTMLAttributes['class'];
}>();

const slots = useSlots();
const attrs = useAttrs();

// The application's registered RouterLink, or a plain anchor: `lib/routerLink.ts` is the one door.
const linkDoor = useLinkDoor();

const is = computed(() => (!props.to ? 'div' : linkDoor(props.to).is));
const destination = computed(() => (!props.to ? {} : linkDoor(props.to).bind));

const followed = inject(NAV_FOLLOWED, ref(null));
// The row's attributes, with its own click after the consumer's where a drawer asks to be told.
// A function called on every render, because attrs are not reactive.
function bound(): Record<string, unknown> {
    const all = { ...attrs, ...destination.value };
    const tell = followed.value;
    if (!props.to || !tell) return all;
    const router = is.value !== 'a';
    return consumerFirst(all, {
        onClick: (event: Event) => {
            if (followsInPlace(event, router)) tell();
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
        :is="is"
        v-bind="bound()"
        data-slot="nav-item"
        :aria-current="current ? 'page' : undefined"
        :aria-label="collapsed && to && text ? text : undefined"
        :title="collapsed && text ? text : undefined"
        :class="
            cn(
                navRowClass,
                navRowDepthClass(depth),
                to && navRowInteractiveClass,
                current && navRowCurrentClass,
                current && inPanel && navRowBarlessClass,
                collapsed && navRowCollapsedClass,
                props.class,
            )
        "
    >
        <span
            v-if="$slots.icon"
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
        <span v-else-if="!to" class="sr-only">{{ text }}</span>
    </component>
</template>
