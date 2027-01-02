<script setup lang="ts">
import type { PlainButtonPassThrough } from '../../lib/passThrough';
import {
    SEARCH_SELECT_LABELS,
    foldSearch,
    formatLabel,
    matchesOption,
    optionSections,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { createReusableTemplate, onClickOutside } from '@vueuse/core';
import { computed, h, nextTick, onBeforeUnmount, ref, useAttrs, useId, watch } from 'vue';
import type { CSSProperties, FunctionalComponent, VNode, VNodeChild } from 'vue';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { composingKey, takeListEscape } from '../../lib/escapeHold';
import { BADGE_SHAPE, stateToneClasses } from '../badge';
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
import type { SearchSelectProps } from './props';

/**
 * A button that opens a searchable list and picks one entry from it. Matching is local unless
 * `serverFilter` is set, in which case typing emits a debounced `search` and `options` is
 * whatever the caller answers with.
 *
 * The control is two focusable things side by side, never one inside the other: the trigger
 * (`role="combobox"`, which carries `id` and `aria-describedby`, so a `FormField` names it) and,
 * while a value is chosen, a real clear button. Opening moves focus into the search field.
 * From there: ArrowDown and ArrowUp move and stop at the ends (ArrowUp with nothing
 * highlighted enters at the last row), Home and End jump, Enter chooses the
 * highlighted entry, Escape closes (from anywhere in the field, the trigger and the clear button
 * too), and Tab closes and carries on from the trigger. Whatever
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
 * first and composes in the search field. A consumer's `keydown` listener runs
 * first, and a `preventDefault()` there keeps the list shut. A key typed on the trigger while
 * the list is open is added to the term.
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
 * placeholder without one), the clear button shows, and nothing is emitted until the user picks.
 * With `selectedUnavailable` it is drawn in italic with a tag in the badge's neutral tone before
 * the clear button, reading `unavailableLabel` or the contract's `selectUnavailable`; the tag is
 * part of the trigger's text, so the combobox is heard with it, and it never truncates.
 *
 * **A mark before the label.** An option's `colour` draws a 10px dot, and the `option-mark` slot
 * (`{ option, place }`, `place` being `'row'` or `'trigger'`) draws a 16px glyph, in the rows and
 * in the closed trigger alike; the slot wins over the colour, and a slot that draws nothing for an
 * option falls back to its colour dot, or to no mark without one. A mark is decoration and
 * hidden from assistive technology: a colour or a glyph that means something has to be said in
 * the label or the description too.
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
 * `class` lands on the outer box, which is what the panel is measured against.
 */
const props = withDefaults(
    defineProps<
        SearchSelectProps & /* @vue-ignore */ Omit<PlainButtonPassThrough, 'id' | 'disabled'>
    >(),
    {
        placeholder: undefined,
        selectedLabel: undefined,
        selectedUnavailable: false,
        unavailableLabel: undefined,
        hintInTrigger: false,
        size: 'default',
        searchOnOpen: false,
        searchPlaceholder: undefined,
        emptyText: undefined,
        disabled: false,
        clearable: true,
        noneOption: false,
        loading: false,
        creatable: false,
        createOnEmpty: false,
        hideCreateOnExactMatch: true,
        createLabel: undefined,
        actions: undefined,
        serverFilter: false,
        debounce: 250,
        moreText: undefined,
    },
);

const emit = defineEmits<{
    /** The chosen option's value, or `null` when the select is cleared. */
    (e: 'update:modelValue', value: string | number | null): void;
    /**
     * The term typed, trimmed, when the quick-create row is chosen: `''` for the row
     * `createOnEmpty` draws while nothing is typed.
     */
    (e: 'create', term: string): void;
    /**
     * The text typed, once no key came for `debounce` milliseconds. Only emitted when
     * `serverFilter` is set; with `searchOnOpen` too, opening the list emits `''` at once. A
     * search still waiting when the list closes is dropped.
     */
    (e: 'search', term: string): void;
    /**
     * `true` when the list opens and `false` when it closes, once each. It reports, does not
     * control: there is no `open` prop, so a `v-model:open` follows the list and cannot open or
     * close it. An unmount while the list is open sends no `false`.
     */
    (e: 'update:open', open: boolean): void;
}>();

const slots = defineSlots<{
    /**
     * A glyph before an option's label, in its row (`place` `'row'`) and in the closed trigger
     * (`'trigger'`), 16px, inked by the row's state. It wins over the option's `colour`; drawing
     * nothing for an option falls back to its colour dot, or to no mark without one.
     */
    'option-mark'?: (props: { option: SearchSelectOption; place: 'row' | 'trigger' }) => unknown;
    /** The arrow at the trigger's end. Defaults to the package's own chevron. */
    'chevron-icon'?: () => unknown;
    /** The glyph beside the search field. Defaults to the package's own magnifier. */
    'search-icon'?: () => unknown;
    /** The glyph on the clear button. Defaults to the package's own cross. */
    'clear-icon'?: () => unknown;
}>();

defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
// `update:open` reports and is no model, so a `v-model:open` hands over an `open` it never
// reads: kept off the trigger, where it would land as a stray attribute.
function triggerAttrs(): Record<string, unknown> {
    const rest: Record<string, unknown> = { ...attrs };
    delete rest.open;
    return rest;
}

const labels = useFamilyLabels(SEARCH_SELECT_LABELS);

const listId = useId();
const root = ref<HTMLElement | null>(null);
const triggerEl = ref<HTMLButtonElement | null>(null);
const searchEl = ref<HTMLInputElement | null>(null);
const open = ref(false);
const term = ref('');
const activeIndex = ref(-1);

// An option's highlight that loading took away while actions were drawn, kept by its value so
// that it is put back on the same option once the list is drawn again, as it is without actions.
const NOTHING_PARKED = Symbol('nothing parked');
let parked: SearchSelectOption['value'] | typeof NOTHING_PARKED = NOTHING_PARKED;

/**
 * The strings around the list come from the shared label contract, which is this package's
 * only i18n mechanism; `searchPlaceholder` and `emptyText` beat it for one call site. The
 * create row's wording is a template rather than a prefix the component glues the query
 * onto: the quotation marks and the word order differ by language, and only the catalogue
 * knows them — the German wording puts the query first.
 */
const searchText = computed(() => props.searchPlaceholder ?? labels.value.search);
const placeholderText = computed(() => props.placeholder ?? labels.value.selectPlaceholder);
const emptyMessage = computed(() => props.emptyText ?? labels.value.noMatches);
const createText = computed(() => {
    const typed = term.value.trim();
    if (props.createLabel) return props.createLabel(typed);
    return typed === ''
        ? labels.value.createOptionEmpty
        : formatLabel(labels.value.createOption, { term: typed });
});

/**
 * What the trigger shows: the chosen option's label, else `selectedLabel` for a value no option
 * holds, else nothing (and the placeholder is drawn).
 */
const shownLabel = computed(() => {
    const chosen = props.options.find((o) => o.value === props.modelValue);
    if (chosen !== undefined) {
        return chosen.label;
    }
    return props.modelValue !== null ? (props.selectedLabel ?? '') : '';
});

/** The option that holds the value, if one does. */
const chosenOption = computed(() => props.options.find((o) => o.value === props.modelValue));

/** A kept value no option holds, drawn as unavailable. */
const unavailable = computed(
    () =>
        props.selectedUnavailable && props.modelValue !== null && chosenOption.value === undefined,
);

/** The chosen option's hint, drawn in the trigger. */
const triggerHint = computed(() =>
    props.hintInTrigger && chosenOption.value?.hint ? chosenOption.value.hint : undefined,
);

/**
 * Whether the clear button sits over the trigger, and so what is drawn last before the chevron
 * keeps its width free: the label, or the hint or the tag after it.
 */
const clearRoom = computed(() => props.clearable && props.modelValue !== null);
// The compact trigger, whose clear room shrinks with its 14px glyphs.
const compact = computed(() => props.size === 'sm');
const trailing = computed(() => unavailable.value || triggerHint.value !== undefined);

/** An option's mark: the slot's glyph with what it drew, its colour dot, or none. */
type Mark = { kind: 'slot'; nodes: VNode[] } | { kind: 'dot' } | null;

/**
 * The mark an option draws in `place`: the slot's, else its colour dot, else none. The slot is
 * called once here, and what it drew is what the mark renders, so a row asks it once per render.
 */
function markOf(option: SearchSelectOption, place: 'row' | 'trigger'): Mark {
    const slot = slots['option-mark'];
    if (slot) {
        const nodes = slot({ option, place }) as VNode[];
        if (hasContent(() => nodes)) {
            return { kind: 'slot', nodes };
        }
    }
    return option.colour ? { kind: 'dot' } : null;
}

/** A non-empty trimmed term: matches are shown flat, by their path. */
const searching = computed(() => term.value.trim() !== '');

/** Whether the caller asked for the row that chooses no value. */
const noneWanted = computed(() => props.noneOption !== false && props.noneOption !== undefined);

/** The none row's words: the caller's, else the contract's `selectNone`. */
const noneText = computed(() =>
    typeof props.noneOption === 'string' && props.noneOption !== ''
        ? props.noneOption
        : labels.value.selectNone,
);

/** The rows before the options: the none row while it is drawn, else none. */
const lead = computed(() => (noneWanted.value && !searching.value ? 1 : 0));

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

const filtered = computed(() => {
    if (props.serverFilter || term.value.trim() === '') {
        return props.options;
    }
    return props.options.filter((o) => matchesOption(o, term.value));
});

/**
 * The single source for the rows: rendering, the highlight, the row ids and the keyboard all
 * read this list, so the keyboard walks exactly what is drawn.
 */
const drawn = computed(() => drawOrder(filtered.value));

interface Section {
    key: string;
    /** The group's heading, or `undefined` for the unheaded run. */
    heading: string | undefined;
    headingId: string;
    rows: { option: SearchSelectOption; index: number }[];
}

/** The drawn rows cut into their groups, for the template; each row keeps its drawn index. */
const sections = computed<Section[]>(() => {
    let index = lead.value;
    let groups = 0;
    return optionSections(drawn.value).map((section) => ({
        key: section.key,
        heading: section.heading,
        headingId: section.heading === undefined ? '' : `${listId}-group-${groups++}`,
        rows: section.options.map((option) => ({ option, index: index++ })),
    }));
});

/** A row with a second line or a hint draws its label in a block of its own. */
function hasParts(option: SearchSelectOption): boolean {
    return Boolean(option.description) || Boolean(option.hint);
}

/** The indent stops at this many steps; a deeper row starts with the "… / " marker. */
const INDENT_LIMIT = 4;

/** The option's level, floored, and `0` for a negative or unusable one. */
function levelOf(option: SearchSelectOption): number {
    const depth = option.depth ?? 0;
    return Number.isFinite(depth) ? Math.max(0, Math.floor(depth)) : 0;
}

/** Whether the row is drawn below the indent's last step, with the marker. */
function deeper(option: SearchSelectOption): boolean {
    return !searching.value && option.depth !== undefined && levelOf(option) > INDENT_LIMIT;
}

/** A flat match's path cut before its last segment, or `null` when it has no ancestors. */
function pathParts(option: SearchSelectOption): { ancestors: string; last: string } | null {
    if (!searching.value || option.path === undefined) {
        return null;
    }
    const cut = option.path.lastIndexOf(' / ');
    return cut < 0
        ? null
        : { ancestors: option.path.slice(0, cut + 3), last: option.path.slice(cut + 3) };
}

/** A row whose parts follow its state: a second line, a hint, a mark, a marker or ancestors. */
function followsState(option: SearchSelectOption, mark: Mark): boolean {
    return hasParts(option) || mark !== null || deeper(option) || pathParts(option) !== null;
}

/** The marker before a row deeper than the indent goes. */
const DEEPER = '… / ';

/** The row's text: its path while a term is typed, else its label. */
function rowText(option: SearchSelectOption): string {
    return searching.value && option.path !== undefined ? option.path : option.label;
}

/** The path names the row; a row with parts is named by its text, so they only describe it. */
function rowName(option: SearchSelectOption): string | undefined {
    if (option.path !== undefined) {
        return option.path;
    }
    return hasParts(option) ? option.label : undefined;
}

function describedBy(option: SearchSelectOption, index: number): string | undefined {
    const ids = [
        option.description ? `${rowId(index)}-description` : undefined,
        option.hint
            ? `${rowId(index)}-hint${option.hintLabel !== undefined ? '-label' : ''}`
            : undefined,
    ].filter((id) => id !== undefined);
    return ids.length > 0 ? ids.join(' ') : undefined;
}

/**
 * A tree row's indent: the row's own `0.5rem` plus `1rem` per level, as an inline
 * `padding-inline-start` so a right-to-left page indents from the right. None while a term is
 * typed: the matches are then shown flat, so a row is never left indented under ancestors the
 * search took away, whether or not it has a path.
 */
function indentStyle(option: SearchSelectOption): CSSProperties | undefined {
    if (option.depth === undefined || searching.value) {
        return undefined;
    }
    return { paddingInlineStart: `${0.5 + Math.min(levelOf(option), INDENT_LIMIT)}rem` };
}

// `inheritAttrs: false`, or the two props would also land on the row as attributes.
const [DefineRow, ReuseRow] = createReusableTemplate<{
    option: SearchSelectOption;
    index: number;
    mark: Mark;
}>({ inheritAttrs: false });

/** The mark an option draws in `place`, as nodes: the slot's glyph, its colour dot, or none. */
function markNodes(option: SearchSelectOption, place: 'row' | 'trigger', mark: Mark): VNodeChild[] {
    if (mark?.kind === 'slot') {
        return [
            h(
                'span',
                {
                    'data-slot': 'search-select-mark',
                    'aria-hidden': 'true',
                    class: place === 'row' ? OPTION_MARK_GLYPH : 'shrink-0 text-muted-foreground',
                },
                mark.nodes,
            ),
        ];
    }
    if (mark?.kind === 'dot') {
        return [
            h('span', {
                'data-slot': 'search-select-mark',
                'aria-hidden': 'true',
                class:
                    place === 'row'
                        ? OPTION_MARK_DOT
                        : 'size-2.5 shrink-0 rounded-full ring-1 ring-foreground/15',
                style: { backgroundColor: option.colour },
            }),
        ];
    }
    return [];
}

/** The row's text: the marker of a deep row, a match's ancestors, then the rest. */
function textNodes(option: SearchSelectOption, tail = ''): VNodeChild[] {
    const nodes: VNodeChild[] = [];
    if (deeper(option)) {
        nodes.push(
            h(
                'span',
                { 'data-slot': 'search-select-deeper', 'aria-hidden': 'true', class: OPTION_PATH },
                DEEPER,
            ),
        );
    }
    const parts = pathParts(option);
    if (parts !== null) {
        nodes.push(
            h('span', { 'data-slot': 'search-select-path', class: OPTION_PATH }, parts.ancestors),
        );
        nodes.push(parts.last + tail);
    } else {
        nodes.push(rowText(option) + tail);
    }
    return nodes;
}

/**
 * What a row holds, without the comment node a template leaves for each part it does not have.
 * A label with parts ends in a space, which the row has always drawn.
 */
const RowBody: FunctionalComponent<{ option: SearchSelectOption; index: number; mark: Mark }> = ({
    option,
    index,
    mark: kind,
}) => {
    const mark = markNodes(option, 'row', kind);
    if (hasParts(option)) {
        const label = textNodes(option, ' ');
        if (option.description) {
            label.push(
                h(
                    'span',
                    {
                        id: `${rowId(index)}-description`,
                        'data-slot': 'search-select-description',
                        class: OPTION_DESCRIPTION,
                    },
                    option.description,
                ),
            );
        }
        const nodes = [...mark, h('span', { class: OPTION_LABEL }, label)];
        if (option.hint) {
            nodes.push(
                h(
                    'span',
                    {
                        id: `${rowId(index)}-hint`,
                        'data-slot': 'search-select-hint',
                        class: OPTION_HINT,
                    },
                    option.hint,
                ),
            );
            if (option.hintLabel !== undefined) {
                nodes.push(
                    h(
                        'span',
                        { id: `${rowId(index)}-hint-label`, class: 'sr-only' },
                        option.hintLabel,
                    ),
                );
            }
        }
        return nodes;
    }
    if (mark.length > 0) {
        return [...mark, h('span', { class: OPTION_LABEL }, textNodes(option))];
    }
    return textNodes(option);
};
RowBody.props = ['option', 'index', 'mark'];

/**
 * The chosen option's mark in the closed trigger, where the text starts, in the field's adornment
 * ink, or nothing. The trigger's optional parts are drawn by render functions, so a trigger given
 * none of them draws no comment node for each: it is the markup it drew before they arrived.
 */
const TriggerMark: FunctionalComponent = () => {
    const option = chosenOption.value;
    return option === undefined ? [] : markNodes(option, 'trigger', markOf(option, 'trigger'));
};

/**
 * What follows the label in the closed trigger: the chosen option's hint, then the unavailable
 * tag in the badge's gated neutral tone, which never truncates (the value does). Each keeps the
 * clear button's room when it is the last before the chevron.
 */
const TriggerTrail: FunctionalComponent = () => {
    const nodes: VNode[] = [];
    if (triggerHint.value !== undefined) {
        nodes.push(
            h(
                'span',
                {
                    'data-slot': 'search-select-trigger-hint',
                    class: cn(
                        'shrink-0 text-[11px] text-muted-foreground tabular-nums',
                        clearRoom.value && (compact.value ? 'me-5' : 'me-6'),
                    ),
                },
                triggerHint.value,
            ),
        );
    }
    if (unavailable.value) {
        nodes.push(
            h(
                'span',
                {
                    'data-slot': 'search-select-unavailable',
                    class: cn(
                        BADGE_SHAPE,
                        stateToneClasses.neutral,
                        'shrink-0 font-semibold',
                        clearRoom.value && (compact.value ? 'me-5' : 'me-6'),
                    ),
                },
                props.unavailableLabel ?? labels.value.selectUnavailable,
            ),
        );
    }
    return nodes;
};

const showCreate = computed(() => {
    const value = term.value.trim();
    if (!props.creatable) {
        return false;
    }
    if (value === '') {
        return props.createOnEmpty;
    }
    if (!props.hideCreateOnExactMatch) {
        return true;
    }
    const needle = foldSearch(value);
    return !props.options.some((o) => foldSearch(o.label) === needle);
});

/** The action rows, or none. */
const actionList = computed<readonly SearchSelectAction[]>(() => props.actions ?? []);

// The index of the first action row: past the none row, the options and the quick-create row,
// and while loading, when no option row is rendered at all, past the none row alone.
const actionStart = computed(
    () => lead.value + (props.loading ? 0 : drawn.value.length + (showCreate.value ? 1 : 0)),
);

// Row count spans the options, the optional quick-create row and the action rows, so keyboard
// navigation can land on any of them.
// While loading, no option row is rendered at all, so none can be counted or pointed at.
const rowCount = computed(() => actionStart.value + actionList.value.length);
const createIndex = computed(() => (showCreate.value ? lead.value + drawn.value.length : -1));

/**
 * The "No matches" line: not drawn under the none row or above the actions when nothing is listed
 * and nothing typed.
 */
const showEmpty = computed(
    () =>
        filtered.value.length === 0 &&
        !showCreate.value &&
        !((actionList.value.length > 0 || lead.value > 0) && term.value.trim() === ''),
);

/** The line under the list that says more match: only below options, never while loading. */
const showMore = computed(() => !!props.moreText && !props.loading && drawn.value.length > 0);

/**
 * The rule above the actions, drawn only when something stands above it; under the more line their
 * own list's edge is the rule.
 */
const showActionRule = computed(
    () =>
        actionList.value.length > 0 &&
        !showMore.value &&
        (props.loading ||
            lead.value > 0 ||
            drawn.value.length > 0 ||
            showCreate.value ||
            showEmpty.value),
);

function rowId(index: number): string {
    return `${listId}-row-${index}`;
}
const activeDescendant = computed(() =>
    open.value && activeIndex.value >= 0 && activeIndex.value < rowCount.value
        ? rowId(activeIndex.value)
        : undefined,
);

/**
 * Emits the term once no key came for `debounce` milliseconds, the value read as the wait starts.
 * A timer of its own rather than the utility library's, which runs a wait of 0 inside the key's
 * event, where `SearchField` searches in the next task.
 */
let searchTimer: ReturnType<typeof setTimeout> | undefined;
function emitSearch(value: string): void {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => emit('search', value), props.debounce);
}
onBeforeUnmount(() => clearTimeout(searchTimer));

