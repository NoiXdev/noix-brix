<script setup lang="ts">
import { fileTooLarge, formatLabel, formatMegabytes, MAX_UPLOAD_BYTES } from '@noix-dev/brix-core';
import { useUiLabels } from '../../labels';
import type { HTMLAttributes } from 'vue';
import { computed, ref, useAttrs } from 'vue';
import { cn } from '../../lib/cn';
import { PlusIcon, TriangleAlertIcon } from '../icon';

/**
 * A dropzone: click it, press Enter or Space on it, or drop files onto it. It hands each
 * accepted file on through `select` — once per file, never as a list — and says under itself
 * which files it refused for being over `maxBytes`.
 *
 * WORDING. The label and the hint come from the labels contract. The hint's limit is filled
 * from this component's own `maxBytes`, so it is true by construction: a hint that spelled
 * out 100 MB would promise what a smaller `maxBytes` then refuses. The accepted types stay
 * as wording in the contract's hint (turning `accept` into prose is editorial); pass `hint`
 * to say something else.
 *
 * UPLOADING. `uploading` blocks the dropzone exactly as `loading` does, and says so: the headline
 * shows `uploadingLabel` (the contract's `uploadUploading` when left out) while the hint line
 * stays, the dropzone carries `aria-busy="true"`, and a visually hidden `role="status"` region
 * after it, always rendered and empty at rest, holds the same words while the upload runs, so
 * the state is announced once. `loading` keeps its meaning and its look.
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
 * @slot icon - - The plus in the dropzone.
 * @slot warning-icon - - The triangle before each refusal message.
 */

// Attributes (data-testid & co.) belong on the dropzone, not on the wrapper that also holds
// the size messages.
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<{
        /** The file types the picker offers, as for `<input type="file" accept>`. */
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
        class?: HTMLAttributes['class'];
    }>(),
    {
        maxBytes: MAX_UPLOAD_BYTES,
    },
);

const emit = defineEmits<{
    /** Handed on, one file at a time, for every file that fits `maxBytes`. */
    (e: 'select', file: File): void;
}>();

const labels = useUiLabels();
const inputRef = ref<HTMLInputElement>();
const isDragging = ref(false);
/** One message per file of the last pick that was too large. */
const tooLarge = ref<string[]>([]);

const uploadingText = computed(() => props.uploadingLabel ?? labels.value.uploadUploading);
const shownLabel = computed(() =>
    props.uploading ? uploadingText.value : (props.label ?? labels.value.uploadDropzone),
);
const shownHint = computed(
    () =>
        props.hint ??
        formatLabel(labels.value.uploadHint, { max: formatMegabytes(props.maxBytes) }),
);

/** Hands on the files that fit and keeps a message for each one that does not. */
function handOn(files: File[]): void {
    tooLarge.value = [];
    for (const file of files) {
        const message = fileTooLarge(file, labels.value.uploadTooLarge, props.maxBytes);
        if (message) {
            tooLarge.value.push(message);
        } else {
            emit('select', file);
        }
    }
}

/**
 * The hint's ink. `--muted-foreground` is the caption ink on the page and on `--muted`, but the
 * hover and the drag lay a 5% `--primary` wash under it, and over that wash it measures 4.35 in
 * kingfisher light, under the 4.5 text needs (4.35 is `wash()`'s own arithmetic, which formats the
 * washed hex before taking the ratio; the rendered colour measured in a browser is 4.36, and both
 * are right). So while the wash is there (a drag, or a hover on a
 * dropzone that has not refused anything) the hint takes `--primary-on-wash`, the ink that role
 * exists for. Over the wash in the six theme and mode pairs it measures 5.40 to 12.50, while the
 * label above it (`--foreground`) measures 14.28 to 18.21, so the hint stays the quieter line.
 */
const hintClass = computed(() =>
    cn(
        'text-muted-foreground text-xs',
        tooLarge.value.length === 0 && 'group-hover/dropzone:text-primary-on-wash',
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

const isInactive = (): boolean =>
    props.disabled === true || props.loading === true || props.uploading === true;

function openPicker(): void {
    if (isInactive()) {
        return;
    }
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

function pickedFiles(list: FileList | null | undefined): File[] {
    const all = Array.from(list ?? []);
    return props.multiple ? all : all.slice(0, 1);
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
    <div>
        <div
            v-bind="$attrs"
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
                    isInactive() && 'pointer-events-none cursor-not-allowed opacity-50',
                    !isInactive() && 'cursor-pointer',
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
                <slot name="icon"><PlusIcon class="size-5" /></slot>
            </span>
            <div class="min-w-0">
                <div class="text-foreground text-sm font-semibold">{{ shownLabel }}</div>
                <div :class="hintClass">{{ shownHint }}</div>
            </div>
        </div>
        <p role="status" data-slot="file-upload-status" class="sr-only">
            {{ uploading ? uploadingText : '' }}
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
