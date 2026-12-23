<script setup lang="ts">
import type {
    AppearanceAlign,
    AppearanceChange,
    AppearanceGroup,
    AppearanceGroupName,
    AppearanceLayout,
} from '.';
import type { PageDensity, TableDensity, ThemePreference } from '@noix-dev/brix-core';
import type { ComponentPublicInstance, HTMLAttributes } from 'vue';
import {
    APPEARANCE_PICKER_LABELS,
    applyTableDensity,
    applyPageDensity,
    applyTheme,
    applyThemeName,
    asPageDensity,
    asTableDensity,
    asThemePreference,
    formatLabel,
    readAppearance,
    subscribeAppearance,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    onUnmounted,
    ref,
    useAttrs,
    useId,
    watch,
    withKeys,
} from 'vue';
import { createReusableTemplate } from '@vueuse/core';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { Button } from '../button';
import { LockIcon } from '../icon';
import { PopoverPanel } from '../popover-panel';
import AppearanceSegment from './AppearanceSegment.vue';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

// The attributes are bound by hand on either layout: the popover's own Escape handler goes behind
// a consumer's, and the rows layout has none.
defineOptions({ inheritAttrs: false });

/**
 * Lets a person change the four things the appearance of an application is made of: the
 * named theme, the colour mode, and the table and page density axes.
 *
 * Mounted with no model, a pick is applied to the document root and written to the
 * appearance storage (`localStorage` unless core's `setAppearanceStorage` names another) by
 * `@noix-dev/brix-core` on the spot, under the keys `initAppearance` reads back on the next
 * load — so a consumer mounts it and is done. The two storage keys cross over, which is worth
 * saying once: the theme's NAME lives under `<prefix>.theme`, and the light/dark/system MODE
 * under `<prefix>.mode`. Every pick is still emitted (`update:theme`, `update:mode`,
 * `update:tableDensity`, `update:pageDensity`), after it has been applied, so an application
 * can listen without taking control.
 *
 * Each of the four is also a model of its own (`v-model:theme`, `v-model:mode`,
 * `v-model:table-density`, `v-model:page-density`). A group whose model is given is
 * controlled: it shows the value it is handed, and a pick only emits the change. The owner
 * applies it (through core) and hands the value back; the picker applies nothing and calls no
 * `persist` for that group. A model of `null` (a value not loaded yet) counts as not given: the
 * group shows the document's value and applies a pick, as it does without the model.
 *
 * `persist` is the uncontrolled picker's way to save a pick somewhere of the application's own,
 * a server say. It is called after the pick has been applied; if the promise it returns
 * rejects (or it throws), the picker re-applies the previous value through core and emits
 * `persist-error` with the error and the change, so the application shows its own message.
 * Only the latest pick of a group is rolled back: a rejection that arrives after a later pick
 * of the same group is still reported and changes nothing. A rejection that arrives after the
 * picker has been unmounted still rolls back, and is reported to nobody.
 *
 * `disabled` disables every option with the recipe's fade, and in the popover layout leaves
 * the trigger working, so the panel and the reason can still be read. `disabledReason` is drawn
 * as a neutral note (`--foreground` on `--muted`, a lock glyph) at the top of the panel, or as
 * the first row of the `rows` layout, and it does not fade; every group's `aria-describedby`
 * names its text. Opening the panel focuses the note (`tabindex="-1"`), so the reason is read
 * first; Escape closes as before. `disabled` without a reason draws no note and warns once in
 * development. `groups` says which of the four
 * groups are drawn; they keep the picker's own order whatever the array's. Without the theme
 * group the popover's trigger names the panel rather than the theme, as it does with no theme on
 * offer. An empty array draws no group at all; whether that is worth a control is the caller's.
 *
 * The theme names are the consumer's data, not wording: `themes` lists them, their
 * display name is `themeLabels[name]` when the consumer gives one (not empty once trimmed),
 * and the name itself, capitalised, otherwise. The label contract — which cannot know
 * them — is not asked. The label is what is drawn and named; the value stays the name.
 *
 * What it shows is read from the document, and the two density axes read their attribute
 * only — no storage fallback, because an absent attribute IS 'normal'. So on a page where
 * `initAppearance` has not run, the two densities show 'normal' whatever is stored, while
 * the theme and the mode do fall back to storage: there a stored value is the only
 * evidence of a choice, since neither has an "absent means this" state.
 *
 * ONE LIMIT, and it is the kind that reads as a dead control rather than as a bug: by
 * default, in the `popover` layout the panel is positioned `absolute` inside this component
 * and is NOT teleported to the body, so ANY ancestor with `overflow: hidden` clips it. `Card` is one
 * — it carries `overflow-hidden` in its base classes — so a picker dropped into a card
 * opens a panel that is cut off a few pixels below the trigger, and pressing the trigger
 * looks like nothing happening. Two ways out:
 *
 *   - pass `overflow-visible` on the ancestor. A consumer class really does win here:
 *     both are in tailwind-merge's `overflow` group, so `cn` drops the component's own.
 *   - use `layout="rows"`, which has no panel and nothing to clip.
 *   - pass `portal`: the panel is then drawn through the package's `PopoverPanel` shell,
 *     which teleports it to the body and positions it beside the trigger, with this
 *     picker's own panel look. Escape, a press outside and the focus return are the
 *     shell's, and the panel is named by its trigger rather than by the panel title.
 *
 * `layout="segment"` draws ONE group and nothing around it, for a menu or a navigation column:
 * the segment at the container's full width, no card, no padding, no description. It draws the
 * first group of `groups` in the picker's own order, and warns once in development when `groups`
 * names more than one (the default names four). The group's title is the radiogroup's
 * `aria-label`; with `heading` it is drawn above the segment instead, as the panel draws its
 * headings, and names the group by `aria-labelledby`. A reason is the note above the segment,
 * which the group's `aria-describedby` names and which takes no focus. The root is the
 * `appearance` container, so the segment reads the picker's own width: the mode glyphs give way
 * below 14.25rem, and the theme group stacks its options as full-width rows below 17.5rem.
 */
