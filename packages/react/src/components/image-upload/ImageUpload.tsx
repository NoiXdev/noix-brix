import {
    formatBytes,
    formatLabel,
    IMAGE_UPLOAD_LABELS,
    MAX_UPLOAD_BYTES,
    type AspectRatioText,
    type ByteUnit,
    type CropResult,
    type CropVariant,
} from '@noix-dev/brix-core';
import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { useUiLanguage } from '../../language';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { FilePreview } from '../file-preview';
import { FileUpload } from '../file-upload';
import { ImageCropDialog, type ImageCropDialogLabels } from '../image-crop-dialog';

/** Every string of the upload chain; an omitted member keeps the labels contract's wording. */
export interface ImageUploadLabels {
    /** Helper line under the dropzone label. */
    hint: string;
    recrop: string;
    remove: string;
    converting: string;
    /** Fallback when `convertPdf` rejects with something that is not an `Error`. */
    convertError: string;
    /** What `onError` carries for a PDF when no `convertPdf` was given. */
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
    /** The crop dialog's Use as is and the sentence that describes it (`allowOriginal`). */
    cropUseOriginal: string;
    cropUseOriginalHint: string;
}

export type ImageUploadProps = Omit<ComponentProps<'div'>, 'children' | 'onSelect' | 'onError'> & {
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
     * The file types the field takes, as for `<input type="file" accept>`: the picker offers them,
     * and the dropzone refuses a dropped or picked file of another type on its own line. The
     * default is `image/jpeg,image/png`, with `application/pdf` beside them when `convertPdf` is
     * given. So by default every other image type (WebP, GIF, SVG, AVIF, HEIC, BMP, TIFF, …) is
     * refused, dropped or picked, where a dropped one used to open the dialog; name a type here to
     * take it. Without `convertPdf` a PDF reaches the `onError` path (`uploadPdfUnsupported`) only
     * when this names PDF; under the default the dropzone refuses it first.
     */
    accept?: string;
    /**
     * What a kilobyte counts in the sizes the dropzone writes, handed to `FileUpload` as given:
     * 1000 bytes with `decimal`, 1024 with `binary`, which reads the limit as `100 MB` rather than
     * `104.9 MB`. It changes no limit.
     */
    byteUnit?: ByteUnit;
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
     * refused with `onError`.
     */
    convertPdf?: (file: File) => Promise<File>;
    /**
     * Named crop shapes cut from the one photograph, handed to the dialog as given. `onSelect` and
     * `onRecrop` then carry the dialog's `crops` beside `cropped`, which is the first variant's file.
     */
    variants?: CropVariant[];
    /**
     * The share of the picture the crop box opens on, handed to the dialog as given: `1` for the
     * whole picture, 0.85 when not given.
     */
    initialCoverage?: number;
    /**
     * Offers the crop dialog's "Use as is" on a fresh pick: `onSelect` then carries the picked file
     * itself as `cropped` and as `original`, not re-encoded. Not offered with a readable
     * `aspectRatio`, with `variants`, or when the stored picture is cropped again.
     */
    allowOriginal?: boolean;
    /**
     * A new picture was picked and cropped: the cropped file, the original (a PDF converted to an
     * image) and, with `variants`, every named crop. After "Use as is" (`allowOriginal`) `cropped`
     * is the original itself, the same `File`.
     */
    onSelect?: (payload: { cropped: File; original: File; crops?: CropResult[] }) => void;
    /**
     * The stored picture was cropped again: the cropped file and, with `variants`, every named
     * crop.
     */
    onRecrop?: (payload: { cropped: File; crops?: CropResult[] }) => void;
    /** The remove button was pressed. */
    onRemove?: () => void;
    /** Converting a PDF failed, or a PDF arrived with no converter: the message to show. */
    onError?: (message: string) => void;
};

// Only applied when `round` is true. `cn` merges it over FileUpload's rectangular dropzone
// classes (rounded-xl becomes rounded-full, px/py become p, gap-3 becomes gap-1).
const roundDropzoneClass =
    'h-20 w-20 shrink-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-full p-2 text-center';

