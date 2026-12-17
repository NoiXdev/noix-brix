import {
    JSON_FILTER_RESULT_LIMIT,
    JSON_SEARCH_LIMIT,
    evaluateJsonFilter,
    formatJsonPath,
    formatLabel,
    initialCollapsed,
    JSON_VIEWER_LABELS,
    jsonLines,
    jsonSearch,
    jsonText,
    logPieces,
    matchJsonPath,
    parseJsonFilter,
    parseJsonPath,
    type JsonFilterProgram,
    type JsonLine,
    type JsonPath,
    type JsonToken,
    type JsonViewerFilterState,
    type JsonViewerHit,
    type JsonViewerMask,
    type LogPiece,
} from '@noix-dev/brix-core';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentPropsWithRef, CSSProperties, KeyboardEvent } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { nextRegionId } from '../../lib/regionId';
import { useControllableState } from '../../lib/useControllableState';
import { CopyButton } from '../copy';
import { ChevronDownIcon, ChevronUpIcon, FilterIcon, LockIcon, SearchIcon } from '../icon';
import {
    JSON_ACTIONS,
    JSON_BODY,
    JSON_CARET,
    JSON_CARET_CLOSED,
    JSON_COPY,
    JSON_COUNT,
    JSON_FIELD,
    JSON_FIELD_ICON,
    JSON_FILTER_ERROR,
    JSON_FOLD,
    JSON_GUTTER,
    JSON_HIT,
    JSON_HIT_CURRENT,
    JSON_INPUT,
    JSON_INPUT_CODE,
    JSON_LINE,
    JSON_MASKED,
    JSON_MASKED_ICON,
    JSON_MODE,
    JSON_MODE_ON,
    JSON_MODES,
    JSON_NOTICE,
    JSON_REGION,
    JSON_REGION_FILL,
    JSON_ROOT,
    JSON_ROOT_TOOLBAR,
    JSON_SR_ONLY,
    JSON_SUMMARY,
    JSON_TOKENS,
    JSON_TOOL,
    JSON_TOOL_ICON,
    JSON_TOOL_TEXT,
    JSON_TOOLBAR,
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
    /** Draws Expand all and Collapse all in the toolbar. */
    foldAll?: boolean;
    /** Draws the search field, its count and its two buttons in the toolbar. */
    searchable?: boolean;
    /** Draws the filter field, for an expression in a subset of jq, in the toolbar. */
    filterable?: boolean;
    /** The search term, owned by the parent. */
    search?: string;
    /** The search term the viewer starts with while the parent owns none. */
    defaultSearch?: string;
    /** Called with every change of the search term. */
    onSearchChange?: (search: string) => void;
    /** The filter expression, owned by the parent. */
    filter?: string;
    /** The filter expression the viewer starts with while the parent owns none. */
    defaultFilter?: string;
    /** Called with every change of the filter expression. */
    onFilterChange?: (filter: string) => void;
    /** The current search hit, or `null` when there is none. */
    onHitChange?: (hit: JsonViewerHit | null) => void;
    /** Whether the filter expression reads, and what the drawn view holds. */
    onFilterState?: (state: JsonViewerFilterState) => void;
};

const NO_HITS: ReturnType<typeof jsonSearch> = [];