const props = withDefaults(
    defineProps<
        {
            /** The theme names on offer, in order. A name is a `data-brix-theme` value. */
            themes: string[];
            /**
             * A display name per theme, keyed by the name as `themes` lists it. A theme with no
             * entry, or an entry that is empty once trimmed, shows its name capitalised; a key
             * that names no listed theme is ignored. Only what is drawn changes, never the value
             * stored, written or emitted.
             */
            themeLabels?: Record<string, string>;
            /** Prefix of the four storage keys, as handed to `initAppearance`. */
            storagePrefix: string;
            /**
             * `rows` draws every group in place; `popover` puts them in a panel behind one trigger
             * button; `segment` draws the first group alone at its container's full width.
             */
            layout?: AppearanceLayout;
            /**
             * Draws the group's title as a heading above the `segment` layout, which then names
             * the group. Ignored by the other layouts.
             */
            heading?: boolean;
            /**
             * Which edge of the trigger the `popover` panel lines up with. `end` is what a
             * trigger at the right-hand end of a header wants; the default keeps every
             * existing mounting exactly where it is. Ignored by the `rows` layout.
             */
            align?: AppearanceAlign;
            /** The named theme, as `v-model:theme`. Given (not `null`), the group is controlled. */
            theme?: string | null;
            /** The colour mode, as `v-model:mode`. Given (not `null`), the group is controlled. */
            mode?: ThemePreference | null;
            /** The table density, as `v-model:table-density`. Given (not `null`), it is controlled. */
            tableDensity?: TableDensity | null;
            /** The page density, as `v-model:page-density`. Given (not `null`), it is controlled. */
            pageDensity?: PageDensity | null;
            /**
             * Saves an uncontrolled pick after it has been applied. A rejected promise, or a
             * throw, rolls the latest pick of that group back and emits `persist-error`.
             */
            persist?: (change: AppearanceChange) => void | Promise<void>;
            /** Disables every option; the popover's trigger still opens the panel. */
            disabled?: boolean;
            /** Why the picker is disabled: a note atop the panel or the rows, which each group names. */
            disabledReason?: string;
            /** The groups drawn, in the picker's own order whatever the array's. All four by default. */
            groups?: AppearanceGroupName[];
            /** Draws the popover panel teleported to the body, through `PopoverPanel`. */
            portal?: boolean;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        layout: 'rows',
        heading: false,
        align: 'start',
        theme: undefined,
        mode: undefined,
        tableDensity: undefined,
        pageDensity: undefined,
        persist: undefined,
        disabled: false,
        disabledReason: undefined,
        groups: () => ['theme', 'mode', 'tableDensity', 'pageDensity'],
        portal: false,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** A theme was picked; applied first unless the theme is controlled. */
    'update:theme': [value: string];
    /** A colour mode was picked; applied first unless the mode is controlled. */
    'update:mode': [value: ThemePreference];
    /** A table density was picked; applied first unless it is controlled. */
    'update:tableDensity': [value: TableDensity];
    /** A page density was picked; applied first unless it is controlled. */
    'update:pageDensity': [value: PageDensity];
    /** `persist` rejected or threw; the latest pick of the group was rolled back. */
    'persist-error': [error: unknown, change: AppearanceChange];
}>();

const labels = useFamilyLabels(APPEARANCE_PICKER_LABELS);

/**
 * The names actually worth offering: trimmed, blanks dropped, each one once. A blank entry
 * would render an option that shows as checked and then does nothing, because
 * `applyThemeName` refuses it; a repeated entry would render two controls with the same
 * `data-testid` and make Vue warn about a duplicate key.
 */
const offeredThemes = computed(() => [
    ...new Set(props.themes.map((name) => name.trim()).filter((name) => name !== '')),
]);

// Glyphs, as the `d` of each path of a 24×24 stroke icon. They are data rather than
// markup so that an option carries its own glyph and the segment stays one loop.

const SUN = [
    'M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8',
    'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
];
const MOON = ['M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z'];
const SCREEN = [
    'M5 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
    'M8 20h8M12 16v4',
];
// The density steps are the same three lines with shrinking gaps, so the control shows what
// it does. Only the rows layout draws them: see `glyphs` on AppearanceSegment for why the
// panel spends that width on the words instead.
const LINES_COMFORTABLE = ['M5 6h14', 'M5 12h14', 'M5 18h14'];
const LINES_NORMAL = ['M5 7h14', 'M5 12h14', 'M5 17h14'];
const LINES_COMPACT = ['M5 8.5h14', 'M5 12h14', 'M5 15.5h14'];
const LINES_DENSE = ['M5 9.5h14', 'M5 12h14', 'M5 14.5h14'];
const SLIDERS = [
    'M4 7h9M17 7h3M4 17h3M11 17h9',
    'M13 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
    'M7 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
];
const CHEVRON = ['m6 9 6 6 6-6'];

// What is in force, read from the document and from storage — not from a default. A
// picker on a page that `initAppearance` already configured must show the state that is
// actually applied, and must keep showing it: `subscribeAppearance` below re-reads
// whenever anything else applies a change, which is what keeps two pickers on one page
// (a popover in the chrome, a rows card on a settings page) telling the same story.

const liveTheme = ref('');
const liveMode = ref<ThemePreference>('light');
const liveDensity = ref<TableDensity>('normal');
const livePageDensity = ref<PageDensity>('normal');

/**
 * Read through core's storage in force, which reads a throwing storage (private mode, blocked
 * site data) as nothing stored.
 */
const readStored = readAppearance;

function readLiveState(): void {
    // Server-rendered: nothing is applied yet, so show the first theme on offer and the
    // defaults core itself falls back to. The client re-runs this at setup.
    if (typeof document === 'undefined') {
        liveTheme.value = offeredThemes.value[0] ?? '';

        return;
    }
    const root = document.documentElement;

    // The attribute is the theme in force. Only if nothing is applied does the stored
    // name decide, and only if nothing is stored either does the first offer — which is
    // a guess, deliberately not written anywhere.
    const applied = root.dataset.brixTheme?.trim() ?? '';
    const stored = readStored(`${props.storagePrefix}.theme`)?.trim() ?? '';
    liveTheme.value =
        applied !== '' ? applied : stored !== '' ? stored : (offeredThemes.value[0] ?? '');

    // The `dark` class cannot tell 'system' from the colour it resolves to, so the
    // preference can only come from storage. With nothing stored — or something
    // unrecognised — the class is the honest answer: it is what is in force, and it is
    // also what core's own `initTheme` would have applied.
    const storedMode = readStored(`${props.storagePrefix}.mode`);
    const preference = asThemePreference(storedMode);
    liveMode.value =
        storedMode !== null && preference === storedMode
            ? preference
            : root.classList.contains('dark')
              ? 'dark'
              : 'light';

    // Both axes write 'normal' as a missing attribute, so the attribute is the whole
    // truth and storage is not consulted.
    liveDensity.value = asTableDensity(root.dataset.brixTableDensity);
    livePageDensity.value = asPageDensity(root.dataset.brixPageDensity);
}

readLiveState();

// Writing. A pick is emitted; for a controlled group that is all. Otherwise it updates what
// the control shows and hands core the value with the key it belongs under, core applies and
// persists it, and then the application's own `persist` is asked.

const controlled = (group: AppearanceGroupName): boolean =>
    props[group] !== undefined && props[group] !== null;

/** Applies a value of a group through core, as the picker does for a pick and a rollback. */
const APPLY: Record<AppearanceGroupName, (value: string) => void> = {
    theme: (name) => {
        liveTheme.value = name;
        applyThemeName(name, `${props.storagePrefix}.theme`);
    },
    mode: (value) => {
        const picked = asThemePreference(value);
        liveMode.value = picked;
        applyTheme(picked, `${props.storagePrefix}.mode`);
    },
    tableDensity: (value) => {
        const picked = asTableDensity(value);
        liveDensity.value = picked;
        applyTableDensity(picked, `${props.storagePrefix}.tableDensity`);
    },
    pageDensity: (value) => {
        const picked = asPageDensity(value);
        livePageDensity.value = picked;
        applyPageDensity(picked, `${props.storagePrefix}.pageDensity`);
    },
};

/** What a group shows in force before a pick: the value a rollback re-applies. */
const live = (group: AppearanceGroupName): string =>
    ({
        theme: liveTheme.value,
        mode: liveMode.value,
        tableDensity: liveDensity.value,
        pageDensity: livePageDensity.value,
    })[group];

/** The latest pick of each group; a settled `persist` of an older one rolls nothing back. */
const latest: Record<AppearanceGroupName, number> = {
    theme: 0,
    mode: 0,
    tableDensity: 0,
    pageDensity: 0,
};

function emitPick(group: AppearanceGroupName, value: string): void {
    if (group === 'theme') emit('update:theme', value);
    else if (group === 'mode') emit('update:mode', asThemePreference(value));
    else if (group === 'tableDensity') emit('update:tableDensity', asTableDensity(value));
    else emit('update:pageDensity', asPageDensity(value));
}

function pick(group: AppearanceGroupName, value: string): void {
    if (props.disabled) return;
    if (controlled(group)) {
        emitPick(group, value);
        return;
    }
    const previous = live(group);
    APPLY[group](value);
    const change: AppearanceChange = { group, value: live(group), previous };
    emitPick(group, change.value);
    if (props.persist === undefined) return;
    const token = ++latest[group];
    let saved: void | Promise<void>;
    try {
        saved = props.persist(change);
    } catch (error) {
        saved = Promise.reject(error);
    }
    if (saved === undefined || typeof (saved as Promise<void>).then !== 'function') return;
    (saved as Promise<void>).then(undefined, (error: unknown) => {
        if (token === latest[group]) APPLY[group](previous);
        // Vue drops an emit from an unmounted instance, which is the rule in both packages:
        // the rollback above still runs, and nothing is told.
        emit('persist-error', error, change);
    });
}

/** A theme's display name: its own name, capitalised. See the note on the props. */
function themeName(name: string): string {
    const given = Object.hasOwn(props.themeLabels ?? {}, name)
        ? props.themeLabels?.[name]?.trim()
        : undefined;
    if (given) return given;

    return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * The id of the `sr-only` reason, while there is one to announce: disabled, with a reason.
 * Every group names it in `aria-describedby`.
 */
const reasonBase = useId();
const reasonId = computed(() =>
    props.disabled && props.disabledReason ? `${reasonBase}-reason` : undefined,
);

/** The reason's note: the callout's neutral tone without its edge, which does not fade. */
const NOTE =
    'bg-muted text-foreground flex items-start gap-2.5 text-[13px] leading-[1.45] outline-none';
const NOTE_PANEL = 'rounded-lg px-3 py-2.5';
const NOTE_ROW = 'px-6 py-3';
const NOTE_ICON = 'mt-px shrink-0';

// While the panel is shut, the reason stays where it always was: an `sr-only` element beside
// the trigger. Open, the same id is the note's text, at the top of the panel.

/** Moves the focus to the note, so a reader who opens a disabled panel hears why first. */
function focusNote(): void {
    const id = reasonId.value;
    if (id === undefined) return;
    const note = document.getElementById(id)?.closest('[data-slot="appearance-disabled-note"]');
    if (note instanceof HTMLElement) note.focus();
}

/** The shell's own first focus is the note's, while there is a note to focus. */
function onOpenAutoFocus(event: Event): void {
    if (reasonId.value === undefined) return;
    event.preventDefault();
    focusNote();
}

onMounted(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (!props.disabled || props.disabledReason) return;
    console.warn(
        'Warning: `AppearancePicker` is `disabled` without a `disabledReason`.\n\n' +
            'Give the reason, which the picker shows and announces, so the reader knows why.',
    );
});

onMounted(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (props.layout !== 'segment' || props.groups.length <= 1) return;
    console.warn(
        'Warning: `AppearancePicker` with `layout="segment"` draws one group, and `groups` ' +
            `names ${props.groups.length}.\n\n` +
            'It draws the first of them in its own order; name only the group it should draw.',
    );
});

