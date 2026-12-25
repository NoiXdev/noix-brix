import type { CropSelection, CropVariant } from '@noix-dev/brix-core';
import {
    useMemo,
    useRef,
    type ComponentPropsWithoutRef,
    type CSSProperties,
    type KeyboardEvent,
} from 'react';
import { cn } from '../../lib/cn';

export type CropVariantStripProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'> & {
    src: string;
    variants: CropVariant[];
    /** Keyed by `CropVariant.name`. */
    selections: Record<string, CropSelection>;
    /** The `name` of the open variant. */
    current: string;
    /** Width / height of the image as DISPLAYED (the original's reciprocal after a quarter turn). */
    frameAspect: number;
    /**
     * The image's turn, shared by every tile: the transform belongs to the image, not to a variant,
     * so it is not read from the selections. `frameAspect` must have been computed for it.
     */
    rotate: 0 | 90 | 180 | 270;
    /** The image's mirror, shared by every tile like `rotate`. */
    flip: boolean;
    /**
     * The `id` of the panel the tiles switch, the crop stage. A `tab` that controls nothing
     * leaves a screen reader without the relationship, so the dialog hands its stage's id down;
     * a strip rendered without one claims nothing rather than pointing at a missing element.
     */
    ariaControls?: string;
    /**
     * One `id` per variant, in the order of `variants`, for the tiles to carry. The panel names
     * the open tile as its own label, so the two halves of the relationship have to agree: the
     * dialog mints both ends rather than each side building a name the other has to guess.
     */
    tabIds?: string[];
    labels: { variants: string; auto: string };
    /** A tile was picked, by a press or by an arrow key. */
    onPick?: (name: string) => void;
};

/**
 * The preview box, one size for every tile. The two numbers reach the markup as inline styles
 * rather than through a custom property the classes read back: `src/portability.test.ts` holds
 * every custom property this package names to a role the token contract defines, which a box
 * size is not, and binding the constants directly keeps the fit arithmetic and the box one source.
 */
const BOX_W = 84;
const BOX_H = 58;
/**
 * Every preview box carries an edge (dashed while auto, transparent otherwise) and `box-border`
 * puts it inside the box, so the fit below works on the box minus two of these. The width reaches
 * the markup as an inline style and the classes carry only the style and the colour: as a
 * `border` utility the number would be stated twice, and a later `border-2` would move the edge
 * without moving the fit -- a frame 2px too large inside a box that did not grow.
 */
const EDGE = 1;
const FIT_W = BOX_W - 2 * EDGE;
const FIT_H = BOX_H - 2 * EDGE;

const px = (n: number) => `${Math.round(n * 100) / 100}px`;

interface Preview {
    frame: CSSProperties;
    shown: CSSProperties;
    img: CSSProperties;
}

