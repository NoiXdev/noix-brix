<script lang="ts">
// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

let menuSeq = 0;
</script>

<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui';
import { scrollActiveTab, type BreakpointName } from '@noix-dev/brix-core';
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    watch,
    watchEffect,
    type HTMLAttributes,
} from 'vue';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { cn } from '../../lib/cn';
import { useLinkDoor } from '../../lib/routerLink';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { Badge, stateToneClasses } from '../badge';
import { Button } from '../button';
import { CheckIcon } from '../icon';
import {
    MenuContent,
    MenuItem,
    MenuRadioGroup,
    MenuRadioItem,
    MenuRoot,
    MenuTrigger,
    menuItemHintClass,
} from '../menu';
import type { TabItem, TabsChange } from './tabItem';

/**
 * A tab bar with one panel slot per item, named after the item's `value`.
 *
 * Controlled, like the rest of this package's stateful components: the caller owns the
 * value. A page that keeps it in the URL lands on the tab that was meant after a reload,
 * or when someone follows a link.
 *
 * Keyboard, as the ARIA tabs pattern: the tab list is the single tab stop and hands focus to the
 * selected tab (reka's roving group: the list is `tabindex=0`, every trigger starts at `-1`,
 * and the focused one takes `0`; do not "fix" either), the left and
 * right arrows move to the previous or next tab and select it, **wrapping at the ends**
 * (a tab bar is the radio-group shape in CLAUDE.md's "Keyboard ends", not the listbox
 * one), and Home and End jump to the first and last. The suite drives each of these.
 *
 * Focus is the recipe ring, full strength with a gap of `--background`. The underline
 * bar scrolls sideways, and a scrolling axis clips the other one too, so the scroller
 * (the tab list) extends 4px past the triggers — exactly the ring's 2px gap plus its 2px
 * width — with `py-1 -my-1`: padding for the ring, an equal negative margin so the
 * triggers do not move. The 1px rule is the border of a non-scrolling parent, because a
 * border on the scroller would sit outside its clip; the active underline, drawn on the
 * trigger, then meets the rule instead of floating above it.
 *
 * THE ACTIVE TAB IS KEPT IN VIEW. With `overflow` `scroll` or `menu` (above the breakpoint), the tab
 * list is scrolled, by the list's own `scrollLeft` and never an ancestor or the page, so that the
 * active trigger is whole inside it by the least distance, with the focus ring's 4px kept at the
 * edge: at once as the bar mounts or replaces the menu button, and on a change of value smoothly
 * unless the person prefers reduced motion. Nothing moves where the bar does not overflow, with
 * `wrap`, in the pill variant, or while the menu button is drawn. The list keeps a 4px
 * `scroll-padding-inline`, so the browser's own scroll to a focused trigger leaves the same room, and
 * a key press along the bar is not fought. A bar whose list goes from no width to a width (a hidden
 * parent shown, also after it was placed) is placed again, because the engine drops a hidden box's
 * scroll position. The sum and the scrolling are core's
 * `scrollActiveTab` and `tabScrollTarget`, right-to-left included. A bar that gains tabs, is
 * resized later or loads its font after the value last changed is not followed.
 *
 * The scroller takes `no-scrollbar`, and that is load-bearing: a space-taking horizontal
 * scrollbar sits in the band below the triggers and floats the underline off the rule by its
 * height (15px measured) whenever the list overflows. The cost is that an overflowing bar
 * shows no scrollbar, only clipped text at the edge. Recorded, with two cues that could be
 * added later (an edge fade, arrow buttons), in `docs/design/README.md`, together with two
 * more residuals: the scroller's 4px band above the triggers takes pointer events meant for
 * whatever precedes the bar, and a caller's `overflow-hidden` flush against the top of a
 * Tabs clips the ring's 4px.
 *
 * Wraps reka-ui rather than being a row of buttons: that is what makes the arrow keys,
 * the roving tabindex and the trigger/panel wiring correct. The wiring in particular is
 * reka's to do — it gives every instance its own id prefix and points each trigger's
 * aria-controls at its panel. Setting our own ids here broke exactly that, pointing the
 * triggers at elements that did not exist, so none of that is overridden.
 *
 * `activationMode="manual"` hands the engine the manual mode: the arrows move focus only, and
 * Enter or Space selects; the engine reads the mode once, as the bar mounts. Every value change says how it came, as the second argument of
 * `update:modelValue`: `{ source: 'keyboard' }` for a change that follows a key press on the list
 * (an arrow, Home, End, Enter, Space), `{ source: 'pointer' }` otherwise. A page that keeps the
 * tab in the URL replaces the history entry on a `keyboard` change, so that walking the tabs with
 * the arrows leaves one entry, and pushes one on a `pointer` change, so that Back returns to the
 * tab before.
 *
 * `kind="links"` draws the bar as links: a `nav` named by `listLabel`, one link per item, each
 * with its `to`, drawn through the application's link door (`createLinkDoor`), else its
 * registered `RouterLink` (a plain anchor handed
 * `href` where there is none), the same door `NavItem` uses. The item whose `value` is
 * `modelValue` carries `aria-current="page"` and `data-state="active"`, so it is drawn with the
 * active tab's classes. No tab roles and no panels are drawn, the arrow keys do nothing (each link
 * is an ordinary tab stop), and no value change is emitted: the page below is the router's. An
 * item without `to` is drawn as plain text in the resting look, with a development warning.
 *
 * A count with `countLabel`, or one above `countCap`, keeps its number visible and hidden from
 * assistive technology, and an `sr-only` span holds what is read: `countLabel`, else the full
 * number. Above the cap the visible number reads `<cap>+`. A `countCap` that is not a positive
 * integer is ignored.
 *
 * TONED COUNTS. An item with `countTone` draws its count in that state tone (`stateToneClasses`)
 * on an opaque `--background` pill, in both variants, so the tone reads as its gated wash over the
 * page even on the active pill's `--accent-tint`. An item without it keeps the count look above
 * (owner decision O13: the default is not moved to `info`).
 *
 * OVERFLOW. `overflow="scroll"` (the default) is the scrolling bar above. `wrap` lets the
 * underline bar wrap into rows instead: the rule stays under the last row and each active trigger
 * draws its underline at its own row's foot; the pill variant already wraps. `menu` keeps the
 * scrolling bar from `menuBelow` (a breakpoint name, `md` by default) up and, below it, draws the
 * bar as one menu button showing the current tab's label and count, named by the label and the
 * count's accessible text. Its rows are radio rows (`kind="tabs"`) or link rows (`kind="links"`,
 * through the same door), each count as the row's hint; choosing one emits the value with the
 * source the press had and hands focus back to the button; a link row closes the menu as it is
 * followed, and the current one carries a tick. A row's hint is what the bar draws (`countLabel`,
 * else the count, `<cap>+` above the cap) with the full number read in its place. The button takes
 * the full width and the menu its width. Only the strip and the menu button swap at the
 * breakpoint: the root and the panels are one tree in both forms, so crossing it never remounts a
 * panel (a typed value and the focus inside it stay), and below it each panel is still a
 * `tabpanel`, named by the menu button. Where `matchMedia` is missing (a server, a test without a
 * stand-in) the bar is drawn; on a client the bar is the first frame and the menu replaces it on
 * mount, without touching the panels.
 *
 * @slot <value> - - The panel of the tab whose `value` this is. A tab with no slot has an empty
 * panel.
 */