const themeGroup = computed<AppearanceGroup>(() => ({
    name: 'theme',
    title: labels.value.appearanceTheme,
    text: labels.value.appearanceThemeText,
    options: offeredThemes.value.map((name) => ({
        value: name,
        label: themeName(name),
        swatch: true,
    })),
    selected: props.theme ?? liveTheme.value,
    choose: (value) => pick('theme', value),
    disabled: props.disabled,
    describedBy: reasonId.value,
}));

const modeGroup = computed<AppearanceGroup>(() => ({
    name: 'mode',
    title: labels.value.appearanceMode,
    text: labels.value.appearanceModeText,
    options: [
        { value: 'light', label: labels.value.appearanceModeLight, glyph: SUN },
        { value: 'dark', label: labels.value.appearanceModeDark, glyph: MOON },
        { value: 'system', label: labels.value.appearanceModeSystem, glyph: SCREEN },
    ],
    selected: props.mode ?? liveMode.value,
    choose: (value) => pick('mode', value),
    disabled: props.disabled,
    describedBy: reasonId.value,
}));

/** The three steps both density axes offer, each with the glyph of its own line spacing. */
function densityOptions() {
    return [
        { value: 'normal', label: labels.value.appearanceDensityNormal, glyph: LINES_NORMAL },
        { value: 'compact', label: labels.value.appearanceDensityCompact, glyph: LINES_COMPACT },
        { value: 'dense', label: labels.value.appearanceDensityDense, glyph: LINES_DENSE },
    ];
}

