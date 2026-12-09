import {
    formatLabel,
    formatLogTime,
    isLogHeading,
    logLineText,
    logLineTime,
    logPieces,
    logPlainText,
    logRowOffset,
    logSearch,
    logWindow,
    parseAnsi,
    saveTextFile,
    stripAnsi,
    writeToClipboard,
    type AnsiSegment,
    type LogLine,
    type LogTone,
} from '@noix-dev/brix-core';
import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ComponentPropsWithRef, KeyboardEvent, ReactNode } from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { Button, buttonVariants } from '../button';
import { Chip } from '../chip';
import {
    ArrowDownToLineIcon,
    ChevronDownIcon,
    ChevronUpIcon,
    CopyIcon,
    DownloadIcon,
    SearchIcon,
} from '../icon';
import { Input } from '../input';
import {
    LOG_BOLD,
    LOG_COUNT,
    LOG_GUTTER,
    LOG_HEADING,
    LOG_HEADING_TIME,
    LOG_HIT,
    LOG_HIT_CURRENT,
    LOG_JUMP,
    LOG_JUMP_ICON,
    LOG_LINE,
    LOG_ROLES,
    LOG_ROOT,
    LOG_SCROLLER,
    LOG_SEARCH,
    LOG_SEARCH_ICON,
    LOG_SEARCH_INPUT,
    LOG_SPACER,
    LOG_SR_ONLY,
    LOG_SURFACE,
    LOG_TONES,
    LOG_TOOLBAR,
    LOG_UNDERLINE,
} from './logClasses';
import {
    LOG_HEADING_HEIGHT,
    LOG_LINE_HEIGHT,
    LOG_OVERSCAN,
    LOG_PADDING,
    LOG_WINDOW_FROM,
} from './logLayout';

export type LogViewerProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** The log, oldest first. */
    lines: LogLine[];
    /** The log's name, read by assistive technology. */
    label: string;
    /** Whether the view stays at the tail. Give it and the caller owns it. */
    follow?: boolean;
    /** Whether the view starts at the tail while it keeps its own state. On by default. */
    defaultFollow?: boolean;
    /** Called with the follow state the log asks for. */
    onFollowChange?: (follow: boolean) => void;
    /** Draws the line numbers. */
    lineNumbers?: boolean;
    /** Draws the time column, when any line carries a time. */
    timestamps?: boolean;
    /** Decodes ANSI colour, weight and underline codes; others are removed from the text. */
    ansi?: boolean;
    /** The log's own `aria-live`: `off` (written out) or `polite`. */
    live?: 'off' | 'polite';
    /** Draws the search field, its count and its two buttons. */
    search?: boolean;
    /** The toolbar's copy-all and download buttons. */
    actions?: ('copy' | 'download')[];
    /** The downloaded file's name. */
    downloadName?: string;
    /** The time zone a time is printed in; the runtime's when not given. */
    timeZone?: string;
    /** The locale a time is printed in; the runtime's when not given. */
    locale?: string;
    /** Draws a line's text in place of the family's. It must stay one line high. */
    line?: (context: { line: LogLine; index: number }) => ReactNode;
};

const BOTH: ('copy' | 'download')[] = ['copy', 'download'];
const NO_HITS: [number, number][] = [];

function toneOf(line: LogLine): LogTone | undefined {
    return typeof line === 'string' || isLogHeading(line) ? undefined : line.tone;
}

type RowProps = {
    entry: LogLine;
    index: number;
    lineNumbers: boolean;
    showTimes: boolean;
    numberWidth: string;
    hits: [number, number][];
    current: number;
    ansi: boolean;
    locale?: string;
    timeZone?: string;
    render?: (context: { line: LogLine; index: number }) => ReactNode;
};