const props = defineProps<
    {
        /** The tabs, in order: each a `value`, a `label`, and optionally a count or a short tag. */
        items: TabItem[];
        /** The active tab's `value`. */
        modelValue: string;
        // Not called `ariaLabel`: TypeScript resolves a template's `aria-label` to the HTML attribute
        // of that name rather than to the prop, so the two silently compete.

        /**
         * The tab list's accessible name. Required: a page with two of them must not
         * have two unnamed lists.
         */
        listLabel: string;
        /**
         * Keep every panel mounted and hide the inactive ones, instead of mounting
         * a panel when its tab is chosen.
         *
         * For a page whose panels fetch on mount, the default costs a request and a
         * loading flash on every switch back. Set this where the page has already
         * loaded what the panels show; leave it alone where a panel is expensive and
         * most readers never open it.
         *
         * reka leaves the hiding to the caller once a panel is force-mounted — it
         * assumes you want to animate it — so the `hidden` attribute is set here.
         * Without it every panel would simply be on screen at once.
         *
         * Only then: reka hides an unselected panel itself, and a `hidden` key present with an
         * `undefined` value would replace that and leave every inactive panel an unhidden tab
         * stop, which is why the attribute is spread conditionally and not bound.
         */
        forceMount?: boolean;
        /**
         * `underline` is the page's own tab bar. `pill` is for a second set nested
         * inside a panel — two underlined bars on one screen read as one bar that
         * has lost its place, so the inner set has to look different in kind.
         */
        variant?: 'underline' | 'pill';
        /** `tabs` is a tab bar over its panels; `links` a bar of links, one per item's `to`. */
        kind?: 'tabs' | 'links';
        /** `automatic` selects the tab the arrows move to; `manual` waits for Enter or Space. */
        activationMode?: 'automatic' | 'manual';
        /** A count above it reads `<cap>+`; the full number is read. A positive integer, or ignored. */
        countCap?: number;
        /** What an underline bar does when its tabs do not fit: scroll (default), wrap, or a menu. */
        overflow?: 'scroll' | 'wrap' | 'menu';
        /** With `overflow="menu"`, the breakpoint below which the bar is a menu. `md` when absent. */
        menuBelow?: BreakpointName;
        /**
         * Classes for the bar, the `div` around the tab list (`data-slot="tabs-bar"`), merged after
         * its own, so a consumer class replaces the underline bar's rule (`border-b-0`, say). While
         * `overflow="menu"` draws the menu button there is no bar, and the class is not applied.
         */
        barClass?: HTMLAttributes['class'];
        class?: string;
    } & /* @vue-ignore */ ElementPassThrough
