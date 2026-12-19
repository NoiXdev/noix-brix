<script setup lang="ts">
import {
    coordinateInRange,
    formatCoordinate,
    formatLabel,
    holdableLocation,
    parseCoordinate,
    parseCoordinatePair,
    roundTypedCoordinate,
    type CoordinateAxis,
    type CoordinateReading,
    type LocationFieldLabels,
    type LocationPoint,
} from '@noix-dev/brix-core';
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue';
import { cn } from '../../lib/cn';
import {
    LOCATION_FIELD_ADORNMENT,
    LOCATION_FIELD_BOX,
    LOCATION_FIELD_BOX_READONLY,
    LOCATION_FIELD_INPUT,
    LOCATION_FIELD_ROW,
} from './locationFieldClasses';

/**
 * The location field's two boxes, latitude and longitude, private to the family: the field draws
 * them under its label and its map dialog draws a second pair bound to the draft. They read what
 * is typed, refuse what they cannot hold, round to `precision`, take a pasted pair into both and
 * write a point always; the host draws the refusal's message and the status lines they report.
 *
 * Only an edit writes: a blur or an Enter after text was typed reads both boxes. With one box
 * read and the other empty, a Tab to the other box refuses nothing, while Enter, or focus leaving
 * the two boxes, refuses with `locationFieldBoth` on the empty one. A value from the parent is
 * shown at once over typed text, but for the echo of the boxes' own last write.
 */
const props = defineProps<{
    /** The point the boxes show; anything that is not a holdable point shows empty boxes. */
    modelValue: LocationPoint | null | undefined;
    /** Decimal places written, already held to 0..8. */
    precision: number;
    /** The family's labels, the caller's `labels` laid over them. */
    text: LocationFieldLabels;
    disabled: boolean;
    readonly: boolean;
    /** Draws both boxes invalid, the caller's `aria-invalid`, while no refusal of theirs stands. */
    invalid: boolean;
    /** Puts `aria-required` on both inputs. */
    required?: boolean;
    /** The latitude input's `id`, so that a label pointing at the field focuses it. */
    latId?: string;
    placeholder?: { lat?: string; lng?: string };
    /** Ids handed to both inputs' `aria-describedby`. */
    describedBy?: string;
}>();
const emit = defineEmits<{
    (e: 'update:modelValue', value: LocationPoint | null): void;
    (e: 'refusal-change', message: string | null): void;
    /** The lines that say what the last commit did (a paste, a rounding), `[]` on the next edit. */
    (e: 'status', lines: string[]): void;
    /** Whether either box holds text, said at once and on every change. */
    (e: 'filled', filled: boolean): void;
}>();

const AXES: CoordinateAxis[] = ['lat', 'lng'];

const held = (value: LocationPoint | null | undefined): LocationPoint | null =>
    holdableLocation(value) ? value : null;
const writtenOf = (value: LocationPoint | null | undefined, axis: CoordinateAxis): string => {
    const point = held(value);
    return point ? formatCoordinate(point[axis], props.precision) : '';
};

const text = ref<Record<CoordinateAxis, string>>({
    lat: writtenOf(props.modelValue, 'lat'),
    lng: writtenOf(props.modelValue, 'lng'),
});
/** Whether either box was typed in since the boxes last wrote; only then does a blur read them. */
const dirty = ref(false);
let lastWritten: { value: LocationPoint | null } | null = null;
const refusal = ref<{ axis: CoordinateAxis; message: string } | null>(null);
const row = ref<HTMLElement | null>(null);
const inputs = ref<Record<CoordinateAxis, HTMLInputElement | null>>({ lat: null, lng: null });

watch(
    () => text.value.lat !== '' || text.value.lng !== '',
    (filled) => emit('filled', filled),
    { immediate: true },
);

const ids = {
    lat: { name: useId(), unit: useId() },
    lng: { name: useId(), unit: useId() },
};

const same = (a: LocationPoint | null, b: LocationPoint | null) =>
    a === b || (a !== null && b !== null && a.lat === b.lat && a.lng === b.lng);