/** One row, drawn again only when what it shows changed: an append leaves earlier rows alone. */
const LogRow = memo(function LogRow({
    entry,
    index,
    lineNumbers,
    showTimes,
    numberWidth,
    hits,
    current,
    ansi,
    locale,
    timeZone,
    render,
}: RowProps) {
    const time = logLineTime(entry);
    const printed = time === undefined ? '' : formatLogTime(time, { locale, timeZone });
    const text = logLineText(entry);
    const segments: AnsiSegment[] = ansi ? parseAnsi(text) : [{ text }];
    const body = render
        ? render({ line: entry, index })
        : logPieces(segments, hits, current).map((piece, i) =>
              piece.hit ? (
                  <mark
                      key={i}
                      data-slot="log-viewer-hit"
                      data-current={piece.current ? '' : undefined}
                      className={cn(
                          LOG_HIT,
                          piece.current && LOG_HIT_CURRENT,
                          piece.bold && LOG_BOLD,
                          piece.underline && LOG_UNDERLINE,
                      )}
                  >
                      {piece.text}
                  </mark>
              ) : piece.role || piece.bold || piece.underline ? (
                  <span
                      key={i}
                      className={cn(
                          piece.role && LOG_ROLES[piece.role],
                          piece.bold && LOG_BOLD,
                          piece.underline && LOG_UNDERLINE,
                      )}
                  >
                      {piece.text}
                  </span>
              ) : (
                  <Fragment key={i}>{piece.text}</Fragment>
              ),
          );
    if (isLogHeading(entry)) {
        return (
            <div>
                <div data-slot="log-viewer-heading" className={LOG_HEADING}>
                    <span>{body}</span>
                    {showTimes && printed ? (
                        <span data-slot="log-viewer-time" className={LOG_HEADING_TIME}>
                            {printed}
                        </span>
                    ) : null}
                </div>
            </div>
        );
    }
    const tone = toneOf(entry);
    return (
        <div>
            <div data-slot="log-viewer-line" data-tone={tone} className={LOG_LINE}>
                {lineNumbers ? (
                    <span
                        data-slot="log-viewer-number"
                        aria-hidden="true"
                        className={LOG_GUTTER}
                        style={{ minWidth: numberWidth }}
                    >
                        {index + 1}
                    </span>
                ) : null}
                {showTimes ? (
                    <span data-slot="log-viewer-time" className={LOG_GUTTER}>
                        {printed}
                    </span>
                ) : null}
                <span className={tone && LOG_TONES[tone]}>{body}</span>
            </div>
        </div>
    );
});

/**
 * A log on the code surface: lines that arrive while it follows the tail, a search over the data,
 * and copy all and download.
 *
 * WHAT THE CALLER OWES. `lines` is append-only: pass the same array grown, or a new array whose
 * first entries are the old ones, and earlier lines are not drawn again. An array that is shorter,
 * or whose previous last entry changed, starts the view over. A tone is ink only; the level word
 * ("warn", "error") is the caller's text. A caller-drawn line (`line`) must stay one line high and
 * keep its identity between renders, or every row is drawn again: above 2 000 lines only the rows
 * in view plus 50 either side are mounted, and the window's arithmetic takes a line as 20px and a
 * heading as 36px with its margins.
 *
 * Following: while `follow` is true the view keeps to the tail. Scrolling away from it, PageUp,
 * ArrowUp or Home in the log, or walking the search asks for `false`; End, Follow and the Jump to
 * latest pill ask for `true`. Other props land on the root, so a consumer's handlers sit around
 * the toolbar's controls and the log's own scroll and key handlers.
 */
