import { formatLabel } from '@noix-dev/brix-core';
import { Fragment, useCallback, useLayoutEffect, useState } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useUiLabels } from '../../labels';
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
import { entryKey, isEmptyValue, isUnchanged } from './changeEntry';
import type { ChangeEntry, ChangeList } from './changeEntry';

export type ChangeDiffProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** The changed fields, in order. */
    changes: ChangeEntry[];
    /** `rows` puts each field left of its values; `inline` runs them on one line. */
    layout?: 'rows' | 'inline';
    /** How many drawn entries to show; the rest becomes "and N more". All when unset. */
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
        ...(list.kept ?? []).map((text) => ({ text, kind: 'kept' as const })),
        ...(list.removed ?? []).map((text) => ({ text, kind: 'removed' as const })),
        ...(list.added ?? []).map((text) => ({ text, kind: 'added' as const })),
    ];
}

/**
 * One row. A string row of the rows form is cut to two lines, and the row measures itself after
 * every commit (the text may change at the same width) and whenever its values' size changes. A
 * value whose cut is lifted is not measured again: with the clamp off it always fits, and the
 * toggle has to stay to put the cut back.
 */
function Row({ row, inline }: { row: DrawnRow; inline: boolean }) {
    const labels = useUiLabels();
    const clampable = !inline && !row.list;
    const [el, setEl] = useState<HTMLSpanElement | null>(null);
    const [cut, setCut] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const ref = useCallback((node: HTMLSpanElement | null) => setEl(node), []);

    useLayoutEffect(() => {
        if (!el || !clampable || expanded) return;
        const measure = (): void => setCut(el.scrollHeight > el.clientHeight);
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    });

    const beforeShown = row.before !== null || !isEmptyValue(row.entry.before);
    const afterShown = row.after !== null || !isEmptyValue(row.entry.after);

    return (
        <div data-slot="change-diff-row" className={inline ? CHANGE_ROW_INLINE : CHANGE_ROW_ROWS}>
            <dt data-slot="change-diff-field" className={CHANGE_FIELD}>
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
                                    {row.before ?? row.entry.before}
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
                                    {row.after ?? row.entry.after}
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
 * sentence for a screen reader ("Status: from Waiting for part to Ready"). A side with no value
 * (`null`, `undefined` or an empty string) is the word "empty" in italics, not a dash.
 *
 * An entry that did not change is not drawn: both sides empty, two equal strings, or a `list`
 * with nothing removed and nothing added. An entry with a `before` or `after` render prop value
 * is always drawn. When nothing is left to draw the component renders `null`. `limit` counts the
 * entries that are drawn, and the rest is a line, "and 2 more".
 *
 * A `list` is for a list-valued field and wins over `before` and `after`: kept items are plain,
 * removed ones are struck through with a minus and added ones are bold with a plus, each with a
 * hidden "removed" or "added" before it, separated by dots. It has no arrow, and the render props
 * do not apply to it.
 *
 * `layout="rows"` is the default: the field on the left (stacked above under 22rem of the
 * component's own width), the values on the right. A value that is cut to two lines, measured
 * after mount and whenever the value's size changes, gets a "Show more" button of its own that lifts
 * the cut; one that fits has none. `layout="inline"` is for a table cell: the field and its values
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
    const labels = useUiLabels();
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
            <dl
                data-slot="change-diff-list"
                className={inline ? CHANGE_LIST_INLINE : CHANGE_LIST_ROWS}
            >
                {drawn.slice(0, cap).map((row) => (
                    <Row key={row.key} row={row} inline={inline} />
                ))}
            </dl>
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