/**
 * The column of variant tiles beside the crop stage. Internal to the image-crop family:
 * `ImageCropDialog` renders it and owns the labels, so they arrive here as plain strings.
 *
 * Each tile previews what its variant currently frames. The preview is CSS, not a cropper: a frame
 * of the crop's own shape, fitted into a fixed box, holding the image scaled and offset so that
 * only the rectangle shows. A rectangle is fractions of the image as DISPLAYED (turned by
 * `rotate`, mirrored if `flip`), so the image is laid out in a box of the displayed size and
 * turned inside it.
 *
 * Attributes passed here, `className` among them, land on the strip's root, where the Vue part's
 * fallthrough lands; the strip's own `data-testid` is written after them.
 *
 * COLOUR. Roles only, and two surfaces a reader can easily merge into one: the TILE is the
 * button, the PREVIEW BOX is the fixed 84x58 span inside it. The tile's ground is `--background`;
 * the open tile is edged and ringed in `--primary`, a closed one edged in `--border` and, under
 * the pointer, `--primary/45`. The preview box's ground is `--muted` (not the dark crop stage,
 * which stays the family's only fixed-palette site), and the box's own 1px edge is what carries
 * `auto`: dashed `--muted-foreground` while the variant is still automatic, transparent once it
 * is framed.
 *
 * THE DASHED EDGE IS AT FULL STRENGTH, measured rather than reasoned. At `--muted-foreground/70`
 * it composites over the box's `--muted` to 2.58 in kingfisher light, 2.85 in graphite light and
 * 2.85 in noix light -- under the 3:1 that WCAG 1.4.11 holds a state-bearing graphic to, while
 * the three dark modes cleared it at 3.63, 3.81 and 4.00. Without the alpha the worst pair is
 * 4.35 and the best 6.56 (5.03 the worst since kingfisher light's ink moved on 2026-12-25).
 * The figures come from the painted box in all six appearances, each
 * read by compositing the computed border colour over the computed ground through the browser's
 * own canvas: `getComputedStyle` returns `oklab(... / 0.7)` and blends nothing, so a reading
 * taken from it names a colour the box never paints -- which is how an earlier figure for this
 * edge came from a pairing that was not this one.
 *
 * ACCESSIBILITY. A tile's name must be explicit: a name built from child elements alone reaches
 * the accessibility tree empty. It states the label, the ratio in force and, if it applies, auto.
 *
 * THE VISIBLE LABEL TRUNCATES, the tile does not stretch. A label is consumer text of any length
 * and may be one unbreakable word, so a tile sized to it would be sized by its caller: measured
 * at 140px of label in a 110px column, 21px of it painted past the tile's own border at every
 * density, because nothing in the column truncated and a single word offers no break. The tile's
 * geometry is what the whole strip is built on, so the label is the side that yields. It costs a
 * screen reader nothing: the name above is the full text, and it is the `aria-label`, not the
 * span, that reaches the accessibility tree — the two spans beside the preview are
 * `aria-hidden`.
 */
