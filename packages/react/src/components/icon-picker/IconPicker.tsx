import {
    formatLabel,
    ICON_PICKER_LABELS,
    ICONS,
    resolveGroupOrder,
    searchIcons,
    customIconSymbol,
} from '@noix-dev/brix-core';
import type { IconEntry, IconGroup, IconPickerLabels } from '@noix-dev/brix-core';
import { useEffect, useId, useRef, useState } from 'react';
import type { ComponentPropsWithRef, CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';
import { ChevronDownIcon, SearchIcon, XIcon } from '../icon';
import {
    FormFieldContext,
    useFormFieldContext,
    withoutFieldWiring,
} from '../form-field/formFieldContext';
import { Label } from '../label';
import { PopoverPanel } from '../popover-panel';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/** A symbol without the emoji variation selectors, so `❤` and `❤️` compare equal. */
const bareSymbol = (symbol: string) => symbol.replace(/[\uFE0E\uFE0F]/g, '');

/** The contract key that names each group. */
const GROUP_LABEL = {
    sport: 'iconPickerGroupSport',
    events: 'iconPickerGroupEvents',
    places: 'iconPickerGroupPlaces',
    office: 'iconPickerGroupOffice',
    people: 'iconPickerGroupPeople',
    awards: 'iconPickerGroupAwards',
    culture: 'iconPickerGroupCulture',
    food: 'iconPickerGroupFood',
    nature: 'iconPickerGroupNature',
    symbols: 'iconPickerGroupSymbols',
} as const satisfies Record<IconGroup, keyof IconPickerLabels>;

export type IconPickerProps = Omit<
    ComponentPropsWithRef<'button'>,
    'value' | 'defaultValue' | 'children' | 'className' | 'style' | 'disabled' | 'onChange' | 'type'
> & {
    /** The symbol itself; `''` for none. */
    value?: string;
    /** The symbol the field starts on while it keeps its own. */
    defaultValue?: string;
    /** The chosen symbol, or `''` when no symbol is chosen. */
    onValueChange?: (value: string) => void;
    /**
     * The visible label. It also names the trigger, so two pickers on one form can be told apart.
     */
    label?: string;
    /** Marks the field as required. */
    required?: boolean;
    /** Greys the field out; the panel does not open. */
    disabled?: boolean;
    /** The error message. It marks the field invalid and is announced with it. */
    error?: string;
    /** A line under the field, announced with it. */
    hint?: string;
    /** Overrides the wording member by member; the rest keep the contract's. */
    labels?: Partial<IconPickerLabels>;
    /**
     * A symbol mapped to further search terms, which ADD to its built-in English keys. Keys are
     * compared with the emoji variation selectors (U+FE0E, U+FE0F) removed on both sides, so
     * `🏋` finds `🏋️`; nothing else is normalised, so copy a symbol from the catalogue rather
     * than typing a lookalike.
     */
    searchNames?: Record<string, readonly string[]>;
    /**
     * The symbols on offer, in place of the built-in catalogue. Each carries its own group
     * identifier and search keys. A group whose identifier is one of the built-in ones takes
     * its heading from the labels contract; any other group is headed by its identifier, so
     * name the group as it should read. An entry's optional `name` is its option's accessible name
     * (the symbol stays its text) and names the chosen symbol on the trigger; a search matches it
     * like a key.
     */
    icons?: readonly IconEntry[];
    /**
     * The order of the groups, top to bottom. A group the symbols use and this leaves out
     * follows, in the order they first use it. Without `icons` the built-in order applies;
     * with `icons` and no order, the order of first use does.
     */
    groupOrder?: readonly string[];
    /**
     * A group id mapped to its heading. It wins over the contract's heading for a built-in id
     * and over the id itself for any other, and it is what the search matches as the group's
     * name.
     */
    groupNames?: Record<string, string>;
    /**
     * Also matches a term and a key with `ä`, `ö` and `ü` written `ae`, `oe` and `ue`, so
     * `baeume` finds `bäume` and the other way round. It only adds matches. `false` by default.
     */
    foldDigraphs?: boolean;
    /**
     * Offers a search text that is one emoji as a symbol of its own ("Use 🦄"), so the user can
     * choose a symbol the set does not hold. An emoji the set holds is shown as its own cell
     * rather than offered again. `false` by default.
     */
    allowCustom?: boolean;
    /** Lands on the outer element. */
    className?: string;
    /** Lands on the outer element. */
    style?: CSSProperties;
    /**
     * The field's arrow. Anything that draws nothing (`undefined`, `null`, `false`, `true`, an
     * empty or whitespace-only string, an empty fragment) draws the package's own chevron, as a
     * Vue slot that renders nothing falls back to its default; `0` is content.
     */
    chevronIcon?: ReactNode;
    /** The glyph in the search field. Falls back to the magnifier as `chevronIcon` does. */
    searchIcon?: ReactNode;
    /** The glyph on the "No symbol" entry. Falls back to the cross as `chevronIcon` does. */
    clearIcon?: ReactNode;
};

/** Cells in a row. Fixed rather than measured, so a vertical move is arithmetic and not geometry. */
const COLUMNS = 6;

/**
 * Whether the search folds umlauts to their digraphs when `foldDigraphs` is not given. One
 * constant, so the default is changed in one place.
 */
const FOLD_DIGRAPHS_BY_DEFAULT = false;

interface Section {
    key: string;
    heading: string;
    cells: { entry: IconEntry; index: number }[];
}

/**
 * Inside a field the box carries `aria-invalid` itself, and a focused invalid box draws the focus
 * ring in place of the error's halo: one variant deeper than the halo's `has-[…]` (and its `dark:`
 * twin), so it wins in either rule order, with the recipe's gap restated beside it, while the
 * halo's destructive border stays.
 */
const FIELD_FOCUS_OVER_HALO =
    'aria-invalid:focus-within:ring-2 aria-invalid:focus-within:ring-ring aria-invalid:focus-within:ring-offset-2 aria-invalid:focus-within:ring-offset-background dark:aria-invalid:focus-within:ring-ring';

/**
 * A symbol field: the chosen symbol in the field, and a panel with a search field above the
 * symbols, which are laid out in GROUPS, each under its own heading, with an entry for no
 * symbol at the bottom. The model is the symbol itself, and `''` for none, as `value`,
 * `onValueChange` and `defaultValue`. It is stored as the character because every consumer can
 * then render it as text, without an icon font, and the catalogue can grow or shrink without a
 * migration. Once a defined `value` has been given the caller keeps owning it, and a later
 * `undefined` reads as no symbol.
 *
 * GROUPS, NOT ONE GRID. 190 symbols in a single grid is not browsable, and the
 * headings are what make it so: someone who wants a ball scans ten headings, not 190
 * cells. Each group has its own grid of six columns of 44px cells. Six and 44 are not arbitrary:
 * 44px is the touch target, and these are picked on a phone, and six cells and their gaps are
 * what fits the panel's width at that size (eight would leave cells too small to hit). The
 * wording of every heading is a key of the labels contract, so the catalogue's language decides
 * it; `iconCatalogue` carries only identifiers.
 *
 * THE PANEL is the `PopoverPanel` shell, named by its trigger. The trigger is the whole field,
 * and its own `aria-label` composes the action with the field's label ("Choose a symbol,
 * Category symbol"), so two pickers on one form open panels that are announced differently. It
 * is the trigger's own `aria-label`, not an `aria-labelledby` pointing at the label: the panel
 * reaches the trigger by `aria-labelledby`, and a name computed through one reference ignores
 * the second. What the field shows is attached to the trigger as its description.
 *
 * FOCUS LANDS IN THE SEARCH FIELD (the first thing the panel can focus) and stays there; no symbol
 * is a tab stop. With this many symbols, one tab stop each (or even one roving stop) would mean
 * tabbing through the grid to get past the field. The active symbol is announced through
 * `aria-activedescendant` instead, the usual pattern for a search field with a list beside it,
 * which also lets someone keep typing without fetching focus back. The panel therefore holds
 * exactly two tab stops, the search field and the entry for no symbol. The options are not
 * buttons for the same reason: a mouse press on one is kept off the focus, so the search field
 * never loses it.
 *
 * WHAT TAB DOES. The panel has no focus trap and does not close on Tab: the engine's focus loop
 * takes Tab from the entry for no symbol round to the search field and Shift+Tab from the search
 * field round to that entry, and the panel stays open (the Vue family does the same, probed). A
 * Tab between the two stops is the browser's own move. Escape closes the panel and nothing behind
 * it, picks nothing, and focus returns to the trigger. Home and End are the search field's own.
 *
 * KEYBOARD. Left and Right move one symbol, Up and Down move six, Enter picks the active one,
 * and moving picks nothing. Moving stops at both ends of the list. THE VERTICAL MOVE IS EXACT
 * INSIDE A GROUP AND APPROXIMATE ACROSS A BOUNDARY, and that was a trade taken knowingly. Every
 * group is its own grid, and a group's length is rarely a multiple of six, so each boundary
 * shifts the columns: "six along the flat list" is exactly one row inside a group and only about
 * one row where the cursor crosses into the next. One global grid would make Up and Down exact
 * everywhere, at the price of the headings, and the headings are what make the symbols
 * browsable at all. Left and Right are exact everywhere, because the flat list the keyboard walks
 * is derived from what is rendered. With nothing to walk (a query that matches no symbol, or an
 * empty set) the keys are still taken, nothing is active, and Enter picks nothing.
 *
 * A SYMBOL THE CATALOGUE DOES NOT HOLD (stored by an older version, or by a consumer's own
 * data) is shown as chosen, in a group of its own at the top headed "Currently chosen", marked
 * selected, and "No symbol" clears it. That group is shown while the query is empty, and the
 * chosen symbol is taken out of the group it would otherwise sit in; while a query is typed the
 * group is not shown and the chosen symbol is marked where it is found. Opening the panel on such
 * a value reports nothing, and picking it again reports nothing either.
 *
 * WORDING comes from the labels contract (`iconPickerChoose`, `iconPickerSearch`,
 * `iconPickerCurrent`, `iconPickerNone`, `iconPickerUse`, and one `iconPickerGroup<Name>` per
 * group, plus `noMatches`); `labels` overrides member by member and the rest keep the contract's.
 * Search matches the catalogue's keys, an entry's `name` and the group names in use. An entry's
 * optional `name` replaces its symbol in the trigger's description (the symbol is `aria-hidden`,
 * the name `sr-only`), is its option's `aria-label`, and is searched too.
 *
 * SEARCH IN ANOTHER LANGUAGE is the `searchNames` prop (a symbol mapped to more search terms), not
 * contract keys: 190 symbols times every language is a translation file wearing a
 * contract's clothes, and every consumer would carry it whether or not it opens the picker. The
 * terms ADD to the built-in English keys, so a symbol left out still matches its English key.
 *
 * THE CHOSEN CELL carries its own ink: `aria-selected:bg-primary` is paired with
 * `aria-selected:text-primary-foreground`, and the pair is not decoration. Without the second the
 * cell kept the panel's inherited ink on a `--primary` ground, which measured 1.42 to 3.00
 * (2.12 kingfisher light, 1.85 graphite light), and an emoji hides that only because a glyph is
 * not drawn in the text colour. A stored symbol the catalogue does not hold can be a letter or a
 * star, which are. With the ink set, `--primary-foreground` on `--primary` reads, over the six
 * theme and mode pairs, each by compositing the computed colours through a canvas in that
 * appearance:
 *
 *   light:  kingfisher 9.34  graphite 9.65  noix 5.79
 *   dark:   kingfisher 9.63  graphite 6.23  noix 6.05
 *
 * The contrast walk reads text ink, not an emoji's glyph, so it cannot confirm this on the
 * playground page; the figures were taken by hand from the painted cell. The cell's outline
 * (`--ring`) and the keyboard's active ring, and the `:hover` wash, are NOT measured.
 *
 * THE LAYOUT, MEASURED on the running page rather than argued from its classes: eleven groups
 * (ten and the synthetic one), 12px between one group and the next, cells 44 by 44, and six to a
 * row (the first row's left edges are 46px apart, then the seventh wraps back to the first).
 *
 * A SYMBOL OF THE USER'S OWN. With `allowCustom`, a search text that is one emoji (core's
 * `isSingleEmoji`: one grapheme, so a skin tone, a ZWJ sequence, a flag or a keycap counts, and a
 * letter or a digit does not) is offered as a symbol of its own: a group at the top headed
 * "Use 🦄" (`iconPickerUse`) holding the one cell, named the same way, which Enter and a press pick
 * as any other. That group alone is not named by its heading, so the words are said once. A lone
 * symbol with a text default (`❤`) is stored in its emoji form (core's `customIconSymbol`), and
 * the cell is marked chosen when it is the stored symbol, variation selectors aside. Where the set
 * already holds the emoji (compared without the variation selectors) it is not offered twice: its
 * own cell is shown in its own group, and picking it stores the set's spelling. A symbol chosen so
 * is outside the set, so the trigger shows it as it is and its spoken name is the symbol, and the
 * panel shows it under "Currently chosen" when it opens again.
 *
 * YOUR OWN SYMBOLS. `icons` replaces the built-in catalogue and `groupOrder` orders its groups
 * (see the props). Both default to what ships, so a form that sets neither is unchanged. A
 * consumer's group takes its heading from `groupNames` where that names it, else from the labels
 * contract where its identifier is one of the built-in ones, else from the identifier itself.
 *
 * YOUR OWN GROUP IDS. An application that stores groups under ids of its own maps the built-in
 * ones with core's `remapIconGroups` and heads them with `groupNames`:
 *
 *   <IconPicker {...remapIconGroups({ places: 'locations' })}
 *       groupNames={{ locations: 'Locations' }} />
 *
 * The heading `groupNames` gives is also what the search matches as the group's name.
 *
 * UMLAUTS AND THEIR DIGRAPHS. `foldDigraphs` adds a second spelling to every term and key (`ä`,
 * `ö`, `ü` written `ae`, `oe`, `ue`), so `fahrraeder` finds a symbol searched as `fahrräder`. It
 * only adds matches. It is off by default, which keeps today's results exactly.
 *
 * A group that holds no
 * symbol (named by the order and used by none, or emptied by the held symbol or by the query) has
 * no heading.
 *
 * THE SEARCH FIELD KEEPS ITS CARET. Left and Right walk the grid only when the caret is collapsed
 * at the matching end of the text (at the start for Left, at the end for Right), and any chord
 * (Shift, Ctrl, Alt, Meta) is left to the field, so a mistyped query can be stepped back through
 * and a word can be selected. Up and Down walk the grid from anywhere. The result is
 * asymmetric once a query is typed, on purpose: Right walks the grid from the end of the text,
 * while Left moves the caret back until it reaches the start and only then walks the grid, and
 * Home and End are the field's own.
 *
 * THE GLYPHS are node props (ADR 0013): `chevronIcon` (the field's), `searchIcon` and
 * `clearIcon` (the "No symbol" entry). The active cell's ring is drawn whenever a cell is active
 * and is not gated on `focus-visible`: focus lands on the search field from a programmatic
 * `.focus()`, which sets no `:focus-visible` (CLAUDE.md, "Measuring this system in a browser"),
 * and the colour picker agrees.
 *
 * CONTRAST of the search field's edge, MEASURED with `packages/tokens/src/contrast.ts` over the
 * six theme and mode pairs (kingfisher light and dark, graphite light and dark, noix light and
 * dark), against the `--popover` it sits on. It is `border-muted-foreground`, the resting edge of
 * every field in the catalogue; it drew `--input` until a review measured that under 3:1:
 *
 *   --muted-foreground on --popover:  5.51 6.91 5.60 7.20 5.54 7.61
 *   --input on --popover (not drawn): 1.26 1.57 1.28 1.50 1.26 1.66
 *
 * INSIDE A `FormField` the field draws the label, the hint, the required marker and the error,
 * and the picker draws none of its own: its `label`, `hint`, `error` and `required` are ignored
 * there, and a development build warns once when one of them is given. The trigger takes the
 * field's wiring (its `id`, which the field's label points at, `aria-describedby`, `aria-invalid`
 * and `aria-required`) and keeps naming itself by its own `aria-label`, now
 * "Choose a symbol, " and the field's label: an `aria-labelledby` would outrank it and drop
 * the action from the panel's name.
 * The field box carries `aria-invalid` too and draws the focus ring over the error's halo, a
 * field's `disabled` disables the picker, and nothing inside the picker reads the field. A
 * consumer `id` gives way to the field's, and the field's own attributes bound on the picker
 * as well are taken once. Alone, the picker is exactly what it was, and a focused
 * invalid box still draws the halo over the ring (`docs/residuals.md`).
 *
 * Attributes (`id`, `name`, `data-testid`, `aria-*`, handlers, the ref) land on the trigger;
 * `className` and `style` on the outer element. The trigger's own `type`, `aria-label`,
 * `aria-required`, `aria-describedby` and `aria-invalid` come after the consumer's props, so an
 * `aria-label` passed that way does NOT win: the composed name is what the panel inherits, and a
 * consumer who wants another name changes `label` or `labels.iconPickerChoose`. A consumer's
 * `aria-describedby` is kept in front of the family's ids, and its `aria-invalid` stands until an
 * `error` is given. The shell takes `aria-expanded`, `aria-controls` and `data-state` off the
 * trigger: a consumer value for one of those three never reaches it, as in the Vue shell.
 * The outer element, its label and the field box carry the `form-field`, `label` and `input`
 * slots, so a page's density settings reach this field as they reach every other.
 */
export function IconPicker(props: IconPickerProps) {
    // The surrounding `FormField`; the picker renders its own parts outside it (below). Inside it,
    // what the field supplies is taken out of the consumer's props, so spreading it too is harmless.
    const field = useFormFieldContext();
    const {
        value,
        defaultValue,
        onValueChange,
        label: ownLabel,
        required: ownRequired = false,
        disabled: ownDisabled = false,
        error,
        hint,
        labels,
        searchNames,
        icons,
        groupOrder,
        groupNames,
        foldDigraphs = FOLD_DIGRAPHS_BY_DEFAULT,
        allowCustom = false,
        className,
        style,
        chevronIcon,
        searchIcon,
        clearIcon,
        id,
        'aria-describedby': consumerDescribedBy,
        'aria-invalid': consumerInvalid,
        ...rest
    } = withoutFieldWiring(props, field);
    const contract = useFamilyLabels(ICON_PICKER_LABELS);
    // Inside a field its label, required and disabled hold; the picker's own label and required
    // do not.
    const label = field ? field.label : ownLabel;
    const required = field ? field.required : ownRequired;
    const disabled = ownDisabled || Boolean(field?.disabled);
    const warnedInField = useRef(false);
    const ownGiven = Boolean(ownLabel || hint || error || ownRequired);
    useEffect(() => {
        if (warnedInField.current || !field || !ownGiven || process.env.NODE_ENV === 'production')
            return;
        warnedInField.current = true;
        console.warn(
            'Warning: an `IconPicker` inside a `FormField` was given its own `label`, ' +
                '`hint`, `error` or `required`.\n\nThe field draws those; the picker ignores ' +
                'its own. Give them to the field.',
        );
    }, [field, ownGiven]);
    const text = {
        ...contract,
        // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
        ...Object.fromEntries(Object.entries(labels ?? {}).filter(([, v]) => v !== undefined)),
    } as IconPickerLabels;

    const [model, setModel] = useControllableState<string | undefined>({
        value,
        defaultValue: defaultValue ?? '',
        onChange: onValueChange as ((next: string | undefined) => void) | undefined,
        // Once given a value, the caller keeps it: a later `undefined` shows no symbol.
        latch: true,
    });

    /**
     * The trigger's name is the panel's name (the shell names the panel after it), so on a form
     * with two of these it carries the field as well as the action. It is the trigger's own
     * `aria-label`, not an `aria-labelledby` pointing at the label: see the docblock.
     */
    const triggerName = label ? `${text.iconPickerChoose}, ${label}` : text.iconPickerChoose;

    const generated = useId();
    const fieldId = field?.id ?? id ?? generated;
    const hintId = `${generated}-hint`;
    const errorId = `${generated}-error`;
    const valueId = `${generated}-value`;
    const listId = `${generated}-list`;

    /** What is stored, as it is. An empty or blank value is no symbol. */
    const stored = model ?? '';
    const isEmpty = stored.trim() === '';
    // The spoken name of the chosen symbol, where its catalogue entry has one.
    const storedName = isEmpty
        ? undefined
        : (icons ?? ICONS).find((entry) => entry.symbol === stored)?.name || undefined;

    // --- The panel. ---

    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [active, setActive] = useState(0);
    const list = useRef<HTMLDivElement | null>(null);
    // Counts arrow presses; a change scrolls the active symbol into view (the effect below).
    const [moves, setMoves] = useState(0);

    const order = resolveGroupOrder(icons, groupOrder);
    /**
     * A group's heading: the consumer's `groupNames` entry, else its word in the labels contract,
     * else its identifier.
     */
    function headingFor(group: string): string {
        const given =
            groupNames && Object.hasOwn(groupNames, group) ? groupNames[group] : undefined;
        if (given !== undefined) {
            return given;
        }
        return Object.hasOwn(GROUP_LABEL, group) ? text[GROUP_LABEL[group as IconGroup]] : group;
    }
    const headings = Object.fromEntries(order.map((group) => [group, headingFor(group)]));
    /** The one emoji the search text names, with `allowCustom`; `null` otherwise. */
    const typed = allowCustom ? customIconSymbol(query, icons ?? ICONS) : null;
    const found = searchIcons(query, headings, searchNames, {
        icons,
        groupOrder,
        digraphs: foldDigraphs,
    });
    // A typed emoji the set holds is shown as its own cell: the search does not match a symbol.
    const known = typed?.entry;
    const matches = known && !found.includes(known) ? [...found, known] : found;

    /** Rendered groups: the held symbol first while no query is typed, then each group with matches. */
    const sections: Section[] = (() => {
        const held =
            !isEmpty && query.trim() === ''
                ? (matches.find((entry) => entry.symbol === stored) ?? {
                      symbol: stored,
                      group: 'symbols' as const,
                      keys: [],
                  })
                : null;
        const out: { key: string; heading: string; entries: IconEntry[] }[] = [];
        // A typed emoji the set does not hold, offered first, so Enter right after typing picks it.
        const custom = typed && !typed.entry ? typed.symbol : null;
        if (custom) {
            const use = formatLabel(text.iconPickerUse, { symbol: custom });
            out.push({
                key: 'custom',
                heading: use,
                entries: [{ symbol: custom, group: 'custom', keys: [], name: use }],
            });
        }
        if (held) {
            out.push({ key: 'held', heading: text.iconPickerCurrent, entries: [held] });
        }
        for (const group of order) {
            const entries = matches.filter(
                (entry) => entry.group === group && entry.symbol !== held?.symbol,
            );
            // Prefixed, so a consumer's group named `held` cannot take the synthetic group's key.
            if (entries.length > 0) {
                out.push({ key: `g:${group}`, heading: headingFor(group), entries });
            }
        }
        let index = 0;
        return out.map((section) => ({
            key: section.key,
            heading: section.heading,
            cells: section.entries.map((entry) => ({ entry, index: index++ })),
        }));
    })();

    /** The list the keyboard walks, in rendered order: derived from the sections, so it cannot drift. */
    const flat = sections.flatMap((section) => section.cells.map((c) => c.entry));
    const optionId = (index: number) => `${listId}-${index}`;
    // By the section's place, not its group's name: a group identifier may hold a space, which
    // an `aria-labelledby` would read as two ids.
    const headingId = (place: number) => `${listId}-group-${place}`;
    /**
     * Whether a cell is the stored symbol. The offered cell compares without the variation
     * selectors, because it holds the emoji form of what may be stored in its text form.
     */
    const isChosen = (section: Section, symbol: string): boolean =>
        section.key === 'custom' ? bareSymbol(symbol) === bareSymbol(stored) : symbol === stored;

    // The active symbol is scrolled into view after an arrow press, clamped at an end or not,
    // and not on opening or typing, as the Vue family's `move` does. Keyed on the press count,
    // so a render with no press scrolls nothing.
    useEffect(() => {
        if (moves === 0) return;
        list.current?.querySelector<HTMLElement>('[data-active]')?.scrollIntoView?.({
            block: 'nearest',
        });
    }, [moves]);

    function changeOpen(next: boolean): void {
        if (next) {
            setQuery('');
            setActive(0);
        }
        setOpen(next);
    }

    function pick(next: string): void {
        // Clearing is judged against what is stored, not against what is shown: a stored value
        // that is blank still differs from `''`, and "No symbol" must replace it.
        if (next !== stored) setModel(next);
        setOpen(false);
    }

    function move(delta: number): void {
        const last = flat.length - 1;
        if (last < 0) return;
        // A functional update, so two presses that land in one render both count.
        setActive((current) => Math.min(Math.max(current + delta, 0), last));
        setMoves((count) => count + 1);
    }

    function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        // A chord is the field's own business (select a word, jump to the start, a shortcut).
        if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
        // Left and Right are the field's caret keys: they walk the grid only from where the caret
        // has nowhere left to go, so a mistyped query can still be stepped back through and fixed.
        // Up and Down have no meaning in a one-line field and always walk the grid.
        const input = event.currentTarget;
        const collapsed = input.selectionStart === input.selectionEnd;
        switch (event.key) {
            case 'ArrowRight':
                if (!collapsed || input.selectionStart !== input.value.length) return;
                move(1);
                break;
            case 'ArrowLeft':
                if (!collapsed || input.selectionStart !== 0) return;
                move(-1);
                break;
            case 'ArrowDown':
                move(COLUMNS);
                break;
            case 'ArrowUp':
                move(-COLUMNS);
                break;
            case 'Enter': {
                const entry = flat[active];
                if (entry) pick(entry.symbol);
                break;
            }
            default:
                return;
        }
        event.preventDefault();
    }

    const describedBy =
        (field
            ? [consumerDescribedBy, valueId, field.describedBy]
            : [consumerDescribedBy, valueId, hint ? hintId : null, error ? errorId : null]
        )
            .filter(Boolean)
            .join(' ') || undefined;

    return (
        // The field's wiring stops at this picker: nothing inside it reads the field.
        <FormFieldContext value={null}>
            <div
                data-slot="form-field"
                className={cn('grid grid-cols-[minmax(0,1fr)] content-start gap-1.5', className)}
                style={style}
            >
                {!field && label ? (
                    <Label htmlFor={fieldId}>
                        {label}
                        {required ? (
                            <span
                                data-slot="form-field-required"
                                aria-hidden="true"
                                className="font-semibold"
                            >
                                *
                            </span>
                        ) : null}
                    </Label>
                ) : null}
                {/* The field box is the `input` slot: it is what a page's density settings size. */}
                <div
                    data-slot="input"
                    aria-invalid={field?.invalid ? 'true' : undefined}
                    className={cn(
                        'border-muted-foreground dark:bg-input/30 relative flex h-9 w-full min-w-0 items-center rounded-lg border bg-transparent transition-colors',
                        'focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2',
                        'has-[button[aria-invalid=true]]:border-destructive has-[button[aria-invalid=true]]:ring-destructive/20 dark:has-[button[aria-invalid=true]]:ring-destructive/40 has-[button[aria-invalid=true]]:ring-3',
                        disabled && 'bg-input/50 dark:bg-input/80 cursor-not-allowed opacity-50',
                        field && FIELD_FOCUS_OVER_HALO,
                    )}
                >
                    <PopoverPanel
                        open={open}
                        onOpenChange={changeOpen}
                        disabled={disabled}
                        trigger={
                            <button
                                {...rest}
                                id={fieldId}
                                type="button"
                                aria-label={triggerName}
                                aria-required={required || undefined}
                                aria-describedby={describedBy}
                                aria-invalid={
                                    (field ? field.invalid : error) ? 'true' : consumerInvalid
                                }
                                className="flex h-full w-full min-w-0 items-center gap-2 rounded-lg bg-transparent px-2.5 text-left text-base outline-none disabled:pointer-events-none md:text-sm"
                            >
                                <span
                                    id={valueId}
                                    className={cn(
                                        'flex-1 truncate',
                                        isEmpty ? 'text-muted-foreground' : 'text-lg leading-none',
                                    )}
                                >
                                    {storedName ? (
                                        <>
                                            <span aria-hidden="true">{stored}</span>
                                            <span className="sr-only">{storedName}</span>
                                        </>
                                    ) : isEmpty ? (
                                        text.iconPickerNone
                                    ) : (
                                        stored
                                    )}
                                </span>
                                {nodeOr(
                                    chevronIcon,
                                    <ChevronDownIcon className="text-muted-foreground" />,
                                )}
                            </button>
                        }
                        panel={
                            <div className="w-[296px] max-w-full">
                                <div className="border-muted-foreground bg-background focus-within:ring-ring mx-0.5 mb-2 mt-0.5 flex h-8 items-center gap-2 rounded-[calc(var(--radius)-4px)] border px-2 focus-within:ring-2 focus-within:ring-inset">
                                    {nodeOr(
                                        searchIcon,
                                        <SearchIcon className="text-muted-foreground size-3.5 flex-none" />,
                                    )}
                                    <input
                                        value={query}
                                        type="text"
                                        role="combobox"
                                        aria-autocomplete="list"
                                        aria-expanded="true"
                                        autoComplete="off"
                                        spellCheck={false}
                                        aria-controls={listId}
                                        aria-activedescendant={
                                            active >= 0 && flat[active]
                                                ? optionId(active)
                                                : undefined
                                        }
                                        aria-label={text.iconPickerSearch}
                                        placeholder={text.iconPickerSearch}
                                        className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-sm outline-none"
                                        onChange={(event) => {
                                            // The first result is where the keyboard lands, so Enter right
                                            // after typing picks what was searched for. With no result there
                                            // is nothing at the index, and Enter does nothing.
                                            setQuery(event.target.value);
                                            setActive(0);
                                        }}
                                        onKeyDown={onSearchKeyDown}
                                    />
                                </div>
                                {/* `tabIndex={-1}`: a scroller with nothing focusable in it is a tab stop in some browsers. */}
                                <div
                                    id={listId}
                                    ref={list}
                                    role="listbox"
                                    tabIndex={-1}
                                    aria-label={text.iconPickerChoose}
                                    className="max-h-[230px] overflow-auto p-0.5 outline-none"
                                >
                                    {sections.length === 0 ? (
                                        <p className="text-muted-foreground px-1 py-6 text-center text-sm">
                                            {text.noMatches}
                                        </p>
                                    ) : null}
                                    {/*
                                        A group is named by its heading. The heading and the grid are layout,
                                        and a plain element between a listbox and its options is not a valid
                                        owned child, so both are presentational; the name still reads from
                                        the heading's text.
                                    */}
                                    {sections.map((section, place) => (
                                        <div
                                            key={section.key}
                                            role="group"
                                            className="mt-3 first:mt-0"
                                            aria-labelledby={
                                                section.key === 'custom'
                                                    ? undefined
                                                    : headingId(place)
                                            }
                                        >
                                            <p
                                                id={headingId(place)}
                                                role="presentation"
                                                className="text-muted-foreground mx-0.5 mb-1 mt-0.5 text-xs font-semibold"
                                            >
                                                {section.heading}
                                            </p>
                                            <div
                                                role="presentation"
                                                className="grid grid-cols-[repeat(6,2.75rem)] gap-0.5"
                                            >
                                                {section.cells.map((cell) => (
                                                    <div
                                                        id={optionId(cell.index)}
                                                        key={`i:${cell.index}`}
                                                        role="option"
                                                        aria-label={cell.entry.name || undefined}
                                                        aria-selected={isChosen(
                                                            section,
                                                            cell.entry.symbol,
                                                        )}
                                                        data-active={
                                                            cell.index === active
                                                                ? 'true'
                                                                : undefined
                                                        }
                                                        className="hover:bg-muted aria-selected:bg-primary aria-selected:text-primary-foreground aria-selected:outline-ring grid size-11 cursor-pointer place-items-center rounded-[calc(var(--radius)-6px)] text-xl leading-none select-none aria-selected:outline-2 aria-selected:-outline-offset-2 data-active:ring-foreground data-active:ring-2 data-active:ring-inset"
                                                        onMouseDown={(event) =>
                                                            event.preventDefault()
                                                        }
                                                        onClick={() => pick(cell.entry.symbol)}
                                                    >
                                                        {cell.entry.symbol}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    aria-pressed={isEmpty}
                                    className="text-muted-foreground hover:bg-muted hover:text-foreground aria-pressed:text-foreground focus-visible:ring-ring mt-2 flex w-full items-center gap-2 rounded-[calc(var(--radius)-6px)] px-2 py-1.5 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset aria-pressed:font-semibold"
                                    onClick={() => pick('')}
                                >
                                    {nodeOr(clearIcon, <XIcon className="size-3.5 flex-none" />)}
                                    {text.iconPickerNone}
                                </button>
                            </div>
                        }
                    />
                </div>
                {!field && hint ? (
                    <p
                        id={hintId}
                        data-testid="icon-picker-hint"
                        className="text-muted-foreground text-xs"
                    >
                        {hint}
                    </p>
                ) : null}
                {!field && error ? (
                    <p id={errorId} role="alert" className="text-destructive text-sm">
                        {error}
                    </p>
                ) : null}
            </div>
        </FormFieldContext>
    );
}
