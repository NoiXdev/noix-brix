<script setup lang="ts">
import {
    formatLabel,
    ICON_PICKER_LABELS,
    ICONS,
    resolveGroupOrder,
    searchIcons,
    customIconSymbol,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { IconEntry, IconGroup, IconPickerLabels } from '@noix-dev/brix-core';
import { computed, nextTick, ref, useAttrs, useId, useTemplateRef, watch, watchEffect } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { ChevronDownIcon, SearchIcon, XIcon } from '../icon';
import {
    injectFormField,
    provideNoFormField,
    withoutFieldWiring,
} from '../form-field/formFieldContext';
import { Label } from '../label';
import { PopoverPanel } from '../popover-panel';
import type { PlainButtonPassThrough } from '../../lib/passThrough';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * A symbol field: the chosen symbol in the field, and a panel with a search field above the
 * symbols, which are laid out in GROUPS, each under its own heading, with an entry for no
 * symbol at the bottom. The model is the symbol itself, and `''` for none. It is stored as the
 * character because every consumer can then render it as text, without an icon font, and the
 * catalogue can grow or shrink without a migration.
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
 * exactly two tab stops, the search field and the entry for no symbol, and the engine's focus
 * loop takes Tab from the second back to the first, and Shift+Tab the other way, so Tab does not
 * leave the panel. The options are not buttons for the same reason: a mouse press on one is kept
 * off the focus, so the search field never loses it.
 *
 * KEYBOARD. Left and Right move one symbol, Up and Down move six, Enter picks the active one,
 * and moving picks nothing. THE VERTICAL MOVE IS EXACT INSIDE A GROUP AND APPROXIMATE ACROSS A
 * BOUNDARY, and that was a trade taken knowingly. Every group is its own grid, and a group's
 * length is rarely a multiple of six, so each boundary shifts the columns: "six along the flat
 * list" is exactly one row inside a group and only about one row where the cursor crosses into
 * the next. One global grid would make Up and Down exact everywhere, at the price of the
 * headings, and the headings are what make the symbols browsable at all. Left and Right are
 * exact everywhere, because the flat list the keyboard walks is derived from what is rendered.
 *
 * A SYMBOL THE CATALOGUE DOES NOT HOLD (stored by an older version, or by a consumer's own
 * data) is shown as chosen, in a group of its own at the top headed "Currently chosen", marked
 * selected, and "No symbol" clears it. That group is shown while the query is empty, and the
 * chosen symbol is taken out of the group it would otherwise sit in; while a query is typed the
 * group is not shown and the chosen symbol is marked where it is found.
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
 *   <IconPicker v-bind="remapIconGroups({ places: 'locations' })"
 *       :group-names="{ locations: 'Locations' }" />
 *
 * The heading `groupNames` gives is also what the search matches as the group's name.
 *
 * UMLAUTS AND THEIR DIGRAPHS. `foldDigraphs` adds a second spelling to every term and key (`ä`,
 * `ö`, `ü` written `ae`, `oe`, `ue`), so `fahrraeder` finds a symbol searched as `fahrräder`. It
 * only adds matches. It is off by default, which keeps today's results exactly.
 *
 * THE SEARCH FIELD KEEPS ITS CARET. Left and Right walk the grid only when the caret is collapsed
 * at the matching end of the text (at the start for Left, at the end for Right), and any chord
 * (Shift, Ctrl, Alt, Meta) is left to the field, so a mistyped query can be stepped back through
 * and a word can be selected. Up and Down walk the grid from anywhere. The result is
 * asymmetric once a query is typed, on purpose: Right walks the grid from the end of the text,
 * while Left moves the caret back until it reaches the start and only then walks the grid, and
 * Home and End are the field's own.
 *
 * THE GLYPHS are slots (ADR 0013): `chevron-icon` (the field's), `search-icon` and `clear-icon`
 * (the "No symbol" entry). The active cell's ring is drawn whenever a cell is active and is not
 * gated on `focus-visible`: focus lands on the search field from a programmatic `.focus()`, which
 * sets no `:focus-visible` (CLAUDE.md, "Measuring this system in a browser"), and the colour
 * picker agrees.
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
 * Attributes (`id`, `name`, `data-testid`, `aria-*`) land on the trigger, except that an
 * `aria-label` passed that way does NOT win: the composed name is what the panel inherits, so a
 * consumer who wants another name changes `label` or `labels.iconPickerChoose`. `class` and `style` on
 * the outer element. The outer element, its label and the field box carry the `form-field`,
 * `label` and `input` slots, so a page's density settings reach this field as they reach every
 * other.
 *
 * @slot chevron-icon - - The field's arrow, in place of the package's chevron.
 * @slot search-icon - - The glyph in the search field, in place of the magnifier.
 * @slot clear-icon - - The glyph on the "No symbol" entry, in place of the cross.
 */
defineOptions({ inheritAttrs: false });

/**
 * Whether the search folds umlauts to their digraphs when `foldDigraphs` is not given. One
 * constant, so the default is changed in one place.
 */
const FOLD_DIGRAPHS_BY_DEFAULT = false;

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

const props = withDefaults(
    defineProps<
        {
            /** The symbol itself; `''` for none. */
            modelValue?: string;
            /**
             * The visible label. It also names the trigger, so two pickers on one form can be told
             * apart.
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
             * Offers a search text that is one emoji as a symbol of its own ("Use 🦄"), so the user
             * can choose a symbol the set does not hold. An emoji the set holds is shown as its own
             * cell rather than offered again. `false` by default.
             */
            allowCustom?: boolean;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<PlainButtonPassThrough, 'disabled' | 'type'>
    >(),
    {
        modelValue: '',
        label: undefined,
        required: false,
        disabled: false,
        error: undefined,
        hint: undefined,
        labels: undefined,
        searchNames: undefined,
        icons: undefined,
        groupOrder: undefined,
        groupNames: undefined,
        foldDigraphs: undefined,
        allowCustom: false,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** The chosen symbol, or `''` when no symbol is chosen. */
    (e: 'update:modelValue', value: string): void;
}>();

const attrs = useAttrs();
/** The surrounding `FormField`, read once and hidden from everything inside the picker. */
const field = injectFormField();
provideNoFormField();
const fieldWiring = computed(() => field?.value ?? null);
/**
 * Inside a field its label, required and disabled hold; the picker's own label and required do
 * not.
 */
const label = computed(() => (fieldWiring.value ? fieldWiring.value.label : props.label));
const required = computed(() => (fieldWiring.value ? fieldWiring.value.required : props.required));
const disabled = computed(() => props.disabled || Boolean(fieldWiring.value?.disabled));

let warnedInField = false;
watchEffect(() => {
    if (warnedInField || !fieldWiring.value || process.env.NODE_ENV === 'production') return;
    if (!props.label && !props.hint && !props.error && !props.required) return;
    warnedInField = true;
    console.warn(
        'Warning: an `IconPicker` inside a `FormField` was given its own `label`, ' +
            '`hint`, `error` or `required`.\n\nThe field draws those; the picker ignores ' +
            'its own. Give them to the field.',
    );
});
const contract = useFamilyLabels(ICON_PICKER_LABELS);

const text = computed(
    () =>
        ({
            ...contract.value,
            // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
            ...Object.fromEntries(
                Object.entries(props.labels ?? {}).filter(([, v]) => v !== undefined),
            ),
        }) as IconPickerLabels,
);

/**
 * The trigger's name is the panel's name (the shell names the panel after it), so on a form
 * with two of these it carries the field as well as the action. It is the trigger's own
 * `aria-label`, not an `aria-labelledby` pointing at the label: see the docblock.
 */
const triggerName = computed(() =>
    label.value ? `${text.value.iconPickerChoose}, ${label.value}` : text.value.iconPickerChoose,
);

/** A symbol without the emoji variation selectors, so `❤` and `❤️` compare equal. */
const bareSymbol = (symbol: string) => symbol.replace(/[\uFE0E\uFE0F]/g, '');

/** Cells in a row. Fixed rather than measured, so a vertical move is arithmetic and not geometry. */
const COLUMNS = 6;

const fallbackId = useId();
// A function for the reason `triggerAttrs` is one: a `computed` over `attrs` goes stale in production, and
// a stale id leaves the label pointing at an element that no longer exists.
function fieldId(): string {
    return fieldWiring.value?.id ?? (attrs.id as string | undefined) ?? fallbackId;
}
const hintId = `${useId()}-hint`;
const errorId = `${useId()}-error`;
const valueId = `${useId()}-value`;
const listId = useId();

/** What is stored, as it is. An empty or blank value is no symbol. */
const stored = computed(() => props.modelValue ?? '');
const isEmpty = computed(() => stored.value.trim() === '');
/** The spoken name of the chosen symbol, where its catalogue entry has one. */
const storedName = computed(
    () =>
        (isEmpty.value
            ? undefined
            : (props.icons ?? ICONS).find((entry) => entry.symbol === stored.value)?.name) ||
        undefined,
);

// --- The panel. ---

const open = ref(false);
const query = ref('');
const active = ref(0);
const list = useTemplateRef<HTMLElement>('list');

const order = computed(() => resolveGroupOrder(props.icons, props.groupOrder));
/**
 * A group's heading: the consumer's `groupNames` entry, else its word in the labels contract, else
 * its identifier.
 */
function headingFor(group: string): string {
    const given =
        props.groupNames && Object.hasOwn(props.groupNames, group)
            ? props.groupNames[group]
            : undefined;
    if (given !== undefined) {
        return given;
    }
    return Object.hasOwn(GROUP_LABEL, group) ? text.value[GROUP_LABEL[group as IconGroup]] : group;
}
const headings = computed(() =>
    Object.fromEntries(order.value.map((group) => [group, headingFor(group)])),
);
/** The one emoji the search text names, with `allowCustom`; `null` otherwise. */
const typed = computed(() =>
    props.allowCustom ? customIconSymbol(query.value, props.icons ?? ICONS) : null,
);
const matches = computed(() => {
    const found = searchIcons(query.value, headings.value, props.searchNames, {
        icons: props.icons,
        groupOrder: props.groupOrder,
        digraphs: props.foldDigraphs ?? FOLD_DIGRAPHS_BY_DEFAULT,
    });
    // A typed emoji the set holds is shown as its own cell: the search does not match a symbol.
    const known = typed.value?.entry;
    return known && !found.includes(known) ? [...found, known] : found;
});

interface Section {
    key: string;
    heading: string;
    cells: { entry: IconEntry; index: number }[];
}

/** Rendered groups: the held symbol first while no query is typed, then each group with matches. */
const sections = computed<Section[]>(() => {
    const held =
        !isEmpty.value && query.value.trim() === ''
            ? (matches.value.find((entry) => entry.symbol === stored.value) ?? {
                  symbol: stored.value,
                  group: 'symbols' as const,
                  keys: [],
              })
            : null;
    const out: { key: string; heading: string; entries: IconEntry[] }[] = [];
    // A typed emoji the set does not hold, offered first, so Enter right after typing picks it.
    const custom = typed.value && !typed.value.entry ? typed.value.symbol : null;
    if (custom) {
        const use = formatLabel(text.value.iconPickerUse, { symbol: custom });
        out.push({
            key: 'custom',
            heading: use,
            entries: [{ symbol: custom, group: 'custom', keys: [], name: use }],
        });
    }
    if (held) {
        out.push({ key: 'held', heading: text.value.iconPickerCurrent, entries: [held] });
    }
    for (const group of order.value) {
        const entries = matches.value.filter(
            (entry) => entry.group === group && entry.symbol !== held?.symbol,
        );
        if (entries.length > 0) {
            // Prefixed, so a consumer's group named `held` cannot take the synthetic group's key.
            out.push({ key: `g:${group}`, heading: headingFor(group), entries });
        }
    }
    let index = 0;
    return out.map((section) => ({
        key: section.key,
        heading: section.heading,
        cells: section.entries.map((entry) => ({ entry, index: index++ })),
    }));
});

/** The list the keyboard walks, in rendered order: derived from the sections, so it cannot drift. */
const flat = computed(() => sections.value.flatMap((section) => section.cells.map((c) => c.entry)));
const optionId = (index: number) => `${listId}-${index}`;
// By the section's place, not its group's name: a group identifier may hold a space, which
// an `aria-labelledby` would read as two ids.
const headingId = (place: number) => `${listId}-group-${place}`;
/**
 * Whether a cell is the stored symbol. The offered cell compares without the variation selectors,
 * because it holds the emoji form of what may be stored in its text form.
 */
function isChosen(section: Section, symbol: string): boolean {
    return section.key === 'custom'
        ? bareSymbol(symbol) === bareSymbol(stored.value)
        : symbol === stored.value;
}

watch(open, (isOpen) => {
    if (!isOpen) {
        return;
    }
    query.value = '';
    active.value = 0;
});

// The first result is where the keyboard lands, so Enter right after typing picks what was
// searched for. With no result there is nothing at the index, and Enter does nothing.
watch(query, () => {
    active.value = 0;
});

function pick(next: string): void {
    // Clearing is judged against what is stored, not against what is shown: a stored value
    // that is blank still differs from `''`, and "No symbol" must replace it.
    if (next !== stored.value) {
        emit('update:modelValue', next);
    }
    open.value = false;
}

async function move(delta: number): Promise<void> {
    const last = flat.value.length - 1;
    if (last < 0) {
        return;
    }
    active.value = Math.min(Math.max(active.value + delta, 0), last);
    await nextTick();
    list.value?.querySelector<HTMLElement>('[data-active]')?.scrollIntoView?.({ block: 'nearest' });
}

function onSearchKeydown(event: KeyboardEvent): void {
    // A chord is the field's own business (select a word, jump to the start, a shortcut).
    if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) {
        return;
    }
    // Left and Right are the field's caret keys: they walk the grid only from where the caret
    // has nowhere left to go, so a mistyped query can still be stepped back through and fixed.
    // Up and Down have no meaning in a one-line field and always walk the grid.
    const input = event.currentTarget as HTMLInputElement;
    const collapsed = input.selectionStart === input.selectionEnd;
    switch (event.key) {
        case 'ArrowRight':
            if (!collapsed || input.selectionStart !== input.value.length) {
                return;
            }
            void move(1);
            break;
        case 'ArrowLeft':
            if (!collapsed || input.selectionStart !== 0) {
                return;
            }
            void move(-1);
            break;
        case 'ArrowDown':
            void move(COLUMNS);
            break;
        case 'ArrowUp':
            void move(-COLUMNS);
            break;
        case 'Enter': {
            const entry = flat.value[active.value];
            if (entry) {
                pick(entry.symbol);
            }
            break;
        }
        default:
            return;
    }
    event.preventDefault();
}

// A plain function, not a `computed`: enumerating `useAttrs()` depends on the values of the
// attributes present when it runs and not on the key set, so a computed would never see a consumer
// add one later. Measured on Vue 3.5.46, identical in the development and the production build.
// Inside a field, what the field supplies is taken out, so a consumer who binds it gets it once.
function triggerAttrs(): Record<string, unknown> {
    return withoutFieldWiring(
        Object.fromEntries(
            Object.entries(attrs).filter(([key]) => key !== 'style' && key !== 'class'),
        ),
        fieldWiring.value,
    );
}
// Also a function, for the same reason: it reads the attributes.
function describedBy(): string | undefined {
    return (
        [
            triggerAttrs()['aria-describedby'],
            valueId,
            fieldWiring.value ? fieldWiring.value.describedBy : null,
            !fieldWiring.value && props.hint ? hintId : null,
            !fieldWiring.value && props.error ? errorId : null,
        ]
            .filter(Boolean)
            .join(' ') || undefined
    );
}

/**
 * Inside a field the box carries `aria-invalid` itself, and a focused invalid box draws the focus
 * ring in place of the error's halo: one variant deeper than the halo's `has-[…]` (and its `dark:`
 * twin), so it wins in either rule order, with the recipe's gap restated beside it, while the
 * halo's destructive border stays.
 */
const FIELD_FOCUS_OVER_HALO =
    'aria-invalid:focus-within:ring-2 aria-invalid:focus-within:ring-ring aria-invalid:focus-within:ring-offset-2 aria-invalid:focus-within:ring-offset-background dark:aria-invalid:focus-within:ring-ring';
</script>

<template>
    <div
        data-slot="form-field"
        :class="cn('grid content-start gap-1.5', props.class)"
        :style="attrs.style as never"
    >
        <Label v-if="!fieldWiring && props.label" :for="fieldId()">
            {{ props.label }}
            <span v-if="props.required" aria-hidden="true" class="text-destructive">*</span>
        </Label>
        <!-- The field box is the `input` slot: it is what a page's density settings size. -->
        <div
            data-slot="input"
            :aria-invalid="fieldWiring?.invalid ? 'true' : undefined"
            :class="
                cn(
                    'border-muted-foreground dark:bg-input/30 relative flex h-9 w-full min-w-0 items-center rounded-lg border bg-transparent transition-colors',
                    'focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2',
                    'has-[button[aria-invalid=true]]:border-destructive has-[button[aria-invalid=true]]:ring-destructive/20 dark:has-[button[aria-invalid=true]]:ring-destructive/40 has-[button[aria-invalid=true]]:ring-3',
                    disabled && 'bg-input/50 dark:bg-input/80 cursor-not-allowed opacity-50',
                    fieldWiring && FIELD_FOCUS_OVER_HALO,
                )
            "
        >
            <PopoverPanel v-model:open="open" :disabled="disabled">
                <template #trigger>
                    <button
                        v-bind="triggerAttrs()"
                        :id="fieldId()"
                        type="button"
                        :aria-label="triggerName"
                        :aria-required="required || undefined"
                        :aria-describedby="describedBy()"
                        :aria-invalid="
                            (fieldWiring ? fieldWiring.invalid : props.error)
                                ? 'true'
                                : (triggerAttrs()['aria-invalid'] as never)
                        "
                        class="flex h-full w-full min-w-0 items-center gap-2 rounded-lg bg-transparent px-2.5 text-left text-base outline-none disabled:pointer-events-none md:text-sm"
                    >
                        <span
                            :id="valueId"
                            :class="
                                cn(
                                    'flex-1 truncate',
                                    isEmpty ? 'text-muted-foreground' : 'text-lg leading-none',
                                )
                            "
                        >
                            <template v-if="storedName">
                                <span aria-hidden="true">{{ stored }}</span>
                                <span class="sr-only">{{ storedName }}</span>
                            </template>
                            <template v-else>{{ isEmpty ? text.iconPickerNone : stored }}</template>
                        </span>
                        <slot name="chevron-icon"
                            ><ChevronDownIcon class="text-muted-foreground"
                        /></slot>
                    </button>
                </template>
                <template #panel>
                    <div class="w-[296px] max-w-full">
                        <div
                            class="border-muted-foreground bg-background focus-within:ring-ring mx-0.5 mb-2 mt-0.5 flex h-8 items-center gap-2 rounded-[calc(var(--radius)-4px)] border px-2 focus-within:ring-2 focus-within:ring-inset"
                        >
                            <slot name="search-icon"
                                ><SearchIcon class="text-muted-foreground size-3.5 flex-none"
                            /></slot>
                            <input
                                v-model="query"
                                type="text"
                                role="combobox"
                                aria-autocomplete="list"
                                aria-expanded="true"
                                autocomplete="off"
                                spellcheck="false"
                                :aria-controls="listId"
                                :aria-activedescendant="
                                    active >= 0 && flat[active] ? optionId(active) : undefined
                                "
                                :aria-label="text.iconPickerSearch"
                                :placeholder="text.iconPickerSearch"
                                class="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-sm outline-none"
                                @keydown="onSearchKeydown"
                            />
                        </div>
                        <!-- `tabindex="-1"`: a scroller with nothing focusable in it is a tab stop in some browsers. -->
                        <div
                            :id="listId"
                            ref="list"
                            role="listbox"
                            tabindex="-1"
                            :aria-label="text.iconPickerChoose"
                            class="max-h-[230px] overflow-auto p-0.5 outline-none"
                        >
                            <p
                                v-if="sections.length === 0"
                                class="text-muted-foreground px-1 py-6 text-center text-sm"
                            >
                                {{ text.noMatches }}
                            </p>
                            <!--
                                A group is named by its heading. The heading and the grid are layout,
                                and a plain element between a listbox and its options is not a valid
                                owned child, so both are presentational; the name still reads from
                                the heading's text.
                            -->
                            <div
                                v-for="(section, place) in sections"
                                :key="section.key"
                                role="group"
                                class="mt-3 first:mt-0"
                                :aria-labelledby="
                                    section.key === 'custom' ? undefined : headingId(place)
                                "
                            >
                                <p
                                    :id="headingId(place)"
                                    role="presentation"
                                    class="text-muted-foreground mx-0.5 mb-1 mt-0.5 text-xs font-semibold"
                                >
                                    {{ section.heading }}
                                </p>
                                <div
                                    role="presentation"
                                    class="grid grid-cols-[repeat(6,2.75rem)] gap-0.5"
                                >
                                    <div
                                        v-for="cell in section.cells"
                                        :id="optionId(cell.index)"
                                        :key="cell.entry.symbol"
                                        role="option"
                                        :aria-label="cell.entry.name || undefined"
                                        :aria-selected="isChosen(section, cell.entry.symbol)"
                                        :data-active="cell.index === active || undefined"
                                        class="hover:bg-muted aria-selected:bg-primary aria-selected:text-primary-foreground aria-selected:outline-ring grid size-11 cursor-pointer place-items-center rounded-[calc(var(--radius)-6px)] text-xl leading-none select-none aria-selected:outline-2 aria-selected:-outline-offset-2 data-active:ring-foreground data-active:ring-2 data-active:ring-inset"
                                        @mousedown.prevent
                                        @click="pick(cell.entry.symbol)"
                                    >
                                        {{ cell.entry.symbol }}
                                    </div>
                                </div>
                            </div>
                        </div>
                        <button
                            type="button"
                            :aria-pressed="isEmpty"
                            class="text-muted-foreground hover:bg-muted hover:text-foreground aria-pressed:text-foreground focus-visible:ring-ring mt-2 flex w-full items-center gap-2 rounded-[calc(var(--radius)-6px)] px-2 py-1.5 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset aria-pressed:font-semibold"
                            @click="pick('')"
                        >
                            <slot name="clear-icon"><XIcon class="size-3.5 flex-none" /></slot>
                            {{ text.iconPickerNone }}
                        </button>
                    </div>
                </template>
            </PopoverPanel>
        </div>
        <p
            v-if="!fieldWiring && props.hint"
            :id="hintId"
            data-testid="icon-picker-hint"
            class="text-muted-foreground text-xs"
        >
            {{ props.hint }}
        </p>
        <p
            v-if="!fieldWiring && props.error"
            :id="errorId"
            role="alert"
            class="text-destructive text-sm"
        >
            {{ props.error }}
        </p>
    </div>
</template>
