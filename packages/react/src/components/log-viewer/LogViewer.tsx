import {
    formatLabel,
    formatLogTime,
    isLogHeading,
    LOG_VIEWER_LABELS,
    logDisplayText,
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
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { Button, buttonVariants } from '../button';
import { Chip } from '../chip';
import { COPIED_MS } from '../copy/useCopy';
import {
    ArrowDownToLineIcon,
    CheckIcon,
    ChevronDownIcon,
    ChevronUpIcon,
    CopyIcon,
    DownloadIcon,
    PauseIcon,
    PlayIcon,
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
    LOG_HIT_LIMIT,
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
    /**
     * The tallest the log's scrolling box grows, any CSS length (`20rem`, `60vh`); 18rem, about 14
     * lines, when not given. It has to bound the box: with `none`, or a percentage of a parent
     * without a height of its own, nothing scrolls, so there is no tail to follow and a log over
     * 2 000 lines draws every row.
     */
    maxHeight?: string;
    /** Draws a line's text in place of the family's. It must stay one line high. */
    line?: (context: { line: LogLine; index: number }) => ReactNode;
};

const BOTH: ('copy' | 'download')[] = ['copy', 'download'];
const NO_HITS: [number, number][] = [];
const NO_SEARCH: ReturnType<typeof logSearch> = [];

// The last search per lines array, for the lines, the length and the query it ran on: the field's
// handler and the render ask for the same result, and a log with no query builds no texts at all.
const searches = new WeakMap<
    readonly LogLine[],
    { length: number; ansi: boolean; query: string; hits: ReturnType<typeof logSearch> }
>();
function searchOf(
    lines: readonly LogLine[],
    ansi: boolean,
    query: string,
): ReturnType<typeof logSearch> {
    if (query === '') return NO_SEARCH;
    const last = searches.get(lines);
    if (last && last.length === lines.length && last.ansi === ansi && last.query === query) {
        return last.hits;
    }
    const texts = lines.map((entry) => {
        const text = logLineText(entry);
        return logDisplayText(ansi ? stripAnsi(text) : text);
    });
    const hits = logSearch(texts, query, LOG_HIT_LIMIT);
    searches.set(lines, { length: lines.length, ansi, query, hits });
    return hits;
}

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
    const segments: AnsiSegment[] = ansi
        ? parseAnsi(text).map((segment) => ({ ...segment, text: logDisplayText(segment.text) }))
        : [{ text: logDisplayText(text) }];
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
                            <span aria-hidden="true">· </span>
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
 * latest pill ask for `true`. Whether the reader scrolled away is read from the position, at each
 * scroll event and at each append before its lines are drawn: the view is away when it is more than
 * 4px from the tail and not where the family last put it, so the order of an append and a scroll
 * event does not matter. A log mounted without layout (a hidden panel) follows once it has one.
 * Mounted paused, it counts "N new" from the lines it was given. Other props land on the root, so a
 * consumer's handlers sit around the toolbar's controls and the log's own scroll and key handlers.
 *
 * Text: ANSI codes are decoded only with `ansi`; any other escape sequence and every control
 * character but tab is removed, a line feed inside a line is drawn as `↵`, and a colour ends with
 * its line. Copy all and download write the plain text, without line numbers or times. `live`
 * set to `polite` announces every row the window mounts while the reader scrolls a log of more
 * than 2 000 lines, and every hit the search marks. Exercised in the suites with up to 3 000 lines
 * and in the playground with 20 000; the array is the caller's and is never trimmed.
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
    maxHeight,
    line: render,
    className,
    ...rest
}: LogViewerProps) {
    const labels = useFamilyLabels(LOG_VIEWER_LABELS);
    const [follow, setFollow] = useControllableState<boolean>({
        value: followProp,
        defaultValue: defaultFollow,
        onChange: onFollowChange,
    });
    const scroller = useRef<HTMLDivElement | null>(null);
    // Where the family last put the view: a position that differs from it is the reader's doing.
    const placed = useRef(0);
    const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const [copied, setCopied] = useState(false);
    const [query, setQuery] = useState('');
    const [current, setCurrent] = useState(-1);
    const [status, setStatus] = useState('');
    const [geometry, setGeometry] = useState({ scrollTop: 0, viewport: 0, atTail: true });
    const [pausedAt, setPausedAt] = useState(lines.length);
    const [revealed, setRevealed] = useState(0);
    // The length a pause found at an append counts its new lines from.
    const [pauseFrom, setPauseFrom] = useState<number | undefined>(undefined);

    // Whether the reader has scrolled away from the tail: more than 4px from it, and not where the
    // family last put the view. A log with no layout has no position to read.
    const readerLeft = () => {
        const el = scroller.current;
        if (!el || el.clientHeight === 0) return false;
        return (
            Math.abs(el.scrollTop - placed.current) > 1 &&
            el.scrollHeight - el.clientHeight - el.scrollTop > 4
        );
    };

    // State derived from props, set during render: a pause counts the lines that follow it, and a
    // shorter array, or one whose previous last entry changed, starts over.
    const [seenFollow, setSeenFollow] = useState(follow);
    if (seenFollow !== follow) {
        setSeenFollow(follow);
        if (!follow) setPausedAt(pauseFrom ?? lines.length);
        setPauseFrom(undefined);
    }
    const [seen, setSeen] = useState({
        array: lines,
        length: lines.length,
        last: lines.at(-1),
        left: false,
    });
    if (seen.array !== lines || seen.length !== lines.length) {
        const reset =
            lines.length < seen.length || (seen.length > 0 && lines[seen.length - 1] !== seen.last);
        // Whether the reader had left, read from the position BEFORE the new lines commit, as the
        // Vue family's pre-flush watcher reads it: after the commit the view is always more than
        // 4px from the new tail, so a reader just off it, or a view the browser clamped when the
        // viewport grew, would read as gone.
        // eslint-disable-next-line react-hooks/refs -- a read of the laid-out page before the commit, which no effect can make
        const left = !reset && follow && readerLeft();
        setSeen({ array: lines, length: lines.length, last: lines.at(-1), left });
        if (reset) {
            // A query that still hits the new lines keeps a current hit, so the count is true.
            setCurrent(query !== '' && search && searchOf(lines, ansi, query).length > 0 ? 0 : -1);
            setPausedAt(lines.length);
        }
    }

    const hits = search ? searchOf(lines, ansi, query) : NO_SEARCH;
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
            : formatLabel(labels.logViewerMatches, {
                  current: Math.max(0, index) + 1,
                  // A list cut at the limit says so.
                  total: total >= LOG_HIT_LIMIT ? `${LOG_HIT_LIMIT}+` : total,
              });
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

    // Puts the view at `top` and measures at once, so the window follows without waiting for the
    // scroll event (which does not come when the position does not change).
    const place = (top: number) => {
        const el = scroller.current;
        if (!el) return;
        el.scrollTop = top;
        placed.current = el.scrollTop;
        measure();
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
        const grew = lines.length !== before.length && !over;
        drawn.current = { length: lines.length, last: lines.at(-1) };
        if (follow && grew && seen.left) {
            // The reader scrolled away before this append and its scroll event is not here yet.
            setPauseFrom(before.length);
            askFollow(false);
        } else if (follow) toTail();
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
            mark.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            placed.current = scroller.current?.scrollTop ?? 0;
            measure();
        }
    }, [revealed]);

    const onQuery = (value: string) => {
        setQuery(value);
        const found = search ? searchOf(lines, ansi, value) : NO_SEARCH;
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
        measure();
        if (follow && readerLeft()) askFollow(false);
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

    // A message equal to the last one changes nothing in the document and so is not announced
    // again: it takes or loses a zero-width mark, as the copy family's does.
    const say = (text: string) => setStatus((now) => (now === text ? text + '\u200B' : text));

    const copyAll = async () => {
        const done = await writeToClipboard(logPlainText(lines));
        const message = done ? labels.copied : labels.copyFailed;
        setCopied(done);
        say(message);
        clearTimeout(copyTimer.current);
        // The copy's word and its tick last as long as the copy family's do.
        copyTimer.current = setTimeout(() => {
            setCopied(false);
            setStatus((now) => (now.replace('\u200B', '') === message ? '' : now));
        }, COPIED_MS);
    };
    useEffect(() => () => clearTimeout(copyTimer.current), []);

    const download = () => {
        saveTextFile(downloadName, logPlainText(lines));
    };

    // After a measure: a reader who left pauses following, and a view that fell behind (a log that
    // had no layout when it was mounted) catches up. Read through a ref by the observer.
    const settle = () => {
        const el = scroller.current;
        if (!el) return;
        measure();
        if (!follow) return;
        if (readerLeft()) askFollow(false);
        else if (el.clientHeight > 0 && el.scrollHeight - el.clientHeight - el.scrollTop > 4) {
            toTail();
        } else {
            // A box that grew had its position moved by the browser: that is the place to compare
            // with, or the next shrink reads as a reader who left.
            placed.current = el.scrollTop;
        }
    };
    const settleRef = useRef(settle);
    useLayoutEffect(() => {
        settleRef.current = settle;
    });

    useEffect(() => {
        const el = scroller.current;
        if (!el) return;
        placed.current = el.scrollTop;
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(() => settleRef.current());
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
                        icon={follow ? <PlayIcon /> : <PauseIcon />}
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
                        {copied ? <CheckIcon /> : <CopyIcon />}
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
                    style={maxHeight ? { maxHeight } : undefined}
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
