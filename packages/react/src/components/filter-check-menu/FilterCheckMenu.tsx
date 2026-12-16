import {
    FILTER_CHECK_MENU_LABELS,
    createNumberFormat,
    formatLabel,
    movePanelFocus,
    foldSearch,
    panelFocusables,
} from '@noix-dev/brix-core';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentPropsWithRef, KeyboardEvent, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';
import { buttonVariants } from '../button';
import { Checkbox } from '../checkbox';
import { ChevronDownIcon, ChevronUpIcon } from '../icon';
import { Input } from '../input';
import { PopoverPanel } from '../popover-panel';
import type { FilterCheckOption } from './filterCheckOption';

export type FilterCheckMenuProps = Omit<
    ComponentPropsWithRef<'button'>,
    'value' | 'defaultValue' | 'children' | 'onChange' | 'type'
> & {
    /** The panel's heading and the trigger's text, e.g. 'Job status'. */
    label: string;
    /**
     * Text on the trigger when it should differ from the heading, e.g. a summary of the
     * selection such as 'Only: On the bench'. Omit for the trigger to show `label`.
     */
    triggerLabel?: string;
    /**
     * The entries to tick, in order: each a key, a label and the values it stands for, optionally
     * with a count and one level of children.
     */
    options: FilterCheckOption[];
    /** Selected values, flat. May hold values no entry stands for; they are kept as they are. */
    value?: string[];
    /** The selection the menu starts on while it keeps its own. */
    defaultValue?: string[];
    /** Called with the whole new selection after every press; `[]` is a valid selection. */
    onValueChange?: (values: string[]) => void;
    /** Entries from this index on live behind the reveal. Omit for no collapsing. */
    collapseAfter?: number;
    /** Divider caption above the collapsed tail, e.g. 'Finished jobs from here'. */
    collapseLabel?: string;
    /** Overrides the contract's `revealMore`; the hidden count is appended in brackets. */
    revealLabel?: string;
    /** Overrides the contract's `hideMore`. */
    hideLabel?: string;
    /** Overrides the contract's `variants`: the noun after a group's child count. */
    childrenLabel?: string;
    /**
     * A search field above the entries. Worth it from a few dozen entries on; below that
     * it is one more thing to look past, so it is opt-in rather than a length threshold.
     * It finds a label in any case and with or without accents (`muller` finds `Müller`).
     */
    searchable?: boolean;
    /** Overrides the contract's `search`. */
    searchPlaceholder?: string;
    /** Overrides the contract's `nothingFound`. */
    emptyLabel?: string;
    /** Overrides the contract's `reset`. */
    resetLabel?: string;
    /**
     * The locale the counts are grouped in. Left out, the provided language
     * (`UiLanguageProvider`), else `Intl.NumberFormat` takes the runtime's own locale —
     * deliberately, and not `'en-US'` or `'de-DE'`: a consumer who
     * supplies a catalogue in their language should not get American digit grouping
     * beside it. A tag `Intl` refuses (`en_US`) falls back to the runtime's own too. A
     * caller who wants a fixed grouping names it here.
     */
    locale?: string;
    /**
     * The trigger's arrow. Anything that draws nothing (`undefined`, `null`, `false`, `true`, an
     * empty or whitespace-only string, an empty fragment) draws the package's own chevron, as a
     * Vue slot that renders nothing falls back to its default; `0` is content.
     */
    chevronIcon?: ReactNode;
    /** A closed group's toggle and the closed reveal. Falls back as `chevronIcon` does. */
    expandIcon?: ReactNode;
    /** An open group's toggle and the open reveal. Falls back as `chevronIcon` does. */
    collapseIcon?: ReactNode;
};

type CheckState = boolean | 'indeterminate';

interface EntryRow {
    kind: 'entry';
    key: string;
    option: FilterCheckOption;
    child: boolean;
    // The React key: `t` and the option's key for a top-level row, `i`, the group's key and the
    // child's for a child row (`rowKey`), so a child that shares a key with a top-level option,
    // or with a child of another group, cannot collide with it.
    reactKey: string;
    tail: boolean;
    // A group's expand/collapse button. Off while searching, where the matching children are
    // already on screen and a toggle would claim to control something that is not in play.
    toggleable: boolean;
}
interface DividerRow {
    kind: 'divider';
    key: string;
}
type Row = EntryRow | DividerRow;