// Keyed on the two numbers, never on the object: a parent may pass a new literal on each render.
const heldKey = (value: LocationPoint | null) => (value ? `${value.lat},${value.lng}` : null);
watch(
    () => heldKey(held(props.modelValue)),
    () => {
        const value = held(props.modelValue);
        const echo = lastWritten !== null && same(value, lastWritten.value);
        lastWritten = null;
        if (refusal.value || (dirty.value && !echo)) {
            dirty.value = false;
            refuse(null);
        } else if (dirty.value) {
            return;
        }
        text.value = { lat: writtenOf(value, 'lat'), lng: writtenOf(value, 'lng') };
    },
);

onBeforeUnmount(() => {
    if (refusal.value) emit('refusal-change', null);
});

function refuse(next: { axis: CoordinateAxis; message: string } | null): void {
    // Set at once, not after a render: the submit an Enter starts reads it in the same task.
    for (const axis of AXES) {
        inputs.value[axis]?.setCustomValidity(next?.axis === axis ? next.message : '');
    }
    if (refusal.value?.message === next?.message && refusal.value?.axis === next?.axis) return;
    const changed = (refusal.value?.message ?? null) !== (next?.message ?? null);
    refusal.value = next;
    if (changed) emit('refusal-change', next?.message ?? null);
}

function exampleOf(axis: CoordinateAxis): string {
    return props.placeholder?.[axis] || '12.5';
}

/** The refusal a box's reading earns, or `null` when it is empty or a number in range. */
function refusalOf(axis: CoordinateAxis, reading: CoordinateReading): string | null {
    if (reading.kind === 'unreadable') {
        return formatLabel(props.text.locationFieldUnreadable, { example: exampleOf(axis) });
    }
    if (reading.kind === 'number' && !coordinateInRange(axis, reading.value)) {
        return axis === 'lat'
            ? props.text.locationFieldLatitudeRange
            : props.text.locationFieldLongitudeRange;
    }
    return null;
}

/**
 * Reads both boxes and writes them, or refuses. `first` is the box the commit came from, checked
 * first; `leaving` says focus is leaving the two boxes (or Enter was pressed), the only time one
 * empty box beside a reading is refused.
 */
function commit(
    first: CoordinateAxis,
    leaving: boolean,
    pasted = false,
): LocationPoint | null | undefined {
    if (!dirty.value || props.readonly) return held(props.modelValue);
    const readings = {
        lat: parseCoordinate(text.value.lat),
        lng: parseCoordinate(text.value.lng),
    };
    for (const axis of first === 'lat' ? AXES : [...AXES].reverse()) {
        const message = refusalOf(axis, readings[axis]);
        if (message) {
            refuse({ axis, message });
            if (pasted) emit('status', [props.text.locationFieldPasted]);
            return undefined;
        }
    }
    const { lat, lng } = readings;
    if (lat.kind === 'empty' && lng.kind === 'empty') {
        dirty.value = false;
        text.value = { lat: '', lng: '' };
        refuse(null);
        setValue(null);
        return null;
    }
    if (lat.kind !== 'number' || lng.kind !== 'number') {
        if (!leaving) return undefined;
        refuse({
            axis: lat.kind === 'empty' ? 'lat' : 'lng',
            message: props.text.locationFieldBoth,
        });
        return undefined;
    }
    dirty.value = false;
    refuse(null);
    const lines: string[] = [];
    if (pasted) lines.push(props.text.locationFieldPasted);
    const roundedAxis = AXES.find(
        (axis) => (readings[axis] as { decimals: number }).decimals > props.precision,
    );
    if (roundedAxis) {
        lines.push(
            formatLabel(props.text.locationFieldRounded, {
                precision: props.precision,
                typed: text.value[roundedAxis].trim(),
            }),
        );
    }
    const value = {
        // Rounded on the digits as typed, so the rounding line's typed text and its result agree.
        lat: roundTypedCoordinate(text.value.lat, props.precision) ?? lat.value,
        lng: roundTypedCoordinate(text.value.lng, props.precision) ?? lng.value,
    };
    text.value = {
        lat: formatCoordinate(value.lat, props.precision),
        lng: formatCoordinate(value.lng, props.precision),
    };
    emit('status', lines);
    setValue(value);
    return value;
}

