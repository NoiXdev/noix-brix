import { CHANGE_DIFF_LABELS, formatLabel } from '@noix-dev/brix-core';
import { Fragment, useCallback, useId, useLayoutEffect, useState } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { ArrowRightIcon } from '../icon';
import {
    CHANGE_AFTER,
    CHANGE_ARROW,
    CHANGE_BEFORE,
    CHANGE_CHANGE,
    CHANGE_CLAMP,
    CHANGE_EMPTY,
    CHANGE_FIELD,
    CHANGE_KEPT,
    CHANGE_LIST_INLINE,
    CHANGE_LIST_ROWS,
    CHANGE_REST_INLINE,
    CHANGE_REST_ROWS,
    CHANGE_ROOT_INLINE,
    CHANGE_ROOT_ROWS,
    CHANGE_ROW_INLINE,
    CHANGE_ROW_ROWS,
    CHANGE_SEPARATOR,
    CHANGE_SR_ONLY,
    CHANGE_TOGGLE,
} from './changeClasses';
import { entryKey, entryText, isUnchanged, listTexts, valueText } from './changeEntry';
import type { ChangeEntry, ChangeList } from './changeEntry';

export type ChangeDiffProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /**
     * The changed fields, in order. A side is drawn as text when it is a string, a number, a bigint
     * or a boolean; `null`, `undefined`, `''` and any other kind are drawn as empty and never throw.
     */
    changes: ChangeEntry[];
    /** `rows` puts each field left of its values; `inline` runs them on one line. */
    layout?: 'rows' | 'inline';
    /** How many drawn entries to show; the rest becomes "and N more", alone at 0. All when unset. */
    limit?: number;
    /** Replaces the drawn old value of one entry. One that renders nothing falls back to the text. */
    before?: (change: ChangeEntry, index: number) => ReactNode;
    /** Replaces the drawn new value of one entry. */
    after?: (change: ChangeEntry, index: number) => ReactNode;
};

interface DrawnRow {
    key: string;
    entry: ChangeEntry;
    list: ChangeList | null;
    before: ReactNode;
    after: ReactNode;
}

type ListItem = { text: string; kind: 'kept' | 'removed' | 'added' };

/** The items of a list change in the order they are drawn, each with how it is drawn. */
function listItems(list: ChangeList): ListItem[] {
    return [
        ...listTexts(list.kept).map((text) => ({ text, kind: 'kept' as const })),
        ...listTexts(list.removed).map((text) => ({ text, kind: 'removed' as const })),
        ...listTexts(list.added).map((text) => ({ text, kind: 'added' as const })),
    ];
}

/**
 * One row. A string row of the rows form is cut to two lines, and the row measures itself after
 * every commit (the text may change at the same width) and whenever its values' size changes. A
 * value whose cut is lifted is not measured again: with the clamp off it always fits, and the
 * toggle has to stay to put the cut back. New text under the same key puts the cut back and is
 * measured afresh; a row that leaves takes its state with it.
 */
function Row({ row, inline }: { row: DrawnRow; inline: boolean }) {
    const labels = useFamilyLabels(CHANGE_DIFF_LABELS);
    const clampable = !inline && !row.list;
    const [el, setEl] = useState<HTMLSpanElement | null>(null);
    const [cut, setCut] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const ref = useCallback((node: HTMLSpanElement | null) => setEl(node), []);
    const fieldId = useId();
    // State derived from the row's text, set during render: new text is cut and measured again.
    const text = entryText(row.entry);
    const [drawnText, setDrawnText] = useState(text);
    if (drawnText !== text) {
        setDrawnText(text);
        setExpanded(false);
        setCut(false);
    }

    useLayoutEffect(() => {
        if (!el || !clampable || expanded) return;
        const measure = (): void => setCut(el.scrollHeight > el.clientHeight);
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    });

    const beforeText = valueText(row.entry.before);
    const afterText = valueText(row.entry.after);
    const beforeShown = row.before !== null || beforeText !== null;
    const afterShown = row.after !== null || afterText !== null;

    return (
        <div data-slot="change-diff-row" className={inline ? CHANGE_ROW_INLINE : CHANGE_ROW_ROWS}>
            <dt id={fieldId} data-slot="change-diff-field" className={CHANGE_FIELD}>
                {row.entry.field}
            </dt>
            <dd data-slot="change-diff-change" className={CHANGE_CHANGE}>
                <span
                    ref={ref}
                    data-slot="change-diff-values"
                    className={clampable && !expanded ? CHANGE_CLAMP : undefined}
                >
                    {row.list ? (
                        listItems(row.list).map((item, at) => (
                            <Fragment key={`${item.kind}-${at}`}>
                                {at > 0 ? (
                                    <>
                                        <span aria-hidden="true" className={CHANGE_SEPARATOR}>
                                            ·
                                        </span>
                                        <span className={CHANGE_SR_ONLY}>; </span>
                                    </>
                                ) : null}
                                {item.kind === 'kept' ? (
                                    <span className={CHANGE_KEPT}>{item.text}</span>
                                ) : item.kind === 'removed' ? (
                                    <del data-slot="change-diff-before" className={CHANGE_BEFORE}>
                                        <span aria-hidden="true">− </span>
                                        <span className={CHANGE_SR_ONLY}>
                                            {`${labels.changeRemoved} `}
                                        </span>
                                        {item.text}
                                    </del>
                                ) : (
                                    <ins data-slot="change-diff-after" className={CHANGE_AFTER}>
                                        <span aria-hidden="true">+ </span>
                                        <span className={CHANGE_SR_ONLY}>
                                            {`${labels.changeAdded} `}
                                        </span>
                                        {item.text}
                                    </ins>
                                )}
                            </Fragment>
                        ))
                    ) : (
                        <>
                            <span className={CHANGE_SR_ONLY}>{`${labels.changeFrom} `}</span>
                            {beforeShown ? (
                                <del data-slot="change-diff-before" className={CHANGE_BEFORE}>
                                    {row.before ?? beforeText}
                                </del>
                            ) : (
                                <span data-slot="change-diff-empty" className={CHANGE_EMPTY}>
                                    {labels.changeEmpty}
                                </span>
                            )}
                            <ArrowRightIcon
                                data-slot="change-diff-arrow"
                                className={CHANGE_ARROW}
                            />
                            <span className={CHANGE_SR_ONLY}>{` ${labels.changeTo} `}</span>
                            {afterShown ? (
                                <ins data-slot="change-diff-after" className={CHANGE_AFTER}>
                                    {row.after ?? afterText}
                                </ins>
                            ) : (
                                <span data-slot="change-diff-empty" className={CHANGE_EMPTY}>
                                    {labels.changeEmpty}
                                </span>
                            )}
                        </>
                    )}
                </span>
                {clampable && cut ? (
                    <button
                        type="button"
                        data-slot="change-diff-toggle"
                        className={CHANGE_TOGGLE}
                        aria-expanded={expanded}
                        aria-describedby={fieldId}
                        onClick={() => setExpanded((on) => !on)}
                    >
                        {expanded ? labels.changeShowLess : labels.changeShowMore}
                    </button>
                ) : null}
            </dd>
        </div>
    );
}

