<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import type { BreakpointName } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { computed, onBeforeUnmount, onMounted, onUpdated, ref, watch } from 'vue';
import { followSection, formatLabel, SECTION_NAV_LABELS, sectionInView } from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useFamilyLabels } from '../../lib/familyLabels';
import { Badge } from '../badge';
import { FileTextIcon } from '../icon';
import { MenuContent, MenuRadioGroup, MenuRadioItem, MenuRoot, MenuTrigger } from '../menu';
import {
    followsHere,
    SECTION_NAV_NARROW,
    scrollerElement,
    sectionLine,
    type SectionNavEntry,
    type SectionNavScroller,
} from './sectionScroll';

/**
 * Links to the sections of one long page, marking the section in view with
 * `aria-current="location"`. A `nav` named by `label` ("On this page"), with that label as its
 * visible heading and a list of ordinary links to `#<id>` hanging off a 2px `--border` rule; the
 * current entry takes a 2px `--primary` bar on the rule, `--foreground` and weight 600. It draws
 * no layer and does not stick: `sticky` is the job of the column it sits in (`DetailLayout`'s nav
 * column does it).
 *
 * **The sections are data**: `sections` lists `{ id, label, badge? }`, and the nav watches the
 * elements with those ids. An id with no element is skipped. A `badge` is the shipped `Badge` in
 * its semantic tone at the row's end; its text is hidden from assistive technology and its
 * `label` (else its text) is read as part of the link's name, after a comma.
 *
 * **The section in view** is the last listed section whose element's top edge is at or above the
 * observer line (or up to 4px under it), `offset` pixels below the top of the viewport, or of
 * `scroller`; when that scroller can scroll and is scrolled to its end (within 2px) it is the last
 * section; when none has reached the line, the first (core's `currentSection` and
 * `sectionInView`). A page that does not scroll is never at its end, so it marks by the line
 * alone. An element that draws no box (`hidden`, `display: none`) is skipped like a missing one.
 * The nav reads it through an `IntersectionObserver` on the listed elements, re-created when
 * `sections` or the scroller change, on each scroll (at most every 100ms) and on `scrollend`. A
 * `scroller` function is read again on every render and every follow, so one that finds nothing
 * at first is picked up once it does.
 * Where `IntersectionObserver` does not exist (jsdom, the server) the first section is current.
 * Nothing is announced while scrolling.
 *
 * **One number for the line and the landing.** `offset` is a number of pixels, or the name of a
 * custom property (`'--app-bar'`) the nav reads on itself as pixels. It defaults to the frame
 * bar's height (`--brix-frame-bar-height`, which the frame writes on its root) plus 8 on the
 * window, and to 8 inside a `scroller`. A followed section is scrolled so that its top lands on
 * that line, and so it is always the one marked. Under a sticky header of your own, make `offset`
 * the header's height plus a gap, and give each section the same number as its
 * `scroll-margin-top`, which is what the browser uses when it jumps to `#<id>` itself (a link
 * opened from elsewhere, a reload).
 *
 * **`v-model:current`.** Without it the nav shows what it computed; given it, it shows what it
 * is given and still emits each section it computes.
 *
 * **Following a link** (a primary press without modifier keys, or Enter) scrolls the section's
 * element to the line (smoothly, or at once under reduced motion, also under a page's own
 * `scroll-behavior: smooth`), focuses its first heading
 * (else the element), which takes `tabindex="-1"` if it has none, and replaces the hash with
 * `history.replaceState`, keeping the entry's `history.state`, so Back leaves the page and a router
 * keeps what it stored. An application routed by the hash cannot use this: its route is the hash.
 * A modified press, one already prevented, or a press on a link whose id has no element, or
 * whose element draws no box, is the browser's.
 *
 * **Below `narrowBelow`** (`lg` by default; `DetailLayout`'s `stackBelow` should be the same) the
 * nav is one button in the flow, a note glyph and "On this page: {section}", which opens a menu of
 * the sections with the current one checked and highlighted, whether a key or a press opened it;
 * choosing one follows it and leaves the focus on the heading it moved to. A row's badge sits on
 * the panel's own ground, so it reads the same on a highlighted row as on a resting one. One form
 * is rendered, never both.
 *
 * The attributes you pass and `class` land on the `nav`.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The sections, in page order. */
            sections: SectionNavEntry[];
            /** The `nav`'s accessible name and its visible heading. Defaults to the label contract's `sectionNavLabel`. */
            label?: string;
            /**
             * The observer line, and where a followed section's top lands: pixels below the top of the
             * viewport (or of `scroller`), or the name of a custom property read on the `nav` as
             * pixels. Defaults to the frame bar's height plus 8 on the window, and 8 in a scroller.
             */
            offset?: number | string;
            /** The element the sections scroll in, or a function that returns it. Defaults to the window. */
            scroller?: SectionNavScroller;
            /** Below this breakpoint the nav is one button that opens a menu. */
            narrowBelow?: BreakpointName;
            /** The section shown as current. Without it the nav shows what it computes. */
            current?: string;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        label: undefined,
        offset: undefined,
        scroller: undefined,
        narrowBelow: SECTION_NAV_NARROW,
        current: undefined,
    },
);

