import {
    type ComponentProps,
    type KeyboardEvent,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import type { PageDensity, TableDensity, ThemePreference } from '@noix-dev/brix-core';
import {
    applyTableDensity,
    applyPageDensity,
    applyTheme,
    applyThemeName,
    asPageDensity,
    asTableDensity,
    asThemePreference,
    formatLabel,
    subscribeAppearance,
} from '@noix-dev/brix-core';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { AppearanceSegment } from './AppearanceSegment';
import type { AppearanceAlign, AppearanceGroup, AppearanceLayout } from './index';

type AppearancePickerProps = Omit<ComponentProps<'div'>, 'children'> & {
    /** The theme names on offer, in order. A name is a `data-brix-theme` value. */
    themes: string[];
    /** Prefix of the four storage keys, as handed to `initAppearance`. */
    storagePrefix: string;
    /**
     * `rows` draws every group in place; `popover` puts them in a panel behind one trigger button.
     */
    layout?: AppearanceLayout;
    /**
     * Which edge of the trigger the `popover` panel lines up with. `end` is what a
     * trigger at the right-hand end of a header wants; the default keeps every
     * existing mounting exactly where it is. Ignored by the `rows` layout.
     */
    align?: AppearanceAlign;
};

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
// The three density steps are the same three lines with shrinking gaps, so the control
// shows what it does. Only the rows layout draws them: see `glyphs` on AppearanceSegment
// for why the panel spends that width on the words instead.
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

/** Storage throws in private mode and with site data blocked; an unreadable key is absent. */
function readStored(key: string): string | null {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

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

    // The `dark` class cannot tell 'system' from the colour it resolves to, so the
    // preference can only come from storage. With nothing stored — or something
    // unrecognised — the class is the honest answer: it is what is in force, and it is
    // also what core's own `initTheme` would have applied.
    const storedMode = readStored(`${storagePrefix}.mode`);
    const preference = asThemePreference(storedMode);
    const mode: ThemePreference =
        storedMode !== null && preference === storedMode
            ? preference
            : root.classList.contains('dark')
              ? 'dark'
              : 'light';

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
function themeName(name: string): string {
    return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * A group with no options is left out of both layouts, rather than rendered as a
 * `radiogroup` owning no `radio` — which is an ARIA violation, and a heading over nothing.
 * Only the theme group can end up empty: the other three carry fixed option lists.
 */
const offeredGroups = (...given: AppearanceGroup[]): AppearanceGroup[] =>
    given.filter((group) => group.options.length > 0);

/**
 * Lets a person change the four things the appearance of an application is made of: the
 * named theme, the colour mode, and the table and page density axes.
 *
 * It has no callbacks and no model. A pick is applied to the document root and written to
 * `localStorage` by `@noix-dev/brix-core` on the spot, under the keys `initAppearance` reads
 * back on the next load — so a consumer mounts it and is done. The two storage keys
 * cross over, which is worth saying once: the theme's NAME lives under
 * `<prefix>.theme`, and the light/dark/system MODE under `<prefix>.mode`.
 *
 * The theme names are the consumer's data, not wording: `themes` lists them, their
 * display name is derived from the name itself, and the label contract — which cannot
 * know them — is not asked.
 *
 * What it shows is read from the document, and the two density axes read their attribute
 * only — no storage fallback, because an absent attribute IS 'normal'. So on a page where
 * `initAppearance` has not run, the two densities show 'normal' whatever is stored, while
 * the theme and the mode do fall back to storage: there a stored value is the only
 * evidence of a choice, since neither has an "absent means this" state.
 *
 * ONE LIMIT, and it is the kind that reads as a dead control rather than as a bug: in the
 * `popover` layout the panel is positioned `absolute` inside this component and is NOT
 * teleported to the body, so ANY ancestor with `overflow: hidden` clips it. `Card` is one
 * — it carries `overflow-hidden` in its base classes — so a picker dropped into a card
 * opens a panel that is cut off a few pixels below the trigger, and pressing the trigger
 * looks like nothing happening. Two ways out:
 *
 *   - pass `overflow-visible` on the ancestor. A consumer class really does win here:
 *     both are in tailwind-merge's `overflow` group, so `cn` drops the component's own.
 *   - use `layout="rows"`, which has no panel and nothing to clip.
 *
 * Teleporting the panel to the body, with the positioning that then has to be computed
 * rather than inherited, is the real fix and is deliberately not in this version.
 *
 * The consumer's spread sits before the component's own attributes, so a consumer cannot
 * overwrite `data-slot` or `data-layout`; a consumer's `onKeyDown` on the popover layout runs
 * first and the component's own Escape handling always after it.
 */
export function AppearancePicker({
    themes,
    storagePrefix,
    layout = 'rows',
    align = 'start',
    className,
    onKeyDown,
    ref,
    ...rest
}: AppearancePickerProps) {
    const labels = useUiLabels();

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
    const { theme, mode, density, pageDensity } = useMemo(
        () => JSON.parse(snapshot) as LiveState,
        [snapshot],
    );

    // Writing. Each pick hands core the value with the key it belongs under; core applies it
    // to the document root, persists it and announces it, and the subscription above is what
    // makes the picker show it.

    function chooseTheme(name: string): void {
        applyThemeName(name, `${storagePrefix}.theme`);
    }

    function chooseMode(value: string): void {
        applyTheme(asThemePreference(value), `${storagePrefix}.mode`);
    }

    function chooseDensity(value: string): void {
        applyTableDensity(asTableDensity(value), `${storagePrefix}.tableDensity`);
    }

    function choosePageDensity(value: string): void {
        applyPageDensity(asPageDensity(value), `${storagePrefix}.pageDensity`);
    }

    const themeGroup: AppearanceGroup = {
        name: 'theme',
        title: labels.appearanceTheme,
        text: labels.appearanceThemeText,
        options: offeredThemes.map((name) => ({
            value: name,
            label: themeName(name),
            swatch: true,
        })),
        selected: theme,
        choose: chooseTheme,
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
        choose: chooseMode,
    };

    /** The three steps both density axes offer, each with the glyph of its own line spacing. */
    function densityOptions() {
        return [
            { value: 'normal', label: labels.appearanceDensityNormal, glyph: LINES_NORMAL },
            { value: 'compact', label: labels.appearanceDensityCompact, glyph: LINES_COMPACT },
            { value: 'dense', label: labels.appearanceDensityDense, glyph: LINES_DENSE },
        ];
    }

    const densityGroup: AppearanceGroup = {
        name: 'density',
        title: labels.appearanceTableDensity,
        text: labels.appearanceTableDensityText,
        options: densityOptions(),
        selected: density,
        choose: chooseDensity,
    };

    const pageDensityGroup: AppearanceGroup = {
        name: 'page-density',
        title: labels.appearancePageDensity,
        text: labels.appearancePageDensityText,
        options: densityOptions(),
        selected: pageDensity,
        choose: choosePageDensity,
    };

    /** The rows layout: one row per group, in this order. */
    const groups = offeredGroups(themeGroup, modeGroup, densityGroup, pageDensityGroup);

    /** The popover layout: theme and mode stand alone, the two density axes share a heading. */
    const singleGroups = offeredGroups(themeGroup, modeGroup);
    const densityAxes = [
        { label: labels.appearanceDensityTables, group: densityGroup },
        { label: labels.appearanceDensityPages, group: pageDensityGroup },
    ];

    /**
     * The trigger's visible text, and its accessible name — which has to contain that text
     * (WCAG 2.5.3), hence the `{theme}` template. With no theme to name, the trigger says what
     * the panel is called and carries no `aria-label` at all, so its name is that same word
     * rather than a label ending in a stranded colon.
     */
    const triggerText = theme === '' ? labels.appearanceTitle : themeName(theme);
    const triggerLabel =
        theme === '' ? undefined : formatLabel(labels.appearanceOpen, { theme: triggerText });

    // The popover. Only the `popover` layout renders a trigger, but the state is declared
    // unconditionally: a hook cannot be conditional, and an unopened panel costs nothing.

    const [open, setOpen] = useState(false);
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
    useEffect(() => {
        if (!open) return;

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
    }, [open]);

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
                    'bg-card text-card-foreground ring-foreground/10 divide-border divide-y overflow-hidden rounded-xl text-sm ring-1',
                    className,
                )}
            >
                {/* The settings-page shape: one card, one row per setting, hairlines between. */}
                {groups.map((group) => (
                    <div
                        key={group.name}
                        className="grid gap-3 px-6 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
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
                page in the six theme/mode pairs — to `--ring` at 3.28-13.38:1 against the page and
                3.28-12.11:1 against a card. So it strengthens an edge rather than standing in for
                a ring, which is why it has no offset and only 1px: an outset gap here would read
                as a second focus ring beside the real one. */}
            <Button
                ref={trigger}
                type="button"
                variant="outline"
                size="lg"
                aria-haspopup="dialog"
                aria-expanded={open}
                aria-label={triggerLabel}
                data-testid="appearance-trigger"
                className="aria-expanded:border-ring aria-expanded:ring-ring aria-expanded:ring-1"
                onClick={toggle}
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
                        'border-border bg-popover text-popover-foreground absolute top-full z-20 mt-2 grid w-85 max-w-[calc(100vw-2rem)] gap-4 rounded-xl border p-4 text-sm shadow-[0_12px_32px_color-mix(in_oklab,var(--foreground)_16%,transparent)]',
                        align === 'end' ? 'right-0' : 'left-0',
                    )}
                >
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
                                <AppearanceSegment group={axis.group} full glyphs={false} />
                            </div>
                        ))}
                    </div>
                </div>
            ) : null}
        </div>
    );
}
