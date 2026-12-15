import {
    DIFF_VIEW_LABELS,
    diffHunks,
    diffLines,
    formatHunkHeader,
    formatLabel,
    parseUnifiedDiff,
    splitDiffRows,
    type DiffLine,
    type DiffOp,
    type DiffRow,
} from '@noix-dev/brix-core';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ComponentPropsWithRef } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { Button } from '../button';
import { Callout } from '../callout';
import { SegmentedChoice } from '../segmented-choice';
import {
    DIFF_ADDED,
    DIFF_BODY,
    DIFF_CALLOUT,
    DIFF_COUNTS,
    DIFF_EMPTY,
    DIFF_FILLER,
    DIFF_FOLD,
    DIFF_FOLD_CARET,
    DIFF_GUTTER,
    DIFF_HUNK,
    DIFF_LIMIT,
    DIFF_LINE_SPLIT,
    DIFF_LINE_SPLIT_BARE,
    DIFF_LINE_UNIFIED,
    DIFF_LINE_UNIFIED_BARE,
    DIFF_MARKER,
    DIFF_META,
    DIFF_REGION,
    DIFF_REMOVED,
    DIFF_ROOT,
    DIFF_SPLIT_EDGE,
    DIFF_SPLIT_ROW,
    DIFF_SR_ONLY,
    DIFF_SURFACE,
    DIFF_TOOLBAR,
} from './diffClasses';
import type { DiffLayout } from './diffLayout';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type DiffViewProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** The old text; the family computes a line diff against `after`. */
    before?: string;
    /** The new text. */
    after?: string;
    /** A prepared unified diff; wins over `before` and `after`. */
    diff?: string;
    /** The region's name, such as "Changes to the service checklist". */
    label: string;
    /** The layout: `unified` or `split`. Give it and the caller owns it. */
    layout?: DiffLayout;
    /** The layout the diff starts on while it keeps its own. */
    defaultLayout?: DiffLayout;
    /** Called with the layout the reader chose. */
    onLayoutChange?: (layout: DiffLayout) => void;
    /** The layout switch and the counts above the surface. */
    toolbar?: boolean;
    /** The unchanged lines kept on either side of a change. */
    context?: number;
    /** The rows drawn before the first press of Show all. */
    visibleLines?: number;
    /** The cap: past this many changed lines a warning shows, and a press draws this many rows more. */
    maxLines?: number;
    /** The two gutters. */
    lineNumbers?: boolean;
};

interface Source {
    rows: DiffRow[];
    removed: number;
    added: number;
}

const count = (lines: DiffLine[]) => ({
    removed: lines.filter((line) => line.kind === 'removed').length,
    added: lines.filter((line) => line.kind === 'added').length,
});

const marker = (kind: DiffLine['kind']): string =>
    kind === 'removed' ? '−' : kind === 'added' ? '+' : ' ';
const number = (value: number | undefined): string => (value === undefined ? '' : String(value));
const opOf = (line: DiffLine): DiffOp | null => (line.kind === 'meta' ? null : line);

/**
 * Two versions of a text, line by line, on the code surface: the old and the new line numbers, a
 * marker that is part of the text, removed and added lines on a 10% wash of `--destructive` and
 * `--success` under the code ink, hunk headers, and runs of unchanged lines folded to a row that
 * opens them. The diff is computed in core (`diffLines`, a shortest edit script over lines, no
 * library), or read from a prepared unified diff (`diff`), which wins over `before` and `after`
 * (a development warning names the conflict). Neither, or two equal texts, draws "No changes".
 *
 * Nothing is told by colour alone: the marker (`−`, `+`, a space) is in the code ink and is
 * followed by a hidden "removed" or "added", and the gutters are hidden from assistive technology.
 * The surface is one scrolling `region` named by `label`, a tab stop with the recipe's ring on the
 * page; inside it the only stops are the fold rows, whose ring is inset in the code ink. A press
 * draws the run in its place, moves focus to the region (the button is gone) and says "14 lines
 * shown" in a polite status line. A prepared diff has only what its hunks carry, so it has no folds.
 *
 * At most `visibleLines` rows (lines, headers and folds) are drawn, with "Showing N of M lines."
 * below the surface and a button that draws more: "Show all" when the next step reaches the end,
 * "Show N more" when it does not. The first step lifts the limit to `maxLines` rows and each one
 * after it by `maxLines` again, so held-back rows are always one press away; the press moves focus
 * to the region and says how many lines it drew. Past `maxLines` changed lines a warning above the
 * surface says the diff is too large, with the real count. Two texts are diffed in core within a
 * bound on the search's distance (`maxLines`) and on its work; past either, the region between the
 * common start and end is one removal and one addition, and a note above the surface says the
 * comparison was simplified. The line diff runs when the texts or `maxLines` change, never on an
 * unfold.
 *
 * `split` draws old on the left and new on the right, removals paired against additions, with an
 * empty filler opposite an unmatched line. For assistive technology each half's marker carries a
 * hidden word naming its side ("old removed", "new added"), and an unchanged line is read once: its
 * old half says "old and new" and its new half is hidden (`aria-hidden`). Not heard in a screen
 * reader. Below 40rem of the root's own width (measured with a
 * `ResizeObserver` once mounted; none means wide) it draws unified, and the layout switch still
 * shows the reader's choice. `className` and any other prop land on the root. The family listens
 * for nothing on the root; its listeners are on the fold rows, the Show all button and the layout
 * switch.
 */