const emit = defineEmits<{
    /** The section the nav computed as the one in view, each time it changes. */
    'update:current': [id: string];
}>();

const labels = useFamilyLabels(SECTION_NAV_LABELS);
const wide = useBreakpoint(() => props.narrowBelow);
const root = ref<HTMLElement | null>(null);
const computedId = ref<string | null>(null);

const name = computed(() => props.label ?? labels.value.sectionNavLabel);
const shown = computed(() => props.current ?? computedId.value ?? props.sections[0]?.id ?? null);
const shownEntry = computed(
    () => props.sections.find((section) => section.id === shown.value) ?? props.sections[0],
);
const currentName = computed(() =>
    formatLabel(labels.value.sectionNavCurrent, { section: shownEntry.value?.label ?? '' }),
);
/** The narrow button's words around the section's name, split only to colour them. */
const currentParts = computed(() => {
    const [before = '', after = ''] = labels.value.sectionNavCurrent.split('{section}');
    return { before, after };
});

function scrollIn(): HTMLElement | null {
    return scrollerElement(props.scroller);
}

function line(): number {
    return sectionLine(root.value, props.offset, scrollIn());
}

function check(): void {
    const id = sectionInView(
        props.sections.map((section) => section.id),
        line(),
        scrollIn(),
    );
    if (id === null || id === computedId.value) return;
    computedId.value = id;
    emit('update:current', id);
}

function follow(id: string): HTMLElement | null {
    rewatch();
    return followSection(id, line(), scrollIn());
}

let observer: IntersectionObserver | undefined;
let throttle: ReturnType<typeof setTimeout> | undefined;
/** The target the scroll listeners are on: the scroller, or the window. */
let listening: HTMLElement | Window | undefined;

function onScroll(): void {
    if (throttle !== undefined) return;
    throttle = setTimeout(() => {
        throttle = undefined;
        check();
    }, 100);
}

function stop(): void {
    observer?.disconnect();
    observer = undefined;
    if (throttle !== undefined) clearTimeout(throttle);
    throttle = undefined;
    listening?.removeEventListener('scrollend', check);
    listening?.removeEventListener('scroll', onScroll);
    listening = undefined;
}

function observe(): void {
    stop();
    const element = scrollIn();
    listening = element ?? window;
    // A tall section's top passing the line is reported by no threshold, so a scroll is checked
    // as well (at most every 100ms), and `scrollend`, where there is one, gives the last answer.
    listening.addEventListener('scroll', onScroll, { passive: true });
    listening.addEventListener('scrollend', check);
    if (typeof IntersectionObserver === 'undefined') {
        check();
        return;
    }
    observer = new IntersectionObserver(check, {
        root: element,
        rootMargin: `-${line()}px 0px 0px 0px`,
        threshold: [0, 1],
    });
    for (const section of props.sections) {
        const target = document.getElementById(section.id);
        if (target) observer.observe(target);
    }
    check();
}

/**
 * A `scroller` getter that is a plain DOM lookup gives the watch nothing to track, so the element
 * it names is read again on every render and on every follow, and the nav moves to it.
 */
function rewatch(): void {
    if (listening !== undefined && (scrollIn() ?? window) !== listening) observe();
}

onMounted(() => observe());
onUpdated(() => rewatch());
watch(
    () => [props.sections.map((section) => section.id).join('\u0000'), scrollIn()] as const,
    () => observe(),
    { flush: 'post' },
);
onBeforeUnmount(() => stop());

function onLink(event: MouseEvent, id: string): void {
    if (!followsHere(event)) return;
    if (follow(id)) event.preventDefault();
}

