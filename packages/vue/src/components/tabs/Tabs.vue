<script setup lang="ts">
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui';
import { computed, watchEffect } from 'vue';
import { cn } from '../../lib/cn';
import { useLinkDoor } from '../../lib/routerLink';
import { Badge } from '../badge';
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
 * with its `to`, drawn through the application's registered `RouterLink` (a plain anchor handed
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
 * @slot <value> - - The panel of the tab whose `value` this is. A tab with no slot has an empty
 * panel.
 */
const props = defineProps<{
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
    class?: string;
}>();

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
    if (!item.to) return { 'data-state': 'inactive' };
    const active = item.value === props.modelValue;
    return {
        ...door(item.to).bind,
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

const listClass = computed(() =>
    pill.value
        ? 'flex flex-wrap gap-1'
        : 'no-scrollbar flex gap-0.5 -my-1 overflow-x-auto px-2.5 py-1',
);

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
        <div :class="pill ? undefined : 'border-border border-b'">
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
                    :is="links ? (item.to ? door(item.to).is : 'span') : TabsTrigger"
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
                v-bind="props.forceMount && item.value !== props.modelValue ? { hidden: true } : {}"
                :class="FOCUS_RING"
            >
                <slot :name="item.value" />
            </TabsContent>
        </template>
    </component>
</template>
