<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { computed, onBeforeUnmount, onMounted, onUpdated, ref, watch } from 'vue';
import {
    BREADCRUMBS_LABELS,
    claimDrop,
    claimedDrop,
    formatLabel,
    trackDragPresence,
    type DragPresence,
} from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import type { ElementPassThrough } from '../../lib/passThrough';
import EngineChild from '../../lib/EngineChild.vue';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { useLinkDoor } from '../../lib/routerLink';
import { useFamilyLabels } from '../../lib/familyLabels';
import { Button } from '../button';
import { EllipsisIcon } from '../icon';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger } from '../menu';
import { Tooltip } from '../tooltip';
import { nextFold, planTrail, trailKey, trailWidth } from './trail';
import type { BreadcrumbItem, FoldStage } from './trail';

/**
 * The trail to the page you are on: a `nav` named "Breadcrumb" that holds an ordered list of
 * links. The last entry of `items` is the current page: not a link, marked
 * `aria-current="page"`, and its `to` is ignored. The separators are decoration and are hidden
 * from assistive technology. An empty list renders nothing at all.
 *
 * A crumb with `to` is a link through the application's link door (`createLinkDoor`): the door's
 * component, else the registered `RouterLink` (handed `to`) where there is one, otherwise a plain
 * anchor (handed `href`), the same door `NavItem` uses. `to` may be a route object. A crumb with
 * no `to`, or with a route object no link can be drawn for, is drawn as plain text in the link's
 * look and takes no tab stop.
 *
 * FOLDING. `maxItems` keeps at most that many entries visible: the first, a "…" button and the
 * last `maxItems - 1` (values under 2 count as 2). The width folds as well: when the full trail
 * is wider than the `nav`, the middle folds into the "…" button, and if the trail still does not
 * fit, the first entry folds too ("… › current"). The current page is never folded. The width
 * the full trail needed is remembered and the trail unfolds only when the `nav` is at least that
 * wide again, so it never flips back and forth; a pixel a level of rounding still counts as a
 * fit. The room is the `nav`'s own width, so the `nav` takes the whole width of its box
 * (`w-full`): in a flex row it is handed what its siblings leave, where a content-sized `nav`
 * would shrink-wrap the folded trail and never report the room coming back. A box of your own
 * around it must therefore be as wide as the room, not as wide as its content. A change to
 * `items` measures again from the full trail. Without `ResizeObserver` (a server, an old engine) nothing folds by width. The stronger
 * of the two folds wins. The folded entries are the rows of a menu, drawn as links.
 *
 * A CRUMB WIDER THAN 16 CHARACTERS IS CUT with an ellipsis. Its full text stays in the DOM as its
 * accessible name, and a tooltip with that text opens on hover and focus, only while the link
 * measures as cut. The current page is not focusable and so has no tooltip: its cut text is read
 * in full by assistive technology, and not by a pointer.
 *
 * DROPPING ON A CRUMB (`canDrop`). A crumb that is a link, drawn in the trail and not the current
 * page, may take what is dragged over it: `canDrop` is asked with the item, its index and the
 * native event on every `dragenter` and `dragover`. One that says yes is marked (a 10% `--primary`
 * wash inside a dashed `--primary` edge, `data-drop-target`), the drop is claimed with its label
 * (so a `DropArea` round the trail stands back), and a drop on it emits `crumbDrop` with the
 * index and the drop's own native event, which the caller reads (`readDragItems`,
 * `readDroppedFiles`). A folded crumb, in the "…" menu, takes nothing, and a drag over the "…"
 * button opens nothing. A consumer's own `@dragover` and `@drop` reach the `nav` and run first.
 * A drag that something inside the trail claimed or prevented, the consumer's own handler on the
 * `nav` included, is that target's alone: no crumb is marked and no drop is handed on.
 *
 * The attributes you pass and `class` land on the `nav`. `aria-label` comes from `label` and
 * `aria-current` is never taken from you: a consumer able to set it could mark a second page.
 *
 * @slot separator - - Between two levels, in place of the system's chevron. Decoration: it is hidden from assistive technology.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<
    {
        /** The levels of the trail, in order. The last one is the current page. */
        items: BreadcrumbItem[];
        /** The `nav`'s accessible name. */
        label?: string;
        /** Folds earlier than the width would: at most this many entries stay visible. Under 2 counts as 2. */
        maxItems?: number;
        /** Crumbs that are links as drop targets; never the current crumb, never a folded one. */
        canDrop?: (item: BreadcrumbItem, index: number, event: DragEvent) => boolean;
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();

const emit = defineEmits<{
    /** Something was dropped on a crumb `canDrop` took it for: its index and the drop's event. */
    crumbDrop: [payload: { index: number; event: DragEvent }];
}>();