>();

const emit = defineEmits<{
    /** Called with the `value` of the tab a person chose, and how the change came. */
    (e: 'update:modelValue', value: string, change: TabsChange): void;
}>();

defineSlots<{ [K: string]: (props: Record<string, never>) => unknown }>();

const pill = computed(() => props.variant === 'pill');
const links = computed(() => props.kind === 'links');
const door = useLinkDoor();

/**
 * Set by a key press on the list for the change that follows it, and cleared by that change, by
 * the next pointer or mouse press on the list (an assistive technology's simulated press sends no
 * pointer event) and when focus leaves the list, so a stale flag never names a later change
 * `keyboard`.
 */
let keyed = false;
function onListKeydown(): void {
    keyed = true;
}
function onListPress(): void {
    keyed = false;
}
function onListFocusout(event: FocusEvent): void {
    const next = event.relatedTarget;
    const list = event.currentTarget as HTMLElement;
    if (!(next instanceof Node) || !list.contains(next)) keyed = false;
}
/** A press inside the menu, so the change it makes is named `keyboard` or `pointer`. */
function onMenuKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') keyed = true;
}
function pickFromMenu(value: string): void {
    if (value !== props.modelValue) onChange(value);
    else keyed = false;
}
function onChange(value: unknown): void {
    const source = keyed ? 'keyboard' : 'pointer';
    keyed = false;
    emit('update:modelValue', String(value), { source });
}

