<script setup lang="ts">
import {
    BREAKPOINTS,
    clampPrecision,
    formatCoordinate,
    formatLabel,
    holdableLocation,
    LOCATION_FIELD_LABELS,
    locateErrorCode,
    roundCoordinate,
    type LocateErrorCode,
    type LocationFieldLabels,
    type LocationPoint,
} from '@noix-dev/brix-core';
import {
    computed,
    onBeforeUnmount,
    onMounted,
    ref,
    useAttrs,
    useId,
    useSlots,
    watch,
    watchEffect,
    type HTMLAttributes,
} from 'vue';
import { cn } from '../../lib/cn';
import { createConfirmGuard } from '../../lib/confirmGuard';
import { useFamilyLabels } from '../../lib/familyLabels';
import { latchedModel } from '../../lib/latchedModel';
import type { ElementPassThrough } from '../../lib/passThrough';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { Button } from '../button';
import { Dialog } from '../dialog';
import { injectFormField, provideNoFormField } from '../form-field/formFieldContext';
import { CheckIcon, CircleAlertIcon, LocateIcon, MapIcon, XIcon } from '../icon';
import LocationBoxes from './LocationBoxes.vue';
import type { LocationFieldMapSlotProps } from './types';
import {
    LOCATION_FIELD,
    LOCATION_FIELD_ACTIONS,
    LOCATION_FIELD_DIALOG_BODY,
    LOCATION_FIELD_DIALOG_ERROR,
    LOCATION_FIELD_MAP,
    LOCATION_FIELD_SHEET_BUTTON,
    LOCATION_FIELD_STATUS,
    LOCATION_FIELD_STATUS_ERROR,
    LOCATION_FIELD_STATUS_ICON,
} from './locationFieldClasses';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

defineOptions({ inheritAttrs: false });

/**
 * A field for a place's coordinates: latitude and longitude as two typed boxes, usable with no
 * map at all. Its value is `{ lat, lng }` in decimal degrees, or `null` while it is empty. A box
 * reads a point or a lone comma as the decimal mark (`50,9375`) and always writes a point; a pair
 * pasted into either box (`50.937531, 6.960279`, or split by a semicolon, a tab or a space) fills
 * both and says so. The value is written on blur of a box after an edit and on Enter, only when
 * both boxes read and are in range (latitude -90 to 90, longitude -180 to 180), rounded to
 * `precision` decimal places (6 by default), which the status line says when it rounds.
 *
 * Text it cannot read, a coordinate out of range, and one box left empty beside the other when
 * focus leaves the boxes or Enter is pressed are refusals, as in the duration field: the text
 * stays, the value does not change, the box takes the invalid edge and `refusal-change` carries
 * the message for a `FormField`'s `error`. A value from the parent that is not two finite numbers
 * in range is drawn empty, with a development warning naming the prop.
 *
 * `locate` draws "Use my location" after mount, where the browser offers geolocation in a secure
 * context: a press asks for one fix (`locateOptions`), fills the boxes and says the accuracy, or
 * draws the failure's line and calls `locate-error` with `denied`, `unavailable` or `timeout`.
 * Clear, drawn while there is something to clear, empties both boxes, emits `null` and moves the
 * focus to the latitude box.
 *
 * The `map` slot draws a map the application brings: behind "Pick on map", in brix's `Dialog`,
 * which edits a draft with its own two boxes and hands it back with "Use this location" (the
 * default, `mapLayout="dialog"`; a bottom sheet below `sm`), or under the boxes, where the map
 * and the boxes are one value (`mapLayout="inline"`, in an `isolate` box so a map library's own
 * layers stay below the page's overlays). Without the slot neither is drawn. `LocationMap`, behind
 * its own door (`@noix-dev/brix-vue/location-map`), fills the slot: `value` is its `modelValue`,
 * `update` its `@update:model-value`, and `disabled`, `readonly`, `layout` and `label` its props.
 *
 * The root is a group, named by the `FormField`'s label through `v-bind="attrs"`; its label text
 * also names the dialog and the Clear button. `id` goes on the latitude input, so the label
 * focuses it when pressed; `class`, `style`, `aria-labelledby` and every other attribute and
 * listener land on the root; `aria-describedby`, `aria-required` and `aria-invalid` go to both
 * inputs. While a refusal of the field's own stands, only the box it is about is invalid and the
 * given `aria-invalid` (which a `FormField` sets when its error is that refusal) is not read;
 * with none standing, it marks both. `name` posts `name[lat]` and `name[lng]` through hidden
 * inputs, each the written number or the empty string, and `form` goes on both. Announcements go
 * through one polite live region, and the map dialog has one of its own.
 */
