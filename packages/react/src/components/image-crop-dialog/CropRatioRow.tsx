import { formatLabel, type CropRatio } from '@noix-dev/brix-core';
import { useRef, type ComponentPropsWithoutRef, type KeyboardEvent } from 'react';
import { cn } from '../../lib/cn';

export type CropRatioRowProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'> & {
    ratios: CropRatio[];
    /** The `name` of the ratio in force. */
    current: string;
    labels: { aspectRatio: string; only: string; free: string };
    /** A ratio was picked, by a press or by an arrow key. */
    onPick?: (name: string) => void;
};

/**
 * The allowed aspect ratios of the crop variant that is open. Internal to the image-crop family:
 * `ImageCropDialog` renders it and owns the labels, so they arrive here as plain strings.
 *
 * With several ratios it is a radio group (the one in force is `aria-checked`); with exactly one
 * there is nothing to choose, and with none the variant is free -- both are stated as a static
 * chip ("Only 16:9", "Free") instead. The row is never absent, so the dialog's height does not
 * depend on which variant is open.
 *
 * Attributes passed here, `className` among them, land on the row's root, where the Vue part's
 * fallthrough lands; the row's own `data-testid` is written after them.
 *
 * COLOUR. Roles only, and not on the dark crop stage. The row has THREE appearances, not two:
 * with several ratios the selected button is `--primary-foreground` on `--primary` and the rest
 * `--foreground` on the track's `--muted`, the track edged in `--border`; with one or none, the
 * chip replaces the whole track and is `--muted-foreground` on the panel's own `--popover`.
 *
 * THE UNSELECTED INK IS `--foreground`, NOT `--muted-foreground`, and that is the whole reason it
 * is named here. A ratio is a 12px semibold word, which WCAG counts as normal text and holds to
 * 4.5. `--muted-foreground` on `--muted` is the pairing this family's toolbar documented at 4.34
 * to 6.56 (5.05 to 6.56 since kingfisher light's ink moved on 2026-12-25) — but documents as a GRAPHIC, against the 3:1 a glyph is held to. 4.34 is kingfisher
 * light (4.348, which this reading rounds to 4.35 where the toolbar's note truncates), and
 * reading a graphics-grade ink as text left the row 0.15 under AA in that one pair. `--foreground`
 * on `--muted` measures 12.18 in graphite dark to 18.16 in kingfisher light over the six theme and
 * mode pairs — contrast ratios of the pair over its own ground, each in the appearance it is
 * named under, resolved through a canvas from the colours the browser computes rather than read
 * off the token names:
 *
 *   light:  kingfisher 18.16  graphite 16.31  noix 15.96
 *   dark:   kingfisher 14.50  graphite 12.18  noix 12.58
 *
 * The hover moves the GROUND instead, for the reason the toolbar's does: the ink is already the
 * strongest the contract has, and a ghost hover's own `--muted` is the track's own colour here,
 * so pointing at a ratio lifts it onto `--background`, 15.29 to 19.80 over the same six. The
 * selected button is untouched, and measures 5.79 to 9.65 (9.34 in kingfisher light).
 *
 * THE CHIP'S INK IS THE PANEL'S, NOT THE TRACK'S, which is why it carries its own figures: there
 * is no `--muted` under it. At 12px and weight 600 WCAG counts it as normal text and holds it to
 * 4.5, and `--muted-foreground` on `--popover` measures, over the same six pairs and read the
 * same way:
 *
 *   light:  kingfisher 5.51  graphite 5.60  noix 5.54 (kingfisher 4.74 before 2026-12-25)
 *   dark:   kingfisher 6.94  graphite 7.20  noix 7.61
 *
 * The chip's own dashed edge is `--border` on that ground, 1.26 to 1.43, far under 3:1 -- and it
 * is held to nothing, because a row with one allowed ratio has no state to indicate and no second
 * appearance to be told from: the chip's text names the ratio outright. No declared state on the
 * playground page opens on a variant that draws the chip, so the contrast walk never reaches
 * this form; the eight readings above were taken by hand from the painted chip in each
 * appearance. Both chips are the same element, so the figures cover the free one too.
 */
export function CropRatioRow({
    ratios,
    current,
    labels,
    onPick,
    className,
    ...rest
}: CropRatioRowProps) {
    const buttons = useRef<(HTMLButtonElement | null)[]>([]);

    /** Arrow keys move the choice (and focus) to the neighbour, wrapping at both ends. */
    function onKey(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
        const step =
            event.key === 'ArrowRight' || event.key === 'ArrowDown'
                ? 1
                : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
                  ? -1
                  : 0;
        if (step === 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        const count = ratios.length;
        const next = (index + step + count) % count;
        onPick?.(ratios[next]!.name);
        buttons.current[next]?.focus();
    }

    /**
     * The row's one-line form, and null where there is a group to draw instead. Two different
     * silences reach it: a variant that allows exactly one ratio, which has nothing to choose, and
     * one that allows none, which is free. Both state what is in force; the row never renders
     * empty and never disappears, so the dialog's height does not depend on which variant is open.
     */
    const only = ratios.length === 1 ? ratios[0]! : null;
    const chipText =
        ratios.length === 0
            ? labels.free
            : only
              ? formatLabel(labels.only, { ratio: only.label })
              : null;

    return (
        <div
            {...rest}
            data-testid="crop-ratio-row"
            className={cn('flex flex-wrap items-center gap-3 pb-3', className)}
        >
            <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                {labels.aspectRatio}
            </span>
            {chipText ? (
                <span
                    data-testid="crop-ratio-chip"
                    className="border-border text-muted-foreground inline-flex h-8 items-center rounded-md border border-dashed px-3 text-xs font-semibold tabular-nums"
                >
                    {chipText}
                </span>
            ) : (
                <div
                    role="radiogroup"
                    aria-label={labels.aspectRatio}
                    className="bg-muted border-border inline-flex gap-0.5 rounded-md border p-0.5"
                >
                    {ratios.map((ratio, index) => (
                        <button
                            key={ratio.name}
                            ref={(element) => {
                                buttons.current[index] = element;
                            }}
                            type="button"
                            role="radio"
                            aria-checked={ratio.name === current}
                            tabIndex={ratio.name === current ? 0 : -1}
                            className={cn(
                                'focus-visible:outline-ring h-7 rounded px-3 text-xs font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2',
                                ratio.name === current
                                    ? 'bg-primary text-primary-foreground'
                                    : 'text-foreground hover:bg-background bg-transparent',
                            )}
                            onClick={() => onPick?.(ratio.name)}
                            onKeyDown={(event) => onKey(event, index)}
                        >
                            {ratio.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
