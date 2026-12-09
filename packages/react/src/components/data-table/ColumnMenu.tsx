import { formatLabel, movePanelFocus, type DataTableColumn } from '@noix-dev/brix-core';
import { useId, useRef, useState } from 'react';
import type { ComponentProps, KeyboardEvent, ReactNode } from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { buttonVariants } from '../button';
import { Checkbox } from '../checkbox';
import { ChevronDownIcon, Columns3Icon, SearchIcon } from '../icon';
import { PopoverPanel } from '../popover-panel';

export type ColumnMenuProps = Omit<
    ComponentProps<typeof PopoverPanel>,
    'open' | 'defaultOpen' | 'onOpenChange' | 'trigger' | 'panel' | 'onOpenAutoFocus'
> & {
    /** Every column of the table; an `alwaysVisible` one is not offered. */
    columns: DataTableColumn[];
    /** The keys of the columns currently shown. Owned by the caller. */
    visibleKeys: string[];
    /**
     * Called with the new keys after a toggle or a show-all: in column-definition order, or with
     * `keepOrder` in the order `visibleKeys` gives.
     */
    onVisibleKeysChange?: (keys: string[]) => void;
    /**
     * Keeps the order of `visibleKeys`: a column turned off leaves its place, a column turned on
     * and every column "Show all" adds are appended at the end (those in definition order). Off,
     * the keys are emitted in definition order, as always.
     */
    keepOrder?: boolean;
    /** Called with nothing when the reset button is pressed. */
    onReset?: () => void;
    /** The trigger's leading glyph. Defaults to three columns in a box. */
    columnsIcon?: ReactNode;
    /** The trigger's trailing glyph. Defaults to a chevron pointing down. */
    chevronIcon?: ReactNode;
    /** The search field's glyph. Defaults to a magnifier. */
    searchIcon?: ReactNode;
};

/**
 * The control that hides and shows a table's columns: a trigger, and a panel of checkboxes
 * with a search field, a show-all and a reset.
 *
 * WHAT THE CALLER OWES. It is a toolbar control and goes anywhere outside the table; it needs
 * no `Table` around it and reads nothing from one. `columns` is the full list and `visibleKeys`
 * the keys currently shown, both the caller's. `onVisibleKeysChange` carries the new keys in
 * column-definition order, with every `alwaysVisible` key that was present kept; `onReset`
 * carries nothing and asks the caller to restore its defaults, which is
 * `defaultVisibleKeys(columns)` unless the caller keeps a preference of its own. The menu hides
 * nothing itself: the table draws only the columns whose key is in `visibleKeys`, and that
 * filter is the table's (a hand-built one applies it as `DataTable` does, keeping
 * `alwaysVisible` columns regardless). The model is controlled only, as the Vue family's is.
 *
 * IT HOLDS ITS OWN OPEN STATE AND SEARCH TEXT, and a new `columns` or `visibleKeys` is a prop
 * of the same element, so a parent that re-renders (a new `rows` array, a sort change) leaves
 * an open panel open with its text typed. It has to be a module-level component for that: a
 * menu built inside another component's render would remount on every one.
 *
 * THE PANEL is the `PopoverPanel` shell, named by its trigger (so the trigger's text, the
 * contract's `tableColumns`, is the panel's name). The shell supplies dismissal on an outside
 * press, Escape with focus back on the trigger, and the portal; it supplies no focus trap, so
 * Tab here closes the panel rather than leave focus in a portal at the end of the document. The
 * key itself is not cancelled. Focus goes to the search field when the panel opens. The query
 * belongs to one opening and is cleared when the panel closes, however it closes.
 *
 * THE ARROWS ARE WHAT PAY FOR THAT TAB-CLOSE. Tab fires for Shift+Tab too, so both directions
 * dismiss, which leaves ArrowDown and ArrowUp as the only keys that reach a checkbox, show-all
 * or reset from the search field. `movePanelFocus` is shared with `FilterCheckMenu`, which
 * takes the same bargain, and carries the reason it wraps. Both arrows are cancelled.
 *
 * ALWAYS-VISIBLE columns are never offered for toggling, and a column that is the last visible
 * toggleable one cannot be unchecked, so the table never ends up with nothing to show through
 * this control. The reason is on the row twice: as a tooltip, and as text a reader who never
 * hovers can reach (`aria-describedby`).
 *
 * WORDING comes from the label contract: `tableColumns`, `tableColumnsShowAll`,
 * `tableColumnsKeepOne`, `tableColumnHiddenByDefault`, `tableColumnOff`, plus the shared
 * `search`, `searchIn`, `noMatches` and `reset`.
 *
 * THE GLYPHS are node props (ADR 0013): `columnsIcon` and `chevronIcon` on the trigger, and
 * `searchIcon` in the panel. Anything that draws nothing falls back to the package's own glyph.
 *
 * Other attributes (`data-*`, `className`, `style`, handlers) land on the panel, where the Vue
 * family's fallthrough attributes land, and the shell's rules for them apply.
 */