const NO_VALUES: string[] = [];

/**
 * What a row is, said by the component rather than read off the classes that happen to draw
 * it. The playground's contrast drive keys its tail and child assertions on this rather than
 * on `text-muted-foreground` and `border-l-2`, which would tie the one instrument nothing else
 * checks to a restyle.
 *
 * A token list, not one value: a child of a group that sits in the tail is both, and the two
 * selectors have to keep counting it twice as the classes did.
 */
function rowKinds(row: EntryRow): string | undefined {
    const kinds = [row.child ? 'child' : '', row.tail ? 'tail' : ''].filter((kind) => kind !== '');
    return kinds.length > 0 ? kinds.join(' ') : undefined;
}

/**
 * A row's React key; see `EntryRow.reactKey`. Written as the JSON of an array, so no key can be
 * read as the start of another, and so the prefixes sit in a call's arguments, where
 * `parity:check` reads no class.
 */
function rowKey(key: string, group?: string): string {
    return JSON.stringify(group === undefined ? ['t', key] : ['i', group, key]);
}

function isGroup(option: FilterCheckOption): boolean {
    return (option.children?.length ?? 0) > 0;
}

/** Whether the label holds the folded term, in any case and with or without accents. */
function hits(option: FilterCheckOption, needle: string): boolean {
    return foldSearch(option.label).includes(needle);
}

/** `props` without any key whose value is `undefined`, so such a key erases nothing written before it. */
function defined<T extends object>(props: T): T {
    return Object.fromEntries(
        Object.entries(props).filter(([, value]) => value !== undefined),
    ) as T;
}