/**
 * The panel is `fixed` and positioned against the viewport rather than sitting beside the
 * trigger, so no scrolling ancestor can clip it: inside a dialog, an absolutely positioned
 * panel is cut off at the dialog body's edge. It stays in the root's subtree, though, so a
 * `transform` above it (a dialog centred with a translate) makes that ancestor the containing
 * block instead of the viewport; `position` measures where the panel landed and corrects for it.
 */
const panelEl = ref<HTMLElement | null>(null);
const placed = ref({ left: 0, top: 0, width: 0 });

const panelStyle = computed<CSSProperties>(() => ({
    left: `${placed.value.left}px`,
    top: `${placed.value.top}px`,
    width: `${placed.value.width}px`,
}));

/** The gap between the trigger and the panel. */
const GAP = 4;

function position(): void {
    const box = root.value;
    if (box === null) {
        return;
    }

    const rect = box.getBoundingClientRect();
    const panel = panelEl.value;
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
        shiftX = placed.value.left - landed.left;
        shiftY = placed.value.top - landed.top;
    }

    placed.value = {
        left: wantLeft + shiftX,
        top: wantTop + shiftY,
        width: rect.width,
    };
}

// Capture, so a scroll inside a dialog body moves the panel too, not just a scroll of the page.
const TRACK = { capture: true, passive: true } as const;

