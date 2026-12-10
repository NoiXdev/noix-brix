import { formatLabel } from '@noix-dev/brix-core';
import {
    Fragment,
    useEffect,
    useId,
    useRef,
    useState,
    type KeyboardEvent,
    type ReactNode,
} from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';
import { DialogSurface } from '../dialog';
import type { DialogSurfaceProps } from '../dialog/DialogSurface';
import { SearchIcon } from '../icon';
import { Input } from '../input';
import { Keycap } from '../keycap';
import { splitMatches, type ResultRow, type ResultSection } from './results';

export type ResultWindowProps = Omit<
    DialogSurfaceProps,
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
    /** While true, Enter is held: it must not open a row from the previous answer. */
    pending?: boolean;
    /**
     * The last answer failed: the window shows its failure state, and a held Enter opens nothing.
     */
    failed?: boolean;
    /** A row was chosen, by Enter or by a press: called with what it opens. */
    onSelect?: (opens: string) => void;
    /** Replaces the drawn magnifier glyph in front of the field. */
    magnifier?: ReactNode;
};

/**
 * The window a product opens to search and jump: a field, grouped rows with the match
 * highlighted, an empty state, a failure state and a keyboard contract, on the published
 * `DialogSurface`. Sections arrive as a prop; a selection leaves through `onSelect`, carrying what
 * the row opens. Nothing here ranks, filters or knows what a record is.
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
 *   draws the default.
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
    pending = false,
    failed = false,
    onSelect,
    magnifier,
    className,
    ...rest
}: ResultWindowProps) {
    const labels = useUiLabels();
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

    /** Only the sections with rows: an empty one has no heading and no place in the selection. */
    const visible = sections.filter((section) => section.rows.length > 0);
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

    function choose(row: ResultRow | null): void {
        if (row !== null) {
            onSelect?.(row.opens);
            setOpen(false);
        }
    }

    /** A pointer choice: the same emission as Enter, for the row under the pointer. */
    function choosePointed(index: number): void {
        select(index);
        choose(flat[index] ?? null);
    }

    const enterHeld = useRef(false);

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
            if (pending) {
                enterHeld.current = true;
            } else {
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
    useEffect(() => {
        if (!pending && enterHeld.current) {
            enterHeld.current = false;
            if (latest.current.isOpen && !latest.current.failed) {
                latest.current.choose(latest.current.current);
            }
        }
    }, [pending]);

    const lastScope = useRef<string | null>(null);
    useEffect(() => {
        if (!isOpen) {
            enterHeld.current = false;
            lastScope.current = null;
        }
    }, [isOpen]);

    const scope = visible.map((section) => section.heading).join(', ');
    const [announcement, setAnnouncement] = useState('');
    const latestLabels = useRef(labels);
    useEffect(() => {
        latestLabels.current = labels;
    });

    useEffect(() => {
        const words = latestLabels.current;
        if (failed) {
            setAnnouncement(words.resultWindowFailed);
        } else if (pending) {
            return;
        } else if (total === 0) {
            setAnnouncement(words.resultWindowEmpty);
        } else {
            const count = formatLabel(words.resultWindowCount, { count: total });
            setAnnouncement(
                lastScope.current !== null && lastScope.current !== scope
                    ? `${count}. ${formatLabel(words.resultWindowScope, { scope })}`
                    : count,
            );
            lastScope.current = scope;
        }
    }, [failed, pending, total, scope]);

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
                    value={text}
                    onValueChange={setText}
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

            <div className="min-h-0 flex-1 overflow-y-auto">
                {failed ? (
                    <p
                        data-testid="result-failed"
                        aria-hidden="true"
                        className="text-destructive px-4 py-6 text-center text-sm"
                    >
                        {labels.resultWindowFailed}
                    </p>
                ) : total === 0 ? (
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
                                    className="text-muted-foreground px-3 pt-2 pb-1 text-xs font-semibold"
                                >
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
                                                'flex min-w-0 cursor-pointer flex-col rounded-md px-3 py-1.5 text-sm',
                                                selected
                                                    ? 'bg-accent text-accent-foreground'
                                                    : 'text-popover-foreground',
                                            )}
                                            onPointerMove={() => select(index)}
                                            onClick={() => choosePointed(index)}
                                        >
                                            <span data-slot="result-label" className="truncate">
                                                {splitMatches(row.label, text).map((part, key) =>
                                                    part.match ? (
                                                        <mark
                                                            key={key}
                                                            className="bg-transparent font-bold text-inherit underline"
                                                        >
                                                            {part.text}
                                                        </mark>
                                                    ) : (
                                                        <Fragment key={key}>{part.text}</Fragment>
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