/**
 * The table axis's four steps, roomiest first: `comfortable`, which the page axis does not
 * have, and then the three both axes share.
 */
function tableDensityOptions() {
    return [
        {
            value: 'comfortable',
            label: labels.value.appearanceDensityComfortable,
            glyph: LINES_COMFORTABLE,
        },
        ...densityOptions(),
    ];
}

const densityGroup = computed<AppearanceGroup>(() => ({
    name: 'density',
    title: labels.value.appearanceTableDensity,
    text: labels.value.appearanceTableDensityText,
    options: tableDensityOptions(),
    selected: props.tableDensity ?? liveDensity.value,
    choose: (value) => pick('tableDensity', value),
    disabled: props.disabled,
    describedBy: reasonId.value,
}));

const pageDensityGroup = computed<AppearanceGroup>(() => ({
    name: 'page-density',
    title: labels.value.appearancePageDensity,
    text: labels.value.appearancePageDensityText,
    options: densityOptions(),
    selected: props.pageDensity ?? livePageDensity.value,
    choose: (value) => pick('pageDensity', value),
    disabled: props.disabled,
    describedBy: reasonId.value,
}));

/**
 * A group with no options is left out of both layouts, rather than rendered as a
 * `radiogroup` owning no `radio` — which is an ARIA violation, and a heading over nothing.
 * Only the theme group can end up empty: the other three carry fixed option lists.
 */