const labels = useFamilyLabels(BREADCRUMBS_LABELS);
const door = useLinkDoor();
/** A crumb's link, or `null` (no `to`, or a route object no link can be drawn for). */
const crumbLink = (index: number) => door(props.items[index]?.to);
/** A crumb link's destination and, where the door routes the press, its own click. */
function crumbBind(index: number): Record<string, unknown> {
    const link = crumbLink(index);
    return link === null ? {} : { ...link.bind, ...link.on };
}

const nav = ref<HTMLElement | null>(null);
const list = ref<HTMLElement | null>(null);

const stage = ref<FoldStage>(0);
let needed: number | null = null;
let observer: ResizeObserver | undefined;
/** The entries whose link measures as cut, by index in `items`. */
const cut = ref<number[]>([]);

const parts = computed(() => planTrail(props.items.length, props.maxItems, stage.value));

function moreName(count: number): string {
    return formatLabel(labels.value.breadcrumbsMore, { count });
}

/** Measures the width fold and the cut links. A fold that changes is measured again after it draws. */
function measure(): void {
    const el = nav.value;
    const ol = list.value;
    if (!el || !ol) return;
    if (observer) {
        const next = nextFold({
            stage: stage.value,
            needed,
            width: trailWidth(ol),
            available: el.clientWidth,
            slack: ol.children.length,
        });
        needed = next.needed;
        if (next.stage !== stage.value) {
            stage.value = next.stage;
            return;
        }
    }
    const links = [...ol.querySelectorAll<HTMLElement>('[data-slot="breadcrumbs-link"]')];
    const shown = parts.value.flatMap((part) => (part.kind === 'crumb' ? [part.index] : []));
    const now = shown.filter((_, at) => {
        const link = links[at];
        return link !== undefined && link.scrollWidth > link.clientWidth;
    });
    if (now.length !== cut.value.length || now.some((index, at) => index !== cut.value[at])) {
        cut.value = now;
    }
}

// The observer follows the `nav` element: it is drawn only while there are items, so it may appear
// after the mount and be replaced by a new one after the list went empty.
watch(
    nav,
    (el) => {
        observer?.disconnect();
        observer = undefined;
        if (typeof ResizeObserver !== 'undefined' && el) {
            observer = new ResizeObserver(measure);
            observer.observe(el);
        }
        measure();
    },
    { flush: 'post' },
);
onMounted(measure);
onUpdated(measure);
onBeforeUnmount(() => observer?.disconnect());

// A different list is measured again from the full trail.
watch(
    () => trailKey(props.items),
    () => {
        stage.value = 0;
        needed = null;
    },
);

// DROPPING ON A CRUMB. The one crumb marked under a drag, by index in `items`, and the presence
// that lets the mark go when the drag leaves the trail or the engine loses it.
const marked = ref<number | null>(null);
let presence: DragPresence | null = null;

/** The crumb an event came from: a shown, linked crumb that is not the current page, or null. */
function dropCrumbOf(event: Event): number | null {
    const target = event.target instanceof Element ? event.target : null;
    const link = target?.closest<HTMLElement>('[data-slot="breadcrumbs-link"]');
    const ol = list.value;
    if (!link || !ol || !ol.contains(link)) return null;
    const links = [...ol.querySelectorAll<HTMLElement>('[data-slot="breadcrumbs-link"]')];
    const shown = parts.value.flatMap((part) => (part.kind === 'crumb' ? [part.index] : []));
    const index = shown[links.indexOf(link)];
    if (index === undefined || index === props.items.length - 1) return null;
    return crumbLink(index) === null ? null : index;
}

function clearMark(): void {
    marked.value = null;
    document.removeEventListener('dragend', endMark, true);
}
function endMark(): void {
    presence?.reset();
    clearMark();
}

function onDragHover(given: Event, entering: boolean): void {
    const event = given as DragEvent;
    if (!props.canDrop) return;
    presence ??= trackDragPresence(clearMark);
    if (entering) presence.enter();
    else presence.over();
    // A target inside the trail that took the drag, or a consumer's own handler on the nav, has
    // answered it, so the innermost target wins: the trail marks no crumb, claims nothing and
    // refuses nothing.
    if (claimedDrop(event) !== null || event.defaultPrevented) {
        marked.value = null;
        return;
    }
    const index = dropCrumbOf(event);
    const item = index === null ? undefined : props.items[index];
    if (index !== null && item && props.canDrop(item, index, event)) {
        event.preventDefault();
        if (marked.value === null) document.addEventListener('dragend', endMark, true);
        marked.value = index;
        claimDrop(event, item.label);
        return;
    }
    marked.value = null;
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
}
function ownDragenter(given: Event): void {
    onDragHover(given, true);
}
function ownDragover(given: Event): void {
    onDragHover(given, false);
}
function ownDragleave(): void {
    if (props.canDrop) presence?.leave();
}
function ownDrop(given: Event): void {
    const event = given as DragEvent;
    if (!props.canDrop) return;
    if (claimedDrop(event) !== null || event.defaultPrevented) {
        endMark();
        return;
    }
    const index = dropCrumbOf(event);
    const item = index === null ? undefined : props.items[index];
    if (index !== null && item && index === marked.value) {
        event.preventDefault();
        claimDrop(event, item.label);
        endMark();
        emit('crumbDrop', { index, event });
        return;
    }
    endMark();
}
onBeforeUnmount(endMark);

