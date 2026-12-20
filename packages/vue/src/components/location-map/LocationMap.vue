<script setup lang="ts">
// The map library's own stylesheet, which comes in with the door (the approved page's decision 7):
// this family module imports it and no other file does, never `styles.css` or the barrel, so an
// application that does not import the door carries none of it. It sits here rather than in the
// door's `index.ts`, which only re-exports: the packages mark only `.css` files as having side
// effects, so a bundler may skip a re-exporting module and its imports, but never this one, whose
// export is used. The library's code is still loaded with `import()` (`loadMap.ts`).
import 'leaflet/dist/leaflet.css';
import {
    attributionParts,
    formatLabel,
    formatMapPoint,
    holdableLocation,
    holdMapPoint,
    LOCATION_MAP_LABELS,
    stepMapPoint,
    subscribeAppearance,
    type AttributionPart,
    type LocationPoint,
    type MapStep,
} from '@noix-dev/brix-core';
import {
    computed,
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
import { latchedModel } from '../../lib/latchedModel';
import type { ElementPassThrough } from '../../lib/passThrough';
import { CircleAlertIcon, LoaderCircleIcon, MinusIcon, PlusIcon } from '../icon';
import { loadMap } from './loadMap';
import {
    createMapDriver,
    MARKER_HOLD_MS,
    MARKER_HOLD_SLOP,
    SAY_AFTER_MS,
    WHEEL_STEP,
    type MapDriver,
} from './mapDriver';
import {
    LOCATION_MAP,
    LOCATION_MAP_ATTRIBUTION,
    LOCATION_MAP_ATTRIBUTION_LINK,
    LOCATION_MAP_CANVAS,
    LOCATION_MAP_CROSS,
    LOCATION_MAP_DISABLED,
    LOCATION_MAP_DRAGGING,
    LOCATION_MAP_EMPTY,
    LOCATION_MAP_INTERACTIVE,
    LOCATION_MAP_MARKER,
    LOCATION_MAP_MARKER_FIXED,
    LOCATION_MAP_MARKER_LIFTED,
    LOCATION_MAP_MARKER_MOVABLE,
    LOCATION_MAP_PIN,
    LOCATION_MAP_PIN_BODY,
    LOCATION_MAP_PIN_DOT,
    LOCATION_MAP_PIN_HAIRLINE,
    LOCATION_MAP_SHADOW,
    LOCATION_MAP_SPINNER,
    LOCATION_MAP_STATUS,
    LOCATION_MAP_STATUS_ICON,
    LOCATION_MAP_ZOOM,
    LOCATION_MAP_ZOOM_PLATE,
} from './locationMapClasses';

defineOptions({ inheritAttrs: false });

/**
 * A map that sets a place by a press, a drag of its marker or the arrow keys, and shows it with a
 * marker; it fills a `LocationField`'s `map` slot as it is. Its value is `{ lat, lng }` in
 * decimal degrees, or `null` while there is no marker.
 *
 * The tiles are always the application's: `tileUrl` (`{z}/{x}/{y}`) and `attribution` are
 * required, brix names no provider and fetches nothing of its own. `tileUrlDark` is drawn while
 * the map sits in dark mode; without it the same tiles are drawn in both modes. The attribution
 * is text, or parts of text and `http(s)` links, never markup.
 *
 * The map library is an optional peer, loaded with `import()` once the part is mounted, so a
 * server draws the loading state. The map is one tab stop: the arrows move the marker by a
 * twentieth of the view (Shift: a quarter) and pan to keep it in view, plus and minus zoom, Enter
 * with no marker puts one in the middle and Home brings the marker back into view; the library's
 * own keyboard is off. Its place is said once the keys rest. A press on the map sets the point; a
 * mouse or a pen drags the marker at once, a finger after resting on it, and the point is set
 * once, where it is dropped. A point set while nothing is dragged is brought into view. Longitudes
 * are wrapped into -180 to 180, so a place past the date line is set as it is. With
 * `layout="dialog"` the wheel zooms and, with no point yet, a line above the map says how to set
 * one; inline, the wheel scrolls the page unless Ctrl or Meta is held.
 *
 * `readonly` shows the marker and sets nothing: no press, no drag, no keys, and no tab stop; the
 * map still pans and zooms to look around. `disabled` also stops the panning and zooming and
 * fades the map; beside `readonly` it is read-only that is drawn, so a field's slot can hand both
 * on as they are. Attributes and `class` land on the map's box, a group whose role description is
 * "map", named by `label` unless the caller gives an `aria-label`; a caller's `aria-describedby`
 * is kept before the map's own description.
 */
const props = withDefaults(
    defineProps<
        {
            /** The marker's point, `null` while there is none. Leave it out and the map keeps its own. */
            modelValue?: LocationPoint | null;
            /** The tile template, such as `https://tiles.example/{z}/{x}/{y}.png`. */
            tileUrl: string;
            /** The tile template drawn while the map is in dark mode. */
            tileUrlDark?: string;
            /** The tile provider's credit: text, or parts of text and links. */
            attribution: string | readonly AttributionPart[];
            /** Where a map with no point opens; read once, when the map is built. */
            center?: LocationPoint;
            /** The zoom it opens at: 15 on a point, 3 without one, unless given; read once. */
            zoom?: number;
            /** The farthest the map zooms out; read once, when the map is built. */
            minZoom?: number;
            /** The farthest the map zooms in; read once, when the map is built. */
            maxZoom?: number;
            /** The map's name; a `LocationField` hands its own label in. */
            label?: string;
            /** Where the map is drawn: in a dialog the wheel zooms; inline it needs Ctrl or Meta. */
            layout?: 'dialog' | 'inline';
            /** Shows the point and sets nothing. */
            readonly?: boolean;
            /** Sets nothing, stops panning and zooming, and fades the map, unless `readonly` is set too. */
            disabled?: boolean;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'role'>
    >(),
    {
        modelValue: undefined,
        tileUrlDark: undefined,
        center: undefined,
        zoom: undefined,
        minZoom: undefined,
        maxZoom: undefined,
        label: undefined,
        layout: 'inline',
        readonly: false,
        disabled: false,
        class: undefined,
    },
);
const emit = defineEmits<{
    /** Called with the point a press, the end of a drag or a key set. */
    (e: 'update:modelValue', value: LocationPoint): void;
    /** Called when the map library or the first tiles could not be loaded. */
    (e: 'load-error', error: unknown): void;
}>();

const attrs = useAttrs();
const text = useFamilyLabels(LOCATION_MAP_LABELS);
const describedId = useId();
const emptyId = useId();

const model = latchedModel<LocationPoint | null>(() => props.modelValue, null);
const value = computed(() => (holdableLocation(model.current.value) ? model.current.value : null));
const interactive = computed(() => !props.readonly && !props.disabled);
/** Disabled and not read-only: a read-only map beside `disabled` is shown, not faded. */
const off = computed(() => props.disabled && !props.readonly);

type State = 'loading' | 'ready' | 'failed';
const state = ref<State>('loading');
const driver = shallowRef<MapDriver | null>(null);
/** Counts the view's changes, so what is drawn over the map is placed again. */
const view = ref(0);
const canvas = ref<HTMLElement | null>(null);
const box = ref<HTMLElement | null>(null);
const dark = ref(false);

// --- Building the map. ---

type Press = {
    id: number;
    from: LocationPoint;
    x: number;
    y: number;
    /** The pointer's distance from the pin's tip, kept while it is dragged. */
    dx: number;
    dy: number;
    up: boolean;
    /** Where the drag has taken the point so far. */
    last: LocationPoint | null;
};
/** The pointer on the marker, from its press to its release. */
let press: Press | null = null;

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

onMounted(() => {
    readMode();
    stopAppearance = subscribeAppearance(readMode);
    loadMap().then((library) => {
        const element = canvas.value;
        if (!alive || element === null) return;
        const point = value.value;
        drawnTiles = currentTiles();
        try {
            driver.value = createMapDriver(
                library,
                element,
                {
                    center: point ?? props.center ?? { lat: 0, lng: 0 },
                    zoom: props.zoom ?? (point ? 15 : 3),
                    minZoom: props.minZoom,
                    maxZoom: props.maxZoom,
                    tileUrl: drawnTiles,
                    movable: !off.value,
                },
                {
                    view: () => {
                        view.value += 1;
                    },
                    press: (at) => {
                        if (interactive.value) setPoint(at);
                    },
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
    alive = false;
    stopAppearance?.();
    resizes?.disconnect();
    clearTimeout(sayTimer);
    clearTimeout(holdTimer);
    driver.value?.destroy();
    driver.value = null;
});

// Other tiles are a first round again, so a map whose tiles failed tries the new ones. A map whose
// library failed to load has nothing to hand them to and stays failed.
watch([() => props.tileUrl, () => props.tileUrlDark, dark], () => {
    const map = driver.value;
    const next = currentTiles();
    if (map === null || next === drawnTiles) return;
    drawnTiles = next;
    if (state.value === 'failed') state.value = 'loading';
    map.setTiles(next);
});
watch(off, (now) => driver.value?.setMovable(!now));

// A point set while nothing is dragged is brought into view: one typed into a box, set by a press
// or a key, or where the marker was dropped. A press or a drop within 48px of an edge therefore
// pans the map a little (docs/residuals.md). During a drag only the marker moves.
watch(value, (next) => {
    if (next === null || press !== null || driver.value === null) return;
    driver.value.reveal(next);
});

// --- The point. ---

/** Sets a point the map read off its projection: a press, a drop or the middle. */
function setPoint(point: LocationPoint): void {
    commit(holdMapPoint(point));
}

/** Sets a point as it is: an arrow's step is held already, and keeps a typed latitude. */
function commit(next: LocationPoint): void {
    model.set(next);
    emit('update:modelValue', next);
}

// --- The marker on screen. ---

const lifted = ref<LocationPoint | null>(null);
const shown = computed(() => lifted.value ?? value.value);

function placeOf(point: LocationPoint | null): { left: string; top: string } | null {
    // Read so the place is taken again whenever the view changes.
    void view.value;
    if (point === null || driver.value === null) return null;
    const at = driver.value.project(point);
    return { left: `${at.x}px`, top: `${at.y}px` };
}
const markerPlace = computed(() => placeOf(shown.value));
const canZoomIn = computed(() => {
    void view.value;
    return driver.value?.canZoomIn() ?? false;
});
const canZoomOut = computed(() => {
    void view.value;
    return driver.value?.canZoomOut() ?? false;
});

// A zoom button at the end of the range stays a tab stop, `aria-disabled`, and refuses its press,
// so the focus a key press left on it is not dropped; only a disabled map disables it natively.
function zoomIn(): void {
    if (!off.value && canZoomIn.value) driver.value?.zoomIn();
}
function zoomOut(): void {
    if (!off.value && canZoomOut.value) driver.value?.zoomOut();
}

// --- Dragging the marker. ---

let holdTimer: ReturnType<typeof setTimeout> | undefined;

function canvasPoint(event: PointerEvent): { x: number; y: number } {
    const rect = canvas.value?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
}

function onMarkerDown(event: PointerEvent): void {
    const point = value.value;
    if (!interactive.value || driver.value === null || point === null || event.button !== 0) {
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
    const at = canvasPoint(event);
    const tip = driver.value.project(point);
    press = {
        id: event.pointerId,
        from: point,
        x: event.clientX,
        y: event.clientY,
        dx: at.x - tip.x,
        dy: at.y - tip.y,
        up: false,
        last: null,
    };
    clearTimeout(holdTimer);
    if (event.pointerType === 'touch') {
        holdTimer = setTimeout(lift, MARKER_HOLD_MS);
    } else {
        lift();
    }
}

function lift(): void {
    if (press === null) return;
    press.up = true;
    lifted.value = press.from;
}

function onMarkerMove(event: PointerEvent): void {
    if (press === null || event.pointerId !== press.id || driver.value === null) return;
    if (!press.up) {
        // A finger that moves before it has rested is not picking the marker up.
        if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > MARKER_HOLD_SLOP) {
            endPress();
        }
        return;
    }
    const at = canvasPoint(event);
    const point = driver.value.unproject(at.x - press.dx, at.y - press.dy);
    press.last = point;
    lifted.value = point;
}

function onMarkerUp(event: PointerEvent): void {
    if (press === null || event.pointerId !== press.id) return;
    const { up, last } = press;
    endPress();
    if (up && last !== null) setPoint(last);
}

function onMarkerCancel(event: PointerEvent): void {
    if (press === null || event.pointerId !== press.id) return;
    // Nothing was set while the marker was carried, so there is nothing to put back.
    endPress();
}

function endPress(): void {
    clearTimeout(holdTimer);
    press = null;
    lifted.value = null;
}

// --- The keys and the wheel. ---

const announcement = ref('');
let sayTimer: ReturnType<typeof setTimeout> | undefined;

function sayLater(): void {
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => {
        const point = value.value;
        if (!alive || point === null) return;
        const line = formatLabel(text.value.locationMapMarkerAt, formatMapPoint(point));
        announcement.value = announcement.value === line ? `${line}\u00a0` : line;
    }, SAY_AFTER_MS);
}

const STEPS: Record<string, MapStep> = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
};

function onKeydown(event: KeyboardEvent): void {
    // Only the box's own keys: a zoom button or a link inside it keeps its own.
    if (event.target !== event.currentTarget) return;
    const map = driver.value;
    if (!interactive.value || map === null || state.value !== 'ready') return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const step = STEPS[event.key];
    if (step !== undefined) {
        event.preventDefault();
        const point = value.value;
        if (point === null) return;
        const next = stepMapPoint(point, map.view(), step, event.shiftKey);
        if (next.lat === point.lat && next.lng === point.lng) return;
        commit(next);
        map.reveal(next);
        sayLater();
    } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        map.zoomIn();
    } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        map.zoomOut();
    } else if (event.key === 'Enter') {
        if (value.value !== null) return;
        event.preventDefault();
        setPoint(map.middle());
        sayLater();
    } else if (event.key === 'Home') {
        if (value.value === null) return;
        event.preventDefault();
        map.centre(value.value);
    }
}

let wheel = 0;
function onWheel(event: WheelEvent): void {
    const map = driver.value;
    if (map === null || off.value || state.value !== 'ready') return;
    if (props.layout !== 'dialog' && !event.ctrlKey && !event.metaKey) return;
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

// --- What the box says. ---

const description = computed(() => {
    if (interactive.value) return text.value.locationMapHint;
    const point = value.value;
    return point ? formatLabel(text.value.locationMapMarkerAt, formatMapPoint(point)) : '';
});
const parts = computed(() => attributionParts(props.attribution));
const showEmpty = computed(
    () => props.layout === 'dialog' && interactive.value && value.value === null,
);
/** What the always-present polite region says: the failure, or the marker's place. */
const spoken = computed(() =>
    state.value === 'failed' ? text.value.locationMapFailed : announcement.value,
);

/** A caller's name wins over `label`. */
const ariaLabel = computed(() => {
    const given = attrs['aria-label'];
    return typeof given === 'string' && given !== '' ? given : props.label || undefined;
});
/** A caller's description (a field's hint and error) first, then the map's own. */
const ariaDescribedby = computed(() => {
    const ids = [
        typeof attrs['aria-describedby'] === 'string' ? attrs['aria-describedby'].trim() : '',
        showEmpty.value ? emptyId : '',
        description.value ? describedId : '',
    ].filter((id) => id !== '');
    return ids.length > 0 ? ids.join(' ') : undefined;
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
    <p v-if="showEmpty" :id="emptyId" data-slot="location-map-empty" :class="LOCATION_MAP_EMPTY">
        {{ text.locationMapEmpty }}
    </p>
    <div
        v-bind="boxAttrs()"
        ref="box"
        data-slot="location-map"
        role="group"
        aria-roledescription="map"
        :aria-label="ariaLabel"
        :aria-describedby="ariaDescribedby"
        :aria-busy="state === 'loading' ? 'true' : undefined"
        :aria-disabled="off ? 'true' : undefined"
        :data-state="state"
        :tabindex="interactive && state === 'ready' ? 0 : undefined"
        :class="
            cn(
                LOCATION_MAP,
                interactive && LOCATION_MAP_INTERACTIVE,
                lifted && LOCATION_MAP_DRAGGING,
                off && LOCATION_MAP_DISABLED,
                props.class,
            )
        "
    >
        <div ref="canvas" aria-hidden="true" :class="LOCATION_MAP_CANVAS" />
        <template v-if="state === 'ready'">
            <template v-if="lifted && markerPlace">
                <span aria-hidden="true" :class="LOCATION_MAP_SHADOW" :style="markerPlace" />
                <svg
                    aria-hidden="true"
                    viewBox="0 0 12 12"
                    :class="LOCATION_MAP_CROSS"
                    :style="markerPlace"
                >
                    <path d="M6 0v12M0 6h12" />
                </svg>
            </template>
            <span
                v-if="markerPlace"
                data-slot="location-map-marker"
                aria-hidden="true"
                :class="
                    cn(
                        LOCATION_MAP_MARKER,
                        interactive ? LOCATION_MAP_MARKER_MOVABLE : LOCATION_MAP_MARKER_FIXED,
                        lifted && LOCATION_MAP_MARKER_LIFTED,
                    )
                "
                :style="markerPlace"
                @pointerdown="onMarkerDown"
                @pointermove="onMarkerMove"
                @pointerup="onMarkerUp"
                @pointercancel="onMarkerCancel"
            >
                <svg viewBox="0 0 30 40" :class="LOCATION_MAP_PIN">
                    <path
                        :class="LOCATION_MAP_PIN_HAIRLINE"
                        d="M15 38C15 38 3 24 3 15a12 12 0 0 1 24 0c0 9-12 23-12 23z"
                    />
                    <path
                        :class="LOCATION_MAP_PIN_BODY"
                        d="M15 38C15 38 3 24 3 15a12 12 0 0 1 24 0c0 9-12 23-12 23z"
                    />
                    <circle :class="LOCATION_MAP_PIN_DOT" cx="15" cy="15" r="4.5" />
                </svg>
            </span>
            <div :class="LOCATION_MAP_ZOOM_PLATE">
                <button
                    type="button"
                    data-slot="location-map-zoom"
                    :aria-label="text.locationMapZoomIn"
                    :disabled="off"
                    :aria-disabled="!off && !canZoomIn ? 'true' : undefined"
                    :class="LOCATION_MAP_ZOOM"
                    @click="zoomIn"
                >
                    <PlusIcon />
                </button>
                <button
                    type="button"
                    data-slot="location-map-zoom"
                    :aria-label="text.locationMapZoomOut"
                    :disabled="off"
                    :aria-disabled="!off && !canZoomOut ? 'true' : undefined"
                    :class="LOCATION_MAP_ZOOM"
                    @click="zoomOut"
                >
                    <MinusIcon />
                </button>
            </div>
            <div
                v-if="parts.length > 0"
                data-slot="location-map-attribution"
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
            data-slot="location-map-status"
            :class="LOCATION_MAP_STATUS"
        >
            <LoaderCircleIcon :class="LOCATION_MAP_SPINNER" />
            <span>{{ text.locationMapLoading }}</span>
        </div>
        <div v-else data-slot="location-map-status" :class="LOCATION_MAP_STATUS">
            <CircleAlertIcon :class="LOCATION_MAP_STATUS_ICON" />
            <span>{{ text.locationMapFailed }}</span>
        </div>
        <span v-if="description" :id="describedId" class="sr-only">{{ description }}</span>
        <span role="status" aria-live="polite" class="sr-only">{{ spoken }}</span>
    </div>
</template>
