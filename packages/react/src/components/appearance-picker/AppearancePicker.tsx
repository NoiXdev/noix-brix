import {
    type ComponentProps,
    type KeyboardEvent,
    useCallback,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import type { PageDensity, TableDensity, ThemePreference } from '@noix-dev/brix-core';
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
    readThemePreference,
    subscribeAppearance,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { LockIcon } from '../icon';
import { PopoverPanel } from '../popover-panel';
import { AppearanceSegment } from './AppearanceSegment';
import type {
    AppearanceAlign,
    AppearanceChange,
    AppearanceGroup,
    AppearanceGroupName,
    AppearanceLayout,
} from './index';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type AppearancePickerProps = Omit<ComponentProps<'div'>, 'children'> & {
    /** The theme names on offer, in order. A name is a `data-brix-theme` value. */
    themes: string[];
    /**
     * A display name per theme, keyed by the name as `themes` lists it. A theme with no entry, or
     * an entry that is empty once trimmed, shows its name capitalised; a key that names no listed
     * theme is ignored. Only what is drawn changes, never the value stored, written or emitted.
     */
    themeLabels?: Record<string, string>;
    /** Prefix of the four storage keys, as handed to `initAppearance`. */
    storagePrefix: string;
    /**
     * `rows` draws every group in place; `popover` puts them in a panel behind one trigger button;
     * `segment` draws the first group alone at its container's full width.
     */
    layout?: AppearanceLayout;
    /**
     * Draws the group's title as a heading above the `segment` layout, which then names the
     * group. Ignored by the other layouts.
     */
    heading?: boolean;
    /**
     * Which edge of the trigger the `popover` panel lines up with. `end` is what a
     * trigger at the right-hand end of a header wants; the default keeps every
     * existing mounting exactly where it is. Ignored by the `rows` layout.
     */
    align?: AppearanceAlign;
    /** The named theme. Given (not `null`), the theme group is controlled. */
    theme?: string | null;
    /** Called with a picked theme; applied first unless the theme is controlled. */
    onThemeChange?: (value: string) => void;
    /** The colour mode. Given (not `null`), the mode group is controlled. */
    mode?: ThemePreference | null;
    /** Called with a picked colour mode; applied first unless the mode is controlled. */
    onModeChange?: (value: ThemePreference) => void;
    /** The table density. Given (not `null`), that group is controlled. */
    tableDensity?: TableDensity | null;
    /** Called with a picked table density; applied first unless it is controlled. */
    onTableDensityChange?: (value: TableDensity) => void;
    /** The page density. Given (not `null`), that group is controlled. */
    pageDensity?: PageDensity | null;
    /** Called with a picked page density; applied first unless it is controlled. */
    onPageDensityChange?: (value: PageDensity) => void;
    /**
     * Saves an uncontrolled pick after it has been applied. A rejected promise, or a throw,
     * rolls the latest pick of that group back and calls `onPersistError`.
     */
    persist?: (change: AppearanceChange) => void | Promise<void>;
    /** `persist` rejected or threw; the latest pick of the group was rolled back. */
    onPersistError?: (error: unknown, change: AppearanceChange) => void;
    /** Disables every option; the popover's trigger still opens the panel. */
    disabled?: boolean;
    /** Why the picker is disabled: a note atop the panel or the rows, which each group names. */
    disabledReason?: string;
    /** The groups drawn, in the picker's own order whatever the array's. All four by default. */
    groups?: AppearanceGroupName[];
    /** Draws the popover panel portalled to the body, through `PopoverPanel`. */
    portal?: boolean;
};

const ALL_GROUPS: AppearanceGroupName[] = ['theme', 'mode', 'tableDensity', 'pageDensity'];

/** The `groups` name of each drawn group, whose own `name` is its `data-testid` part. */
const GROUP_OF: Record<string, AppearanceGroupName> = {
    theme: 'theme',
    mode: 'mode',
    density: 'tableDensity',
    'page-density': 'pageDensity',
};

/**
 * The panel's look, which the portal hands to the shell's panel as its `className`; in place it
 * is positioned below the trigger as well. The shell then adds its layer and its caps.
 */
/** The reason's note: the callout's neutral tone without its edge, which does not fade. */
const NOTE =
    'bg-muted text-foreground flex items-start gap-2.5 text-[13px] leading-[1.45] outline-none';
const NOTE_PANEL = 'rounded-lg px-3 py-2.5';
const NOTE_ROW = 'px-6 py-3';
const NOTE_ICON = 'mt-px shrink-0';

const PANEL_LOOK =
    'border-border bg-popover text-popover-foreground grid w-85 max-w-[calc(100vw-2rem)] gap-4 rounded-xl border p-4 text-sm shadow-[0_12px_32px_color-mix(in_oklab,var(--foreground)_16%,transparent)]';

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

interface LiveState {
    theme: string;
    mode: ThemePreference;
    density: TableDensity;
    pageDensity: PageDensity;
}

/**
 * Read through core's storage in force, which reads a throwing storage (private mode, blocked
 * site data) as nothing stored.
 */
const readStored = readAppearance;

/**
 * The live state as ONE STRING, which is what makes it a snapshot `useSyncExternalStore` can
 * trust: the same four readings give the same string, so an unchanged page never reads as a
 * change and a fresh object per read cannot loop the render. It is parsed back, once per
 * distinct string, where it is used.
 */
function readLiveState(storagePrefix: string, firstOffered: string): string {
    // Server-rendered: nothing is applied yet, so show the first theme on offer and the
    // defaults core itself falls back to. The client re-runs this at setup.
    if (typeof document === 'undefined') {
        return JSON.stringify({
            theme: firstOffered,
            mode: 'light',
            density: 'normal',
            pageDensity: 'normal',
        } satisfies LiveState);
    }
    const root = document.documentElement;

    // The attribute is the theme in force. Only if nothing is applied does the stored
    // name decide, and only if nothing is stored either does the first offer — which is
    // a guess, deliberately not written anywhere.
    const applied = root.dataset.brixTheme?.trim() ?? '';
    const stored = readStored(`${storagePrefix}.theme`)?.trim() ?? '';
    const theme = applied !== '' ? applied : stored !== '' ? stored : firstOffered;

    // Core answers: the stored preference, else 'system' while the page follows it by default,
    // else what the `dark` class says.
    const mode = readThemePreference(`${storagePrefix}.mode`);

    // Both axes write 'normal' as a missing attribute, so the attribute is the whole
    // truth and storage is not consulted.
    return JSON.stringify({
        theme,
        mode,
        density: asTableDensity(root.dataset.brixTableDensity),
        pageDensity: asPageDensity(root.dataset.brixPageDensity),
    } satisfies LiveState);
}

/** A theme's display name: its own name, capitalised. See the note on the props. */
function themeName(name: string, themeLabels?: Record<string, string>): string {
    const given = Object.hasOwn(themeLabels ?? {}, name) ? themeLabels?.[name]?.trim() : undefined;
    if (given) return given;

    return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * A group with no options is left out of both layouts, rather than rendered as a
 * `radiogroup` owning no `radio` — which is an ARIA violation, and a heading over nothing.
 * Only the theme group can end up empty: the other three carry fixed option lists.
 */
const offeredGroups = (
    drawn: readonly AppearanceGroupName[],
    ...given: AppearanceGroup[]
): AppearanceGroup[] =>
    given.filter((group) => group.options.length > 0 && drawn.includes(GROUP_OF[group.name]!));

/**
 * Counts the picks of each group, so that a settled `persist` of an older pick rolls nothing
 * back: only the latest pick of a group is undone. Read and written in event handlers only.
 * It also says whether the picker is still mounted, so that a `persist` settling after unmount
 * calls nothing back into it, as the Vue package's emit from an unmounted instance does nothing;
 * that is set in an effect, so StrictMode's second mount sets it again.
 */
function usePickCounter() {
    const counts = useRef<Record<AppearanceGroupName, number>>({
        theme: 0,
        mode: 0,
        tableDensity: 0,
        pageDensity: 0,
    });
    const mounted = useRef(false);
    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);

    return useMemo(
        () => ({
            next: (group: AppearanceGroupName): number => ++counts.current[group],
            isLatest: (group: AppearanceGroupName, token: number): boolean =>
                counts.current[group] === token,
            isMounted: (): boolean => mounted.current,
        }),
        [],
    );
}

/**
 * Lets a person change the four things the appearance of an application is made of: the
 * named theme, the colour mode, and the table and page density axes.
 *
 * Mounted with no value props, a pick is applied to the document root and written to the
 * appearance storage (`localStorage` unless core's `setAppearanceStorage` names another) by
 * `@noix-dev/brix-core` on the spot, under the keys `initAppearance` reads back on the next
 * load — so a consumer mounts it and is done. The two storage keys cross over, which is worth
 * saying once: the theme's NAME lives under `<prefix>.theme`, and the light/dark/system MODE
 * under `<prefix>.mode`. Every pick is still reported (`onThemeChange`, `onModeChange`,
 * `onTableDensityChange`, `onPageDensityChange`), after it has been applied, so an application
 * can listen without taking control.
 *
 * Each of the four is also a controlled value of its own (`theme`, `mode`, `tableDensity`,
 * `pageDensity`). A group whose value is given shows the value it is handed, and a pick only
 * calls its change callback. The owner applies it (through core) and hands the value back; the
 * picker applies nothing and calls no `persist` for that group. A value of `null` (one not
 * loaded yet) counts as not given: the group shows the document's value and applies a pick, as
 * it does without the value. There is no `defaultTheme` or
 * sibling: an uncontrolled picker's state is the document's, not an initial value, so a
 * default would have nothing to seed.
 *
 * `persist` is the uncontrolled picker's way to save a pick somewhere of the application's own,
 * a server say. It is called after the pick has been applied; if the promise it returns
 * rejects (or it throws), the picker re-applies the previous value through core and calls
 * `onPersistError` with the error and the change, so the application shows its own message.
 * Only the latest pick of a group is rolled back: a rejection that arrives after a later pick
 * of the same group is still reported and changes nothing. A rejection that arrives after the
 * picker has been unmounted still rolls back, and `onPersistError` is not called.
 *
 * `disabled` disables every option with the recipe's fade, and in the popover layout leaves
 * the trigger working, so the panel and the reason can still be read. `disabledReason` is drawn
 * as a neutral note (`--foreground` on `--muted`, a lock glyph) at the top of the panel, or as
 * the first row of the `rows` layout, and it does not fade; every group's `aria-describedby`
 * names its text. Opening the panel focuses the note (`tabIndex={-1}`), so the reason is read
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
 * and is NOT portalled to the body, so ANY ancestor with `overflow: hidden` clips it. `Card` is one
 * — it carries `overflow-hidden` in its base classes — so a picker dropped into a card
 * opens a panel that is cut off a few pixels below the trigger, and pressing the trigger
 * looks like nothing happening. Two ways out:
 *
 *   - pass `overflow-visible` on the ancestor. A consumer class really does win here:
 *     both are in tailwind-merge's `overflow` group, so `cn` drops the component's own.
 *   - use `layout="rows"`, which has no panel and nothing to clip.
 *   - pass `portal`: the panel is then drawn through the package's `PopoverPanel` shell,
 *     which portals it to the body and positions it beside the trigger, with this picker's
 *     own panel look. Escape, a press outside and the focus return are the shell's, and the
 *     panel is named by its trigger rather than by the panel title.
 *
 * `layout="rows"` stacks each row by the card's own width, not the window's: the options sit
 * beside the title and description from 48rem and under them below that. The card takes its
 * container's full width and cannot shrink to its content, so do not put it in a box that is
 * sized by it.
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
 *
 * The consumer's spread sits before the component's own attributes, so a consumer cannot
 * overwrite `data-slot` or `data-layout`; a consumer's `onKeyDown` on the popover layout runs
 * first and the component's own Escape handling always after it.
 */
export function AppearancePicker({
    themes,
    themeLabels,
    storagePrefix,
    layout = 'rows',
    heading = false,
    align = 'start',
    theme: themeValue,
    onThemeChange,
    mode: modeValue,
    onModeChange,
    tableDensity: tableDensityValue,
    onTableDensityChange,
    pageDensity: pageDensityValue,
    onPageDensityChange,
    persist,
    onPersistError,
    disabled = false,
    disabledReason,
    groups: drawn = ALL_GROUPS,
    portal = false,
    className,
    onKeyDown,
    ref,
    ...rest
}: AppearancePickerProps) {
    const labels = useFamilyLabels(APPEARANCE_PICKER_LABELS);

    /**
     * The names actually worth offering: trimmed, blanks dropped, each one once. A blank entry
     * would render an option that shows as checked and then does nothing, because
     * `applyThemeName` refuses it; a repeated entry would render two controls with the same
     * `data-testid` and make React warn about a duplicate key.
     */
    const offeredThemes = [
        ...new Set(themes.map((name) => name.trim()).filter((name) => name !== '')),
    ];

    const snapshot = useSyncExternalStore(
        subscribeAppearance,
        () => readLiveState(storagePrefix, offeredThemes[0] ?? ''),
        () => readLiveState(storagePrefix, offeredThemes[0] ?? ''),
    );
    const live = useMemo(() => JSON.parse(snapshot) as LiveState, [snapshot]);
    const theme = themeValue ?? live.theme;
    const mode = modeValue ?? live.mode;
    const density = tableDensityValue ?? live.density;
    const pageDensity = pageDensityValue ?? live.pageDensity;

    // Writing. A pick is reported; for a controlled group that is all. Otherwise core applies
    // and persists it and announces it, the subscription above is what makes the picker show
    // it, and then the application's own `persist` is asked.

    /** Applies a value of a group through core, as the picker does for a pick and a rollback. */
    function apply(group: AppearanceGroupName, value: string): void {
        if (group === 'theme') applyThemeName(value, `${storagePrefix}.theme`);
        else if (group === 'mode') applyTheme(asThemePreference(value), `${storagePrefix}.mode`);
        else if (group === 'tableDensity') {
            applyTableDensity(asTableDensity(value), `${storagePrefix}.tableDensity`);
        } else applyPageDensity(asPageDensity(value), `${storagePrefix}.pageDensity`);
    }

    const picks = usePickCounter();

    function report(group: AppearanceGroupName, value: string): void {
        if (group === 'theme') onThemeChange?.(value);
        else if (group === 'mode') onModeChange?.(asThemePreference(value));
        else if (group === 'tableDensity') onTableDensityChange?.(asTableDensity(value));
        else onPageDensityChange?.(asPageDensity(value));
    }

    const controlled: Record<AppearanceGroupName, boolean> = {
        theme: themeValue != null,
        mode: modeValue != null,
        tableDensity: tableDensityValue != null,
        pageDensity: pageDensityValue != null,
    };

    function pick(group: AppearanceGroupName, value: string): void {
        if (disabled) return;
        if (controlled[group]) {
            report(group, value);
            return;
        }
        const before: Record<AppearanceGroupName, string> = {
            theme: live.theme,
            mode: live.mode,
            tableDensity: live.density,
            pageDensity: live.pageDensity,
        };
        const previous = before[group];
        apply(group, value);
        const applied =
            group === 'theme'
                ? value.trim()
                : group === 'mode'
                  ? asThemePreference(value)
                  : group === 'tableDensity'
                    ? asTableDensity(value)
                    : asPageDensity(value);
        const change: AppearanceChange = { group, value: applied, previous };
        report(group, applied);
        if (persist === undefined) return;
        const token = picks.next(group);
        let saved: void | Promise<void>;
        try {
            saved = persist(change);
        } catch (error) {
            saved = Promise.reject(error);
        }
        if (saved === undefined || typeof (saved as Promise<void>).then !== 'function') return;
        (saved as Promise<void>).then(undefined, (error: unknown) => {
            if (picks.isLatest(group, token)) apply(group, previous);
            if (picks.isMounted()) onPersistError?.(error, change);
        });
    }

    /**
     * The id of the `sr-only` reason, while there is one to announce: disabled, with a reason.
     * Every group names it in `aria-describedby`.
     */
    const reasonBase = useId();
    const reasonId = disabled && disabledReason ? `${reasonBase}-reason` : undefined;
    // The reason's note, drawn first in either layout. While a popover is shut, the reason stays
    // where it always was: an `sr-only` element beside the trigger, under the same id.
    // The two are written out apiece, as the Vue template writes them.
    const rowNote = reasonId ? (
        <div data-slot="appearance-disabled-note" className={cn(NOTE, NOTE_ROW)}>
            <LockIcon className={NOTE_ICON} />
            <span id={reasonId} data-slot="appearance-disabled-reason">
                {disabledReason}
            </span>
        </div>
    ) : null;
    const panelNote = reasonId ? (
        <div data-slot="appearance-disabled-note" tabIndex={-1} className={cn(NOTE, NOTE_PANEL)}>
            <LockIcon className={NOTE_ICON} />
            <span id={reasonId} data-slot="appearance-disabled-reason">
                {disabledReason}
            </span>
        </div>
    ) : null;

    // StrictMode runs a mount effect twice on one instance; the ref keeps it to one warning.
    const warned = useRef(false);
    useEffect(() => {
        if (process.env.NODE_ENV === 'production' || warned.current) return;
        warned.current = true;
        if (disabled && !disabledReason) {
            console.warn(
                'Warning: `AppearancePicker` is `disabled` without a `disabledReason`.\n\n' +
                    'Give the reason, which the picker shows and announces, so the reader knows why.',
            );
        }
        if (layout === 'segment' && drawn.length > 1) {
            console.warn(
                'Warning: `AppearancePicker` with `layout="segment"` draws one group, and `groups` ' +
                    `names ${drawn.length}.\n\n` +
                    'It draws the first of them in its own order; name only the group it should draw.',
            );
        }
        // Once per mount, as the Vue family's `onMounted`.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const themeGroup: AppearanceGroup = {
        name: 'theme',
        title: labels.appearanceTheme,
        text: labels.appearanceThemeText,
        options: offeredThemes.map((name) => ({
            value: name,
            label: themeName(name, themeLabels),
            swatch: true,
        })),
        selected: theme,
        choose: (value) => pick('theme', value),
        disabled,
        describedBy: reasonId,
    };

    const modeGroup: AppearanceGroup = {
        name: 'mode',
        title: labels.appearanceMode,
        text: labels.appearanceModeText,
        options: [
            { value: 'light', label: labels.appearanceModeLight, glyph: SUN },
            { value: 'dark', label: labels.appearanceModeDark, glyph: MOON },
            { value: 'system', label: labels.appearanceModeSystem, glyph: SCREEN },
        ],
        selected: mode,
        choose: (value) => pick('mode', value),
        disabled,
        describedBy: reasonId,
    };

    /** The three steps both density axes offer, each with the glyph of its own line spacing. */
    function densityOptions() {
        return [
            { value: 'normal', label: labels.appearanceDensityNormal, glyph: LINES_NORMAL },
            { value: 'compact', label: labels.appearanceDensityCompact, glyph: LINES_COMPACT },
            { value: 'dense', label: labels.appearanceDensityDense, glyph: LINES_DENSE },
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
                label: labels.appearanceDensityComfortable,
                glyph: LINES_COMFORTABLE,
            },
            ...densityOptions(),
        ];
    }

    const densityGroup: AppearanceGroup = {
        name: 'density',
        title: labels.appearanceTableDensity,
        text: labels.appearanceTableDensityText,
        options: tableDensityOptions(),
        selected: density,
        choose: (value) => pick('tableDensity', value),
        disabled,
        describedBy: reasonId,
    };

    const pageDensityGroup: AppearanceGroup = {
        name: 'page-density',
        title: labels.appearancePageDensity,
        text: labels.appearancePageDensityText,
        options: densityOptions(),
        selected: pageDensity,
        choose: (value) => pick('pageDensity', value),
        disabled,
        describedBy: reasonId,
    };

    /** The rows layout: one row per group, in this order. */
    const groups = offeredGroups(drawn, themeGroup, modeGroup, densityGroup, pageDensityGroup);

    /** The segment layout: the first group the rows layout would draw, alone. */
    const segmentGroup = groups[0];
    /** The id of the segment's heading, while it is drawn. */
    const headingId = heading && segmentGroup ? `${reasonBase}-heading` : undefined;

    /** The popover layout: theme and mode stand alone, the two density axes share a heading. */
    const singleGroups = offeredGroups(drawn, themeGroup, modeGroup);
    const densityAxes = [
        { label: labels.appearanceDensityTables, group: densityGroup },
        { label: labels.appearanceDensityPages, group: pageDensityGroup },
    ].filter((axis) => offeredGroups(drawn, axis.group).length > 0);

    /**
     * The trigger's visible text, and its accessible name — which has to contain that text
     * (WCAG 2.5.3), hence the `{theme}` template. With no theme to name, the trigger says what
     * the panel is called and carries no `aria-label` at all, so its name is that same word
     * rather than a label ending in a stranded colon.
     */
    const shownTheme = drawn.includes('theme') ? theme : '';
    const triggerText =
        shownTheme === '' ? labels.appearanceTitle : themeName(shownTheme, themeLabels);
    const triggerLabel =
        shownTheme === '' ? undefined : formatLabel(labels.appearanceOpen, { theme: triggerText });

    // The popover. Only the `popover` layout renders a trigger, but the state is declared
    // unconditionally: a hook cannot be conditional, and an unopened panel costs nothing.

    const [open, setOpen] = useState(false);

    /** Moves the focus to the note, so a reader who opens a disabled panel hears why first. */
    const focusNote = useCallback(() => {
        if (reasonId === undefined) return;
        const box = document
            .getElementById(reasonId)
            ?.closest('[data-slot="appearance-disabled-note"]');
        if (box instanceof HTMLElement) box.focus();
    }, [reasonId]);
    useEffect(() => {
        if (open) focusNote();
    }, [open, focusNote]);
    /** The shell's own first focus is the note's, while there is a note to focus. */
    const onOpenAutoFocus = (event: Event) => {
        if (reasonId === undefined) return;
        event.preventDefault();
        focusNote();
    };
    const wrap = useRef<HTMLDivElement | null>(null);
    const trigger = useRef<HTMLButtonElement | null>(null);
    // The popover layout needs the root for its outside-press test, and a consumer's `ref` has
    // to reach the same element, so the two are merged rather than one replacing the other.
    const setWrap = useCallback(
        (el: HTMLDivElement | null) => {
            wrap.current = el;
            if (typeof ref === 'function') ref(el);
            else if (ref) ref.current = el;
        },
        [ref],
    );

    function focusTrigger(): void {
        trigger.current?.focus();
    }

    /**
     * Closing returns focus to the trigger, so Escape cannot drop focus into nowhere. The
     * exception is a pointer press outside the panel that lands on something focusable:
     * focus has already moved there with the press, and pulling it back to the trigger would
     * take it off whatever the person just aimed at.
     */
    function close(restoreFocus = true): void {
        if (!open) return;
        setOpen(false);
        if (restoreFocus) focusTrigger();
    }

    function toggle(): void {
        if (open) close();
        else setOpen(true);
    }

    /**
     * An Escape that closed this panel is spent: letting it travel on would also close the
     * dialog or drawer the picker happens to sit in. An Escape on a closed picker is not this
     * component's business, so it is left alone — a closed picker that swallowed Escape would
     * be the same bug pointing the other way.
     */
    function onEscape(event: KeyboardEvent<HTMLDivElement>): void {
        onKeyDown?.(event);
        if (event.key !== 'Escape') return;
        if (!open) return;
        event.stopPropagation();
        close();
    }

    // Listening only while open, in the capture phase so that a handler which stops
    // propagation cannot leave the panel stuck open.
    // A portalled panel is outside `wrap`, and the shell closes it on a press outside itself,
    // so the portal listens for nothing here.
    useEffect(() => {
        if (!open || portal) return;

        function onPointerDown(event: Event): void {
            if (event.target instanceof Node && wrap.current?.contains(event.target)) return;
            // Focus still inside the panel means the press landed on something that does not
            // take focus, and the panel is about to be removed from under it.
            const inside =
                document.activeElement instanceof Node &&
                wrap.current?.contains(document.activeElement);
            close(inside === true);
        }

        document.addEventListener('pointerdown', onPointerDown, true);

        return () => document.removeEventListener('pointerdown', onPointerDown, true);
        // `close` is this render's own, and it is the one that sees `open` as true.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, portal]);

    // The two layouts are the only roots on purpose: both take what a consumer passes, an
    // `id`, an `aria-describedby`, a utility class, on one element. The notes on the two
    // shapes are therefore inside them.
    if (layout === 'rows') {
        return (
            <div
                {...rest}
                ref={ref}
                onKeyDown={onKeyDown}
                data-slot="appearance-picker"
                data-layout="rows"
                className={cn(
                    '@container/appearance-rows bg-card text-card-foreground ring-foreground/10 divide-border w-full divide-y overflow-hidden rounded-xl text-sm ring-1',
                    className,
                )}
            >
                {/* The settings-page shape: one card, one row per setting, hairlines between. The
                    reason is the first child so that the row rules (`divide-y`) stay on the rows.

                    The card is the container, so a row stacks by the picker's own width, not the
                    window's. Beside each other from 48rem: 24px padding on both sides, the 12px
                    gap, 240px for the description (about forty characters a line) and the widest
                    group, four table densities in the longest shipped language with a glyph each,
                    463px with the chosen one's tick, are 763px. The text keeps its 15rem whatever
                    the options hold: a wider group wraps inside its own track. */}
                {rowNote}
                {groups.map((group) => (
                    <div
                        key={group.name}
                        className="grid gap-3 px-6 py-4 @min-[48rem]/appearance-rows:grid-cols-[minmax(15rem,1fr)_auto] @min-[48rem]/appearance-rows:items-center"
                    >
                        <div>
                            <h3 className="font-semibold">{group.title}</h3>
                            <p className="text-muted-foreground mt-0.5 text-xs">{group.text}</p>
                        </div>
                        <AppearanceSegment group={group} />
                    </div>
                ))}
            </div>
        );
    }

    if (layout === 'segment') {
        return (
            <div
                {...rest}
                ref={ref}
                onKeyDown={onKeyDown}
                data-slot="appearance-picker"
                data-layout="segment"
                className={cn('@container/appearance w-full', className)}
            >
                {/* One group and nothing around it, for a menu or a column: the heading only with
                    `heading`, the reason's note above the segment and never focused (nothing
                    opens). */}
                {headingId ? (
                    <div
                        id={headingId}
                        data-slot="appearance-heading"
                        className="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase"
                    >
                        {segmentGroup?.title}
                    </div>
                ) : null}
                {reasonId ? (
                    <div
                        data-slot="appearance-disabled-note"
                        className={cn(NOTE, NOTE_PANEL, 'mb-2')}
                    >
                        <LockIcon className={NOTE_ICON} />
                        <span id={reasonId} data-slot="appearance-disabled-reason">
                            {disabledReason}
                        </span>
                    </div>
                ) : null}
                {segmentGroup ? (
                    <AppearanceSegment
                        group={segmentGroup}
                        segment
                        checks={false}
                        labelledBy={headingId}
                    />
                ) : null}
            </div>
        );
    }

    // The trigger and the panel's groups are drawn once and used by both popover shapes, in
    // place and portalled through the shell.
    const triggerButton = (
        <Button
            ref={trigger}
            type="button"
            variant="outline"
            size="lg"
            aria-haspopup="dialog"
            aria-expanded={portal ? undefined : open}
            aria-label={triggerLabel}
            data-testid="appearance-trigger"
            className="aria-expanded:border-ring aria-expanded:ring-ring aria-expanded:ring-1"
            onClick={portal ? undefined : toggle}
        >
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                {SLIDERS.map((d) => (
                    <path key={d} d={d} />
                ))}
            </svg>
            <span>{triggerText}</span>
            <svg
                className="text-muted-foreground size-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                {CHEVRON.map((d) => (
                    <path key={d} d={d} />
                ))}
            </svg>
        </Button>
    );
    const panelBody = (
        <>
            {panelNote}
            {singleGroups.map((group) => (
                <div key={group.name}>
                    <div className="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase">
                        {group.title}
                    </div>
                    {/* No check on the selected theme here: the filled segment and
                        `aria-checked` already say which one it is, and the 18 pixels it cost
                        are what the theme names need to be read in full. */}
                    <AppearanceSegment group={group} full checks={false} />
                </div>
            ))}
            {densityAxes.length > 0 ? (
                <div>
                    <div className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                        {labels.appearanceDensity}
                    </div>
                    {/* A 2.5rem column, not 3.5rem: "Tables" and "Pages" need about 38px at
                        this size, and the 16 pixels that buys go to the three density
                        labels, which are what the panel was cutting off. */}
                    {densityAxes.map((axis) => (
                        <div
                            key={axis.group.name}
                            className="mt-2 grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-2"
                        >
                            <span className="text-muted-foreground text-xs">{axis.label}</span>
                            {/* The table axis's four steps are two rows of two here: four
                                equal segments cut "Comfortable" and "Compact" (approved
                                2026-12-13). */}
                            <AppearanceSegment
                                group={axis.group}
                                full
                                glyphs={false}
                                columns={axis.group.name === 'density' ? 2 : undefined}
                            />
                        </div>
                    ))}
                </div>
            ) : null}
        </>
    );

    return (
        <div
            {...rest}
            ref={setWrap}
            data-slot="appearance-picker"
            data-layout="popover"
            className={cn('relative inline-block', className)}
            onKeyDown={onEscape}
        >
            {/* The application-chrome shape: one trigger, one panel below it.

                The `aria-expanded:` pair is a **deviation from the control-state recipe**, named as
                one in CLAUDE.md's recipe section, and it is allowed because it is not a focus
                indication: focus still comes from `Button`'s own recipe ring, which this class
                string does not touch. What it does is say "the panel below me is open" by lifting
                the trigger's resting edge — `--border`, which measures 1.26-1.57:1 against the
                page in the six theme/mode pairs — to `--ring` at 4.09-13.38:1 against the page and
                4.09-12.11:1 against a card. So it strengthens an edge rather than standing in for
                a ring, which is why it has no offset and only 1px: an outset gap here would read
                as a second focus ring beside the real one. */}
            {reasonId && !open ? (
                <span id={reasonId} data-slot="appearance-disabled-reason" className="sr-only">
                    {disabledReason}
                </span>
            ) : null}
            {portal ? (
                // Portalled: the shell positions the panel, closes it on Escape and on a press
                // outside, and gives focus back to the trigger. It names the panel by its trigger.
                <PopoverPanel
                    open={open}
                    onOpenChange={setOpen}
                    align={align}
                    sideOffset={8}
                    onOpenAutoFocus={onOpenAutoFocus}
                    data-testid="appearance-panel"
                    className={PANEL_LOOK}
                    trigger={triggerButton}
                    panel={panelBody}
                />
            ) : (
                <>
                    {triggerButton}
                    {/* The width cap below is `2rem`, not `3rem`, and the difference is a phone. At
                        375px a `3rem` cap holds the panel to 327px instead of the 340 it is asking
                        for, and a group splits whatever it gets into equal thirds — so that cap, and
                        nothing else, was what left the longest theme name a pixel short of its box
                        there. A pixel is not a pixel on screen: the ellipsis needs room of its own,
                        so one pixel of overflow costs three characters. At `2rem` a phone renders the
                        same 340-wide panel a desktop does, where every label already fits, and it
                        still sits inside the `px-4` of the header it hangs from. Buying those pixels
                        out of the option padding instead would have fitted this one name and left the
                        next slightly longer one to find the same wall. */}
                    {open ? (
                        <div
                            role="dialog"
                            aria-label={labels.appearanceTitle}
                            data-testid="appearance-panel"
                            data-align={align}
                            className={cn(
                                'absolute top-full z-20 mt-2',
                                PANEL_LOOK,
                                align === 'end' ? 'right-0' : 'left-0',
                            )}
                        >
                            {panelBody}
                        </div>
                    ) : null}
                </>
            )}
        </div>
    );
}
