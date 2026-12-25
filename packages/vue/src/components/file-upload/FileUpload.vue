<script setup lang="ts">
import {
    displayFileName,
    FILE_UPLOAD_LABELS,
    fileIsImage,
    fileTooLarge,
    fileTypeLabel,
    formatBytes,
    formatLabel,
    formatMegabytes,
    matchesAccept,
    MAX_UPLOAD_BYTES,
    safeHref,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { HTMLAttributes } from 'vue';
import { computed, nextTick, ref, useAttrs, useId, watch, watchEffect } from 'vue';
import { cn } from '../../lib/cn';
import { createConfirmGuard, type ConfirmGuard } from '../../lib/confirmGuard';
import { Button } from '../button';
import { FilePreview } from '../file-preview';
import {
    DownloadIcon,
    ExternalLinkIcon,
    PlusIcon,
    Trash2Icon,
    TriangleAlertIcon,
    UploadIcon,
} from '../icon';
import {
    DROPZONE_SLIM,
    READOUT_ACTIONS,
    READOUT_LINK,
    READOUT_LIST,
    READOUT_META,
    READOUT_NAME,
    READOUT_SUB,
    readoutPreviewSize,
    readoutRowClass,
    rowKeys,
    storedKey,
    UPLOAD_SPINNER,
} from './readout';
import type { StoredFile } from './readout';
import type { ElementPassThrough } from '../../lib/passThrough';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * A dropzone: click it, press Enter or Space on it, or drop files onto it. It hands each
 * accepted file on through `select` — once per file, never as a list — and says under itself
 * which files it refused: of a type `accept` does not name (dropped or picked alike), or over
 * `maxBytes`.
 *
 * WORDING. The label and the hint come from the labels contract. The hint's limit is filled
 * from this component's own `maxBytes`, so it is true by construction: a hint that spelled
 * out 100 MB would promise what a smaller `maxBytes` then refuses. The accepted types stay
 * as wording in the contract's hint (turning `accept` into prose is editorial); pass `hint`
 * to say something else.
 *
 * UPLOADING. `uploading` blocks picking and dropping as `loading` does, and says so: the headline
 * shows `uploadingLabel` (the contract's `uploadUploading` when left out) while the hint line
 * stays, the dropzone carries `aria-busy="true"` and `aria-disabled="true"`, and a visually hidden
 * `role="status"` region after it, always rendered and empty at rest, holds the same words while
 * the upload runs, so the state is announced once. Busy is drawn at full strength: nothing fades,
 * the tile's glyph becomes the pending frame's spinner, the cursor is `progress`, and the dropzone
 * stays focusable. `loading` keeps its meaning and its fade, and wins when both are set. The
 * family never uploads anything itself: the caller sends the file it was handed through `select`,
 * sets `uploading` while it does, and gives the stored file back through `file`; the status says
 * `uploadDone` when a stored file the field did not hold arrives while `uploading` is set or in
 * the same update that clears it. A failed upload is the caller's to say (an `aria-invalid` from
 * a `FormField`, or its own message): the field keeps whatever `file` it is given, and a picked
 * file that never became a stored one leaves nothing behind. There is no cancel control: an
 * upload is the caller's request, so it is the caller's to cancel.
 *
 * THE STORED FILE. `file` (and, with `multiple`, `files`) is a file the field already holds,
 * shown as a card row above the dropzone: a small preview (decorative, `alt=""`: the name beside
 * it says what it is), the name, its type and size, "Open" in a new tab and "Download" when it
 * has an address, the `actions` slot, and a remove button that emits `remove` with the file. The
 * component deletes nothing: once the caller drops the file the status says `uploadRemoved`, and
 * focus moves to the dropzone if it was still in the field (or nowhere); a press the caller
 * declines is forgotten at the next change of the stored files, and a file replaced by another
 * is not announced as removed. Remove follows the field: `disabled`, `loading` and `uploading`
 * disable it, while Open and Download stay. `removable: false` draws no remove button at all, and
 * the rest of the row stays as it is. While one is stored the dropzone is slim and, without
 * `multiple`, its headline is `replaceLabel` (the contract's `uploadReplace`) and its glyph the
 * upload arrow. The preview is 40px square by default; `previewSize` draws it larger, the
 * row then aligned to the top beside it.
 *
 * THE LOCAL PREVIEW. An image file just picked or dropped is shown at once in the thumbnail of the
 * stored row of the same name, from an object URL, so a caller that hands the file back with
 * `previewUrl: null` while the stored picture is written shows the picture rather than the
 * pending frame, and the second line drops its "creating" words. A `previewUrl` the caller gives
 * still wins, and the local picture comes back only if that one fails to load. The thumbnail
 * is `FilePreview`'s, which makes the object URL and revokes it when a new pick replaces the file,
 * when the row is removed or leaves, and on unmount. A file that is no image, and a pick with no
 * row of its name, make no object URL. Nothing is drawn for a pick that has no stored row: the
 * row is the caller's to give.
 *
 * ADDRESSES. `url`, `downloadUrl` and `previewUrl` come from a record, so each is drawn only when
 * core's `safeHref` lets it through: http, https or a relative path, a download also `blob:`, a
 * picture also `blob:` and `data:image/`. Anything else draws no link (the name stays as text) or
 * no picture (the type stands in its place), with a warning in development. Open carries
 * `target="_blank" rel="noopener noreferrer"`; so does Download, beside `download` with the
 * file's name, so a cross-origin address the browser will not save opens beside the form rather
 * than in place of it. The thumbnail spins only while `previewUrl` is `null`, which says a
 * picture is on its way, and the row's second line then says so; with no `previewUrl`, or one
 * that fails to load, the type stands in its place at once. The name is shown without the
 * characters that reorder text, isolated, and whole in its `title`.
 *
 * REQUIRED AND THE FIELD'S LABEL. `required`, or an `aria-required` attribute, which wins over the
 * prop either way, makes the field required. The dropzone is a `role="button"`, which takes no
 * `aria-required`, so that attribute is never drawn on it: a `hidden` sibling after the dropzone
 * holds the contract's `uploadRequired`, and its id is joined into the dropzone's
 * `aria-describedby` after the host's ids, which reads a hidden element all the same; being
 * hidden, the word is not read a second time as page text. The asterisk stays the `FormField`'s.
 * The dropzone is
 * named by its own words; a host's `aria-labelledby` is joined in front of them, so the name reads
 * as the field's label followed by those words (the element that holds them takes an id for it).
 * Bind a `FormField`'s whole `attrs` (`v-bind="attrs"`): the id, the label, the description,
 * `aria-invalid`, the required word and `disabled` all arrive.
 *
 * ICONS. Both glyphs sit behind named slots (ADR 0013): `icon` is the plus in the dropzone and
 * `warning-icon` the triangle before each refusal message.
 *
 * COLOUR. Every colour is a role. The dropzone's own edge and its muted text are structure
 * (`border`, `muted-foreground`), and the hover and drag state is the `primary` accent, and
 * over that accent's wash the hint takes `--primary-on-wash` (see `hintClass`). The
 * refusal carries meaning and takes `destructive`, for the message and for the dropzone's
 * edge and halo while the field is invalid (a refusal is showing, or the host marked it). It is
 * `destructive` and not `warning` because the file
 * is refused outright, not let through with a caution: the component draws one kind of limit,
 * a hard one, so there is no soft limit for `warning` to name. Nothing here is a swatch.
 *
 * @slot icon - - The plus in the dropzone (the upload arrow while a stored file is replaced).
 * @slot actions { file: StoredFile } - The stored file's own actions, before its remove button.
 * @slot warning-icon - - The triangle before each refusal message.
 */

// Attributes (data-testid & co.) belong on the dropzone, not on the wrapper that also holds
// the size messages.
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /**
             * The file types the field takes, as for `<input type="file" accept>`: the picker offers
             * them, and a dropped or picked file of another type is refused with a message (core's
             * `matchesAccept`). A common extension stands in for a type the system left empty or
             * made up, and a file with no type and an uncommon extension is refused by type tokens
             * alone, so name its `.ext` beside them. Without `multiple` the first file of a pick or a
             * drop that `accept` names is taken.
             */
            accept?: string;
            /** Lets the picker/drop deliver several files — `select` still fires once per file. */
            multiple?: boolean;
            /** An upload is running: the dropzone takes no new files. */
            loading?: boolean;
            /**
             * The file is being uploaded: the dropzone takes no new files, is busy, and its headline
             * and a status region say so.
             */
            uploading?: boolean;
            /** The headline while uploading; the contract's `uploadUploading` when left out. */
            uploadingLabel?: string;
            /** Greys the dropzone out; it takes no files. */
            disabled?: boolean;
            /** The dropzone's words; the labels contract's `uploadDropzone` when left out. */
            label?: string;
            /** The line under the label; the contract's `uploadHint`, with this limit, when left out. */
            hint?: string;
            /** Files above this size are not handed on; a message under the dropzone names them. */
            maxBytes?: number;
            /** The file the field holds, shown above the dropzone; picking or dropping replaces it. */
            file?: StoredFile | null;
            /** With `multiple`, the files the field holds, one row each above the dropzone. */
            files?: readonly StoredFile[];
            /** The headline while a stored file is shown; the contract's `uploadReplace` when left out. */
            replaceLabel?: string;
            /** Draws a remove button in each stored file's row; `false` leaves it out. */
            removable?: boolean;
            /**
             * Says "required" in the dropzone's description; an explicit `aria-required` attribute wins
             * over it. The attribute itself is never drawn on the dropzone.
             */
            required?: boolean;
            /**
             * The size of a stored file's thumbnail: `sm` is 40 × 40 with the row's parts centred on
             * one line, `md` is 120 × 160 and `lg` 180 × 240 (`FilePreview`'s frames), with the row
             * aligned to the top beside the frame. Nothing else in the row grows. Any other value is
             * `sm`.
             */
            previewSize?: 'sm' | 'md' | 'lg';
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'role' | 'tabindex'>
    >(),
    {
        maxBytes: MAX_UPLOAD_BYTES,
        file: null,
        files: undefined,
        replaceLabel: undefined,
        removable: true,
        required: false,
        previewSize: 'sm',
    },
);

const emit = defineEmits<{
    /** Handed on, one file at a time, for every file that fits `maxBytes`. */
    (e: 'select', file: File): void;
    /** The remove button of a stored file was pressed; the field deletes nothing itself. */
    (e: 'remove', file: StoredFile): void;
}>();

const labels = useFamilyLabels(FILE_UPLOAD_LABELS);
const inputRef = ref<HTMLInputElement>();
const isDragging = ref(false);
/**
 * One message per file of the last pick that was refused, for its type or its size. The name is
 * older than the type check and is kept with the `file-upload-too-large` test id it draws.
 */
const tooLarge = ref<string[]>([]);

const dropzoneRef = ref<HTMLElement>();
const rootRef = ref<HTMLElement>();

/** The stored files shown above the dropzone: `files` with `multiple`, else `file`. */
const stored = computed<readonly StoredFile[]>(() => {
    if (props.multiple && props.files !== undefined) return props.files;
    return props.file ? [props.file] : [];
});
/**
 * The readout's one list, or none. The template walks it with a `v-for` rather than testing it
 * with a `v-if`: an empty `v-for` leaves no node behind, where a `v-if` leaves a comment, so a
 * field with no stored file renders exactly the markup it rendered before the readout existed.
 */
const readoutLists = computed(() => (stored.value.length > 0 ? [stored.value] : []));
/** The stored files' thumbnail size: `md` or `lg` when given, and `sm` for anything else. */
const thumbSize = computed(() => readoutPreviewSize(props.previewSize));
/** A single stored file: the dropzone then replaces it. */
const replacing = computed(() => !props.multiple && stored.value.length > 0);

const uploadingText = computed(() => props.uploadingLabel ?? labels.value.uploadUploading);
const shownLabel = computed(() => {
    if (props.uploading) return uploadingText.value;
    if (replacing.value) return props.replaceLabel ?? labels.value.uploadReplace;
    return props.label ?? labels.value.uploadDropzone;
});

/**
 * What the status region says beyond the upload's own words: a removal the caller has carried
 * out, or a stored file that arrived from an upload. Cleared when a new upload starts.
 */
const announced = ref<string | null>(null);
const statusText = computed(() => announced.value ?? (props.uploading ? uploadingText.value : ''));
/**
 * The file whose remove button was pressed, until the caller answers: it is forgotten at the next
 * change of the stored files or the busy flag, whether the file left, was replaced, or was kept.
 */
const removing = ref<StoredFile | null>(null);

function details(file: StoredFile): string {
    return [fileTypeLabel(file.name, file.type), file.size != null ? formatBytes(file.size) : null]
        .filter((part) => part !== null)
        .join(' · ');
}

/**
 * The name the row's controls and the status say: the shown name, so a direction control that the
 * row leaves out is not read out either, and the label contract's when nothing of it shows.
 */
function spokenName(name: string): string {
    return displayFileName(name, labels.value.uploadUnnamed);
}

/** What one stored file's row draws: the addresses it may use and whether a picture is coming. */
function rowOf(file: StoredFile) {
    return {
        openUrl: safeHref(file.url),
        downloadUrl: safeHref(file.downloadUrl ?? file.url, 'download'),
        pictureUrl: safeHref(file.previewUrl, 'picture'),
        // A picture is on its way only while `previewUrl` is `null` and the file may be one; the
        // frame spins then, and the second line says so.
        pending: file.previewUrl === null && fileIsImage(file.name, file.type) !== false,
        shownName: displayFileName(file.name, labels.value.uploadUnnamed),
        spokenName: spokenName(file.name),
        local: localFile(file),
    };
}
const rows = computed(() => {
    const keys = rowKeys(stored.value);
    return stored.value.map((file, index) => ({ file, key: keys[index]!, ...rowOf(file) }));
});

if (process.env.NODE_ENV !== 'production') {
    watchEffect(() => {
        for (const file of stored.value) {
            const refused = [
                file.url !== undefined && safeHref(file.url) === null ? file.url : null,
                file.downloadUrl !== undefined && safeHref(file.downloadUrl, 'download') === null
                    ? file.downloadUrl
                    : null,
                file.previewUrl != null && safeHref(file.previewUrl, 'picture') === null
                    ? file.previewUrl
                    : null,
            ];
            for (const url of refused) {
                if (url !== null) {
                    console.warn(
                        `[brix] FileUpload: "${url}" is not drawn as a link or a picture.`,
                    );
                }
            }
        }
    });
}

/**
 * The image files of the last pick, for THE LOCAL PREVIEW: each is handed to the thumbnail of the
 * stored row of its name, whose `FilePreview` makes and revokes the object URL. A file leaves this
 * list when a new pick replaces it, when its row is removed, and when the row it was shown in
 * leaves; `seen` says it has had a row.
 */
const picked = ref<{ file: File; seen: boolean }[]>([]);
function localFile(file: StoredFile): File | null {
    return picked.value.find((entry) => entry.file.name === file.name)?.file ?? null;
}
watch(
    () => stored.value.map((file) => file.name),
    (names) => {
        const kept = picked.value.filter((entry) => !entry.seen || names.includes(entry.file.name));
        for (const entry of kept) if (names.includes(entry.file.name)) entry.seen = true;
        if (kept.length !== picked.value.length) picked.value = kept;
    },
);

/**
 * One guard per stored file, so a double press on one Remove is emitted once; a file that leaves
 * takes its guard with it, so the same file stored again can be removed at once.
 */
const guards = new Map<string, ConfirmGuard>();
function remove(file: StoredFile): void {
    const key = storedKey(file);
    let guard = guards.get(key);
    if (guard === undefined) {
        guard = createConfirmGuard();
        guards.set(key, guard);
    }
    if (!guard.take()) return;
    picked.value = picked.value.filter((entry) => entry.file.name !== file.name);
    announced.value = null;
    removing.value = file;
    emit('remove', file);
}

/** Focus moves only when the field was holding it, or nothing was: never out of another field. */
function focusIfHeld(): void {
    const active = document.activeElement;
    if (active === null || active === document.body || rootRef.value?.contains(active)) {
        dropzoneRef.value?.focus();
    }
}

watch(
    () => [stored.value.map(storedKey), props.uploading === true] as const,
    ([keys, uploading], [before, wasUploading]) => {
        // The source is a new array on every run, so it fires when the parent hands a fresh
        // object for the same file; only a change of a key or of the busy flag counts.
        const sameKeys =
            keys.length === before.length && keys.every((key, index) => key === before[index]);
        if (uploading === wasUploading && sameKeys) return;
        for (const key of [...guards.keys()]) {
            if (!keys.includes(key)) guards.delete(key);
        }
        if (uploading && !wasUploading) announced.value = null;
        const gained = keys.some((key) => !before.includes(key));
        if (gained && (uploading || wasUploading)) announced.value = labels.value.uploadDone;
        const gone = removing.value;
        if (gone !== null) {
            removing.value = null;
            // Without `multiple` a file that leaves as another arrives was replaced, not removed.
            if (!keys.includes(storedKey(gone)) && (props.multiple || !gained)) {
                announced.value = formatLabel(labels.value.uploadRemoved, {
                    name: spokenName(gone.name),
                });
                void nextTick(focusIfHeld);
            }
        }
    },
);
const shownHint = computed(
    () =>
        props.hint ??
        formatLabel(labels.value.uploadHint, { max: formatMegabytes(props.maxBytes) }),
);

/**
 * Hands on the files `accept` names that fit and keeps a message for each one that does not: a
 * file of another type is named once, for its type, whatever its size.
 */
function handOn(files: File[]): void {
    tooLarge.value = [];
    const images: { file: File; seen: boolean }[] = [];
    for (const file of files) {
        if (props.accept && !matchesAccept(file, props.accept)) {
            tooLarge.value.push(formatLabel(labels.value.fileUploadWrongType, { name: file.name }));
            continue;
        }
        const message = fileTooLarge(file, labels.value.uploadTooLarge, props.maxBytes);
        if (message) {
            tooLarge.value.push(message);
        } else {
            if (file.type.startsWith('image/')) {
                // A row of its name may already be there: the file replacing a stored one.
                const seen = stored.value.some((entry) => entry.name === file.name);
                images.push({ file, seen });
            }
            emit('select', file);
        }
    }
    if (files.length > 0) picked.value = images;
}

/**
 * The hint's ink. `--muted-foreground` is the caption ink on the page and on `--muted`, but the
 * hover and the drag lay a 5% `--primary` wash under it, and over that wash it measured 4.35 in
 * kingfisher light, under the 4.5 text needs, until that theme's light ink moved on 2026-12-25
 * (5.07 now; 4.35 is `wash()`'s own arithmetic, which formats the
 * washed hex before taking the ratio; the rendered colour measured in a browser is 4.36, and both
 * are right). So while the wash is there (a drag, or a hover on a
 * dropzone that has not refused anything) the hint takes `--primary-on-wash`, the ink that role
 * exists for. Over the wash in the six theme and mode pairs it measures 5.40 to 12.50, while the
 * label above it (`--foreground`) measures 14.28 to 18.21, so the hint stays the quieter line.
 */
const hintClass = computed(() =>
    cn(
        'text-muted-foreground text-xs',
        tooLarge.value.length === 0 &&
            !props.uploading &&
            'group-hover/dropzone:text-primary-on-wash',
        isDragging.value && 'text-primary-on-wash',
    ),
);

/**
 * Invalid is one state with two sources: this component's own refusal, and a host that marks the
 * field: a `FormField` hands its control `aria-invalid` through `attrs`, which lands here
 * through `$attrs` when the control binds it (`v-bind="attrs"`).
 * The attribute is what draws the edge and the halo, so it is what the component's own refusal
 * has to set too; when nothing has been refused the host's value passes through untouched.
 */
const attrs = useAttrs();
// Functions rather than computeds. Not for staleness: a named-key read of `useAttrs()` is tracked,
// and a computed over one updates both when the attribute changes and when it first appears
// (measured on Vue 3.5.46, both builds). These are readings composed at call time, and the package
// keeps one attrs pattern across its families.
const hostAriaInvalid = (): boolean | 'true' | 'false' | undefined =>
    attrs['aria-invalid'] as boolean | 'true' | 'false' | undefined;
const hostInvalid = (): boolean => hostAriaInvalid() === true || hostAriaInvalid() === 'true';
const isInvalid = (): boolean => tooLarge.value.length > 0 || hostInvalid();

/**
 * Required is the host's `aria-required` when it gives one, else the prop. The dropzone is a
 * `role="button"`, which takes no `aria-required`, so the word goes into its description instead.
 */
const isRequired = (): boolean => {
    const host = attrs['aria-required'] as boolean | 'true' | 'false' | undefined;
    if (host !== undefined && host !== null) return host === true || host === 'true';
    return props.required;
};
const uid = useId();
const requiredId = `${uid}-required`;
const wordsId = `${uid}-words`;
/** The required word, as a list so that a field that is not required leaves no node behind. */
const requiredWords = (): string[] => (isRequired() ? [labels.value.uploadRequired] : []);
const hostLabelledBy = (): string | undefined =>
    (attrs['aria-labelledby'] as string | undefined) || undefined;
/** The host's label first, then the dropzone's own words, so the label does not replace them. */
const labelledBy = (): string | undefined => {
    const host = hostLabelledBy();
    return host ? `${host} ${wordsId}` : undefined;
};
const describedBy = (): string | undefined =>
    [attrs['aria-describedby'] as string | undefined, isRequired() ? requiredId : undefined]
        .filter(Boolean)
        .join(' ') || undefined;

const isInactive = (): boolean =>
    props.disabled === true || props.loading === true || props.uploading === true;
/** Disabled and loading fade; uploading alone is drawn at full strength. */
const isFaded = (): boolean => props.disabled === true || props.loading === true;

function openPicker(): void {
    if (isInactive()) {
        return;
    }
    announced.value = null;
    inputRef.value?.click();
}

function onDragOver(): void {
    if (isInactive()) {
        return;
    }
    isDragging.value = true;
}

function onDragLeave(): void {
    isDragging.value = false;
}

/**
 * The files of a pick or a drop this field looks at: all of them with `multiple`, else one, the
 * first whose type `accept` names, or the first when none is, so that one is refused by name.
 */
function pickedFiles(list: FileList | null | undefined): File[] {
    const all = Array.from(list ?? []);
    if (props.multiple) return all;
    const first = all.find((file) => !props.accept || matchesAccept(file, props.accept));
    return (first ? [first] : all).slice(0, 1);
}

function onDrop(event: DragEvent): void {
    isDragging.value = false;
    if (isInactive()) {
        return;
    }
    handOn(pickedFiles(event.dataTransfer?.files));
}

function onChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = pickedFiles(input.files);
    // Reset so picking the same file again still fires a `change` event.
    input.value = '';
    if (isInactive()) {
        return;
    }
    handOn(files);
}
</script>

