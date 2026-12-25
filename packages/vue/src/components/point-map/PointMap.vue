<script setup lang="ts">
// The map library's own stylesheet, which comes in with the door, as the location map's does: this
// family module imports it, so an application that does not import the door carries none of it.
// The library's code is loaded with `import()` by the location map's loader, the one module of the
// package that names it.
import 'leaflet/dist/leaflet.css';
import {
    attributionParts,
    formatLabel,
    holdableLocation,
    POINT_MAP_EMPTY_ZOOM,
    POINT_MAP_LABELS,
    POINT_MAP_ONE_ZOOM,
    pointMapFrame,
    subscribeAppearance,
    type AttributionPart,
    type LocationPoint,
} from '@noix-dev/brix-core';
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    shallowRef,
    useAttrs,
    useId,
    watch,
    type HTMLAttributes,
} from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
import { CircleAlertIcon, LoaderCircleIcon, MinusIcon, PlusIcon, XIcon } from '../icon';
import { loadMap } from '../location-map/loadMap';
import {
    LOCATION_MAP,
    LOCATION_MAP_ATTRIBUTION,
    LOCATION_MAP_ATTRIBUTION_LINK,
    LOCATION_MAP_CANVAS,
    LOCATION_MAP_PIN,
    LOCATION_MAP_PIN_HAIRLINE,
    LOCATION_MAP_SPINNER,
    LOCATION_MAP_STATUS,
    LOCATION_MAP_STATUS_ICON,
    LOCATION_MAP_ZOOM,
    LOCATION_MAP_ZOOM_PLATE,
} from '../location-map/locationMapClasses';
import {
    createMapDriver,
    WHEEL_STEP,
    type MapDriver,
    type MapStart,
} from '../location-map/mapDriver';
import {
    POINT_MAP_EMPTY,
    POINT_MAP_EMPTY_ICON,
    POINT_MAP_MARKER,
    POINT_MAP_MARKER_FOCUS,
    POINT_MAP_MARKER_OPEN,
    POINT_MAP_MARKERS,
    POINT_MAP_PIN_BODY,
    POINT_MAP_PIN_DOT,
    POINT_MAP_PIN_GLYPH,
    POINT_MAP_PIN_GLYPH_DOT,
    POINT_MAP_POPUP,
    POINT_MAP_POPUP_BODY,
    POINT_MAP_POPUP_CLOSE,
    POINT_MAP_POPUP_DOT,
    POINT_MAP_POPUP_HEAD,
    POINT_MAP_POPUP_STATUS,
    POINT_MAP_POPUP_TITLE,
} from './pointMapClasses';
import { FIT_ROOM, PAN_STEP, POPUP_ROOM, type PointMapPoint } from './pointMapPoint';
import { pointMapTone } from './pointMapTone';

defineOptions({ inheritAttrs: false });

/**
 * A map of many places, each a marker in a state tone or a colour tone, over the application's
 * own tiles. A marker is the location map's pin with its body in the tone's fill and a glyph per
 * semantic tone, so a tone never rests on its colour alone; a press on it, or Enter, opens its
 * popup on `--popover` with the label, the status and the `popup` slot, and says `select` with the
 * point's id. One popup is open at a time; Escape, its close button or a press on the map closes
 * it.
 *
 * The tiles are always the application's: `tileUrl` (`{z}/{x}/{y}`) and `attribution` are
 * required, as on the location map, and `tileUrlDark` is drawn in dark mode. The map library is
 * the same optional peer, loaded with `import()` once the part is mounted, so a server draws the
 * loading state.
 *
 * The view fits the points on its first draw, with room for a pin above and at the sides, and
 * again only on `fit()` (exposed) and on the zoom plate's Show all button, never by itself when
 * `points` changes. One place opens at zoom 15, and no place at `center` and zoom 3. A map whose
 * points arrive after it is built (fetched, say) opens with none, at `center` and zoom 3, and stays
 * there: call `fit()` once they have arrived.
 *
 * Two tab stops: the map box, whose arrows pan the view by 80px and whose plus and minus zoom,
 * and the markers, one stop with a roving `tabindex` in the order of `points`, entered on the
 * marker focused last, else the first. Their arrows clamp at the ends (ArrowDown and ArrowRight go
 * to the next, ArrowUp and ArrowLeft to the one before), Home and End go to the first and the
 * last, and a marker outside the view is panned into it as it takes the focus. The popup is not
 * modal: Tab from its marker goes into it. The wheel scrolls the page unless Ctrl or Meta is held.
 * Attributes and `class` land on the box, a group whose role description is "map", named by
 * `label` unless the caller gives an `aria-label` and described by the markers' keys.
 */