function track(): void {
    window.addEventListener('scroll', position, TRACK);
    window.addEventListener('resize', position);
}

function untrack(): void {
    window.removeEventListener('scroll', position, TRACK);
    window.removeEventListener('resize', position);
}

/**
 * Opens the list. `seed` is a key typed on the closed trigger: it becomes the term, which then
 * reads as typed (no highlight, and a debounced `search` under `serverFilter` in place of
 * `searchOnOpen`'s `''`, whose answer could otherwise overtake the term's).
 */
function openMenu(seed = ''): void {
    if (props.disabled) {
        return;
    }
    if (!open.value) emit('update:open', true);
    open.value = true;
    term.value = seed;
    // Open over a value and the highlight starts on it, so the keyboard and the screen reader
    // begin where the choice is: on its option, or on the none row for `null`. A kept value no
    // option holds highlights nothing. A seeded term highlights nothing, as typing does.
    const at = drawOrder(props.options).findIndex((o) => o.value === props.modelValue);
    if (seed !== '') {
        activeIndex.value = -1;
    } else if (at >= 0) {
        activeIndex.value = at + lead.value;
    } else {
        activeIndex.value = props.modelValue === null && lead.value > 0 ? 0 : -1;
    }
    parked = NOTHING_PARKED;
    if (props.serverFilter && seed !== '') {
        emitSearch(seed);
    } else if (props.serverFilter && props.searchOnOpen) {
        emit('search', '');
    }
    position();
    track();
    void nextTick(() => {
        // Again after the panel exists: opening can shift the trigger itself,
        // for instance when a dialog stops scrolling.
        position();
        focusSearch();
        scrollActiveIntoView();
    });
}