<template>
    <div ref="rootRef">
        <ul v-for="(list, at) in readoutLists" :key="at" :class="READOUT_LIST">
            <li v-for="row in rows" :key="row.key" :class="readoutRowClass(thumbSize)">
                <FilePreview
                    :preview-url="row.pictureUrl"
                    :file="row.local"
                    has-file
                    :settled="!row.pending"
                    :name="row.file.name"
                    :type="row.file.type"
                    :size="thumbSize"
                    alt=""
                    :label="labels.uploadPreviewPending"
                    aria-hidden="true"
                />
                <div :class="READOUT_META">
                    <span :class="READOUT_NAME" :title="row.shownName"
                        ><bdi>{{ row.shownName }}</bdi></span
                    >
                    <span :class="READOUT_SUB">
                        <span v-if="row.pending && row.local === null">{{
                            labels.uploadPreviewPending
                        }}</span>
                        <span v-if="details(row.file) !== ''">{{ details(row.file) }}</span>
                        <a
                            v-if="row.openUrl !== null"
                            :href="row.openUrl"
                            target="_blank"
                            rel="noopener noreferrer"
                            :aria-label="
                                formatLabel(labels.uploadOpenName, { name: row.spokenName })
                            "
                            :class="READOUT_LINK"
                            ><ExternalLinkIcon class="size-3" />{{ labels.uploadOpen }}</a
                        >
                        <a
                            v-if="row.downloadUrl !== null"
                            :href="row.downloadUrl"
                            :download="row.shownName"
                            target="_blank"
                            rel="noopener noreferrer"
                            :aria-label="
                                formatLabel(labels.uploadDownloadName, { name: row.spokenName })
                            "
                            :class="READOUT_LINK"
                            ><DownloadIcon class="size-3" />{{ labels.uploadDownload }}</a
                        >
                    </span>
                </div>
                <div :class="READOUT_ACTIONS">
                    <slot name="actions" :file="row.file" />
                    <Button
                        v-if="removable"
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        :disabled="isInactive()"
                        :aria-label="formatLabel(labels.uploadRemoveName, { name: row.spokenName })"
                        @click="remove(row.file)"
                    >
                        <Trash2Icon />
                    </Button>
                </div>
            </li>
        </ul>
        <div
            ref="dropzoneRef"
            v-bind="$attrs"
            :aria-required="undefined"
            :aria-labelledby="labelledBy()"
            :aria-describedby="describedBy()"
            role="button"
            tabindex="0"
            :aria-disabled="isInactive()"
            :aria-busy="
                uploading ? 'true' : ($attrs['aria-busy'] as boolean | 'true' | 'false' | undefined)
            "
            :aria-invalid="tooLarge.length > 0 ? true : hostAriaInvalid()"
            :class="
                cn(
                    'group/dropzone bg-muted/50 text-muted-foreground flex items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3.5 transition-colors',
                    !isInvalid() &&
                        !uploading &&
                        'hover:border-primary hover:bg-primary/5 hover:text-primary-on-wash',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                    'border-border',
                    // The invalid pair of the control-state recipe (CLAUDE.md, Invalid): a
                    // full-strength edge and the halo, as `Input` and `SegmentedChoice` draw
                    // it. The edge measures 4.90-7.50 against the page; the halo is weight
                    // (1.38-1.44 against the page, dark 1.95-2.15), which is why the edge is
                    // not left to it. It follows the attribute, so a host's mark draws it too.
                    'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
                    isDragging && 'border-primary bg-primary/5 text-primary-on-wash',
                    isFaded() && 'pointer-events-none cursor-not-allowed opacity-50',
                    // Busy is drawn at full strength (the recipe's busy sentence): the cursor
                    // says the field is working, and picking and dropping stay blocked.
                    uploading && !isFaded() && 'cursor-progress',
                    !isInactive() && 'cursor-pointer',
                    stored.length > 0 && DROPZONE_SLIM,
                    props.class,
                )
            "
            @click="openPicker"
            @keydown.enter.prevent="openPicker"
            @keydown.space.prevent="openPicker"
            @dragover.prevent="onDragOver"
            @dragleave.prevent="onDragLeave"
            @drop.prevent="onDrop"
        >
            <input
                ref="inputRef"
                type="file"
                class="hidden"
                :accept="accept"
                :multiple="multiple"
                :disabled="isInactive()"
                @click.stop
                @change="onChange"
            />
            <span
                class="bg-primary/10 text-primary-on-wash flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            >
                <span v-if="uploading" :class="UPLOAD_SPINNER" />
                <slot v-else name="icon"
                    ><UploadIcon v-if="replacing" class="size-5" /><PlusIcon v-else class="size-5"
                /></slot>
            </span>
            <div :id="hostLabelledBy() ? wordsId : undefined" class="min-w-0">
                <div class="text-foreground text-sm font-semibold">{{ shownLabel }}</div>
                <div :class="hintClass">{{ shownHint }}</div>
            </div>
        </div>
        <span
            v-for="word in requiredWords()"
            :id="requiredId"
            :key="word"
            data-slot="file-upload-required"
            hidden
            >{{ word }}</span
        >
        <p role="status" data-slot="file-upload-status" class="sr-only">
            {{ statusText }}
        </p>
        <p
            v-for="(message, index) in tooLarge"
            :key="`${index}:${message}`"
            role="alert"
            data-testid="file-upload-too-large"
            class="text-destructive mt-1.5 flex items-center gap-1 text-xs"
        >
            <slot name="warning-icon"><TriangleAlertIcon class="size-3.5 shrink-0" /></slot>
            {{ message }}
        </p>
    </div>
</template>
