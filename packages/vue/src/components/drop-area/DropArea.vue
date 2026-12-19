<script setup lang="ts">
import {
    claimedDrop,
    DROP_AREA_LABELS,
    dragHasFiles,
    dragRefusesAll,
    fileTooLarge,
    formatLabel,
    matchesAccept,
    readDroppedFiles,
    trackDragPresence,
} from '@noix-dev/brix-core';
import type { DroppedFile, DroppedFiles } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { computed, onBeforeUnmount, ref, shallowRef, useAttrs } from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import type { Listener } from '../../lib/consumerFirst';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
import { UPLOAD_SPINNER } from '../file-upload/readout';
import { BanIcon, LockIcon, TriangleAlertIcon, UploadIcon } from '../icon';
import {
    DROP_AREA,
    DROP_AREA_ANCHOR,
    DROP_AREA_EDGE,
    DROP_AREA_EDGE_REFUSED,
    DROP_AREA_HEADLINE,
    DROP_AREA_HINT,
    DROP_AREA_LAYER,
    DROP_AREA_MESSAGE,
    DROP_AREA_PLACE,
    DROP_AREA_REFUSAL,
    DROP_AREA_TILE,
    DROP_AREA_TILE_DISABLED,
    DROP_AREA_TILE_REFUSED,
} from './dropAreaClasses';
import type { DropAreaRefusal, DropAreaState } from './types';

/**
 * A region that takes files and folders dropped from the desktop, with a message while they are
 * over it. It wraps whatever the caller puts in it (a table of documents, a whole page beside a
 * navigation column) and draws nothing of its own at rest.
 *
 * WHILE FILES ARE OVER IT the area draws a 2px dashed `--primary` edge inside its own box and an
 * opaque message panel near its visible bottom: "Drop files to upload them" (with `target`, "… to
 * {target}"), and the caller's `hint` as the second line. There is no wash over the region. Only
 * a drag that carries files reacts: a drag of brix items (a table row, a tree row), a link or
 * text passes through untouched, with no `preventDefault`. Crossing the region's children does not
 * flicker: the area counts the drag's entries and leaves (core's `trackDragPresence`), and a drag
 * the engine lost is let go after `DRAG_WATCHDOG_MS` without a `dragover`.
 *
 * AN INNER TARGET WINS. A part inside the area that takes the drag (a folder row whose `canDrop`
 * says yes) claims it with core's `claimDrop`. The area reads the claim after every inner target
 * has run, in a listener on the document, and stands back: no edge, and the panel says "Drop to
 * upload into “{name}”". A claimed drop is the inner target's; the area emits nothing for it.
 *
 * REFUSING. While hovering only the files' types are known, so with an `accept` of type tokens
 * only (no `.ext`) a drag whose every item is a typed file `accept` does not name is refused at
 * once: the edge turns `--muted-foreground`, the panel shows the "no" glyph and "These files can't
 * be uploaded here", and the drop effect is `none`. A folder has no type and is never refused
 * while hovering. After a drop every file is sorted: of a type `accept` does not name, over
 * `maxBytes`, past `maxFiles`, a folder with `folders: false`, or one that could not be read. What
 * was taken is handed on once through `files`, and what was refused once through `reject`, and
 * the refusals are said under the area, a summary first, each line `role="alert"`, until the next
 * drop or `clearRefusals()`.
 *
 * READING. A dropped folder is walked before anything is handed on. Meanwhile the panel shows the
 * spinner, "Reading folders…" and the running count of files read (written at most every 200 ms),
 * and a visually hidden `role="status"` line, always rendered and empty at rest, says "Reading
 * folders…" once.
 *
 * DISABLED. `disabled` takes nothing and draws nothing: a drop is prevented, so the engine does
 * not open the file in the tab, and the drop effect is `none`. With `disabledReason` (which wins
 * over `disabled`) the panel shows the lock, "You can't upload here" (with `target`, "… to
 * {target}") and the reason. Nothing fades: the region is the caller's.
 *
 * THE MESSAGE SLOT replaces the panel's contents (the tile and the two lines) in every state, with
 * `{ state, name }`; the panel's box stays.
 *
 * BUTTONS. Uploading by click or by keyboard is the caller's own buttons, calling core's
 * `pickFiles`, which gives the shape `files` gives. Their words are the label contract's
 * `uploadFiles` and `uploadFolder`, read through `useUiLabels()`; the area draws neither.
 *
 * ATTRIBUTES. `class` and every attribute land on the root, whose own `dragenter`, `dragover`,
 * `dragleave` and `drop` run after a consumer's listener for the same event. Nothing here reads
 * the document while rendering: the document listeners are added by the first drag only.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The file types the area takes, in the `<input accept>` syntax; every type when left out. */
            accept?: string;
            /** Whether a dropped folder is walked; `false` refuses it. */
            folders?: boolean;
            /** The largest file the area takes, in bytes; no limit when left out. */
            maxBytes?: number;
            /** How many files one drop may hand on; no limit when left out. */
            maxFiles?: number;
            /** What the files go into, for the panel's words ("… to {target}"). */
            target?: string;
            /** The panel's first line while files are over the area; the label contract's when left out. */
            label?: string;
            /** The panel's second line in every state but reading. */
            hint?: string;
            /** Takes nothing and draws nothing. */
            disabled?: boolean;
            /** Takes nothing, and says why in the panel while files are over the area; wins over `disabled`. */
            disabledReason?: string;
            /** Classes for the root. */
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        accept: undefined,
        folders: true,
        maxBytes: undefined,
        maxFiles: undefined,
        target: undefined,
        label: undefined,
        hint: undefined,
        disabled: false,
        disabledReason: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** Files were dropped and taken: every one the area took, with the folders walked. */
    files: [dropped: DroppedFiles];
    /** A drop held files the area refused: each with its name, its path and the reason. */
    reject: [refused: DropAreaRefusal[]];
}>();