const cap = computed(() =>
    Number.isInteger(props.countCap) && (props.countCap as number) > 0
        ? (props.countCap as number)
        : undefined,
);
/** The visible count, and the text read in its place when it differs (else `undefined`). */
function countParts(item: TabItem): { shown: string; read: string | undefined } {
    const count = item.count ?? 0;
    const capped = cap.value !== undefined && count > cap.value;
    const shown = capped ? `${cap.value}+` : String(count);
    const read = item.countLabel ?? (capped ? String(count) : undefined);
    return { shown, read };
}

/** A trigger's value for the engine, or a link's destination and state in a link bar. */
function itemBind(item: TabItem): Record<string, unknown> {
    if (!links.value) return { value: item.value };
    const link = door(item.to);
    if (link === null) return { 'data-state': 'inactive' };
    const active = item.value === props.modelValue;
    return {
        ...link.bind,
        ...link.on,
        'data-state': active ? 'active' : 'inactive',
        'aria-current': active ? 'page' : undefined,
    };
}

watchEffect(() => {
    if (!links.value || process.env.NODE_ENV === 'production') return;
    for (const item of props.items) {
        if (!item.to) {
            console.warn(
                `Warning: the \`Tabs\` link item "${item.value}" has no \`to\`.\n\n` +
                    'A link bar draws an item without `to` as plain text. Give it `to`.',
            );
        }
    }
});

/** Whether the viewport is at `menuBelow` or wider; true where it cannot be asked. */
const wide = useBreakpoint(() => props.menuBelow ?? 'md', { initial: true });
const menuMode = computed(() => props.overflow === 'menu' && !wide.value);
const current = computed(() => props.items.find((item) => item.value === props.modelValue));
/** The menu button's name: the current label and the count's accessible text. */
/**
 * The menu button's id, which names the panels while the bar is a menu. A counter of its own, not
 * `useId()`: that would move the engine's generated ids in every existing bar. The menu is drawn
 * on the client only (the server draws the bar), so no hydration has to agree with it.
 */
const menuId = `brix-tabs-menu-${++menuSeq}`;
/** A menu row's hint: what the bar draws, and the full text read when that differs. */
function hintParts(item: TabItem): { shown: string; read: string | undefined } {
    const shown = item.countLabel ?? countParts(item).shown;
    const read = item.countLabel ?? String(item.count ?? 0);
    return { shown, read: read === shown ? undefined : read };
}
const menuName = computed(() => {
    const item = current.value;
    if (!item) return props.listLabel;
    if ((item.count ?? 0) <= 0) return item.label;
    return `${item.label}, ${countParts(item).read ?? countParts(item).shown}`;
});

/**
 * A panel's own attributes: `hidden` on an inactive force-mounted one, and the menu button as its
 * name while the bar is a menu (no tab exists to name it then).
 */
function panelBind(item: TabItem): Record<string, unknown> {
    return {
        ...(props.forceMount && item.value !== props.modelValue ? { hidden: true } : {}),
        ...(menuMode.value ? { 'aria-labelledby': menuId } : {}),
    };
}

/**
 * The element around the tab list, which is not drawn while the bar is the menu button. The active
 * tab is brought into view by scrolling the list, at once on mount and when the bar replaces the
 * menu, and on a change of value smoothly unless reduced motion is asked for (core's `scrollActiveTab`).
 * Keyboard focus already scrolls itself to the trigger it moves to, which then needs no move.
 */
const bar = ref<HTMLElement | null>(null);
const scrolls = computed(() => !pill.value && props.overflow !== 'wrap');
let stopWatching: () => void = () => {};
function place(jump: boolean): void {
    stopWatching();
    stopWatching = scrolls.value ? scrollActiveTab(bar.value, jump) : () => {};
}
onMounted(() => place(true));
onBeforeUnmount(() => stopWatching());
watch(
    () => props.modelValue,
    () => void nextTick(() => place(false)),
    { flush: 'post' },
);
watch([() => props.variant, () => props.overflow], () => void nextTick(() => place(false)), {
    flush: 'post',
});
watch(
    menuMode,
    (menu) => {
        if (menu) {
            stopWatching();
            stopWatching = () => {};
        } else void nextTick(() => place(true));
    },
    { flush: 'post' },
);