function setValue(value: LocationPoint | null): void {
    if (same(held(props.modelValue), value)) return;
    lastWritten = { value };
    emit('update:modelValue', value);
}

function onInput(axis: CoordinateAxis, event: Event): void {
    text.value = { ...text.value, [axis]: (event.target as HTMLInputElement).value };
    dirty.value = true;
    // A keystroke ends the echo: a parent value that arrives after it is the parent's, even when
    // it equals the boxes' last write, and it is shown over the typed text.
    lastWritten = null;
    refuse(null);
    emit('status', []);
}

function onBlur(axis: CoordinateAxis, event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    commit(axis, !(next && row.value?.contains(next)));
}

function onKeydown(axis: CoordinateAxis, event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.isComposing) commit(axis, true);
}

function onPaste(axis: CoordinateAxis, event: ClipboardEvent): void {
    if (props.readonly || props.disabled) return;
    const pair = parseCoordinatePair(event.clipboardData?.getData('text') ?? '');
    if (!pair) return;
    event.preventDefault();
    text.value = { lat: pair[0], lng: pair[1] };
    dirty.value = true;
    refuse(null);
    commit(axis, true, true);
}

// A refusal of the boxes' own wins over the given `aria-invalid`, which a `FormField` sets when its
// error is that refusal: the edge goes on the box the refusal is about, never on both.
const invalidOn = (axis: CoordinateAxis) =>
    refusal.value ? refusal.value.axis === axis : props.invalid;

const boxes = computed(() =>
    AXES.map((axis) => ({
        axis,
        name: axis === 'lat' ? props.text.locationFieldLatitude : props.text.locationFieldLongitude,
        short:
            axis === 'lat'
                ? props.text.locationFieldLatitudeShort
                : props.text.locationFieldLongitudeShort,
    })),
);

/** Empties both boxes and drops a refusal; the host emits `null` and moves the focus. */
function clear(): void {
    dirty.value = false;
    text.value = { lat: '', lng: '' };
    refuse(null);
    emit('status', []);
}

defineExpose({
    /** Moves the focus to the latitude input. */
    focus: () => inputs.value.lat?.focus(),
    /** Empties both boxes and drops a refusal. */
    clear,
    /**
     * Reads the boxes as Enter does and returns the point they hold, `null` when both are empty, or
     * `undefined` when they refuse: the map dialog's Apply calls it, as a press takes no focus.
     */
    commit: () => commit('lat', true),
});
</script>

<template>
    <div ref="row" data-slot="location-field-row" :class="LOCATION_FIELD_ROW">
        <div
            v-for="box in boxes"
            :key="box.axis"
            data-slot="location-field-box"
            :data-axis="box.axis"
            :aria-invalid="invalidOn(box.axis) ? 'true' : undefined"
            :class="cn(LOCATION_FIELD_BOX, props.readonly && LOCATION_FIELD_BOX_READONLY)"
        >
            <span aria-hidden="true" :class="LOCATION_FIELD_ADORNMENT">{{ box.short }}</span>
            <input
                :id="box.axis === 'lat' ? props.latId : undefined"
                :ref="(el) => (inputs[box.axis] = el as HTMLInputElement | null)"
                data-slot="location-field-input"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                :value="text[box.axis]"
                :placeholder="props.placeholder?.[box.axis]"
                :disabled="props.disabled || undefined"
                :readonly="props.readonly || undefined"
                :aria-labelledby="`${ids[box.axis].name} ${ids[box.axis].unit}`"
                :aria-describedby="props.describedBy"
                :aria-required="props.required ? 'true' : undefined"
                :aria-invalid="invalidOn(box.axis) ? 'true' : undefined"
                :class="LOCATION_FIELD_INPUT"
                @input="onInput(box.axis, $event)"
                @blur="onBlur(box.axis, $event)"
                @keydown="onKeydown(box.axis, $event)"
                @paste="onPaste(box.axis, $event)"
            />
            <span aria-hidden="true" :class="LOCATION_FIELD_ADORNMENT">°</span>
            <span :id="ids[box.axis].name" class="sr-only">{{ box.name }}</span>
            <span :id="ids[box.axis].unit" class="sr-only">{{ props.text.locationFieldUnit }}</span>
        </div>
    </div>
</template>