const props = withDefaults(
    defineProps<
        {
            /** The place, `null` while empty. Leave it out and the field keeps its own. */
            modelValue?: LocationPoint | null;
            /** Decimal places written and emitted, 0 to 8. */
            precision?: number;
            /** Draws "Use my location" where the browser offers geolocation, after mount. */
            locate?: boolean;
            /** Handed to the browser's geolocation as they are; `timeout` is 10000 unless given. */
            locateOptions?: { timeout?: number; maximumAge?: number; highAccuracy?: boolean };
            /** Where the `map` slot is drawn: behind a button in a dialog, or under the boxes. */
            mapLayout?: 'dialog' | 'inline';
            /** Greys the field out and draws its actions disabled. */
            disabled?: boolean;
            /** Shows the place without letting it change, and draws no actions. */
            readonly?: boolean;
            /** Shown in an empty box. */
            placeholder?: { lat?: string; lng?: string };
            /** Posts `name[lat]` and `name[lng]` through hidden inputs. */
            name?: string;
            /** The form the hidden inputs post into, by its id. */
            form?: string;
            /** Replaces words of the label contract, member by member. */
            labels?: Partial<LocationFieldLabels>;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'role'>
    >(),
    {
        modelValue: undefined,
        precision: 6,
        locate: false,
        locateOptions: undefined,
        mapLayout: 'dialog',
        disabled: false,
        readonly: false,
        placeholder: undefined,
        name: undefined,
        form: undefined,
        labels: undefined,
        class: undefined,
    },
);
const emit = defineEmits<{
    /** Called with the place, or `null`, when a commit writes a new one. */
    (e: 'update:modelValue', value: LocationPoint | null): void;
    /** Called with a refusal's message, and with `null` when the next keystroke clears it. */
    (e: 'refusal-change', message: string | null): void;
    /** Called with the reason after the field drew its line for a failed "Use my location". */
    (e: 'locate-error', code: LocateErrorCode): void;
}>();
defineSlots<{
    /** What draws the map; given the point, a way to set it, `disabled`, `readonly`, `layout` and the label. */
    map?: (props: LocationFieldMapSlotProps) => unknown;
}>();

const attrs = useAttrs();
const slots = useSlots();
const contract = useFamilyLabels(LOCATION_FIELD_LABELS);
const text = computed<LocationFieldLabels>(() => ({
    ...contract.value,
    ...Object.fromEntries(Object.entries(props.labels ?? {}).filter(([, v]) => v !== undefined)),
}));
const field = injectFormField();
// The field's wiring reaches this control and no deeper: a control in the map slot is not it.
provideNoFormField();

const statusId = useId();
const places = computed(() => clampPrecision(props.precision));
const model = latchedModel<LocationPoint | null>(() => props.modelValue, null);
const value = computed(() => (holdableLocation(model.current.value) ? model.current.value : null));

let warned = false;
watchEffect(() => {
    const given = model.current.value;
    if (warned || given === null || given === undefined || holdableLocation(given)) return;
    if (process.env.NODE_ENV === 'production') return;
    warned = true;
    console.warn(
        "Warning: a `LocationField`'s `modelValue` is not a latitude from -90 to 90 and a " +
            'longitude from -180 to 180; the field shows it empty.',
    );
});

/** The label text: the surrounding `FormField`'s, else the `aria-label` attribute. */
const labelText = computed(
    () =>
        field?.value.label ?? (typeof attrs['aria-label'] === 'string' ? attrs['aria-label'] : ''),
);
const locked = computed(() => props.disabled || props.readonly);
const hasMap = () => Boolean(slots.map);

// --- What the root and the inputs take. ---

const rootAttrs = computed(() =>
    Object.fromEntries(
        Object.entries(attrs).filter(
            ([key]) =>
                !['class', 'id', 'aria-describedby', 'aria-invalid', 'aria-required'].includes(key),
        ),
    ),
);
const givenInvalid = computed(
    () => attrs['aria-invalid'] === 'true' || attrs['aria-invalid'] === true,
);
const givenRequired = computed(
    () => attrs['aria-required'] === 'true' || attrs['aria-required'] === true,
);
/** The `id` goes on the latitude input, so a `FormField`'s label focuses it when pressed. */
const latId = computed(() => (typeof attrs.id === 'string' ? attrs.id : undefined));

// --- The status lines and the live region. ---

const boxLines = ref<string[]>([]);
type LocateLine =
    | { kind: 'busy' }
    | { kind: 'found'; text: string }
    | { kind: 'failed'; first: string; second: string };
const locateLine = ref<LocateLine | null>(null);
const announcement = ref('');
const hasStatus = computed(() => boxLines.value.length > 0 || locateLine.value !== null);
const describedBy = computed(
    () =>
        [attrs['aria-describedby'] as string | undefined, hasStatus.value ? statusId : undefined]
            .filter(Boolean)
            .join(' ') || undefined,
);

/**
 * Writes a sentence into the live region. The same sentence twice in a row is told apart by a
 * trailing no-break space, so the region's text changes and the sentence is read again.
 */
function sayInto(region: { value: string }, line: string): void {
    region.value = region.value === line ? `${line}\u00a0` : line;
}
function say(line: string): void {
    sayInto(announcement, line);
}

function onBoxStatus(lines: string[]): void {
    boxLines.value = lines;
    // The next edit ends a locate's line too, but not while the browser is still looking.
    if (lines.length === 0 && locateLine.value?.kind !== 'busy') locateLine.value = null;
    if (lines.length > 0) say(lines.join(' '));
}

// --- The value. ---

const hiddenLat = ref<HTMLInputElement | null>(null);
const hiddenLng = ref<HTMLInputElement | null>(null);
const posted = (point: LocationPoint | null, axis: 'lat' | 'lng') =>
    point ? formatCoordinate(point[axis], places.value) : '';

function setValue(next: LocationPoint | null): void {
    const current = value.value;
    if (
        current === next ||
        (current && next && current.lat === next.lat && current.lng === next.lng)
    ) {
        return;
    }
    // Written into the hidden inputs at once, so a submit in the same task posts the new value.
    if (hiddenLat.value) hiddenLat.value.value = posted(next, 'lat');
    if (hiddenLng.value) hiddenLng.value.value = posted(next, 'lng');
    model.set(next);
    emit('update:modelValue', next);
}

/** A point from a map or the browser, rounded; `undefined` when it is no holdable point. */
function rounded(point: LocationPoint | null): LocationPoint | null | undefined {
    if (point === null) return null;
    if (!holdableLocation(point)) {
        if (process.env.NODE_ENV !== 'production') {
            console.warn(
                "Warning: a `LocationField`'s map set a point out of range; it was ignored.",
            );
        }
        return undefined;
    }
    return {
        lat: roundCoordinate(point.lat, places.value),
        lng: roundCoordinate(point.lng, places.value),
    };
}

// --- The boxes' reach. ---

type BoxesHandle = {
    focus: () => void;
    clear: () => void;
};
const boxes = ref<BoxesHandle | null>(null);
const filled = ref(false);

// --- Use my location. ---

const canLocate = ref(false);
let alive = true;
let asked = 0;
onMounted(() => {
    canLocate.value =
        typeof window !== 'undefined' &&
        window.isSecureContext === true &&
        typeof navigator !== 'undefined' &&
        'geolocation' in navigator;
});
onBeforeUnmount(() => {
    alive = false;
});

function locateNow(): void {
    if (locked.value || locateLine.value?.kind === 'busy') return;
    const run = ++asked;
    locateLine.value = { kind: 'busy' };
    boxLines.value = [];
    say(text.value.locationFieldLocating);
    const options = { timeout: 10000, ...props.locateOptions };
    const asks: PositionOptions = { timeout: options.timeout };
    if (options.maximumAge !== undefined) asks.maximumAge = options.maximumAge;
    if (options.highAccuracy !== undefined) asks.enableHighAccuracy = options.highAccuracy;
    navigator.geolocation.getCurrentPosition(
        (position) => {
            if (!alive || run !== asked) return;
            const next = rounded({ lat: position.coords.latitude, lng: position.coords.longitude });
            if (next === undefined || next === null) {
                fail('unavailable');
                return;
            }
            const line = formatLabel(text.value.locationFieldLocated, {
                accuracy: Math.round(position.coords.accuracy),
            });
            locateLine.value = { kind: 'found', text: line };
            say(line);
            setValue(next);
        },
        (error) => {
            if (!alive || run !== asked) return;
            fail(locateErrorCode(error.code));
        },
        asks,
    );
}

function fail(code: LocateErrorCode): void {
    const first =
        code === 'denied'
            ? text.value.locationFieldDenied
            : code === 'timeout'
              ? text.value.locationFieldTimeout
              : text.value.locationFieldUnavailable;
    const second = hasMap()
        ? text.value.locationFieldTypeOrPick
        : text.value.locationFieldTypeInstead;
    locateLine.value = { kind: 'failed', first, second };
    say(`${first} ${second}`);
    emit('locate-error', code);
}

// --- Clear. ---

const canClear = computed(() => value.value !== null || filled.value);
const clearName = computed(() =>
    labelText.value
        ? `${text.value.locationFieldClear}, ${labelText.value}`
        : text.value.locationFieldClear,
);

function clearNow(): void {
    if (locked.value) return;
    // A locate still under way is dropped: its answer must not refill what was just cleared.
    asked += 1;
    boxes.value?.clear();
    locateLine.value = null;
    setValue(null);
    boxes.value?.focus();
    say(text.value.locationFieldCleared);
}

// --- The map dialog. ---

const narrow = useBreakpoint(`(max-width: ${BREAKPOINTS.sm - 1}px)`);
const open = ref(false);
const draft = ref<LocationPoint | null>(null);
const draftRefusal = ref<string | null>(null);
const draftLines = ref<string[]>([]);
const draftFilled = ref(false);
const draftBoxes = ref<{ commit: () => LocationPoint | null | undefined } | null>(null);
const draftErrorId = useId();
const draftStatusId = useId();
const draftAnnouncement = ref('');
/** The dialog's inputs are described by its refusal and its lines, as the field's are by its. */
const draftDescribedBy = computed(
    () =>
        [
            draftRefusal.value ? draftErrorId : undefined,
            draftLines.value.length > 0 ? draftStatusId : undefined,
        ]
            .filter(Boolean)
            .join(' ') || undefined,
);
function onDraftRefusal(message: string | null): void {
    draftRefusal.value = message;
    if (message) sayInto(draftAnnouncement, message);
}
function onDraftStatus(lines: string[]): void {
    draftLines.value = lines;
    if (lines.length > 0) sayInto(draftAnnouncement, lines.join(' '));
}
/** Apply waits for a point: one in the draft, or text in its boxes that Apply reads first. */
const canApply = computed(
    () => draftRefusal.value === null && (draft.value !== null || draftFilled.value),
);
const pickButton = ref<InstanceType<typeof Button> | null>(null);
const guard = createConfirmGuard();

function openDialog(): void {
    if (locked.value) return;
    draft.value = value.value;
    draftRefusal.value = null;
    draftLines.value = [];
    draftFilled.value = false;
    draftAnnouncement.value = '';
    guard.release();
    open.value = true;
}

// A field that turns disabled or read-only shuts its dialog and drops the draft.
watch(locked, (now) => {
    if (!now) return;
    open.value = false;
    draft.value = null;
    draftRefusal.value = null;
    draftLines.value = [];
    draftFilled.value = false;
});

function setDraft(point: LocationPoint | null): void {
    const next = rounded(point);
    if (next === undefined) return;
    draft.value = next;
}

function apply(): void {
    // A press takes no focus, so text typed into the dialog's boxes has not been read yet.
    const read = draftBoxes.value ? draftBoxes.value.commit() : draft.value;
    if (read === undefined || read === null || draftRefusal.value !== null) return;
    const current = value.value;
    if (current && current.lat === read.lat && current.lng === read.lng) {
        open.value = false;
        return;
    }
    if (!guard.take()) return;
    open.value = false;
    setValue(read);
}

/** The dialog has no trigger of its own for the engine, so the focus goes back to the button. */
function returnFocus(event: Event): void {
    event.preventDefault();
    (pickButton.value?.$el as HTMLElement | undefined)?.focus();
}

function setFromMap(point: LocationPoint | null): void {
    if (locked.value) return;
    const next = rounded(point);
    if (next === undefined) return;
    setValue(next);
}
</script>

<template>
    <div
        v-bind="rootAttrs"
        role="group"
        data-slot="location-field"
        :class="cn(LOCATION_FIELD, props.class)"
    >
        <LocationBoxes
            ref="boxes"
            :model-value="value"
            :precision="places"
            :text="text"
            :disabled="props.disabled"
            :readonly="props.readonly"
            :invalid="givenInvalid"
            :required="givenRequired"
            :lat-id="latId"
            :placeholder="props.placeholder"
            :described-by="describedBy"
            @update:model-value="setValue"
            @refusal-change="emit('refusal-change', $event)"
            @status="onBoxStatus"
            @filled="filled = $event"
        />
        <div
            v-if="
                !props.readonly &&
                ((props.locate && canLocate) ||
                    (hasMap() && props.mapLayout === 'dialog') ||
                    canClear)
            "
            :class="LOCATION_FIELD_ACTIONS"
        >
            <Button
                v-if="props.locate && canLocate"
                type="button"
                variant="outline"
                size="sm"
                :disabled="props.disabled"
                :loading="locateLine?.kind === 'busy'"
                @click="locateNow"
            >
                <LocateIcon data-icon="inline-start" />
                {{ text.locationFieldLocate }}
            </Button>
            <Button
                v-if="hasMap() && props.mapLayout === 'dialog'"
                ref="pickButton"
                type="button"
                variant="outline"
                size="sm"
                aria-haspopup="dialog"
                :disabled="props.disabled"
                @click="openDialog"
            >
                <MapIcon data-icon="inline-start" />
                {{ text.locationFieldPickOnMap }}
            </Button>
            <Button
                v-if="canClear"
                type="button"
                variant="ghost"
                size="sm"
                :aria-label="clearName"
                :disabled="props.disabled"
                @click="clearNow"
            >
                <XIcon data-icon="inline-start" />
                {{ text.locationFieldClear }}
            </Button>
        </div>
        <div v-if="hasStatus" :id="statusId" class="grid gap-1">
            <p
                v-for="line in boxLines"
                :key="line"
                data-slot="location-field-status"
                :class="LOCATION_FIELD_STATUS"
            >
                {{ line }}
            </p>
            <p
                v-if="locateLine?.kind === 'busy'"
                data-slot="location-field-status"
                :class="LOCATION_FIELD_STATUS"
            >
                {{ text.locationFieldLocating }}
            </p>
            <p
                v-else-if="locateLine?.kind === 'found'"
                data-slot="location-field-status"
                :class="LOCATION_FIELD_STATUS"
            >
                <CheckIcon :class="LOCATION_FIELD_STATUS_ICON" />
                <span>{{ locateLine.text }}</span>
            </p>
            <p
                v-else-if="locateLine?.kind === 'failed'"
                data-slot="location-field-status"
                :class="cn(LOCATION_FIELD_STATUS, LOCATION_FIELD_STATUS_ERROR)"
            >
                <CircleAlertIcon :class="LOCATION_FIELD_STATUS_ICON" />
                <span
                    ><span>{{ locateLine.first }}</span> <span>{{ locateLine.second }}</span></span
                >
            </p>
        </div>
        <div
            v-if="hasMap() && props.mapLayout === 'inline'"
            data-slot="location-field-map"
            :class="LOCATION_FIELD_MAP"
        >
            <slot
                name="map"
                :value="value"
                :update="setFromMap"
                :disabled="locked"
                :readonly="props.readonly"
                layout="inline"
                :label="labelText"
            />
        </div>
        <span role="status" aria-live="polite" class="sr-only">{{ announcement }}</span>
        <template v-if="props.name !== undefined">
            <input
                ref="hiddenLat"
                type="hidden"
                :name="`${props.name}[lat]`"
                :form="props.form"
                :value="posted(value, 'lat')"
                :disabled="props.disabled || undefined"
            />
            <input
                ref="hiddenLng"
                type="hidden"
                :name="`${props.name}[lng]`"
                :form="props.form"
                :value="posted(value, 'lng')"
                :disabled="props.disabled || undefined"
            />
        </template>

        <Dialog
            v-if="hasMap() && props.mapLayout === 'dialog'"
            v-model:open="open"
            size="lg"
            :title="labelText || text.locationFieldPickOnMap"
            :sheet="narrow"
            @close-auto-focus="returnFocus"
        >
            <div data-slot="location-field-dialog" :class="LOCATION_FIELD_DIALOG_BODY">
                <LocationBoxes
                    ref="draftBoxes"
                    :model-value="draft"
                    :precision="places"
                    :text="text"
                    :disabled="false"
                    :readonly="false"
                    :invalid="false"
                    :placeholder="props.placeholder"
                    :described-by="draftDescribedBy"
                    @update:model-value="draft = $event"
                    @refusal-change="onDraftRefusal"
                    @status="onDraftStatus"
                    @filled="draftFilled = $event"
                />
                <p v-if="draftRefusal" :id="draftErrorId" :class="LOCATION_FIELD_DIALOG_ERROR">
                    {{ draftRefusal }}
                </p>
                <div v-if="draftLines.length > 0" :id="draftStatusId" class="grid gap-1">
                    <p v-for="line in draftLines" :key="line" :class="LOCATION_FIELD_STATUS">
                        {{ line }}
                    </p>
                </div>
                <span role="status" aria-live="polite" class="sr-only">{{
                    draftAnnouncement
                }}</span>
                <slot
                    name="map"
                    :value="draft"
                    :update="setDraft"
                    :disabled="false"
                    :readonly="false"
                    layout="dialog"
                    :label="labelText"
                />
            </div>
            <template #footer>
                <Button
                    type="button"
                    variant="outline"
                    :class="narrow ? LOCATION_FIELD_SHEET_BUTTON : undefined"
                    @click="open = false"
                >
                    {{ text.cancel }}
                </Button>
                <Button
                    type="button"
                    :class="narrow ? LOCATION_FIELD_SHEET_BUTTON : undefined"
                    :disabled="!canApply"
                    @click="apply"
                >
                    {{ text.locationFieldApply }}
                </Button>
            </template>
        </Dialog>
    </div>
</template>