/** Moves the focus into the search field with the caret after the term. */
function focusSearch(): void {
    const field = searchEl.value;
    if (field === null) return;
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
}

/**
 * Focus a pointer press puts back, asking for no focus ring. `focusVisible` is newer than the DOM
 * types the repository builds against, so the option is typed here.
 */
const NO_RING: FocusOptions & { focusVisible?: boolean } = { focusVisible: false };

/**
 * Closes the list. `restoreFocus` is for closes the keyboard or a click inside the list made;
 * `byPointer` says a pointer press made it, and the focus it puts back on the trigger then asks
 * for no focus ring (a browser that ignores `focusVisible` draws what it drew before).
 */
function closeMenu(restoreFocus = false, byPointer = false): void {
    // A search still waiting is for a term that is gone: sent after a quick reopen it would
    // overtake `searchOnOpen`'s `''` and fill the list with the old term's answer.
    clearTimeout(searchTimer);
    if (open.value) emit('update:open', false);
    open.value = false;
    term.value = '';
    activeIndex.value = -1;
    parked = NOTHING_PARKED;
    untrack();
    if (restoreFocus) {
        triggerEl.value?.focus(byPointer ? NO_RING : undefined);
    }
}

onBeforeUnmount(untrack);

/** A click a pointer made: a keyboard's, or a script's, has no press count. */
function pointed(event?: MouseEvent): boolean {
    return (event?.detail ?? 0) > 0;
}