/**
 * Pick an image or a PDF, crop it, and hand both the crop and the original on: a dropzone
 * while there is no file, and a thumbnail with "adjust crop" and "remove" once there is one.
 * Controlled: it keeps no file of its own, so `hasFile`, `previewUrl` and `recropUrl` say what
 * is stored, and `onSelect`, `onRecrop`, `onRemove` and `onError` say what the user did.
 *
 * **THE DOOR.** It statically imports the crop dialog, which carries `cropperjs`, an optional
 * peer, so it is behind a subpath too (ADR 0014, amended): import it from
 * `@noix-dev/brix-react/image-upload`, and install `cropperjs` (`^2.3.1`) beside it.
 *
 * FLOW. A picked image opens the dialog on an object URL this component creates and revokes.
 * A PDF goes through `convertPdf` first (the consumer owns the rendering) and the converted
 * image is what is cropped and handed on as `original`. Without `convertPdf` the field takes
 * images only (`accept` defaults to JPEG and PNG, and an explicit `accept` always wins). The
 * dropzone refuses a file of a type `accept` does not name, dropped or picked, under itself, so a
 * PDF that arrives anyway opens no dialog. A PDF an explicit `accept` names, without
 * `convertPdf`, opens no dialog and creates no object URL: it calls `onError` with
 * `uploadPdfUnsupported`. A re-crop opens the dialog on
 * `recropUrl`, which belongs to the caller and is never revoked, and calls `onRecrop` with the
 * cropped file only. `disabled`, `busy` and a running conversion block every action.
 *
 * LATE ANSWERS. A conversion that settles after the component unmounted, or after a newer pick
 * started, reports nothing, sets no state and creates no object URL. The Vue family emits nothing
 * then either, but it still creates the object URL after an unmount and never revokes it (probed).
 * The dialog's own session lives in refs beside the drawn state, so a second `onApply` arriving
 * before React re-renders finds the session closed and reports nothing, as the Vue family does.
 *
 * ROUND. `round` is about the picture, not about the crop: it makes the dropzone and the
 * preview circular and leaves `aspectRatio` and the file the dialog produces exactly as they
 * were. An avatar is cropped to whatever ratio the caller says and merely shown round.
 *
 * CROP VARIANTS. `variants` is forwarded to the dialog as it was given, and nothing here reads
 * it: one picked picture, one dialog, one file per named shape (`ImageCropDialog` holds the
 * geometry, the strip and the wording). What comes back out is `crops` on `onSelect` and on
 * `onRecrop`, beside the file this component has always handed on — and that file is the FIRST
 * variant's, because the first variant is the primary one. A consumer who reads `cropped` alone
 * therefore keeps working against a set, and stores the primary shape's crop where it used to
 * store the single one: the same slot, cut to the first variant's rectangle rather than to
 * `aspectRatio`, which `variants` supersedes. The key is **absent** from the payload, rather than
 * present and undefined, whenever the dialog sent no list: a dialog with no variants, and a
 * variants dialog whose picture never loaded, both call `onApply` with one argument, so `variants`
 * being set decides nothing about the payload and `'crops' in payload` is the question to ask.
 *
 * USE AS IS. With `allowOriginal` the dialog offers "Use as is" on a fresh pick, under its own
 * rules: a free ratio and no `variants`, because the whole picture is not a shape those allow.
 * `onSelect` then carries **one file twice**: `cropped` is the same `File` object as `original`, so a
 * caller that stores `cropped` stores the original, and `cropped === original` tells the two
 * answers apart. There is no `crops` key. Nothing is rendered: the name, the type, the size and
 * the bytes are the picked file's, so `outputType` does not apply, an SVG that `accept` names
 * stays an SVG, and metadata a crop would have dropped (a photo's place, its orientation) is
 * still in it. The file has passed the dropzone's `accept` and size limit and no other check. For
 * a PDF it is the image `convertPdf` gave, which nothing here checks, never the PDF. `round` shows it round, whatever its
 * shape. A re-crop does not offer it: this component then holds the address `recropUrl` and no
 * file, and `onRecrop` promises one. The caller already has that original.
 *
 * WORDING. Everything comes from the labels contract (`uploadDropzone`, `uploadHint` with a
 * converter and `uploadHintImages` without one,
 * `uploadRecrop`, `uploadRemove`, `uploadConverting`, `uploadConvertError`, `uploadPdfUnsupported`,
 * `uploadPreviewPending`, and the dialog's own `crop*` strings). `labels` overrides member by
 * member and whatever it omits keeps the contract's wording; `label` and `hint` are the two
 * dropzone lines, and an explicit `hint` of `''` hides the helper line.
 *
 * ICONS. This component renders no glyph of its own, so it has no icon prop (ADR 0013): the
 * dropzone's two and the crop dialog's eight belong to `FileUpload` and `ImageCropDialog`, which
 * each carry their own node prop with the drawn glyph as its default. A consumer who needs one of
 * them replaced asks for it here, and adding a prop later is additive where removing one is not.
 *
 * COLOUR. Every colour is a role, and nothing here is a swatch. The two actions are `Button`
 * in its outline variant, which owns their ground, edge, ink, hover and focus ring, and the
 * converting line is `--muted-foreground`, the ink every caption uses.
 *
 * Attributes (`data-testid`, `id`, `aria-describedby`) and `className` land on the root, as the
 * Vue fallthrough does, and `className` is merged over `space-y-2`. A consumer's `onClick` on the
 * root is an ancestor of the dropzone and of the two buttons, so the DOM's order holds: the
 * control that acts runs its own handler first (ADR 0025).
 */
