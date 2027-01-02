import { DESCRIPTION_LIST_LABELS, formatLabel } from '@noix-dev/brix-core';
import { useCallback, useLayoutEffect, useState } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { BreakText } from '../../lib/BreakText';
import { cn } from '../../lib/cn';
import { CutText } from '../../lib/CutText';
import { hasContent } from '../../lib/slotContent';
import { CopyButton } from '../copy';
import { Tooltip } from '../tooltip';
import {
    DESCRIPTION_COLUMNS,
    DESCRIPTION_COLUMNS_ITEM,
    DESCRIPTION_COLUMNS_TERM,
    DESCRIPTION_COPY,
    DESCRIPTION_DETAILS,
    DESCRIPTION_DETAILS_WRAP,
    DESCRIPTION_EMPTY,
    DESCRIPTION_INLINE,
    DESCRIPTION_INLINE_ITEM,
    DESCRIPTION_INLINE_TERM,
    DESCRIPTION_ROOT,
    DESCRIPTION_SR_ONLY,
    DESCRIPTION_STACKED,
    DESCRIPTION_STACKED_2,
    DESCRIPTION_STACKED_3,
    DESCRIPTION_STACKED_ITEM,
    DESCRIPTION_STACKED_TERM,
    DESCRIPTION_VALUE,
    DESCRIPTION_VALUE_MONO,
    DESCRIPTION_VALUE_WRAP,
} from './descriptionClasses';
import { valueText, type DescriptionItem } from './descriptionItem';

export type DescriptionListProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /**
     * The facts, in order. A value is drawn as text when it is a string, a number, a bigint or a
     * boolean; `null`, `undefined`, `''` and any other kind draw the empty mark and never throw.
     */
    items: DescriptionItem[];
    /**
     * `stacked` puts a label above its value; `columns` puts it left of it, one pair per row;
     * `inline` sets the pairs one after another on a line that wraps.
     */
    layout?: 'stacked' | 'columns' | 'inline';
    /**
     * How many columns the stacked list draws when its container is wide enough. The other
     * layouts ignore it.
     */
    columns?: 1 | 2 | 3;
    /**
     * Lets every value drawn as text wrap instead of being cut with an ellipsis. An item's own
     * `wrap` wins over it.
     */
    wrap?: boolean;
    /** Replaces the drawn value of one item. One that renders nothing falls back to the text. */
    value?: (item: DescriptionItem, index: number) => ReactNode;
};

/**
 * The cut value, a tab stop and a tooltip trigger only while the text is wider than its box. It
 * measures after every commit (the text may change at the same width) and whenever the element's
 * size changes.
 */
