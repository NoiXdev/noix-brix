import {
    SEARCH_SELECT_LABELS,
    foldSearch,
    formatLabel,
    matchesOption,
    optionSections,
} from '@noix-dev/brix-core';
import {
    Fragment,
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import type {
    ComponentPropsWithRef,
    ComponentType,
    CSSProperties,
    FocusEvent,
    KeyboardEvent,
    MouseEvent,
    ReactNode,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useComposedRef } from '../../lib/Slot';
import { hasContent } from '../../lib/slotContent';
import { BADGE_SHAPE, stateToneClasses } from '../badge';
import { nodeOr } from '../../lib/slotContent';
import { useClickOutside } from '../../lib/useClickOutside';
import { useControllableState } from '../../lib/useControllableState';
import { useDebouncedCallback } from '../../lib/useDebouncedCallback';
import { useEscapeGuard } from '../../lib/useEscapeGuard';
import { ChevronDownIcon, SearchIcon, XIcon } from '../icon';
import {
    OPTION_ACTION,
    OPTION_ACTION_GLYPH,
    OPTION_ACTION_RULE,
    OPTION_ACTIONS_BELOW,
    OPTION_CREATE,
    OPTION_CREATE_ACTIVE,
    OPTION_DESCRIPTION,
    OPTION_EMPTY,
    OPTION_GROUP,
    OPTION_HINT,
    OPTION_LABEL,
    OPTION_LIST,
    OPTION_LOADING,
    OPTION_MARK_DOT,
    OPTION_MARK_GLYPH,
    OPTION_MORE,
    OPTION_PATH,
    OPTION_PANEL,
    OPTION_ROW,
    OPTION_ROW_ACTIVE,
    OPTION_ROW_CHOSEN,
    OPTION_ROW_DISABLED,
    OPTION_ROW_HINTED,
    OPTION_ROW_MARKED,
    OPTION_ROW_PARTS,
} from './optionRowClasses';
import type { SearchSelectAction, SearchSelectOption } from './types';

export type SearchSelectProps = Omit<
    ComponentPropsWithRef<'button'>,
    'value' | 'defaultValue' | 'children' | 'className'
> & {
    /** The chosen option's value, or `null` for none. `null` is a controlled, empty select. */
    value?: string | number | null;
    /** The value the select starts on while it keeps its own. */
    defaultValue?: string | number | null;
    /** The chosen option's value, or `null` when the select is cleared. */
    onValueChange?: (value: string | number | null) => void;
    /**
     * The term typed, trimmed, when the quick-create row is chosen: `''` for the row
     * `createOnEmpty` draws while nothing is typed.
     */
    onCreate?: (term: string) => void;
    /**
     * The text typed, once no key came for `debounce` milliseconds. Only reported when
     * `serverFilter` is set; with `searchOnOpen` too, opening the list reports `''` at once. A
     * search still waiting when the list closes is dropped.
     */
    onSearch?: (term: string) => void;
    /**
     * Called with `true` when the list opens and with `false` when it closes, once each. It
     * reports, does not control: there is no `open` prop. An unmount while the list is open sends
     * no `false`.
     */
    onOpenChange?: (open: boolean) => void;
    /**
     * The options to choose from, each a `value` and a `label`, optionally disabled, described,
     * hinted, grouped and placed in a tree.
     */
    options: readonly SearchSelectOption[];
    /** The trigger's text while nothing is chosen; the contract's `selectPlaceholder` when not given. */
    placeholder?: string;
    /**
     * The trigger's text while `value` is a value no option holds, so a stored value the list no
     * longer offers is shown rather than read as empty. An option that holds the value wins.
     * Without it such a value shows the placeholder.
     */
    selectedLabel?: string;
    /**
     * With a kept value no option holds, draws it as unavailable: the value in italic and a
     * neutral tag before the clear button. A value an option holds is drawn as usual. Give it
     * with `selectedLabel`: the raw value is never drawn, so without a label the trigger reads
     * the placeholder in italic with the tag.
     */
    selectedUnavailable?: boolean;
    /** The unavailable tag's words; the label contract's `selectUnavailable` when not given. */
    unavailableLabel?: string;
    /** Draws the chosen option's hint after its label in the closed trigger. */
    hintInTrigger?: boolean;
    /**
     * `sm` draws the trigger 28px tall, the height of `Button size="sm"`, for a filter bar of
     * fields, pickers and buttons in one row: the corner capped at 10px, the glyphs 14px and the
     * clear button moved in with them. The text, the edge, the focus ring, the invalid edge and
     * the fade are the default's, and the open list is the same list. A size other than
     * `default` is drawn as `data-size` on the trigger.
     */
    size?: 'sm' | 'default';
    /**
     * A glyph before an option's label, in its row (`place` `'row'`) and in the closed trigger
     * (`'trigger'`), 16px, inked by the row's state. It wins over the option's `colour`; drawing
     * nothing for an option (`null`, `false`) falls back to its colour dot, or to no mark.
     */
    renderMark?: (option: SearchSelectOption, place: 'row' | 'trigger') => ReactNode;
    /**
     * With `serverFilter`, opening the list calls `onSearch` with `''` at once, not debounced, so
     * a remote list loads its first page. Without `serverFilter` it does nothing.
     */
    searchOnOpen?: boolean;
    /** Overrides the label contract's `search` for this control's search field. */
    searchPlaceholder?: string;
    /** Overrides the label contract's `noMatches` for this control's empty list. */
    emptyText?: string;
    /** Draws a clear button beside the trigger while a value is chosen; on by default. */
    clearable?: boolean;
    /**
     * Draws a first row that chooses `null`: its words, or with `true` the label contract's
     * `selectNone`. Not drawn while a term is typed. Without it the list is drawn as before.
     */
    noneOption?: boolean | string;
    /** Shows a loading line in place of the list while the caller fetches options. */
    loading?: boolean;
    /**
     * Offers a quick-create row at the end of the options for a typed term, unless
     * `hideCreateOnExactMatch` hides it for an exact match. Choosing it calls `onCreate` with the
     * trimmed term.
     */
    creatable?: boolean;
    /**
     * With `creatable`, also offers the quick-create row while nothing is typed ("Create new");
     * choosing it calls `onCreate` with `''`. Off by default.
     */
    createOnEmpty?: boolean;
    /**
     * With `creatable`, hides the quick-create row while the term equals an option's label
     * (trimmed, and folded as the search folds: case, accents and `ß`, so `muller` equals
     * `Müller`); on by default. Off, the row stays, for a list where two entries may share a name.
     */
    hideCreateOnExactMatch?: boolean;
    /**
     * With `creatable`, the quick-create row's words for the trimmed term, `''` for the row
     * `createOnEmpty` draws while nothing is typed. The label contract's `createOption` and
     * `createOptionEmpty` when not given.
     */
    createLabel?: (term: string) => string;
    /**
     * Rows at the end of the list that do something rather than choose a value, each an `id`, a
     * `label`, an optional `icon` and an `onSelect`. Drawn after the options and the quick-create
     * row, below a rule, whatever is typed. Without it, or with an empty array, the list is drawn
     * as before.
     */
    actions?: readonly SearchSelectAction[];
    // When true the component stops filtering locally and defers to the parent,
    // which reacts to `onSearch` and feeds back a pre-filtered `options` list.
    serverFilter?: boolean;
    /**
     * How many milliseconds of no typing a search waits for under `serverFilter`, 250 when not
     * given, as in `SearchField`: raise it where a short term is a slow question. `0` searches in
     * the next task. A changed value holds from the next key on. Without `serverFilter` it does
     * nothing, and `searchOnOpen`'s first search never waits.
     */
    debounce?: number;
    /**
     * Says that more options match than are listed: the caller's words, on one line under the
     * scrolling options and above any `actions`, in view without scrolling. Give it while it is
     * true, usually beside a first page under `serverFilter`. Not drawn while `loading` or when no
     * option is listed; it is no option, and the keys pass it by. Said once per answer after the
     * number of options listed. Without it the list is drawn as before.
     */
    moreText?: string;
    /** Lands on the outer box, which is what the panel is measured against. */
    className?: string;
    /**
     * The arrow at the trigger's end. Anything that draws nothing (`undefined`, `null`, `false`, `true`, an empty or
     * whitespace-only string, an empty fragment) draws the package's own chevron, as a Vue slot that renders
     * nothing falls back to its default; `0` is content.
     */
    chevronIcon?: ReactNode;
    /**
     * The glyph beside the search field. Anything that draws nothing (`undefined`, `null`, `false`, `true`, an empty or
     * whitespace-only string, an empty fragment) draws the package's own magnifier, as a Vue slot that renders
     * nothing falls back to its default; `0` is content.
     */
    searchIcon?: ReactNode;
    /**
     * The glyph on the clear button. Anything that draws nothing (`undefined`, `null`, `false`, `true`, an empty or
     * whitespace-only string, an empty fragment) draws the package's own cross, as a Vue slot that renders
     * nothing falls back to its default; `0` is content.
     */
    clearIcon?: ReactNode;
};

/** The gap between the trigger and the panel. */
const GAP = 4;

/** How long the options have to rest before the more line is said. */
const MORE_SAID_AFTER = 500;

/** No actions, one array, so a select given none keeps one value across renders. */
const NO_ACTIONS: readonly SearchSelectAction[] = [];

/**
 * Focus a pointer press puts back, asking for no focus ring. `focusVisible` is newer than the DOM
 * types the repository builds against, so the option is typed here.
 */
const NO_RING: FocusOptions & { focusVisible?: boolean } = { focusVisible: false };

/** No option's highlight is waiting for loading to end. */
const NOTHING_PARKED = Symbol('nothing parked');
type Parked = SearchSelectOption['value'] | typeof NOTHING_PARKED;

/**
 * The options in the order they are drawn: grouped, groups in the order of their first option,
 * the ungrouped ones as one run at the place of the first of them. Without a group the list is
 * returned as it is, the same array, so nothing downstream sees a change.
 */
function drawOrder(list: readonly SearchSelectOption[]): readonly SearchSelectOption[] {
    if (!list.some((o) => o.group !== undefined && o.group !== '')) {
        return list;
    }
    return optionSections(list).flatMap((section) => section.options);
}

interface Section {
    key: string;
    /** The group's heading, or `undefined` for the unheaded run. */
    heading: string | undefined;
    headingId: string;
    rows: { option: SearchSelectOption; index: number }[];
}

/** A row with a second line or a hint draws its label in a block of its own. */
function hasParts(option: SearchSelectOption): boolean {
    return Boolean(option.description) || Boolean(option.hint);
}

/** The indent stops at this many steps; a deeper row starts with the "… / " marker. */
const INDENT_LIMIT = 4;

/** The marker before a row deeper than the indent goes. */
const DEEPER = '… / ';

/** The option's level, floored, and `0` for a negative or unusable one. */
function levelOf(option: SearchSelectOption): number {
    const depth = option.depth ?? 0;
    return Number.isFinite(depth) ? Math.max(0, Math.floor(depth)) : 0;
}

/** The path names the row; a row with parts is named by its text, so they only describe it. */
function rowName(option: SearchSelectOption): string | undefined {
    if (option.path !== undefined) {
        return option.path;
    }
    return hasParts(option) ? option.label : undefined;
}

interface Placed {
    left: number;
    top: number;
    width: number;
}

/**
 * A button that opens a searchable list and picks one entry from it. Matching is local unless
 * `serverFilter` is set, in which case typing reports a debounced `onSearch` and `options` is
 * whatever the caller answers with.
 *
 * The control is two focusable things side by side, never one inside the other: the trigger
 * (`role="combobox"`, which carries `id` and `aria-describedby`, so a `FormField` names it) and,
 * while a value is chosen, a real clear button. Opening moves focus into the search field.
 * From there: ArrowDown and ArrowUp move and stop at the ends (ArrowUp with nothing
 * highlighted enters at the last row), Home and End jump, Enter chooses the
 * highlighted entry, Escape closes, and Tab closes and carries on from the trigger. Inside the
 * package's `Dialog` one Escape closes the list and leaves the dialog open: while the list is
 * open an Escape aimed anywhere inside the root (the clear button too) closes it from a
 * capture-phase listener on `window` and is cancelled, so a consumer's `onKeyDown` sees it
 * already cancelled (`lib/useEscapeGuard.ts`). Whatever
 * closes it from the keyboard or from a click inside it puts focus back on the trigger, so the
 * keyboard is never left on a field that has just been removed. Put back by a pointer press, the
 * focus asks for no focus ring.
 *
 * **Typing on the closed trigger starts the search.** A printable key on the focused trigger
 * opens the list and puts that key in the search field, with the caret after it, so the list is
 * filtered at once and the next key lands in the field (the select-only combobox's type-ahead).
 * Space still opens the list empty, as a press does. A key with Ctrl or Meta held, and Alt with
 * a plain letter or digit, stays a shortcut and opens nothing; a character AltGr (Windows, Linux)
 * or Option (macOS) types, such as `@`, `€` or `ß`, opens the list like any other. A held key's
 * repeats and a key an input method is composing open nothing, and neither does a key while the
 * control is `disabled` or `loading` (a press and the arrows still open it while loading). A CJK
 * input method's first key arrives as `Process` and seeds nothing, so its user opens the list
 * first and composes in the search field. A consumer's `onKeyDown` runs first, and
 * a `preventDefault()` there keeps the list shut. A key typed on the trigger while the list is
 * open is added to the term.
 *
 * **Focus stays in the control while the list is open.** A press anywhere on the panel but the
 * search field keeps the focus where it is, so the next Escape still closes the list alone. Focus
 * that leaves the trigger, the clear button and the panel by any other means (a script, a focus
 * trap, another field) closes the list and leaves the focus where it went; focus a script moves to
 * the trigger keeps the list open, because the trigger is part of the control.
 *
 * **A migrating test types, presses ArrowDown, then Enter.** Enter chooses the highlighted row
 * and nothing else, so a list narrowed to one entry by typing still needs one ArrowDown before
 * Enter picks it (the ARIA combobox pattern; `Combobox` agrees). No row is highlighted for you.
 *
 * **An option may carry more than a label.** `description` is a second line under it and `hint`
 * a short text at the row's end; the row's `aria-describedby` names them, description first, and
 * the label alone names the row. `group` heads the option's group: groups are `role="group"`
 * items named by their heading, in the order of their first option, and options without one are
 * an unheaded run at the place of the first of them. A tree is a flat list too, in the order it
 * is drawn: `depth` indents a row one step per level and `path` names it with its place, and
 * while a term is typed every match is shown flat, by its path where it has one. Give `path` with
 * `depth`: the indent is only seen, and the path is what tells a match's place, to a screen
 * reader and while searching alike. The search matches the label,
 * the description, the hint and the path. Without any of these the list is drawn as before.
 *
 * **A value no option holds is kept.** The trigger shows `selectedLabel` for it (or the
 * placeholder without one), the clear button shows, and nothing is reported until the user picks.
 * With `selectedUnavailable` it is drawn in italic with a tag in the badge's neutral tone before
 * the clear button, reading `unavailableLabel` or the contract's `selectUnavailable`; the tag is
 * part of the trigger's text, so the combobox is heard with it, and it never truncates.
 *
 * **A mark before the label.** An option's `colour` draws a 10px dot, and `renderMark(option,
 * place)` (`place` being `'row'` or `'trigger'`) draws a 16px glyph, in the rows and in the closed
 * trigger alike; `renderMark` wins over the colour, and one that draws nothing for an option
 * falls back to its colour dot, or to no mark without one. A mark is decoration and hidden
 * from assistive technology: a colour or a glyph that means something has to be said in the
 * label or the description too.
 *
 * **A tree deeper than four levels** keeps the fourth step and starts the row with a muted,
 * hidden "… / "; the row is still named by its path. While a term is typed, a match's ancestors
 * are drawn in the description's ink and its last segment in the row's.
 *
 * **The hint in the trigger.** With `hintInTrigger` the chosen option's hint is drawn after its
 * label in the closed trigger, before the clear button; `hintLabel` gives a hint the words a
 * screen reader hears in the row's description.
 *
 * **Actions at the end of the list.** `actions` draws one row per action after the options and
 * the quick-create row, below a rule: never filtered by the term, never a value, and reached by
 * the arrow keys as the last rows (ArrowUp from no highlight lands on the last action). Choosing
 * one closes the list with the focus on the trigger, then calls its `onSelect` with the term typed,
 * trimmed, so a caller's own create action can start from it. With no option
 * listed and no term typed the actions stand alone, with no rule and no "No matches" line; while
 * `loading` they follow the loading line and can still be reached.
 *
 * **A row for no value.** `noneOption` draws a first row that chooses `null`, its words given or,
 * with `true`, the contract's `selectNone`. It is drawn whether or not a value is chosen, is marked
 * chosen while the value is `null`, and is reached by the arrow keys like any row. An open over
 * `null` starts on it, so Enter at once chooses `null` again and reports it, as Enter on a chosen
 * option reports its value again. It is part of the list rather than a match, so it is not drawn
 * while a term is typed: the first row after typing is then still the first match. The clear
 * button is unchanged, and the trigger still reads the placeholder while the value is `null`.
 *
 * **More match than are listed.** `moreText` is drawn under the list rather than in it, so it is
 * seen from the first option on; it wraps where the words need it. The options then scroll in a
 * list of their own, and `actions` follow the line in a second one, always in view, both inside
 * the one listbox that owns their rows, so the keyboard walks them as before. The quick-create row
 * stays at the end of the options, above the line, and alone it draws no line: with nothing listed
 * there is nothing more than it. The line itself is hidden from assistive technology, because a
 * listbox holds options only; a polite live region in the panel says the number of options listed
 * and then the words, half a second after the options last changed, so an answer is said once and
 * a list filtered on every key once the typing rests.
 *
 * `className` lands on the outer box, which is what the panel is measured against. Every other
 * DOM prop lands on the trigger, and a handler a consumer passes (`onClick`, `onKeyDown`) runs
 * beside this component's own. The trigger's own `type`, `role`, `aria-haspopup`,
 * `aria-expanded` and `aria-controls` come after the consumer's props and cannot be overwritten.
 */
export function SearchSelect({
    value,
    defaultValue,
    onValueChange,
    onCreate,
    onSearch,
    onOpenChange,
    options,
    id,
    placeholder,
    selectedLabel,
    selectedUnavailable = false,
    unavailableLabel,
    hintInTrigger = false,
    size = 'default',
    renderMark,
    searchOnOpen = false,
    searchPlaceholder,
    emptyText,
    disabled = false,
    clearable = true,
    noneOption = false,
    loading = false,
    creatable = false,
    createOnEmpty = false,
    hideCreateOnExactMatch = true,
    createLabel,
    actions,
    serverFilter = false,
    debounce = 250,
    moreText,
    className,
    chevronIcon,
    searchIcon,
    clearIcon,
    ref,
    onClick,
    onKeyDown,
    ...rest
}: SearchSelectProps) {
    const labels = useFamilyLabels(SEARCH_SELECT_LABELS);
    const [model, setModel] = useControllableState<string | number | null>({
        value,
        defaultValue: defaultValue ?? null,
        onChange: onValueChange,
    });

    const listId = useId();
    const rootRef = useRef<HTMLDivElement | null>(null);
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    // The consumer's ref is kept whatever its kind: an object, a function, or a React 19 one
    // that returns a cleanup.
    const setTrigger = useComposedRef(
        triggerRef as React.Ref<HTMLElement>,
        ref as React.Ref<HTMLElement> | undefined,
    );
    const searchRef = useRef<HTMLInputElement | null>(null);
    const panelRef = useRef<HTMLDivElement | null>(null);
    const [open, setOpen] = useState(false);
    const [term, setTerm] = useState('');
    const [activeIndex, setActiveIndex] = useState(-1);
    const scrollToActive = useRef(false);

    /**
     * The strings around the list come from the shared label contract, which is this package's
     * only i18n mechanism; `searchPlaceholder` and `emptyText` beat it for one call site. The
     * create row's wording is a template rather than a prefix the component glues the query
     * onto: the quotation marks and the word order differ by language, and only the catalogue
     * knows them — the German wording puts the query first.
     */
    const searchText = searchPlaceholder ?? labels.search;
    const emptyMessage = emptyText ?? labels.noMatches;

    // What the trigger shows: the chosen option's label, else `selectedLabel` for a value no
    // option holds, else nothing (and the placeholder is drawn).
    const chosen = options.find((o) => o.value === model);
    const shownLabel =
        chosen !== undefined ? chosen.label : model !== null ? (selectedLabel ?? '') : '';

    // A non-empty trimmed term: matches are shown flat, by their path.
    const searching = term.trim() !== '';

    // Whether the caller asked for the row that chooses no value, and its words: the caller's,
    // else the contract's `selectNone`.
    const noneWanted = noneOption !== false && noneOption !== undefined;
    const noneText =
        typeof noneOption === 'string' && noneOption !== '' ? noneOption : labels.selectNone;
    // The rows before the options: the none row while it is drawn, else none.
    const lead = noneWanted && !searching ? 1 : 0;

    // A kept value no option holds, drawn as unavailable.
    const unavailable = selectedUnavailable && model !== null && chosen === undefined;
    // The chosen option's hint, drawn in the trigger.
    const triggerHint = hintInTrigger && chosen?.hint ? chosen.hint : undefined;
    // Whether the clear button sits over the trigger, and so what is drawn last before the
    // chevron keeps its width free: the label, or the hint or the tag after it.
    const clearRoom = clearable && model !== null;
    // The compact trigger, whose clear room shrinks with its 14px glyphs.
    const compact = size === 'sm';
    const trailing = unavailable || triggerHint !== undefined;

    // The mark an option draws in `place`, as a node: the render prop's, else its colour dot, else
    // `null`. The render prop is called once here, and what it drew is what the mark renders.
    function markOf(option: SearchSelectOption, place: 'row' | 'trigger'): ReactNode {
        const glyph = renderMark?.(option, place);
        if (hasContent(glyph)) {
            return (
                <span
                    data-slot="search-select-mark"
                    aria-hidden="true"
                    className={
                        place === 'row' ? OPTION_MARK_GLYPH : 'shrink-0 text-muted-foreground'
                    }
                >
                    {glyph}
                </span>
            );
        }
        if (option.colour) {
            return (
                <span
                    data-slot="search-select-mark"
                    aria-hidden="true"
                    className={
                        place === 'row'
                            ? OPTION_MARK_DOT
                            : 'size-2.5 shrink-0 rounded-full ring-1 ring-foreground/15'
                    }
                    style={{ backgroundColor: option.colour }}
                />
            );
        }
        return null;
    }

    // Whether the row is drawn below the indent's last step, with the marker.
    const deeper = (option: SearchSelectOption): boolean =>
        !searching && option.depth !== undefined && levelOf(option) > INDENT_LIMIT;

    // A flat match's path cut before its last segment, or `null` when it has no ancestors.
    function pathParts(option: SearchSelectOption): { ancestors: string; last: string } | null {
        if (!searching || option.path === undefined) {
            return null;
        }
        const cut = option.path.lastIndexOf(' / ');
        return cut < 0
            ? null
            : { ancestors: option.path.slice(0, cut + 3), last: option.path.slice(cut + 3) };
    }

    const filtered = useMemo(() => {
        if (serverFilter || term.trim() === '') {
            return options;
        }
        return options.filter((o) => matchesOption(o, term));
    }, [options, serverFilter, term]);

    // The single source for the rows: rendering, the highlight, the row ids and the keyboard all
    // read this list, so the keyboard walks exactly what is drawn.
    const drawn = useMemo(() => drawOrder(filtered), [filtered]);

    const showCreate = (() => {
        const typed = term.trim();
        if (!creatable) {
            return false;
        }
        if (typed === '') {
            return createOnEmpty;
        }
        if (!hideCreateOnExactMatch) {
            return true;
        }
        const needle = foldSearch(typed);
        return !options.some((o) => foldSearch(o.label) === needle);
    })();
    // Worded only while the row is drawn, so a caller's `createLabel` is not called on every
    // render of a list that offers no row.
    const typedTerm = term.trim();
    const createText = !showCreate
        ? ''
        : createLabel
          ? createLabel(typedTerm)
          : typedTerm === ''
            ? labels.createOptionEmpty
            : formatLabel(labels.createOption, { term: typedTerm });

    // The action rows, or none.
    const actionList: readonly SearchSelectAction[] = actions ?? NO_ACTIONS;

    // The index of the first action row: past the none row, the options and the quick-create
    // row, and while loading, when no option row is rendered at all, past the none row alone.
    const actionStart = lead + (loading ? 0 : drawn.length + (showCreate ? 1 : 0));

    // Row count spans the options, the optional quick-create row and the action rows, so keyboard
    // navigation can land on any of them.
    // While loading, no option row is rendered at all, so none can be counted or pointed at.
    const rowCount = actionStart + actionList.length;
    const createIndex = showCreate ? lead + drawn.length : -1;

    // The "No matches" line: not drawn under the none row or above the actions when nothing is
    // listed and nothing typed.
    const showEmpty =
        filtered.length === 0 &&
        !showCreate &&
        !((actionList.length > 0 || lead > 0) && term.trim() === '');

    // The line under the list that says more match: only below options, never while loading.
    const showMore = !!moreText && !loading && drawn.length > 0;

    // The rule above the actions, drawn only when something stands above it; under the more line
    // their own list's edge is the rule.
    const showActionRule =
        actionList.length > 0 &&
        !showMore &&
        (loading || lead > 0 || drawn.length > 0 || showCreate || showEmpty);

    const rowId = (index: number): string => `${listId}-row-${index}`;

    // The drawn rows cut into their groups; each row keeps its drawn index.
    let rowIndex = lead;
    let groups = 0;
    const sections: Section[] = optionSections(drawn).map((section) => ({
        key: section.key,
        heading: section.heading,
        headingId: section.heading === undefined ? '' : `${listId}-group-${groups++}`,
        rows: section.options.map((option) => ({ option, index: rowIndex++ })),
    }));

    // The row's text: its path while a term is typed, else its label.
    const rowText = (option: SearchSelectOption): string =>
        searching && option.path !== undefined ? option.path : option.label;

    function describedBy(option: SearchSelectOption, index: number): string | undefined {
        const ids = [
            option.description ? `${rowId(index)}-description` : undefined,
            option.hint
                ? `${rowId(index)}-hint${option.hintLabel !== undefined ? '-label' : ''}`
                : undefined,
        ].filter((id) => id !== undefined);
        return ids.length > 0 ? ids.join(' ') : undefined;
    }

    // A tree row's indent: the row's own `0.5rem` plus `1rem` per level, as an inline
    // `padding-inline-start` so a right-to-left page indents from the right. None while a term
    // is typed: the matches are then shown flat, so a row is never left indented under ancestors
    // the search took away, whether or not it has a path.
    function indentStyle(option: SearchSelectOption): CSSProperties | undefined {
        if (option.depth === undefined || searching) {
            return undefined;
        }
        return { paddingInlineStart: `${0.5 + Math.min(levelOf(option), INDENT_LIMIT)}rem` };
    }
    const activeDescendant =
        open && activeIndex >= 0 && activeIndex < rowCount ? rowId(activeIndex) : undefined;

    // Keep the highlight on the same entry when new results arrive, and drop it if it is gone.
    // Adjusted while rendering, from the list the highlight was last placed in, so no frame
    // draws the highlight on the wrong row. `parked` is an option's highlight that loading took
    // away while actions were drawn, kept by its value so that it is put back on the same option
    // once the list is drawn again, as it is without actions.
    const [seen, setSeen] = useState<{
        drawn: readonly SearchSelectOption[];
        start: number;
        actions: number;
        lead: number;
        parked: Parked;
    }>({ drawn, start: actionStart, actions: actionList.length, lead, parked: NOTHING_PARKED });
    if (
        seen.drawn !== drawn ||
        seen.start !== actionStart ||
        seen.actions !== actionList.length ||
        seen.lead !== lead
    ) {
        const seenFiltered = seen.drawn;
        let parked = seen.parked;
        let next = activeIndex;
        if (activeIndex >= 0 && activeIndex < seen.lead) {
            // The none row sits before everything else, so a highlight on it stays while it is
            // drawn. A highlight the user put there wins over one loading parked, which is dropped.
            if (lead === 0) next = -1;
            parked = NOTHING_PARKED;
        } else if (seen.actions > 0 && activeIndex >= seen.start) {
            // An action row sits past everything else, so its index moves with the list and with
            // the loading line: it keeps its place among the actions. Actions that shrank under
            // it leave it on the last row that is still there.
            const offset = activeIndex - seen.start;
            next = offset < actionList.length ? actionStart + offset : nextIndex(rowCount, -1);
            parked = NOTHING_PARKED;
        } else {
            if (seenFiltered !== drawn) {
                // The create row sits one past the last option, so its index moves with the
                // list. Left alone, a highlight on it became a highlight on whichever option took
                // that index — under `serverFilter` with `creatable`, a late result list could
                // leave the keyboard on a real option the user never highlighted, and Enter would
                // choose it instead of creating.
                const was = activeIndex - seen.lead;
                if (activeIndex >= 0 && was === seenFiltered.length) {
                    next = showCreate ? lead + drawn.length : -1;
                } else if (activeIndex >= 0 && was < seenFiltered.length) {
                    const kept = seenFiltered[was]?.value;
                    const found = drawn.findIndex((o) => o.value === kept);
                    next = found < 0 ? -1 : found + lead;
                }
                // While loading an option's highlight would name an action: it is dropped.
                if (actionList.length > 0 && next >= actionStart) next = -1;
            } else {
                // An option's highlight keeps its option when the none row came or went before it.
                if (next >= 0) next += lead - seen.lead;
                if (actionList.length > 0 && next >= actionStart) {
                    // Only the actions moved (the loading line came): an option's highlight is
                    // dropped and its value kept.
                    const option = seenFiltered[next - lead];
                    if (option) parked = option.value;
                    next = -1;
                }
            }
            // Once loading ends, a parked highlight goes back on its option, if nothing took
            // its place.
            if (!loading && parked !== NOTHING_PARKED) {
                const value = parked;
                if (next < 0) {
                    const found = drawn.findIndex((o) => o.value === value);
                    next = found < 0 ? -1 : found + lead;
                }
                parked = NOTHING_PARKED;
            }
        }
        setSeen({ drawn, start: actionStart, actions: actionList.length, lead, parked });
        if (next !== activeIndex) setActiveIndex(next);
    }

    /** Forgets a parked highlight: the user moved on (opened, closed or typed). */
    function unpark(): void {
        setSeen((current) =>
            current.parked === NOTHING_PARKED ? current : { ...current, parked: NOTHING_PARKED },
        );
    }

    // Counted up as the list closes, so a search waiting from an earlier opening is dropped even
    // where the new term is the same text: reported after a reopen it would overtake
    // `searchOnOpen`'s `''` and fill the list with the old term's answer. A long `debounce` leaves
    // room for it. While the list stays open every new term starts the wait again.
    const opening = useRef(0);
    const reportSearch = useDebouncedCallback((typed: string, from: number) => {
        if (from === opening.current) onSearch?.(typed);
    }, debounce);
    const emitSearch = (typed: string): void => reportSearch(typed, opening.current);

    /**
     * The panel is `fixed` and positioned against the viewport rather than sitting beside the
     * trigger, so no scrolling ancestor can clip it: inside a dialog, an absolutely positioned
     * panel is cut off at the dialog body's edge. It stays in the root's subtree, though, so a
     * `transform` above it (a dialog centred with a translate) makes that ancestor the containing
     * block instead of the viewport; `position` measures where the panel landed and corrects for it.
     */
    const placedRef = useRef<Placed>({ left: 0, top: 0, width: 0 });
    const [placed, setPlaced] = useState<Placed>(placedRef.current);

    const panelStyle: CSSProperties = {
        left: `${placed.left}px`,
        top: `${placed.top}px`,
        width: `${placed.width}px`,
    };

    const position = useCallback((): void => {
        const box = rootRef.current;
        if (box === null) {
            return;
        }

        const rect = box.getBoundingClientRect();
        const panel = panelRef.current;
        const height = panel?.offsetHeight ?? 0;

        const below = window.innerHeight - rect.bottom;
        const flipUp = height > 0 && below < height + GAP && rect.top > below;

        const wantLeft = rect.left;
        const wantTop = flipUp ? rect.top - height - GAP : rect.bottom + GAP;

        // Measure where the panel actually landed and shift by the difference. Guarded on a real
        // measurement: jsdom reports every box as zero, and an unguarded correction would read that
        // as a huge offset and walk the panel further away on each call.
        let shiftX = 0;
        let shiftY = 0;
        const landed = panel?.getBoundingClientRect();
        if (landed !== undefined && landed.width > 0) {
            shiftX = placedRef.current.left - landed.left;
            shiftY = placedRef.current.top - landed.top;
        }

        placedRef.current = {
            left: wantLeft + shiftX,
            top: wantTop + shiftY,
            width: rect.width,
        };
        setPlaced(placedRef.current);
    }, []);

    // While open: once the panel exists, place it again (opening can shift the trigger itself,
    // for instance when a dialog stops scrolling) and move focus into the search field. The
    // capture flag on scroll is so a scroll inside a dialog body moves the panel too, not just a
    // scroll of the page.
    useLayoutEffect(() => {
        if (!open) return;
        position();
        // The caret goes after the term: a key typed on the trigger opened the list with it.
        const field = searchRef.current;
        field?.focus();
        field?.setSelectionRange(field.value.length, field.value.length);
        const track = { capture: true, passive: true } as const;
        window.addEventListener('scroll', position, track);
        window.addEventListener('resize', position);
        return () => {
            window.removeEventListener('scroll', position, track);
            window.removeEventListener('resize', position);
        };
    }, [open, position]);

    // The highlighted row follows the keyboard into view. Only a key, or an open over a value,
    // asks for it: a row the pointer is over is already where the pointer is.
    useEffect(() => {
        if (!scrollToActive.current) return;
        scrollToActive.current = false;
        if (activeIndex < 0) return;
        document.getElementById(rowId(activeIndex))?.scrollIntoView?.({ block: 'nearest' });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `rowId` is derived from `listId`
    }, [activeIndex, open, listId]);

    // The line makes the panel taller and redraws the list, so the panel is placed again and the
    // highlighted row brought back into view.
    useLayoutEffect(() => {
        if (!open) return;
        position();
        if (activeIndex < 0) return;
        document.getElementById(rowId(activeIndex))?.scrollIntoView?.({ block: 'nearest' });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the line comes or goes
    }, [showMore]);

    // What the live region says: the number of options listed and the more line, once the options
    // have rested. It is empty until then, so it is a change. The answer names the options too, so
    // two answers of one length are two.
    const [said, setSaid] = useState('');
    const moreCount = formatLabel(labels.resultWindowCount, { count: drawn.length });
    const moreAnswer =
        open && showMore
            ? JSON.stringify([`${moreCount}. ${moreText}`, drawn.map((o) => o.value)])
            : null;
    useEffect(() => {
        if (moreAnswer === null) return;
        const saying = setTimeout(
            () => setSaid((JSON.parse(moreAnswer) as [string, unknown])[0]),
            MORE_SAID_AFTER,
        );
        return () => {
            clearTimeout(saying);
            setSaid('');
        };
    }, [moreAnswer]);

    // Whether the list is open as far as `onOpenChange` was told, read in the same event.
    const listOpen = useRef(false);
    // The term as last set, read in the same event: a second key typed on the trigger before the
    // render is added to the first.
    const termNow = useRef('');
    termNow.current = term;
    // A key typed on the trigger while the list is open asks for the focus in the search field.
    const refocus = useRef(false);

    /** Moves the focus into the search field with the caret after the term. */
    function focusSearch(): void {
        const field = searchRef.current;
        if (field === null) return;
        field.focus();
        field.setSelectionRange(field.value.length, field.value.length);
    }

    useLayoutEffect(() => {
        if (!refocus.current) return;
        refocus.current = false;
        focusSearch();
    });

    /**
     * Opens the list. `seed` is a key typed on the closed trigger: it becomes the term, which
     * then reads as typed (no highlight, and a debounced `onSearch` under `serverFilter` in place
     * of `searchOnOpen`'s `''`, whose answer could otherwise overtake the term's).
     */
    function openMenu(seed = ''): void {
        if (disabled) {
            return;
        }
        setOpen(true);
        if (!listOpen.current) {
            listOpen.current = true;
            onOpenChange?.(true);
        }
        setTerm(seed);
        termNow.current = seed;
        // Open over a value and the highlight starts on it, so the keyboard and the screen reader
        // begin where the choice is: on its option, or on the none row for `null`. A kept value
        // no option holds highlights nothing. The term is emptied here, so the none row is drawn.
        // A seeded term highlights nothing, as typing does.
        const at = drawOrder(options).findIndex((o) => o.value === model);
        const openLead = noneWanted ? 1 : 0;
        if (seed !== '') {
            setActiveIndex(-1);
        } else if (at >= 0) {
            setActiveIndex(at + openLead);
        } else {
            setActiveIndex(model === null && openLead > 0 ? 0 : -1);
        }
        unpark();
        scrollToActive.current = true;
        position();
        if (serverFilter && seed !== '') {
            emitSearch(seed);
        } else if (serverFilter && searchOnOpen) {
            onSearch?.('');
        }
    }

    /**
     * Closes the list. `restoreFocus` is for closes the keyboard or a click inside the list made;
     * `byPointer` says a pointer press made it, and the focus it puts back on the trigger then
     * asks for no focus ring (a browser that ignores `focusVisible` draws what it drew before).
     */
    function closeMenu(restoreFocus = false, byPointer = false): void {
        setOpen(false);
        opening.current += 1;
        // The guard and the field's own handler can both close on one Escape: say it once.
        if (listOpen.current) {
            listOpen.current = false;
            onOpenChange?.(false);
        }
        setTerm('');
        setActiveIndex(-1);
        unpark();
        if (restoreFocus) {
            triggerRef.current?.focus(byPointer ? NO_RING : undefined);
        }
    }

    /** A click a pointer made: a keyboard's, or a script's, has no press count. */
    function pointed(event?: MouseEvent): boolean {
        return (event?.detail ?? 0) > 0;
    }

    function toggle(event?: MouseEvent): void {
        if (open) {
            closeMenu(true, pointed(event));
        } else {
            openMenu();
        }
    }

    function pick(option: SearchSelectOption, event?: MouseEvent): void {
        if (option.disabled) {
            return;
        }
        setModel(option.value);
        closeMenu(true, pointed(event));
    }

    // The none row chooses `null`, as an option chooses its value.
    function pickNone(event?: MouseEvent): void {
        setModel(null);
        closeMenu(true, pointed(event));
    }

    function createFromTerm(event?: MouseEvent): void {
        onCreate?.(term.trim());
        closeMenu(true, pointed(event));
    }

    // An action closes the list first, so its `onSelect` may open a dialog over a settled page.
    // It is given the term typed, trimmed, read before closing the list empties it.
    function act(action: SearchSelectAction, event?: MouseEvent): void {
        const typed = term.trim();
        closeMenu(true, pointed(event));
        action.onSelect(typed);
    }

    function clear(): void {
        setModel(null);
        // The button disappears with the value; keep the keyboard where it was.
        triggerRef.current?.focus();
    }

    function isSkipped(index: number): boolean {
        if (index >= actionStart || index < lead) {
            return false;
        }
        return index !== createIndex && drawn[index - lead]?.disabled === true;
    }

    /**
     * The first row at or past `from` in the direction of `delta` that is not disabled, or -1
     * when the list ends first. `delta` is always one step, so the bounds check terminates it.
     */
    function nextIndex(from: number, delta: 1 | -1): number {
        let next = from;
        for (;;) {
            next += delta;
            if (next < 0 || next > rowCount - 1) {
                return -1;
            }
            if (!isSkipped(next)) {
                return next;
            }
        }
    }

    function highlight(index: number): void {
        if (index < 0) {
            return;
        }
        if (index !== activeIndex) scrollToActive.current = true;
        setActiveIndex(index);
    }

    /**
     * Moves the highlight by `delta`, passing over disabled options and **stopping** at either
     * end rather than wrapping. The clamp is deliberate: CLAUDE.md's control-state recipe says a
     * listbox-shaped control clamps, `Combobox` clamps, and a user moves between the two
     * interchangeably.
     */
    function move(delta: 1 | -1): void {
        highlight(nextIndex(activeIndex, delta));
    }

    function jump(to: 'first' | 'last'): void {
        // Start one step outside the end, so the first stop is the end itself.
        highlight(to === 'first' ? nextIndex(-1, 1) : nextIndex(rowCount, -1));
    }

    /**
     * Enter acts on the **active** row and on nothing else, so on a list narrowed to one entry it
     * does nothing until ArrowDown highlights it. That is the ARIA combobox pattern rather than an
     * oversight: a list with no highlight has no selection to confirm, and autoselecting the sole
     * match would commit a value the user has not looked at. `Combobox` agrees, and a user moves
     * between the two. The cost is one ArrowDown.
     */
    function confirmActive(): void {
        if (activeIndex < 0 || activeIndex >= rowCount) {
            return;
        }
        if (activeIndex >= actionStart) {
            const action = actionList[activeIndex - actionStart];
            if (action) {
                act(action);
            }
            return;
        }
        if (activeIndex === createIndex) {
            createFromTerm();
            return;
        }
        if (activeIndex < lead) {
            pickNone();
            return;
        }
        const option = drawn[activeIndex - lead];
        if (option) {
            pick(option);
        }
    }

    function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        // A key an input method is composing with belongs to the composition, not the list. An
        // Escape that cancels a composition closes no layer: the guard cancels it for the dialog.
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        switch (event.key) {
            case 'ArrowDown':
                event.preventDefault();
                move(1);
                break;
            case 'ArrowUp':
                event.preventDefault();
                // Entering the list from no highlight at all is not an end, so this one case
                // reaches across: ArrowUp opens at the last row, the way `Combobox` does.
                if (activeIndex < 0) {
                    jump('last');
                } else {
                    move(-1);
                }
                break;
            case 'Home':
                event.preventDefault();
                jump('first');
                break;
            case 'End':
                event.preventDefault();
                jump('last');
                break;
            case 'Enter':
                // An open list owns Enter, so it never submits the form around it by accident.
                event.preventDefault();
                confirmActive();
                break;
            case 'Escape':
                // The innermost dismissable consumes the key: inside a dialog, one Escape closes
                // this list and leaves the dialog (and what was typed in it) alone. This handler
                // only runs while the list is open, so an Escape on a closed control still
                // reaches whatever is outside.
                // A held key repeats it: the press closes the list and its repeats are swallowed
                // until the key is up (`lib/useEscapeGuard.ts`), so holding Escape closes one layer.
                event.preventDefault();
                event.stopPropagation();
                if (!event.repeat) closeMenu(true);
                break;
            case 'Tab':
                // Focus goes back to the trigger first and the browser's own Tab then moves on from
                // there (Shift+Tab backwards), instead of from a field that is about to be removed.
                closeMenu(true);
                break;
        }
    }

    /**
     * The character a key types on the trigger, or `null`: for a key that types none (Tab,
     * Escape, Enter, a dead key), for Space, which presses the button, for Ctrl or Meta held, for
     * Alt with a plain letter or digit, unless AltGr is down, for a held key's repeats and for a
     * key an input method is composing.
     */
    function typedKey(event: KeyboardEvent<HTMLButtonElement>): string | null {
        if (event.repeat || event.nativeEvent.isComposing || event.keyCode === 229) return null;
        if (event.key === ' ' || [...event.key].length !== 1) return null;
        if (event.metaKey) return null;
        const altGr = event.nativeEvent.getModifierState?.('AltGraph') === true;
        if (event.ctrlKey && !altGr) return null;
        if (event.altKey && !altGr && /^[a-z0-9]$/i.test(event.key)) return null;
        return event.key;
    }

    function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
        onKeyDown?.(event);
        if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !open && !event.repeat) {
            event.preventDefault();
            openMenu();
            return;
        }
        // Type-ahead. The consumer's handler ran first, and its `preventDefault()` keeps the list
        // shut. The key's default is prevented, because the focus moves into the search field
        // before the browser types the character, which would then be typed twice.
        const typed = typedKey(event);
        if (typed === null || event.defaultPrevented || disabled || loading) return;
        event.preventDefault();
        if (!listOpen.current) {
            openMenu(typed);
            return;
        }
        // Open, with the focus back on the trigger (after Clear, or a key faster than the focus).
        const next = termNow.current + typed;
        termNow.current = next;
        setTerm(next);
        setActiveIndex(-1);
        unpark();
        if (serverFilter) emitSearch(next);
        refocus.current = true;
    }

    function onTriggerClick(event: MouseEvent<HTMLButtonElement>): void {
        onClick?.(event);
        toggle(event);
    }

    useClickOutside(rootRef, () => closeMenu(), open);

    /**
     * While the list is open a press in the control never moves the focus, except into the search
     * field, where it places the caret. Left alone, a press on the panel's chrome (the search row
     * around the field, the edge) sends the focus to the nearest focusable ancestor, a dialog say,
     * and the next Escape closes it; and where a pressed button takes no focus (Safari, Firefox on
     * macOS) a press on the trigger would close the list on the focus-out and its click open it
     * again.
     */
    function onRootMouseDown(event: MouseEvent<HTMLDivElement>): void {
        if (listOpen.current && event.target !== searchRef.current) event.preventDefault();
    }

    /**
     * Focus that leaves the root closes the list, and stays where it went. With no next target (a
     * script's `blur()`, the window losing focus) the focus is read once the move has settled: the
     * window's own blur leaves it on the search field, and the list stays open for its return.
     */
    function onRootBlur(event: FocusEvent<HTMLDivElement>): void {
        if (!listOpen.current) return;
        const box = rootRef.current;
        if (box === null) return;
        const next = event.relatedTarget;
        if (next instanceof Node) {
            if (!box.contains(next)) closeMenu();
            return;
        }
        queueMicrotask(() => {
            if (!listOpen.current) return;
            const active = (box.getRootNode() as Document | ShadowRoot).activeElement;
            if (active === null || !box.contains(active)) closeMenu();
        });
    }
    // The package's `Dialog` hears Escape before this field's handler does; while the list is
    // open the guard cancels the key first and closes the list, from any target in the root.
    useEscapeGuard(rootRef, open, () => closeMenu(true));

    // The row's text: the marker of a deep row, a match's ancestors, then the rest.
    function renderText(option: SearchSelectOption): ReactNode {
        const parts = pathParts(option);
        return (
            <>
                {deeper(option) ? (
                    <span
                        data-slot="search-select-deeper"
                        aria-hidden="true"
                        className={OPTION_PATH}
                    >
                        {DEEPER}
                    </span>
                ) : null}
                {parts !== null ? (
                    <>
                        <span data-slot="search-select-path" className={OPTION_PATH}>
                            {parts.ancestors}
                        </span>
                        {parts.last}
                    </>
                ) : (
                    rowText(option)
                )}
            </>
        );
    }

    // One row, drawn from two places: inside a group and in the unheaded run.
    function renderRow(option: SearchSelectOption, index: number) {
        const mark = markOf(option, 'row');
        const follows =
            hasParts(option) || mark !== null || deeper(option) || pathParts(option) !== null;
        return (
            <li
                key={option.value}
                id={rowId(index)}
                data-testid={`search-select-option-${option.value}`}
                data-active={index === activeIndex ? '' : undefined}
                role="option"
                aria-selected={option.value === model}
                aria-disabled={option.disabled ? true : undefined}
                aria-label={rowName(option)}
                aria-describedby={describedBy(option, index)}
                style={indentStyle(option)}
                className={cn(
                    OPTION_ROW,
                    follows && OPTION_ROW_PARTS,
                    option.hint && OPTION_ROW_HINTED,
                    mark !== null && OPTION_ROW_MARKED,
                    option.value === model && OPTION_ROW_CHOSEN,
                    option.disabled && OPTION_ROW_DISABLED,
                    index === activeIndex && OPTION_ROW_ACTIVE,
                )}
                onClick={(event) => pick(option, event)}
                onMouseMove={() => {
                    if (!option.disabled) setActiveIndex(index);
                }}
            >
                {mark}
                {hasParts(option) ? (
                    <>
                        <span className={OPTION_LABEL}>
                            {renderText(option)}
                            {/* The inks and their figures are in `optionRowClasses.ts`. */}
                            {option.description ? (
                                <span
                                    id={`${rowId(index)}-description`}
                                    data-slot="search-select-description"
                                    className={OPTION_DESCRIPTION}
                                >
                                    {option.description}
                                </span>
                            ) : null}
                        </span>
                        {option.hint ? (
                            <span
                                id={`${rowId(index)}-hint`}
                                data-slot="search-select-hint"
                                className={OPTION_HINT}
                            >
                                {option.hint}
                            </span>
                        ) : null}
                        {option.hint && option.hintLabel !== undefined ? (
                            <span id={`${rowId(index)}-hint-label`} className="sr-only">
                                {option.hintLabel}
                            </span>
                        ) : null}
                    </>
                ) : mark !== null ? (
                    <span className={OPTION_LABEL}>{renderText(option)}</span>
                ) : (
                    renderText(option)
                )}
            </li>
        );
    }

    /** What the list holds, drawn into the one scrolling list or, under the more line, its own. */
    const listRows = !open ? null : (
        <>
            {/* The none row takes the option row's own strings and inks. */}
            {lead > 0 ? (
                <li
                    id={rowId(0)}
                    data-slot="search-select-none"
                    data-testid="search-select-none"
                    data-active={activeIndex === 0 ? '' : undefined}
                    role="option"
                    aria-selected={model === null}
                    className={cn(
                        OPTION_ROW,
                        model === null && OPTION_ROW_CHOSEN,
                        activeIndex === 0 && OPTION_ROW_ACTIVE,
                    )}
                    onClick={(event) => pickNone(event)}
                    onMouseMove={() => setActiveIndex(0)}
                >
                    {noneText}
                </li>
            ) : null}
            {loading ? (
                <li className={OPTION_LOADING}>{labels.loadingResults}</li>
            ) : (
                <>
                    {sections.map((section) =>
                        section.heading !== undefined ? (
                            <li
                                key={section.key}
                                role="group"
                                data-slot="search-select-group"
                                aria-labelledby={section.headingId}
                            >
                                <div
                                    id={section.headingId}
                                    data-slot="search-select-group-heading"
                                    className={OPTION_GROUP}
                                >
                                    {section.heading}
                                </div>
                                <ul role="none">
                                    {section.rows.map((row) => renderRow(row.option, row.index))}
                                </ul>
                            </li>
                        ) : (
                            <Fragment key={section.key}>
                                {section.rows.map((row) => renderRow(row.option, row.index))}
                            </Fragment>
                        ),
                    )}
                    {showEmpty ? <li className={OPTION_EMPTY}>{emptyMessage}</li> : null}
                    {showCreate ? (
                        <li
                            id={rowId(createIndex)}
                            data-testid="search-select-create"
                            data-active={createIndex === activeIndex ? '' : undefined}
                            role="option"
                            aria-selected="false"
                            className={cn(
                                // The figures and the recipe deviation are in
                                // `optionRowClasses.ts`.
                                OPTION_CREATE,
                                createIndex === activeIndex && OPTION_CREATE_ACTIVE,
                            )}
                            onClick={(event) => createFromTerm(event)}
                            onMouseMove={() => setActiveIndex(createIndex)}
                        >
                            {/* Text, not an icon, so it has no slot; hidden so it is not read as part of the name. */}
                            <span aria-hidden="true" className="font-bold">
                                ＋
                            </span>
                            <span>{createText}</span>
                        </li>
                    ) : null}
                </>
            )}
        </>
    );
    const actionRows = !open ? null : (
        <>
            {showActionRule ? (
                <li
                    role="presentation"
                    aria-hidden="true"
                    data-slot="search-select-action-rule"
                    className={OPTION_ACTION_RULE}
                />
            ) : null}
            {/* The inks and their figures are in `optionRowClasses.ts`. */}
            {actionList.map((action, place) => {
                const index = actionStart + place;
                const Icon = action.icon as
                    ComponentType<{ className?: string; 'aria-hidden'?: 'true' }> | undefined;
                return (
                    <li
                        key={action.id}
                        id={rowId(index)}
                        data-slot="search-select-action"
                        data-action-id={action.id}
                        data-active={index === activeIndex ? '' : undefined}
                        role="option"
                        aria-selected="false"
                        className={cn(OPTION_ACTION, index === activeIndex && OPTION_ROW_ACTIVE)}
                        onClick={(event) => act(action, event)}
                        onMouseMove={() => setActiveIndex(index)}
                    >
                        {Icon !== undefined ? (
                            <Icon className={OPTION_ACTION_GLYPH} aria-hidden="true" />
                        ) : null}
                        {action.label}
                    </li>
                );
            })}
        </>
    );

    return (
        <div
            ref={rootRef}
            data-slot="search-select"
            className={cn('relative w-full', className)}
            onBlur={onRootBlur}
            onMouseDown={onRootMouseDown}
        >
            {/* The trigger is a DIRECT child of the slot element, and has to stay one: the
                compact and dense height rules in `packages/tokens/src/density.css` select
                `[data-slot='search-select'] > button`, which is the shape five other slots
                already satisfy. A wrapper around it breaks all four rules with no error and no
                failing test. The root carries `relative`, so the absolutely positioned clear
                button has its containing block here.

                `aria-controls` is gated on the open state because the `<ul>` it names is only
                rendered then: pointed at an absent id it is a dangling IDREF, which is invalid
                ARIA. The search field's own `aria-controls` needs no gate — that field only
                exists while the list does. */}
            <button
                id={id}
                ref={setTrigger}
                data-testid="search-select-trigger"
                disabled={disabled}
                {...rest}
                type="button"
                role="combobox"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={open ? listId : undefined}
                data-size={compact ? 'sm' : undefined}
                className={cn(
                    'flex h-8 w-full items-center gap-1.5 rounded-lg border border-muted-foreground bg-transparent px-2.5 py-1 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30 dark:aria-invalid:ring-destructive/40 dark:aria-invalid:focus-visible:ring-ring',
                    // `SelectTrigger`'s `sm`: 28px and the 10px corner cap; a caller's glyph
                    // with no size of its own drops to 14px, as `Button`'s `sm` draws it, and so
                    // does a mark's glyph, a package icon's `size-4` included.
                    compact &&
                        'h-7 gap-1 rounded-[min(var(--radius-md),10px)] px-2 py-0.5 [&_svg:not([class*=size-])]:size-3.5 [&_[data-slot=search-select-mark]_svg]:size-3.5',
                )}
                onClick={onTriggerClick}
                onKeyDown={onTriggerKeyDown}
            >
                {/* The mark sits where the text starts, in the field's adornment ink. */}
                {chosen !== undefined ? markOf(chosen, 'trigger') : null}
                <span
                    className={cn(
                        'min-w-0 flex-1 truncate text-left',
                        !shownLabel && 'text-muted-foreground',
                        unavailable && 'italic',
                        clearRoom && !trailing && (compact ? 'pr-5' : 'pr-6'),
                    )}
                >
                    {shownLabel || (placeholder ?? labels.selectPlaceholder)}
                </span>
                {triggerHint !== undefined ? (
                    <span
                        data-slot="search-select-trigger-hint"
                        className={cn(
                            'shrink-0 text-[11px] text-muted-foreground tabular-nums',
                            clearRoom && (compact ? 'me-5' : 'me-6'),
                        )}
                    >
                        {triggerHint}
                    </span>
                ) : null}
                {/* The badge's gated neutral tone; it never truncates, the value does. */}
                {unavailable ? (
                    <span
                        data-slot="search-select-unavailable"
                        className={cn(
                            BADGE_SHAPE,
                            stateToneClasses.neutral,
                            'shrink-0 font-semibold',
                            clearRoom && (compact ? 'me-5' : 'me-6'),
                        )}
                    >
                        {unavailableLabel ?? labels.selectUnavailable}
                    </span>
                ) : null}
                <span className="shrink-0 text-muted-foreground">
                    {nodeOr(
                        chevronIcon,
                        <ChevronDownIcon className={compact ? 'size-3.5' : undefined} />,
                    )}
                </span>
            </button>
            {clearable && model !== null && !disabled ? (
                <button
                    type="button"
                    data-slot="search-select-clear"
                    aria-label={labels.clearSelection}
                    className={cn(
                        'absolute top-1/2 right-8 -translate-y-1/2 rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                        // The 14px chevron plus the 8px padding: the button stays over the end.
                        compact && 'right-[26px] [&_svg:not([class*=size-])]:size-3.5',
                    )}
                    onClick={clear}
                >
                    {nodeOr(clearIcon, <XIcon className={compact ? 'size-3.5' : undefined} />)}
                </button>
            ) : null}

            {open ? (
                <div
                    ref={panelRef}
                    data-testid="search-select-panel"
                    style={panelStyle}
                    className={OPTION_PANEL}
                >
                    <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
                        <span className="shrink-0 text-muted-foreground">
                            {nodeOr(searchIcon, <SearchIcon />)}
                        </span>
                        <input
                            ref={searchRef}
                            data-testid="search-select-search"
                            type="text"
                            autoComplete="off"
                            aria-autocomplete="list"
                            aria-label={searchText}
                            aria-controls={listId}
                            aria-activedescendant={activeDescendant}
                            value={term}
                            placeholder={searchText}
                            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                            onChange={(event) => {
                                const typed = event.target.value;
                                setTerm(typed);
                                setActiveIndex(-1);
                                unpark();
                                if (serverFilter) {
                                    emitSearch(typed);
                                }
                            }}
                            onKeyDown={onSearchKeyDown}
                        />
                    </div>
                    {/* The list never takes focus: the root holds mousedown so a click cannot move
                        it, and tabindex -1 keeps a scrolling list from being a tab stop in Chrome. */}
                    {showMore ? (
                        <div id={listId} role="listbox" tabIndex={-1}>
                            <ul role="presentation" tabIndex={-1} className={OPTION_LIST}>
                                {listRows}
                            </ul>
                            <div
                                data-slot="search-select-more"
                                aria-hidden="true"
                                className={OPTION_MORE}
                            >
                                {moreText}
                            </div>
                            {actionList.length > 0 ? (
                                <ul
                                    role="presentation"
                                    tabIndex={-1}
                                    data-slot="search-select-actions"
                                    className={cn(OPTION_LIST, OPTION_ACTIONS_BELOW)}
                                >
                                    {actionRows}
                                </ul>
                            ) : null}
                        </div>
                    ) : (
                        <ul id={listId} role="listbox" tabIndex={-1} className={OPTION_LIST}>
                            {listRows}
                            {actionRows}
                        </ul>
                    )}
                    {moreText ? (
                        <span role="status" aria-live="polite" className="sr-only">
                            {said}
                        </span>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
