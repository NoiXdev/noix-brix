<script setup lang="ts">
import type { BreakpointName } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { formatLabel } from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useUiLabels } from '../../labels';
import { Badge } from '../badge';
import { MenuContent, MenuRadioGroup, MenuRadioItem, MenuRoot, MenuTrigger } from '../menu';
import {
    followSection,
    followsHere,
    frameBarHeight,
    SECTION_NAV_GAP,
    SECTION_NAV_NARROW,
    sectionInView,
    type SectionNavEntry,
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
 * `label` (else its text) is read as part of the link's name.
 *
 * **The section in view** is the last listed section whose element's top edge is at or above the
 * observer line, `offset` pixels below the viewport's top; when the page is scrolled to its end
 * (within 2px) it is the last section; when none has reached the line, the first (core's
 * `currentSection`). `offset` defaults to the frame bar's height (`--brix-frame-bar-height`, which
 * the frame writes on its root) plus 8, else 8. The nav reads it through an
 * `IntersectionObserver` on the listed elements, re-created when `sections` changes, and on
 * `scrollend` (a scroll checked at most every 100ms where `scrollend` is missing) for the page
 * end. Where `IntersectionObserver` does not exist (jsdom, the server) the first section is
 * current. Nothing is announced while scrolling.
 *
 * **`v-model:current`.** Without it the nav shows what it computed; given it, it shows what it
 * is given and still emits each section it computes.
 *
 * **Following a link** (a primary press without modifier keys, or Enter) prevents the default,
 * scrolls the section's element into view (smoothly, or at once under reduced motion; its
 * `scroll-margin-top` is the caller's), focuses its first heading (else the element), which takes
 * `tabindex="-1"` if it has none, and replaces the hash with `history.replaceState`, so Back
 * leaves the page. A modified press is the browser's.
 *
 * **Below `narrowBelow`** (`lg` by default; `DetailLayout`'s `stackBelow` should be the same) the
 * nav is one button in the flow, named "On this page: {section}", which opens a menu of the
 * sections with the current one checked; choosing one follows it and leaves the focus on the
 * heading it moved to. One form is rendered, never both.
 *
 * The attributes you pass and `class` land on the `nav`.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<{
        /** The sections, in page order. */
        sections: SectionNavEntry[];
        /** The `nav`'s accessible name and its visible heading. Defaults to the label contract's `sectionNavLabel`. */
        label?: string;
        /** The observer line, in pixels below the viewport's top. Defaults to the frame bar's height plus 8, else 8. */
        offset?: number;
        /** Below this breakpoint the nav is one button that opens a menu. */
        narrowBelow?: BreakpointName;
        /** The section shown as current. Without it the nav shows what it computes. */
        current?: string;
        class?: HTMLAttributes['class'];
    }>(),
    { label: undefined, offset: undefined, narrowBelow: SECTION_NAV_NARROW, current: undefined },
);

const emit = defineEmits<{
    /** The section the nav computed as the one in view, each time it changes. */
    'update:current': [id: string];
}>();

const labels = useUiLabels();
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

function line(): number {
    if (props.offset !== undefined) return props.offset;
    return (root.value ? frameBarHeight(root.value) : 0) + SECTION_NAV_GAP;
}

function check(): void {
    const id = sectionInView(props.sections, line());
    if (id === null || id === computedId.value) return;
    computedId.value = id;
    emit('update:current', id);
}

let observer: IntersectionObserver | undefined;
let throttle: ReturnType<typeof setTimeout> | undefined;

function observe(): void {
    observer?.disconnect();
    observer = undefined;
    if (typeof IntersectionObserver === 'undefined') {
        check();
        return;
    }
    observer = new IntersectionObserver(check, {
        rootMargin: `-${line()}px 0px 0px 0px`,
        threshold: [0, 1],
    });
    for (const section of props.sections) {
        const element = document.getElementById(section.id);
        if (element) observer.observe(element);
    }
    check();
}

const hasScrollEnd = typeof window !== 'undefined' && 'onscrollend' in window;
function onScroll(): void {
    if (throttle !== undefined) return;
    throttle = setTimeout(() => {
        throttle = undefined;
        check();
    }, 100);
}

onMounted(() => {
    observe();
    if (hasScrollEnd) window.addEventListener('scrollend', check);
    else window.addEventListener('scroll', onScroll, { passive: true });
});
watch(
    () => props.sections.map((section) => section.id).join('\u0000'),
    () => observe(),
    { flush: 'post' },
);
onBeforeUnmount(() => {
    observer?.disconnect();
    if (throttle !== undefined) clearTimeout(throttle);
    window.removeEventListener('scrollend', check);
    window.removeEventListener('scroll', onScroll);
});

function onLink(event: MouseEvent, id: string): void {
    if (!followsHere(event)) return;
    event.preventDefault();
    followSection(id);
}

/** The section chosen in the narrow menu, followed once the menu has closed. */
let chosen: string | null = null;
function onCloseAutoFocus(event: Event): void {
    if (chosen === null) return;
    const id = chosen;
    chosen = null;
    event.preventDefault();
    followSection(id);
}

const ROOT = 'text-[13px]';
const HEADING = 'text-muted-foreground mb-1.5 text-[11px] font-bold tracking-[0.08em] uppercase';
const LIST = 'border-border m-0 list-none border-s-2 p-0';
const LINK =
    'text-muted-foreground hover:text-foreground aria-[current=location]:border-primary aria-[current=location]:text-foreground -ms-0.5 flex items-center gap-2 rounded-e-[5px] border-s-2 border-transparent px-2.5 py-[5px] no-underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-[current=location]:font-semibold';
const BADGE = 'ms-auto';
const BUTTON =
    'bg-background border-border text-foreground flex h-9 w-full items-center gap-2 rounded-lg border px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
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
                                section.badge.label ?? section.badge.text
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
                    <span :class="BUTTON_PREFIX">{{ currentParts.before }}</span><span
                        :class="BUTTON_SECTION"
                        >{{ shownEntry?.label }}</span
                    >{{ currentParts.after }}<CaretGlyph direction="down" :class="BUTTON_CARET" />
                </button>
            </MenuTrigger>
            <MenuContent align="start" @close-auto-focus="onCloseAutoFocus">
                <MenuRadioGroup :model-value="shown ?? undefined">
                    <MenuRadioItem
                        v-for="section in sections"
                        :key="section.id"
                        :value="section.id"
                        @select="chosen = section.id"
                    >
                        {{ section.label
                        }}<template v-if="section.badge"
                            ><span :class="BADGE" aria-hidden="true"
                                ><Badge :tone="section.badge.tone ?? 'neutral'">{{
                                    section.badge.text
                                }}</Badge></span
                            ><span class="sr-only">{{
                                section.badge.label ?? section.badge.text
                            }}</span></template
                        >
                    </MenuRadioItem>
                </MenuRadioGroup>
            </MenuContent>
        </MenuRoot>
    </nav>
</template>
