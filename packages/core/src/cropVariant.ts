/** A quarter turn of the source image, clockwise. */
export type Quarter = 0 | 90 | 180 | 270;

/**
 * A box in fractions of the image as displayed: after `rotate`, and after the horizontal flip
 * when `flip`. Every member lies in 0..1.
 */
export interface CropRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** One aspect ratio a variant allows. `value` is width / height, or null for a free box. */
export interface CropRatio {
    name: string;
    label: string;
    value: number | null;
}

export interface CropSelection {
    /** The `name` of the chosen entry in the variant's ratios, or '' for a variant with none. */
    ratio: string;
    rect: CropRect;
    rotate: Quarter;
    flip: boolean;
    /** True while nobody has chosen this box: it was computed, not drawn. */
    auto: boolean;
}

export interface CropVariant {
    name: string;
    label: string;
    ratios: CropRatio[];
    selection?: CropSelection;
}

export interface CropResult extends CropSelection {
    name: string;
    file: File;
}

const QUARTERS: readonly number[] = [0, 90, 180, 270];

/**
 * Every rectangle member is quantised to 1e-10 of an edge (this many steps per edge). That
 * removes float noise (1 - 0.8 = 0.19999999999999996) so equal boxes compare equal, and it also
 * keeps stored rectangles tidy. Because `x` and `width` are tidied separately, `x + width` can
 * exceed 1 by up to this much: containment in `clampRect` holds to that tolerance.
 */
const RECT_STEPS_PER_EDGE = 1e10;

function tidy(value: number): number {
    return Math.round(value * RECT_STEPS_PER_EDGE) / RECT_STEPS_PER_EDGE;
}

function between(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

/** Pulls a rectangle back inside the image, shrinking it first when it is larger than the image. */
export function clampRect(rect: CropRect): CropRect {
    const width = between(rect.width, 0, 1);
    const height = between(rect.height, 0, 1);

    return {
        x: tidy(between(rect.x, 0, 1 - width)),
        y: tidy(between(rect.y, 0, 1 - height)),
        width: tidy(width),
        height: tidy(height),
    };
}

/**
 * Moves a rectangle to a new ratio, keeping its centre and its height. `ratio` is width / height
 * of the box as drawn; `frameAspect` is width / height of the displayed frame (the original's
 * reciprocal after a quarter turn), since the rectangle is in fractions of each edge. A box that
 * then leaves the image is scaled down on both edges by the same factor, so the ratio survives,
 * and clamped. A null ratio leaves the rectangle alone.
 *
 * SO DOES A FRAME WITH NO SIZE. A frame of zero width or height cannot say what `ratio` means:
 * `(ratio / 0) * height` is Infinity, the shrink that follows is 0, and the product of the two is
 * a rectangle of NaN — which nothing downstream rejects, so it would reach a style as `NaNpx`. A
 * `frameAspect` that is not a positive number therefore returns the rectangle as it was, which is
 * the only answer that stays a rectangle.
 */
export function fitRectToRatio(
    rect: CropRect,
    ratio: number | null,
    frameAspect: number,
): CropRect {
    if (ratio === null || !(frameAspect > 0)) {
        return { ...rect };
    }

    const centreX = rect.x + rect.width / 2;
    const centreY = rect.y + rect.height / 2;
    let height = rect.height;
    let width = (ratio / frameAspect) * height;
    const shrink = Math.min(1, 1 / width, 1 / height);
    width *= shrink;
    height *= shrink;

    return clampRect({
        x: centreX - width / 2,
        y: centreY - height / 2,
        width,
        height,
    });
}

/**
 * The largest box of `ratio` that fits the image, centred. A null ratio is the whole image, and so
 * is a frame with no size, which cannot fit a ratio into itself.
 */
export function centredRect(ratio: number | null, frameAspect: number): CropRect {
    if (ratio === null) {
        return { x: 0, y: 0, width: 1, height: 1 };
    }

    return fitRectToRatio({ x: 0, y: 0, width: 1, height: 1 }, ratio, frameAspect);
}

/** The same box seen after a horizontal flip of the image. */
export function mirrorRect(rect: CropRect): CropRect {
    return { ...rect, x: tidy(1 - rect.x - rect.width) };
}

/** Anything that is not exactly 0, 90, 180 or 270 is 0, so bad stored data stops here. */
export function asQuarter(value: unknown): Quarter {
    return typeof value === 'number' && QUARTERS.includes(value) ? (value as Quarter) : 0;
}

/**
 * The selection a variant starts from: the stored one when its ratio is still allowed, otherwise
 * a centred box of the first allowed ratio. A variant with no ratios is free: the whole image. A
 * stored rectangle is re-fitted to its ratio at `frameAspect` (the displayed frame's width /
 * height), so it never contradicts `ratio`; a free ratio is only clamped.
 *
 * EVERY STORED FIELD IS SANITISED, because what a consumer hands back is JSON and therefore
 * `unknown` at runtime whatever its type says: the ratio has to name an entry of this variant's
 * own list or the stored selection is not used at all, the rectangle goes through `clampRect` or
 * the ratio fit, the rotation through `asQuarter`, and the two booleans have to be exactly `true`
 * to be true. An `auto` of some third thing would make a variant count as neither framed nor
 * pending — absent from the footer's figure and from the list of names beside it — while its
 * tile still drew the mark that says somebody framed it.
 */
export function resolveSelection(variant: CropVariant, frameAspect: number): CropSelection {
    const stored = variant.selection;
    const matched = stored && variant.ratios.find((ratio) => ratio.name === stored.ratio);
    if (stored && matched) {
        return {
            ratio: stored.ratio,
            rect:
                matched.value === null
                    ? clampRect(stored.rect)
                    : fitRectToRatio(stored.rect, matched.value, frameAspect),
            rotate: asQuarter(stored.rotate),
            flip: stored.flip === true,
            auto: stored.auto === true,
        };
    }

    const first = variant.ratios[0];

    return {
        ratio: first?.name ?? '',
        rect: centredRect(first?.value ?? null, frameAspect),
        rotate: 0,
        flip: false,
        auto: true,
    };
}