defineSlots<{
    /** The region the area wraps. */
    default?: () => unknown;
    /** Replaces the panel's contents in every state; the panel's box stays. */
    message?: (props: { state: DropAreaState; name?: string }) => unknown;
}>();

const attrs = useAttrs();
const labels = useFamilyLabels(DROP_AREA_LABELS);

/** How often the panel's count of files read is written while a drop is read. */
const READ_COUNT_MS = 200;

const root = shallowRef<HTMLElement | null>(null);
const state = ref<DropAreaState | null>(null);
const claimName = ref<string | undefined>(undefined);
const readCount = ref(0);
const status = ref('');
const refusals = ref<string[]>([]);

const withReason = (): boolean => props.disabledReason !== undefined;
const off = (): boolean => props.disabled || withReason();

/** The events this area's root heard, so the document listener acts on those only. */
let seen = new WeakSet<Event>();
let listening = false;
let readTimer: ReturnType<typeof setTimeout> | undefined;
let latestCount = 0;

const presence = trackDragPresence(() => reset());

function reset(): void {
    presence.reset();
    state.value = null;
    claimName.value = undefined;
    stopListening();
}

function startListening(): void {
    if (listening) return;
    listening = true;
    document.addEventListener('dragenter', onDocumentDrag);
    document.addEventListener('dragover', onDocumentDrag);
    document.addEventListener('drop', onDocumentDrop);
    document.addEventListener('dragend', onDocumentEnd, true);
    document.addEventListener('drop', onDocumentDropCapture, true);
}

function stopListening(): void {
    if (!listening) return;
    listening = false;
    document.removeEventListener('dragenter', onDocumentDrag);
    document.removeEventListener('dragover', onDocumentDrag);
    document.removeEventListener('drop', onDocumentDrop);
    document.removeEventListener('dragend', onDocumentEnd, true);
    document.removeEventListener('drop', onDocumentDropCapture, true);
    seen = new WeakSet();
}

// ---- The root's own listeners --------------------------------------------------------------------

function onDragenter(event: Event): void {
    const drag = event as DragEvent;
    if (!dragHasFiles(drag)) return;
    presence.enter();
    drag.preventDefault();
    seen.add(event);
    startListening();
}

function onDragover(event: Event): void {
    const drag = event as DragEvent;
    if (!dragHasFiles(drag)) return;
    presence.over();
    drag.preventDefault();
    seen.add(event);
    startListening();
}

