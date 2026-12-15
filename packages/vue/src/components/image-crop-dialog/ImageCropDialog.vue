<script setup lang="ts">
import {
    asQuarter,
    centredRect,
    clampRect,
    fitRectToRatio,
    formatLabel,
    IMAGE_CROP_DIALOG_LABELS,
    mirrorRect,
    parseAspectRatio,
    resolveSelection,
    toPixelRect,
    type AspectRatioText,
    type CropPixelRect,
    type CropPixelVariant,
    type CropRect,
    type CropResult,
    type CropSelection,
    type CropVariant,
    type Quarter,
} from '@noix-dev/brix-core';
import { withoutDiscard } from '../dialog/discardAttrs';
import { useFamilyLabels } from '../../lib/familyLabels';
import { createConfirmGuard } from '../../lib/confirmGuard';
import Cropper, { type CropperCanvas, type CropperImage, type CropperSelection } from 'cropperjs';
import { computed, mergeProps, onBeforeUnmount, ref, useAttrs, useId, watch } from 'vue';
import { Button } from '../button';
import { Dialog } from '../dialog';
import {
    CircleAlertIcon,
    FlipHorizontalIcon,
    RotateCcwIcon,
    RotateCwIcon,
    Undo2Icon,
    ZoomInIcon,
    ZoomOutIcon,
} from '../icon';
import CropRatioRow from './CropRatioRow.vue';
import CropVariantStrip from './CropVariantStrip.vue';
import type { DialogPassThrough } from '../../lib/passThrough';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * A modal that crops, rotates, flips and zooms an image and hands the result back as a File.
 * Controlled, like `Dialog`: `open` and `src` in, `apply` (with the cropped file) and `cancel`
 * out. Pressing Escape, the close button or Cancel all say `cancel`; it never closes itself.
 *
 * **THE DOOR.** This family carries `cropperjs`, an optional peer dependency, so it is not on
 * the root barrel (ADR 0014): import it from `@noix-dev/brix-vue/image-crop-dialog`, and install
 * `cropperjs` (`^2.3.1`) beside it. A consumer who never renders a cropper installs none.
 *
 * WORDING. The title, the button names and the load-error text come from the labels contract
 * (`cropTitle`, `cropZoomIn`, ..., `cropLoadError`). `title` replaces the heading and `labels`
 * overrides member by member; whatever it omits keeps the contract's wording.
 *
 * CROP VARIANTS. With `variants` the dialog holds one rectangle per named variant and still
 * loads one image into one cropper: the strip right of the stage previews them all, the ratio
 * row above it belongs to the variant that is open, and Reset re-frames that variant alone. An
 * empty array means the same as no variants at all, and then nothing below applies. A rectangle
 * is fractions of the frame as DISPLAYED (turn by `rotate`, mirror if `flip`, then cut), so the
 * turn and the mirror are the image's and shared by the whole set while the rectangle is the
 * variant's: they are read back from the first variant that carries a stored selection and
 * written onto every selection of the set, because a set whose members disagreed about which
 * way is up would export two crops that cannot both be right. Zoom and pan are view-only and
 * change no rectangle; a turn re-fits every rectangle to its own ratio against the frame's new
 * aspect, and a flip mirrors every rectangle exactly. The picture is turned and mirrored in that
 * same order, which is NOT the order the calls go out in: cropperjs post-multiplies, so the
 * restore lays the mirror on before the turn and a mirror pressed under a quarter turn carries its
 * -1 on the other axis (see `buildSelections` and `flipHorizontal`). `variants` supersedes
 * `aspectRatio`, which belongs to the single-crop caller.
 *
 * APPLYING THE SET. Apply exports one file per variant, in the order `variants` was given,
 * named `cropped-<name>.jpg` or `cropped-<name>.png`, and `apply` carries them in a second
 * argument: one `CropResult` each, the variant's `name` and `file` beside the whole selection
 * (`ratio`, `rect`, `rotate`, `flip`, `auto`). That is the format a consumer stores, minus the
 * file, and hands back as the variant's `selection`, so it is the public shape rather than an
 * internal convenience. The first argument, `file`, is **the first variant's** file: the first
 * variant is the primary one. A caller who passes no variants is emitted that one argument and
 * no second one at all, which is why the second is optional rather than an empty list — and
 * the one cropper is stepped through the set while the export runs, which the stage shows under
 * the existing processing state. An export that fails is a whole apply that fails: no event, the
 * dialog stays open, and the set is never handed over with a variant missing from it. The footer
 * counts the variants that are framed and names the ones that are not; its button says
 * `cropApplyAll` only for more than one variant, since `formatLabel` knows no plural and "Apply 1
 * crops" is avoided by not asking the question.
 * Everything the footer says of variants waits for the picture, as the strip does: before the
 * load there are no rectangles to count, and a press then exports the one crop that is framed.
 *
 * USE AS IS. With `allowOriginal`, a free ratio (no `aspectRatio`, or one that cannot be read) and
 * no variants, the footer offers "Use as is" (`cropUseOriginal`) between Cancel and Apply,
 * described by a sentence (`cropUseOriginalHint`) that is hidden, and shown as a muted line under
 * the buttons while the picture is turned or mirrored, because that is what it drops. It finishes
 * with the whole picture, uncropped: `apply-original`, with no argument, because the caller already
 * holds the file it passed as `src` and nothing is rendered; with `output="rect"` it emits
 * `apply-rect` with the whole picture instead, `x` and `y` 0, its natural size, no turn and no
 * mirror, whatever the person turned or mirrored on the stage. It never emits `apply`. A second
 * press inside half a second is dropped, and the button is disabled while Apply is. With a fixed
 * ratio or with variants there is no button, since the whole picture is not a crop they allow.
 *
 * A RECTANGLE INSTEAD OF A FILE. With `output="rect"` Apply renders nothing: it emits
 * `apply-rect` instead of `apply`, with the crop in the original's own pixels (`toPixelRect`
 * from `@noix-dev/brix-core`: integer edges, its natural size, and the turn and the mirror the
 * person applied, which whoever applies the crop applies after it) and, with variants, one
 * `CropPixelVariant` per variant in the given order as the second argument, absent without
 * variants as `crops` is. No canvas is drawn and the processing wording is not shown.
 * THE PIXELS ARE THE PICTURE AS THE BROWSER DECODED IT, EXIF orientation applied (the `<img>`'s
 * natural size): a server applies the file's own orientation first (auto-orient), then cuts the
 * rectangle, then turns by `rotate` clockwise and mirrors by `flip`. Each edge is rounded on its
 * own, so a locked ratio can be a pixel off. Apply stays disabled until the picture has loaded
 * (and after it failed to), and a second press inside half a second is dropped. No gesture turns
 * the picture off its axes in this mode: the library's own twist is off (the cropper image's
 * `rotatable`, lifted for the dialog's quarter turns), so a pinch only zooms. With a locked
 * `aspectRatio` the box is re-fitted to that ratio inside the picture before it is converted,
 * since a box may lie on the stage beside the picture. The gesture flags are written when the
 * cropper is built (a new picture, Reset): a change of `zoomable` or `output` while the dialog is
 * open changes the buttons and the output at once and the gestures at the next build.
 *
 * CONTROLS LEFT OUT. `rotatable`, `flippable` and `zoomable` (each `true` by default) take their
 * group's buttons out of the toolbar, and a separator is drawn only between two groups that are
 * both drawn; Reset stays. `zoomable` false also turns off the library's wheel and pinch zoom
 * (the cropper image's `scalable`, set after every construction), which the dialog lifts for its
 * own moves alone, because a mirror is a scale too. Hiding a control takes the action away, not
 * the data: a stored turn or mirror is still restored and still reported.
 *
 * `aspectRatio` is a number or `'w:h'` text (`parseAspectRatio`); a value it cannot read is a
 * free crop, and says so once in development.
 *
 * ICONS. Every glyph sits behind a named slot with the inline SVG as its default (ADR 0013):
 * `zoom-in-icon`, `zoom-out-icon`, `rotate-left-icon`, `rotate-right-icon`, `flip-icon`,
 * `reset-icon`, `close-icon` (the dialog's X) and `load-error-icon`.
 *
 * COLOUR. The shell is `Dialog`, so its scrim and its panel are that component's. The toolbar
 * buttons are `Button` in its ghost variant on a `--muted` band, and the separators are
 * `--border`: structure, not meaning, so roles. The glyphs are ink on that band and are graphics,
 * so the bar is 3:1: `--muted-foreground` on `--muted` measures 4.34 to 6.56 over the six
 * theme and mode pairs (4.34 is kingfisher light; `--foreground` on `--background`, which the
 * hover paints, is 15.29 or better). The ghost button's own hover ground is `--muted`, which would
 * be invisible on this band, so the toolbar buttons hover onto `--background` instead.
 *
 * The variant strip and the ratio row are role tokens throughout, and the strip adds no second
 * swatch. Two grounds, kept apart: the PREVIEW BOX, which holds a variant's picture, is
 * `--muted` rather than the stage's fixed ground — a thumbnail in a list is structure, and a
 * second fixed-palette site would have to earn its own computed figure for no gain. The TILE
 * around that box is a `--background` button edged in `--border`, `--primary` while it is the
 * open one. So a tile's label and the line under it are read against `--background` and its
 * picture against `--muted`.
 *
 * The panel the strip stands on is `Dialog`'s `--popover`, which is a THIRD ground and not the
 * tile's: the two tokens hold the same colour in all three light themes and part in all three
 * dark ones, where the tile is the darker (graphite `#141618` on `#1b1e21`, noix `#0b1316` on
 * `#121d21`, kingfisher `oklch(0.145 0 0)` on `oklch(0.205 0 0)`). A figure taken over one
 * is therefore no figure for the other, and the footer's status line sits on the panel, not on
 * a tile.
 *
 * The ratio row runs the same `--muted` band as the toolbar but its ink is NOT the toolbar's: a
 * ratio is a word, not a glyph, so it is held to 4.5 rather than 3:1 and takes `--foreground`.
 * The figure above is the one that does not carry over, and `CropRatioRow.vue` has the six.
 *
 * THE STAGE IS A SWATCH, ON PURPOSE. `bg-gray-950` is the one fixed-palette ground in this
 * family, and it is not a role because a photo editor's ground is deliberately independent of
 * the theme: an image is judged against a constant, and a stage that followed the theme would
 * make the same picture look different from one mode to the next. The token contract cannot hold
 * the pair either, since it describes role on role. So the ink that sits on the stage, the load
 * error, is white at three weights, and its figures are computed here, not estimated, with
 * `wash` and `contrastRatio` from `@noix-dev/brix-tokens/contrast`, over the stage's own `#030712`
 * (Tailwind's `gray-950`, `oklch(13% 0.028 261.692)` converted to sRGB):
 *
 *   `text-white`     (#ffffff)  20.13:1  the headline
 *   `text-white/60`  (#9a9ca0)   7.32:1  the hint under it
 *   `text-white/40`  (#686a71)   3.73:1  the glyph, a graphic against its 3:1
 *
 * The error overlay takes the stage's ground with `bg-inherit` rather than naming it twice, so
 * the pair cannot come apart. The picture itself is never read against that ground: the
 * cropper's canvas draws a light checkerboard (white and `#ccc`, in its own stylesheet) behind
 * an image, which is what keeps one with alpha visible. The component asks the canvas for it
 * (`background`) instead of leaning on the library's default template.
 *
 * `Dialog` keeps its own `data-testid="dialog-close"` on the X; the other controls carry
 * `crop-*` ids.
 *
 * @slot close-icon - - The close button's glyph, in place of the package's cross.
 * @slot load-error-icon - - The glyph shown when the image fails to load.
 * @slot zoom-in-icon - - The zoom-in button's glyph.
 * @slot zoom-out-icon - - The zoom-out button's glyph.
 * @slot rotate-left-icon - - The rotate-left button's glyph.
 * @slot rotate-right-icon - - The rotate-right button's glyph.
 * @slot flip-icon - - The flip button's glyph.
 * @slot reset-icon - - The reset button's glyph.
 */

/** Every button and aria string of the dialog except the heading, which stays the `title` prop. */
export interface ImageCropDialogLabels {
    close: string;
    zoomIn: string;
    zoomOut: string;
    rotateLeft: string;
    rotateRight: string;
    flip: string;
    reset: string;
    cancel: string;
    processing: string;
    apply: string;
    /** Shown instead of the stage when the source image cannot be loaded. */
    loadError: string;
    loadErrorHint: string;
    /** The variant strip's heading, and the marker on a variant nobody has framed. */
    variants: string;
    auto: string;
    /** The ratio row's heading, its chip for one allowed ratio, and its chip for none. */
    aspectRatio: string;
    ratioOnly: string;
    ratioFree: string;
    /**
     * The footer's count of framed variants (`{set}`, `{total}`), the sentence naming the ones
     * that are not (`{names}`), and Apply for a set of more than one (`{count}`).
     */
    variantsStatus: string;
    variantsPending: string;
    applyAll: string;
    /** Use as is, and the sentence that describes it (`allowOriginal`). */
    useOriginal: string;
    useOriginalHint: string;
}

const props = withDefaults(
    defineProps<
        {
            /** Whether the dialog is open; it is drawn only while `src` is set as well. */
            open: boolean;
            /** The address of the image to crop, or `null` for none. */
            src: string | null;
            /**
             * Locks the selection to this width-to-height ratio, such as `1` or `'1:1'` for a square;
             * free when not given or not readable.
             */
            aspectRatio?: number | AspectRatioText;
            /**
             * The named shapes this image is cropped into. Absent, or an empty array, is the
             * single-crop dialog, unchanged. A variant whose `ratios` list is empty is free, and a
             * duplicate `name` warns in development with the later variant winning.
             */
            variants?: CropVariant[];
            /** The heading and the dialog's name; the contract's `cropTitle` when left out. */
            title?: string;
            /** Overrides the button and aria wording member by member; omitted members keep the contract's. */
            labels?: Partial<ImageCropDialogLabels>;
            /**
             * JPEG keeps a full-resolution photo or scan small enough to upload. PNG keeps
             * transparency, for logos.
             */
            outputType?: 'image/jpeg' | 'image/png';
            /**
             * What Apply hands back: `'file'` emits `apply` with the cropped file; `'rect'` renders
             * nothing and emits `apply-rect` with the crop in the original's pixels.
             */
            output?: 'file' | 'rect';
            /** Whether the two rotate buttons are drawn. */
            rotatable?: boolean;
            /** Whether the flip button is drawn. */
            flippable?: boolean;
            /**
             * Whether the two zoom buttons are drawn and the wheel and a pinch zoom the picture. The
             * gestures follow the value the cropper was built with (a new picture, Reset).
             */
            zoomable?: boolean;
            /**
             * Offers "Use as is" in the footer, which finishes with the whole picture uncropped. Drawn
             * only with a free ratio and no variants.
             */
            allowOriginal?: boolean;
        } & /* @vue-ignore */ Omit<DialogPassThrough, 'title'>
    >(),
    {
        title: undefined,
        outputType: 'image/jpeg',
        output: 'file',
        rotatable: true,
        flippable: true,
        zoomable: true,
        allowOriginal: false,
    },
);

const emit = defineEmits<{
    /** `file` is the first variant's; `crops` is absent for a caller who passes no variants. */
    (e: 'apply', file: File, crops?: CropResult[]): void;
    /**
     * With `output="rect"`, in place of `apply`: the crop in the original's pixels, the first
     * variant's with variants; `rects` is one per variant, absent without variants.
     */
    (e: 'apply-rect', rect: CropPixelRect, rects?: CropPixelVariant[]): void;
    /**
     * With `allowOriginal`, "Use as is": the whole picture, uncropped, so there is nothing to
     * hand over. With `output="rect"` the dialog emits `apply-rect` with the whole picture instead.
     */
    (e: 'apply-original'): void;
    /**
     * Every way out without applying: Cancel, the close button, Escape and a press outside. The
     * caller closes the dialog.
     */
    (e: 'cancel'): void;
}>();

const contract = useFamilyLabels(IMAGE_CROP_DIALOG_LABELS);

const text = computed<ImageCropDialogLabels>(() => ({
    close: contract.value.close,
    zoomIn: contract.value.cropZoomIn,
    zoomOut: contract.value.cropZoomOut,
    rotateLeft: contract.value.cropRotateLeft,
    rotateRight: contract.value.cropRotateRight,
    flip: contract.value.cropFlip,
    reset: contract.value.reset,
    cancel: contract.value.cancel,
    processing: contract.value.cropProcessing,
    apply: contract.value.cropApply,
    loadError: contract.value.cropLoadError,
    loadErrorHint: contract.value.cropLoadErrorHint,
    variants: contract.value.cropVariants,
    auto: contract.value.cropVariantAuto,
    aspectRatio: contract.value.cropAspectRatio,
    ratioOnly: contract.value.cropRatioOnly,
    ratioFree: contract.value.cropRatioFree,
    variantsStatus: contract.value.cropVariantsStatus,
    variantsPending: contract.value.cropVariantsPending,
    applyAll: contract.value.cropApplyAll,
    useOriginal: contract.value.cropUseOriginal,
    useOriginalHint: contract.value.cropUseOriginalHint,
    ...props.labels,
}));

const heading = computed(() => props.title ?? contract.value.cropTitle);

/** With `output="rect"` there is nothing to report before the picture has loaded. */
const rectPending = computed(() => props.output === 'rect' && !(natural.value.width > 0));

/** The single-crop ratio as a number, or undefined for a free crop. */
const ratioInForce = computed(() => parseAspectRatio(props.aspectRatio));

// An `aspectRatio` that cannot be read is a free crop, which is worth one word in development:
// once per value, so a re-render that hands over the same text is not news.
watch(
    () => props.aspectRatio,
    (value) => {
        if (
            process.env.NODE_ENV === 'production' ||
            value === undefined ||
            parseAspectRatio(value) !== undefined
        ) {
            return;
        }
        console.warn(
            `Warning: \`ImageCropDialog\` could not read the aspect ratio ${JSON.stringify(value)}.\n\n` +
                "Give a number above zero or 'w:h' text such as '16:9'; the crop is free meanwhile.",
        );
    },
    { immediate: true },
);

const imgRef = ref<HTMLImageElement>();
const isExporting = ref(false);
/** Drops the second press of a double press on Apply with `output="rect"`. */
const guard = createConfirmGuard();
// The source can simply fail to load (an expired link, a preview that is not written
// yet). cropperjs renders its own broken-image placeholder, which reads as "the document is
// gone" — so say what happened and block Apply instead.
const loadFailed = ref(false);
// What the flag may be cleared by is deliberately narrow: a `load` event, or a new source or
// element (see the watch below). Rebuilding the cropper is not one of them.

// A multiplicative step for the zoom buttons ($scale is cumulative, not absolute).
const ZOOM_STEP = 1.1;
// The long edge of the exported crop. A 300 dpi A4 scan is ~3500 px; 3000 px is still sharp
// in a printed PDF and keeps a JPEG far below an upload limit.
const MAX_EXPORT_EDGE = 3000;
const JPEG_QUALITY = 0.92;

let cropper: Cropper | null = null;

/**
 * The picture's own transform, tracked here because the library moves it too; the pair that owns
 * this is `movePicture` and `onPictureTransform`, below. Declared beside the cropper, and not
 * beside them, because the mount watch runs before that point of the module is evaluated.
 *
 * A DEPTH, NOT A FLAG. `$setTransform` fires the library's `transform` event synchronously, so a
 * transform of ours is always inside the handler that refuses it -- the whole reason the bracket
 * exists. Nothing nests two brackets today, and the guard below is what stops it, so no test can
 * reach the case; but a flag would have the inner `finally` clear it while the outer transform
 * was still running, and the library would then be told about our own move as if it were its
 * own, and re-perform it. A counter cannot be wrong that way, and costs two characters.
 */
let movingPicture = 0;
/** The listeners sit on the elements, so taking them off again needs the ones they went on. */
let trackedImage: CropperImage | null = null;
let trackedCanvas: CropperCanvas | null = null;

function destroyCropper(): void {
    untrackCropper();
    cropper?.destroy();
    cropper = null;
}

function mountCropper(image: HTMLImageElement): void {
    destroyCropper();
    // A cropper that has just been built has laid nothing out yet, whoever built it — and its
    // picture is unturned and unmirrored, so what was tracked of the previous one is gone with it.
    //
    // THE GENERATION MOVES WITH THE CROPPER, and not only with the picture (`resetVariantState`).
    // Reset before the restore has run takes the single-crop branch and rebuilds over the same
    // `<img>`, which starts a second `awaitFrameLayout` while the first is still outstanding — and
    // the first one still resolves, because `destroy()` only takes the canvas out of the document
    // and the detached image goes on loading. Both would then be current, `buildSelections` has no
    // "already built" guard, and the stored turn would be applied twice with `rotate` reporting
    // one of them.
    pictureGeneration += 1;
    frameLaidOut = false;
    rotate.value = 0;
    flip.value = false;
    cropper = new Cropper(image);
    // The library moves the picture on its own too — a wheel over the stage, a pinch — and those
    // need the same bracket the toolbar has; it also moves the selection itself, which the
    // open variant has to follow. See `onPictureTransform` and `onActionEnd`.
    trackCropper();
    // Asked here and not later: `$ready` has to be asked while the library's own picture is
    // still loading, which it is for exactly as long as this call stack (see
    // `awaitFrameLayout`).
    void awaitFrameLayout();
    // The checkerboard behind the image is what keeps one with alpha visible against the
    // dark stage. The library's default template sets it; asking again means a change of
    // template cannot take it away.
    const canvas = cropper.getCropperCanvas();
    if (canvas) {
        canvas.background = true;
    }
    // No wheel and no pinch zoom when the zoom buttons are left out. The library reads this
    // before it scales the picture for a gesture; `movePicture` lifts it for the dialog's own.
    const picture = cropper.getCropperImage();
    if (picture && !props.zoomable) {
        picture.scalable = false;
    }
    // A rectangle describes an axis-aligned frame, so with `output="rect"` no gesture may turn
    // the picture off its axes: the library then reads a two-finger pinch as a scale alone (or as
    // nothing when the picture is not scalable either). The quarter turns are the dialog's own
    // and go through `movePicture`, which lifts the flag for them.
    if (picture && props.output === 'rect') {
        picture.rotatable = false;
    }
    const selection = cropper.getCropperSelection();
    if (!selection) {
        return;
    }
    if (ratioInForce.value !== undefined) {
        selection.aspectRatio = ratioInForce.value;
    }
    selection.movable = true;
    selection.resizable = true;
    selection.initialCoverage = 0.85;
}

// ---------------------------------------------------------------------------------------------
// The crop variants: one rectangle per variant, one cropper, one loaded image.
// ---------------------------------------------------------------------------------------------

/** The source's own size in pixels, which is 0 until it has loaded. */
const natural = ref({ width: 0, height: 0 });
/** One per variant, keyed by `CropVariant.name`. */
const selections = ref<Record<string, CropSelection>>({});
const openName = ref('');
/** The image's turn and mirror, shared by the whole set. */
/** "Use as is"'s hint while the picture is turned or mirrored: a line under the footer's buttons. */
const ORIGINAL_HINT_SHOWN = 'text-muted-foreground order-last basis-full text-end text-xs';
const rotate = ref<Quarter>(0);
const flip = ref(false);
/** The crop stage, named so that the strip's tiles can say which panel they switch. */
const stageId = useId();

const hasVariants = computed(() => (props.variants?.length ?? 0) > 0);

/**
 * The variants by name. A duplicate name is the later variant, in the first one's place: a `Map`
 * built from the list keeps the position of the first entry and the value of the last, which is
 * also what keying the selections by name does anyway.
 */
const variantList = computed<CropVariant[]>(() => [
    ...new Map((props.variants ?? []).map((variant) => [variant.name, variant])).values(),
]);

const quarterTurn = computed(() => rotate.value === 90 || rotate.value === 270);

/** Width / height of the frame as displayed, which a quarter turn inverts; 0 before the load. */
const frameAspect = computed(() => {
    const { width, height } = natural.value;
    if (!(width > 0) || !(height > 0)) {
        return 0;
    }
    return quarterTurn.value ? height / width : width / height;
});

const openIndex = computed(() => {
    const at = variantList.value.findIndex((variant) => variant.name === openName.value);
    return at === -1 ? 0 : at;
});

const openVariant = computed(() => variantList.value[openIndex.value]);

/**
 * The name to tell the strip, which is the name of the variant this dialog treats as open rather
 * than `openName` itself. The two differ only where `openName` names nothing in the list, and
 * then `openIndex` falls back to the first variant while the raw name would mark no tile: no
 * `aria-selected`, no `tabindex="0"`, a tablist nothing can reach. `buildSelections` and
 * `syncVariantList` both normalise `openName`, so the divergence is unreachable -- stating the
 * open variant's own name is simply shorter than the argument for why it cannot happen.
 */
const openTabName = computed(() => openVariant.value?.name ?? '');

/**
 * The other end of the tab relationship, minted here like the stage's own id: the tiles carry
 * these and the panel names the open one as its label, so both halves agree by construction
 * rather than each side building a name the other has to guess. Positional, because a variant's
 * name is consumer data and may hold anything.
 */
const tabIds = computed(() => variantList.value.map((_, at) => `${stageId}-tab-${at}`));
const openTabId = computed(() => tabIds.value[openIndex.value]);

const openSelection = computed(() =>
    openVariant.value ? selections.value[openVariant.value.name] : undefined,
);

/**
 * Everything the strip and the ratio row need is in place: the frame has a size and every
 * variant has a rectangle. The strip draws a tile with no frame for a variant it has no entry
 * for, and this is what keeps that branch unreachable in real use.
 */
const variantsReady = computed(
    () =>
        hasVariants.value &&
        frameAspect.value > 0 &&
        variantList.value.every((variant) => !!selections.value[variant.name]),
);

/**
 * The footer's two lines. `auto` is what says a variant has never been framed, so the count and
 * the list are the two halves of the same question and each is counted from the list itself
 * rather than one being derived from the other: a variant with no selection at all — which
 * `variantsReady` rules out — would then be reported as neither set nor pending, instead of
 * padding whichever figure was taken as the remainder.
 */
const pendingVariants = computed(() =>
    variantList.value.filter((variant) => selections.value[variant.name]?.auto === true),
);

const setVariantCount = computed(
    () =>
        variantList.value.filter((variant) => selections.value[variant.name]?.auto === false)
            .length,
);

const variantsStatus = computed(() =>
    formatLabel(text.value.variantsStatus, {
        set: setVariantCount.value,
        total: variantList.value.length,
    }),
);

const variantsPending = computed(() =>
    formatLabel(text.value.variantsPending, {
        names: pendingVariants.value.map((variant) => variant.label).join(', '),
    }),
);

/** `cropApplyAll` only for a set: `formatLabel` has no plural, so one variant is not asked. */
const applyText = computed(() =>
    variantsReady.value && variantList.value.length > 1
        ? formatLabel(text.value.applyAll, { count: variantList.value.length })
        : text.value.apply,
);

/** A variant with no allowed ratios is free, and so is a selection naming a ratio it lost. */
function ratioValue(variant: CropVariant | undefined, name: string): number | null {
    return variant?.ratios.find((ratio) => ratio.name === name)?.value ?? null;
}

interface PixelBox {
    x: number;
    y: number;
    width: number;
    height: number;
}

/**
 * The displayed frame in the pixels the cropper measures its selection in, which are its
 * canvas's. The size is the natural size times the transform's scale rather than the element's
 * measured width: it is exact for every quarter turn, and it is the quantity `exportSize` already
 * derives from the same matrix, so the two cannot drift apart. The corner is measured, because
 * only the document knows where the canvas put the picture.
 *
 * Null before the image has loaded: there is no size then, and a conversion that divided by it
 * would hand every variant a rectangle of NaN.
 */
function frameBox(): PixelBox | null {
    const image = cropper?.getCropperImage();
    if (!image) {
        return null;
    }
    const [a = 1, b = 0] = image.$getTransform() ?? [];
    const scale = Math.hypot(a, b) || 1;
    const width = (quarterTurn.value ? natural.value.height : natural.value.width) * scale;
    const height = (quarterTurn.value ? natural.value.width : natural.value.height) * scale;
    if (!(width > 0) || !(height > 0)) {
        return null;
    }
    const picture = image.getBoundingClientRect();
    const canvas = cropper?.getCropperCanvas()?.getBoundingClientRect();
    return {
        x: picture.left - (canvas?.left ?? 0),
        y: picture.top - (canvas?.top ?? 0),
        width,
        height,
    };
}

// The two directions of one conversion, side by side, so they cannot drift apart.

function toPixels(rect: CropRect, frame: PixelBox): PixelBox {
    return {
        x: frame.x + rect.x * frame.width,
        y: frame.y + rect.y * frame.height,
        width: rect.width * frame.width,
        height: rect.height * frame.height,
    };
}

function toRect(box: PixelBox, frame: PixelBox): CropRect {
    // Clamped on the way in as well as on the way out: cropperjs lets a box be dragged onto the
    // stage beside the picture, and a fraction outside 0..1 means nothing when it is applied again.
    return clampRect({
        x: (box.x - frame.x) / frame.width,
        y: (box.y - frame.y) / frame.height,
        width: box.width / frame.width,
        height: box.height / frame.height,
    });
}

/**
 * The box the dialog itself last laid on the cropper, re-read from the element so that the
 * library's own rounding and clamping are part of it. A box that still equals this one is not
 * something a person moved, so reading it back would be the dialog overwriting a stored
 * rectangle with its own arithmetic — on a zoom, that would silently re-frame the variant.
 */
let written: PixelBox | null = null;
/** Well under the whole pixel cropperjs rounds its own box to. */
const BOX_EPSILON = 0.01;

function sameBox(one: PixelBox, other: PixelBox): boolean {
    return (['x', 'y', 'width', 'height'] as const).every(
        (edge) => Math.abs(one[edge] - other[edge]) < BOX_EPSILON,
    );
}

function selectionBox(element: { x: number; y: number; width: number; height: number }): PixelBox {
    return { x: element.x, y: element.y, width: element.width, height: element.height };
}

/**
 * Lays one variant's rectangle, and the ratio it is held to, on the cropper, and says what the
 * element then reads as — null when there is nothing to lay it on. The export walks the whole
 * set through here, which is why it is not the open variant's own function.
 */
function writeSelection(variant: CropVariant, selection: CropSelection): PixelBox | null {
    const element = cropper?.getCropperSelection();
    const frame = frameBox();
    if (!element || !frame) {
        return null;
    }
    // The library reads any aspect ratio that is not a positive number as none at all, which is
    // what a free variant wants.
    element.aspectRatio = ratioValue(variant, selection.ratio) ?? NaN;
    const box = toPixels(selection.rect, frame);
    element.$change(box.x, box.y, box.width, box.height);
    return selectionBox(element);
}

/** Lays the open variant's rectangle on the cropper, and remembers the box that was laid. */
function writeOpenSelection(): void {
    written = null;
    const variant = openVariant.value;
    const selection = openSelection.value;
    if (!variant || !selection) {
        return;
    }
    written = writeSelection(variant, selection);
}

/** Reads the cropper's box back into the open variant, if a person has moved it. */
function readOpenSelection(): void {
    const element = cropper?.getCropperSelection();
    const frame = frameBox();
    const variant = openVariant.value;
    const selection = openSelection.value;
    if (!element || !frame || !variant || !selection || !written) {
        return;
    }
    const box = selectionBox(element);
    if (sameBox(box, written)) {
        return;
    }
    // A rectangle somebody moved is no longer a computed one.
    selections.value = {
        ...selections.value,
        [variant.name]: { ...selection, rect: toRect(box, frame), auto: false },
    };
    written = box;
}

/** Applies a change to every variant's rectangle, the ones nobody has opened included. */
function mapSelections(
    change: (selection: CropSelection, variant: CropVariant) => CropSelection,
): void {
    const next: Record<string, CropSelection> = {};
    for (const variant of variantList.value) {
        const selection = selections.value[variant.name];
        if (selection) {
            next[variant.name] = change(selection, variant);
        }
    }
    selections.value = next;
}

/**
 * One warning per list, not one per restore: the same array is not news twice, and a variant set
 * is read again on every reopen and on every new source. The guard is on the array's identity,
 * not on its contents, so a caller who writes `:variants="[...]"` inline hands over a new array
 * on every render and will be told again each time the list is read — which is the right side to
 * err on, since the second warning says the same true thing about the same mistake.
 */
let warnedFor: CropVariant[] | undefined;

function warnAboutDuplicateNames(): void {
    if (process.env.NODE_ENV === 'production' || warnedFor === props.variants) {
        return;
    }
    warnedFor = props.variants;
    const names = (props.variants ?? []).map((variant) => variant.name);
    const duplicates = [...new Set(names.filter((name, at) => names.indexOf(name) !== at))];
    if (duplicates.length === 0) {
        return;
    }
    console.warn(
        `Warning: \`ImageCropDialog\` was given more than one crop variant named ${duplicates
            .map((name) => `\`${name}\``)
            .join(', ')}.\n\n` +
            'A variant name keys its crop, so the last variant of each name is the one that is used.',
    );
}

/**
 * The restore, run once the picture has loaded AND the cropper has laid it out, so that the frame
 * it converts against is the frame the rectangles are laid on (see `awaitFrameLayout`).
 *
 * It is not only the rectangles: the stored `rotate` and `flip` describe the frame those
 * rectangles were drawn against, so the image is turned and mirrored back first, through the
 * same calls the toolbar makes, and the rectangles are laid on it afterwards. They are the
 * image's and identical across one set, so they are taken from the first variant that carries a
 * selection, every later variant's copy is ignored, and the set is normalised onto them.
 */
function buildSelections(): void {
    if (!hasVariants.value || frameAspect.value <= 0) {
        return;
    }
    warnAboutDuplicateNames();
    const carried = variantList.value.find((variant) => variant.selection)?.selection;
    const turn = asQuarter(carried?.rotate);
    const mirrored = carried?.flip === true;
    rotate.value = turn;
    flip.value = mirrored;
    // The picture has not been turned yet, so `layOnOrientation` is exactly what this needs.
    movePicture((image) => {
        layOnOrientation(image, turn, mirrored);
    });
    const next: Record<string, CropSelection> = {};
    for (const variant of variantList.value) {
        next[variant.name] = {
            ...resolveSelection(variant, frameAspect.value),
            rotate: turn,
            flip: mirrored,
        };
    }
    selections.value = next;
    openName.value = variantList.value[0]?.name ?? '';
    writeOpenSelection();
}

/**
 * A new list while the dialog is open: every variant keeps the rectangle it has, a variant
 * that is new gets its own, a name that is gone is dropped, and an open variant that is gone
 * falls back to the first of the new list rather than to an index past its end. The image's
 * transform is not touched, because turning it back a second time would compound the turn.
 *
 * A STORED `selection` THAT ARRIVES LATER IS NOT READ. "Keeps the rectangle it has" is about the
 * name, not the object: a variant whose name is already known keeps the selection this dialog
 * built, so a consumer who opens with the shapes and then replaces `variants` with the same
 * shapes now carrying stored rectangles -- the shape of an asynchronous load -- gets no restore
 * and no warning. Only a name that is new reads its `selection`, and even then the stored
 * `rotate` and `flip` give way to the picture's current turn, because the picture is shared and
 * turning it under an open dialog would compound the turn above. Taking a late selection would
 * mean deciding which wins once the person has already dragged, so the restore stays at the one
 * point where that question cannot arise: the open.
 */
function syncVariantList(): void {
    if (!hasVariants.value || frameAspect.value <= 0) {
        selections.value = {};
        return;
    }
    warnAboutDuplicateNames();
    readOpenSelection();
    const next: Record<string, CropSelection> = {};
    for (const variant of variantList.value) {
        next[variant.name] =
            selections.value[variant.name] ??
            ({
                ...resolveSelection(variant, frameAspect.value),
                rotate: rotate.value,
                flip: flip.value,
            } satisfies CropSelection);
    }
    selections.value = next;
    if (!next[openName.value]) {
        openName.value = variantList.value[0]?.name ?? '';
    }
    writeOpenSelection();
}

/**
 * Which cropper the stage is on — the picture's identity and the cropper's both, since a rebuild
 * over the same picture leaves the old one's wait outstanding just as a new source does. The
 * restore waits, so it can return to a dialog that has since been given another source, been
 * closed, or had its cropper rebuilt under it: it carries the generation it was started for, and
 * one that is no longer current writes nothing.
 */
let pictureGeneration = 0;
/** Whether the cropper has laid the current picture out; see `awaitFrameLayout`. */
let frameLaidOut = false;

function resetVariantState(): void {
    guard.release();
    pictureGeneration += 1;
    frameLaidOut = false;
    natural.value = { width: 0, height: 0 };
    selections.value = {};
    openName.value = '';
    rotate.value = 0;
    flip.value = false;
    written = null;
}

/**
 * THE RESTORE WAITS FOR TWO THINGS and runs on whichever arrives second: the `<img>`'s own `load`,
 * which is the only thing that knows the natural size, and the cropper having laid the picture
 * out, which is what gives the frame its size on screen.
 *
 * Waiting for the second one is the whole point. A rectangle is fractions of the DISPLAYED frame,
 * so converting one needs the frame the rectangle will then be laid on — and the `<img>`'s `load`
 * is not where that is true. cropperjs mounts a second image with the same source inside its
 * canvas and sizes and centres the picture when THAT one is handled; for a source that is already
 * in hand (a `data:` URI) ours wins the race, so `frameBox` still measured the natural size at
 * scale 1 and the first variant's rectangle was converted against it and then laid on a frame
 * about to be fitted: the right shape in the wrong place, on the first thing a person looks at.
 * An object URL loses the race the other way, which is why this never showed through
 * `ImageUpload`, and not because it is rare.
 */
function restoreWhenLoadedAndLaidOut(): void {
    if (!frameLaidOut || !(natural.value.width > 0) || !(natural.value.height > 0)) {
        return;
    }
    buildSelections();
}

/**
 * `cropper-image`'s `$ready` resolves after the library's own `load` handler has run, which is
 * the call that sizes and centres the picture — BUT ONLY IF IT IS ASKED WHILE THAT PICTURE IS
 * STILL LOADING. Measured, not assumed: asked from the stage image's `load` handler it answers at
 * once and with the picture still at scale 1, because `complete` on the library's image turns
 * true before the `load` event that lays it out is dispatched, and `$ready` resolves straight
 * away for an image that is already complete. Asked from `mountCropper` instead, the library's
 * image has had no chance to finish, so `$ready` takes its other path: it waits for that image's
 * `load`, behind the library's own handler for the same event, and then defers a turn on top.
 *
 * Nothing of the set is on the stage while this is outstanding: `variantsReady` stays false until
 * `buildSelections` has run, so the strip, the ratio row and the footer's line are no more
 * present during the wait than they were before the load, and the transform buttons keep the
 * guard they already had.
 */
async function awaitFrameLayout(): Promise<void> {
    const generation = pictureGeneration;
    try {
        await cropper?.getCropperImage()?.$ready();
    } catch {
        // `$ready` rejects for a source the library's own image cannot load. The stage image
        // reports that in its own right through `error`, and there is no frame either way.
        return;
    }
    if (generation !== pictureGeneration) {
        return;
    }
    frameLaidOut = true;
    restoreWhenLoadedAndLaidOut();
}

/** The natural size, and with it every rectangle, only exists once the picture has loaded. */
function onImageLoad(): void {
    loadFailed.value = false;
    natural.value = {
        width: imgRef.value?.naturalWidth ?? 0,
        height: imgRef.value?.naturalHeight ?? 0,
    };
    restoreWhenLoadedAndLaidOut();
}

function pickVariant(name: string): void {
    if (name === openName.value) {
        return;
    }
    readOpenSelection();
    openName.value = name;
    writeOpenSelection();
}

function pickRatio(name: string): void {
    const variant = openVariant.value;
    if (!variant || openSelection.value?.ratio === name) {
        return;
    }
    readOpenSelection();
    const selection = openSelection.value;
    if (!selection) {
        return;
    }
    selections.value = {
        ...selections.value,
        [variant.name]: {
            ...selection,
            ratio: name,
            // The box keeps its centre and its height; the width follows the new ratio.
            rect: fitRectToRatio(selection.rect, ratioValue(variant, name), frameAspect.value),
            auto: false,
        },
    };
    writeOpenSelection();
}

watch(() => props.variants, syncVariantList);

// The image lives inside the dialog's content, which is teleported and only appears a tick
// after `open` turns true, so the cropper is built when the element itself shows up (and
// again for a new `src`), not at a fixed delay after the prop. `flush: 'post'` makes the
// `src` attribute current by the time the library reads it.
watch(
    () => [props.open, props.src, imgRef.value] as const,
    ([open, src, image]) => {
        if (open && src && image) {
            // A source or an element that is new reports for itself (`load` or `error`), so
            // the failure is cleared here and nowhere else. `mountCropper` must not clear it:
            // Reset rebuilds the cropper over the same `<img>`, which does not load again, so
            // no second `error` would ever put the flag back and Apply would export a broken
            // picture as the crop.
            loadFailed.value = false;
            // A picture that is new, or gone, takes the frame and the rectangles with it: they
            // describe the previous one, and the window before the new `load` would otherwise be
            // a strip of the old picture's boxes over the new picture's source.
            resetVariantState();
            mountCropper(image);
        } else {
            destroyCropper();
            resetVariantState();
        }
    },
    { immediate: true, flush: 'post' },
);

watch(
    () => ratioInForce.value,
    (ratio) => {
        // With variants the ratio in force is the open variant's, so this prop is the
        // single-crop caller's alone: a later change of it must not pull the cropper away from
        // the ratio the rectangle on screen was fitted to.
        if (ratio === undefined || hasVariants.value) {
            return;
        }
        const selection = cropper?.getCropperSelection();
        if (selection) {
            selection.aspectRatio = ratio;
        }
    },
);

onBeforeUnmount(destroyCropper);

/** A transform of the dialog's own, marked as one. */
function movePicture(move: (image: CropperImage) => void): void {
    const image = cropper?.getCropperImage();
    if (!image) {
        return;
    }
    movingPicture += 1;
    // With `zoomable` false the picture is not scalable, and the library's `$scale` then does
    // nothing: not the wheel's alone but the mirror's too, which is a scale by -1. The dialog's
    // own moves are the ones the person asked for (or a stored turn and mirror being restored),
    // so the flag is lifted for exactly as long as one of them runs.
    // `rotatable` the same way: with `output="rect"` the library's `$rotate` is off, and the
    // dialog's quarter turns and a stored turn are rotations.
    const scalable = image.scalable;
    const rotatable = image.rotatable;
    image.scalable = true;
    image.rotatable = true;
    try {
        move(image);
    } finally {
        image.scalable = scalable;
        image.rotatable = rotatable;
        movingPicture -= 1;
    }
}

/**
 * THE INVARIANT, COMPOSED IN ONE PLACE: the picture's matrix is always `z · S^flip · R_rotate`,
 * and this lays the `S^flip · R_rotate` half of it onto a picture that carries no turn and no
 * mirror of its own — a cropper just built, or a matrix just set to a bare scale.
 *
 * THE MIRROR GOES ON BEFORE THE TURN, because the library post-multiplies: `$scale` and then
 * `$rotate` composes `S·R`, which is the order the spec fixes and the order the strip's CSS
 * paints. The other way round composes `R·S` — for a quarter turn the same picture 180 degrees
 * from the frame the stored rectangles were drawn against, with every ratio still correct, so it
 * looks right until someone checks. The operand is the plain `(-1, 1)` and not `flipHorizontal`'s
 * conjugate, because the picture this is laid on is unturned when the mirror reaches it; neither
 * call touches the matrix's `e`/`f`, so a translation already set survives both.
 */
function layOnOrientation(image: CropperImage, turn: Quarter, mirrored: boolean): void {
    if (mirrored) {
        image.$scale(-1, 1);
    }
    if (turn !== 0) {
        image.$rotate(`${turn}deg`);
    }
}

/** Both of the library's own hands on the crop, taken together and let go together. */
function trackCropper(): void {
    untrackCropper();
    trackedImage = cropper?.getCropperImage() ?? null;
    trackedImage?.addEventListener('transform', onPictureTransform);
    trackedCanvas = cropper?.getCropperCanvas() ?? null;
    trackedCanvas?.addEventListener('actionend', onActionEnd);
}

function untrackCropper(): void {
    trackedImage?.removeEventListener('transform', onPictureTransform);
    trackedImage = null;
    trackedCanvas?.removeEventListener('actionend', onActionEnd);
    trackedCanvas = null;
}

/**
 * THE BOX A PERSON DRAGGED IS THE VARIANT'S RECTANGLE, from the moment the gesture ends. cropperjs
 * moves and resizes its own selection and tells nobody, and nothing here listened: the open
 * variant's tile went on previewing the rectangle from before the drag, went on wearing its dashed
 * edge and its `auto` word, and the footer went on counting it among the ones nobody has framed —
 * all of it correcting itself only when the person clicked something else. The spec ties `auto` to
 * a change of the rectangle, and that is the drag, not the next click.
 *
 * `actionend` is the canvas's own end of gesture (`cropper.js:1035`): once per drag or resize, not
 * once per frame, so the strip is not re-rendered while a pointer is moving. `readOpenSelection`
 * is what carries it, so the `written` guard still decides whether anything moved at all — a box
 * the dialog laid on itself is not read back as somebody's framing, and no read can attribute one
 * variant's rectangle to another.
 */
function onActionEnd(): void {
    if (!variantsReady.value) {
        return;
    }
    readOpenSelection();
}

/**
 * A quarter turn, a mirror and a uniform scale each leave one of the matrix's two diagonals at
 * zero. Anything else turns the picture off the axes, which no rectangle here can describe.
 */
function axisAligned(matrix: number[]): boolean {
    const [a = 0, b = 0, c = 0, d = 0] = matrix;
    const flat = 1e-9;
    return (Math.abs(b) < flat && Math.abs(c) < flat) || (Math.abs(a) < flat && Math.abs(d) < flat);
}

/**
 * THE PICTURE MOVES BY MORE THAN THE TOOLBAR. cropperjs binds a `wheel` listener on its canvas
 * whenever the canvas is not disabled (`cropper.js:746`) and scales the picture by its own
 * `scaleStep` through `ACTION_SCALE` (`:701`, `:1044`); two pointers on the canvas make an
 * `ACTION_TRANSFORM`, which scales AND turns in one matrix. None of that passes through the
 * toolbar, so none of it was bracketed: the selection kept its own place in the canvas while the
 * picture moved under it, and Apply exported the stored rectangle rather than the framing the
 * stage was showing. It is the defect the zoom buttons were already fixed for, left live on the
 * paths the dialog does not own.
 *
 * `$setTransform` offers the new matrix as a cancelable `transform` event BEFORE it applies it
 * (`cropper.js:1922`), so this listener can own the whole change: it refuses the library's own
 * application and performs the very same matrix itself, inside the bracket. The wheel keeps
 * working as a zoom, and the box follows the picture.
 *
 * A MATRIX THAT IS NOT AXIS-ALIGNED LOSES ITS TURN AND KEEPS ITS SCALE, which is not the same as
 * being dropped. Every rectangle here is fractions of an axis-aligned frame, and `frameBox`
 * measures that frame as the natural size times the matrix's scale — exact for a quarter turn,
 * meaningless for the off-axis turn a twisting pinch produces, which `asQuarter` would refuse
 * afterwards anyway. So the turn goes. But the zoom in the same matrix must not go with it:
 * `cropper-canvas` classifies a two-pointer gesture per frame from measured rates and emits
 * `ACTION_SCALE` only for a frame whose rotate-rate is exactly 0 (`cropper.js:987`), so every
 * frame of a gesture made by human fingers is an `ACTION_TRANSFORM` with the turn and the scale
 * baked into one operand (`:1477`) — and dropping those frames whole is a pinch that does not
 * zoom. The uniform scale comes out as `hypot(a, b)` and is performed on its own.
 *
 * It is performed as the picture's OWN orientation at that scale, because `$setTransform` sets
 * the WHOLE matrix rather than composing a delta onto it: a bare `[z, 0, 0, z]` would throw away
 * every quarter turn and the mirror the picture carries. `layOnOrientation` rebuilds them from
 * the pair this component tracks, which is the one invariant — `z · S^flip · R_rotate` — that
 * the toolbar and the restore keep too. So a pinch zooms the picture and a twist does not turn
 * it: the toolbar's quarter turns are the only turns this dialog can describe.
 *
 * A WINDOW RESIZE IS NOT IN THIS CLASS and needs nothing. The library re-centres and re-fits the
 * picture on its own `load` alone (`$handleLoad` calls `$center`, `cropper.js:1399`); nothing in
 * it listens for a resize except the shade's own render, and both the picture's offset and the
 * selection's box are canvas pixels. A canvas that changes size therefore moves neither of them,
 * and no fraction changes meaning.
 */
function onPictureTransform(event: Event): void {
    if (movingPicture > 0 || !variantsReady.value) {
        return;
    }
    const matrix = (event as CustomEvent<{ matrix?: number[] }>).detail?.matrix;
    event.preventDefault();
    if (!matrix) {
        return;
    }
    const offAxis = !axisAligned(matrix);
    readOpenSelection();
    movePicture((image) => {
        if (!offAxis) {
            image.$setTransform(matrix);
            return;
        }
        // The scale and the offset the library wanted, under the turn and the mirror the picture
        // already has rather than the one the gesture asked for. Every matrix the library offers
        // is a similarity — a turn and a uniform scale — so `hypot(a, b)` is its scale and is
        // positive: an all-zero matrix would have read as axis-aligned and never arrive here.
        const [a = 1, b = 0, , , x = 0, y = 0] = matrix;
        const z = Math.hypot(a, b);
        image.$setTransform([z, 0, 0, z, x, y]);
        layOnOrientation(image, rotate.value, flip.value);
    });
    writeOpenSelection();
}

/**
 * Zoom is view-only: it changes no rectangle. The box on screen is another matter — cropperjs
 * renders a selection at its own place inside the canvas and only its viewer follows the image's
 * transform — so the picture would scale under a stationary box and frame something other than
 * the rectangle that is stored, which Apply would then export. The box is therefore read back
 * before the picture moves and laid on the new frame afterwards. Every other way the picture
 * moves is held to the same pair, the dialog's own turns and mirrors and the library's wheel
 * alike; there is no pan, because a drag on the canvas draws a selection rather than moving the
 * picture (the default template's `action="select"`, `cropper.js:3517`).
 */
function zoomBy(factor: number): void {
    if (variantsReady.value) {
        readOpenSelection();
    }
    movePicture((image) => {
        image.$scale(factor, factor);
    });
    if (!variantsReady.value) {
        return;
    }
    writeOpenSelection();
}

function zoomIn(): void {
    zoomBy(ZOOM_STEP);
}

function zoomOut(): void {
    zoomBy(1 / ZOOM_STEP);
}

/**
 * The transform buttons before the picture has loaded. The cropper exists as soon as the element
 * does, so a click lands in that window — and a turn applied there would not be tracked, because
 * there is no frame yet to track it against: `rotate` would say 0 while the picture is at 90, the
 * restore would then add the stored turn on top of it and fit every rectangle of the set against
 * a transposed frame. Zoom needs no such guard: the frame's scale is read from the image's matrix
 * when the rectangles are built, so a zoom before the load is simply part of it.
 */
function transformUntracked(): boolean {
    return hasVariants.value && !variantsReady.value;
}

/**
 * A quarter turn. A box drawn at 16:9 is 16:9 in what the person saw, so after the turn the same
 * fractions read as 9:16 and no longer match their variant: every rectangle is re-fitted to its
 * own ratio around its own centre, against the frame's new aspect. The box is read back before
 * the picture moves, because the fractions it is read as are the old frame's. `auto` is left
 * alone: a turn of the image is not somebody framing a variant.
 */
function rotateBy(quarter: 90 | -90): void {
    if (transformUntracked()) {
        return;
    }
    if (variantsReady.value) {
        readOpenSelection();
    }
    movePicture((image) => {
        image.$rotate(`${quarter}deg`);
    });
    // The turn is the picture's, not the set's, so it is tracked whether or not there are
    // variants — as the mirror is, on the same line of `flipHorizontal`. Both halves of the pair
    // are read back when the picture has to be re-oriented from them (`onPictureTransform`), and
    // an orientation cannot be rebuilt from a mirror nobody wrote down; `flipHorizontal` also
    // reads the turn to know which axis mirrors the frame on screen, and a single-crop caller
    // turns and mirrors the same picture with the same two buttons.
    rotate.value = asQuarter((rotate.value + quarter + 360) % 360);
    if (!variantsReady.value) {
        return;
    }
    mapSelections((selection, variant) => ({
        ...selection,
        rect: fitRectToRatio(
            selection.rect,
            ratioValue(variant, selection.ratio),
            frameAspect.value,
        ),
        rotate: rotate.value,
    }));
    writeOpenSelection();
}

function rotateLeft(): void {
    rotateBy(-90);
}

function rotateRight(): void {
    rotateBy(90);
}

function flipHorizontal(): void {
    if (transformUntracked()) {
        return;
    }
    if (variantsReady.value) {
        readOpenSelection();
    }
    // `$scale` multiplies the image's matrix, it does not set it: -1 on every press mirrors
    // and unmirrors alternately, and `(1, 1)` would be the identity.
    //
    // WHICH AXIS CARRIES THE -1 DEPENDS ON THE TURN, and that is the whole of this branch.
    // cropperjs post-multiplies — `$transform` is
    // `$setTransform(multiplyMatrices(this.$matrix, [a, b, c, d, e, f]))` — so the operand is
    // applied in the picture's own, already turned frame. What `flip` means in the spec, and what
    // the strip paints with `scaleX(-1) rotate(Ndeg)`, is the mirror of the frame AS DISPLAYED:
    // the composite `S·R`, not `R·S`. Reaching `S·R` by post-multiplying onto `R` takes the
    // conjugate `R⁻¹·S_x·R`, which is `(-1, 1)` for 0 and 180 and `(1, -1)` for 90 and 270 — and
    // the same operand both mirrors and unmirrors, since `S_x` is its own inverse. A plain
    // `(-1, 1)` under a quarter turn mirrors the HORIZONTAL screen axis instead: 180 degrees from
    // the stored pair's own meaning and from the tile beside the stage, while `mirrorRect` mirrors
    // x — so every rectangle would land on content nobody framed. It also let the press order
    // decide the picture, which left a stored `{rotate, flip}` determining nothing.
    movePicture((image) => {
        if (quarterTurn.value) {
            image.$scale(1, -1);
        } else {
            image.$scale(-1, 1);
        }
    });
    // Tracked outside the guard, for the reasons `rotateBy` gives about the turn: the pair is the
    // picture's and the two halves of it are tracked the same way.
    flip.value = !flip.value;
    if (!variantsReady.value) {
        return;
    }
    // A mirror loses nothing, so every rectangle is mirrored exactly rather than re-fitted.
    mapSelections((selection) => ({
        ...selection,
        rect: mirrorRect(selection.rect),
        flip: flip.value,
    }));
    writeOpenSelection();
}

function reset(): void {
    if (variantsReady.value) {
        resetOpenVariant();
        return;
    }
    // Simplest reliable reset: tear down and rebuild the cropper from scratch.
    if (imgRef.value) {
        mountCropper(imgRef.value);
    }
}

/**
 * With variants, Reset re-frames the variant that is open and nothing else: the ratio in force
 * stays in force, the other variants keep their rectangles, and the image's turn, mirror and
 * zoom are not touched. Rebuilding the cropper here would reset the transform of the picture the
 * whole set is framed against, which is a destructive act behind a button that does not promise it.
 */
function resetOpenVariant(): void {
    const variant = openVariant.value;
    const selection = openSelection.value;
    if (!variant || !selection) {
        return;
    }
    selections.value = {
        ...selections.value,
        [variant.name]: {
            ...selection,
            rect: centredRect(ratioValue(variant, selection.ratio), frameAspect.value),
            auto: true,
        },
    };
    writeOpenSelection();
}

// --- Use as is. ---

/** The whole picture is a crop only a free ratio allows, and a variant set has its own shapes. */
const offerOriginal = computed(
    () => props.allowOriginal && ratioInForce.value == null && !hasVariants.value,
);
const originalHintId = `${useId()}-original-hint`;

function handleOriginal(): void {
    if (!guard.take()) {
        return;
    }
    if (props.output === 'rect') {
        const { width, height } = natural.value;
        if (!(width > 0) || !(height > 0)) {
            return;
        }
        emit('apply-rect', {
            x: 0,
            y: 0,
            width,
            height,
            naturalWidth: width,
            naturalHeight: height,
            rotate: 0,
            flip: false,
        });
        return;
    }
    emit('apply-original');
}

function handleCancel(): void {
    emit('cancel');
}

// The dialog is controlled and this component says `cancel` for every way out.
function onUpdateOpen(value: boolean): void {
    if (!value) {
        handleCancel();
    }
}

/**
 * The crop's size in pixels of the original image. cropperjs exports at the selection's size
 * on screen unless told otherwise, which turns a scan into a thumbnail. The image's transform
 * maps original pixels to stage pixels; its scale survives rotation and flipping.
 *
 * Only the short edge is passed: cropperjs derives the other from the selection's aspect
 * ratio. Given both, it fits them into that ratio and truncates, so rounding could shrink the
 * short edge of a tiny crop to zero, an empty canvas that exports nothing.
 */
function exportSize(selection: { width: number; height: number }): {
    width?: number;
    height?: number;
} {
    const [a = 1, b = 0] = cropper?.getCropperImage()?.$getTransform() ?? [];
    const toOriginal = 1 / (Math.hypot(a, b) || 1);
    const long = Math.max(selection.width, selection.height) * toOriginal;
    const short = Math.min(selection.width, selection.height) * toOriginal;
    const edge = Math.max(1, Math.round(short * Math.min(1, MAX_EXPORT_EDGE / long)));
    return selection.width >= selection.height ? { height: edge } : { width: edge };
}

/** `cropped.jpg` for the single crop; a variant's crop is named after the variant. */
function fileName(name?: string): string {
    const extension = props.outputType === 'image/jpeg' ? 'jpg' : 'png';
    return `cropped${name === undefined ? '' : `-${name}`}.${extension}`;
}

/**
 * Whatever the cropper frames right now, as a file. This is the export path as it was: the size
 * from `exportSize`, a white ground for a JPEG, and the library's own `toBlob`. A canvas that
 * yields no blob yields no file, rather than an empty one.
 */
async function exportFramed(selection: CropperSelection, name: string): Promise<File | null> {
    const type = props.outputType;
    const canvas = await selection.$toCanvas({
        ...exportSize(selection),
        // JPEG has no transparency: paint what the image does not cover white, not black.
        beforeDraw:
            type === 'image/jpeg'
                ? (context: CanvasRenderingContext2D, target: HTMLCanvasElement) => {
                      context.fillStyle = '#ffffff';
                      context.fillRect(0, 0, target.width, target.height);
                  }
                : undefined,
    });
    return new Promise<File | null>((resolve) => {
        canvas.toBlob(
            (blob) => resolve(blob ? new File([blob], name, { type }) : null),
            type,
            JPEG_QUALITY,
        );
    });
}

/**
 * One file per variant, in the order `variants` was given. There is one cropper, so each
 * variant's rectangle is laid on it in turn and the stage steps through the set while this runs
 * — feedback under the processing state, not something to hide.
 *
 * Two things frame the loop. The box the person may have just dragged is read back first, or
 * Apply straight after a drag would export the stored rectangle instead of the one on screen.
 * And the open variant is laid on the cropper again however the loop ends — in a `finally`,
 * because `$toCanvas` and `toBlob` both reject on a tainted canvas, which is what a remote
 * source without CORS gives every Apply. An unwinding loop that skipped the restore would leave
 * the stage framing another variant's rectangle while the strip says the open one is open, and
 * `written` with it, so the next read-back from any pick, turn, flip, zoom or ratio change would
 * write that other variant's rectangle into the open variant's selection as a chosen one.
 *
 * A failed export is a failed apply: nothing is emitted and the dialog stays open. A set with a
 * hole in it would be stored by the consumer as the authoritative one, and a first variant that
 * failed would quietly promote the second to primary — so the set is not laxer than the single
 * crop it generalises, which treats a blob that never came as no apply at all.
 */
async function exportVariants(element: CropperSelection): Promise<void> {
    readOpenSelection();
    const crops: CropResult[] = [];
    try {
        for (const variant of variantList.value) {
            const selection = selections.value[variant.name];
            // A box that was not laid on would export the previous variant's picture under
            // this variant's name, so a variant without one stops the apply as well.
            if (!selection || !writeSelection(variant, selection)) {
                return;
            }
            const file = await exportFramed(element, fileName(variant.name));
            if (!file) {
                return;
            }
            crops.push({ ...selection, name: variant.name, file });
        }
    } finally {
        writeOpenSelection();
    }
    const [primary] = crops;
    if (primary) {
        // The first variant is the primary one: its file is what a caller who reads only the
        // first argument gets.
        emit('apply', primary.file, crops);
    }
}

/**
 * `output="rect"`: the crop as rectangles in the original's pixels, with no canvas drawn. The box
 * a person may have just dragged is read back first, as the file export does. A picture that has
 * not loaded has no natural size and so no rectangle, and nothing is emitted.
 */
function applyRect(element: CropperSelection): void {
    const size = natural.value;
    if (!(size.width > 0) || !(size.height > 0)) {
        return;
    }
    if (variantsReady.value) {
        readOpenSelection();
        const rects: CropPixelVariant[] = [];
        for (const variant of variantList.value) {
            const selection = selections.value[variant.name];
            if (!selection) {
                return;
            }
            rects.push({
                name: variant.name,
                ratio: selection.ratio,
                auto: selection.auto,
                rect: toPixelRect(selection.rect, selection.rotate, selection.flip, size),
            });
        }
        const [primary] = rects;
        if (primary) {
            emit('apply-rect', primary.rect, rects);
        }
        return;
    }
    const frame = frameBox();
    if (!frame) {
        return;
    }
    // A box can lie on the stage beside the picture, and clamping it to the picture changes its
    // shape; a locked ratio is re-fitted inside the picture, so the rectangle keeps that ratio.
    const rect = fitRectToRatio(
        toRect(selectionBox(element), frame),
        ratioInForce.value ?? null,
        frame.width / frame.height,
    );
    emit('apply-rect', toPixelRect(rect, rotate.value, flip.value, size));
}

async function handleApply(): Promise<void> {
    const element = cropper?.getCropperSelection();
    if (!element) {
        return;
    }
    if (props.output === 'rect') {
        // Nothing renders, so nothing is disabled while it runs: a double press is dropped here.
        if (guard.take()) {
            applyRect(element);
        }
        return;
    }
    isExporting.value = true;
    try {
        if (variantsReady.value) {
            await exportVariants(element);
            return;
        }
        // The single-crop caller, unchanged: one file, one argument. A variant caller lands
        // here too while the picture has not loaded, because there are no rectangles then —
        // which is what the footer's wording follows as well.
        const file = await exportFramed(element, fileName());
        if (file) {
            emit('apply', file);
        }
    } finally {
        isExporting.value = false;
    }
}

// The ghost variant's hover ground is `--muted`, which is the band's own colour here.
const TOOL_CLASS = 'text-muted-foreground hover:bg-background dark:hover:bg-background';
// The plain dialog's discard question is not this family's: `withoutDiscard` keeps
// `confirm-discard` and a `discard` listener off the inner `Dialog`, and every other attribute
// reaches it as it did when it fell through.
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
// The family's own listener is merged ahead of the consumer's attributes, so a consumer's
// listener for the same event runs after the family's own, as it did when it fell through.
const dialogBindings = (): Record<string, unknown> =>
    mergeProps({ 'onUpdate:open': onUpdateOpen }, withoutDiscard(attrs));
</script>

<template>
    <Dialog
        :open="open && !!src"
        :title="heading"
        :close-label="text.close"
        size="xl"
        v-bind="dialogBindings()"
    >
        <template v-if="$slots['close-icon']" #close-icon>
            <slot name="close-icon" />
        </template>

        <!-- The strip stands beside the stage, and the ratio row above it. Both wrappers are
             `contents` without variants, which lays out no box of its own: the stage and the
             toolbar stay adjacent block-level siblings in the dialog body's own flow, which is
             what keeps the stage's rounded top against the toolbar's rounded bottom and adds no
             gap. A caller who passes no variants therefore sees today's layout exactly.

             THE COLUMNS ARE `hasVariants`, NOT `variantsReady`, and the strip's own content is
             what waits for the picture. The stage would otherwise be laid out at the dialog's
             full width while the picture loads, cropperjs would fit and centre the picture to
             THAT width, and the strip appearing a moment later would take its column off the
             stage under a picture already centred in the wider one — the picture resting to one
             side, and the frame a rectangle was converted against no longer the frame it is laid
             on. One width from the first frame is what keeps the two the same. -->
        <div :class="hasVariants ? 'flex items-stretch gap-3' : 'contents'">
            <div :class="hasVariants ? 'flex min-w-0 flex-1 flex-col' : 'contents'">
                <!-- No `ratios.length` here. A variant that allows none is free, and the row
                     says so rather than vanishing: measured at 1024x768, dropping the row took
                     the left column from 568 to 522 and the dialog from 691 to 679, moving the
                     footer 7px up while the stage stood still at 461. A 12px shuffle every time
                     somebody opens that variant, and nothing anywhere saying it is free. -->
                <CropRatioRow
                    v-if="variantsReady && openVariant"
                    :ratios="openVariant.ratios"
                    :current="openSelection?.ratio ?? ''"
                    :labels="{
                        aspectRatio: text.aspectRatio,
                        only: text.ratioOnly,
                        free: text.ratioFree,
                    }"
                    @pick="pickRatio"
                />

                <!-- A definite height, not flex-1: the stage used to grow with the dialog while
                     its content stayed capped at half the viewport, which is what produced a
                     large dark area around a small crop box. The ground is a fixed swatch, see
                     the note above. The tiles name it as the panel they switch. -->
                <div
                    :id="variantsReady ? stageId : undefined"
                    data-testid="crop-stage"
                    :role="variantsReady ? 'tabpanel' : undefined"
                    :aria-labelledby="variantsReady ? openTabId : undefined"
                    class="crop-stage bg-gray-950 relative h-[min(60vh,640px)] shrink-0 overflow-hidden rounded-t-lg p-3"
                >
                    <img
                        ref="imgRef"
                        :src="src ?? undefined"
                        crossorigin="anonymous"
                        alt=""
                        class="mx-auto block max-h-full max-w-full"
                        @load="onImageLoad"
                        @error="loadFailed = true"
                    />
                    <div
                        v-if="loadFailed"
                        data-testid="crop-load-error"
                        role="alert"
                        class="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-inherit p-6 text-center"
                    >
                        <slot name="load-error-icon">
                            <CircleAlertIcon class="size-8 text-white/40" />
                        </slot>
                        <p class="text-sm font-semibold text-white">{{ text.loadError }}</p>
                        <p class="text-xs text-white/60">{{ text.loadErrorHint }}</p>
                    </div>
                </div>

                <div
                    data-testid="crop-toolbar"
                    class="border-border bg-muted flex flex-wrap items-center justify-center gap-1 rounded-b-lg border border-t-0 px-4 py-3"
                >
                    <!-- A group left out takes its buttons with it, and a separator stands only
                         between two groups that are both drawn. -->
                    <Button
                        v-if="zoomable"
                        variant="ghost"
                        size="icon-lg"
                        data-testid="crop-zoom-in"
                        :aria-label="text.zoomIn"
                        :title="text.zoomIn"
                        :class="TOOL_CLASS"
                        @click="zoomIn"
                    >
                        <slot name="zoom-in-icon"><ZoomInIcon class="size-5" /></slot>
                    </Button>
                    <Button
                        v-if="zoomable"
                        variant="ghost"
                        size="icon-lg"
                        data-testid="crop-zoom-out"
                        :aria-label="text.zoomOut"
                        :title="text.zoomOut"
                        :class="TOOL_CLASS"
                        @click="zoomOut"
                    >
                        <slot name="zoom-out-icon"><ZoomOutIcon class="size-5" /></slot>
                    </Button>

                    <span
                        v-if="zoomable && rotatable"
                        role="separator"
                        aria-orientation="vertical"
                        class="bg-border mx-1 h-6 w-px"
                    />

                    <Button
                        v-if="rotatable"
                        variant="ghost"
                        size="icon-lg"
                        data-testid="crop-rotate-left"
                        :aria-label="text.rotateLeft"
                        :title="text.rotateLeft"
                        :class="TOOL_CLASS"
                        @click="rotateLeft"
                    >
                        <slot name="rotate-left-icon"><RotateCcwIcon class="size-5" /></slot>
                    </Button>
                    <Button
                        v-if="rotatable"
                        variant="ghost"
                        size="icon-lg"
                        data-testid="crop-rotate-right"
                        :aria-label="text.rotateRight"
                        :title="text.rotateRight"
                        :class="TOOL_CLASS"
                        @click="rotateRight"
                    >
                        <slot name="rotate-right-icon"><RotateCwIcon class="size-5" /></slot>
                    </Button>

                    <span
                        v-if="flippable && (zoomable || rotatable)"
                        role="separator"
                        aria-orientation="vertical"
                        class="bg-border mx-1 h-6 w-px"
                    />

                    <Button
                        v-if="flippable"
                        variant="ghost"
                        size="icon-lg"
                        data-testid="crop-flip"
                        :aria-label="text.flip"
                        :title="text.flip"
                        :class="TOOL_CLASS"
                        @click="flipHorizontal"
                    >
                        <slot name="flip-icon"><FlipHorizontalIcon class="size-5" /></slot>
                    </Button>

                    <span
                        v-if="zoomable || rotatable || flippable"
                        role="separator"
                        aria-orientation="vertical"
                        class="bg-border mx-1 h-6 w-px"
                    />

                    <Button
                        variant="ghost"
                        size="icon-lg"
                        data-testid="crop-reset"
                        :aria-label="text.reset"
                        :title="text.reset"
                        :class="TOOL_CLASS"
                        @click="reset"
                    >
                        <slot name="reset-icon"><Undo2Icon class="size-5" /></slot>
                    </Button>
                </div>
            </div>

            <!-- The column owns the width, so it is reserved whether or not the strip is in it
                 yet; the strip fills it. -->
            <div v-if="hasVariants" data-testid="crop-variant-column" class="w-56 shrink-0">
                <CropVariantStrip
                    v-if="variantsReady && src"
                    :src="src"
                    :variants="variantList"
                    :selections="selections"
                    :current="openTabName"
                    :frame-aspect="frameAspect"
                    :rotate="rotate"
                    :flip="flip"
                    :aria-controls="stageId"
                    :tab-ids="tabIds"
                    :labels="{ variants: text.variants, auto: text.auto }"
                    @pick="pickVariant"
                />
            </div>
        </div>

        <template #footer>
            <!-- The status stands left of the buttons through `mr-auto` in the footer's own
                 flex row, so it needs no wrapper and a narrow dialog still wraps it onto its
                 own line. Two spans rather than two paragraphs: one line, two statements.
                 Their separator is an INTERPOLATED space and not the newline above it: Vue's
                 condense mode drops a whitespace-only text node that holds a newline
                 altogether, so the two statements rendered as one word ("...setNot set: ...").
                 An interpolation is not whitespace to that pass, so it survives. The suite
                 reads the paragraph's own text, which is the only place that join is visible. -->
            <p
                v-if="variantsReady"
                data-testid="crop-variants-line"
                class="text-muted-foreground mr-auto text-xs"
            >
                <span data-testid="crop-variants-status">{{ variantsStatus }}</span>
                <template v-if="pendingVariants.length > 0">
                    {{ ' ' }}
                    <span data-testid="crop-variants-pending">{{ variantsPending }}</span>
                </template>
            </p>

            <Button variant="outline" data-testid="crop-cancel" @click="handleCancel">
                {{ text.cancel }}
            </Button>
            <template v-if="offerOriginal">
                <!-- The hint is said to every reader, and shown while the picture is turned or
                     mirrored, the one case where Use as is drops something the stage shows: a
                     muted line of its own under the buttons. -->
                <span
                    :id="originalHintId"
                    :class="rotate !== 0 || flip ? ORIGINAL_HINT_SHOWN : 'sr-only'"
                    >{{ text.useOriginalHint }}</span
                >
                <Button
                    type="button"
                    variant="outline"
                    data-testid="crop-original"
                    :aria-describedby="originalHintId"
                    :disabled="isExporting || loadFailed || rectPending"
                    @click="handleOriginal"
                >
                    {{ text.useOriginal }}
                </Button>
            </template>
            <Button
                data-testid="crop-apply"
                :disabled="isExporting || loadFailed || rectPending"
                @click="handleApply"
            >
                {{ isExporting ? text.processing : applyText }}
            </Button>
        </template>
    </Dialog>
</template>

<style scoped>
/*
 * cropperjs hides the original <img> (display:none) and inserts its own <cropper-canvas>
 * as a sibling, so sizing the <img> has no effect on the crop area — the canvas is what
 * has to fill the stage. Without this the canvas keeps its intrinsic size and the crop
 * box ends up tiny inside a large dark stage.
 */
.crop-stage :deep(cropper-canvas) {
    display: block;
    width: 100%;
    height: 100%;
}
</style>