/**
 * What a field was and what it is now, one row per field, for a history entry. The caller passes
 * values already formatted; nothing is diffed inside the family, not even inside a long text.
 *
 * It is a real description list: the field is the `dt`, the change is the `dd`, the old value a
 * `del` and the new one an `ins`. Nothing is told by colour alone: the old value is struck
 * through, an arrow separates the two, and hidden words from the label contract make it a
 * sentence for a screen reader ("Status: from Waiting for part to Ready"). A string is drawn as it
 * is and a number, bigint or boolean through `String()`. A side with no value (`null`,
 * `undefined` or an empty string) is the word "empty" in italics, not a dash, and so is a side of
 * any other kind (an object, a `Date`, a function, a symbol): it is never drawn and never throws.
 * Two sides are compared as they are drawn, so `5` and `'5'` are no change.
 *
 * An entry that did not change is not drawn: both sides empty, two equal strings, or a `list`
 * with nothing removed and nothing added. An entry with a `before` or `after` render prop value
 * is always drawn. When nothing is left to draw the component renders `null`. `limit` counts the
 * entries that are drawn, and the rest is a line, "and 2 more"; at a limit of 0 the line is all
 * that is drawn. The render props are called for every entry, those beyond `limit` included,
 * because an entry with a render-prop value is always drawn and so counts toward it.
 *
 * A `list` is for a list-valued field and wins over `before` and `after`: kept items are plain,
 * removed ones are struck through with a minus and added ones are bold with a plus, each with a
 * hidden "removed" or "added" before it, separated by dots. An item is drawn as a side is, and an
 * item that would be empty is left out. It has no arrow, and the render props do not apply to it.
 *
 * `layout="rows"` is the default: the field on the left (stacked above under 22rem of the
 * component's own width), the values on the right. A value that is cut to two lines, measured
 * after mount and whenever the value's size changes, gets a "Show more" button of its own that lifts
 * the cut, described by its field; one that fits has none. A row whose text changes, or that
 * leaves and comes back, is cut again. `layout="inline"` is for a table cell: the field and its values
 * on one line, never cut.
 *
 * `className` and any other attribute land on the root. The family listens for nothing on the
 * root; the toggle is the one listener, on a part inside it.
 */
export function ChangeDiff({
    changes,
    layout = 'rows',
    limit,
    before,
    after,
    className,
    ...rest
}: ChangeDiffProps) {
    const labels = useFamilyLabels(CHANGE_DIFF_LABELS);
    const inline = layout === 'inline';

    const drawn: DrawnRow[] = [];
    changes.forEach((entry, index) => {
        const key = entryKey(entry, index);
        if (entry.list) {
            if (isUnchanged(entry)) return;
            drawn.push({ key, entry, list: entry.list, before: null, after: null });
            return;
        }
        const custom = (render: ChangeDiffProps['before']): ReactNode => {
            const node = render?.(entry, index);
            return hasContent(node) ? node : null;
        };
        const beforeNode = custom(before);
        const afterNode = custom(after);
        if (beforeNode === null && afterNode === null && isUnchanged(entry)) return;
        drawn.push({ key, entry, list: null, before: beforeNode, after: afterNode });
    });
    if (drawn.length === 0) return null;

    const cap =
        limit === undefined || !Number.isFinite(limit)
            ? drawn.length
            : Math.max(0, Math.floor(limit));
    const left = Math.max(0, drawn.length - cap);

    return (
        <div
            {...rest}
            data-slot="change-diff"
            className={cn(inline ? CHANGE_ROOT_INLINE : CHANGE_ROOT_ROWS, className)}
        >
            {cap > 0 ? (
                <dl
                    data-slot="change-diff-list"
                    className={inline ? CHANGE_LIST_INLINE : CHANGE_LIST_ROWS}
                >
                    {drawn.slice(0, cap).map((row) => (
                        <Row key={row.key} row={row} inline={inline} />
                    ))}
                </dl>
            ) : null}
            {left > 0 ? (
                <span
                    data-slot="change-diff-rest"
                    className={inline ? CHANGE_REST_INLINE : CHANGE_REST_ROWS}
                >
                    {formatLabel(labels.changeRest, { count: left })}
                </span>
            ) : null}
        </div>
    );
}
