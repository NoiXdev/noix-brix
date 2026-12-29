import { RESULT_WINDOW_LABELS, formatLabel, splitMatches } from '@noix-dev/brix-core';
import {
    Fragment,
    useEffect,
    useId,
    useRef,
    useState,
    type KeyboardEvent,
    type ReactNode,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';
import { DialogSurface } from '../dialog';
import type { DialogSurfaceProps } from '../dialog/DialogSurface';
import { SearchIcon } from '../icon';
import { Input } from '../input';
import { Keycap } from '../keycap';
import { RecordAvatar } from '../record-avatar';
import { Spinner } from '../spinner';
import type { ResultRow, ResultSection } from './results';

/** A row with a visual lays out in a line; a plain row keeps the shipped column. */
/**
 * How long a retry leaves the status empty before it says the failure again, when the caller
 * answered with neither `pending` nor a change of `failed`. The gap has to outlast one task: a
 * text cleared and restored in the same task is no change to a screen reader.
 */
const RETRY_RESAY_MS = 100;

function hasVisual(row: ResultRow): boolean {
    return row.leading !== undefined || !!row.trailing;
}

/** The text column of a row with a visual; a plain row has none, so its markup is as shipped. */
function TextColumn({ wrap, children }: { wrap: boolean; children: ReactNode }) {
    return wrap ? <span className="flex min-w-0 flex-1 flex-col">{children}</span> : children;
}

/** A row's leading visual: the record avatar, or the caller's icon on a tile. Both are hidden. */
function leadingOf(row: ResultRow): ReactNode {
    const leading = row.leading;
    if (leading?.kind === 'avatar') {
        return (
            <RecordAvatar
                initials={leading.initials}
                src={leading.src}
                aria-hidden="true"
                className="size-7"
            />
        );
    }
    if (leading?.kind === 'icon') {
        const Icon = leading.icon;
        return (
            <span
                data-slot="result-leading"
                aria-hidden="true"
                className="bg-muted text-muted-foreground grid size-7 shrink-0 place-items-center rounded-lg [&_svg]:size-[15px]"
            >
                <Icon />
            </span>
        );
    }
    return null;
}

export type ResultWindowProps = Omit<
    DialogSurfaceProps,
    // A composing family reads the provided portal target only (`PortalTargetProvider`).
    | 'portalTarget'
    | 'open'
    | 'defaultOpen'
    | 'onOpenChange'
    | 'label'
    | 'described'
    | 'children'
    | 'onSelect'
    // The phone forms and the focus place are the dialog's; the window keeps its field focused.
    | 'fullscreenBelow'
    | 'sheet'
    | 'sheetHandle'
    | 'initialFocus'
> & {
    /** Whether the window is open. Give it and the caller owns it; leave it out and it keeps its own. */
    open?: boolean;
    /** Whether the window starts open while it keeps its own state. */
    defaultOpen?: boolean;
    /** Escape, a press outside and a chosen row all ask for `false` here. */
    onOpenChange?: (open: boolean) => void;
    /** The sections to draw, in order. A section with no rows draws nothing. */
    sections: ResultSection[];
    /** The text in the field. Give it and the caller owns it; leave it out and it keeps its own. */
    query?: string;
    /** The field's starting text while it keeps its own. */
    defaultQuery?: string;
    /** Called with the field's text after every change. */
    onQueryChange?: (query: string) => void;
    /**
     * The query to run, trimmed: `debounce` ms after the last typed change, at once on Enter while
     * one waits, and `''` at once when the typed query becomes empty.
     */
    onSearch?: (query: string) => void;
    /** Milliseconds from the last typed change to `onSearch`. */
    debounce?: number;
    /**
     * Whether Enter pressed before the answer is there (while a search waits for the debounce, or
     * while `pending`) is held and opens the answer's selected row. True by default; with false
     * such an Enter opens nothing, now or later.
     */
    holdEnter?: boolean;
    /** While true, Enter is held: it must not open a row from the previous answer. */
    pending?: boolean;
    /**
     * The last answer failed: the window shows its failure state, and a held Enter opens nothing.
     */
    failed?: boolean;
    /** A row was chosen, by Enter or by a press: called with what it opens, and the row itself. */
    onSelect?: (opens: string, row: ResultRow) => void;
    /** Replaces the drawn magnifier glyph in front of the field. */
    magnifier?: ReactNode;
    /**
     * The shortest query the caller searches for. Under it, and with an empty query and no
     * rows, the window shows a hint in place of rows or "No results" (over an empty query,
     * `pending` and `failed` come first). No default: without it nothing changes.
     */
    minQuery?: number;
    /** Given, the failure state draws a "Try again" button that calls it. */
    onRetry?: () => void;
};

/**
 * The window a product opens to search and jump: a field, grouped rows with the match
 * highlighted, an empty state, a failure state and a keyboard contract, on the published
 * `DialogSurface`. Sections arrive as a prop; a selection leaves through `onSelect`, carrying what
 * the row opens and the row itself, and the query to run leaves through `onSearch`. Nothing here ranks, filters,
 * requests or knows what a record is.
 *
 * Restated from the Vue family (`packages/vue/src/components/result-window/ResultWindow.vue`),
 * whose docblock gives the reasons; what follows is what this one does.
 *
 * - **`open` and `query` are controllable.** Give either and the caller owns it (the Vue
 *   family's `open` and `query` with their `update:` events); leave it out and the window keeps
 *   its own, starting from `defaultOpen` and `defaultQuery`. `onOpenChange` and `onQueryChange`
 *   are told every change in both modes.
 * - **`pending` holds Enter.** Enter while `pending` is true opens nothing; once `pending` turns
 *   false the row selected in the answer that cleared it is chosen, unless that answer `failed`
 *   or has no rows. Closing the window forgets a held Enter, also when the close and the end
 *   of `pending` arrive in one update: a held Enter is only ever released into an open window.
 *   The window owns no request: that extends the principle of decision 0017, whose own text is
 *   about application state entering by props, to requests.
 * - **`onSearch` is the query to run**, in the shape `SearchField` has; `onQueryChange` is still
 *   called on every change, and a caller that gives no `onSearch` sees no difference: nothing
 *   waits for it, and Enter opens the selected row. It is called `debounce` ms (250) after the
 *   last change the person typed, with the trimmed query, and only when that query is at least
 *   `minQuery` long (1 without it, counted in code points) and is not the one last sent (an edit
 *   that changes only white space sends nothing). When the typed query becomes empty,
 *   `onSearch('')` is called once, at once, so the caller can drop its rows. Opening the window
 *   calls nothing, whatever the query holds. A waiting search is dropped on close, on unmount,
 *   and when `query` is given a value the window did not report while that search waited (a
 *   change from outside; a late echo of an earlier typed value is not one). **Enter while a
 *   search waits** sends that search at once and is held for its answer, by the same rule as Enter
 *   while `pending`: the row on screen belongs to the previous answer.
 * - **A held Enter opens the selected row of the answer it waited for**: when `pending` clears, or,
 *   for a caller that sets no `pending`, when other rows arrive. It is forgotten when the person
 *   types on, when the answer failed or `pending` clears over no rows, and when the window closes.
 *   A further Enter, with nothing pending, opens the row on screen. `holdEnter={false}` holds none: Enter
 *   while a search waits only sends it, and Enter while `pending` does nothing.
 * - **Stale answers stay the caller's.** The window cannot know which answer belongs to which
 *   search, so a caller whose requests can overtake one another aborts the previous one: an
 *   `AbortController` per `onSearch`, `pending` while it runs.
 *
 *   ```tsx
 *   const running = useRef<AbortController | undefined>(undefined);
 *   async function onSearch(query: string) {
 *       running.current?.abort();
 *       const controller = (running.current = new AbortController());
 *       setPending(true);
 *       try {
 *           setSections(await findSections(query, controller.signal));
 *           setFailed(false);
 *       } catch {
 *           if (controller.signal.aborted) return;
 *           setFailed(true);
 *       } finally {
 *           if (running.current === controller) setPending(false);
 *       }
 *   }
 *   ```
 * - **The selection is remembered by what the row opens** (`ResultRow.opens`), not by its index,
 *   so a refreshed answer or a changed query that still holds the target keeps it selected. Rows
 *   that open the same thing are told apart by the position the selection held: the nearest one
 *   wins. When the target is gone it falls to the first row of the first section that has rows.
 *   A section with no rows draws no heading and is skipped by the selection. While rows are on
 *   screen one of them is always selected, so there is no "nothing highlighted" to arrive from.
 * - **Arrow keys clamp**: ArrowDown on the last row and ArrowUp on the first stay put, as in
 *   `Combobox` and `SearchSelect` (`CLAUDE.md`, "Keyboard ends").
 * - **The match is highlighted from the query, longest term first, in the label and in the
 *   secondary line**, from text segments rendered as nodes: a query containing markup is drawn as
 *   the characters typed. The mark is bold and underlined and names no colour.
 *   Accents are folded and the start of a word is preferred, by core's `splitMatches`: `muller`
 *   marks `Müller`, and a match inside a word is marked only where the term starts none.
 * - **The expanded state is derived**, from whether there are rows to show. The field is a
 *   combobox over a listbox with grouped options; focus stays in the field and the selected row is
 *   its `aria-activedescendant`, scrolled into view as the arrows reach it.
 * - **One polite `role="status"` element changes its text**: the result count, the headings when
 *   they changed since the last answer, the empty state, or the failure. Nothing is announced
 *   while `pending`. The text is written in an effect, after the render that changed the answer.
 * - **Choosing a row closes the window**: `onSelect` is called, then `onOpenChange(false)`.
 * - **Row and heading ids are built from position and `useId`, never from `ResultRow.id`**,
 *   which stays the render key only.
 * - **The only slot is `magnifier`**, a node prop with a drawn default; one that holds nothing
 *   draws the default. A row adds data the window draws, never markup: a `leading` visual (an
 *   icon tile or the record avatar, both `aria-hidden`), a `trailing` word (part of the option's
 *   text, after the secondary line, never highlighted), and a section's 13px `icon`.
 *
 * THE COMMAND PALETTE is this family, not a second one. The empty query draws the sections it is
 * given, so a "recent" list is the caller's section; nothing is stored.
 *
 * - **`minQuery`** (no default): while the trimmed query is longer than 0 and shorter than it,
 *   counted in characters (code points, so an emoji is one), the list area shows the hint
 *   (`resultWindowMinQuery`), which is also the status text, no rows are drawn and Enter opens
 *   nothing. An empty query with no rows shows the same hint, unless `pending` or `failed`
 *   says otherwise: nothing was searched for, and "No results" is only said of a query that was
 *   long enough. An empty query with rows draws
 *   them. A value that is not a positive integer is ignored.
 * - **The loading row** is drawn above the rows while `pending`: a 14px spinner and
 *   `resultWindowSearching`, `aria-hidden` and not announced; the rows stay and Enter stays held.
 *   With no rows yet (the first search) it is drawn alone: no empty line, and no list, so no
 *   `aria-busy` either, and the status keeps its last text.
 * - **`onRetry`**: given, the failure state draws "Try again" (`resultWindowRetry`), whose
 *   mousedown is prevented; a press by any means puts the focus in the field before `onRetry` is
 *   called, so typing goes on there when the button is gone. The failure sentence beside it is
 *   `aria-hidden` (the status carries it) and the button is not; a search that starts after a
 *   failure clears the status (also with `failed` still set), and so does the retry itself,
 *   which says the failure again after 100ms if the caller answers with neither `pending` nor a
 *   change of `failed`, so a second failure is announced.
 * - **The chosen row** takes the listbox recipe's inset ring over the `--accent` wash.
 * - **Escape closes the window and only the window**: one opened over a `Dialog` leaves it open.
 * - **The shortcut is the caller's.** The family binds no global key; `ResultWindowTrigger` is
 *   the button it opens from, and a caller wires Ctrl/Cmd+K itself:
 *
 *   ```tsx
 *   useEffect(() => {
 *       const onKey = (event: KeyboardEvent) => {
 *           if (event.key === 'k' && (event.metaKey || event.ctrlKey) && !event.repeat) {
 *               event.preventDefault();
 *               setOpen(true);
 *           }
 *       };
 *       window.addEventListener('keydown', onKey);
 *       return () => window.removeEventListener('keydown', onKey);
 *   }, []);
 *   ```
 * - **The rest of the props reach the surface**, so a `className`, a `data-*` attribute or
 *   `size` lands on the panel as the Vue fallthrough does; the surface's rules for the engine's
 *   state attributes and `undefined` values apply unchanged.
 *
 * COPY comes from the label contract (`resultWindow*`) and none of it is a prop.
 */
export function ResultWindow({
    open,
    defaultOpen = false,
    onOpenChange,
    sections,
    query,
    defaultQuery = '',
    onQueryChange,
    onSearch,
    debounce = 250,
    holdEnter = true,
    pending = false,
    failed = false,
    onSelect,
    magnifier,
    minQuery,
    onRetry,
    className,
    ...rest
}: ResultWindowProps) {
    const labels = useFamilyLabels(RESULT_WINDOW_LABELS);
    const uid = useId();
    const listId = `${uid}-list`;
    // Built from position, never from a consumer string (see the docblock).
    const rowId = (sectionIndex: number, rowIndex: number): string =>
        `${uid}-row-${sectionIndex}-${rowIndex}`;
    const headingId = (sectionIndex: number): string => `${uid}-heading-${sectionIndex}`;

    const [isOpen, setOpen] = useControllableState<boolean>({
        value: open,
        defaultValue: defaultOpen,
        onChange: onOpenChange,
    });
    const [text, setText] = useControllableState<string>({
        value: query,
        defaultValue: defaultQuery,
        onChange: onQueryChange,
    });

    /** The minimum, when it is a positive integer; anything else is ignored. */
    const minimum =
        minQuery !== undefined && Number.isInteger(minQuery) && minQuery > 0 ? minQuery : null;
    // Code points, not UTF-16 units: an emoji is one character, as the hint says.
    const typed = [...text.trim()].length;
    /** Under the minimum: something typed, and less than the caller searches for. */
    const tooShort = minimum !== null && typed > 0 && typed < minimum;
    const hint = formatLabel(labels.resultWindowMinQuery, { count: minimum ?? 0 });

    /** Only the sections with rows: an empty one has no heading and no place in the selection. */
    const visible = tooShort ? [] : sections.filter((section) => section.rows.length > 0);
    const flat = visible.flatMap((section) => section.rows);
    /** Where each flat row sits: its section and its position inside it, for ids. */
    const places = visible.flatMap((section, sectionIndex) =>
        section.rows.map((_, rowIndex) => ({ sectionIndex, rowIndex })),
    );
    /** The flat index of each visible section's first row, so a row can name its own. */
    const starts: number[] = [];
    let next = 0;
    for (const section of visible) {
        starts.push(next);
        next += section.rows.length;
    }
    const flatIndex = (sectionIndex: number, rowIndex: number): number =>
        (starts[sectionIndex] ?? 0) + rowIndex;
    const idAt = (index: number): string | undefined => {
        const place = places[index];
        return place === undefined ? undefined : rowId(place.sectionIndex, place.rowIndex);
    };
    const total = flat.length;
    /** Nothing typed and nothing to show for it: no search ran, so the hint, not "No results". */
    const idle = minimum !== null && typed === 0 && total === 0;
    const expanded = total > 0 && !failed;

    // What the selection opens and the flat position it held: the position picks between rows
    // that open the same thing.
    const [memory, setMemory] = useState<{ opens: string | null; at: number }>({
        opens: null,
        at: 0,
    });
    let best = -1;
    flat.forEach((row, index) => {
        if (
            row.opens === memory.opens &&
            (best === -1 || Math.abs(index - memory.at) < Math.abs(best - memory.at))
        ) {
            best = index;
        }
    });
    const currentIndex = best === -1 && total > 0 ? 0 : best;
    const current: ResultRow | null = flat[currentIndex] ?? null;
    // Settle the memory on what is actually selected, so a target that returns later does not
    // pull the selection back from where the fallback put it. An empty answer keeps the memory.
    // Set during render, which React allows: it renders again at once, and the second pass finds
    // the memory equal to what it selects.
    if (current !== null && (current.opens !== memory.opens || currentIndex !== memory.at)) {
        setMemory({ opens: current.opens, at: currentIndex });
    }

    function select(index: number): void {
        const row = flat[index];
        // A pointer move over the row already selected changes nothing, so it sets nothing: a
        // fresh object would re-render the window on every pixel.
        if (row !== undefined && (row.opens !== memory.opens || index !== memory.at)) {
            setMemory({ opens: row.opens, at: index });
        }
    }

    function move(step: 1 | -1): void {
        if (total === 0) {
            return;
        }
        const target = Math.min(Math.max(Math.max(currentIndex, 0) + step, 0), total - 1);
        select(target);
        const id = idAt(target);
        if (id !== undefined) {
            // Focus stays in the field, so nothing else scrolls the row into view. The row's id
            // is its position, so the element already on screen is the one the selection reaches.
            document.getElementById(id)?.scrollIntoView?.({ block: 'nearest' });
        }
    }

    const enterHeld = useRef(false);
    /** Which rows are drawn, by content: a caller's fresh array with the same rows is no answer. */
    const answer = JSON.stringify(flat.map((row) => [row.id, row.opens]));

    function choose(row: ResultRow | null): void {
        enterHeld.current = false;
        if (row !== null) {
            onSelect?.(row.opens, row);
            setOpen(false);
        }
    }

    /** A pointer choice: the same emission as Enter, for the row under the pointer. */
    function choosePointed(index: number): void {
        select(index);
        choose(flat[index] ?? null);
    }

    /** The search waiting for the debounce, and its timer; `null` while none waits. */
    const waiting = useRef<string | null>(null);
    const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    /**
     * Every query the window reported since the waiting search began, to tell a late echo of any
     * of them from a change from outside: a caller that answers `onQueryChange` asynchronously can
     * echo an older value after a newer one was typed.
     */
    const reportedWhileWaiting = useRef(new Set<string>());
    /** The query of the last `onSearch`, so an edit that only adds white space sends nothing again. */
    const lastSearched = useRef<string | null>(null);
    /** The query the field holds, typed or from outside, to see the field become empty. */
    const lastQuery = useRef(text);
    // Read when the timer fires, so a search waiting for the debounce reaches the latest handler.
    const latestSearch = useRef(onSearch);
    useEffect(() => {
        latestSearch.current = onSearch;
    });

    function cancelSearch(): void {
        clearTimeout(searchTimer.current);
        searchTimer.current = undefined;
        waiting.current = null;
    }
    useEffect(() => cancelSearch, []);

    function searchNow(query: string): void {
        cancelSearch();
        lastSearched.current = query;
        latestSearch.current?.(query);
    }

    // A query from outside (the caller reset or rewrote it) drops a waiting search and schedules
    // none.
    useEffect(() => {
        lastQuery.current = text;
        if (!reportedWhileWaiting.current.has(text)) {
            cancelSearch();
            reportedWhileWaiting.current.clear();
            lastSearched.current = null;
        }
    }, [text]);

    function onInput(query: string): void {
        const wasEmpty = lastQuery.current.trim() === '';
        // Typing on takes a held Enter back: it asked for the answer to another query.
        enterHeld.current = false;
        // A new wait starts from what is reported now; while one waits, every value is kept.
        if (waiting.current === null) reportedWhileWaiting.current.clear();
        reportedWhileWaiting.current.add(query);
        lastQuery.current = query;
        setText(query);
        const trimmed = query.trim();
        if (trimmed === '') {
            if (wasEmpty) cancelSearch();
            else searchNow('');
            return;
        }
        // Counted as `minQuery` counts: code points. A caller that gives no `onSearch` is given no
        // waiting search, so its Enter opens the selected row as it always did. And the query last
        // sent is not sent again for an edit that changed only white space.
        if (
            [...trimmed].length < (minimum ?? 1) ||
            onSearch === undefined ||
            trimmed === lastSearched.current
        ) {
            cancelSearch();
            return;
        }
        cancelSearch();
        waiting.current = trimmed;
        searchTimer.current = setTimeout(() => searchNow(trimmed), debounce);
    }

    function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        // Enter that commits an IME composition belongs to the composition, not to the list.
        if (event.nativeEvent.isComposing) {
            return;
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            move(event.key === 'ArrowDown' ? 1 : -1);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            if (waiting.current !== null && onSearch !== undefined) {
                // The row on screen belongs to the previous answer: send the search, and hold.
                enterHeld.current = holdEnter;
                searchNow(waiting.current);
            } else if (pending) {
                enterHeld.current = holdEnter;
            } else if (!(event.repeat && enterHeld.current)) {
                // A key kept down is still the Enter that is held.
                choose(current);
            }
        }
    }

    // The row selected in the answer that cleared `pending`, read where the effect runs.
    const latest = useRef({ current, failed, isOpen, choose });
    useEffect(() => {
        latest.current = { current, failed, isOpen, choose };
    });

    // The release asks whether the window is open in the render that cleared `pending`, rather
    // than relying on the close effect below having already dropped the held Enter: when `open`
    // and `pending` turn false in one update both effects run in one commit, in declaration
    // order, and a guard that is part of the release holds whichever order they are written in.
    const wasPending = useRef(pending);
    useEffect(() => {
        const cleared = wasPending.current && !pending;
        wasPending.current = pending;
        if (pending || !enterHeld.current) {
            return;
        }
        if (failed) {
            enterHeld.current = false;
        } else if (cleared || total > 0) {
            // `pending` cleared, or other rows came without it. Rows that only went away are a
            // caller clearing the list before its answer, so the Enter stays held.
            enterHeld.current = false;
            if (latest.current.isOpen) {
                latest.current.choose(latest.current.current);
            }
        }
    }, [pending, failed, answer, total]);

    const lastScope = useRef<string | null>(null);
    useEffect(() => {
        if (!isOpen) {
            enterHeld.current = false;
            lastScope.current = null;
            cancelSearch();
            reportedWhileWaiting.current.clear();
            lastSearched.current = null;
        }
    }, [isOpen]);

    const scope = visible.map((section) => section.heading).join(', ');
    const [announcement, setAnnouncement] = useState('');
    const fieldRef = useRef<HTMLInputElement | null>(null);
    const latestLabels = useRef(labels);
    useEffect(() => {
        latestLabels.current = labels;
    });

    useEffect(() => {
        const words = latestLabels.current;
        if (tooShort) {
            setAnnouncement(formatLabel(words.resultWindowMinQuery, { count: minimum ?? 0 }));
        } else if (pending) {
            // A search after a failure clears it, `failed` still set or not, so the same sentence
            // is announced again if the search fails too; any other text is kept, so a stale
            // answer is not repeated.
            setAnnouncement((said) => (said === words.resultWindowFailed ? '' : said));
            return;
        } else if (failed) {
            setAnnouncement(words.resultWindowFailed);
        } else if (total === 0) {
            setAnnouncement(
                idle
                    ? formatLabel(words.resultWindowMinQuery, { count: minimum ?? 0 })
                    : words.resultWindowEmpty,
            );
        } else {
            const count = formatLabel(words.resultWindowCount, { count: total });
            setAnnouncement(
                lastScope.current !== null && lastScope.current !== scope
                    ? `${count}. ${formatLabel(words.resultWindowScope, { scope })}`
                    : count,
            );
            lastScope.current = scope;
        }
    }, [tooShort, idle, minimum, failed, pending, total, scope]);

    // A retry clears the status. A caller that answers with neither `pending` nor a change of
    // `failed` (it failed again at once, or holds `failed` while it asks) has the failure said
    // again after `RETRY_RESAY_MS`, so a retry is never silent.
    const [retries, setRetries] = useState(0);
    const live = useRef({ failed, pending, tooShort });
    useEffect(() => {
        live.current = { failed, pending, tooShort };
    });
    useEffect(() => {
        if (retries === 0) return;
        const timer = setTimeout(() => {
            const now = live.current;
            if (now.failed && !now.pending && !now.tooShort) {
                const words = latestLabels.current;
                setAnnouncement((said) => (said === '' ? words.resultWindowFailed : said));
            }
        }, RETRY_RESAY_MS);
        return () => clearTimeout(timer);
    }, [retries]);

    return (
        <DialogSurface
            {...rest}
            open={isOpen}
            onOpenChange={setOpen}
            label={labels.resultWindowName}
            described={false}
            className={cn('flex flex-col overflow-hidden p-0', className)}
        >
            <div className="border-border flex items-center gap-2 border-b px-3 py-2">
                <span
                    data-testid="result-magnifier"
                    className="text-muted-foreground inline-flex shrink-0"
                >
                    {nodeOr(magnifier, <SearchIcon className="size-4" />)}
                </span>
                <Input
                    ref={fieldRef}
                    value={text}
                    onValueChange={onInput}
                    role="combobox"
                    autoComplete="off"
                    placeholder={labels.resultWindowPlaceholder}
                    aria-label={labels.resultWindowField}
                    aria-expanded={expanded ? 'true' : 'false'}
                    aria-controls={expanded ? listId : undefined}
                    aria-activedescendant={expanded ? idAt(currentIndex) : undefined}
                    aria-autocomplete="list"
                    aria-haspopup="listbox"
                    onKeyDown={onKeyDown}
                />
            </div>

            <p role="status" aria-live="polite" data-testid="result-status" className="sr-only">
                {announcement}
            </p>

            {pending && !tooShort && !failed ? (
                <div
                    data-testid="result-loading"
                    aria-hidden="true"
                    className="text-muted-foreground flex items-center gap-2 px-3 pt-1.5 pb-2 text-xs"
                >
                    <Spinner size="sm" className="text-primary" />
                    {labels.resultWindowSearching}
                </div>
            ) : null}

            <div className="min-h-0 flex-1 overflow-y-auto">
                {tooShort || (idle && !pending && !failed) ? (
                    <p
                        data-testid="result-min-query"
                        aria-hidden="true"
                        className="text-muted-foreground px-4 py-6 text-center text-sm"
                    >
                        {hint}
                    </p>
                ) : failed && onRetry ? (
                    <p
                        data-testid="result-failed"
                        className="text-destructive px-4 py-6 text-center text-sm"
                    >
                        <span aria-hidden="true">{labels.resultWindowFailed}</span>
                        <button
                            type="button"
                            data-slot="result-retry"
                            className="text-primary-on-wash focus-visible:ring-ring focus-visible:ring-offset-background ms-1.5 rounded underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                                // By pointer or by key, the focus goes back to the field first.
                                setAnnouncement('');
                                setRetries((count) => count + 1);
                                fieldRef.current?.focus({ preventScroll: true });
                                onRetry();
                            }}
                        >
                            {labels.resultWindowRetry}
                        </button>
                    </p>
                ) : failed ? (
                    <p
                        data-testid="result-failed"
                        aria-hidden="true"
                        className="text-destructive px-4 py-6 text-center text-sm"
                    >
                        {labels.resultWindowFailed}
                    </p>
                ) : total === 0 && pending ? null : total === 0 ? (
                    <p
                        data-testid="result-empty"
                        aria-hidden="true"
                        className="text-muted-foreground px-4 py-6 text-center text-sm"
                    >
                        {labels.resultWindowEmpty}
                    </p>
                ) : (
                    <div
                        id={listId}
                        role="listbox"
                        aria-label={labels.resultWindowField}
                        aria-busy={pending ? 'true' : undefined}
                        className="p-1"
                    >
                        {visible.map((section, sectionIndex) => (
                            <div
                                key={section.key}
                                role="group"
                                aria-labelledby={headingId(sectionIndex)}
                            >
                                <div
                                    id={headingId(sectionIndex)}
                                    data-slot="result-heading"
                                    className={cn(
                                        'text-muted-foreground px-3 pt-2 pb-1 text-xs font-semibold',
                                        section.icon && 'flex items-center gap-1.5',
                                    )}
                                >
                                    {section.icon ? (
                                        // The caller's icon takes a class only, so the wrapper hides it.
                                        <span aria-hidden="true" className="inline-flex shrink-0">
                                            <section.icon className="size-[13px]" />
                                        </span>
                                    ) : null}
                                    {section.heading}
                                </div>
                                {section.rows.map((row, rowIndex) => {
                                    const index = flatIndex(sectionIndex, rowIndex);
                                    const selected = index === currentIndex;
                                    return (
                                        <div
                                            id={rowId(sectionIndex, rowIndex)}
                                            key={row.id}
                                            role="option"
                                            data-slot="result-row"
                                            aria-selected={selected ? 'true' : 'false'}
                                            className={cn(
                                                'flex min-w-0 cursor-pointer rounded-md px-3 py-1.5 text-sm',
                                                hasVisual(row)
                                                    ? 'items-center gap-2.5'
                                                    : 'flex-col',
                                                selected
                                                    ? 'bg-accent text-accent-foreground ring-ring ring-2 ring-inset'
                                                    : 'text-popover-foreground',
                                            )}
                                            onPointerMove={() => select(index)}
                                            onClick={() => choosePointed(index)}
                                        >
                                            {leadingOf(row)}
                                            <TextColumn wrap={hasVisual(row)}>
                                                <span data-slot="result-label" className="truncate">
                                                    {splitMatches(row.label, text).map(
                                                        (part, key) =>
                                                            part.match ? (
                                                                <mark
                                                                    key={key}
                                                                    className="bg-transparent font-bold text-inherit underline"
                                                                >
                                                                    {part.text}
                                                                </mark>
                                                            ) : (
                                                                <Fragment key={key}>
                                                                    {part.text}
                                                                </Fragment>
                                                            ),
                                                    )}
                                                </span>
                                                {row.secondary ? (
                                                    <span
                                                        data-slot="result-secondary"
                                                        className={cn(
                                                            'truncate text-xs',
                                                            selected
                                                                ? 'text-accent-foreground'
                                                                : 'text-muted-foreground',
                                                        )}
                                                    >
                                                        {splitMatches(row.secondary, text).map(
                                                            (part, key) =>
                                                                part.match ? (
                                                                    <mark
                                                                        key={key}
                                                                        className="bg-transparent font-bold text-inherit underline"
                                                                    >
                                                                        {part.text}
                                                                    </mark>
                                                                ) : (
                                                                    <Fragment key={key}>
                                                                        {part.text}
                                                                    </Fragment>
                                                                ),
                                                        )}
                                                    </span>
                                                ) : null}
                                            </TextColumn>
                                            {row.trailing ? (
                                                <span
                                                    data-slot="result-trailing"
                                                    className={cn(
                                                        'ms-auto text-[11px]',
                                                        selected
                                                            ? 'text-accent-foreground'
                                                            : 'text-muted-foreground',
                                                    )}
                                                >
                                                    {row.trailing}
                                                </span>
                                            ) : null}
                                        </div>
                                    );
                                })}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div
                data-testid="result-hints"
                className="border-border text-muted-foreground flex items-center gap-4 border-t px-3 py-2 text-xs"
            >
                <span className="inline-flex items-center gap-1.5">
                    <Keycap keys={['↑']} />
                    <Keycap keys={['↓']} />
                    {labels.resultWindowHintMove}
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <Keycap keys={['↵']} />
                    {labels.resultWindowHintOpen}
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <Keycap keys={['Esc']} />
                    {labels.resultWindowHintClose}
                </span>
            </div>
        </DialogSurface>
    );
}