function toggle(event?: MouseEvent): void {
    if (open.value) {
        closeMenu(true, pointed(event));
    } else {
        openMenu();
    }
}

function onInput(event: Event): void {
    term.value = (event.target as HTMLInputElement).value;
    activeIndex.value = -1;
    parked = NOTHING_PARKED;
    if (props.serverFilter) {
        emitSearch(term.value);
    }
}

function pick(option: SearchSelectOption, event?: MouseEvent): void {
    if (option.disabled) {
        return;
    }
    emit('update:modelValue', option.value);
    closeMenu(true, pointed(event));
}

/** The none row chooses `null`, as an option chooses its value. */
function pickNone(event?: MouseEvent): void {
    emit('update:modelValue', null);
    closeMenu(true, pointed(event));
}

/**
 * The none row, drawn by a render function so a list without it draws no comment node for it: it
 * is the markup it drew before the row arrived. It takes the option row's own strings and inks.
 */
const NoneRow: FunctionalComponent = () => {
    if (lead.value === 0) {
        return [];
    }
    const chosen = props.modelValue === null;
    return [
        h(
            'li',
            {
                id: rowId(0),
                'data-slot': 'search-select-none',
                'data-testid': 'search-select-none',
                'data-active': activeIndex.value === 0 ? '' : undefined,
                role: 'option',
                'aria-selected': chosen ? 'true' : 'false',
                class: cn(
                    OPTION_ROW,
                    chosen && OPTION_ROW_CHOSEN,
                    activeIndex.value === 0 && OPTION_ROW_ACTIVE,
                ),
                onClick: (event: MouseEvent) => pickNone(event),
                onMousemove: () => {
                    activeIndex.value = 0;
                },
            },
            noneText.value,
        ),
    ];
};

function create(event?: MouseEvent): void {
    emit('create', term.value.trim());
    closeMenu(true, pointed(event));
}

/**
 * An action closes the list first, so its `onSelect` may open a dialog over a settled page. It
 * is given the term typed, trimmed, read before closing the list empties it.
 */
function act(action: SearchSelectAction, event?: MouseEvent): void {
    const typed = term.value.trim();
    closeMenu(true, pointed(event));
    action.onSelect(typed);
}

/**
 * The rule and the action rows, drawn by a render function so a list given no actions draws no
 * comment node for them: it is the markup it drew before they arrived. The inks and their
 * figures are in `optionRowClasses.ts`.
 */
const ActionRows: FunctionalComponent = () => {
    const list = actionList.value;
    if (list.length === 0) {
        return [];
    }
    const nodes: VNode[] = [];
    if (showActionRule.value) {
        nodes.push(
            h('li', {
                role: 'presentation',
                'aria-hidden': 'true',
                'data-slot': 'search-select-action-rule',
                class: OPTION_ACTION_RULE,
            }),
        );
    }
    list.forEach((action, place) => {
        const index = actionStart.value + place;
        nodes.push(
            h(
                'li',
                {
                    key: action.id,
                    id: rowId(index),
                    'data-slot': 'search-select-action',
                    'data-action-id': action.id,
                    'data-active': index === activeIndex.value ? '' : undefined,
                    role: 'option',
                    'aria-selected': 'false',
                    class: cn(OPTION_ACTION, index === activeIndex.value && OPTION_ROW_ACTIVE),
                    onClick: (event: MouseEvent) => act(action, event),
                    onMousemove: () => {
                        activeIndex.value = index;
                    },
                },
                [
                    action.icon
                        ? h(action.icon, { 'aria-hidden': 'true', class: OPTION_ACTION_GLYPH })
                        : null,
                    action.label,
                ],
            ),
        );
    });
    return nodes;
};

/** The one slot of `ListBox`. */
const LIST_ROWS = 'default';

/**
 * The list in the panel: `rows` in the one scrolling list, the actions after them. While the more
 * line is shown the listbox is a box around it instead, with the options and the actions each in a
 * list of their own that has no role, so the listbox still owns every row. Drawn by a render
 * function, so a list without `moreText` is the markup it was before the line arrived.
 */
const ListBox: FunctionalComponent = (_, { slots: rows }) => {
    const box = { id: listId, role: 'listbox', tabindex: '-1' };
    const list = !showMore.value
        ? h('ul', { ...box, key: 'list', class: OPTION_LIST }, [rows.default?.(), h(ActionRows)])
        : h('div', { ...box, key: 'box' }, [
              h('ul', { role: 'presentation', tabindex: '-1', class: OPTION_LIST }, [
                  rows.default?.(),
              ]),
              h(
                  'div',
                  { 'data-slot': 'search-select-more', 'aria-hidden': 'true', class: OPTION_MORE },
                  props.moreText,
              ),
              ...(actionList.value.length > 0
                  ? [
                        h(
                            'ul',
                            {
                                role: 'presentation',
                                tabindex: '-1',
                                'data-slot': 'search-select-actions',
                                class: cn(OPTION_LIST, OPTION_ACTIONS_BELOW),
                            },
                            [h(ActionRows)],
                        ),
                    ]
                  : []),
          ]);
    if (!props.moreText) {
        return list;
    }
    return [
        list,
        h(
            'span',
            { key: 'live', role: 'status', 'aria-live': 'polite', class: 'sr-only' },
            announcement.value,
        ),
    ];
};

/** How long the options have to rest before the more line is said. */
const MORE_SAID_AFTER = 500;

/** What the live region says; empty until the options have rested, so it is a change. */
const announcement = ref('');
let saying: ReturnType<typeof setTimeout> | undefined;