const offeredGroups = (...given: AppearanceGroup[]): AppearanceGroup[] =>
    given.filter(
        (group) => group.options.length > 0 && props.groups.includes(GROUP_OF[group.name]!),
    );

/** The `groups` name of each drawn group, whose own `name` is its `data-testid` part. */
const GROUP_OF: Record<string, AppearanceGroupName> = {
    theme: 'theme',
    mode: 'mode',
    density: 'tableDensity',
    'page-density': 'pageDensity',
};

/** The rows layout: one row per group, in this order. */
const rowGroups = computed(() =>
    offeredGroups(themeGroup.value, modeGroup.value, densityGroup.value, pageDensityGroup.value),
);

/** The segment layout: the first group the rows layout would draw, alone. */
const segmentGroup = computed(() => rowGroups.value[0]);
/** The id of the segment's heading, while it is drawn. */
const headingId = computed(() =>
    props.heading && segmentGroup.value ? `${reasonBase}-heading` : undefined,
);

/** The popover layout: theme and mode stand alone, the two density axes share a heading. */
const singleGroups = computed(() => offeredGroups(themeGroup.value, modeGroup.value));
// The note travels in the groups' own list, so a picker without one renders that list exactly as
// before: a `v-if` beside it would leave an anchor comment of its own in the markup.
/** The panel's first rows: the reason's note while there is one, then the two single groups. */
const panelRows = computed<{ key: string; group?: AppearanceGroup }[]>(() => [
    ...(reasonId.value ? [{ key: 'disabled-note' }] : []),
    ...singleGroups.value.map((group) => ({ key: group.name, group })),
]);
const densityAxes = computed(() =>
    [
        { label: labels.value.appearanceDensityTables, group: densityGroup.value },
        { label: labels.value.appearanceDensityPages, group: pageDensityGroup.value },
    ].filter((axis) => offeredGroups(axis.group).length > 0),
);

