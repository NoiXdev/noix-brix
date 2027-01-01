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
import Cropper, { type CropperCanvas, type CropperImage, type CropperSelection } from 'cropperjs';
import {
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    useSyncExternalStore,
    type ReactNode,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { createConfirmGuard } from '../../lib/confirmGuard';
import { nodeOr } from '../../lib/slotContent';
import { Button } from '../button';
import { Dialog } from '../dialog';
import type { DialogProps } from '../dialog/Dialog';
import {
    CircleAlertIcon,
    FlipHorizontalIcon,
    RotateCcwIcon,
    RotateCwIcon,
    Undo2Icon,
    ZoomInIcon,
    ZoomOutIcon,
} from '../icon';
import { CropRatioRow } from './CropRatioRow';
import { CropVariantStrip } from './CropVariantStrip';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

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

type OutputType = 'image/jpeg' | 'image/png';

export type ImageCropDialogProps = Omit<
    DialogProps,
    // A composing family reads the provided portal target only (`PortalTargetProvider`).
    | 'portalTarget'
    | 'open'
    | 'defaultOpen'
    | 'onOpenChange'
    | 'title'
    | 'footer'
    | 'children'
    | 'closeIcon'
    | 'closeLabel'
    | 'size'
    | 'description'
    | 'persistent'
    | 'hideClose'
    | 'edge'
    // The phone forms are the plain dialog's; this one draws as it always has.
    | 'fullscreenBelow'
    | 'sheet'
    | 'sheetHandle'
    | 'initialFocus'
    // The discard question is the plain dialog's; this one is answered with its own buttons.
    | 'confirmDiscard'
    | 'onDiscard'
    | 'deferPointerDownOutside'
> & {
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
    outputType?: OutputType;
    /** `file` is the first variant's; `crops` is absent for a caller who passes no variants. */
    onApply?: (file: File, crops?: CropResult[]) => void;
    /**
     * What Apply hands back: `'file'` calls `onApply` with the cropped file; `'rect'` renders
     * nothing and calls `onApplyRect` with the crop in the original's pixels.
     */
    output?: 'file' | 'rect';
    /**
     * With `output="rect"`, in place of `onApply`: the crop in the original's pixels, the first
     * variant's with variants; `rects` is one per variant, absent without variants.
     */
    onApplyRect?: (rect: CropPixelRect, rects?: CropPixelVariant[]) => void;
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
     * The share of the picture the box opens on, above 0 and up to 1, which is the whole picture:
     * for a logo that reaches the edges of its file. With a locked ratio it is the largest box of
     * that ratio inside that share. Another value gives 0.85. Read when the cropper is built (a new
     * picture, Reset), and not used with `variants`, whose boxes are their own.
     */
    initialCoverage?: number;
    /**
     * Offers "Use as is" in the footer, which finishes with the whole picture uncropped. Drawn
     * only with a free ratio and no variants.
     */
    allowOriginal?: boolean;
    /**
     * With `allowOriginal`, "Use as is": the whole picture, uncropped, so there is nothing to
     * hand over. With `output="rect"` the dialog calls `onApplyRect` with the whole picture instead.
     */
    onApplyOriginal?: () => void;
    /**
     * Every way out without applying: Cancel, the close button, Escape and a press outside. The
     * caller closes the dialog.
     */
    onCancel?: () => void;
    // Node props in place of the Vue family's named slots, ADR 0013.

    /** The close button's glyph, in place of the package's cross. */
    closeIcon?: ReactNode;
    /** The glyph shown when the image fails to load. */
    loadErrorIcon?: ReactNode;
    /** The zoom-in button's glyph. */
    zoomInIcon?: ReactNode;
    /** The zoom-out button's glyph. */
    zoomOutIcon?: ReactNode;
    /** The rotate-left button's glyph. */
    rotateLeftIcon?: ReactNode;
    /** The rotate-right button's glyph. */
    rotateRightIcon?: ReactNode;
    /** The flip button's glyph. */
    flipIcon?: ReactNode;
    /** The reset button's glyph. */
    resetIcon?: ReactNode;
};

// A multiplicative step for the zoom buttons ($scale is cumulative, not absolute).
const ZOOM_STEP = 1.1;
// The long edge of the exported crop. A 300 dpi A4 scan is ~3500 px; 3000 px is still sharp
// in a printed PDF and keeps a JPEG far below an upload limit.
const MAX_EXPORT_EDGE = 3000;
const JPEG_QUALITY = 0.92;
/** Well under the whole pixel cropperjs rounds its own box to. */
const BOX_EPSILON = 0.01;

// The ghost variant's hover ground is `--muted`, which is the band's own colour here.
const TOOL_CLASS = 'text-muted-foreground hover:bg-background dark:hover:bg-background';

interface PixelBox {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** What the dialog draws from, kept outside React so the imperative cropper can read it at once. */
interface CropState {
    /** The source's own size in pixels, which is 0 until it has loaded. */
    natural: { width: number; height: number };
    /** One per variant, keyed by `CropVariant.name`. */
    selections: Record<string, CropSelection>;
    openName: string;
    /** The image's turn and mirror, shared by the whole set. */
    rotate: Quarter;
    flip: boolean;
    // The source can simply fail to load (an expired link, a preview that is not written
    // yet). cropperjs renders its own broken-image placeholder, which reads as "the document is
    // gone" — so say what happened and block Apply instead.
    loadFailed: boolean;
    isExporting: boolean;
}

const INITIAL: CropState = {
    natural: { width: 0, height: 0 },
    selections: {},
    openName: '',
    rotate: 0,
    flip: false,
    loadFailed: false,
    isExporting: false,
};

/** The share of the picture the box opens on: the caller's from above 0 to 1, else 85%. */
function coverageOf(share: number | undefined): number {
    return share !== undefined && share > 0 && share <= 1 ? share : 0.85;
}

/** The props the cropper reads after the render that passed them: kept current by an effect. */
interface SessionProps {
    /** The single-crop ratio as read by `parseAspectRatio`: a number, or undefined for free. */
    aspectRatio?: number;
    variants?: CropVariant[];
    outputType: OutputType;
    onApply?: (file: File, crops?: CropResult[]) => void;
    output?: 'file' | 'rect';
    onApplyRect?: (rect: CropPixelRect, rects?: CropPixelVariant[]) => void;
    zoomable?: boolean;
    initialCoverage?: number;
    onApplyOriginal?: () => void;
    onCancel?: () => void;
}

/**
 * Everything the dialog derives from its state and its variants, in one place for the render and
 * for the cropper's own handlers, so the two cannot read the set differently.
 */
function deriveView(state: CropState, variants: CropVariant[] | undefined) {
    const hasVariants = (variants?.length ?? 0) > 0;
    /**
     * The variants by name. A duplicate name is the later variant, in the first one's place: a
     * `Map` built from the list keeps the position of the first entry and the value of the last,
     * which is also what keying the selections by name does anyway.
     */
    const variantList: CropVariant[] = [
        ...new Map((variants ?? []).map((variant) => [variant.name, variant])).values(),
    ];
    const quarterTurn = state.rotate === 90 || state.rotate === 270;
    /** Width / height of the frame as displayed, which a quarter turn inverts; 0 before the load. */
    const { width, height } = state.natural;
    const frameAspect =
        !(width > 0) || !(height > 0) ? 0 : quarterTurn ? height / width : width / height;
    const at = variantList.findIndex((variant) => variant.name === state.openName);
    const openIndex = at === -1 ? 0 : at;
    const openVariant = variantList[openIndex];
    const openSelection = openVariant ? state.selections[openVariant.name] : undefined;
    /**
     * Everything the strip and the ratio row need is in place: the frame has a size and every
     * variant has a rectangle. The strip draws a tile with no frame for a variant it has no entry
     * for, and this is what keeps that branch unreachable in real use.
     */
    const variantsReady =
        hasVariants &&
        frameAspect > 0 &&
        variantList.every((variant) => !!state.selections[variant.name]);
    return {
        hasVariants,
        variantList,
        quarterTurn,
        frameAspect,
        openIndex,
        openVariant,
        openSelection,
        variantsReady,
    };
}

/** A variant with no allowed ratios is free, and so is a selection naming a ratio it lost. */
function ratioValue(variant: CropVariant | undefined, name: string): number | null {
    return variant?.ratios.find((ratio) => ratio.name === name)?.value ?? null;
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

function sameBox(one: PixelBox, other: PixelBox): boolean {
    return (['x', 'y', 'width', 'height'] as const).every(
        (edge) => Math.abs(one[edge] - other[edge]) < BOX_EPSILON,
    );
}

function selectionBox(element: { x: number; y: number; width: number; height: number }): PixelBox {
    return { x: element.x, y: element.y, width: element.width, height: element.height };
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

/**
 * The cropper and everything that moves with it, outside React: the library is imperative and
 * its handlers (a gesture's end, a transform it offers) read and write the state at once, inside
 * one call, which a React state setter cannot answer until the next render. So the state lives in
 * a small store the component subscribes to, and each function below reads the current value, as
 * the Vue family's refs and computeds do. The functions are that family's, one for one.
 */
function createCropSession() {
    let props: SessionProps = { outputType: 'image/jpeg' };
    /** Drops the second press of a double press on Apply with `output="rect"`. */
    const guard = createConfirmGuard();
    let state: CropState = INITIAL;
    const listeners = new Set<() => void>();

    function set(patch: Partial<CropState>): void {
        state = { ...state, ...patch };
        for (const listener of listeners) listener();
    }

    const view = () => deriveView(state, props.variants);

    let cropper: Cropper | null = null;
    /** The stage's own `<img>`, which Reset rebuilds the cropper over. */
    let image: HTMLImageElement | null = null;
    /**
     * Which run of the open dialog a result belongs to. It moves when the dialog closes, its
     * source changes or it is unmounted, so an export that finishes afterwards reports nothing.
     * Reset does not move it: it rebuilds the cropper of the same run.
     */
    let run = 0;
    /** False once the component is unmounted: nothing is set on it after that. */
    let alive = true;

    /**
     * The picture's own transform, tracked here because the library moves it too; the pair that
     * owns this is `movePicture` and `onPictureTransform`, below.
     *
     * A DEPTH, NOT A FLAG. `$setTransform` fires the library's `transform` event synchronously, so
     * a transform of ours is always inside the handler that refuses it -- the whole reason the
     * bracket exists. Nothing nests two brackets today, and the guard below is what stops it, so no
     * test can reach the case; but a flag would have the inner `finally` clear it while the outer
     * transform was still running, and the library would then be told about our own move as if it
     * were its own, and re-perform it. A counter cannot be wrong that way, and costs two characters.
     */
    let movingPicture = 0;
    /** The listeners sit on the elements, so taking them off again needs the ones they went on. */
    let trackedImage: CropperImage | null = null;
    let trackedCanvas: CropperCanvas | null = null;
    /**
     * The box the dialog itself last laid on the cropper, re-read from the element so that the
     * library's own rounding and clamping are part of it. A box that still equals this one is not
     * something a person moved, so reading it back would be the dialog overwriting a stored
     * rectangle with its own arithmetic — on a zoom, that would silently re-frame the variant.
     */
    let written: PixelBox | null = null;
    /**
     * One warning per list, not one per restore: the same array is not news twice, and a variant
     * set is read again on every reopen and on every new source. The guard is on the array's
     * identity, not on its contents, so a caller who writes `variants={[...]}` inline hands over a
     * new array on every render and will be told again each time the list is read — which is the
     * right side to err on, since the second warning says the same true thing about the same
     * mistake.
     */
    let warnedFor: CropVariant[] | undefined;
    /**
     * Which cropper the stage is on — the picture's identity and the cropper's both, since a
     * rebuild over the same picture leaves the old one's wait outstanding just as a new source
     * does. The restore waits, so it can return to a dialog that has since been given another
     * source, been closed, or had its cropper rebuilt under it: it carries the generation it was
     * started for, and one that is no longer current writes nothing.
     */
    let pictureGeneration = 0;
    /** Whether the cropper has laid the current picture out; see `awaitFrameLayout`. */
    let frameLaidOut = false;

    function destroyCropper(): void {
        untrackCropper();
        cropper?.destroy();
        cropper = null;
    }

    function mountCropper(target: HTMLImageElement): void {
        destroyCropper();
        // A cropper that has just been built has laid nothing out yet, whoever built it — and its
        // picture is unturned and unmirrored, so what was tracked of the previous one is gone.
        //
        // THE GENERATION MOVES WITH THE CROPPER, and not only with the picture
        // (`resetVariantState`). Reset before the restore has run takes the single-crop branch and
        // rebuilds over the same `<img>`, which starts a second `awaitFrameLayout` while the first
        // is still outstanding — and the first one still resolves, because `destroy()` only takes
        // the canvas out of the document and the detached image goes on loading. Both would then
        // be current, `buildSelections` has no "already built" guard, and the stored turn would be
        // applied twice with `rotate` reporting one of them.
        pictureGeneration += 1;
        frameLaidOut = false;
        set({ rotate: 0, flip: false });
        cropper = new Cropper(target);
        // The library moves the picture on its own too — a wheel over the stage, a pinch — and
        // those need the same bracket the toolbar has; it also moves the selection itself, which
        // the open variant has to follow. See `onPictureTransform` and `onActionEnd`.
        trackCropper();
        // Asked here and not later: `$ready` has to be asked while the library's own picture is
        // still loading, which it is for exactly as long as this call stack (see
        // `awaitFrameLayout`).
        void awaitFrameLayout();
        const canvas = cropper.getCropperCanvas();
        if (canvas) {
            // The checkerboard behind the image is what keeps one with alpha visible against the
            // dark stage. The library's default template sets it; asking again means a change of
            // template cannot take it away.
            canvas.background = true;
            // cropperjs hides the original <img> (display:none) and inserts its own
            // <cropper-canvas> as a sibling, so sizing the <img> has no effect on the crop area —
            // the canvas is what has to fill the stage. Without this the canvas keeps its
            // intrinsic size and the crop box ends up tiny inside a large dark stage. The Vue
            // family says it with a scoped rule; here it is said inline, on every canvas the
            // dialog builds, because a rule in the package stylesheet would ship to every consumer.
            canvas.style.display = 'block';
            canvas.style.width = '100%';
            canvas.style.height = '100%';
        }
        // No wheel and no pinch zoom when the zoom buttons are left out. The library reads this
        // before it scales the picture for a gesture; `movePicture` lifts it for the dialog's own.
        const picture = cropper.getCropperImage();
        if (picture && props.zoomable === false) {
            picture.scalable = false;
        }
        // A rectangle describes an axis-aligned frame, so with `output="rect"` no gesture may
        // turn the picture off its axes: the library then reads a two-finger pinch as a scale
        // alone (or as nothing when the picture is not scalable either). The quarter turns are
        // the dialog's own and go through `movePicture`, which lifts the flag for them.
        if (picture && props.output === 'rect') {
            picture.rotatable = false;
        }
        const selection = cropper.getCropperSelection();
        if (!selection) {
            return;
        }
        if (props.aspectRatio !== undefined) {
            selection.aspectRatio = props.aspectRatio;
        }
        selection.movable = true;
        selection.resizable = true;
        selection.initialCoverage = coverageOf(props.initialCoverage);
    }

    /**
     * The displayed frame in the pixels the cropper measures its selection in, which are its
     * canvas's. The size is the natural size times the transform's scale rather than the element's
     * measured width: it is exact for every quarter turn, and it is the quantity `exportSize`
     * already derives from the same matrix, so the two cannot drift apart. The corner is measured,
     * because only the document knows where the canvas put the picture.
     *
     * Null before the image has loaded: there is no size then, and a conversion that divided by it
     * would hand every variant a rectangle of NaN.
     */
    function frameBox(): PixelBox | null {
        const picture = cropper?.getCropperImage();
        if (!picture) {
            return null;
        }
        const [a = 1, b = 0] = picture.$getTransform() ?? [];
        const scale = Math.hypot(a, b) || 1;
        const quarterTurn = view().quarterTurn;
        const width = (quarterTurn ? state.natural.height : state.natural.width) * scale;
        const height = (quarterTurn ? state.natural.width : state.natural.height) * scale;
        if (!(width > 0) || !(height > 0)) {
            return null;
        }
        const placed = picture.getBoundingClientRect();
        const canvas = cropper?.getCropperCanvas()?.getBoundingClientRect();
        return {
            x: placed.left - (canvas?.left ?? 0),
            y: placed.top - (canvas?.top ?? 0),
            width,
            height,
        };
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
        // The library reads any aspect ratio that is not a positive number as none at all, which
        // is what a free variant wants.
        element.aspectRatio = ratioValue(variant, selection.ratio) ?? NaN;
        const box = toPixels(selection.rect, frame);
        element.$change(box.x, box.y, box.width, box.height);
        return selectionBox(element);
    }

    /** Lays the open variant's rectangle on the cropper, and remembers the box that was laid. */
    function writeOpenSelection(): void {
        written = null;
        const { openVariant, openSelection } = view();
        if (!openVariant || !openSelection) {
            return;
        }
        written = writeSelection(openVariant, openSelection);
    }

    /** Reads the cropper's box back into the open variant, if a person has moved it. */
    function readOpenSelection(): void {
        const element = cropper?.getCropperSelection();
        const frame = frameBox();
        const { openVariant, openSelection } = view();
        if (!element || !frame || !openVariant || !openSelection || !written) {
            return;
        }
        const box = selectionBox(element);
        if (sameBox(box, written)) {
            return;
        }
        // A rectangle somebody moved is no longer a computed one.
        set({
            selections: {
                ...state.selections,
                [openVariant.name]: { ...openSelection, rect: toRect(box, frame), auto: false },
            },
        });
        written = box;
    }

    /** Applies a change to every variant's rectangle, the ones nobody has opened included. */
    function mapSelections(
        change: (selection: CropSelection, variant: CropVariant) => CropSelection,
    ): void {
        const next: Record<string, CropSelection> = {};
        for (const variant of view().variantList) {
            const selection = state.selections[variant.name];
            if (selection) {
                next[variant.name] = change(selection, variant);
            }
        }
        set({ selections: next });
    }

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
     * The restore, run once the picture has loaded AND the cropper has laid it out, so that the
     * frame it converts against is the frame the rectangles are laid on (see `awaitFrameLayout`).
     *
     * It is not only the rectangles: the stored `rotate` and `flip` describe the frame those
     * rectangles were drawn against, so the image is turned and mirrored back first, through the
     * same calls the toolbar makes, and the rectangles are laid on it afterwards. They are the
     * image's and identical across one set, so they are taken from the first variant that carries
     * a selection, every later variant's copy is ignored, and the set is normalised onto them.
     */
    function buildSelections(): void {
        if (!view().hasVariants || view().frameAspect <= 0) {
            return;
        }
        warnAboutDuplicateNames();
        const { variantList } = view();
        const carried = variantList.find((variant) => variant.selection)?.selection;
        const turn = asQuarter(carried?.rotate);
        const mirrored = carried?.flip === true;
        set({ rotate: turn, flip: mirrored });
        // The picture has not been turned yet, so `layOnOrientation` is exactly what this needs.
        movePicture((picture) => {
            layOnOrientation(picture, turn, mirrored);
        });
        const frameAspect = view().frameAspect;
        const next: Record<string, CropSelection> = {};
        for (const variant of variantList) {
            next[variant.name] = {
                ...resolveSelection(variant, frameAspect),
                rotate: turn,
                flip: mirrored,
            };
        }
        set({ selections: next, openName: variantList[0]?.name ?? '' });
        writeOpenSelection();
    }

    /**
     * A new list while the dialog is open: every variant keeps the rectangle it has, a variant
     * that is new gets its own, a name that is gone is dropped, and an open variant that is gone
     * falls back to the first of the new list rather than to an index past its end. The image's
     * transform is not touched, because turning it back a second time would compound the turn.
     *
     * A STORED `selection` THAT ARRIVES LATER IS NOT READ. "Keeps the rectangle it has" is about
     * the name, not the object: a variant whose name is already known keeps the selection this
     * dialog built, so a consumer who opens with the shapes and then replaces `variants` with the
     * same shapes now carrying stored rectangles -- the shape of an asynchronous load -- gets no
     * restore and no warning. Only a name that is new reads its `selection`, and even then the
     * stored `rotate` and `flip` give way to the picture's current turn, because the picture is
     * shared and turning it under an open dialog would compound the turn above. Taking a late
     * selection would mean deciding which wins once the person has already dragged, so the restore
     * stays at the one point where that question cannot arise: the open.
     */
    function syncVariantList(): void {
        if (!view().hasVariants || view().frameAspect <= 0) {
            set({ selections: {} });
            return;
        }
        warnAboutDuplicateNames();
        readOpenSelection();
        const { variantList, frameAspect } = view();
        const next: Record<string, CropSelection> = {};
        for (const variant of variantList) {
            next[variant.name] =
                state.selections[variant.name] ??
                ({
                    ...resolveSelection(variant, frameAspect),
                    rotate: state.rotate,
                    flip: state.flip,
                } satisfies CropSelection);
        }
        set({ selections: next });
        if (!next[state.openName]) {
            set({ openName: variantList[0]?.name ?? '' });
        }
        writeOpenSelection();
    }

    function resetVariantState(): void {
        guard.release();
        pictureGeneration += 1;
        frameLaidOut = false;
        set({
            natural: { width: 0, height: 0 },
            selections: {},
            openName: '',
            rotate: 0,
            flip: false,
        });
        written = null;
    }

    /**
     * THE RESTORE WAITS FOR TWO THINGS and runs on whichever arrives second: the `<img>`'s own
     * `load`, which is the only thing that knows the natural size, and the cropper having laid the
     * picture out, which is what gives the frame its size on screen.
     *
     * Waiting for the second one is the whole point. A rectangle is fractions of the DISPLAYED
     * frame, so converting one needs the frame the rectangle will then be laid on — and the
     * `<img>`'s `load` is not where that is true. cropperjs mounts a second image with the same
     * source inside its canvas and sizes and centres the picture when THAT one is handled; for a
     * source that is already in hand (a `data:` URI) ours wins the race, so `frameBox` still
     * measured the natural size at scale 1 and the first variant's rectangle was converted against
     * it and then laid on a frame about to be fitted: the right shape in the wrong place, on the
     * first thing a person looks at. An object URL loses the race the other way, which is why this
     * never showed through `ImageUpload`, and not because it is rare.
     */
    function restoreWhenLoadedAndLaidOut(): void {
        if (!frameLaidOut || !(state.natural.width > 0) || !(state.natural.height > 0)) {
            return;
        }
        buildSelections();
    }

    /**
     * `cropper-image`'s `$ready` resolves after the library's own `load` handler has run, which is
     * the call that sizes and centres the picture — BUT ONLY IF IT IS ASKED WHILE THAT PICTURE IS
     * STILL LOADING. Measured, not assumed: asked from the stage image's `load` handler it answers
     * at once and with the picture still at scale 1, because `complete` on the library's image
     * turns true before the `load` event that lays it out is dispatched, and `$ready` resolves
     * straight away for an image that is already complete. Asked from `mountCropper` instead, the
     * library's image has had no chance to finish, so `$ready` takes its other path: it waits for
     * that image's `load`, behind the library's own handler for the same event, and then defers a
     * turn on top.
     *
     * Nothing of the set is on the stage while this is outstanding: `variantsReady` stays false
     * until `buildSelections` has run, so the strip, the ratio row and the footer's line are no
     * more present during the wait than they were before the load, and the transform buttons keep
     * the guard they already had.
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

    /** A transform of the dialog's own, marked as one. */
    function movePicture(move: (picture: CropperImage) => void): void {
        const picture = cropper?.getCropperImage();
        if (!picture) {
            return;
        }
        movingPicture += 1;
        // With `zoomable` false the picture is not scalable, and the library's `$scale` then does
        // nothing: not the wheel's alone but the mirror's too, which is a scale by -1. The
        // dialog's own moves are the ones the person asked for (or a stored turn and mirror being
        // restored), so the flag is lifted for exactly as long as one of them runs.
        // `rotatable` the same way: with `output="rect"` the library's `$rotate` is off, and the
        // dialog's quarter turns and a stored turn are rotations.
        const scalable = picture.scalable;
        const rotatable = picture.rotatable;
        picture.scalable = true;
        picture.rotatable = true;
        try {
            move(picture);
        } finally {
            picture.scalable = scalable;
            picture.rotatable = rotatable;
            movingPicture -= 1;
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
     * THE BOX A PERSON DRAGGED IS THE VARIANT'S RECTANGLE, from the moment the gesture ends.
     * cropperjs moves and resizes its own selection and tells nobody, so without this the open
     * variant's tile went on previewing the rectangle from before the drag, went on wearing its
     * dashed edge and its `auto` word, and the footer went on counting it among the ones nobody has
     * framed — all of it correcting itself only when the person clicked something else.
     *
     * `actionend` is the canvas's own end of gesture (`cropper.js:1035`): once per drag or resize,
     * not once per frame, so the strip is not re-rendered while a pointer is moving.
     * `readOpenSelection` is what carries it, so the `written` guard still decides whether anything
     * moved at all — a box the dialog laid on itself is not read back as somebody's framing, and
     * no read can attribute one variant's rectangle to another.
     */
    function onActionEnd(): void {
        if (!view().variantsReady) {
            return;
        }
        readOpenSelection();
    }

    /**
     * THE PICTURE MOVES BY MORE THAN THE TOOLBAR. cropperjs binds a `wheel` listener on its canvas
     * whenever the canvas is not disabled (`cropper.js:746`) and scales the picture by its own
     * `scaleStep` through `ACTION_SCALE` (`:701`, `:1044`); two pointers on the canvas make an
     * `ACTION_TRANSFORM`, which scales AND turns in one matrix. None of that passes through the
     * toolbar, so the selection would keep its own place in the canvas while the picture moved
     * under it, and Apply would export the stored rectangle rather than the framing the stage was
     * showing.
     *
     * `$setTransform` offers the new matrix as a cancelable `transform` event BEFORE it applies it
     * (`cropper.js:1922`), so this listener can own the whole change: it refuses the library's own
     * application and performs the very same matrix itself, inside the bracket. The wheel keeps
     * working as a zoom, and the box follows the picture.
     *
     * A MATRIX THAT IS NOT AXIS-ALIGNED LOSES ITS TURN AND KEEPS ITS SCALE, which is not the same
     * as being dropped. Every rectangle here is fractions of an axis-aligned frame, and `frameBox`
     * measures that frame as the natural size times the matrix's scale — exact for a quarter turn,
     * meaningless for the off-axis turn a twisting pinch produces. So the turn goes. But the zoom
     * in the same matrix must not go with it: `cropper-canvas` classifies a two-pointer gesture per
     * frame from measured rates and emits `ACTION_SCALE` only for a frame whose rotate-rate is
     * exactly 0 (`cropper.js:987`), so every frame of a gesture made by human fingers is an
     * `ACTION_TRANSFORM` with the turn and the scale baked into one operand (`:1477`) — and
     * dropping those frames whole is a pinch that does not zoom. The uniform scale comes out as
     * `hypot(a, b)` and is performed on its own.
     *
     * It is performed as the picture's OWN orientation at that scale, because `$setTransform` sets
     * the WHOLE matrix rather than composing a delta onto it: a bare `[z, 0, 0, z]` would throw
     * away every quarter turn and the mirror the picture carries. `layOnOrientation` rebuilds them
     * from the pair this dialog tracks, which is the one invariant — `z · S^flip · R_rotate` — that
     * the toolbar and the restore keep too.
     *
     * A WINDOW RESIZE IS NOT IN THIS CLASS and needs nothing. The library re-centres and re-fits
     * the picture on its own `load` alone (`$handleLoad` calls `$center`, `cropper.js:1399`); both
     * the picture's offset and the selection's box are canvas pixels, so a canvas that changes size
     * moves neither of them, and no fraction changes meaning.
     */
    function onPictureTransform(event: Event): void {
        if (movingPicture > 0 || !view().variantsReady) {
            return;
        }
        const matrix = (event as CustomEvent<{ matrix?: number[] }>).detail?.matrix;
        event.preventDefault();
        if (!matrix) {
            return;
        }
        const offAxis = !axisAligned(matrix);
        readOpenSelection();
        movePicture((picture) => {
            if (!offAxis) {
                picture.$setTransform(matrix);
                return;
            }
            // The scale and the offset the library wanted, under the turn and the mirror the
            // picture already has rather than the one the gesture asked for. Every matrix the
            // library offers is a similarity — a turn and a uniform scale — so `hypot(a, b)` is
            // its scale and is positive: an all-zero matrix would have read as axis-aligned.
            const [a = 1, b = 0, , , x = 0, y = 0] = matrix;
            const z = Math.hypot(a, b);
            picture.$setTransform([z, 0, 0, z, x, y]);
            layOnOrientation(picture, state.rotate, state.flip);
        });
        writeOpenSelection();
    }

    /**
     * Zoom is view-only: it changes no rectangle. The box on screen is another matter — cropperjs
     * renders a selection at its own place inside the canvas and only its viewer follows the
     * image's transform — so the picture would scale under a stationary box and frame something
     * other than the rectangle that is stored, which Apply would then export. The box is therefore
     * read back before the picture moves and laid on the new frame afterwards. There is no pan,
     * because a drag on the canvas draws a selection rather than moving the picture (the default
     * template's `action="select"`, `cropper.js:3517`).
     */
    function zoomBy(factor: number): void {
        if (view().variantsReady) {
            readOpenSelection();
        }
        movePicture((picture) => {
            picture.$scale(factor, factor);
        });
        if (!view().variantsReady) {
            return;
        }
        writeOpenSelection();
    }

    /**
     * The transform buttons before the picture has loaded. The cropper exists as soon as the
     * element does, so a click lands in that window — and a turn applied there would not be
     * tracked, because there is no frame yet to track it against: `rotate` would say 0 while the
     * picture is at 90, the restore would then add the stored turn on top of it and fit every
     * rectangle of the set against a transposed frame. Zoom needs no such guard: the frame's scale
     * is read from the image's matrix when the rectangles are built, so a zoom before the load is
     * simply part of it.
     */
    function transformUntracked(): boolean {
        return view().hasVariants && !view().variantsReady;
    }

    /**
     * A quarter turn. A box drawn at 16:9 is 16:9 in what the person saw, so after the turn the
     * same fractions read as 9:16 and no longer match their variant: every rectangle is re-fitted
     * to its own ratio around its own centre, against the frame's new aspect. The box is read back
     * before the picture moves, because the fractions it is read as are the old frame's. `auto` is
     * left alone: a turn of the image is not somebody framing a variant.
     */
    function rotateBy(quarter: 90 | -90): void {
        if (transformUntracked()) {
            return;
        }
        if (view().variantsReady) {
            readOpenSelection();
        }
        movePicture((picture) => {
            picture.$rotate(`${quarter}deg`);
        });
        // The turn is the picture's, not the set's, so it is tracked whether or not there are
        // variants — as the mirror is, on the same line of `flipHorizontal`. Both halves of the
        // pair are read back when the picture has to be re-oriented from them
        // (`onPictureTransform`), and an orientation cannot be rebuilt from a mirror nobody wrote
        // down.
        set({ rotate: asQuarter((state.rotate + quarter + 360) % 360) });
        if (!view().variantsReady) {
            return;
        }
        const frameAspect = view().frameAspect;
        mapSelections((selection, variant) => ({
            ...selection,
            rect: fitRectToRatio(selection.rect, ratioValue(variant, selection.ratio), frameAspect),
            rotate: state.rotate,
        }));
        writeOpenSelection();
    }

    function flipHorizontal(): void {
        if (transformUntracked()) {
            return;
        }
        if (view().variantsReady) {
            readOpenSelection();
        }
        // `$scale` multiplies the image's matrix, it does not set it: -1 on every press mirrors
        // and unmirrors alternately, and `(1, 1)` would be the identity.
        //
        // WHICH AXIS CARRIES THE -1 DEPENDS ON THE TURN, and that is the whole of this branch.
        // cropperjs post-multiplies — `$transform` is
        // `$setTransform(multiplyMatrices(this.$matrix, [a, b, c, d, e, f]))` — so the operand is
        // applied in the picture's own, already turned frame. What `flip` means in the spec, and
        // what the strip paints with `scaleX(-1) rotate(Ndeg)`, is the mirror of the frame AS
        // DISPLAYED: the composite `S·R`, not `R·S`. Reaching `S·R` by post-multiplying onto `R`
        // takes the conjugate `R⁻¹·S_x·R`, which is `(-1, 1)` for 0 and 180 and `(1, -1)` for 90
        // and 270 — and the same operand both mirrors and unmirrors, since `S_x` is its own
        // inverse.
        const quarterTurn = view().quarterTurn;
        movePicture((picture) => {
            if (quarterTurn) {
                picture.$scale(1, -1);
            } else {
                picture.$scale(-1, 1);
            }
        });
        // Tracked outside the guard, for the reasons `rotateBy` gives about the turn.
        set({ flip: !state.flip });
        if (!view().variantsReady) {
            return;
        }
        // A mirror loses nothing, so every rectangle is mirrored exactly rather than re-fitted.
        mapSelections((selection) => ({
            ...selection,
            rect: mirrorRect(selection.rect),
            flip: state.flip,
        }));
        writeOpenSelection();
    }

    function reset(): void {
        if (view().variantsReady) {
            resetOpenVariant();
            return;
        }
        // Simplest reliable reset: tear down and rebuild the cropper from scratch.
        if (image) {
            mountCropper(image);
        }
    }

    /**
     * With variants, Reset re-frames the variant that is open and nothing else: the ratio in force
     * stays in force, the other variants keep their rectangles, and the image's turn, mirror and
     * zoom are not touched. Rebuilding the cropper here would reset the transform of the picture
     * the whole set is framed against, which is a destructive act behind a button that does not
     * promise it.
     */
    function resetOpenVariant(): void {
        const { openVariant, openSelection, frameAspect } = view();
        if (!openVariant || !openSelection) {
            return;
        }
        set({
            selections: {
                ...state.selections,
                [openVariant.name]: {
                    ...openSelection,
                    rect: centredRect(ratioValue(openVariant, openSelection.ratio), frameAspect),
                    auto: true,
                },
            },
        });
        writeOpenSelection();
    }

    function pickVariant(name: string): void {
        if (name === state.openName) {
            return;
        }
        readOpenSelection();
        set({ openName: name });
        writeOpenSelection();
    }

    function pickRatio(name: string): void {
        const { openVariant } = view();
        if (!openVariant || view().openSelection?.ratio === name) {
            return;
        }
        readOpenSelection();
        const selection = view().openSelection;
        if (!selection) {
            return;
        }
        set({
            selections: {
                ...state.selections,
                [openVariant.name]: {
                    ...selection,
                    ratio: name,
                    // The box keeps its centre and its height; the width follows the new ratio.
                    rect: fitRectToRatio(
                        selection.rect,
                        ratioValue(openVariant, name),
                        view().frameAspect,
                    ),
                    auto: false,
                },
            },
        });
        writeOpenSelection();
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
     * Whatever the cropper frames right now, as a file: the size from `exportSize`, a white ground
     * for a JPEG, and the library's own `toBlob`. A canvas that yields no blob yields no file,
     * rather than an empty one.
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
     * variant's rectangle is laid on it in turn and the stage steps through the set while this
     * runs — feedback under the processing state, not something to hide.
     *
     * Two things frame the loop. The box the person may have just dragged is read back first, or
     * Apply straight after a drag would export the stored rectangle instead of the one on screen.
     * And the open variant is laid on the cropper again however the loop ends — in a `finally`,
     * because `$toCanvas` and `toBlob` both reject on a tainted canvas, which is what a remote
     * source without CORS gives every Apply. An unwinding loop that skipped the restore would leave
     * the stage framing another variant's rectangle while the strip says the open one is open, and
     * `written` with it, so the next read-back would write that other variant's rectangle into the
     * open variant's selection as a chosen one.
     *
     * A failed export is a failed apply: nothing is reported and the dialog stays open. A set with
     * a hole in it would be stored by the consumer as the authoritative one, and a first variant
     * that failed would quietly promote the second to primary.
     */
    async function exportVariants(element: CropperSelection, current: number): Promise<void> {
        readOpenSelection();
        const crops: CropResult[] = [];
        try {
            for (const variant of view().variantList) {
                const selection = state.selections[variant.name];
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
        if (primary && current === run) {
            // The first variant is the primary one: its file is what a caller who reads only the
            // first argument gets.
            props.onApply?.(primary.file, crops);
        }
    }

    /**
     * The press on Apply. Two presses that land before the dialog has drawn its processing state
     * both export and both report, as the Vue family's do (probed); a press after that finds the
     * button disabled. An export that finishes after the dialog closed, took another source or was
     * unmounted reports nothing, and nothing is set on a dialog that is gone. A rejection — a
     * tainted canvas — reports nothing either, and is logged rather than thrown past the handler,
     * where a React application has nothing to catch it.
     */
    /**
     * `output="rect"`: the crop as rectangles in the original's pixels, with no canvas drawn. The
     * box a person may have just dragged is read back first, as the file export does. A picture
     * that has not loaded has no natural size and so no rectangle, and nothing is reported.
     */
    function applyRect(element: CropperSelection): void {
        const size = state.natural;
        if (!(size.width > 0) || !(size.height > 0)) {
            return;
        }
        if (view().variantsReady) {
            readOpenSelection();
            const rects: CropPixelVariant[] = [];
            for (const variant of view().variantList) {
                const selection = state.selections[variant.name];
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
                props.onApplyRect?.(primary.rect, rects);
            }
            return;
        }
        const frame = frameBox();
        if (!frame) {
            return;
        }
        // A box can lie on the stage beside the picture, and clamping it to the picture changes
        // its shape; a locked ratio is re-fitted inside the picture, so the rectangle keeps it.
        const rect = fitRectToRatio(
            toRect(selectionBox(element), frame),
            props.aspectRatio ?? null,
            frame.width / frame.height,
        );
        props.onApplyRect?.(toPixelRect(rect, state.rotate, state.flip, size));
    }

    async function apply(): Promise<void> {
        const element = cropper?.getCropperSelection();
        if (!element) {
            return;
        }
        if (props.output === 'rect') {
            // Nothing renders, so nothing is disabled while it runs: a double press is dropped.
            if (guard.take()) {
                applyRect(element);
            }
            return;
        }
        const current = run;
        set({ isExporting: true });
        try {
            if (view().variantsReady) {
                await exportVariants(element, current);
                return;
            }
            // The single-crop caller, unchanged: one file, one argument. A variant caller lands
            // here too while the picture has not loaded, because there are no rectangles then —
            // which is what the footer's wording follows as well.
            const file = await exportFramed(element, fileName());
            if (file && current === run) {
                props.onApply?.(file);
            }
        } catch (error) {
            if (alive) {
                console.error(error);
            }
        } finally {
            if (alive) {
                set({ isExporting: false });
            }
        }
    }

    return {
        subscribe(listener: () => void): () => void {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        getSnapshot: (): CropState => state,
        setProps(next: SessionProps): void {
            props = next;
        },
        setAlive(value: boolean): void {
            alive = value;
        },
        /**
         * The image lives inside the dialog's content, which is portalled and only appears a
         * render after `open` turns true, so the cropper is built when the element itself shows
         * up (and again for a new `src`), not at a fixed delay after the prop.
         */
        attach(open: boolean, src: string | null, target: HTMLImageElement | null): void {
            image = target;
            if (open && src && target) {
                // A source or an element that is new reports for itself (`load` or `error`), so
                // the failure is cleared here and nowhere else. `mountCropper` must not clear it:
                // Reset rebuilds the cropper over the same `<img>`, which does not load again, so
                // no second `error` would ever put the flag back and Apply would export a broken
                // picture as the crop.
                set({ loadFailed: false });
                // A picture that is new, or gone, takes the frame and the rectangles with it: they
                // describe the previous one, and the window before the new `load` would otherwise
                // be a strip of the old picture's boxes over the new picture's source.
                resetVariantState();
                mountCropper(target);
            } else {
                destroyCropper();
                resetVariantState();
            }
        },
        /** The end of one run: the cropper goes, and an export still running reports nothing. */
        detach(): void {
            run += 1;
            pictureGeneration += 1;
            destroyCropper();
        },
        /** The natural size, and with it every rectangle, only exists once the picture has loaded. */
        onImageLoad(target: HTMLImageElement): void {
            set({
                loadFailed: false,
                natural: { width: target.naturalWidth || 0, height: target.naturalHeight || 0 },
            });
            restoreWhenLoadedAndLaidOut();
        },
        onImageError(): void {
            set({ loadFailed: true });
        },
        syncVariantList,
        aspectRatioChanged(ratio: number | undefined): void {
            // With variants the ratio in force is the open variant's, so this prop is the
            // single-crop caller's alone: a later change of it must not pull the cropper away
            // from the ratio the rectangle on screen was fitted to.
            if (ratio === undefined || view().hasVariants) {
                return;
            }
            const selection = cropper?.getCropperSelection();
            if (selection) {
                selection.aspectRatio = ratio;
            }
        },
        pickVariant,
        pickRatio,
        zoomIn: () => zoomBy(ZOOM_STEP),
        zoomOut: () => zoomBy(1 / ZOOM_STEP),
        rotateLeft: () => rotateBy(-90),
        rotateRight: () => rotateBy(90),
        flipHorizontal,
        reset,
        /** Every way out without applying says `cancel`; the caller closes the dialog. */
        cancel(): void {
            props.onCancel?.();
        },
        apply,
        /** "Use as is": the whole picture, as a rectangle with `output="rect"`, else no argument. */
        applyOriginal(): void {
            if (!guard.take()) {
                return;
            }
            if (props.output === 'rect') {
                const { width, height } = state.natural;
                if (!(width > 0) || !(height > 0)) {
                    return;
                }
                props.onApplyRect?.({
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
            props.onApplyOriginal?.();
        },
    };
}

/** "Use as is"'s hint while the picture is turned or mirrored: a line under the footer's buttons. */
const ORIGINAL_HINT_SHOWN = 'text-muted-foreground order-last basis-full text-end text-xs';

/**
 * A modal that crops, rotates, flips and zooms an image and hands the result back as a File.
 * Controlled: `open` and `src` in, `onApply` (with the cropped file) and `onCancel` out. Pressing
 * Escape, the close button or Cancel all call `onCancel`; it never closes itself. `open` is a
 * plain prop, as in the Vue family, which has no `update:open` either: there is no
 * `onOpenChange` and no `defaultOpen`.
 *
 * **THE DOOR.** This family carries `cropperjs`, an optional peer dependency, so it is not on
 * the root barrel (ADR 0014): import it from `@noix-dev/brix-react/image-crop-dialog`, and install
 * `cropperjs` (`^2.3.1`) beside it. A consumer who never renders a cropper installs none.
 *
 * THE CROPPER'S LIFETIME. The library is driven imperatively and never as an element in the
 * markup: it is built in an effect keyed on `open`, `src` and the stage's own `<img>`, and
 * destroyed in that effect's cleanup — so under `<StrictMode>`, which runs every effect, cleans it
 * up and runs it again, exactly one cropper is left standing, and unmounting an open dialog takes
 * it down. Its canvas is sized to the stage inline, after every construction. The state the
 * cropper's own handlers read and write sits in a small store outside React (see
 * `createCropSession`), because those handlers read what they have just written inside one call.
 *
 * AN ANSWER AT THE WRONG MOMENT. An export that finishes after the dialog was closed, given
 * another `src` or unmounted reports nothing; Cancel pressed during an export reports `onCancel`
 * at once and, on a dialog that stays open, the `onApply` that finishes after it, as the Vue
 * family does (probed). Two presses on Apply that land before the processing state is drawn
 * export and report twice, as the Vue family's do (probed). An export that rejects reports
 * nothing and is logged with `console.error`.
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
 * named `cropped-<name>.jpg` or `cropped-<name>.png`, and `onApply` carries them in a second
 * argument: one `CropResult` each, the variant's `name` and `file` beside the whole selection
 * (`ratio`, `rect`, `rotate`, `flip`, `auto`). That is the format a consumer stores, minus the
 * file, and hands back as the variant's `selection`. The first argument, `file`, is **the first
 * variant's** file: the first variant is the primary one. A caller who passes no variants is
 * called with that one argument and no second one at all, which is why the second is optional
 * rather than an empty list — and the one cropper is stepped through the set while the export
 * runs, which the stage shows under the existing processing state. An export that fails is a
 * whole apply that fails: no call, the dialog stays open, and the set is never handed over with
 * a variant missing from it. The footer counts the variants that are framed and names the ones
 * that are not; its button says `cropApplyAll` only for more than one variant, and the plain
 * apply for one.
 * Everything the footer says of variants waits for the picture, as the strip does: before the
 * load there are no rectangles to count, and a press then exports the one crop that is framed.
 *
 * USE AS IS. With `allowOriginal`, a free ratio (no `aspectRatio`, or one that cannot be read) and
 * no variants, the footer offers "Use as is" (`cropUseOriginal`) between Cancel and Apply,
 * described by a sentence (`cropUseOriginalHint`) that is hidden, and shown as a muted line under
 * the buttons while the picture is turned or mirrored, because that is what it drops. It finishes
 * with the whole picture, uncropped: `onApplyOriginal`, with no argument, because the caller
 * already holds the file it passed as `src` and nothing is rendered; with `output="rect"` it calls
 * `onApplyRect` with the whole picture instead, `x` and `y` 0, its natural size, no turn and no
 * mirror, whatever the person turned or mirrored on the stage. It never calls `onApply`. A second
 * press inside half a second is dropped, and the button is disabled while Apply is. With a fixed
 * ratio or with variants there is no button, since the whole picture is not a crop they allow.
 *
 * A RECTANGLE INSTEAD OF A FILE. With `output="rect"` Apply renders nothing: it calls
 * `onApplyRect` instead of `onApply`, with the crop in the original's own pixels (`toPixelRect`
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
 * ICONS. Every glyph sits behind a node prop with the inline SVG as its default (ADR 0013):
 * `zoomInIcon`, `zoomOutIcon`, `rotateLeftIcon`, `rotateRightIcon`, `flipIcon`, `resetIcon`,
 * `closeIcon` (the dialog's X) and `loadErrorIcon`. A prop that holds nothing draws the default.
 *
 * ATTRIBUTES. The shell is `Dialog`, so `className` and any other attribute reach its panel, as
 * the Vue family's fallthrough does; the dialog's own `open`, `title`, `closeLabel` and `size`
 * are written after them and cannot be overwritten.
 *
 * COLOUR. The shell is `Dialog`, so its scrim and its panel are that component's. The toolbar
 * buttons are `Button` in its ghost variant on a `--muted` band, and the separators are
 * `--border`: structure, not meaning, so roles. The glyphs are ink on that band and are graphics,
 * so the bar is 3:1: `--muted-foreground` on `--muted` measures 5.05 to 6.56 over the six
 * theme and mode pairs (5.05 is kingfisher light, 4.34 before 2026-12-25; `--foreground` on `--background`, which the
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
 * The figure above is the one that does not carry over, and `CropRatioRow.tsx` has the six.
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
 */
export function ImageCropDialog({
    open,
    src,
    aspectRatio,
    variants,
    title,
    labels,
    outputType = 'image/jpeg',
    onApply,
    output = 'file',
    onApplyRect,
    rotatable = true,
    flippable = true,
    zoomable = true,
    initialCoverage,
    allowOriginal = false,
    onApplyOriginal,
    onCancel,
    closeIcon,
    loadErrorIcon,
    zoomInIcon,
    zoomOutIcon,
    rotateLeftIcon,
    rotateRightIcon,
    flipIcon,
    resetIcon,
    ...rest
}: ImageCropDialogProps) {
    const contract = useFamilyLabels(IMAGE_CROP_DIALOG_LABELS);
    const [session] = useState(createCropSession);
    const state = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
    /** The stage's `<img>`, a state rather than a ref so that its arrival runs the effect below. */
    const [image, setImage] = useState<HTMLImageElement | null>(null);
    /** The crop stage, named so that the strip's tiles can say which panel they switch. */
    const stageId = useId();

    /** The single-crop ratio as a number, or undefined for a free crop. */
    const ratioInForce = parseAspectRatio(aspectRatio);

    // First among the effects, so every effect after it, and every handler, reads these props.
    useLayoutEffect(() => {
        session.setProps({
            aspectRatio: ratioInForce,
            variants,
            outputType,
            onApply,
            output,
            onApplyRect,
            zoomable,
            initialCoverage,
            onApplyOriginal,
            onCancel,
        });
    });

    // An `aspectRatio` that cannot be read is a free crop, which is worth one word in
    // development: once per value, so a re-render (or StrictMode's second run) that hands over
    // the same text is not news.
    const warnedRatio = useRef<number | string | undefined>(undefined);
    useEffect(() => {
        if (
            process.env.NODE_ENV === 'production' ||
            aspectRatio === undefined ||
            ratioInForce !== undefined ||
            warnedRatio.current === aspectRatio
        ) {
            return;
        }
        warnedRatio.current = aspectRatio;
        console.warn(
            `Warning: \`ImageCropDialog\` could not read the aspect ratio ${JSON.stringify(aspectRatio)}.\n\n` +
                "Give a number above zero or 'w:h' text such as '16:9'; the crop is free meanwhile.",
        );
    }, [aspectRatio, ratioInForce]);

    useEffect(() => {
        session.setAlive(true);
        return () => session.setAlive(false);
    }, [session]);

    useEffect(() => {
        session.attach(open, src, image);
        return () => session.detach();
    }, [session, open, src, image]);

    // A later change of either prop, not its first value: the Vue family watches both without
    // `immediate`. The value last seen is kept, so the second run `<StrictMode>` makes of an effect
    // finds nothing new.
    const seen = useRef({ variants, aspectRatio: ratioInForce });
    useEffect(() => {
        if (seen.current.variants === variants) return;
        seen.current.variants = variants;
        session.syncVariantList();
    }, [session, variants]);
    useEffect(() => {
        if (seen.current.aspectRatio === ratioInForce) return;
        seen.current.aspectRatio = ratioInForce;
        session.aspectRatioChanged(ratioInForce);
    }, [session, ratioInForce]);

    const text: ImageCropDialogLabels = {
        close: contract.close,
        zoomIn: contract.cropZoomIn,
        zoomOut: contract.cropZoomOut,
        rotateLeft: contract.cropRotateLeft,
        rotateRight: contract.cropRotateRight,
        flip: contract.cropFlip,
        reset: contract.reset,
        cancel: contract.cancel,
        processing: contract.cropProcessing,
        apply: contract.cropApply,
        loadError: contract.cropLoadError,
        loadErrorHint: contract.cropLoadErrorHint,
        variants: contract.cropVariants,
        auto: contract.cropVariantAuto,
        aspectRatio: contract.cropAspectRatio,
        ratioOnly: contract.cropRatioOnly,
        ratioFree: contract.cropRatioFree,
        variantsStatus: contract.cropVariantsStatus,
        variantsPending: contract.cropVariantsPending,
        applyAll: contract.cropApplyAll,
        useOriginal: contract.cropUseOriginal,
        useOriginalHint: contract.cropUseOriginalHint,
        ...labels,
    };
    /** The whole picture is a crop only a free ratio allows, and a variant set has its own shapes. */
    const offerOriginal = allowOriginal && ratioInForce === undefined && !(variants?.length ?? 0);
    const originalHintId = `${stageId}-original-hint`;

    const heading = title ?? contract.cropTitle;

    const {
        hasVariants,
        variantList,
        frameAspect,
        openIndex,
        openVariant,
        openSelection,
        variantsReady,
    } = deriveView(state, variants);

    /**
     * The name to tell the strip, which is the name of the variant this dialog treats as open
     * rather than `openName` itself. The two differ only where `openName` names nothing in the
     * list, and then `openIndex` falls back to the first variant while the raw name would mark no
     * tile: no `aria-selected`, no `tabindex="0"`, a tablist nothing can reach.
     */
    const openTabName = openVariant?.name ?? '';

    /**
     * The other end of the tab relationship, minted here like the stage's own id: the tiles carry
     * these and the panel names the open one as its label, so both halves agree by construction.
     * Positional, because a variant's name is consumer data and may hold anything.
     */
    const tabIds = variantList.map((_, at) => `${stageId}-tab-${at}`);
    const openTabId = tabIds[openIndex];

    /**
     * The footer's two lines. `auto` is what says a variant has never been framed, so the count
     * and the list are the two halves of the same question and each is counted from the list
     * itself rather than one being derived from the other.
     */
    const pendingVariants = variantList.filter(
        (variant) => state.selections[variant.name]?.auto === true,
    );
    const setVariantCount = variantList.filter(
        (variant) => state.selections[variant.name]?.auto === false,
    ).length;
    const variantsStatus = formatLabel(text.variantsStatus, {
        set: setVariantCount,
        total: variantList.length,
    });
    const variantsPending = formatLabel(text.variantsPending, {
        names: pendingVariants.map((variant) => variant.label).join(', '),
    });

    /** `cropApplyAll` only for a set: one variant is a plain apply. */
    const applyText =
        variantsReady && variantList.length > 1
            ? formatLabel(text.applyAll, { count: variantList.length })
            : text.apply;

    return (
        <Dialog
            {...rest}
            // Not props of this family, as in the Vue one: restated after the spread so that a
            // caller who passes one anyway (untyped, or cast) cannot hold the panel open against
            // Escape and a press outside, or drop the cross, each of which takes a way to
            // `onCancel` away, nor change the panel's shape or its description.
            description={undefined}
            persistent={undefined}
            hideClose={undefined}
            edge={undefined}
            deferPointerDownOutside={undefined}
            open={open && !!src}
            title={heading}
            closeLabel={text.close}
            closeIcon={nodeOr(closeIcon, undefined)}
            size="xl"
            // The dialog is controlled and this component says `cancel` for every way out.
            onOpenChange={(value) => {
                if (!value) session.cancel();
            }}
            footer={
                <>
                    {/* The status stands left of the buttons through `mr-auto` in the footer's
                        own flex row, so it needs no wrapper and a narrow dialog still wraps it
                        onto its own line. Two spans rather than two paragraphs: one line, two
                        statements, joined by a space of their own. */}
                    {variantsReady ? (
                        <p
                            data-testid="crop-variants-line"
                            className="text-muted-foreground mr-auto text-xs"
                        >
                            <span data-testid="crop-variants-status">{variantsStatus}</span>
                            {pendingVariants.length > 0 ? (
                                <>
                                    {' '}
                                    <span data-testid="crop-variants-pending">
                                        {variantsPending}
                                    </span>
                                </>
                            ) : null}
                        </p>
                    ) : null}

                    <Button variant="outline" data-testid="crop-cancel" onClick={session.cancel}>
                        {text.cancel}
                    </Button>
                    {offerOriginal ? (
                        <>
                            {/* The hint is said to every reader, and shown while the picture is
                                turned or mirrored, the one case where Use as is drops something
                                the stage shows: a muted line of its own under the buttons. */}
                            <span
                                id={originalHintId}
                                className={
                                    state.rotate !== 0 || state.flip
                                        ? ORIGINAL_HINT_SHOWN
                                        : 'sr-only'
                                }
                            >
                                {text.useOriginalHint}
                            </span>
                            <Button
                                type="button"
                                variant="outline"
                                data-testid="crop-original"
                                aria-describedby={originalHintId}
                                disabled={
                                    state.isExporting ||
                                    state.loadFailed ||
                                    (output === 'rect' && !(state.natural.width > 0))
                                }
                                onClick={session.applyOriginal}
                            >
                                {text.useOriginal}
                            </Button>
                        </>
                    ) : null}
                    <Button
                        data-testid="crop-apply"
                        disabled={
                            state.isExporting ||
                            state.loadFailed ||
                            // With `output="rect"` there is nothing to report before the load.
                            (output === 'rect' && !(state.natural.width > 0))
                        }
                        onClick={() => void session.apply()}
                    >
                        {state.isExporting ? text.processing : applyText}
                    </Button>
                </>
            }
        >
            {/* The strip stands beside the stage, and the ratio row above it. Both wrappers are
                `contents` without variants, which lays out no box of its own: the stage and the
                toolbar stay adjacent block-level siblings in the dialog body's own flow, which is
                what keeps the stage's rounded top against the toolbar's rounded bottom and adds
                no gap. A caller who passes no variants therefore sees the single-crop layout
                exactly.

                THE COLUMNS ARE `hasVariants`, NOT `variantsReady`, and the strip's own content is
                what waits for the picture. The stage would otherwise be laid out at the dialog's
                full width while the picture loads, cropperjs would fit and centre the picture to
                THAT width, and the strip appearing a moment later would take its column off the
                stage under a picture already centred in the wider one. One width from the first
                frame is what keeps the two the same. */}
            <div className={hasVariants ? 'flex items-stretch gap-3' : 'contents'}>
                <div className={hasVariants ? 'flex min-w-0 flex-1 flex-col' : 'contents'}>
                    {/* No `ratios.length` here. A variant that allows none is free, and the row
                        says so rather than vanishing: measured at 1024x768, dropping the row took
                        the left column from 568 to 522 and the dialog from 691 to 679, moving the
                        footer 7px up while the stage stood still at 461. A 12px shuffle every time
                        somebody opens that variant, and nothing anywhere saying it is free. */}
                    {variantsReady && openVariant ? (
                        <CropRatioRow
                            ratios={openVariant.ratios}
                            current={openSelection?.ratio ?? ''}
                            labels={{
                                aspectRatio: text.aspectRatio,
                                only: text.ratioOnly,
                                free: text.ratioFree,
                            }}
                            onPick={session.pickRatio}
                        />
                    ) : null}

                    {/* A definite height, not flex-1: the stage used to grow with the dialog while
                        its content stayed capped at half the viewport, which is what produced a
                        large dark area around a small crop box. The ground is a fixed swatch, see
                        the note above. The tiles name it as the panel they switch. */}
                    <div
                        id={variantsReady ? stageId : undefined}
                        data-testid="crop-stage"
                        role={variantsReady ? 'tabpanel' : undefined}
                        aria-labelledby={variantsReady ? openTabId : undefined}
                        className="crop-stage bg-gray-950 relative h-[min(60vh,640px)] shrink-0 overflow-hidden rounded-t-lg p-3"
                    >
                        <img
                            ref={setImage}
                            src={src ?? undefined}
                            crossOrigin="anonymous"
                            alt=""
                            className="mx-auto block max-h-full max-w-full"
                            onLoad={(event) => session.onImageLoad(event.currentTarget)}
                            onError={session.onImageError}
                        />
                        {state.loadFailed ? (
                            <div
                                data-testid="crop-load-error"
                                role="alert"
                                className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-inherit p-6 text-center"
                            >
                                {nodeOr(
                                    loadErrorIcon,
                                    <CircleAlertIcon className="size-8 text-white/40" />,
                                )}
                                <p className="text-sm font-semibold text-white">{text.loadError}</p>
                                <p className="text-xs text-white/60">{text.loadErrorHint}</p>
                            </div>
                        ) : null}
                    </div>

                    <div
                        data-testid="crop-toolbar"
                        className="border-border bg-muted flex flex-wrap items-center justify-center gap-1 rounded-b-lg border border-t-0 px-4 py-3"
                    >
                        {/* A group left out takes its buttons with it, and a separator stands only
                            between two groups that are both drawn. */}
                        {zoomable ? (
                            <>
                                <Button
                                    variant="ghost"
                                    size="icon-lg"
                                    data-testid="crop-zoom-in"
                                    aria-label={text.zoomIn}
                                    title={text.zoomIn}
                                    className={TOOL_CLASS}
                                    onClick={session.zoomIn}
                                >
                                    {nodeOr(zoomInIcon, <ZoomInIcon className="size-5" />)}
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon-lg"
                                    data-testid="crop-zoom-out"
                                    aria-label={text.zoomOut}
                                    title={text.zoomOut}
                                    className={TOOL_CLASS}
                                    onClick={session.zoomOut}
                                >
                                    {nodeOr(zoomOutIcon, <ZoomOutIcon className="size-5" />)}
                                </Button>
                            </>
                        ) : null}

                        {zoomable && rotatable ? (
                            <span
                                role="separator"
                                aria-orientation="vertical"
                                className="bg-border mx-1 h-6 w-px"
                            />
                        ) : null}

                        {rotatable ? (
                            <>
                                <Button
                                    variant="ghost"
                                    size="icon-lg"
                                    data-testid="crop-rotate-left"
                                    aria-label={text.rotateLeft}
                                    title={text.rotateLeft}
                                    className={TOOL_CLASS}
                                    onClick={session.rotateLeft}
                                >
                                    {nodeOr(rotateLeftIcon, <RotateCcwIcon className="size-5" />)}
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon-lg"
                                    data-testid="crop-rotate-right"
                                    aria-label={text.rotateRight}
                                    title={text.rotateRight}
                                    className={TOOL_CLASS}
                                    onClick={session.rotateRight}
                                >
                                    {nodeOr(rotateRightIcon, <RotateCwIcon className="size-5" />)}
                                </Button>
                            </>
                        ) : null}

                        {flippable && (zoomable || rotatable) ? (
                            <span
                                role="separator"
                                aria-orientation="vertical"
                                className="bg-border mx-1 h-6 w-px"
                            />
                        ) : null}

                        {flippable ? (
                            <Button
                                variant="ghost"
                                size="icon-lg"
                                data-testid="crop-flip"
                                aria-label={text.flip}
                                title={text.flip}
                                className={TOOL_CLASS}
                                onClick={session.flipHorizontal}
                            >
                                {nodeOr(flipIcon, <FlipHorizontalIcon className="size-5" />)}
                            </Button>
                        ) : null}

                        {zoomable || rotatable || flippable ? (
                            <span
                                role="separator"
                                aria-orientation="vertical"
                                className="bg-border mx-1 h-6 w-px"
                            />
                        ) : null}

                        <Button
                            variant="ghost"
                            size="icon-lg"
                            data-testid="crop-reset"
                            aria-label={text.reset}
                            title={text.reset}
                            className={TOOL_CLASS}
                            onClick={session.reset}
                        >
                            {nodeOr(resetIcon, <Undo2Icon className="size-5" />)}
                        </Button>
                    </div>
                </div>

                {/* The column owns the width, so it is reserved whether or not the strip is in it
                    yet; the strip fills it. */}
                {hasVariants ? (
                    <div data-testid="crop-variant-column" className="w-56 shrink-0">
                        {variantsReady && src ? (
                            <CropVariantStrip
                                src={src}
                                variants={variantList}
                                selections={state.selections}
                                current={openTabName}
                                frameAspect={frameAspect}
                                rotate={state.rotate}
                                flip={state.flip}
                                ariaControls={stageId}
                                tabIds={tabIds}
                                labels={{ variants: text.variants, auto: text.auto }}
                                onPick={session.pickVariant}
                            />
                        ) : null}
                    </div>
                ) : null}
            </div>
        </Dialog>
    );
}