/** The words to say for the options listed, and which options those are: one answer, one value. */
const moreAnswer = computed(() => {
    if (!open.value || !showMore.value) return null;
    const count = formatLabel(labels.value.resultWindowCount, { count: drawn.value.length });
    return JSON.stringify([`${count}. ${props.moreText}`, drawn.value.map((o) => o.value)]);
});

watch(moreAnswer, (answer) => {
    clearTimeout(saying);
    announcement.value = '';
    if (answer === null) return;
    saying = setTimeout(() => {
        announcement.value = (JSON.parse(answer) as [string, unknown])[0];
    }, MORE_SAID_AFTER);
});
onBeforeUnmount(() => clearTimeout(saying));

// The line makes the panel taller and redraws the list, so the panel is placed again and the
// highlighted row brought back into view.
watch(showMore, () => {
    if (!open.value) return;
    void nextTick(() => {
        position();
        scrollActiveIntoView();
    });
});

function clear(): void {
    emit('update:modelValue', null);
    // The button disappears with the value; keep the keyboard where it was.
    triggerEl.value?.focus();
}

function isSkipped(index: number): boolean {
    if (index >= actionStart.value || index < lead.value) {
        return false;
    }
    return index !== createIndex.value && drawn.value[index - lead.value]?.disabled === true;
}

function scrollActiveIntoView(): void {
    if (activeIndex.value < 0) {
        return;
    }
    document.getElementById(rowId(activeIndex.value))?.scrollIntoView?.({ block: 'nearest' });
}

/**
 * The first row at or past `from` in the direction of `delta` that is not disabled, or -1
 * when the list ends first. `delta` is always one step, so the bounds check terminates it.
 */
function nextIndex(from: number, delta: 1 | -1): number {
    const count = rowCount.value;
    let next = from;
    for (;;) {
        next += delta;
        if (next < 0 || next > count - 1) {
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
    activeIndex.value = index;
    void nextTick(scrollActiveIntoView);
}

/**
 * Moves the highlight by `delta`, passing over disabled options and **stopping** at either
 * end rather than wrapping. The clamp is deliberate: CLAUDE.md's control-state recipe says a
 * listbox-shaped control clamps, `Combobox` clamps, and a user moves between the two
 * interchangeably.
 */
function move(delta: 1 | -1): void {
    highlight(nextIndex(activeIndex.value, delta));
}

function jump(to: 'first' | 'last'): void {
    // Start one step outside the end, so the first stop is the end itself.
    highlight(to === 'first' ? nextIndex(-1, 1) : nextIndex(rowCount.value, -1));
}

/**
 * Enter acts on the **active** row and on nothing else, so on a list narrowed to one entry it
 * does nothing until ArrowDown highlights it. That is the ARIA combobox pattern rather than an
 * oversight: a list with no highlight has no selection to confirm, and autoselecting the sole
 * match would commit a value the user has not looked at. `Combobox` agrees, and a user moves
 * between the two. The cost is one ArrowDown.
 */
function confirmActive(): void {
    if (activeIndex.value < 0 || activeIndex.value >= rowCount.value) {
        return;
    }
    if (activeIndex.value >= actionStart.value) {
        const action = actionList.value[activeIndex.value - actionStart.value];
        if (action) {
            act(action);
        }
        return;
    }
    if (activeIndex.value === createIndex.value) {
        create();
        return;
    }
    if (activeIndex.value < lead.value) {
        pickNone();
        return;
    }
    const option = drawn.value[activeIndex.value - lead.value];
    if (option) {
        pick(option);
    }
}

function onSearchKeydown(event: KeyboardEvent): void {
    if (composingKey(event)) {
        // An Escape that cancels a composition is the input method's: it closes no layer.
        if (event.key === 'Escape') takeListEscape(event);
        return;
    }
    switch (event.key) {
        case 'ArrowDown':
            event.preventDefault();
            move(1);
            break;
        case 'ArrowUp':
            event.preventDefault();
            // Entering the list from no highlight at all is not an end, so this one case
            // reaches across: ArrowUp opens at the last row, the way `Combobox` does.
            if (activeIndex.value < 0) {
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
            // until the key is up (`lib/escapeHold.ts`), so holding Escape closes this one layer.
            if (takeListEscape(event)) closeMenu(true);
            break;
        case 'Tab':
            // Focus goes back to the trigger first and the browser's own Tab then moves on from
            // there (Shift+Tab backwards), instead of from a field that is about to be removed.
            closeMenu(true);
            break;
    }
}

/**
 * An Escape anywhere else in the root while the list is open (the trigger after Clear, the clear
 * button) closes the list and nothing else, as the search field's own Escape does.
 */
function onRootKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !open.value) return;
    if (takeListEscape(event)) closeMenu(true);
}

/**
 * The character a key types on the trigger, or `null`: for a key that types none (Tab, Escape,
 * Enter, a dead key), for Space, which presses the button, for Ctrl or Meta held, for Alt with a
 * plain letter or digit, unless AltGr is down, for a held key's repeats and for a key an input
 * method is composing.
 */
function typedKey(event: KeyboardEvent): string | null {
    if (event.repeat || composingKey(event)) return null;
    if (event.key === ' ' || [...event.key].length !== 1) return null;
    if (event.metaKey) return null;
    const altGr = event.getModifierState?.('AltGraph') === true;
    if (event.ctrlKey && !altGr) return null;
    if (event.altKey && !altGr && /^[a-z0-9]$/i.test(event.key)) return null;
    return event.key;
}

function onTriggerKeydown(event: KeyboardEvent): void {
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !open.value && !event.repeat) {
        event.preventDefault();
        openMenu();
        return;
    }
    // Type-ahead. The consumer's listener ran first, and its `preventDefault()` keeps the list
    // shut. The key's default is prevented, because the focus moves into the search field before
    // the browser types the character, which would then be typed twice.
    const typed = typedKey(event);
    if (typed === null || event.defaultPrevented || props.disabled || props.loading) return;
    event.preventDefault();
    if (!open.value) {
        openMenu(typed);
        return;
    }
    // Open, with the focus back on the trigger (after Clear, or a key faster than the focus).
    term.value += typed;
    activeIndex.value = -1;
    parked = NOTHING_PARKED;
    if (props.serverFilter) emitSearch(term.value);
    void nextTick(focusSearch);
}