/** The section chosen in the narrow menu, followed once the menu has closed. */
let chosen: string | null = null;
function onCloseAutoFocus(event: Event): void {
    if (chosen === null) return;
    const id = chosen;
    chosen = null;
    event.preventDefault();
    follow(id);
}

/** The menu opens on the current section's row, highlighted, whether a key or a press opened it. */
function onOpenAutoFocus(event: Event): void {
    const panel = event.target instanceof Element ? event.target : null;
    const row = panel?.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]');
    if (!row) return;
    event.preventDefault();
    row.focus({ preventScroll: true });
}

const ROOT = 'text-[13px]';
const HEADING = 'text-muted-foreground mb-1.5 text-[11px] font-bold tracking-[0.08em] uppercase';
const LIST = 'border-border m-0 list-none border-s-2 p-0';
const LINK =
    'text-muted-foreground hover:text-foreground aria-[current=location]:border-primary aria-[current=location]:text-foreground -ms-0.5 flex items-center gap-2 rounded-e-[5px] border-s-2 border-transparent px-2.5 py-[5px] no-underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-[current=location]:font-semibold';
const BADGE = 'ms-auto';
/**
 * A menu row's badge sits on the panel's own ground, in the badge's shape, so its wash is read
 * over `--popover` (the gated pairs) and never over the highlighted row's `--accent`.
 */
const BADGE_ON_ROW = 'bg-popover ms-auto flex rounded-full';
const BUTTON =
    'bg-background border-border text-foreground flex h-9 w-full items-center gap-2 rounded-lg border px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const BUTTON_GLYPH = 'text-muted-foreground size-4 shrink-0';
const BUTTON_PREFIX = 'text-muted-foreground';
const BUTTON_SECTION = 'truncate font-semibold';
const BUTTON_CARET = 'text-muted-foreground ms-auto size-4 shrink-0';
</script>

<template>
    <nav
        ref="root"
        data-slot="section-nav"
        :aria-label="name"
        v-bind="$attrs"
        :class="cn(ROOT, props.class)"
    >
        <template v-if="wide">
            <p data-slot="section-nav-heading" :class="HEADING">{{ name }}</p>
            <ul data-slot="section-nav-list" :class="LIST">
                <li v-for="section in sections" :key="section.id">
                    <a
                        data-slot="section-nav-link"
                        :href="`#${section.id}`"
                        :aria-current="section.id === shown ? 'location' : undefined"
                        :class="LINK"
                        @click="onLink($event, section.id)"
                        >{{ section.label
                        }}<template v-if="section.badge"
                            ><span :class="BADGE" aria-hidden="true"
                                ><Badge :tone="section.badge.tone ?? 'neutral'">{{
                                    section.badge.text
                                }}</Badge></span
                            ><span class="sr-only">{{
                                `, ${section.badge.label ?? section.badge.text}`
                            }}</span></template
                        ></a
                    >
                </li>
            </ul>
        </template>
        <MenuRoot v-else>
            <MenuTrigger as-child>
                <button
                    type="button"
                    data-slot="section-nav-button"
                    :aria-label="currentName"
                    :class="BUTTON"
                >
                    <FileTextIcon :class="BUTTON_GLYPH" /><span :class="BUTTON_PREFIX">{{
                        currentParts.before
                    }}</span
                    ><span :class="BUTTON_SECTION">{{ shownEntry?.label }}</span
                    >{{ currentParts.after }}<CaretGlyph direction="down" :class="BUTTON_CARET" />
                </button>
            </MenuTrigger>
            <MenuContent
                align="start"
                @open-auto-focus="onOpenAutoFocus"
                @close-auto-focus="onCloseAutoFocus"
            >
                <MenuRadioGroup :model-value="shown ?? undefined">
                    <MenuRadioItem
                        v-for="section in sections"
                        :key="section.id"
                        :value="section.id"
                        @select="chosen = section.id"
                    >
                        {{ section.label
                        }}<template v-if="section.badge"
                            ><span :class="BADGE_ON_ROW" aria-hidden="true"
                                ><Badge :tone="section.badge.tone ?? 'neutral'">{{
                                    section.badge.text
                                }}</Badge></span
                            ><span class="sr-only">{{
                                `, ${section.badge.label ?? section.badge.text}`
                            }}</span></template
                        >
                    </MenuRadioItem>
                </MenuRadioGroup>
            </MenuContent>
        </MenuRoot>
    </nav>
</template>