export function ImageUpload({
    previewUrl,
    recropUrl,
    hasFile,
    aspectRatio,
    accept,
    byteUnit = 'decimal',
    disabled,
    busy,
    round = false,
    label,
    hint,
    labels,
    outputType = 'image/jpeg',
    convertPdf,
    variants,
    initialCoverage,
    allowOriginal = false,
    onSelect,
    onRecrop,
    onRemove,
    onError,
    className,
    ...rest
}: ImageUploadProps) {
    const contract = useFamilyLabels(IMAGE_UPLOAD_LABELS);
    const text = {
        recrop: labels?.recrop ?? contract.uploadRecrop,
        remove: labels?.remove ?? contract.uploadRemove,
        converting: labels?.converting ?? contract.uploadConverting,
        convertError: labels?.convertError ?? contract.uploadConvertError,
        pdfUnsupported: labels?.pdfUnsupported ?? contract.uploadPdfUnsupported,
        previewLabel: labels?.previewLabel ?? contract.uploadPreviewPending,
    };
    const provided = useUiLanguage();
    // The helper line: the caller's `hint`, else `labels.hint`, else the contract's. Without a
    // converter that is `uploadHintImages`, which names no PDF; with one, `FileUpload`'s own
    // `uploadHint`. The limit is the dropzone's, which this component leaves at its default.
    const hintInForce =
        hint ??
        labels?.hint ??
        (convertPdf
            ? undefined
            : formatLabel(contract.uploadHintImages, {
                  max: formatBytes(
                      MAX_UPLOAD_BYTES,
                      provided ||
                          (typeof document !== 'undefined' ? document.documentElement.lang : ''),
                      byteUnit,
                  ),
              }));

    // `undefined` members must be dropped, not passed: the dialog spreads its `labels` over the
    // contract, and a spread `undefined` would blank the string instead of leaving it alone.
    const cropDialogLabels = useMemo(() => {
        const given = labels ?? {};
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
    }, [labels]);

    // What the dialog is drawn with; `fresh` while it is open on a pick rather than on `recropUrl`.
    const [dialog, setDialog] = useState<{ open: boolean; src: string | null; fresh: boolean }>({
        open: false,
        src: null,
        fresh: false,
    });
    const [convertingPdf, setConvertingPdf] = useState(false);

    // The session itself, read by handlers that may run twice before a re-render, as the Vue
    // family's refs are read: a second `onApply` must find the session already closed.
    const isRecrop = useRef(false);
    const pendingOriginal = useRef<File | null>(null);
    const converting = useRef(false);
    // The object URL we created for a fresh pick, kept apart from the dialog's `src` because a
    // re-crop points it at the caller-owned `recropUrl`, which we must never revoke.
    const createdObjectUrl = useRef<string | null>(null);
    // Which pick is the current one, and whether the component is still on the page: a
    // conversion that settles for an older pick, or after an unmount, reports nothing.
    const run = useRef(0);
    const mounted = useRef(false);

    function revokeCreatedUrl(): void {
        if (createdObjectUrl.current) {
            URL.revokeObjectURL(createdObjectUrl.current);
            createdObjectUrl.current = null;
        }
    }

    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
            revokeCreatedUrl();
        };
    }, []);

    const isBlocked = disabled === true || busy === true || convertingPdf;

    function blockedNow(): boolean {
        return disabled === true || busy === true || converting.current;
    }

    function setConverting(on: boolean): void {
        converting.current = on;
        setConvertingPdf(on);
    }

    function closeDialog(): void {
        setDialog({ open: false, src: null, fresh: false });
        pendingOriginal.current = null;
        isRecrop.current = false;
        revokeCreatedUrl();
    }

    async function handleFileSelected(file: File): Promise<void> {
        if (blockedNow()) {
            return;
        }
        revokeCreatedUrl();
        const mine = ++run.current;
        const current = (): boolean => mounted.current && run.current === mine;

        let original = file;
        if (file.type === 'application/pdf') {
            if (!convertPdf) {
                onError?.(text.pdfUnsupported);
                return;
            }
            setConverting(true);
            try {
                original = await convertPdf(file);
            } catch (error) {
                if (current()) {
                    onError?.(error instanceof Error ? error.message : text.convertError);
                }
                return;
            } finally {
                if (current()) {
                    setConverting(false);
                }
            }
            if (!current()) {
                return;
            }
        }

        pendingOriginal.current = original;
        isRecrop.current = false;
        const url = URL.createObjectURL(original);
        createdObjectUrl.current = url;
        setDialog({ open: true, src: url, fresh: true });
    }

    function openRecrop(): void {
        if (blockedNow() || !recropUrl) {
            return;
        }
        revokeCreatedUrl();
        pendingOriginal.current = null;
        isRecrop.current = true;
        setDialog({ open: true, src: recropUrl, fresh: false });
    }

    // `crops` is present in the payload only when the dialog sent it: a variants dialog whose
    // picture never loaded sends one argument, like a dialog with none, so the prop decides nothing.
    function handleApply(cropped: File, crops?: CropResult[]): void {
        const carried = crops === undefined ? {} : { crops };
        if (isRecrop.current) {
            onRecrop?.({ cropped, ...carried });
        } else if (pendingOriginal.current) {
            onSelect?.({ cropped, original: pendingOriginal.current, ...carried });
        }
        closeDialog();
    }

    // "Use as is": the picked file is the answer, untouched. A re-crop holds no file to answer
    // with, and its dialog draws no such button.
    function handleOriginal(): void {
        const original = pendingOriginal.current;
        if (original) {
            onSelect?.({ cropped: original, original });
        }
        closeDialog();
    }

    function handleRemove(): void {
        if (blockedNow()) {
            return;
        }
        onRemove?.();
    }

    return (
        <div {...rest} className={cn('space-y-2', className)}>
            {!hasFile ? (
                <FileUpload
                    accept={
                        // The caller's `accept`, else images, and PDF only with a converter.
                        accept ??
                        (convertPdf
                            ? 'image/jpeg,image/png,application/pdf'
                            : 'image/jpeg,image/png')
                    }
                    label={label ?? labels?.fileLabel}
                    hint={hintInForce}
                    byteUnit={byteUnit}
                    disabled={disabled}
                    loading={busy || convertingPdf}
                    className={round ? roundDropzoneClass : undefined}
                    onSelect={(file) => void handleFileSelected(file)}
                />
            ) : (
                // Wraps rather than overflowing: this sits in narrow columns, where the preview and
                // the buttons side by side do not fit. Below the wrap point the button column takes
                // the full width; wide containers keep the side-by-side row.
                <div className="flex flex-wrap items-start gap-3">
                    <FilePreview
                        previewUrl={previewUrl}
                        hasFile={hasFile}
                        round={round}
                        label={text.previewLabel}
                    />
                    <div className="flex min-w-0 flex-1 basis-32 flex-col gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            data-testid="image-upload-recrop"
                            disabled={isBlocked || !recropUrl}
                            className="w-full"
                            onClick={openRecrop}
                        >
                            {text.recrop}
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            data-testid="image-upload-remove"
                            disabled={isBlocked}
                            className="w-full"
                            onClick={handleRemove}
                        >
                            {text.remove}
                        </Button>
                    </div>
                </div>
            )}

            {convertingPdf && (
                <p
                    data-testid="image-upload-pdf-converting"
                    className="text-muted-foreground text-xs"
                >
                    {text.converting}
                </p>
            )}

            <ImageCropDialog
                open={dialog.open}
                src={dialog.src}
                aspectRatio={aspectRatio}
                title={labels?.cropTitle}
                labels={cropDialogLabels}
                outputType={outputType}
                variants={variants}
                initialCoverage={initialCoverage}
                allowOriginal={allowOriginal && dialog.fresh}
                onApply={handleApply}
                onApplyOriginal={handleOriginal}
                onCancel={closeDialog}
            />
        </div>
    );
}