/**
 * The trigger's visible text, and its accessible name — which has to contain that text
 * (WCAG 2.5.3), hence the `{theme}` template. With no theme to name, the trigger says what
 * the panel is called and carries no `aria-label` at all, so its name is that same word
 * rather than a label ending in a stranded colon.
 */
const shownTheme = computed(() =>
    props.groups.includes('theme') ? (props.theme ?? liveTheme.value) : '',
);
const triggerText = computed(() =>
    shownTheme.value === '' ? labels.value.appearanceTitle : themeName(shownTheme.value),
);
const triggerLabel = computed(() =>
    shownTheme.value === ''
        ? undefined
        : formatLabel(labels.value.appearanceOpen, { theme: triggerText.value }),
);

// The popover. Only the `popover` layout renders a trigger, but the state is declared
// unconditionally: a conditional `ref` is not a thing, and an unopened panel costs
// nothing.

const open = ref(false);
const wrap = ref<HTMLElement | null>(null);
const trigger = ref<ComponentPublicInstance | null>(null);

function focusTrigger(): void {
    const element: unknown = trigger.value?.$el;
    if (element instanceof HTMLElement) element.focus();
}

/**
 * Closing returns focus to the trigger, so Escape cannot drop focus into nowhere. The
 * exception is a pointer press outside the panel that lands on something focusable:
 * focus has already moved there with the press, and pulling it back to the trigger would
 * take it off whatever the person just aimed at.
 */
function close(restoreFocus = true): void {
    if (!open.value) return;
    open.value = false;
    if (restoreFocus) focusTrigger();
}

function toggle(): void {
    if (open.value) close();
    else open.value = true;
}

/**
 * An Escape that closed this panel is spent: letting it travel on would also close the
 * dialog or drawer the picker happens to sit in. An Escape on a closed picker is not this
 * component's business, so it is left alone — a closed picker that swallowed Escape would
 * be the same bug pointing the other way.
 */
function onEscape(event: KeyboardEvent): void {
    if (!open.value) return;
    event.stopPropagation();
    close();
}

const attrs = useAttrs();
const ownKeydown = withKeys(onEscape, ['escape']) as Listener;

function onPointerDown(event: Event): void {
    if (event.target instanceof Node && wrap.value?.contains(event.target)) return;
    // Focus still inside the panel means the press landed on something that does not
    // take focus, and the panel is about to be removed from under it.
    const inside =
        document.activeElement instanceof Node && wrap.value?.contains(document.activeElement);
    close(inside === true);
}

// Listening only while open, in the capture phase so that a handler which stops
// propagation cannot leave the panel stuck open. A teleported panel is outside `wrap`, and
// the shell closes it on a press outside itself, so the portal listens for nothing here.
watch(open, (isOpen) => {
    if (isOpen && !props.portal) document.addEventListener('pointerdown', onPointerDown, true);
    else document.removeEventListener('pointerdown', onPointerDown, true);
    if (isOpen) void nextTick(focusNote);
});

onBeforeUnmount(() => document.removeEventListener('pointerdown', onPointerDown, true));

// Two pickers can be on one page — a popover in the chrome and a rows card on a settings
// page — and in a single-page application neither remounts when the other writes. Core
// announces every change it applies, including the `dark` class flipping under 'system',
// so following it is one subscription and a re-read; watching the DOM instead would be
// guessing at an event that already exists.
let unsubscribe: (() => void) | null = null;
onMounted(() => {
    unsubscribe = subscribeAppearance(readLiveState);
});