const NAV = 'w-full min-w-0';
const LIST = 'm-0 flex min-w-0 list-none items-center gap-0.5 p-0 text-[13px]';
const ITEM = 'flex min-w-0 items-center gap-0.5';
const LINK =
    'max-w-[16ch] truncate rounded-[5px] px-[5px] py-0.5 text-muted-foreground no-underline underline-offset-[3px] hover:text-foreground hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const BREADCRUMBS_LINK_DROP =
    'bg-primary/10 hover:bg-primary/10 outline-2 outline-dashed outline-primary -outline-offset-2 text-foreground';
const CURRENT = 'truncate px-[5px] py-0.5 font-semibold text-foreground';
const SEPARATOR = 'inline-flex shrink-0 text-muted-foreground opacity-60';
</script>

<template>
    <nav
        v-if="items.length > 0"
        ref="nav"
        v-bind="
            consumerFirst($attrs, {
                onDragenter: ownDragenter,
                onDragover: ownDragover,
                onDragleave: ownDragleave,
                onDrop: ownDrop,
            })
        "
        data-slot="breadcrumbs"
        :aria-label="label ?? labels.breadcrumbsLabel"
        :aria-current="undefined"
        :class="cn(NAV, props.class)"
    >
        <ol ref="list" data-slot="breadcrumbs-list" :class="cn(LIST)">
            <template v-for="(part, at) in parts" :key="part.kind === 'more' ? 'more' : part.index">
                <li
                    v-if="part.kind === 'crumb'"
                    data-slot="breadcrumbs-item"
                    :class="cn(ITEM, at === 0 && 'shrink-0')"
                >
                    <Tooltip as="label" :disabled="!cut.includes(part.index)">
                        <template #trigger>
                            <component
                                :is="crumbLink(part.index)?.is ?? 'span'"
                                v-bind="crumbBind(part.index)"
                                data-slot="breadcrumbs-link"
                                :data-drop-target="marked === part.index ? '' : undefined"
                                :class="cn(LINK, marked === part.index && BREADCRUMBS_LINK_DROP)"
                                >{{ items[part.index]!.label }}</component
                            >
                        </template>
                        <template #content>{{ items[part.index]!.label }}</template>
                    </Tooltip>
                    <span
                        data-slot="breadcrumbs-separator"
                        aria-hidden="true"
                        :class="cn(SEPARATOR)"
                    >
                        <slot name="separator"
                            ><CaretGlyph direction="right" class="size-[13px]"
                        /></slot>
                    </span>
                </li>
                <li
                    v-else-if="part.kind === 'more'"
                    data-slot="breadcrumbs-item"
                    :class="cn(ITEM, 'shrink-0')"
                >
                    <MenuRoot>
                        <MenuTrigger as-child>
                            <EngineChild
                                :as="Button"
                                variant="ghost"
                                size="icon-xs"
                                :aria-label="moreName(part.folded.length)"
                                :consumer="{ type: 'button', 'data-slot': 'breadcrumbs-more' }"
                            >
                                <EllipsisIcon class="size-[13px]" />
                            </EngineChild>
                        </MenuTrigger>
                        <MenuContent align="start">
                            <MenuItem
                                v-for="index in part.folded"
                                :key="index"
                                :as-child="!!crumbLink(index)"
                            >
                                <component
                                    :is="crumbLink(index)!.is"
                                    v-if="crumbLink(index)"
                                    v-bind="crumbBind(index)"
                                    >{{ items[index]!.label }}</component
                                >
                                <template v-else>{{ items[index]!.label }}</template>
                            </MenuItem>
                        </MenuContent>
                    </MenuRoot>
                    <span
                        data-slot="breadcrumbs-separator"
                        aria-hidden="true"
                        :class="cn(SEPARATOR)"
                    >
                        <slot name="separator"
                            ><CaretGlyph direction="right" class="size-[13px]"
                        /></slot>
                    </span>
                </li>
                <li v-else data-slot="breadcrumbs-item" :class="cn(ITEM)">
                    <span
                        data-slot="breadcrumbs-current"
                        aria-current="page"
                        :class="cn(CURRENT)"
                        >{{ items[part.index]!.label }}</span
                    >
                </li>
            </template>
        </ol>
    </nav>
</template>