function onDragleave(event: Event): void {
    if (!dragHasFiles(event as DragEvent)) return;
    presence.leave();
}

function onDrop(event: Event): void {
    if (!dragHasFiles(event as DragEvent)) return;
    seen.add(event);
}

// ---- The document's, after every inner target --------------------------------------------------

function onDocumentDrag(event: Event): void {
    if (!seen.has(event)) return;
    const drag = event as DragEvent;
    const transfer = drag.dataTransfer;
    if (props.disabled && !withReason()) {
        state.value = null;
        if (transfer) transfer.dropEffect = 'none';
        return;
    }
    if (withReason()) {
        state.value = 'disabled';
        claimName.value = undefined;
        if (transfer) transfer.dropEffect = 'none';
        return;
    }
    const claim = claimedDrop(drag);
    if (claim) {
        state.value = 'into';
        claimName.value = claim.name;
        return;
    }
    claimName.value = undefined;
    if (props.accept && dragRefusesAll(drag, props.accept)) {
        state.value = 'refused';
        if (transfer) transfer.dropEffect = 'none';
        return;
    }
    state.value = 'over';
    if (transfer) transfer.dropEffect = 'copy';
}

function onDocumentDrop(event: Event): void {
    if (!seen.has(event)) return;
    const drag = event as DragEvent;
    const claimed = claimedDrop(drag) !== null;
    reset();
    if (claimed) return;
    drag.preventDefault();
    if (off()) return;
    // Taken synchronously, inside the drop: the engine empties the transfer once it returns.
    const reading = readDroppedFiles(drag, { folders: props.folders, onProgress });
    state.value = 'reading';
    status.value = labels.value.dropAreaReading;
    readCount.value = 0;
    latestCount = 0;
    void reading.then(sort);
}

function onDocumentEnd(): void {
    reset();
}

function onDocumentDropCapture(event: Event): void {
    // A drop inside is sorted by the bubble listener, which a reset here would remove first.
    const target = event.target as Node | null;
    if (target && root.value?.contains(target)) return;
    reset();
}

// ---- Reading and sorting a drop ------------------------------------------------------------------

function onProgress(filesRead: number): void {
    latestCount = filesRead;
    if (readTimer !== undefined) return;
    readTimer = setTimeout(() => {
        readTimer = undefined;
        if (state.value === 'reading') readCount.value = latestCount;
    }, READ_COUNT_MS);
}

const nameOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1) || path;

function sort(dropped: DroppedFiles): void {
    clearTimeout(readTimer);
    readTimer = undefined;
    const refused: DropAreaRefusal[] = [];
    const lines: string[] = [];
    for (const path of dropped.unwalked) {
        refused.push({ name: nameOf(path), path, reason: 'folder' });
        lines.push(labels.value.dropAreaFolder);
    }
    for (const path of dropped.unreadable) {
        refused.push({ name: nameOf(path), path, reason: 'unreadable' });
        lines.push(formatLabel(labels.value.dropAreaUnreadable, { name: path }));
    }
    const taken: DroppedFile[] = [];
    for (const entry of dropped.files) {
        const { file, path } = entry;
        if (props.accept && !matchesAccept(file, props.accept)) {
            refused.push({ name: file.name, path, reason: 'type', file });
            lines.push(formatLabel(labels.value.dropAreaWrongType, { name: file.name }));
            continue;
        }
        const tooLarge =
            props.maxBytes === undefined
                ? null
                : fileTooLarge(file, labels.value.uploadTooLarge, props.maxBytes);
        if (tooLarge !== null) {
            refused.push({ name: file.name, path, reason: 'size', file });
            lines.push(tooLarge);
            continue;
        }
        if (props.maxFiles !== undefined && taken.length >= props.maxFiles) {
            refused.push({ name: file.name, path, reason: 'count', file });
            lines.push(
                formatLabel(labels.value.dropAreaTooMany, { name: file.name, max: props.maxFiles }),
            );
            continue;
        }
        taken.push(entry);
    }
    if (taken.length > 0) emit('files', { ...dropped, files: taken });
    if (refused.length > 0) emit('reject', refused);
    refusals.value =
        refused.length > 0
            ? [formatLabel(labels.value.dropAreaNotUploaded, { count: refused.length }), ...lines]
            : [];
    state.value = null;
    status.value = '';
}