const props = withDefaults(
    defineProps<
        {
            /** The places, drawn and reached in this order. */
            points: readonly PointMapPoint[];
            /** The tile template, such as `https://tiles.example/{z}/{x}/{y}.png`. */
            tileUrl: string;
            /** The tile template drawn while the map is in dark mode. */
            tileUrlDark?: string;
            /** The tile provider's credit: text, or parts of text and links. */
            attribution: string | readonly AttributionPart[];
            /** Where a map with no points opens, at zoom 3. */
            center?: LocationPoint;
            /** The farthest the map zooms out; read once, when the map is built. */
            minZoom?: number;
            /** The farthest the map zooms in; read once, when the map is built. */
            maxZoom?: number;
            /** The map's name. */
            label?: string;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'role'>
    >(),
    {
        tileUrlDark: undefined,
        center: undefined,
        minZoom: undefined,
        maxZoom: undefined,
        label: undefined,
        class: undefined,
    },
);
const emit = defineEmits<{
    /** Called with a point's id as its popup opens, by a press or a key on its marker. */
    (e: 'select', id: string): void;
    /** Called when the map library or the first tiles could not be loaded. */
    (e: 'load-error', error: unknown): void;
}>();
defineSlots<{
    /** What the popup draws under the label and the status, for the point it is open on. */
    popup?(props: { point: PointMapPoint }): unknown;
}>();

const attrs = useAttrs();
const text = useFamilyLabels(POINT_MAP_LABELS);
const describedId = useId();
const popupId = useId();

/** The points the map can hold, in the caller's order. */
const shown = computed(() => props.points.filter((point) => holdableLocation(point)));

type State = 'loading' | 'ready' | 'failed';
const state = ref<State>('loading');
const driver = shallowRef<MapDriver | null>(null);
/** Counts the view's changes, so what is drawn over the map is placed again. */
const view = ref(0);
const canvas = ref<HTMLElement | null>(null);
const box = ref<HTMLElement | null>(null);
const markers = ref<HTMLElement | null>(null);
const dark = ref(false);

let alive = true;
let stopAppearance: (() => void) | undefined;
let resizes: ResizeObserver | undefined;

function currentTiles(): string {
    return dark.value && props.tileUrlDark ? props.tileUrlDark : props.tileUrl;
}
/** The tiles the map draws now, from the moment it is built. */
let drawnTiles: string | null = null;

function readMode(): void {
    dark.value = canvas.value?.closest('.dark') != null;
}

function fail(error: unknown): void {
    if (!alive || state.value === 'failed') return;
    state.value = 'failed';
    emit('load-error', error);
}

/** Where the map opens, from the points as they are now. */
function start(): Pick<MapStart, 'center' | 'zoom' | 'fit'> {
    const frame = pointMapFrame(shown.value);
    if (frame.kind === 'bounds') {
        return {
            center: frame.southWest,
            zoom: POINT_MAP_EMPTY_ZOOM,
            fit: { ...frame, ...FIT_ROOM },
        };
    }
    if (frame.kind === 'one') return { center: frame.center, zoom: POINT_MAP_ONE_ZOOM };
    return { center: props.center ?? { lat: 0, lng: 0 }, zoom: POINT_MAP_EMPTY_ZOOM };
}

/**
 * The box clips, so a browser scrolls it to bring a focused marker that has left the view into
 * sight, and the whole map shifts inside its frame. The map pans the marker into view itself
 * (`reveal`), so any scroll of the box is put straight back.
 */
function unscroll(): void {
    const element = box.value;
    if (element === null) return;
    element.scrollLeft = 0;
    element.scrollTop = 0;
}

onMounted(() => {
    box.value?.addEventListener('scroll', unscroll);
    readMode();
    stopAppearance = subscribeAppearance(readMode);
    loadMap().then((library) => {
        const element = canvas.value;
        if (!alive || element === null) return;
        drawnTiles = currentTiles();
        try {
            driver.value = createMapDriver(
                library,
                element,
                {
                    ...start(),
                    minZoom: props.minZoom,
                    maxZoom: props.maxZoom,
                    tileUrl: drawnTiles,
                    movable: true,
                },
                {
                    view: () => {
                        view.value += 1;
                    },
                    press: () => close(false),
                    ready: () => {
                        if (alive && state.value === 'loading') state.value = 'ready';
                    },
                    failed: fail,
                },
            );
        } catch (error) {
            fail(error);
            return;
        }
        view.value += 1;
        if (typeof ResizeObserver !== 'undefined' && box.value) {
            resizes = new ResizeObserver(() => driver.value?.resize());
            resizes.observe(box.value);
        }
    }, fail);
});

onBeforeUnmount(() => {
    box.value?.removeEventListener('scroll', unscroll);
    alive = false;
    stopAppearance?.();
    resizes?.disconnect();
    driver.value?.destroy();
    driver.value = null;
});

// Other tiles are a first round again, so a map whose tiles failed tries the new ones.
watch([() => props.tileUrl, () => props.tileUrlDark, dark], () => {
    const map = driver.value;
    const next = currentTiles();
    if (map === null || next === drawnTiles) return;
    drawnTiles = next;
    if (state.value === 'failed') state.value = 'loading';
    map.setTiles(next);
});

/** Brings every point into view again: the frame the map opened on, from the points as they are now. */
function fit(): void {
    const map = driver.value;
    if (map === null) return;
    const frame = start();
    if (frame.fit) map.fit(frame.fit);
    else map.show(frame.center, frame.zoom);
}
defineExpose({ fit });

// --- The markers. ---

/** The marker that holds the roving tab stop: the one focused last, else the first. */
const active = ref<string | null>(null);
const open = ref<string | null>(null);
const stop = computed(() => {
    const ids = shown.value.map((point) => point.id);
    return active.value !== null && ids.includes(active.value) ? active.value : (ids[0] ?? null);
});
const openPoint = computed(() => shown.value.find((point) => point.id === open.value) ?? null);
// A point that leaves the list takes its popup with it.
watch(openPoint, (now) => {
    if (now === null) open.value = null;
});

function placeOf(point: LocationPoint): { left: string; top: string } | null {
    // Read so the place is taken again whenever the view changes.
    void view.value;
    if (driver.value === null) return null;
    const at = driver.value.project(point);
    return { left: `${at.x}px`, top: `${at.y}px` };
}

const drawn = computed(() =>
    shown.value.map((point) => {
        const tone = pointMapTone(point.tone);
        return {
            point,
            tone,
            place: placeOf(point),
            name: point.status
                ? formatLabel(text.value.pointMapMarker, {
                      label: point.label,
                      status: point.status,
                  })
                : point.label,
        };
    }),
);

function markerOf(id: string): HTMLElement | null {
    const all = markers.value?.querySelectorAll<HTMLElement>('[data-slot="point-map-marker"]');
    return [...(all ?? [])].find((element) => element.dataset.id === id) ?? null;
}

function openOn(point: PointMapPoint): void {
    active.value = point.id;
    open.value = point.id;
    emit('select', point.id);
    void nextTick(keepPopupInside);
}

/** Closes the popup; `focus` puts the focus back on its marker. */
function close(focus: boolean): void {
    const id = open.value;
    if (id === null) return;
    open.value = null;
    if (focus) markerOf(id)?.focus({ preventScroll: true });
}

/** Pans the map so the open popup lies inside the box, 8px in from its edges. */
function keepPopupInside(): void {
    const map = driver.value;
    const panel = box.value?.querySelector<HTMLElement>('[data-slot="point-map-popup"]') ?? null;
    const point = openPoint.value;
    if (map === null || panel === null || point === null || box.value === null) return;
    const width = box.value.clientWidth;
    const half = panel.offsetWidth / 2;
    if (width === 0 || half === 0) return;
    const at = map.project(point);
    const above = panel.offsetHeight + POPUP_ROOM;
    let dx = 0;
    if (at.x - half < 8) dx = at.x - half - 8;
    else if (at.x + half > width - 8) dx = at.x + half - (width - 8);
    const dy = at.y < above ? at.y - above : 0;
    if (dx !== 0 || dy !== 0) map.panBy(dx, dy);
}

function onMarkerFocus(point: PointMapPoint): void {
    active.value = point.id;
    driver.value?.reveal(point);
}

function onMarkerKeydown(event: KeyboardEvent, index: number): void {
    if (event.key === 'Escape') {
        if (open.value === null) return;
        event.preventDefault();
        event.stopPropagation();
        close(true);
        return;
    }
    // A held Enter would press the marker again on every repeat; a press opens once.
    if ((event.key === 'Enter' || event.key === ' ') && event.repeat) {
        event.preventDefault();
        return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const last = shown.value.length - 1;
    let next: number;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = Math.min(index + 1, last);
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = Math.max(index - 1, 0);
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;
    else return;
    event.preventDefault();
    const point = shown.value[next];
    if (point === undefined || next === index) return;
    active.value = point.id;
    markerOf(point.id)?.focus({ preventScroll: true });
}

function onPopupKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close(true);
}

// --- The box's keys and the wheel. ---

const PANS: Record<string, [number, number]> = {
    ArrowUp: [0, -PAN_STEP],
    ArrowDown: [0, PAN_STEP],
    ArrowLeft: [-PAN_STEP, 0],
    ArrowRight: [PAN_STEP, 0],
};

function onKeydown(event: KeyboardEvent): void {
    // Only the box's own keys: a marker, a zoom button or a link inside it keeps its own.
    if (event.target !== event.currentTarget) return;
    const map = driver.value;
    if (map === null || state.value !== 'ready') return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const pan = PANS[event.key];
    if (pan !== undefined) {
        event.preventDefault();
        map.panBy(pan[0], pan[1]);
    } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        map.zoomIn();
    } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        map.zoomOut();
    }
}