export function ColumnMenu({
    columns,
    visibleKeys,
    onVisibleKeysChange,
    onReset,
    keepOrder = false,
    columnsIcon,
    chevronIcon,
    searchIcon,
    ...rest
}: ColumnMenuProps) {
    const labels = useUiLabels();
    const hintId = useId();

    const [open, setOpen] = useState(false);
    const [term, setTerm] = useState('');
    const panelEl = useRef<HTMLDivElement | null>(null);
    const searchEl = useRef<HTMLInputElement | null>(null);

    // Always-visible columns (e.g. the actions column) are never offered for toggling.
    const toggleable = columns.filter((c) => !c.alwaysVisible);
    const visibleSet = new Set(visibleKeys);
    const visibleToggleableCount = toggleable.filter((c) => visibleSet.has(c.key)).length;

    const needle = term.trim().toLowerCase();
    const filtered =
        needle === ''
            ? toggleable
            : toggleable.filter((c) => c.label.toLowerCase().includes(needle));

    function isChecked(column: DataTableColumn): boolean {
        return visibleSet.has(column.key);
    }

    // The last visible toggleable column stays checked so the table never ends up empty.
    function isLocked(column: DataTableColumn): boolean {
        return isChecked(column) && visibleToggleableCount <= 1;
    }

    // Keys are emitted in column-definition order; always-visible keys already present are kept.
    function emitKeys(isOn: (column: DataTableColumn) => boolean): void {
        onVisibleKeysChange?.(columns.filter((c) => isOn(c)).map((c) => c.key));
    }

    // With `keepOrder` the given keys keep their places and the new ones go at the end.
    function appendKeys(added: DataTableColumn[]): void {
        onVisibleKeysChange?.([
            ...visibleKeys,
            ...added.filter((c) => !visibleSet.has(c.key)).map((c) => c.key),
        ]);
    }

    function toggle(column: DataTableColumn, checked: boolean): void {
        if (!checked && isLocked(column)) {
            return;
        }
        if (keepOrder) {
            if (checked) {
                appendKeys([column]);
            } else {
                onVisibleKeysChange?.(visibleKeys.filter((key) => key !== column.key));
            }
            return;
        }
        emitKeys((c) => (c.key === column.key ? checked : visibleSet.has(c.key)));
    }

    function showAll(): void {
        if (keepOrder) {
            appendKeys(toggleable);
            return;
        }
        emitKeys((c) => (c.alwaysVisible ? visibleSet.has(c.key) : true));
    }

    // The query belongs to one opening, not to the menu: reopened on a stale query it would show
    // a few columns and no sign of why.
    function changeOpen(next: boolean): void {
        if (!next) {
            setTerm('');
        }
        setOpen(next);
    }

    // In DOM order, so the arrows walk the panel top to bottom: search, checkboxes, show-all,
    // reset.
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

    return (
        <PopoverPanel
            {...rest}
            open={open}
            onOpenChange={changeOpen}
            // The shell would focus the panel's first tabbable element, which is the search field
            // only by the accident of its position. Say so.
            onOpenAutoFocus={(event) => {
                event.preventDefault();
                searchEl.current?.focus();
            }}
            trigger={
                <button
                    type="button"
                    data-testid="column-menu-trigger"
                    className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                >
                    {nodeOr(columnsIcon, <Columns3Icon />)}
                    <span>{labels.tableColumns}</span>
                    {nodeOr(chevronIcon, <ChevronDownIcon className="text-muted-foreground" />)}
                </button>
            }
            panel={
                <div
                    ref={panelEl}
                    data-testid="column-menu-panel"
                    className="w-64 max-w-full"
                    onKeyDown={onPanelKeyDown}
                >
                    {/* The field's own focus indication, on the wrapper because the input draws no
                        edge of its own: `focus-within:`, inset, as `IconPicker`'s search field has
                        it. Inset for the recipe's third reason — the panel is `overflow-y-auto`, and
                        a scrolling axis clips the other one too, so the 4px an outset ring and its
                        gap need are not there. `--ring` over `--popover` measures 9.34 12.11 9.65
                        6.46 3.28 7.51 in the six theme/mode pairs, every one over 3:1. */}
                    <div className="border-border focus-within:ring-ring -mx-2 -mt-2 flex items-center gap-2 border-b px-2.5 py-1.5 focus-within:ring-2 focus-within:ring-inset">
                        {nodeOr(
                            searchIcon,
                            <SearchIcon className="text-muted-foreground size-3.5 shrink-0" />,
                        )}
                        <input
                            ref={searchEl}
                            value={term}
                            onChange={(event) => setTerm(event.target.value)}
                            type="text"
                            data-testid="column-menu-search"
                            placeholder={labels.search}
                            aria-label={formatLabel(labels.searchIn, {
                                label: labels.tableColumns,
                            })}
                            className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-sm outline-none"
                        />
                    </div>

                    <ul className="max-h-64 overflow-auto pt-1">
                        {filtered.map((column) => (
                            <li key={column.key}>
                                <label
                                    title={
                                        isLocked(column) ? labels.tableColumnsKeepOne : undefined
                                    }
                                    className={cn(
                                        'hover:bg-muted flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm',
                                        isLocked(column) && 'cursor-not-allowed',
                                    )}
                                >
                                    <Checkbox
                                        className="size-4 rounded"
                                        data-testid={`column-menu-option-${column.key}`}
                                        aria-describedby={isLocked(column) ? hintId : undefined}
                                        value={isChecked(column)}
                                        disabled={isLocked(column)}
                                        onValueChange={(checked) => toggle(column, checked)}
                                    />
                                    <span className="min-w-0 flex-1 truncate">{column.label}</span>
                                    {column.defaultVisible === false ? (
                                        <span
                                            data-testid={`column-menu-tag-off-${column.key}`}
                                            title={labels.tableColumnHiddenByDefault}
                                            className="bg-muted text-muted-foreground shrink-0 rounded px-1 text-[10px] leading-4 font-medium uppercase"
                                        >
                                            {labels.tableColumnOff}
                                        </span>
                                    ) : null}
                                </label>
                            </li>
                        ))}
                        {filtered.length === 0 ? (
                            <li
                                data-testid="column-menu-empty"
                                className="text-muted-foreground px-2 py-1.5 text-xs"
                            >
                                {labels.noMatches}
                            </li>
                        ) : null}
                    </ul>
                    {/* The reason a locked row cannot be unchecked, for a reader who never hovers. */}
                    {visibleToggleableCount <= 1 ? (
                        <span id={hintId} className="sr-only">
                            {labels.tableColumnsKeepOne}
                        </span>
                    ) : null}

                    <div className="border-border -mx-2 -mb-2 mt-1 flex items-center justify-between gap-2 border-t px-2.5 py-1.5 text-xs">
                        <button
                            type="button"
                            data-testid="column-menu-show-all"
                            className="text-primary-on-wash focus-visible:ring-ring focus-visible:ring-offset-background rounded font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2"
                            onClick={showAll}
                        >
                            {labels.tableColumnsShowAll}
                        </button>
                        <button
                            type="button"
                            data-testid="column-menu-reset"
                            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background rounded outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2"
                            onClick={() => onReset?.()}
                        >
                            {labels.reset}
                        </button>
                    </div>
                </div>
            }
        />
    );
}