/** The last row that can be highlighted, or -1 when there is none. */
function lastRow(): number {
    return nextIndex(rowCount.value, -1);
}

// Keep the highlight on the same entry when new results arrive, and drop it if it is gone.
watch(
    [drawn, actionStart, () => actionList.value.length, lead],
    ([next, start, , at], [previous, previousStart, previousActions, previousAt]) => {
        // The none row sits before everything else, so a highlight on it stays while it is drawn.
        // A highlight the user put there wins over one loading parked, which is dropped.
        if (activeIndex.value >= 0 && activeIndex.value < previousAt) {
            if (at === 0) activeIndex.value = -1;
            parked = NOTHING_PARKED;
            return;
        }
        // An action row sits past everything else, so its index moves with the list and with the
        // loading line: it keeps its place among the actions. Actions that shrank under it leave
        // it on the last row that is still there.
        if (previousActions > 0 && activeIndex.value >= previousStart) {
            const offset = activeIndex.value - previousStart;
            activeIndex.value = offset < actionList.value.length ? start + offset : lastRow();
            parked = NOTHING_PARKED;
            return;
        }
        if (next === previous) {
            // An option's highlight keeps its option when the none row came or went before it.
            if (activeIndex.value >= 0) activeIndex.value += at - previousAt;
            // Only the actions moved (the loading line came or went): an option's highlight would
            // now name an action while loading, so it is dropped and its value kept.
            if (actionList.value.length > 0 && activeIndex.value >= start) {
                const option = previous[activeIndex.value - at];
                if (option) parked = option.value;
                activeIndex.value = -1;
            }
            restoreParked(next);
            return;
        }
        // The create row sits one past the last option, so its index moves with the list. Left
        // alone, a highlight on it became a highlight on whichever option took that index — under
        // `serverFilter` with `creatable`, a late result list could leave the keyboard on a real
        // option the user never highlighted, and Enter would choose it instead of creating.
        const was = activeIndex.value - previousAt;
        if (activeIndex.value >= 0 && was === previous.length) {
            activeIndex.value = showCreate.value ? at + next.length : -1;
        } else if (activeIndex.value >= 0 && was < previous.length) {
            const kept = previous[was]?.value;
            const found = next.findIndex((o) => o.value === kept);
            activeIndex.value = found < 0 ? -1 : found + at;
        }
        if (actionList.value.length > 0 && activeIndex.value >= start) {
            activeIndex.value = -1;
        }
        restoreParked(next);
    },
);

/** Once loading ends, puts a parked highlight back on its option, if nothing took its place. */
function restoreParked(next: readonly SearchSelectOption[]): void {
    if (props.loading || parked === NOTHING_PARKED) return;
    const value = parked;
    parked = NOTHING_PARKED;
    if (activeIndex.value < 0) {
        const found = next.findIndex((o) => o.value === value);
        activeIndex.value = found < 0 ? -1 : found + lead.value;
    }
}

watch(
    () => props.modelValue,
    () => {
        // A programmatic reset (e.g. form clear) should not leave a stale term.
        if (!open.value) {
            term.value = '';
        }
    },
);

onClickOutside(root, () => closeMenu());

/**
 * While the list is open a press in the control never moves the focus, except into the search
 * field, where it places the caret. Left alone, a press on the panel's chrome (the search row
 * around the field, the edge) sends the focus to the nearest focusable ancestor, a dialog say, and
 * the next Escape closes it; and where a pressed button takes no focus (Safari, Firefox on macOS)
 * a press on the trigger would close the list on the focus-out and its click open it again.
 */
function onRootMousedown(event: MouseEvent): void {
    if (open.value && event.target !== searchEl.value) event.preventDefault();
}

/**
 * Focus that leaves the root closes the list, and stays where it went. With no next target (a
 * script's `blur()`, the window losing focus) the focus is read once the move has settled: the
 * window's own blur leaves it on the search field, and the list stays open for its return.
 */
function onRootFocusout(event: FocusEvent): void {
    if (!open.value) return;
    const box = root.value;
    if (box === null) return;
    const next = event.relatedTarget;
    if (next instanceof Node) {
        if (!box.contains(next)) closeMenu();
        return;
    }
    queueMicrotask(() => {
        if (!open.value) return;
        const active = (box.getRootNode() as Document | ShadowRoot).activeElement;
        if (active === null || !box.contains(active)) closeMenu();
    });
}
</script>