const listClass = computed(() =>
    pill.value
        ? 'flex flex-wrap gap-1'
        : props.overflow === 'wrap'
          ? 'flex flex-wrap gap-0.5 px-2.5'
          : 'no-scrollbar scroll-px-1 flex gap-0.5 -my-1 overflow-x-auto px-2.5 py-1',
);

/** A toned count: the tone's classes over an opaque `--background` pill. */
const TONED_COUNT_GROUND = 'bg-background rounded-full';
const TONED_COUNT = 'rounded-full px-1.5 text-[10px] leading-4 font-extrabold tabular-nums';
function tonedCountClass(item: TabItem): string {
    return cn(stateToneClasses[item.countTone ?? 'info'], TONED_COUNT);
}

/**
 * The control-state recipe's focus ring, whole: full strength, 2px, and a 2px gap of
 * `--background`. `--ring` and `--primary` are one colour in five of six theme/mode pairs,
 * so on an active pill (a `--primary` edge) a ring without the gap measures 1.00 against it.
 */
const FOCUS_RING =
    'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

const triggerClass = computed(() =>
    cn(
        FOCUS_RING,
        'inline-flex items-center gap-1.5 whitespace-nowrap',
        pill.value
            ? 'border-border text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-accent-tint data-[state=active]:text-primary-on-wash rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold'
            : 'text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold',
    ),
);

/** On a pill the wash is the selected state, so the count needs its own ground. */
const countClass = computed(() =>
    pill.value
        ? 'bg-background text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold'
        : 'bg-accent-tint text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold',
);
</script>