/** The trigger's press: the picker's own toggle, or nothing where the portal's shell owns it. */
function onTriggerClick(): void {
    if (!props.portal) toggle();
}

/**
 * The panel's look, which the portal hands to the shell's panel as its `class`; in place it
 * is positioned below the trigger as well. The shell then adds its layer and its caps.
 */
const PANEL_LOOK =
    'border-border bg-popover text-popover-foreground grid w-85 max-w-[calc(100vw-2rem)] gap-4 rounded-xl border p-4 text-sm shadow-[0_12px_32px_color-mix(in_oklab,var(--foreground)_16%,transparent)]';

// The trigger and the panel's groups are drawn once and reused by both popover shapes, in
// place and teleported through the shell.
const [DefineTrigger, ReuseTrigger] = createReusableTemplate();
const [DefinePanel, ReusePanel] = createReusableTemplate();
onUnmounted(() => {
    unsubscribe?.();
    unsubscribe = null;
});
</script>

<!-- The two layouts are the only root nodes on purpose: a comment between them would
     make the root a fragment, and a fragment root silently drops everything a consumer
     passes through — an `id`, an `aria-describedby`, a utility class. The notes on the
     two shapes are therefore inside them. -->
<template>
    <div
        v-if="layout === 'rows'"
        data-slot="appearance-picker"
        data-layout="rows"
        :class="
            cn(
                'bg-card text-card-foreground ring-foreground/10 divide-border divide-y overflow-hidden rounded-xl text-sm ring-1',
                props.class,
            )
        "
        v-bind="attrs"
    >
        <!-- The settings-page shape: one card, one row per setting, hairlines between. The
             reason is the first child so that the row rules (`divide-y`) stay on the rows. -->
        <div v-if="reasonId" data-slot="appearance-disabled-note" :class="cn(NOTE, NOTE_ROW)">
            <LockIcon :class="NOTE_ICON" /><span
                :id="reasonId"
                data-slot="appearance-disabled-reason"
                >{{ disabledReason }}</span
            >
        </div>
        <div
            v-for="group in rowGroups"
            :key="group.name"
            class="grid gap-3 px-6 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
        >
            <div>
                <h3 class="font-semibold">{{ group.title }}</h3>
                <p class="text-muted-foreground mt-0.5 text-xs">{{ group.text }}</p>
            </div>
            <AppearanceSegment :group="group" />
        </div>
    </div>

    <div
        v-else-if="layout === 'segment'"
        data-slot="appearance-picker"
        data-layout="segment"
        :class="cn('@container/appearance w-full', props.class)"
        v-bind="attrs"
    >
        <!-- One group and nothing around it, for a menu or a column: the heading only with
             `heading`, the reason's note above the segment and never focused (nothing opens). -->
        <div
            v-if="headingId"
            :id="headingId"
            data-slot="appearance-heading"
            class="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase"
        >
            {{ segmentGroup?.title }}
        </div>
        <div
            v-if="reasonId"
            data-slot="appearance-disabled-note"
            :class="cn(NOTE, NOTE_PANEL, 'mb-2')"
        >
            <LockIcon :class="NOTE_ICON" /><span
                :id="reasonId"
                data-slot="appearance-disabled-reason"
                >{{ disabledReason }}</span
            >
        </div>
        <AppearanceSegment
            v-if="segmentGroup"
            :group="segmentGroup"
            segment
            :checks="false"
            :labelled-by="headingId"
        />
    </div>

    <div
        v-else
        ref="wrap"
        data-slot="appearance-picker"
        data-layout="popover"
        :class="cn('relative inline-block', props.class)"
        v-bind="consumerFirst(attrs, { onKeydown: ownKeydown })"
    >
        <!-- The application-chrome shape: one trigger, one panel below it.

             The `aria-expanded:` pair is a **deviation from the control-state recipe**, named as
             one in CLAUDE.md's recipe section, and it is allowed because it is not a focus
             indication: focus still comes from `Button`'s own recipe ring, which this class
             string does not touch. What it does is say "the panel below me is open" by lifting
             the trigger's resting edge — `--border`, which measures 1.26-1.57:1 against the
             page in the six theme/mode pairs — to `--ring` at 3.28-13.38:1 against the page and
             3.28-12.11:1 against a card. So it strengthens an edge rather than standing in for
             a ring, which is why it has no offset and only 1px: an outset gap here would read
             as a second focus ring beside the real one. -->
        <span
            v-if="reasonId && !open"
            :id="reasonId"
            data-slot="appearance-disabled-reason"
            class="sr-only"
            >{{ disabledReason }}</span
        >
        <DefineTrigger>
            <Button
                ref="trigger"
                type="button"
                variant="outline"
                size="lg"
                aria-haspopup="dialog"
                :aria-expanded="open"
                :aria-label="triggerLabel"
                data-testid="appearance-trigger"
                class="aria-expanded:border-ring aria-expanded:ring-ring aria-expanded:ring-1"
                @click="onTriggerClick"
            >
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                >
                    <path v-for="d in SLIDERS" :key="d" :d="d" />
                </svg>
                <span>{{ triggerText }}</span>
                <svg
                    class="text-muted-foreground size-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                >
                    <path v-for="d in CHEVRON" :key="d" :d="d" />
                </svg>
            </Button>
        </DefineTrigger>
        <DefinePanel>
            <template v-for="row in panelRows" :key="row.key">
                <div
                    v-if="row.group === undefined"
                    data-slot="appearance-disabled-note"
                    tabindex="-1"
                    :class="cn(NOTE, NOTE_PANEL)"
                >
                    <LockIcon :class="NOTE_ICON" /><span
                        :id="reasonId"
                        data-slot="appearance-disabled-reason"
                        >{{ disabledReason }}</span
                    >
                </div>
                <div v-else>
                    <div
                        class="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase"
                    >
                        {{ row.group.title }}
                    </div>
                    <!-- No check on the selected theme here: the filled segment and
                         `aria-checked` already say which one it is, and the 18 pixels it cost
                         are what the theme names need to be read in full. -->
                    <AppearanceSegment :group="row.group" full :checks="false" />
                </div>
            </template>
            <div v-if="densityAxes.length > 0">
                <div class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                    {{ labels.appearanceDensity }}
                </div>
                <!-- A 2.5rem column, not 3.5rem: "Tables" and "Pages" need about 38px at
                         this size, and the 16 pixels that buys go to the three density
                         labels, which are what the panel was cutting off. -->
                <div
                    v-for="axis in densityAxes"
                    :key="axis.group.name"
                    class="mt-2 grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-2"
                >
                    <span class="text-muted-foreground text-xs">{{ axis.label }}</span>
                    <AppearanceSegment
                        :group="axis.group"
                        full
                        :glyphs="false"
                        :columns="axis.group.name === 'density' ? 2 : undefined"
                    />
                </div>
            </div>
        </DefinePanel>
        <template v-if="!portal">
            <ReuseTrigger />
            <!-- The width cap below is `2rem`, not `3rem`, and the difference is a phone. At
                 375px a `3rem` cap holds the panel to 327px instead of the 340 it is asking
                 for, and a group splits whatever it gets into equal thirds — so that cap, and
                 nothing else, was what left the longest theme name a pixel short of its box
                 there. A pixel is not a pixel on screen: the ellipsis needs room of its own,
                 so one pixel of overflow costs three characters. At `2rem` a phone renders the
                 same 340-wide panel a desktop does, where every label already fits, and it
                 still sits inside the `px-4` of the header it hangs from. Buying those pixels
                 out of the option padding instead would have fitted this one name and left the
                 next slightly longer one to find the same wall. -->
            <div
                v-if="open"
                role="dialog"
                :aria-label="labels.appearanceTitle"
                data-testid="appearance-panel"
                :data-align="align"
                :class="
                    cn(
                        'absolute top-full z-20 mt-2',
                        PANEL_LOOK,
                        align === 'end' ? 'right-0' : 'left-0',
                    )
                "
            >
                <ReusePanel />
            </div>
        </template>
        <!-- Teleported: the shell positions the panel, closes it on Escape and on a press
             outside, and gives focus back to the trigger. It names the panel by its trigger. -->
        <PopoverPanel
            v-else
            v-model:open="open"
            :align="align"
            :side-offset="8"
            data-testid="appearance-panel"
            :class="PANEL_LOOK"
            @open-auto-focus="onOpenAutoFocus"
        >
            <template #trigger><ReuseTrigger /></template>
            <template #panel><ReusePanel /></template>
        </PopoverPanel>
    </div>
</template>