function Value({ text, mono }: { text: string; mono?: boolean }) {
    const [el, setEl] = useState<HTMLSpanElement | null>(null);
    const [cut, setCut] = useState(false);
    const ref = useCallback((node: HTMLSpanElement | null) => setEl(node), []);

    useLayoutEffect(() => {
        if (!el) return;
        const measure = (): void => setCut(el.scrollWidth > el.clientWidth);
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, [el, text]);

    return (
        <Tooltip
            disabled={!cut}
            trigger={
                <CutText
                    ref={ref}
                    data-slot="description-value"
                    tabIndex={cut ? 0 : undefined}
                    className={cn(DESCRIPTION_VALUE, mono && DESCRIPTION_VALUE_MONO)}
                >
                    {text}
                </CutText>
            }
            content={text}
        />
    );
}

/**
 * Label and value facts as a real description list: a `dl` whose pairs are `div`s of a `dt` and a
 * `dd`. Three layouts. `stacked` puts the label above the value and is the `record-fields` slot the
 * page density rules already shape, so `compact` and `dense` reach it with no rule of its own;
 * `columns` counts one, two or three columns by the width of the list's own container (22rem and
 * 36rem), never by the window's. `columns` puts the label left and the value right with a hairline
 * between rows, ignores page density, and falls back to stacked under 22rem of container width (a
 * container query cannot take a runtime value, so that width is fixed). `inline` puts pair after
 * pair on one line that wraps, for a few facts in a page header: the label beside its value, 6px
 * inside a pair and 20px between two. It ignores page density and `columns`. A pair is never wider
 * than the line, so a long value is cut there as in the other layouts.
 *
 * A string is drawn as it is, a number, bigint or boolean through `String()`. An empty value
 * (`null`, `undefined` or an empty string) prints a dash that assistive technology reads as "Not
 * set", and so does any other kind (an object, a `Date`, a function, a symbol): it is never
 * drawn and never throws. A long value is cut with an ellipsis on one line. Only while it is
 * actually cut, measured after mount and whenever the value's size changes, the value is a tab
 * stop and the trigger of a tooltip that holds the whole text, on focus and on hover. While the
 * value is cut the tooltip neither names nor describes it: the value is whole in the document and
 * reads as its own text, and either would be a second reading or a name its element may not carry. A value that
 * fits is neither focusable nor a tooltip trigger, and draws no hidden copy of its text. A value given through the `value` render prop is drawn
 * as given: it is not measured and has no tooltip; one that renders nothing falls back to the text.
 *
 * `wrap`, on the list or on one item (the item's wins, in both directions), lets a value drawn as
 * text wrap onto as many lines as it needs, broken anywhere a run without spaces would overflow,
 * instead of being cut. A wrapped value is never cut, so it is not measured, takes no tooltip and
 * is no tab stop; its row aligns to the start, so the copy button stays beside the first line. It
 * carries `data-wrap`, which the touch size reads to centre a one-line value on its copy button as
 * the unwrapped value is. A render-prop value is left as the caller drew it.
 *
 * `mono` on an item draws its text in the monospace face, for an identifier or a path, and wraps it
 * as `wrap` does; `wrap: false` beside it keeps one line, cut. The size stays the list's own, so the
 * page density still reaches it.
 *
 * `copy` draws a copy button after a value that is drawn as text (also beside a render-prop
 * value), named from the label ("Copy frame number"); `copyValue` is what it copies instead of the
 * drawn text. A failed copy says only that copying did not work: the button selects nothing, so it
 * names no keys.
 *
 * Nothing in the family listens for a consumer's events: `className` and any other attribute
 * land on the root.
 */
export function DescriptionList({
    items,
    layout = 'stacked',
    columns = 1,
    wrap = false,
    value: renderValue,
    className,
    ...rest
}: DescriptionListProps) {
    const labels = useFamilyLabels(DESCRIPTION_LIST_LABELS);
    const columned = layout === 'columns';
    const inline = layout === 'inline';

    return (
        <div
            {...rest}
            data-slot="description-list"
            className={cn(!inline && DESCRIPTION_ROOT, className)}
        >
            <dl
                data-slot={
                    inline ? 'description-inline' : columned ? 'description-rows' : 'record-fields'
                }
                className={
                    inline
                        ? DESCRIPTION_INLINE
                        : columned
                          ? DESCRIPTION_COLUMNS
                          : cn(
                                DESCRIPTION_STACKED,
                                columns === 2 && DESCRIPTION_STACKED_2,
                                columns === 3 && DESCRIPTION_STACKED_3,
                            )
                }
            >
                {items.map((item, index) => {
                    const custom = renderValue?.(item, index);
                    const text = valueText(item.value);
                    const drawn = hasContent(custom);
                    const wrapped = !drawn && text !== null && (item.wrap ?? (item.mono || wrap));
                    return (
                        <div
                            key={item.key ?? `${index}-${item.label}`}
                            data-slot="description-item"
                            className={
                                inline
                                    ? DESCRIPTION_INLINE_ITEM
                                    : columned
                                      ? DESCRIPTION_COLUMNS_ITEM
                                      : DESCRIPTION_STACKED_ITEM
                            }
                        >
                            <dt
                                data-slot="description-term"
                                className={
                                    inline
                                        ? DESCRIPTION_INLINE_TERM
                                        : columned
                                          ? DESCRIPTION_COLUMNS_TERM
                                          : DESCRIPTION_STACKED_TERM
                                }
                            >
                                {item.label}
                            </dt>
                            <dd
                                data-slot="description-details"
                                className={wrapped ? DESCRIPTION_DETAILS_WRAP : DESCRIPTION_DETAILS}
                            >
                                {drawn ? (
                                    custom
                                ) : text === null ? (
                                    <span
                                        data-slot="description-empty"
                                        className={DESCRIPTION_EMPTY}
                                    >
                                        <span aria-hidden="true">—</span>
                                        <span className={DESCRIPTION_SR_ONLY}>
                                            {labels.descriptionEmpty}
                                        </span>
                                    </span>
                                ) : wrapped ? (
                                    <span
                                        data-slot="description-value"
                                        data-wrap=""
                                        className={cn(
                                            DESCRIPTION_VALUE_WRAP,
                                            item.mono && DESCRIPTION_VALUE_MONO,
                                        )}
                                    >
                                        {item.mono ? <BreakText text={text} /> : text}
                                    </span>
                                ) : (
                                    <Value text={text} mono={item.mono} />
                                )}
                                {item.copy && text !== null ? (
                                    <CopyButton
                                        size="xs"
                                        value={item.copyValue ?? text}
                                        label={formatLabel(labels.descriptionCopy, {
                                            label: item.label,
                                        })}
                                        className={DESCRIPTION_COPY}
                                    />
                                ) : null}
                            </dd>
                        </div>
                    );
                })}
            </dl>
        </div>
    );
}
