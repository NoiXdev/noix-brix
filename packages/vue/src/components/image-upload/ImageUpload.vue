<script setup lang="ts">
import {
    formatLabel,
    formatMegabytes,
    IMAGE_UPLOAD_LABELS,
    MAX_UPLOAD_BYTES,
    type AspectRatioText,
    type CropResult,
    type CropVariant,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { computed, onBeforeUnmount, ref } from 'vue';
import { Button } from '../button';
import { FilePreview } from '../file-preview';
import { FileUpload } from '../file-upload';
import { ImageCropDialog, type ImageCropDialogLabels } from '../image-crop-dialog';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * Pick an image or a PDF, crop it, and hand both the crop and the original on: a dropzone
 * while there is no file, and a thumbnail with "adjust crop" and "remove" once there is one.
 * Controlled: it keeps no file of its own, so `hasFile`, `previewUrl` and `recropUrl` say what
 * is stored, and `select`, `recrop`, `remove` and `error` say what the user did.
 *
 * **THE DOOR.** It statically imports the crop dialog, which carries `cropperjs`, an optional
 * peer, so it is behind a subpath too (ADR 0014, amended): import it from
 * `@noix-dev/brix-vue/image-upload`, and install `cropperjs` (`^2.3.1`) beside it.
 *
 * FLOW. A picked image opens the dialog on an object URL this component creates and revokes.
 * A PDF goes through `convertPdf` first (the consumer owns the rendering) and the converted
 * image is what is cropped and handed on as `original`. Without `convertPdf` the field takes
 * images only (`accept` defaults to JPEG and PNG, and an explicit `accept` always wins). The
 * dropzone refuses a file of a type `accept` does not name, dropped or picked, under itself, so a
 * PDF that arrives anyway opens no dialog. A PDF an explicit `accept` names, without
 * `convertPdf`, opens no dialog and creates no object URL: it emits `error` with
 * `uploadPdfUnsupported`. A re-crop opens the dialog on
 * `recropUrl`, which belongs to the caller and is never revoked, and emits `recrop` with the
 * cropped file only. `disabled`, `busy` and a running conversion block every action.
 *
 * ROUND. `round` is about the picture, not about the crop: it makes the dropzone and the
 * preview circular and leaves `aspectRatio` and the file the dialog produces exactly as they
 * were. An avatar is cropped to whatever ratio the caller says and merely shown round.
 *
 * CROP VARIANTS. `variants` is forwarded to the dialog as it was given, and nothing here reads
 * it: one picked picture, one dialog, one file per named shape (`ImageCropDialog` holds the
 * geometry, the strip and the wording). What comes back out is `crops` on `select` and on
 * `recrop`, beside the file this component has always emitted — and that file is the FIRST
 * variant's, because the first variant is the primary one. A consumer who reads `cropped` alone
 * therefore keeps working against a set, and stores the primary shape's crop where it used to
 * store the single one: the same slot, cut to the first variant's rectangle rather than to
 * `aspectRatio`, which `variants` supersedes. The key is **absent** from the payload, rather than
 * present and undefined, whenever the dialog sent no list: a dialog with no variants, and a
 * variants dialog whose picture never loaded, both emit one argument, so `variants` being set
 * decides nothing about the payload and `'crops' in payload` is the question to ask.
 *
 * WORDING. Everything comes from the labels contract (`uploadDropzone`, `uploadHint` with a
 * converter and `uploadHintImages` without one,
 * `uploadRecrop`, `uploadRemove`, `uploadConverting`, `uploadConvertError`, `uploadPdfUnsupported`,
 * `uploadPreviewPending`, and the dialog's own `crop*` strings). `labels` overrides member by
 * member and whatever it omits keeps the contract's wording; `label` and `hint` are the two
 * dropzone lines, and an explicit `hint` of `''` hides the helper line.
 *
 * ICONS. This component renders no glyph of its own, so it has no icon slot (ADR 0013): the
 * dropzone's two and the crop dialog's eight belong to `FileUpload` and `ImageCropDialog`, which
 * each carry their own slot with the drawn glyph as its default. A consumer who needs one of
 * them replaced asks for it here, and adding a slot later is additive where removing one is not.
 *
 * COLOUR. Every colour is a role, and nothing here is a swatch. The two actions are `Button`
 * in its outline variant, which owns their ground, edge, ink, hover and focus ring, and the
 * converting line is `--muted-foreground`, the ink every caption uses. The source drew the
 * buttons by hand with eight fixed-palette utilities each (a white ground, a grey ink, a grey
 * ring, a dark-mode variant of each) and the line with two: eighteen sites, of which sixteen
 * left with the two hand-drawn buttons and two became `--muted-foreground`.
 */

/** Every string of the upload chain; an omitted member keeps the labels contract's wording. */
export interface ImageUploadLabels {
    /** Helper line under the dropzone label. */
    hint: string;
    recrop: string;
    remove: string;
    converting: string;
    /** Fallback when `convertPdf` rejects with something that is not an `Error`. */
    convertError: string;
    /** What `error` carries for a PDF when no `convertPdf` was given. */
    pdfUnsupported: string;
    /** Dropzone headline. */
    fileLabel: string;
    /** Placeholder shown while the thumbnail is still being generated. */
    previewLabel: string;
    cropTitle: string;
    cropClose: string;
    zoomIn: string;
    zoomOut: string;
    rotateLeft: string;
    rotateRight: string;
    flip: string;
    cropReset: string;
    cropCancel: string;
    cropProcessing: string;
    cropApply: string;
    /** Shown instead of the crop stage when the source image cannot be loaded. */
    cropLoadError: string;
    cropLoadErrorHint: string;
    /**
     * The crop variants, for an upload that was given `variants`: the strip's heading and the
     * marker on a shape nobody has framed, the ratio row's heading and its chip for a shape that
     * allows exactly one, and the footer's count, its sentence naming the shapes that are not set,
     * and its apply button for a set of more than one. They carry through to the dialog like every
     * other string here — a consumer who reaches the crop through this component can override all
     * of it, or none of it, in one place.
     */
    cropVariants: string;
    cropVariantAuto: string;
    cropAspectRatio: string;
    cropRatioOnly: string;
    cropRatioFree: string;
    cropVariantsStatus: string;
    cropVariantsPending: string;
    cropApplyAll: string;
    /** The crop dialog's Use as is and its hint, forwarded for completeness: this family does not offer it. */
    cropUseOriginal: string;
    cropUseOriginalHint: string;
}

const props = withDefaults(
    defineProps<
        {
            /** The stored picture's thumbnail address, or `null` while there is none yet. */
            previewUrl: string | null;
            /**
             * The address of the stored original that "adjust crop" opens the dialog on; `null`
             * disables that action.
             */
            recropUrl: string | null;
            /**
             * Whether a file is stored: the thumbnail and its actions are drawn in place of the
             * dropzone.
             */
            hasFile: boolean;
            /**
             * Locks the crop to this width-to-height ratio, such as `1` or `'1:1'` for a square; free
             * when not given. Handed to the dialog as given.
             */
            aspectRatio?: number | AspectRatioText;
            /**
             * The file types the field takes, as for `<input type="file" accept>`: the picker
             * offers them, and the dropzone refuses a dropped or picked file of another type on its
             * own line. The default is `image/jpeg,image/png`, with `application/pdf` beside them
             * when `convertPdf` is given. So by default every other image type (WebP, GIF, SVG,
             * AVIF, HEIC, BMP, TIFF, …) is refused, dropped or picked, where a dropped one used to
             * open the dialog; name a type here to take it. Without `convertPdf` a PDF reaches the
             * `error` path (`uploadPdfUnsupported`) only when this names PDF; under the default the
             * dropzone refuses it first.
             */
            accept?: string;
            /** Blocks picking, adjusting and removing. */
            disabled?: boolean;
            /** The caller is saving: every action is blocked until it falls back to false. */
            busy?: boolean;
            /** Circular avatar-style preview and dropzone. The crop itself is unaffected: `aspectRatio` still drives it. */
            round?: boolean;
            /** Dropzone headline. When set it wins over `labels.fileLabel`. */
            label?: string;
            /** Dropzone helper line; `''` hides it. When set it wins over `labels.hint`. */
            hint?: string;
            /** Overrides the contract's wording member by member. */
            labels?: Partial<ImageUploadLabels>;
            /** The cropped file's format: JPEG for photos and scans, PNG where transparency matters (logos). */
            outputType?: 'image/jpeg' | 'image/png';
            /**
             * Turns a picked PDF into an image; the consumer owns the rendering. Without it a PDF is
             * refused with `error`.
             */
            convertPdf?: (file: File) => Promise<File>;
            /**
             * Named crop shapes cut from the one photograph, handed to the dialog as given. `select` and
             * `recrop` then carry the dialog's `crops` beside `cropped`, which is the first variant's file.
             */
            variants?: CropVariant[];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        accept: undefined,
        round: false,
        outputType: 'image/jpeg',
    },
);

const contract = useFamilyLabels(IMAGE_UPLOAD_LABELS);
const text = computed(() => ({
    recrop: props.labels?.recrop ?? contract.value.uploadRecrop,
    remove: props.labels?.remove ?? contract.value.uploadRemove,
    converting: props.labels?.converting ?? contract.value.uploadConverting,
    convertError: props.labels?.convertError ?? contract.value.uploadConvertError,
    pdfUnsupported: props.labels?.pdfUnsupported ?? contract.value.uploadPdfUnsupported,
    previewLabel: props.labels?.previewLabel ?? contract.value.uploadPreviewPending,
}));

// `undefined` members must be dropped, not passed: the dialog spreads its `labels` over the
// contract, and a spread `undefined` would blank the string instead of leaving it alone.
const cropDialogLabels = computed(() => {
    const given = props.labels ?? {};
    const mapped: Partial<ImageCropDialogLabels> = {
        close: given.cropClose,
        zoomIn: given.zoomIn,
        zoomOut: given.zoomOut,
        rotateLeft: given.rotateLeft,
        rotateRight: given.rotateRight,
        flip: given.flip,
        reset: given.cropReset,
        cancel: given.cropCancel,
        processing: given.cropProcessing,
        apply: given.cropApply,
        loadError: given.cropLoadError,
        loadErrorHint: given.cropLoadErrorHint,
        variants: given.cropVariants,
        auto: given.cropVariantAuto,
        aspectRatio: given.cropAspectRatio,
        ratioOnly: given.cropRatioOnly,
        ratioFree: given.cropRatioFree,
        variantsStatus: given.cropVariantsStatus,
        variantsPending: given.cropVariantsPending,
        applyAll: given.cropApplyAll,
        useOriginal: given.cropUseOriginal,
        useOriginalHint: given.cropUseOriginalHint,
    };
    return Object.fromEntries(
        Object.entries(mapped).filter(([, value]) => value !== undefined),
    ) as Partial<ImageCropDialogLabels>;
});

// Only applied when `round` is true. `cn` merges it over FileUpload's rectangular dropzone
// classes (rounded-xl becomes rounded-full, px/py become p, gap-3 becomes gap-1).
const roundDropzoneClass =
    'h-20 w-20 shrink-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-full p-2 text-center';

const emit = defineEmits<{
    /**
     * A new picture was picked and cropped: the cropped file, the original (a PDF converted to an
     * image) and, with `variants`, every named crop.
     */
    (e: 'select', payload: { cropped: File; original: File; crops?: CropResult[] }): void;
    /**
     * The stored picture was cropped again: the cropped file and, with `variants`, every named
     * crop.
     */
    (e: 'recrop', payload: { cropped: File; crops?: CropResult[] }): void;
    /** The remove button was pressed. */
    (e: 'remove'): void;
    /** Converting a PDF failed, or a PDF arrived with no converter: the message to show. */
    (e: 'error', message: string): void;
}>();

const dialogOpen = ref(false);
const dialogSrc = ref<string | null>(null);
const isRecrop = ref(false);
const pendingOriginal = ref<File | null>(null);
const convertingPdf = ref(false);
// The object URL we created for a fresh pick, kept apart from `dialogSrc` because a re-crop
// points `dialogSrc` at the caller-owned `recropUrl`, which we must never revoke.
const createdObjectUrl = ref<string | null>(null);

/** What the picker offers: the caller's `accept`, else images, and PDF only with a converter. */
const acceptInForce = computed(
    () =>
        props.accept ??
        (props.convertPdf ? 'image/jpeg,image/png,application/pdf' : 'image/jpeg,image/png'),
);

/**
 * The helper line: the caller's `hint`, else `labels.hint`, else the contract's. Without a
 * converter that is `uploadHintImages`, which names no PDF; with one, `FileUpload`'s own
 * `uploadHint`. The limit is the dropzone's, which this component leaves at its default.
 */
const hintInForce = computed(
    () =>
        props.hint ??
        props.labels?.hint ??
        (props.convertPdf
            ? undefined
            : formatLabel(contract.value.uploadHintImages, {
                  max: formatMegabytes(MAX_UPLOAD_BYTES),
              })),
);

const isBlocked = computed(
    () => props.disabled === true || props.busy === true || convertingPdf.value,
);

function revokeCreatedUrl(): void {
    if (createdObjectUrl.value) {
        URL.revokeObjectURL(createdObjectUrl.value);
        createdObjectUrl.value = null;
    }
}

function closeDialog(): void {
    dialogOpen.value = false;
    dialogSrc.value = null;
    pendingOriginal.value = null;
    isRecrop.value = false;
    revokeCreatedUrl();
}

async function handleFileSelected(file: File): Promise<void> {
    if (isBlocked.value) {
        return;
    }
    revokeCreatedUrl();

    let original = file;
    if (file.type === 'application/pdf') {
        if (!props.convertPdf) {
            emit('error', text.value.pdfUnsupported);
            return;
        }
        convertingPdf.value = true;
        try {
            original = await props.convertPdf(file);
        } catch (error) {
            emit('error', error instanceof Error ? error.message : text.value.convertError);
            return;
        } finally {
            convertingPdf.value = false;
        }
    }

    pendingOriginal.value = original;
    isRecrop.value = false;
    const url = URL.createObjectURL(original);
    createdObjectUrl.value = url;
    dialogSrc.value = url;
    dialogOpen.value = true;
}

function openRecrop(): void {
    if (isBlocked.value || !props.recropUrl) {
        return;
    }
    revokeCreatedUrl();
    pendingOriginal.value = null;
    isRecrop.value = true;
    dialogSrc.value = props.recropUrl;
    dialogOpen.value = true;
}

// `crops` is present in the payload only when the dialog sent it: a variants dialog whose
// picture never loaded sends one argument, like a dialog with none, so the prop decides nothing.
function handleApply(cropped: File, crops?: CropResult[]): void {
    const carried = crops === undefined ? {} : { crops };
    if (isRecrop.value) {
        emit('recrop', { cropped, ...carried });
    } else if (pendingOriginal.value) {
        emit('select', { cropped, original: pendingOriginal.value, ...carried });
    }
    closeDialog();
}

function handleRemove(): void {
    if (isBlocked.value) {
        return;
    }
    emit('remove');
}

onBeforeUnmount(revokeCreatedUrl);
</script>

<template>
    <div class="space-y-2">
        <FileUpload
            v-if="!hasFile"
            :accept="acceptInForce"
            :label="label ?? labels?.fileLabel"
            :hint="hintInForce"
            :disabled="disabled"
            :loading="busy || convertingPdf"
            :class="round ? roundDropzoneClass : undefined"
            @select="handleFileSelected"
        />
        <!-- Wraps rather than overflowing: this sits in narrow columns, where the preview and
             the buttons side by side do not fit. Below the wrap point the button column takes
             the full width; wide containers keep the side-by-side row. -->
        <div v-else class="flex flex-wrap items-start gap-3">
            <FilePreview
                :preview-url="previewUrl"
                :has-file="hasFile"
                :round="round"
                :label="text.previewLabel"
            />
            <div class="flex min-w-0 flex-1 basis-32 flex-col gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    data-testid="image-upload-recrop"
                    :disabled="isBlocked || !recropUrl"
                    class="w-full"
                    @click="openRecrop"
                >
                    {{ text.recrop }}
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    data-testid="image-upload-remove"
                    :disabled="isBlocked"
                    class="w-full"
                    @click="handleRemove"
                >
                    {{ text.remove }}
                </Button>
            </div>
        </div>

        <p
            v-if="convertingPdf"
            data-testid="image-upload-pdf-converting"
            class="text-muted-foreground text-xs"
        >
            {{ text.converting }}
        </p>

        <ImageCropDialog
            :open="dialogOpen"
            :src="dialogSrc"
            :aspect-ratio="aspectRatio"
            :title="labels?.cropTitle"
            :labels="cropDialogLabels"
            :output-type="outputType"
            :variants="variants"
            @apply="handleApply"
            @cancel="closeDialog"
        />
    </div>
</template>
