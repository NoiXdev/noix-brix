import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';

export type FrameSplitProps = Omit<ComponentProps<'div'>, 'children'> & {
    /** The 55% region. Absent, the form takes the whole frame. */
    brand?: ReactNode;
    // One child, as the design record's `.fwrap` is one wrapper.

    /**
     * The 45% region. Absent, the brand takes the whole frame. The region is a flex row that
     * centres a single child, so a form with several root nodes wraps them in one element or
     * they lay out side by side.
     */
    form?: ReactNode;
};

/**
 * A two-region entry frame: a brand region beside a form region.
 *
 * The breakpoint is a container query, not a media query, because the approved record binds
 * the frame's width and not the window's: "Desktop frames are 55/45; below 640px of frame width
 * the brand slot becomes a band above the form." A frame embedded in a narrow pane must stack
 * while the window is wide. The root declares the named container; the grid beneath it carries
 * the query, because an element cannot be queried against itself.
 *
 * The brand region is a prop with replaceable filling: the record shows it as a brand panel,
 * as an image panel, and not at all. So the component holds no brand content of its own.
 *
 * The proportions and the breakpoint are not props. The record fixes them, so neither is a
 * caller's choice, and a `size` or `ratio` prop would be a value no approval covers.
 *
 * Regions render only when their prop has content, so an absent or empty prop leaves no element
 * behind and the other region takes the whole frame. The form region scrolls on its own, so a
 * long form stays reachable while the brand region holds still.
 *
 * "Empty" is what React draws as nothing — `null`, `undefined`, `false`, an empty or
 * whitespace-only string, an empty fragment or array — and `hasContent` in `lib/slotContent.ts`
 * is the decision. "Content" is judged on the elements the prop holds, before any component in
 * them has rendered. A prop whose only node is a component therefore always counts as filled,
 * even when that component renders nothing, and the frame draws an empty region. A caller who
 * may have nothing to show decides at the prop itself, `brand={hasBrand ? <BrandPanel /> : null}`,
 * and `form` the same way, not inside the component the prop holds.
 *
 * Centring without clipping: the form region centres a form that fits, with `safe` alignment
 * (`items-center-safe justify-center-safe`). Plain `center` on an overflowing flex box pushes
 * half the overflow above the top edge, and scrolling has no negative range to reach it, so a
 * long form lost its heading and first fields. `safe` falls back to start alignment only when
 * the content overflows, which keeps the record's desktop centring and keeps the top
 * reachable; it needs no wrapper element around the prop. An engine that does not support the
 * `safe` keyword drops the declaration and falls back to `normal`, which is also top-aligned and
 * fully scrollable (measured in Chrome 156), so the degradation loses the centring and never
 * the reachability. Stacked (`docs/design/style.css:150-157`), the
 * region starts at the top instead. The record's own desktop rule has the same defect, hidden
 * because its frame is a fixed height with forms built to fit.
 *
 * Padding: the region carries the record's padding, 32px on desktop and 24px stacked
 * (`--s6` / `--s5`), so a form never touches the region's edges. The brand region has none:
 * its padding belongs to its filling, as the record's `.panel-brand` and `.panel-image` differ.
 *
 * The frame clips at its own edge, as the record's frame does (`overflow:hidden`,
 * `docs/design/style.css:96`), so a filling taller or wider than the frame is cut off rather
 * than painted over the page. Anything that must escape the frame has to portal out of it:
 * `PopoverPanel`, `SelectContent` and `MenuContent` do. A panel anchored in the page instead,
 * such as the `Combobox` listbox (`absolute z-20`, `docs/decisions/0018-stacking-order.md`), is
 * clipped by the form region's own `overflow-auto` and scrolls inside it.
 *
 * Presence is decided once per region per render, and that one answer is read by both the grid
 * (its columns) and the region (whether it is drawn). A node is a value in React and not a
 * function that runs, so unlike the Vue slot there is nothing to pay for twice.
 *
 * `min-h-0` and `min-w-0` on the brand region are load-bearing: without them a grid item will
 * not shrink below its content, so a wide brand filling would collapse the 55/45 split to its
 * own width and a tall one would grow the brand box past the frame. The form region needs none,
 * because `overflow-auto` already suppresses a grid item's automatic minimum size.
 */
export function FrameSplit({ brand, form, className, ...rest }: FrameSplitProps) {
    const hasBrand = hasContent(brand);
    const hasForm = hasContent(form);

    return (
        <div
            {...rest}
            data-slot="frame-split"
            className={cn('@container/frame-split h-full overflow-hidden', className)}
        >
            <div
                className={cn(
                    'grid h-full',
                    hasBrand && hasForm
                        ? 'grid-cols-[55fr_45fr] @max-[640px]/frame-split:grid-cols-1 @max-[640px]/frame-split:grid-rows-[auto_1fr]'
                        : 'grid-cols-1',
                )}
            >
                {hasBrand ? (
                    <div data-slot="frame-brand" className="min-h-0 min-w-0">
                        {brand}
                    </div>
                ) : null}
                {hasForm ? (
                    <div
                        data-slot="frame-form"
                        className="flex items-center-safe justify-center-safe overflow-auto p-8 @max-[640px]/frame-split:items-start @max-[640px]/frame-split:p-6"
                    >
                        {form}
                    </div>
                ) : null}
            </div>
        </div>
    );
}