let wheel = 0;
function onWheel(event: WheelEvent): void {
    const map = driver.value;
    if (map === null || state.value !== 'ready') return;
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    wheel += event.deltaMode === 1 ? event.deltaY * 40 : event.deltaY;
    if (wheel <= -WHEEL_STEP) {
        wheel = 0;
        map.zoomIn();
    } else if (wheel >= WHEEL_STEP) {
        wheel = 0;
        map.zoomOut();
    }
}

// --- The plate. ---

const canZoomIn = computed(() => {
    void view.value;
    return driver.value?.canZoomIn() ?? false;
});
const canZoomOut = computed(() => {
    void view.value;
    return driver.value?.canZoomOut() ?? false;
});
// A zoom button at the end of the range stays a tab stop, `aria-disabled`, and refuses its press.
function zoomIn(): void {
    if (canZoomIn.value) driver.value?.zoomIn();
}
function zoomOut(): void {
    if (canZoomOut.value) driver.value?.zoomOut();
}

// --- What the box says. ---

const parts = computed(() => attributionParts(props.attribution));
/** A caller's name wins over `label`. */
const ariaLabel = computed(() => {
    const given = attrs['aria-label'];
    return typeof given === 'string' && given !== '' ? given : props.label || undefined;
});
/** A caller's description first, then the map's own. */
const ariaDescribedby = computed(() => {
    const ids = [
        typeof attrs['aria-describedby'] === 'string' ? attrs['aria-describedby'].trim() : '',
        describedId,
    ].filter((id) => id !== '');
    return ids.join(' ');
});