export function DiffView({
    before,
    after,
    diff,
    label,
    layout: layoutProp,
    defaultLayout = 'unified',
    onLayoutChange,
    toolbar = true,
    context = 3,
    visibleLines = 400,
    maxLines = 20000,
    lineNumbers = true,
    className,
    ...rest
}: DiffViewProps) {
    const labels = useFamilyLabels(DIFF_VIEW_LABELS);
    const [layout, setLayout] = useControllableState<DiffLayout>({
        value: layoutProp,
        defaultValue: defaultLayout,
        onChange: onLayoutChange,
    });
    const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
    // How many rows a press of Show all or Show more has lifted the limit to; `null` before any.
    const [reach, setReach] = useState<number | null>(null);
    const [status, setStatus] = useState('');
    const [wide, setWide] = useState(true);
    // Set by a fold row's press; the region takes focus once the run is drawn and the row is gone.
    const focusRegion = useRef(false);
    const rootRef = useRef<HTMLDivElement | null>(null);
    const regionRef = useRef<HTMLDivElement | null>(null);

    // A new text starts closed again: folds and the lifted limit belong to the text they opened.
    const [inputs, setInputs] = useState({ before, after, diff });
    if (inputs.before !== before || inputs.after !== after || inputs.diff !== diff) {
        setInputs({ before, after, diff });
        setOpen(new Set());
        setReach(null);
    }

    const both = diff !== undefined && (before !== undefined || after !== undefined);
    useEffect(() => {
        if (both && process.env.NODE_ENV !== 'production') {
            console.warn(
                'Warning: `DiffView` was given `diff` and `before`/`after`; it draws `diff`. ' +
                    'Give one of the two.',
            );
        }
    }, [both]);

    const computedDiff = useMemo(
        () =>
            diff === undefined && (before !== undefined || after !== undefined)
                ? diffLines(before ?? '', after ?? '', { limit: maxLines })
                : null,
        [before, after, diff, maxLines],
    );
    const computedOps = computedDiff?.ops ?? null;
    const simplified = computedDiff?.approximate === true;
    const source = useMemo<Source>(() => {
        if (diff !== undefined) {
            const { hunks } = parseUnifiedDiff(diff);
            return {
                rows: hunks.flatMap((hunk): DiffRow[] => [
                    { kind: 'hunk', hunk },
                    ...hunk.lines.map((line): DiffRow => ({ kind: 'line', line })),
                ]),
                ...count(hunks.flatMap((hunk) => hunk.lines)),
            };
        }
        if (computedOps === null) return { rows: [], removed: 0, added: 0 };
        return { rows: diffHunks(computedOps, { context, open }), ...count(computedOps) };
    }, [diff, computedOps, context, open]);

    useLayoutEffect(() => {
        const root = rootRef.current;
        if (typeof ResizeObserver === 'undefined' || !root) return;
        const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
        const observer = new ResizeObserver((entries) => {
            const width = entries[entries.length - 1]?.contentRect.width;
            if (width !== undefined) setWide(width >= 40 * rem);
        });
        observer.observe(root);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!focusRegion.current) return;
        focusRegion.current = false;
        regionRef.current?.focus();
    });

    const changed = source.removed + source.added;
    const empty =
        changed === 0 &&
        !source.rows.some((row) => row.kind === 'line' && row.line.kind === 'meta');
    const capped = changed > maxLines;
    const limit = reach ?? Math.min(visibleLines, maxLines);
    const drawn = source.rows.slice(0, limit);
    const cut = drawn.length < source.rows.length;
    const split = layout === 'split' && wide;
    // Where the next press takes the limit: to `maxLines` first, then `maxLines` further each time.
    const nextReach = Math.min(source.rows.length, limit < maxLines ? maxLines : limit + maxLines);
    const moreLabel =
        nextReach >= source.rows.length
            ? labels.diffViewShowAll
            : formatLabel(labels.diffViewShowMore, { count: nextReach - drawn.length });

    // A message equal to the last one changes nothing in the document and so is not announced
    // again: it takes or loses a zero-width mark, as the copy family's does.
    const say = (text: string) => setStatus((now) => (now === text ? text + '\u200B' : text));

    const unfold = (id: string, lines: number, index: number) => {
        setOpen((previous) => new Set([...previous, id]));
        // The run is drawn from the fold's place, up to the limit: say what is drawn, not the run.
        say(formatLabel(labels.diffViewLinesShown, { count: Math.min(lines, limit - index) }));
        focusRegion.current = true;
    };

    const showMore = () => {
        setReach(nextReach);
        say(formatLabel(labels.diffViewLinesShown, { count: nextReach - drawn.length }));
        focusRegion.current = true;
    };

    const lineClass = (kind: DiffLine['kind'], half: boolean): string =>
        cn(
            half
                ? lineNumbers
                    ? DIFF_LINE_SPLIT
                    : DIFF_LINE_SPLIT_BARE
                : lineNumbers
                  ? DIFF_LINE_UNIFIED
                  : DIFF_LINE_UNIFIED_BARE,
            kind === 'removed' && DIFF_REMOVED,
            kind === 'added' && DIFF_ADDED,
            kind === 'meta' && DIFF_META,
        );

    const hiddenWord = (kind: DiffLine['kind']): string =>
        kind === 'removed' ? labels.diffViewRemoved : labels.diffViewAdded;
    // The hidden words of a split half: its side and its change, or "old and new" on a kept line.
    const sideWords = (kind: DiffLine['kind'], which: 'old' | 'new'): string =>
        kind === 'kept'
            ? labels.diffViewBoth
            : `${which === 'old' ? labels.diffViewOld : labels.diffViewNew} ${hiddenWord(kind)}`;

    const metaLine = (text: string, key: number) => (
        <div
            key={key}
            data-slot="diff-view-line"
            data-kind="meta"
            className={lineClass('meta', true)}
        >
            {lineNumbers ? (
                <span data-slot="diff-view-gutter" aria-hidden="true" className={DIFF_GUTTER} />
            ) : null}
            <span data-slot="diff-view-marker" className={DIFF_MARKER}>
                {' '}
            </span>
            <span>{text}</span>
        </div>
    );

    const side = (op: DiffOp | null, which: 'old' | 'new') =>
        op === null ? (
            <div
                key={which}
                data-slot="diff-view-filler"
                aria-hidden="true"
                className={cn(DIFF_FILLER, which === 'new' && DIFF_SPLIT_EDGE)}
            />
        ) : (
            <div
                key={which}
                data-slot="diff-view-line"
                data-kind={op.kind}
                aria-hidden={which === 'new' && op.kind === 'kept' ? 'true' : undefined}
                className={cn(lineClass(op.kind, true), which === 'new' && DIFF_SPLIT_EDGE)}
            >
                {lineNumbers ? (
                    <span data-slot="diff-view-gutter" aria-hidden="true" className={DIFF_GUTTER}>
                        {number(which === 'old' ? op.oldLine : op.newLine)}
                    </span>
                ) : null}
                <span data-slot="diff-view-marker" className={DIFF_MARKER}>
                    {marker(op.kind)}
                    <span className={DIFF_SR_ONLY}>{sideWords(op.kind, which)}</span>
                </span>
                <span>{op.text}</span>
            </div>
        );

    let body;
    if (empty) {
        body = <div className={DIFF_EMPTY}>{labels.diffViewNoChanges}</div>;
    } else if (split) {
        body = (
            <div className={DIFF_BODY}>
                {splitDiffRows(drawn).map((row, index) => {
                    if (row.kind === 'hunk') {
                        const { hunk } = row;
                        return (
                            <div key={index} data-slot="diff-view-hunk" className={DIFF_SPLIT_ROW}>
                                <span className={DIFF_HUNK}>
                                    {hunk.header ??
                                        `@@ -${hunk.oldStart},${hunk.oldCount} @@${hunk.section ? ` ${hunk.section}` : ''}`}
                                </span>
                                <span className={cn(DIFF_HUNK, DIFF_SPLIT_EDGE)}>
                                    {hunk.header === undefined
                                        ? `@@ +${hunk.newStart},${hunk.newCount} @@`
                                        : ''}
                                </span>
                            </div>
                        );
                    }
                    if (row.kind === 'fold') {
                        return (
                            <button
                                key={index}
                                type="button"
                                data-slot="diff-view-fold"
                                aria-expanded="false"
                                className={DIFF_FOLD}
                                onClick={() => unfold(row.id, row.count, index)}
                            >
                                <CaretGlyph direction="right" className={DIFF_FOLD_CARET} />
                                {formatLabel(labels.diffViewShowUnchanged, { count: row.count })}
                            </button>
                        );
                    }
                    if (row.kind === 'meta') return metaLine(row.text, index);
                    return (
                        <div key={index} data-slot="diff-view-row" className={DIFF_SPLIT_ROW}>
                            {side(row.old, 'old')}
                            {side(row.new, 'new')}
                        </div>
                    );
                })}
            </div>
        );
    } else {
        body = (
            <div className={DIFF_BODY}>
                {drawn.map((row, index) => {
                    if (row.kind === 'hunk') {
                        return (
                            <span key={index} data-slot="diff-view-hunk" className={DIFF_HUNK}>
                                {formatHunkHeader(row.hunk)}
                            </span>
                        );
                    }
                    if (row.kind === 'fold') {
                        return (
                            <button
                                key={index}
                                type="button"
                                data-slot="diff-view-fold"
                                aria-expanded="false"
                                className={DIFF_FOLD}
                                onClick={() => unfold(row.id, row.count, index)}
                            >
                                <CaretGlyph direction="right" className={DIFF_FOLD_CARET} />
                                {formatLabel(labels.diffViewShowUnchanged, { count: row.count })}
                            </button>
                        );
                    }
                    const { line } = row;
                    return (
                        <div
                            key={index}
                            data-slot="diff-view-line"
                            data-kind={line.kind}
                            className={lineClass(line.kind, false)}
                        >
                            {lineNumbers ? (
                                <Fragment>
                                    <span
                                        data-slot="diff-view-gutter"
                                        aria-hidden="true"
                                        className={DIFF_GUTTER}
                                    >
                                        {number(opOf(line)?.oldLine)}
                                    </span>
                                    <span
                                        data-slot="diff-view-gutter"
                                        aria-hidden="true"
                                        className={DIFF_GUTTER}
                                    >
                                        {number(opOf(line)?.newLine)}
                                    </span>
                                </Fragment>
                            ) : null}
                            <span data-slot="diff-view-marker" className={DIFF_MARKER}>
                                {marker(line.kind)}
                                {line.kind === 'removed' || line.kind === 'added' ? (
                                    <span className={DIFF_SR_ONLY}>{hiddenWord(line.kind)}</span>
                                ) : null}
                            </span>
                            <span>{line.text}</span>
                        </div>
                    );
                })}
            </div>
        );
    }

    return (
        <div
            ref={rootRef}
            {...rest}
            data-slot="diff-view"
            data-layout={split ? 'split' : 'unified'}
            className={cn(DIFF_ROOT, className)}
        >
            {toolbar ? (
                <div data-slot="diff-view-toolbar" className={DIFF_TOOLBAR}>
                    <SegmentedChoice
                        value={layout}
                        onValueChange={(value) => setLayout(value as DiffLayout)}
                        options={[
                            { value: 'unified', label: labels.diffViewUnified },
                            { value: 'split', label: labels.diffViewSplit },
                        ]}
                        groupLabel={labels.diffViewLayout}
                    />
                    {empty ? null : (
                        <span data-slot="diff-view-counts" className={DIFF_COUNTS}>
                            {formatLabel(labels.diffViewCounts, {
                                removed: source.removed,
                                added: source.added,
                            })}
                        </span>
                    )}
                </div>
            ) : null}
            {capped || simplified ? (
                <div data-slot="diff-view-callout" className={DIFF_CALLOUT}>
                    <Callout
                        tone="warning"
                        title={capped ? labels.diffViewTooLarge : labels.diffViewSimplified}
                    >
                        {capped
                            ? formatLabel(labels.diffViewTooLargeText, {
                                  total: changed,
                                  max: maxLines,
                              })
                            : null}
                        {capped && simplified ? ' ' : null}
                        {simplified ? labels.diffViewSimplifiedText : null}
                    </Callout>
                </div>
            ) : null}
            <div data-slot="diff-view-surface" className={DIFF_SURFACE}>
                <div
                    ref={regionRef}
                    role="region"
                    aria-label={label}
                    tabIndex={0}
                    className={DIFF_REGION}
                >
                    {body}
                </div>
                <span data-slot="diff-view-status" role="status" className={DIFF_SR_ONLY}>
                    {status}
                </span>
            </div>
            {!empty && cut ? (
                <div data-slot="diff-view-limit" className={DIFF_LIMIT}>
                    <span className={DIFF_COUNTS}>
                        {formatLabel(labels.diffViewShowing, {
                            shown: drawn.length,
                            total: source.rows.length,
                        })}
                    </span>
                    <Button variant="outline" size="sm" onClick={showMore}>
                        {moreLabel}
                    </Button>
                </div>
            ) : null}
        </div>
    );
}