export function LogViewer({
    lines,
    label,
    follow: followProp,
    defaultFollow = true,
    onFollowChange,
    lineNumbers = true,
    timestamps = true,
    ansi = false,
    live = 'off',
    search = true,
    actions = BOTH,
    downloadName = 'log.txt',
    timeZone,
    locale,
    line: render,
    className,
    ...rest
}: LogViewerProps) {
    const labels = useUiLabels();
    const [follow, setFollow] = useControllableState<boolean>({
        value: followProp,
        defaultValue: defaultFollow,
        onChange: onFollowChange,
    });
    const scroller = useRef<HTMLDivElement | null>(null);
    const selfScroll = useRef(false);
    const [query, setQuery] = useState('');
    const [current, setCurrent] = useState(-1);
    const [status, setStatus] = useState('');
    const [geometry, setGeometry] = useState({ scrollTop: 0, viewport: 0, atTail: true });
    const [pausedAt, setPausedAt] = useState(lines.length);
    const [revealed, setRevealed] = useState(0);

    // State derived from props, set during render: a pause counts the lines that follow it, and a
    // shorter array, or one whose previous last entry changed, starts over.
    const [seenFollow, setSeenFollow] = useState(follow);
    if (seenFollow !== follow) {
        setSeenFollow(follow);
        if (!follow) setPausedAt(lines.length);
    }
    const [seen, setSeen] = useState({ array: lines, length: lines.length, last: lines.at(-1) });
    if (seen.array !== lines || seen.length !== lines.length) {
        const reset =
            lines.length < seen.length || (seen.length > 0 && lines[seen.length - 1] !== seen.last);
        setSeen({ array: lines, length: lines.length, last: lines.at(-1) });
        if (reset) {
            setCurrent(-1);
            setPausedAt(lines.length);
        }
    }

    const texts = useMemo(
        () => lines.map((entry) => (ansi ? stripAnsi(logLineText(entry)) : logLineText(entry))),
        // The array is append-only and may grow in place, so its length is part of its identity.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [lines, lines.length, ansi],
    );
    const hits = useMemo(() => (search ? logSearch(texts, query) : []), [texts, query, search]);
    const hitsByLine = useMemo(() => {
        const map = new Map<number, [number, number][]>();
        for (const hit of hits) {
            const list = map.get(hit.line) ?? [];
            list.push([hit.start, hit.end]);
            map.set(hit.line, list);
        }
        return map;
    }, [hits]);
    const currentHit = hits[current];
    const showTimes = timestamps && lines.some((entry) => logLineTime(entry) !== undefined);
    const numberWidth = `${String(lines.length).length}ch`;
    const windowed = lines.length > LOG_WINDOW_FROM;
    const heights = useMemo(
        () => lines.map((entry) => (isLogHeading(entry) ? LOG_HEADING_HEIGHT : LOG_LINE_HEIGHT)),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [lines, lines.length],
    );
    const range = windowed
        ? logWindow({
              heights,
              scrollTop: geometry.scrollTop - LOG_PADDING,
              viewport: geometry.viewport,
              overscan: LOG_OVERSCAN,
          })
        : { first: 0, last: lines.length - 1, before: 0, after: 0 };

    const countOf = (index: number, total: number) =>
        total === 0
            ? labels.logViewerNoMatches
            : formatLabel(labels.logViewerMatches, { current: Math.max(0, index) + 1, total });
    const countText = query === '' ? '' : countOf(current, hits.length);
    const newCount = Math.max(0, lines.length - pausedAt);
    const showJump = !follow && !geometry.atTail;

    const measure = () => {
        const el = scroller.current;
        if (!el) return;
        setGeometry({
            scrollTop: el.scrollTop,
            viewport: el.clientHeight,
            atTail: el.scrollHeight - el.clientHeight - el.scrollTop <= 4,
        });
    };

    const place = (top: number) => {
        const el = scroller.current;
        if (!el) return;
        selfScroll.current = true;
        el.scrollTop = top;
        // A scroll event the assignment fires arrives on a later task.
        setTimeout(() => {
            selfScroll.current = false;
        }, 0);
    };

    const toTail = () => {
        const el = scroller.current;
        if (el) place(el.scrollHeight - el.clientHeight);
    };

    const askFollow = (value: boolean) => {
        if (value === follow) {
            if (value) toTail();
            return;
        }
        setFollow(value);
    };

    // Following moves the view after every render that drew new lines, and when it turns on; a
    // paused view that starts over goes to the top.
    const drawn = useRef({ length: lines.length, last: lines.at(-1) });
    useLayoutEffect(() => {
        const before = drawn.current;
        const over =
            lines.length < before.length ||
            (before.length > 0 && lines[before.length - 1] !== before.last);
        drawn.current = { length: lines.length, last: lines.at(-1) };
        if (follow) toTail();
        else if (over) place(0);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lines, lines.length, follow]);

    // A search jump: the window first takes the hit's row, then the mark is brought into view.
    const jumpTo = (index: number) => {
        const hit = hits[index];
        if (!hit) return;
        askFollow(false);
        const el = scroller.current;
        if (el && windowed) {
            const top = Math.max(
                0,
                logRowOffset(heights, hit.line) + LOG_PADDING - el.clientHeight / 2,
            );
            place(top);
            setGeometry({ scrollTop: top, viewport: el.clientHeight, atTail: false });
        }
        setRevealed((count) => count + 1);
    };
    useEffect(() => {
        if (revealed === 0) return;
        const mark = scroller.current?.querySelector<HTMLElement>(
            '[data-slot="log-viewer-hit"][data-current]',
        );
        if (mark && typeof mark.scrollIntoView === 'function') {
            selfScroll.current = true;
            mark.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            setTimeout(() => {
                selfScroll.current = false;
            }, 0);
        }
    }, [revealed]);

    const onQuery = (value: string) => {
        setQuery(value);
        const found = search ? logSearch(texts, value) : [];
        const next = found.length > 0 ? 0 : -1;
        setCurrent(next);
        setStatus(value === '' ? '' : countOf(next, found.length));
        if (next >= 0) {
            askFollow(false);
            const el = scroller.current;
            if (el && windowed) {
                const top = Math.max(
                    0,
                    logRowOffset(heights, found[0]!.line) + LOG_PADDING - el.clientHeight / 2,
                );
                place(top);
                setGeometry({ scrollTop: top, viewport: el.clientHeight, atTail: false });
            }
            setRevealed((count) => count + 1);
        }
    };

    const walk = (step: 1 | -1) => {
        const total = hits.length;
        if (total === 0) return;
        const next = current < 0 ? 0 : (current + step + total) % total;
        setCurrent(next);
        setStatus(countOf(next, total));
        jumpTo(next);
    };

    const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            walk(event.shiftKey ? -1 : 1);
        } else if (event.key === 'Escape' && query !== '') {
            event.preventDefault();
            onQuery('');
        }
    };

    const onScroll = () => {
        const el = scroller.current;
        if (!el) return;
        const wasAtTail = geometry.atTail;
        const atTail = el.scrollHeight - el.clientHeight - el.scrollTop <= 4;
        measure();
        if (selfScroll.current) return;
        if (follow && !atTail && wasAtTail) askFollow(false);
    };

    const onLogKey = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'End') {
            event.preventDefault();
            askFollow(true);
        } else if (event.key === 'Home' || event.key === 'PageUp' || event.key === 'ArrowUp') {
            askFollow(false);
        }
    };

    const jump = () => {
        askFollow(true);
        scroller.current?.focus();
    };

    const copyAll = async () => {
        const done = await writeToClipboard(logPlainText(lines));
        setStatus(done ? labels.copied : labels.copyFailed);
    };

    const download = () => {
        saveTextFile(downloadName, logPlainText(lines));
    };

    useEffect(() => {
        const el = scroller.current;
        if (!el || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(() => {
            setGeometry({
                scrollTop: el.scrollTop,
                viewport: el.clientHeight,
                atTail: el.scrollHeight - el.clientHeight - el.scrollTop <= 4,
            });
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    const rows: ReactNode[] = [];
    for (let index = range.first; index <= range.last; index++) {
        rows.push(
            <LogRow
                key={index}
                entry={lines[index]!}
                index={index}
                lineNumbers={lineNumbers}
                showTimes={showTimes}
                numberWidth={numberWidth}
                hits={hitsByLine.get(index) ?? NO_HITS}
                current={currentHit?.line === index ? currentHit.start : -1}
                ansi={ansi}
                locale={locale}
                timeZone={timeZone}
                render={render}
            />,
        );
    }

    return (
        <div {...rest} data-slot="log-viewer" className={cn(LOG_ROOT, className)}>
            <div data-slot="log-viewer-toolbar" className={LOG_TOOLBAR}>
                {search ? (
                    <>
                        <div data-slot="log-viewer-search" className={LOG_SEARCH}>
                            <SearchIcon className={LOG_SEARCH_ICON} />
                            <Input
                                value={query}
                                onValueChange={onQuery}
                                type="search"
                                aria-label={labels.logViewerSearch}
                                placeholder={labels.logViewerSearch}
                                className={LOG_SEARCH_INPUT}
                                onKeyDown={onSearchKey}
                            />
                        </div>
                        <span data-slot="log-viewer-count" className={LOG_COUNT}>
                            {countText}
                        </span>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={labels.logViewerPrevious}
                            disabled={hits.length === 0}
                            onClick={() => walk(-1)}
                        >
                            <ChevronUpIcon />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={labels.logViewerNext}
                            disabled={hits.length === 0}
                            onClick={() => walk(1)}
                        >
                            <ChevronDownIcon />
                        </Button>
                    </>
                ) : null}
                <span className={LOG_SPACER} />
                <span data-slot="log-viewer-follow">
                    <Chip
                        kind="toggle"
                        label={labels.logViewerFollow}
                        pressed={follow}
                        onPressedChange={askFollow}
                    />
                </span>
                {actions.includes('copy') ? (
                    <button
                        type="button"
                        data-slot="log-viewer-copy"
                        aria-label={labels.logViewerCopy}
                        className={buttonVariants({ variant: 'ghost', size: 'icon-sm' })}
                        onClick={() => void copyAll()}
                    >
                        <CopyIcon />
                    </button>
                ) : null}
                {actions.includes('download') ? (
                    <button
                        type="button"
                        data-slot="log-viewer-download"
                        aria-label={labels.logViewerDownload}
                        className={buttonVariants({ variant: 'ghost', size: 'icon-sm' })}
                        onClick={download}
                    >
                        <DownloadIcon />
                    </button>
                ) : null}
            </div>
            <div className={LOG_SURFACE}>
                <div
                    ref={scroller}
                    data-slot="log-viewer-log"
                    role="log"
                    tabIndex={0}
                    aria-label={label}
                    aria-live={live}
                    className={LOG_SCROLLER}
                    onScroll={onScroll}
                    onKeyDown={onLogKey}
                >
                    {range.before > 0 ? (
                        <div aria-hidden="true" style={{ height: `${range.before}px` }} />
                    ) : null}
                    {rows}
                    {range.after > 0 ? (
                        <div aria-hidden="true" style={{ height: `${range.after}px` }} />
                    ) : null}
                </div>
                {showJump ? (
                    <button
                        type="button"
                        data-slot="log-viewer-jump"
                        className={LOG_JUMP}
                        onClick={jump}
                    >
                        <ArrowDownToLineIcon className={LOG_JUMP_ICON} />
                        {labels.logViewerJump}
                        {newCount > 0
                            ? ` · ${formatLabel(labels.logViewerNewLines, { count: newCount })}`
                            : null}
                    </button>
                ) : null}
            </div>
            <span data-slot="log-viewer-status" role="status" className={LOG_SR_ONLY}>
                {status}
            </span>
        </div>
    );
}