/**
 * A parsed JSON value on the code surface: keys, strings and numbers in the syntax roles, a fold on
 * every non-empty object and array, and values that are never drawn.
 *
 * WHAT THE CALLER OWES. `value` is already parsed; a string is drawn as a string, never parsed.
 * `maskedPaths` and `isMasked` name the values that are never drawn: a path segment matches a key
 * by its text, number or string (`pins.1042`, `list[0]`, `list["0"]`), and no line above a masked
 * value offers Copy value. Every copy applies the mask again at the press, from the value as it is
 * then, so a value changed in place since the render never reaches the clipboard. A masked value is
 * read only as far as `JSON.stringify` reads to decide it is not left out (its parent's
 * `Object.entries`, a `toJSON` once). A malformed mask path (a bracket it cannot read, or a bare
 * segment holding whitespace or a stray bracket, such as `pins. 1042` or `pins.1042]`) and a
 * predicate that throws both throw at render, which hides everything; with no error boundary above
 * it React unmounts the whole tree, so a consumer wants one around the viewer. The fold state is
 * the family's own: `initiallyCollapsed` is read when the viewer mounts and again whenever `value`
 * is a new object (so a value parsed inline on every render loses its folds every render), and a
 * folded subtree is not mounted, which keeps its buttons out of the Tab sequence. A container 100
 * levels down is one line that says it is nested too deep, and every walk is iterative. Nothing
 * else is windowed.
 *
 * The copy buttons are hidden by paint only (`opacity`), so every line's two stops are in the Tab
 * order and the accessibility tree; they show on hover, on focus within the line, and always on a
 * coarse pointer. An empty string offers no Copy value.
 *
 * The region is one tab stop with the page's outset ring; inside it, per line, the fold button and
 * the copy buttons, each with an inset ring in the code ink. Other props land on the root, where
 * the family has no handler of its own.
 *
 * THE TOOLBAR. Three switches, all off by default; with all three off nothing of it is drawn.
 * `foldAll` adds Expand all and Collapse all (every node below the root; the root stays open).
 * `searchable` adds a search over the keys and primitive values of what is drawn, case-insensitive
 * and as plain text: hits are marked, the count reads "n of m", Enter or ArrowDown goes to the next
 * hit and Shift+Enter or ArrowUp to the previous, and the path to the current hit unfolds while the
 * region (never the page) scrolls it into view. A masked value is never searched; its key is.
 * `filterable` adds a field for an expression in a subset of jq (`parseJsonFilter` says which):
 * one result is drawn as that value, several (or none) as a list of them, and an expression that
 * does not read draws an error line while the view stays on the last one that did. An empty
 * expression is no filter. A runtime miss gives no result for its branch, as jq does with `?`. A
 * filter's result is masked exactly as the unfiltered view is, by its path in `value`; nothing is
 * read out of a masked value, and a condition that reads one is false. With both on, one field and a
 * Search | Filter switch: the search runs over what the filter shows. Escape in a non-empty field
 * clears it and is stopped there, so a dialog around the viewer stays open; in an empty field it is
 * left alone. The folds of a filtered view start open, a new result scrolls the region to its top,
 * and the output stops at 1 000 results ("Results: 1000+", with a notice). Copy path writes a line's path in
 * `value` where it has one. The field and the toolbar's buttons are internal: other props still
 * land on the root. A filter result is worked out again when `value`, `maskedPaths` or `isMasked`
 * changes identity, and a filter of several results then starts its folds open again.
 */