export function CropVariantStrip({
    src,
    variants,
    selections,
    current,
    frameAspect,
    rotate,
    flip,
    ariaControls,
    tabIds,
    labels,
    onPick,
    className,
    ...rest
}: CropVariantStripProps) {
    const tiles = useRef<(HTMLButtonElement | null)[]>([]);

    /**
     * The ratio in force, named only where there is one. A variant with no selection names
     * nothing: falling back to `ratios[0]` put the first allowed ratio in the tile's name and in
     * its meta row as if somebody had chosen it, which is the sibling of the check mark a tile
     * must not draw for a variant it knows nothing about. A selection whose `ratio` matches no
     * entry is the same case -- `resolveSelection` cannot produce one, but this component is
     * handed its maps by a caller.
     */
    function ratioLabel(variant: CropVariant): string {
        const selection = selections[variant.name];
        if (!selection) return '';
        return variant.ratios.find((r) => r.name === selection.ratio)?.label ?? '';
    }

    function isAuto(variant: CropVariant): boolean {
        return selections[variant.name]?.auto === true;
    }

    function tileName(variant: CropVariant): string {
        const parts = [variant.label, ratioLabel(variant)];
        if (isAuto(variant)) parts.push(labels.auto);
        return parts.filter(Boolean).join(', ');
    }

    /** One preview per variant, computed once per change; absent when nothing is known about it. */
    const previews = useMemo(() => {
        function computePreview(variant: CropVariant): Preview | null {
            const s = selections[variant.name];
            if (!s || s.rect.width <= 0 || s.rect.height <= 0 || frameAspect <= 0) return null;
            const { rect } = s;

            // The crop's own shape, fitted into the box.
            const aspect = (rect.width / rect.height) * frameAspect;
            const w = aspect >= FIT_W / FIT_H ? FIT_W : FIT_H * aspect;
            const h = w / aspect;

            // The whole displayed image, scaled so the rectangle's width fills the frame.
            const shownW = w / rect.width;
            const shownH = shownW / frameAspect;

            // The original's own size: its sides swap after a quarter turn.
            const quarter = rotate === 90 || rotate === 270;
            const imgW = quarter ? shownH : shownW;
            const imgH = quarter ? shownW : shownH;

            return {
                frame: { width: px(w), height: px(h) },
                shown: {
                    width: px(shownW),
                    height: px(shownH),
                    left: px(-rect.x * shownW),
                    top: px(-rect.y * shownH),
                },
                img: {
                    width: px(imgW),
                    height: px(imgH),
                    // Rightmost first: turn, then mirror, then centre.
                    transform: `translate(-50%, -50%) ${flip ? 'scaleX(-1) ' : ''}rotate(${rotate}deg)`,
                },
            };
        }

        const map: Record<string, Preview | null> = {};
        for (const variant of variants) map[variant.name] = computePreview(variant);
        return map;
    }, [variants, selections, frameAspect, rotate, flip]);

    /** Arrow keys move the open variant (and focus) to the neighbour, wrapping at both ends. */
    function onKey(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
        const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
        if (step === 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        const count = variants.length;
        const next = (index + step + count) % count;
        onPick?.(variants[next]!.name);
        tiles.current[next]?.focus();
    }

    // The width is the dialog's: it reserves this column before the strip is in it, so that the
    // stage is laid out at its final width from the first frame.
    return (
        <div
            {...rest}
            data-testid="crop-variant-strip"
            className={cn('flex w-full flex-col gap-2', className)}
        >
            <div className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                {labels.variants}
            </div>
            <div role="tablist" aria-label={labels.variants} className="flex flex-col gap-2">
                {variants.map((variant, index) => {
                    const preview = previews[variant.name];
                    return (
                        <button
                            key={variant.name}
                            id={tabIds?.[index]}
                            ref={(element) => {
                                tiles.current[index] = element;
                            }}
                            type="button"
                            role="tab"
                            aria-controls={ariaControls}
                            aria-selected={variant.name === current}
                            aria-label={tileName(variant)}
                            tabIndex={variant.name === current ? 0 : -1}
                            style={{ gridTemplateColumns: `${px(BOX_W)} minmax(0, 1fr)` }}
                            className={cn(
                                'bg-background text-foreground focus-visible:outline-ring grid w-full cursor-pointer items-center gap-3 rounded-md border p-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2',
                                variant.name === current
                                    ? 'border-primary ring-primary ring-1'
                                    : 'border-border hover:border-primary/45',
                            )}
                            onClick={() => onPick?.(variant.name)}
                            onKeyDown={(event) => onKey(event, index)}
                        >
                            <span
                                data-testid="crop-variant-preview"
                                style={{
                                    width: px(BOX_W),
                                    height: px(BOX_H),
                                    borderWidth: px(EDGE),
                                }}
                                className={cn(
                                    'bg-muted box-border grid place-items-center overflow-hidden rounded-sm',
                                    isAuto(variant)
                                        ? 'border-muted-foreground border-dashed'
                                        : 'border-transparent border-solid',
                                )}
                            >
                                {preview ? (
                                    <span
                                        data-testid="crop-variant-frame"
                                        className="relative block overflow-hidden"
                                        style={preview.frame}
                                    >
                                        <span
                                            data-testid="crop-variant-shown"
                                            className="absolute block"
                                            style={preview.shown}
                                        >
                                            <img
                                                src={src}
                                                alt=""
                                                draggable={false}
                                                className="absolute top-1/2 left-1/2 block max-w-none"
                                                style={preview.img}
                                            />
                                        </span>
                                    </span>
                                ) : null}
                            </span>
                            <span className="grid min-w-0 gap-0.5" aria-hidden="true">
                                <span
                                    data-testid="crop-variant-label"
                                    className="truncate text-sm leading-tight font-semibold"
                                >
                                    {variant.label}
                                </span>
                                <span className="text-muted-foreground flex flex-wrap items-center gap-x-1 text-xs tabular-nums">
                                    <span>{ratioLabel(variant)}</span>
                                    {isAuto(variant) ? (
                                        <span className="text-[10px] font-bold tracking-wide">
                                            {labels.auto}
                                        </span>
                                    ) : preview ? (
                                        <svg
                                            className="text-primary size-3"
                                            viewBox="0 0 12 12"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        >
                                            <path d="M2.5 6.5l2.5 2.5 4.5-5.5" />
                                        </svg>
                                    ) : null}
                                </span>
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