/** Takes the refusal lines away; the next drop does the same. */
function clearRefusals(): void {
    refusals.value = [];
}

defineExpose({ clearRefusals });

onBeforeUnmount(() => {
    clearTimeout(readTimer);
    reset();
});

// ---- What is drawn -------------------------------------------------------------------------------

const edge = computed(() =>
    state.value === 'over'
        ? DROP_AREA_EDGE
        : state.value === 'refused'
          ? DROP_AREA_EDGE_REFUSED
          : null,
);

const headline = computed(() => {
    const target = props.target;
    switch (state.value) {
        case 'into':
            return formatLabel(labels.value.dropAreaInto, { name: claimName.value ?? '' });
        case 'refused':
            return labels.value.dropAreaRefused;
        case 'disabled':
            return target === undefined
                ? labels.value.dropAreaDisabled
                : formatLabel(labels.value.dropAreaDisabledTo, { target });
        case 'reading':
            return labels.value.dropAreaReading;
        default:
            return (
                props.label ??
                (target === undefined
                    ? labels.value.dropAreaDrop
                    : formatLabel(labels.value.dropAreaDropTo, { target }))
            );
    }
});

const second = computed(() => {
    if (state.value === 'reading') {
        return formatLabel(labels.value.dropAreaReadCount, { count: readCount.value });
    }
    if (state.value === 'disabled') return props.disabledReason;
    return props.hint;
});

const tileClass = computed(() =>
    state.value === 'refused'
        ? DROP_AREA_TILE_REFUSED
        : state.value === 'disabled'
          ? DROP_AREA_TILE_DISABLED
          : DROP_AREA_TILE,
);

/** The message slot's props, bound as an object: `name` written on a `<slot>` names the slot. */
const slotProps = (): { state: DropAreaState; name?: string } => ({
    state: state.value!,
    name: claimName.value,
});

function rootAttrs(): Record<string, unknown> {
    return consumerFirst(attrs, {
        onDragenter: onDragenter as Listener,
        onDragover: onDragover as Listener,
        onDragleave: onDragleave as Listener,
        onDrop: onDrop as Listener,
    });
}
</script>

<template>
    <div ref="root" v-bind="rootAttrs()" data-slot="drop-area" :class="cn(DROP_AREA, props.class)">
        <slot />
        <div
            v-if="edge !== null"
            data-slot="drop-area-layer"
            aria-hidden="true"
            :class="cn(DROP_AREA_LAYER, edge)"
        />
        <div v-if="state !== null" :class="DROP_AREA_ANCHOR">
            <div :class="DROP_AREA_PLACE">
                <div data-slot="drop-area-message" aria-hidden="true" :class="DROP_AREA_MESSAGE">
                    <slot name="message" v-bind="slotProps()">
                        <span :class="tileClass">
                            <span v-if="state === 'reading'" :class="UPLOAD_SPINNER" />
                            <BanIcon v-else-if="state === 'refused'" class="size-5" />
                            <LockIcon v-else-if="state === 'disabled'" class="size-5" />
                            <UploadIcon v-else class="size-5" />
                        </span>
                        <span class="min-w-0">
                            <span :class="cn('block', DROP_AREA_HEADLINE)">{{ headline }}</span>
                            <span v-if="second" :class="cn('block', DROP_AREA_HINT)">{{
                                second
                            }}</span>
                        </span>
                    </slot>
                </div>
            </div>
        </div>
        <p data-slot="drop-area-status" role="status" class="sr-only">{{ status }}</p>
        <p
            v-for="(line, index) in refusals"
            :key="`${index}:${line}`"
            data-slot="drop-area-refused"
            role="alert"
            :class="DROP_AREA_REFUSAL"
        >
            <TriangleAlertIcon v-if="index > 0" class="size-3.5 shrink-0" />
            {{ line }}
        </p>
    </div>
</template>
