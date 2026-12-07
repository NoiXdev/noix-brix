<script setup lang="ts">
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui';
import { computed } from 'vue';
import { cn } from '../../lib/cn';
import { Badge } from '../badge';
import type { TabItem } from './tabItem';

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
    class?: string;
}>();

defineEmits<{
    /** Called with the `value` of the tab a person chose. */
    (e: 'update:modelValue', value: string): void;
}>();

defineSlots<{ [K: string]: (props: Record<string, never>) => unknown }>();

const pill = computed(() => props.variant === 'pill');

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
    <TabsRoot
        :model-value="props.modelValue"
        :class="cn('flex flex-col', props.class)"
        @update:model-value="(v) => $emit('update:modelValue', String(v))"
    >
        <div :class="pill ? undefined : 'border-border border-b'">
            <TabsList
                data-slot="tabs-list"
                :data-variant="pill ? 'pill' : 'underline'"
                :aria-label="props.listLabel"
                :class="listClass"
            >
                <TabsTrigger
                    v-for="item in props.items"
                    :key="item.value"
                    :value="item.value"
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
                    <span
                        v-if="(item.count ?? 0) > 0"
                        :data-testid="`tab-count-${item.value}`"
                        :class="countClass"
                        >{{ item.count }}</span
                    >
                </TabsTrigger>
            </TabsList>
        </div>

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
    </TabsRoot>
</template>