<template>
    <div
        ref="root"
        data-slot="search-select"
        :class="cn('relative w-full', props.class)"
        @keydown="onRootKeydown"
        @focusout="onRootFocusout"
        @mousedown="onRootMousedown"
    >
        <!-- The trigger is a DIRECT child of the slot element, and has to stay one: the
             compact and dense height rules in `packages/tokens/src/density.css` select
             `[data-slot='search-select'] > button`, which is the shape five other slots
             already satisfy. A wrapper around it breaks all four rules with no error and no
             failing test. The root carries `relative`, so the absolutely positioned clear
             button has its containing block here.

             `aria-controls` is gated on the open state because the `<ul>` it names is
             `v-if`-gated: pointed at an absent id it is a dangling IDREF, which is invalid
             ARIA. The search field's own `aria-controls` needs no gate — that field only
             exists while the list does. -->
        <button
            :id="props.id"
            ref="triggerEl"
            type="button"
            data-testid="search-select-trigger"
            role="combobox"
            aria-haspopup="listbox"
            :aria-expanded="open"
            :aria-controls="open ? listId : undefined"
            :disabled="props.disabled"
            :data-size="compact ? 'sm' : undefined"
            v-bind="triggerAttrs()"
            :class="
                cn(
                    'flex h-8 w-full items-center gap-1.5 rounded-lg border border-muted-foreground bg-transparent px-2.5 py-1 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30 dark:aria-invalid:ring-destructive/40 dark:aria-invalid:focus-visible:ring-ring',
                    // `SelectTrigger`'s `sm`: 28px and the 10px corner cap; a caller's glyph
                    // with no size of its own drops to 14px, as `Button`'s `sm` draws it, and so
                    // does a mark's glyph, a package icon's `size-4` included.
                    compact &&
                        'h-7 gap-1 rounded-[min(var(--radius-md),10px)] px-2 py-0.5 [&_svg:not([class*=size-])]:size-3.5 [&_[data-slot=search-select-mark]_svg]:size-3.5',
                )
            "
            @click="toggle"
            @keydown="onTriggerKeydown"
        >
            <TriggerMark />
            <span
                :class="
                    cn(
                        'min-w-0 flex-1 truncate text-left',
                        !shownLabel && 'text-muted-foreground',
                        unavailable && 'italic',
                        clearRoom && !trailing && (compact ? 'pr-5' : 'pr-6'),
                    )
                "
            >
                {{ shownLabel || placeholderText }}
            </span>
            <TriggerTrail />
            <span class="shrink-0 text-muted-foreground">
                <slot name="chevron-icon">
                    <ChevronDownIcon :class="compact ? 'size-3.5' : undefined" />
                </slot>
            </span>
        </button>
        <button
            v-if="props.clearable && props.modelValue !== null && !props.disabled"
            type="button"
            data-slot="search-select-clear"
            :aria-label="labels.clearSelection"
            :class="
                cn(
                    'absolute top-1/2 right-8 -translate-y-1/2 rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                    // The 14px chevron plus the 8px padding: the button stays over the end.
                    compact && 'right-[26px] [&_svg:not([class*=size-])]:size-3.5',
                )
            "
            @click="clear"
        >
            <slot name="clear-icon">
                <XIcon :class="compact ? 'size-3.5' : undefined" />
            </slot>
        </button>

        <div
            v-if="open"
            ref="panelEl"
            data-testid="search-select-panel"
            :style="panelStyle"
            :class="OPTION_PANEL"
        >
            <div class="flex items-center gap-2 border-b border-border px-2.5 py-2">
                <span class="shrink-0 text-muted-foreground">
                    <slot name="search-icon">
                        <SearchIcon />
                    </slot>
                </span>
                <input
                    ref="searchEl"
                    data-testid="search-select-search"
                    type="text"
                    autocomplete="off"
                    aria-autocomplete="list"
                    :aria-label="searchText"
                    :aria-controls="listId"
                    :aria-activedescendant="activeDescendant"
                    :value="term"
                    :placeholder="searchText"
                    class="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                    @input="onInput"
                    @keydown="onSearchKeydown"
                />
            </div>
            <!-- The list never takes focus: the root holds mousedown so a click cannot move it,
                 and tabindex -1 keeps a scrolling list from being a tab stop in Chrome. -->
            <!-- A dynamic slot name, so the rows are drawn again whenever this component is: a
                 stable slot would keep the marks of an `option-mark` a render function replaced. -->
            <ListBox>
                <template #[LIST_ROWS]>
                    <NoneRow />
                    <li v-if="props.loading" :class="OPTION_LOADING">
                        {{ labels.loadingResults }}
                    </li>
                    <template v-else>
                        <!-- A row's parts are drawn by a render function, so it draws no comment node
                         for each part it does not have. The inks and their figures are in
                         `optionRowClasses.ts`. -->
                        <!-- One row, drawn from two places: inside a group and in the unheaded run. It is
                         defined here, where it is used, so the root stays one element. -->
                        <DefineRow v-slot="{ option, index, mark }">
                            <li
                                :id="rowId(index)"
                                :data-testid="`search-select-option-${option.value}`"
                                :data-active="index === activeIndex ? '' : undefined"
                                role="option"
                                :aria-selected="option.value === props.modelValue"
                                :aria-disabled="option.disabled ? true : undefined"
                                :aria-label="rowName(option)"
                                :aria-describedby="describedBy(option, index)"
                                :style="indentStyle(option)"
                                :class="
                                    cn(
                                        OPTION_ROW,
                                        followsState(option, mark) && OPTION_ROW_PARTS,
                                        option.hint && OPTION_ROW_HINTED,
                                        mark !== null && OPTION_ROW_MARKED,
                                        option.value === props.modelValue && OPTION_ROW_CHOSEN,
                                        option.disabled && OPTION_ROW_DISABLED,
                                        index === activeIndex && OPTION_ROW_ACTIVE,
                                    )
                                "
                                @click="pick(option, $event)"
                                @mousemove="!option.disabled && (activeIndex = index)"
                            >
                                <RowBody :option="option" :index="index" :mark="mark" />
                            </li>
                        </DefineRow>
                        <template v-for="section in sections" :key="section.key">
                            <li
                                v-if="section.heading !== undefined"
                                role="group"
                                data-slot="search-select-group"
                                :aria-labelledby="section.headingId"
                            >
                                <div
                                    :id="section.headingId"
                                    data-slot="search-select-group-heading"
                                    :class="OPTION_GROUP"
                                >
                                    {{ section.heading }}
                                </div>
                                <ul role="none">
                                    <ReuseRow
                                        v-for="row in section.rows"
                                        :key="row.option.value"
                                        :option="row.option"
                                        :index="row.index"
                                        :mark="markOf(row.option, 'row')"
                                    />
                                </ul>
                            </li>
                            <template v-else>
                                <ReuseRow
                                    v-for="row in section.rows"
                                    :key="row.option.value"
                                    :option="row.option"
                                    :index="row.index"
                                    :mark="markOf(row.option, 'row')"
                                />
                            </template>
                        </template>
                        <li v-if="showEmpty" :class="OPTION_EMPTY">
                            {{ emptyMessage }}
                        </li>
                        <li
                            v-if="showCreate"
                            :id="rowId(createIndex)"
                            data-testid="search-select-create"
                            :data-active="createIndex === activeIndex ? '' : undefined"
                            role="option"
                            aria-selected="false"
                            :class="
                                cn(
                                    // The figures and the recipe deviation are in `optionRowClasses.ts`.
                                    OPTION_CREATE,
                                    createIndex === activeIndex && OPTION_CREATE_ACTIVE,
                                )
                            "
                            @click="create($event)"
                            @mousemove="activeIndex = createIndex"
                        >
                            <!-- Text, not an icon, so it has no slot; hidden so it is not read as part of the name. -->
                            <span aria-hidden="true" class="font-bold">＋</span>
                            <span>{{ createText }}</span>
                        </li>
                    </template>
                </template>
            </ListBox>
        </div>
    </div>
</template>