<template>
    <!-- One tree for both kinds, so the classes are written once: a link bar swaps the engine's
         parts for a plain root, a `nav` and the link door, and draws no panels. -->
    <component
        :is="links ? 'div' : TabsRoot"
        v-bind="
            links
                ? {}
                : {
                      modelValue: props.modelValue,
                      activationMode: props.activationMode ?? 'automatic',
                      'onUpdate:modelValue': onChange,
                  }
        "
        :class="cn('flex flex-col', props.class)"
    >
        <MenuRoot v-if="menuMode" :modal="false">
            <MenuTrigger as-child>
                <Button
                    :id="menuId"
                    type="button"
                    variant="outline"
                    data-testid="tabs-menu"
                    :aria-label="menuName"
                    class="w-full justify-between"
                >
                    <span class="inline-flex items-center gap-1.5">
                        <span>{{ current?.label }}</span>
                        <template v-if="current && (current.count ?? 0) > 0">
                            <span
                                v-if="current.countTone"
                                aria-hidden="true"
                                :class="TONED_COUNT_GROUND"
                                ><span :class="tonedCountClass(current)">{{
                                    countParts(current).shown
                                }}</span></span
                            >
                            <span v-else aria-hidden="true" :class="countClass">{{
                                countParts(current).shown
                            }}</span>
                        </template>
                    </span>
                    <CaretGlyph direction="down" class="size-3.5" />
                </Button>
            </MenuTrigger>
            <MenuContent
                align="start"
                class="min-w-(--reka-dropdown-menu-trigger-width)"
                @keydown.capture="onMenuKeydown"
            >
                <template v-if="links">
                    <MenuItem v-for="item in props.items" :key="item.value" as-child>
                        <component
                            :is="door(item.to)?.is ?? 'span'"
                            v-bind="itemBind(item)"
                            :data-testid="`tabs-menu-${item.value}`"
                            :class="item.value === props.modelValue ? 'pr-8' : undefined"
                        >
                            <span
                                v-if="item.value === props.modelValue"
                                class="pointer-events-none absolute right-2 flex size-4 items-center justify-center"
                                ><CheckIcon
                            /></span>
                            <span>{{ item.label }}</span>
                            <template v-if="(item.count ?? 0) > 0">
                                <span
                                    :aria-hidden="
                                        hintParts(item).read !== undefined ? 'true' : undefined
                                    "
                                    :class="menuItemHintClass"
                                    >{{ hintParts(item).shown }}</span
                                >
                                <span v-if="hintParts(item).read !== undefined" class="sr-only">{{
                                    hintParts(item).read
                                }}</span>
                            </template>
                        </component>
                    </MenuItem>
                </template>
                <MenuRadioGroup v-else :model-value="props.modelValue">
                    <MenuRadioItem
                        v-for="item in props.items"
                        :key="item.value"
                        :value="item.value"
                        :data-testid="`tabs-menu-${item.value}`"
                        @select="pickFromMenu(item.value)"
                    >
                        <span>{{ item.label }}</span>
                        <template v-if="(item.count ?? 0) > 0">
                            <span
                                :aria-hidden="
                                    hintParts(item).read !== undefined ? 'true' : undefined
                                "
                                :class="menuItemHintClass"
                                >{{ hintParts(item).shown }}</span
                            >
                            <span v-if="hintParts(item).read !== undefined" class="sr-only">{{
                                hintParts(item).read
                            }}</span>
                        </template>
                    </MenuRadioItem>
                </MenuRadioGroup>
            </MenuContent>
        </MenuRoot>
        <div
            v-else
            ref="bar"
            data-slot="tabs-bar"
            :class="cn(pill ? undefined : 'border-border border-b', props.barClass)"
        >
            <component
                :is="links ? 'nav' : TabsList"
                data-slot="tabs-list"
                :data-kind="links ? 'links' : undefined"
                :data-variant="pill ? 'pill' : 'underline'"
                :aria-label="props.listLabel"
                :class="listClass"
                v-bind="
                    links
                        ? {}
                        : {
                              onKeydownCapture: onListKeydown,
                              onPointerdownCapture: onListPress,
                              onMousedownCapture: onListPress,
                              onFocusout: onListFocusout,
                          }
                "
            >
                <component
                    :is="links ? (door(item.to)?.is ?? 'span') : TabsTrigger"
                    v-for="item in props.items"
                    :key="item.value"
                    v-bind="itemBind(item)"
                    data-slot="tabs-trigger"
                    :data-testid="`tab-${item.value}`"
                    :class="triggerClass"
                >
                    <Badge
                        v-if="item.tag"
                        :data-testid="`tab-tag-${item.value}`"
                        tone="teal"
                        class="rounded px-1 py-0 text-[9px]"
                        >{{ item.tag }}</Badge
                    >
                    <span>{{ item.label }}</span>
                    <template v-if="(item.count ?? 0) > 0">
                        <span
                            v-if="item.countTone"
                            :data-testid="`tab-count-${item.value}`"
                            :aria-hidden="countParts(item).read !== undefined ? 'true' : undefined"
                            :class="TONED_COUNT_GROUND"
                            ><span :class="tonedCountClass(item)">{{
                                countParts(item).shown
                            }}</span></span
                        >
                        <span
                            v-else
                            :data-testid="`tab-count-${item.value}`"
                            :aria-hidden="countParts(item).read !== undefined ? 'true' : undefined"
                            :class="countClass"
                            >{{ countParts(item).shown }}</span
                        >
                        <span
                            v-if="countParts(item).read !== undefined"
                            data-slot="tabs-count-label"
                            class="sr-only"
                            >{{ countParts(item).read }}</span
                        >
                    </template>
                </component>
            </component>
        </div>

        <template v-if="!links">
            <TabsContent
                v-for="item in props.items"
                :key="item.value"
                :value="item.value"
                :data-testid="`tabpanel-${item.value}`"
                :force-mount="props.forceMount ? true : undefined"
                v-bind="panelBind(item)"
                :class="FOCUS_RING"
            >
                <slot :name="item.value" />
            </TabsContent>
        </template>
    </component>
</template>
