import {
    formatJsonPath,
    formatLabel,
    initialCollapsed,
    jsonLines,
    jsonText,
    matchJsonPath,
    parseJsonPath,
    type JsonLine,
    type JsonPath,
    type JsonViewerMask,
} from '@noix-dev/brix-core';
import { Fragment, useMemo, useState } from 'react';
import type { ComponentPropsWithRef, CSSProperties } from 'react';
import { useUiLabels } from '../../labels';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { CopyButton } from '../copy';
import { LockIcon } from '../icon';
import {
    JSON_ACTIONS,
    JSON_BODY,
    JSON_CARET,
    JSON_CARET_CLOSED,
    JSON_COPY,
    JSON_COUNT,
    JSON_FOLD,
    JSON_GUTTER,
    JSON_LINE,
    JSON_MASKED,
    JSON_MASKED_ICON,
    JSON_REGION,
    JSON_ROOT,
    JSON_TOKENS,
} from './jsonClasses';

export type JsonViewerProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** The parsed value. */
    value: unknown;
    /** The scrolling region's name ("Job payload, JSON"). */
    label: string;
    /** Paths that start folded, in the path syntax, or a depth: `2` folds below level two. */
    initiallyCollapsed?: string[] | number;
    /** Paths whose value is never drawn; `*` as a segment matches any one key or index. */
    maskedPaths?: string[];
    /** A predicate: a value is masked when it or `maskedPaths` names it. */
    isMasked?: JsonViewerMask;
    /** Draws the gutter. */
    lineNumbers?: boolean;
    /** Draws the copy buttons. */
    copyable?: boolean;
};

/**
 * A parsed JSON value on the code surface: keys, strings and numbers in the syntax roles, a fold on
 * every non-empty object and array, and values that are never drawn.
 *
 * WHAT THE CALLER OWES. `value` is already parsed; a string is drawn as a string, never parsed.
 * `maskedPaths` and `isMasked` name the values that are never drawn; a masked value is not read
 * beyond the predicate, and no line above it offers Copy value, so the clipboard cannot carry what
 * the page does not show. The fold state is the family's own: `initiallyCollapsed` is read when
 * the viewer mounts and again when `value` is replaced, and a folded subtree is not mounted, which
 * keeps its buttons out of the Tab sequence. Nothing else is windowed.
 *
 * The region is one tab stop with the page's outset ring; inside it, per line, the fold button and
 * the copy buttons, each with an inset ring in the code ink. Other props land on the root, where
 * the family has no handler of its own.
 */