/** The caller's attributes for the box, with its listeners run before the map's own. */
function boxAttrs(): Record<string, unknown> {
    const rest: Record<string, unknown> = { ...attrs };
    for (const name of ['class', 'aria-label', 'aria-describedby']) delete rest[name];
    return consumerFirst(rest, {
        onKeydown: onKeydown as Listener,
        onWheel: onWheel as Listener,
    });
}
</script>

<template>
    <div
        v-bind="boxAttrs()"
        ref="box"
        data-slot="point-map"
        role="group"
        aria-roledescription="map"
        :aria-label="ariaLabel"
        :aria-describedby="ariaDescribedby"
        :aria-busy="state === 'loading' ? 'true' : undefined"
        :data-state="state"
        :tabindex="state === 'ready' ? 0 : undefined"
        :class="cn(LOCATION_MAP, props.class)"
    >
        <div ref="canvas" aria-hidden="true" :class="LOCATION_MAP_CANVAS" />
        <template v-if="state === 'ready'">
            <div ref="markers" :class="POINT_MAP_MARKERS">
                <template v-for="(item, index) in drawn" :key="item.point.id">
                    <button
                        v-if="item.place"
                        type="button"
                        data-slot="point-map-marker"
                        :data-id="item.point.id"
                        :data-tone="item.tone.name"
                        :aria-label="item.name"
                        aria-haspopup="dialog"
                        :aria-expanded="open === item.point.id ? 'true' : 'false'"
                        :aria-controls="open === item.point.id ? popupId : undefined"
                        :tabindex="stop === item.point.id ? 0 : -1"
                        :class="
                            cn(
                                POINT_MAP_MARKER,
                                POINT_MAP_MARKER_FOCUS,
                                open === item.point.id && POINT_MAP_MARKER_OPEN,
                            )
                        "
                        :style="{ ...item.place, ...item.tone.style }"
                        @click="openOn(item.point)"
                        @focus="onMarkerFocus(item.point)"
                        @keydown="onMarkerKeydown($event, index)"
                    >
                        <svg viewBox="0 0 30 40" aria-hidden="true" :class="LOCATION_MAP_PIN">
                            <path
                                :class="LOCATION_MAP_PIN_HAIRLINE"
                                d="M15 38C15 38 3 24 3 15a12 12 0 0 1 24 0c0 9-12 23-12 23z"
                            />
                            <path
                                :class="cn(POINT_MAP_PIN_BODY, item.tone.fill)"
                                d="M15 38C15 38 3 24 3 15a12 12 0 0 1 24 0c0 9-12 23-12 23z"
                            />
                            <g
                                v-if="item.tone.name !== 'none' && item.tone.name !== 'colour'"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            >
                                <path
                                    v-if="item.tone.name === 'success'"
                                    :class="POINT_MAP_PIN_GLYPH"
                                    d="M10.5 15.2l3 3 6-6.4"
                                />
                                <template v-else-if="item.tone.name === 'warning'">
                                    <path :class="POINT_MAP_PIN_GLYPH" d="M15 9.8v5.6" />
                                    <circle
                                        :class="POINT_MAP_PIN_GLYPH_DOT"
                                        cx="15"
                                        cy="19.2"
                                        r="1.4"
                                    />
                                </template>
                                <path
                                    v-else-if="item.tone.name === 'danger'"
                                    :class="POINT_MAP_PIN_GLYPH"
                                    d="M11.4 11.4l7.2 7.2M18.6 11.4l-7.2 7.2"
                                />
                                <template v-else-if="item.tone.name === 'info'">
                                    <circle
                                        :class="POINT_MAP_PIN_GLYPH_DOT"
                                        cx="15"
                                        cy="10.8"
                                        r="1.4"
                                    />
                                    <path :class="POINT_MAP_PIN_GLYPH" d="M15 14.2v5.4" />
                                </template>
                                <circle
                                    v-else
                                    :class="POINT_MAP_PIN_GLYPH"
                                    cx="15"
                                    cy="15"
                                    r="3.6"
                                />
                            </g>
                            <circle
                                v-else
                                :class="
                                    item.tone.name === 'colour'
                                        ? POINT_MAP_PIN_GLYPH_DOT
                                        : POINT_MAP_PIN_DOT
                                "
                                cx="15"
                                cy="15"
                                r="4.5"
                            />
                        </svg>
                    </button>
                </template>
            </div>
            <template v-for="item in drawn" :key="item.point.id">
                <div
                    v-if="open === item.point.id && item.place"
                    :id="popupId"
                    data-slot="point-map-popup"
                    role="dialog"
                    :aria-labelledby="`${popupId}-title`"
                    :class="POINT_MAP_POPUP"
                    :style="item.place"
                    @keydown="onPopupKeydown"
                >
                    <div :class="POINT_MAP_POPUP_HEAD">
                        <span :id="`${popupId}-title`" :class="POINT_MAP_POPUP_TITLE">{{
                            item.point.label
                        }}</span>
                        <button
                            type="button"
                            data-slot="point-map-close"
                            :aria-label="text.close"
                            :class="POINT_MAP_POPUP_CLOSE"
                            @click="close(true)"
                        >
                            <XIcon />
                        </button>
                    </div>
                    <span v-if="item.point.status" :class="POINT_MAP_POPUP_STATUS">
                        <span
                            v-if="item.tone.dot"
                            aria-hidden="true"
                            :class="cn(POINT_MAP_POPUP_DOT, item.tone.dot)"
                            :style="item.tone.style"
                        />
                        {{ item.point.status }}
                    </span>
                    <div v-if="$slots.popup" :class="POINT_MAP_POPUP_BODY">
                        <slot name="popup" :point="item.point" />
                    </div>
                </div>
            </template>
            <div v-if="shown.length === 0" data-slot="point-map-empty" :class="POINT_MAP_EMPTY">
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                    :class="POINT_MAP_EMPTY_ICON"
                >
                    <path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" />
                    <circle cx="12" cy="9" r="2.5" />
                </svg>
                <span>{{ text.pointMapEmpty }}</span>
            </div>
            <div :class="LOCATION_MAP_ZOOM_PLATE">
                <button
                    type="button"
                    data-slot="point-map-zoom"
                    :aria-label="text.locationMapZoomIn"
                    :aria-disabled="!canZoomIn ? 'true' : undefined"
                    :class="LOCATION_MAP_ZOOM"
                    @click="zoomIn"
                >
                    <PlusIcon />
                </button>
                <button
                    type="button"
                    data-slot="point-map-zoom"
                    :aria-label="text.locationMapZoomOut"
                    :aria-disabled="!canZoomOut ? 'true' : undefined"
                    :class="LOCATION_MAP_ZOOM"
                    @click="zoomOut"
                >
                    <MinusIcon />
                </button>
                <button
                    type="button"
                    data-slot="point-map-fit"
                    :aria-label="text.pointMapFit"
                    :class="LOCATION_MAP_ZOOM"
                    @click="fit"
                >
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                        class="size-4"
                    >
                        <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
                    </svg>
                </button>
            </div>
            <div
                v-if="parts.length > 0"
                data-slot="point-map-attribution"
                :class="LOCATION_MAP_ATTRIBUTION"
            >
                <template v-for="(part, index) in parts" :key="index">
                    <template v-if="index > 0">{{ ' ' }}</template>
                    <a
                        v-if="part.href"
                        :href="part.href"
                        target="_blank"
                        rel="noopener noreferrer"
                        :class="LOCATION_MAP_ATTRIBUTION_LINK"
                        >{{ part.text }}</a
                    >
                    <template v-else>{{ part.text }}</template>
                </template>
            </div>
        </template>
        <div
            v-else-if="state === 'loading'"
            data-slot="point-map-status"
            :class="LOCATION_MAP_STATUS"
        >
            <LoaderCircleIcon :class="LOCATION_MAP_SPINNER" />
            <span>{{ text.locationMapLoading }}</span>
        </div>
        <div v-else data-slot="point-map-status" :class="LOCATION_MAP_STATUS">
            <CircleAlertIcon :class="LOCATION_MAP_STATUS_ICON" />
            <span>{{ text.pointMapFailed }}</span>
        </div>
        <span :id="describedId" class="sr-only">{{ text.pointMapHint }}</span>
        <span role="status" aria-live="polite" class="sr-only">{{
            state === 'failed' ? text.pointMapFailed : ''
        }}</span>
    </div>
</template>