/**
 * A filter dropdown: checkboxes, one level of grouping (a group's children are leaves, never
 * deeper), an optional count beside each entry, an optional search field, an optional tail
 * collapsed behind a reveal, and a reset. The model is the flat list of selected values, as
 * `value`, `onValueChange` and `defaultValue`. Once a defined `value` has been given the caller
 * keeps owning it, and a later `undefined` reads as nothing selected.
 *
 * AN EMPTY SELECTION IS VALID and means "unfiltered". That is the caller's contract and nothing
 * here refuses to report `[]`.
 *
 * THE PANEL is the `PopoverPanel` shell, named by its trigger: the shell has no label prop, so
 * the panel's accessible name is the trigger's own content, `triggerLabel ?? label` and the
 * count badge. `label` is also the panel's visible heading. The shell supplies dismissal on an
 * outside press, Escape with focus back on the trigger, and the portal; it supplies no focus
 * trap and no tab stop, so what sits in the panel decides its stops, and Tab here (Shift+Tab
 * too) closes the panel and leaves focus on the trigger instead of stranding it in a portal at
 * the end of the document. The key itself is not cancelled. ArrowDown and ArrowUp move through
 * the panel's controls in DOM order and wrap (`panelFocus.ts` in `@noix-dev/brix-core` says
 * why); they are cancelled, and every other key is left to the control. The panel takes the
 * first focus itself through `onOpenAutoFocus`: the search field, else the first entry, else
 * the first focusable control, which is the reset button only when the panel holds no field and
 * no entry.
 * A panel with nothing focusable in it takes no focus, and Escape still closes it. After a reset
 * the same choice is made again, once the parent's new value has rendered.
 *
 * VALUES THE MENU DOES NOT RENDER SURVIVE. A click adds or removes the clicked entry's values
 * and leaves everything else where it is: values the options do not cover, and the children of
 * a group that is not expanded. A value held twice counts once; a press on its entry removes
 * every copy, and copies of anything else are kept. A selected entry behind the reveal opens
 * the tail when the menu opens, because the trigger counts it and a menu that hid it would
 * contradict its own badge; that is a starting state only, and unchecking the last such entry
 * does not shut it. The tail and the expanded groups belong to the component, not to one
 * opening; the query belongs to one opening and is cleared when the panel closes, however it
 * closes. An entry that stands for no value reads unchecked, and a press on it reports the
 * selection unchanged.
 *
 * `collapseAfter` is the index from which entries sit behind the reveal. Omitted: nothing is
 * collapsed. 0 (or less): every entry is behind the reveal. At or beyond the number of
 * entries: nothing is behind it, so there is no reveal and no divider.
 *
 * SEARCH covers every entry, the collapsed tail included: a search that skipped them would
 * answer "nothing found" about entries that are there. A group shows when its own label or a
 * child's matches, with the matching children listed; a group matched on its own label alone
 * stands alone and its checkbox still selects the whole group.
 *
 * WORDING comes from the labels contract (`revealMore`, `hideMore`, `variants`, `search`,
 * `searchIn`, `nothingFound`, `reset`). A prop of the same job (`revealLabel`, `hideLabel`,
 * `childrenLabel`, `searchPlaceholder`, `emptyLabel`, `resetLabel`) beats the contract for one
 * call site. The trigger's text is not wording: it is the caller's `label`.
 *
 * EVERY NUMBER IS GROUPED, through one `Intl.NumberFormat`: an entry's count, a group's child
 * count in both the label and the button, and the reveal's hidden count. `locale` names the
 * grouping; left out it is the runtime's own.
 *
 * THE GLYPHS are node props (ADR 0013): `chevronIcon` (the trigger's), and `expandIcon` and
 * `collapseIcon`, which are shared by a group's toggle and by the reveal, closed and open.
 *
 * Attributes (`id`, `aria-*`, `data-*`, `style`, handlers, the ref) and `className` land on the
 * trigger, and a consumer's attribute beats the family's own default: its `data-testid`
 * replaces `filter-check-trigger`, and its `className` is merged over the trigger's with `cn`.
 * The one exception is `type`, which is always `button`: a trigger that submitted a form would
 * be a defect. A consumer prop given as `undefined` erases nothing. A consumer's `onClick` runs
 * before the shell's own, and its `preventDefault()` keeps the menu shut (ADR 0023); the family
 * does no work of its own on that press.
 *
 * THE SHELL KEEPS ITS OWN STATE ATTRIBUTES: it takes `aria-expanded`, `aria-controls` and
 * `data-state` off the trigger, so a consumer value for one of those three never reaches it,
 * as in the Vue shell.
 */