export function JsonViewer({
    value,
    label,
    initiallyCollapsed,
    maskedPaths,
    isMasked,
    lineNumbers = true,
    copyable = true,
    foldAll = false,
    searchable = false,
    filterable = false,
    search: searchProp,
    defaultSearch = '',
    onSearchChange,
    filter: filterProp,
    defaultFilter = '',
    onFilterChange,
    onHitChange,
    onFilterState,
    className,
    style,
    ...rest
}: JsonViewerProps) {
    const labels = useFamilyLabels(JSON_VIEWER_LABELS);
    const [search, setSearch] = useControllableState<string>({
        value: searchProp,
        defaultValue: defaultSearch,
        onChange: onSearchChange,
    });
    const [filter, setFilter] = useControllableState<string>({
        value: filterProp,
        defaultValue: defaultFilter,
        onChange: onFilterChange,
    });

    const patterns = useMemo(
        () => (maskedPaths ?? []).map((path) => parseJsonPath(path)),
        [maskedPaths],
    );

    // The mask, read at the call: by the render and again by every copy.
    const masked = (path: JsonPath, node: unknown): boolean =>
        patterns.some((pattern) => matchJsonPath(pattern, path)) ||
        (isMasked?.(path, node) ?? false);

    // The filter: the last expression that read stays drawn while the field holds one that does not.
    const filterOn = filterable && filter.trim() !== '';
    const parsed = useMemo(() => (filterOn ? parseJsonFilter(filter) : null), [filterOn, filter]);
    const filterError = parsed && 'error' in parsed ? parsed.error : null;
    const [lastProgram, setLastProgram] = useState<JsonFilterProgram | null>(null);
    let program = lastProgram;
    if (parsed === null) program = null;
    else if (!('error' in parsed)) program = parsed;
    if (program !== lastProgram) setLastProgram(program);
    const output = useMemo(
        () =>
            program
                ? evaluateJsonFilter(program, value, {
                      isMasked: (path, node) =>
                          patterns.some((pattern) => matchJsonPath(pattern, path)) ||
                          (isMasked?.(path, node) ?? false),
                  })
                : null,
        [program, value, patterns, isMasked],
    );

    // What the region draws, and where each of its paths sits in `value` (`undefined`: nowhere).
    const shown = useMemo(() => {
        if (!output) return { value, source: (path: JsonPath): JsonPath | undefined => path };
        const [only] = output.results;
        if (output.results.length === 1 && only) {
            return {
                value: only.value,
                source: (path: JsonPath): JsonPath | undefined =>
                    only.path && [...only.path, ...path],
            };
        }
        return {
            value: output.results.map((result) => result.value) as unknown,
            source: (path: JsonPath): JsonPath | undefined => {
                const origin =
                    path.length > 0 ? output.results[path[0] as number]?.path : undefined;
                return origin && [...origin, ...path.slice(1)];
            },
        };
    }, [output, value]);
    const empty = output !== null && output.results.length === 0;

    // The mask on a drawn path: by its path in `value`, or none for a value the filter made.
    const shownMask = (path: JsonPath, node: unknown): boolean => {
        const source = shown.source(path);
        return source !== undefined && masked(source, node);
    };
    const sourcePath = (path: JsonPath): JsonPath => shown.source(path) ?? path;

    // The folds are read again when the drawn value is replaced, as state derived during render.
    const [folds, setFolds] = useState(() => ({
        value: shown.value,
        collapsed: output ? new Set<string>() : initialCollapsed(value, initiallyCollapsed),
    }));
    let collapsed = folds.collapsed;
    if (!Object.is(folds.value, shown.value)) {
        collapsed = output ? new Set<string>() : initialCollapsed(shown.value, initiallyCollapsed);
        setFolds({ value: shown.value, collapsed });
    }
    const setCollapsed = (next: Set<string>) => setFolds({ value: shown.value, collapsed: next });

    const lines = empty
        ? []
        : jsonLines(shown.value, {
              collapsed,
              isMasked: shownMask,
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
              deepText: labels.jsonViewerTooDeep,
          });

    const gutter = lineNumbers ? `${String(lines.length).length + 2}ch` : '0px';
    const pathName = (path: JsonPath) => {
        const source = sourcePath(path);
        return source.length === 0 ? labels.jsonViewerRoot : formatJsonPath(source);
    };

    const toggle = (line: JsonLine) => {
        const key = formatJsonPath(line.path);
        const next = new Set(collapsed);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        setCollapsed(next);
    };

    // The toolbar.
    const toolbar = foldAll || searchable || filterable;
    const [mode, setMode] = useState<'search' | 'filter'>(
        searchable || !filterable ? 'search' : 'filter',
    );
    const fieldMode: 'search' | 'filter' | null =
        searchable && filterable ? mode : searchable ? 'search' : filterable ? 'filter' : null;
    const fieldText = fieldMode === 'filter' ? filter : search;
    const setFieldText = (text: string) => {
        if (fieldMode === 'filter') setFilter(text);
        else setSearch(text);
    };
    const region = useRef<HTMLDivElement | null>(null);
    const [status, setStatus] = useState('');
    // The Escape that cleared the field is still down: its repeats are the same press.
    const held = useRef(false);

    const hits = useMemo(
        () =>
            searchable && search !== '' && !empty
                ? jsonSearch(shown.value, search, {
                      isMasked: (path, node) => {
                          const source = shown.source(path);
                          return (
                              source !== undefined &&
                              (patterns.some((pattern) => matchJsonPath(pattern, source)) ||
                                  (isMasked?.(source, node) ?? false))
                          );
                      },
                  })
                : NO_HITS,
        [searchable, search, empty, shown, patterns, isMasked],
    );
    // The current hit's place: back to the first when the term changes or the list shrinks past it.
    const [walk, setWalk] = useState({ term: search, index: 0, tick: 0 });
    const rawIndex = walk.term === search ? walk.index : 0;
    const current = hits.length === 0 ? -1 : rawIndex < hits.length ? rawIndex : 0;
    const currentHit = current >= 0 ? hits[current] : undefined;
    const hitsByToken = useMemo(() => {
        const map = new Map<string, [number, number][]>();
        for (const hit of hits) {
            const key = `${formatJsonPath(hit.path)}|${hit.part}`;
            const list = map.get(key) ?? [];
            list.push([hit.start, hit.end]);
            map.set(key, list);
        }
        return map;
    }, [hits]);

    const totalOf = (count: number): string =>
        count >= JSON_SEARCH_LIMIT ? `${JSON_SEARCH_LIMIT}+` : String(count);
    const searchCount =
        search === ''
            ? ''
            : hits.length === 0
              ? labels.jsonViewerNoMatches
              : formatLabel(labels.jsonViewerMatches, {
                    current: Math.max(0, current) + 1,
                    total: totalOf(hits.length),
                });
    const resultCount = output?.results.length ?? 0;
    const filterCount = !output
        ? ''
        : resultCount === 0
          ? labels.jsonViewerNoResults
          : output.truncated
            ? formatLabel(labels.jsonViewerResults, { count: `${resultCount}+` })
            : resultCount === 1
              ? labels.jsonViewerResult
              : formatLabel(labels.jsonViewerResults, { count: resultCount });
    const summaryText = fieldMode === 'filter' ? filterCount : searchCount;
    const errorText = filterError
        ? formatLabel(
              {
                  unexpected: labels.jsonViewerFilterUnexpected,
                  end: labels.jsonViewerFilterEnd,
                  unsupported: labels.jsonViewerFilterUnsupported,
                  string: labels.jsonViewerFilterString,
                  depth: labels.jsonViewerFilterDepth,
              }[filterError.reason],
              { position: filterError.position + 1 },
          )
        : '';
    const showError = fieldMode === 'filter' && errorText !== '';
    // Taken the first time an error line is drawn, so a viewer without one moves no id counter.
    const [errorId, setErrorId] = useState<string | undefined>(undefined);
    if (showError && errorId === undefined) setErrorId(nextRegionId('json-viewer-filter'));

    const tokenPieces = (line: JsonLine, token: JsonToken): LogPiece[] | null => {
        if (line.closing || hits.length === 0) return null;
        const part =
            token.kind === 'key'
                ? 'key'
                : token.kind === 'string' || token.kind === 'number'
                  ? 'value'
                  : null;
        if (!part) return null;
        const key = `${formatJsonPath(line.path)}|${part}`;
        const ranges = hitsByToken.get(key);
        if (!ranges) return null;
        const at =
            currentHit && `${formatJsonPath(currentHit.path)}|${currentHit.part}` === key
                ? currentHit.start
                : -1;
        return logPieces([{ text: token.text }], ranges, at);
    };

    const step = (by: 1 | -1) => {
        const total = hits.length;
        if (total === 0) return;
        const next = current < 0 ? 0 : (current + by + total) % total;
        setWalk({ term: search, index: next, tick: walk.tick + 1 });
        setStatus(
            formatLabel(labels.jsonViewerMatches, { current: next + 1, total: totalOf(total) }),
        );
    };

    // A new term announces its count, as the walk does.
    const announced = useRef(search);
    useEffect(() => {
        if (announced.current === search) return;
        announced.current = search;
        setStatus(searchCount);
    }, [search, searchCount]);

    // A new filter result is read from its top: the region's place in the old one means nothing.
    const scrolledFor = useRef(output);
    useEffect(() => {
        if (scrolledFor.current === output) return;
        scrolledFor.current = output;
        if (region.current) region.current.scrollTop = 0;
    }, [output]);

    // The path to the current hit unfolds, then the region (never the page) scrolls to it.
    const hitKey = currentHit
        ? `${current}|${hits.length}|${formatJsonPath(currentHit.path)}|${currentHit.part}`
        : '';
    const revealed = useRef('');
    useEffect(() => {
        if (!currentHit) {
            revealed.current = '';
            return;
        }
        const want = `${hitKey}|${walk.tick}`;
        if (revealed.current === want) return;
        const next = new Set(collapsed);
        let changed = false;
        for (let depth = 0; depth < currentHit.path.length; depth++) {
            changed = next.delete(formatJsonPath(currentHit.path.slice(0, depth))) || changed;
        }
        if (changed) {
            setFolds({ value: shown.value, collapsed: next });
            return;
        }
        revealed.current = want;
        const box = region.current;
        const mark = box?.querySelector<HTMLElement>('[data-slot="json-viewer-hit"][data-current]');
        if (!box || !mark) return;
        const outer = box.getBoundingClientRect();
        const inner = mark.getBoundingClientRect();
        if (inner.top < outer.top || inner.bottom > outer.bottom)
            box.scrollTop += inner.top - outer.top - (outer.height - inner.height) / 2;
        if (inner.left < outer.left || inner.right > outer.right)
            box.scrollLeft += inner.left - outer.left - (outer.width - inner.width) / 2;
    }, [currentHit, hitKey, walk.tick, collapsed, shown.value]);

    // `onHitChange` and `onFilterState` say what changed since the last render, not the first state.
    const reportedHit = useRef(hitKey);
    useEffect(() => {
        if (reportedHit.current === hitKey) return;
        reportedHit.current = hitKey;
        onHitChange?.(
            currentHit
                ? {
                      index: current,
                      total: hits.length,
                      path: sourcePath(currentHit.path),
                      part: currentHit.part,
                  }
                : null,
        );
    });
    const filterState: JsonViewerFilterState = {
        valid: filterError === null,
        error: filterError,
        results: output ? output.results.length : null,
        truncated: output?.truncated ?? false,
    };
    const stateKey = JSON.stringify(filterState);
    const reportedState = useRef(stateKey);
    useEffect(() => {
        if (reportedState.current === stateKey) return;
        reportedState.current = stateKey;
        if (filterable) onFilterState?.(filterState);
    });

    const onFieldKey = (event: KeyboardEvent<HTMLInputElement>) => {
        const native = event.nativeEvent;
        if (native.isComposing || native.keyCode === 229) return;
        if (event.key === 'Escape') {
            if (event.repeat) {
                if (held.current) {
                    event.preventDefault();
                    event.stopPropagation();
                }
                return;
            }
            held.current = false;
            if (fieldText === '') return;
            event.preventDefault();
            event.stopPropagation();
            held.current = true;
            setFieldText('');
            return;
        }
        if (fieldMode !== 'search') return;
        const back = (event.key === 'Enter' && event.shiftKey) || event.key === 'ArrowUp';
        const forth = (event.key === 'Enter' && !event.shiftKey) || event.key === 'ArrowDown';
        if (!back && !forth) return;
        event.preventDefault();
        step(back ? -1 : 1);
    };

    return (
        <div
            {...rest}
            data-slot="json-viewer"
            className={cn(JSON_ROOT, toolbar && JSON_ROOT_TOOLBAR, className)}
            style={{ ...style, '--json-gutter': gutter } as CSSProperties}
        >
            {toolbar ? (
                <>
                    <div data-slot="json-viewer-toolbar" className={JSON_TOOLBAR}>
                        {searchable && filterable ? (
                            <div
                                data-slot="json-viewer-modes"
                                role="group"
                                aria-label={labels.jsonViewerMode}
                                className={JSON_MODES}
                            >
                                <button
                                    type="button"
                                    aria-pressed={mode === 'search' ? 'true' : 'false'}
                                    className={cn(JSON_MODE, mode === 'search' && JSON_MODE_ON)}
                                    onClick={() => setMode('search')}
                                >
                                    {labels.jsonViewerModeSearch}
                                </button>
                                <button
                                    type="button"
                                    aria-pressed={mode === 'filter' ? 'true' : 'false'}
                                    className={cn(JSON_MODE, mode === 'filter' && JSON_MODE_ON)}
                                    onClick={() => setMode('filter')}
                                >
                                    {labels.jsonViewerModeFilter}
                                </button>
                            </div>
                        ) : null}
                        {fieldMode ? (
                            <>
                                <div data-slot="json-viewer-field" className={JSON_FIELD}>
                                    {fieldMode === 'filter' ? (
                                        <FilterIcon className={JSON_FIELD_ICON} />
                                    ) : (
                                        <SearchIcon className={JSON_FIELD_ICON} />
                                    )}
                                    <input
                                        value={fieldText}
                                        type={fieldMode === 'search' ? 'search' : 'text'}
                                        autoComplete="off"
                                        spellCheck="false"
                                        aria-label={
                                            fieldMode === 'search'
                                                ? labels.jsonViewerSearch
                                                : labels.jsonViewerFilter
                                        }
                                        placeholder={
                                            fieldMode === 'search'
                                                ? labels.jsonViewerSearch
                                                : labels.jsonViewerFilter
                                        }
                                        aria-invalid={showError ? 'true' : undefined}
                                        aria-describedby={showError ? errorId : undefined}
                                        className={cn(
                                            JSON_INPUT,
                                            fieldMode === 'filter' && JSON_INPUT_CODE,
                                        )}
                                        onChange={(event) => setFieldText(event.target.value)}
                                        onKeyDown={onFieldKey}
                                        onKeyUp={(event) => {
                                            if (event.key === 'Escape') held.current = false;
                                        }}
                                    />
                                </div>
                                <span data-slot="json-viewer-summary" className={JSON_SUMMARY}>
                                    {summaryText}
                                </span>
                            </>
                        ) : null}
                        {fieldMode === 'search' ? (
                            <>
                                <button
                                    type="button"
                                    data-slot="json-viewer-previous"
                                    aria-label={labels.jsonViewerPrevious}
                                    disabled={hits.length === 0}
                                    className={JSON_TOOL}
                                    onClick={() => step(-1)}
                                >
                                    <ChevronUpIcon className={JSON_TOOL_ICON} />
                                </button>
                                <button
                                    type="button"
                                    data-slot="json-viewer-next"
                                    aria-label={labels.jsonViewerNext}
                                    disabled={hits.length === 0}
                                    className={JSON_TOOL}
                                    onClick={() => step(1)}
                                >
                                    <ChevronDownIcon className={JSON_TOOL_ICON} />
                                </button>
                            </>
                        ) : null}
                        {foldAll ? (
                            <>
                                <button
                                    type="button"
                                    data-slot="json-viewer-expand-all"
                                    className={JSON_TOOL_TEXT}
                                    onClick={() => setCollapsed(new Set())}
                                >
                                    {labels.jsonViewerExpandAll}
                                </button>
                                <button
                                    type="button"
                                    data-slot="json-viewer-collapse-all"
                                    className={JSON_TOOL_TEXT}
                                    onClick={() => setCollapsed(initialCollapsed(shown.value, 1))}
                                >
                                    {labels.jsonViewerCollapseAll}
                                </button>
                            </>
                        ) : null}
                    </div>
                    {showError ? (
                        <p
                            id={errorId}
                            data-slot="json-viewer-filter-error"
                            className={JSON_FILTER_ERROR}
                        >
                            {errorText}
                        </p>
                    ) : null}
                    {output?.truncated ? (
                        <p data-slot="json-viewer-notice" className={JSON_NOTICE}>
                            {formatLabel(labels.jsonViewerTooManyResults, {
                                count: JSON_FILTER_RESULT_LIMIT,
                            })}
                        </p>
                    ) : null}
                </>
            ) : null}
            <div
                ref={region}
                data-slot="json-viewer-region"
                role="region"
                tabIndex={0}
                aria-label={label}
                className={cn(JSON_REGION, toolbar && JSON_REGION_FILL)}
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
                                {line.tokens.map((token, i) => {
                                    if (token.kind === 'masked')
                                        return (
                                            <span
                                                key={i}
                                                data-slot="json-viewer-masked"
                                                className={JSON_MASKED}
                                            >
                                                <LockIcon className={JSON_MASKED_ICON} />
                                                {token.text}
                                            </span>
                                        );
                                    if (token.kind === 'count')
                                        return (
                                            <span
                                                key={i}
                                                data-slot="json-viewer-count"
                                                className={JSON_COUNT}
                                            >
                                                {token.text}
                                            </span>
                                        );
                                    if (!JSON_TOKENS[token.kind])
                                        return <Fragment key={i}>{token.text}</Fragment>;
                                    const pieces = tokenPieces(line, token);
                                    return (
                                        <span key={i} className={JSON_TOKENS[token.kind]}>
                                            {pieces
                                                ? pieces.map((piece, p) =>
                                                      piece.hit ? (
                                                          <mark
                                                              key={p}
                                                              data-slot="json-viewer-hit"
                                                              data-current={
                                                                  piece.current ? '' : undefined
                                                              }
                                                              className={cn(
                                                                  JSON_HIT,
                                                                  piece.current && JSON_HIT_CURRENT,
                                                              )}
                                                          >
                                                              {piece.text}
                                                          </mark>
                                                      ) : (
                                                          <Fragment key={p}>{piece.text}</Fragment>
                                                      ),
                                                  )
                                                : token.text}
                                        </span>
                                    );
                                })}
                            </span>
                            {copyable && (line.copyValue || line.copyPath) ? (
                                <span data-slot="json-viewer-actions" className={JSON_ACTIONS}>
                                    {line.copyValue ? (
                                        <CopyButton
                                            surface="code"
                                            size="xs"
                                            label={
                                                sourcePath(line.path).length === 0
                                                    ? labels.jsonViewerCopyDocument
                                                    : formatLabel(labels.jsonViewerCopyValue, {
                                                          path: pathName(line.path),
                                                      })
                                            }
                                            getValue={() =>
                                                jsonText(line.value, {
                                                    path: line.path,
                                                    isMasked: shownMask,
                                                    maskedText: labels.jsonViewerMasked,
                                                    circularText: labels.jsonViewerCircular,
                                                })
                                            }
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
                                            value={formatJsonPath(sourcePath(line.path))}
                                            className={JSON_COPY}
                                        />
                                    ) : null}
                                </span>
                            ) : null}
                        </div>
                    ))}
                </div>
            </div>
            {toolbar ? (
                <span data-slot="json-viewer-status" role="status" className={JSON_SR_ONLY}>
                    {status}
                </span>
            ) : null}
        </div>
    );
}