export function JsonViewer({
    value,
    label,
    initiallyCollapsed,
    maskedPaths,
    isMasked,
    lineNumbers = true,
    copyable = true,
    className,
    style,
    ...rest
}: JsonViewerProps) {
    const labels = useUiLabels();
    // The folds are read again when the value is replaced, as state derived during render.
    const [folds, setFolds] = useState(() => ({
        value,
        collapsed: initialCollapsed(value, initiallyCollapsed),
    }));
    let collapsed = folds.collapsed;
    if (!Object.is(folds.value, value)) {
        collapsed = initialCollapsed(value, initiallyCollapsed);
        setFolds({ value, collapsed });
    }

    const patterns = useMemo(
        () => (maskedPaths ?? []).map((path) => parseJsonPath(path)),
        [maskedPaths],
    );

    const lines = jsonLines(value, {
        collapsed,
        isMasked: (path: JsonPath, node: unknown) =>
            patterns.some((pattern) => matchJsonPath(pattern, path)) ||
            (isMasked?.(path, node) ?? false),
        countText: ({ kind, n }) =>
            kind === 'items'
                ? n === 1
                    ? labels.jsonViewerItem
                    : formatLabel(labels.jsonViewerItems, { count: n })
                : n === 1
                  ? labels.jsonViewerKey
                  : formatLabel(labels.jsonViewerKeys, { count: n }),
        maskedText: labels.jsonViewerMasked,
        circularText: labels.jsonViewerCircular,
    });

    const gutter = lineNumbers ? `${String(lines.length).length + 2}ch` : '0px';
    const pathName = (path: JsonPath) =>
        path.length === 0 ? labels.jsonViewerRoot : formatJsonPath(path);

    const toggle = (line: JsonLine) => {
        const key = formatJsonPath(line.path);
        const next = new Set(collapsed);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        setFolds({ value, collapsed: next });
    };

    return (
        <div
            {...rest}
            data-slot="json-viewer"
            className={cn(JSON_ROOT, className)}
            style={{ ...style, '--json-gutter': gutter } as CSSProperties}
        >
            <div
                data-slot="json-viewer-region"
                role="region"
                tabIndex={0}
                aria-label={label}
                className={JSON_REGION}
            >
                <div className={JSON_BODY}>
                    {lines.map((line, index) => (
                        <div
                            key={`${formatJsonPath(line.path)}|${line.closing ? 'close' : 'open'}`}
                            data-slot="json-viewer-line"
                            data-path={formatJsonPath(line.path)}
                            className={JSON_LINE}
                        >
                            {lineNumbers ? (
                                <span
                                    data-slot="json-viewer-gutter"
                                    aria-hidden="true"
                                    className={JSON_GUTTER}
                                >
                                    {index + 1}
                                </span>
                            ) : (
                                <span aria-hidden="true" />
                            )}
                            <span>
                                {line.fold ? (
                                    <button
                                        type="button"
                                        data-slot="json-viewer-fold"
                                        aria-expanded={line.fold === 'open' ? 'true' : 'false'}
                                        aria-label={formatLabel(
                                            line.fold === 'open'
                                                ? labels.jsonViewerCollapse
                                                : labels.jsonViewerExpand,
                                            { path: pathName(line.path) },
                                        )}
                                        className={JSON_FOLD}
                                        onClick={() => toggle(line)}
                                    >
                                        <CaretGlyph
                                            direction="down"
                                            className={cn(
                                                JSON_CARET,
                                                line.fold === 'closed' && JSON_CARET_CLOSED,
                                            )}
                                        />
                                    </button>
                                ) : null}
                            </span>
                            <span>
                                {'  '.repeat(line.depth)}
                                {line.tokens.map((token, i) =>
                                    token.kind === 'masked' ? (
                                        <span
                                            key={i}
                                            data-slot="json-viewer-masked"
                                            className={JSON_MASKED}
                                        >
                                            <LockIcon className={JSON_MASKED_ICON} />
                                            {token.text}
                                        </span>
                                    ) : token.kind === 'count' ? (
                                        <span
                                            key={i}
                                            data-slot="json-viewer-count"
                                            className={JSON_COUNT}
                                        >
                                            {token.text}
                                        </span>
                                    ) : JSON_TOKENS[token.kind] ? (
                                        <span key={i} className={JSON_TOKENS[token.kind]}>
                                            {token.text}
                                        </span>
                                    ) : (
                                        <Fragment key={i}>{token.text}</Fragment>
                                    ),
                                )}
                            </span>
                            {copyable && (line.copyValue || line.copyPath) ? (
                                <span data-slot="json-viewer-actions" className={JSON_ACTIONS}>
                                    {line.copyValue ? (
                                        <CopyButton
                                            surface="code"
                                            size="xs"
                                            label={
                                                line.path.length === 0
                                                    ? labels.jsonViewerCopyDocument
                                                    : formatLabel(labels.jsonViewerCopyValue, {
                                                          path: pathName(line.path),
                                                      })
                                            }
                                            getValue={() => jsonText(line.value)}
                                            className={JSON_COPY}
                                        />
                                    ) : null}
                                    {line.copyPath ? (
                                        <CopyButton
                                            surface="code"
                                            size="xs"
                                            label={formatLabel(labels.jsonViewerCopyPath, {
                                                path: pathName(line.path),
                                            })}
                                            value={formatJsonPath(line.path)}
                                            className={JSON_COPY}
                                        />
                                    ) : null}
                                </span>
                            ) : null}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