export function FilterCheckMenu({
    label,
    triggerLabel,
    options,
    value,
    defaultValue,
    onValueChange,
    collapseAfter,
    collapseLabel,
    revealLabel,
    hideLabel,
    childrenLabel,
    searchable = false,
    searchPlaceholder,
    emptyLabel,
    resetLabel,
    locale,
    chevronIcon,
    expandIcon,
    collapseIcon,
    className,
    ...consumer
}: FilterCheckMenuProps) {
    const rest = defined(consumer);
    const contract = useFamilyLabels(FILTER_CHECK_MENU_LABELS);

    const text = {
        reveal: revealLabel ?? contract.revealMore,
        hide: hideLabel ?? contract.hideMore,
        children: childrenLabel ?? contract.variants,
        placeholder: searchPlaceholder ?? contract.search,
        empty: emptyLabel ?? contract.nothingFound,
        reset: resetLabel ?? contract.reset,
    };

    const [model, setModel] = useControllableState<string[] | undefined>({
        value,
        defaultValue: defaultValue ?? NO_VALUES,
        onChange: onValueChange as ((next: string[] | undefined) => void) | undefined,
        // Once given a value, the caller keeps it: a later `undefined` shows nothing selected.
        latch: true,
    });
    const values = model ?? NO_VALUES;

    // Every count this menu draws goes through one formatter.
    const provided = useUiLanguage();
    const language = locale ?? provided;
    const numberFormatter = useMemo(() => createNumberFormat(language), [language]);
    function formatCount(count: number | undefined): string {
        return numberFormatter.format(count ?? 0);
    }

    const panelEl = useRef<HTMLDivElement | null>(null);
    const [open, setOpen] = useState(false);
    // Both states belong to the component, not to one opening of the menu: once the tail or a
    // group is open it stays open until the user closes it again.
    const [tailOpen, setTailOpen] = useState(false);
    const [expandedGroups, setExpandedGroups] = useState<ReadonlySet<string>>(() => new Set());
    // The query belongs to one opening, not to the component: a menu reopened on a stale query
    // would show a handful of entries and no sign of why. Cleared when the panel closes.
    const [query, setQuery] = useState('');
    // Bumped by a reset; the effect below hands focus back into the panel after the render.
    const [refocus, setRefocus] = useState(0);

    const selected = new Set(values);

    function stateOf(option: FilterCheckOption): CheckState {
        const count = option.values.filter((entry) => selected.has(entry)).length;
        if (count === 0) {
            return false;
        }
        return count === option.values.length ? true : 'indeterminate';
    }

    // Top-level entries only; a group counts once, and only while every child is selected.
    const selectedCount = options.filter((option) => stateOf(option) === true).length;

    const at = collapseAfter === undefined ? options.length : Math.max(0, collapseAfter);
    const head = options.slice(0, at);
    const tail = options.slice(at);

    // The reveal counts what the user would see appear: a group is its children, not one entry.
    const hiddenCount = tail.reduce((sum, option) => sum + (option.children?.length || 1), 0);

    function entryRows(list: FilterCheckOption[], inTail: boolean): EntryRow[] {
        return list.flatMap((option) => {
            const row: EntryRow = {
                kind: 'entry',
                key: option.key,
                option,
                child: false,
                reactKey: rowKey(option.key),
                tail: inTail,
                toggleable: true,
            };
            if (!isGroup(option) || !expandedGroups.has(option.key)) {
                return [row];
            }
            const children = (option.children ?? []).map((child): EntryRow => ({
                kind: 'entry',
                key: child.key,
                option: child,
                child: true,
                reactKey: rowKey(child.key, option.key),
                tail: inTail,
                toggleable: true,
            }));
            return [row, ...children];
        });
    }

    const trimmedQuery = searchable ? query.trim() : '';
    const searching = trimmedQuery.length > 0;

    /**
     * Search rows, drawn from every option, the collapsed tail included. A group is shown when its
     * own label matches or any child's does, and the children listed are the matching ones. A
     * group that matches on its own label with no matching child stands alone: its checkbox still
     * selects the whole group.
     */
    function searchRows(): Row[] {
        const needle = foldSearch(trimmedQuery);
        return options.flatMap((option): Row[] => {
            const row: EntryRow = {
                kind: 'entry',
                key: option.key,
                option,
                child: false,
                reactKey: rowKey(option.key),
                tail: false,
                toggleable: false,
            };
            if (!isGroup(option)) {
                return hits(option, needle) ? [row] : [];
            }
            const children = (option.children ?? [])
                .filter((child) => hits(child, needle))
                .map((child): EntryRow => ({
                    kind: 'entry',
                    key: child.key,
                    option: child,
                    child: true,
                    reactKey: rowKey(child.key, option.key),
                    tail: false,
                    toggleable: false,
                }));
            if (children.length === 0 && !hits(option, needle)) {
                return [];
            }
            return [row, ...children];
        });
    }

    let rows: Row[];
    if (searching) {
        rows = searchRows();
    } else {
        rows = entryRows(head, false);
        if (tail.length > 0) {
            rows.push({ kind: 'divider', key: '__divider__' });
            if (tailOpen) {
                rows.push(...entryRows(tail, true));
            }
        }
    }

    // Adds and removes by value and leaves everything else where it is, so values the menu
    // does not render (collapsed away, or unknown to `options`) survive a click on a visible one.
    function toggle(option: FilterCheckOption): void {
        if (stateOf(option) === false) {
            const added = [...new Set(option.values)].filter((entry) => !selected.has(entry));
            setModel([...values, ...added]);
            return;
        }
        const removed = new Set(option.values);
        setModel(values.filter((entry) => !removed.has(entry)));
    }

    function toggleGroup(key: string): void {
        const next = new Set(expandedGroups);
        if (!next.delete(key)) {
            next.add(key);
        }
        setExpandedGroups(next);
    }

    /**
     * Where focus belongs when the panel appears, or when whatever held it was removed: the
     * search field, else the first entry, else anything at all inside the panel. The reset
     * button is the panel's first focusable element and the last thing a user opening the menu
     * wants, so it takes focus only through that last fallback, when there is nothing else.
     *
     * The last fallback is not pedantry. The panel's keyboard handlers are bound to the panel, so
     * focus on `<body>` leaves an open menu that cannot be navigated by the arrows: a trap,
     * reachable the moment a menu renders no entries.
     */
    function focusIntoPanel(): void {
        const panel = panelEl.current;
        const target =
            panel?.querySelector<HTMLElement>('[data-filter-search]') ??
            panel?.querySelector<HTMLElement>('[data-filter-entry]') ??
            panelFocusables(panel)[0];
        target?.focus();
    }

    // The reset button unmounts itself the moment the parent takes the empty selection, taking
    // the focus with it. Hand focus back into the panel after that render.
    useEffect(() => {
        if (refocus > 0) focusIntoPanel();
    }, [refocus]);

    function changeOpen(next: boolean): void {
        if (next) {
            // Whatever is selected is on screen from the start, tail included. The trigger counts
            // those entries, so hiding them behind the reveal would have the menu contradict its
            // own badge. Only the initial state: unchecking the last one must not snap it shut.
            const selectedInTail = tail.some((option) => stateOf(option) !== false);
            setTailOpen((current) => current || selectedInTail);
        } else {
            setQuery('');
        }
        setOpen(next);
    }

    function onPanelKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            movePanelFocus(panelEl.current, 1);
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            movePanelFocus(panelEl.current, -1);
        } else if (event.key === 'Tab') {
            changeOpen(false);
        }
    }

    function reset(): void {
        setModel([]);
        setRefocus((tick) => tick + 1);
    }

    return (
        <PopoverPanel
            open={open}
            onOpenChange={changeOpen}
            // The shell's engine would focus the panel's first tabbable element, which is the
            // reset button whenever there is a selection. Take the focus ourselves.
            onOpenAutoFocus={(event) => {
                event.preventDefault();
                focusIntoPanel();
            }}
            trigger={
                <button
                    data-testid="filter-check-trigger"
                    {...rest}
                    type="button"
                    className={cn(
                        buttonVariants({ variant: 'outline', size: 'sm' }),
                        // `text-primary-on-wash`, not `text-primary`: the label sits on the
                        // 10% wash right beside it, where not every area hue clears WCAG AA.
                        values.length > 0 &&
                            'border-primary bg-primary/10 text-primary-on-wash hover:bg-primary/15 dark:bg-primary/15',
                        className,
                    )}
                >
                    <span className="truncate">{triggerLabel ?? label}</span>
                    {selectedCount > 0 ? (
                        <span
                            data-testid="filter-check-count"
                            className="bg-primary text-primary-foreground rounded-full px-1.5 text-[10px] leading-4 font-extrabold"
                        >
                            {selectedCount}
                        </span>
                    ) : null}
                    {nodeOr(chevronIcon, <ChevronDownIcon className="text-muted-foreground" />)}
                </button>
            }
            panel={
                <div
                    ref={panelEl}
                    data-testid="filter-check-panel"
                    className="w-72 max-w-full"
                    onKeyDown={onPanelKeyDown}
                >
                    <div className="flex items-center gap-2 px-2 pt-1 pb-1.5">
                        <span className="text-muted-foreground text-[9.5px] font-extrabold tracking-wider uppercase">
                            {label}
                        </span>
                        {values.length > 0 ? (
                            <button
                                type="button"
                                data-testid="filter-check-clear"
                                className="text-primary-on-wash hover:bg-primary/10 focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded px-1 py-0.5 text-[10.5px] font-bold outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                                onClick={reset}
                            >
                                {text.reset}
                            </button>
                        ) : null}
                    </div>

                    {searchable ? (
                        <Input
                            value={query}
                            onValueChange={setQuery}
                            data-filter-search=""
                            data-testid="filter-check-search"
                            type="search"
                            placeholder={text.placeholder}
                            aria-label={formatLabel(contract.searchIn, { label })}
                            className="mb-1.5 h-7 px-2 text-[12.5px] md:text-[12.5px]"
                        />
                    ) : null}

                    <ul>
                        {rows.map((row) =>
                            row.kind === 'divider' ? (
                                <li
                                    key="d:divider"
                                    role="separator"
                                    data-testid="filter-check-divider"
                                    className="text-muted-foreground my-1.5 flex items-center gap-2 px-0.5 text-[10px] font-bold"
                                >
                                    <span className="bg-border h-px flex-1" />
                                    {collapseLabel ? (
                                        <>
                                            <span>{collapseLabel}</span>
                                            <span className="bg-border h-px flex-1" />
                                        </>
                                    ) : null}
                                </li>
                            ) : (
                                <li
                                    key={row.reactKey}
                                    data-testid={`filter-check-row-${row.key}`}
                                    data-row={rowKinds(row)}
                                    className={cn(
                                        'hover:bg-muted flex items-center gap-1.5 rounded px-2 py-1 text-[12.5px]',
                                        row.child &&
                                            'border-border ml-4.5 rounded-l-none border-l-2 pl-2',
                                        row.tail && 'text-muted-foreground',
                                    )}
                                >
                                    <label
                                        className={cn(
                                            'flex min-w-0 cursor-pointer items-center gap-2',
                                            !(isGroup(row.option) && row.toggleable) && 'flex-1',
                                        )}
                                    >
                                        <Checkbox
                                            className="size-4 rounded"
                                            data-filter-entry=""
                                            data-testid={`filter-check-option-${row.key}`}
                                            value={stateOf(row.option)}
                                            onValueChange={() => toggle(row.option)}
                                        />
                                        <span className="min-w-0 truncate">{row.option.label}</span>
                                    </label>
                                    {isGroup(row.option) && row.toggleable ? (
                                        <button
                                            type="button"
                                            data-testid={`filter-check-group-toggle-${row.key}`}
                                            aria-expanded={expandedGroups.has(row.key)}
                                            aria-label={`${row.option.label}: ${formatCount(row.option.children?.length)} ${text.children}`}
                                            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex items-center gap-0.5 rounded px-1 text-[10.5px] outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                                            onClick={() => toggleGroup(row.key)}
                                        >
                                            {expandedGroups.has(row.key)
                                                ? nodeOr(
                                                      collapseIcon,
                                                      <ChevronUpIcon className="size-3" />,
                                                  )
                                                : nodeOr(
                                                      expandIcon,
                                                      <ChevronDownIcon className="size-3" />,
                                                  )}
                                            <span>
                                                {formatCount(row.option.children?.length)}{' '}
                                                {text.children}
                                            </span>
                                        </button>
                                    ) : null}
                                    {row.option.count !== undefined ? (
                                        <span className="text-muted-foreground ml-auto text-[10.5px] font-semibold tabular-nums">
                                            {formatCount(row.option.count)}
                                        </span>
                                    ) : null}
                                </li>
                            ),
                        )}
                    </ul>

                    {searching && rows.length === 0 ? (
                        <p
                            data-testid="filter-check-empty"
                            className="text-muted-foreground px-2 py-3 text-center text-[12px]"
                        >
                            {text.empty}
                        </p>
                    ) : null}

                    {!searching && tail.length > 0 ? (
                        <button
                            type="button"
                            data-testid="filter-check-reveal"
                            aria-expanded={tailOpen}
                            className="text-primary-on-wash bg-primary/10 hover:bg-primary/15 focus-visible:ring-ring focus-visible:ring-offset-background mt-1 flex w-full items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11.5px] font-bold outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                            onClick={() => setTailOpen(!tailOpen)}
                        >
                            {tailOpen
                                ? nodeOr(collapseIcon, <ChevronUpIcon className="size-3.5" />)
                                : nodeOr(expandIcon, <ChevronDownIcon className="size-3.5" />)}
                            <span>
                                {tailOpen
                                    ? text.hide
                                    : `${text.reveal} (${formatCount(hiddenCount)})`}
                            </span>
                        </button>
                    ) : null}
                </div>
            }
        />
    );
}
