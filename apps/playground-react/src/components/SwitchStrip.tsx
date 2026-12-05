import { useSyncExternalStore } from 'react';
import {
    type PageDensity,
    type TableDensity,
    type ThemePreference,
    applyPageDensity,
    applyTableDensity,
    applyTheme,
    applyThemeName,
    asPageDensity,
    asTableDensity,
    asThemePreference,
    subscribeAppearance,
} from '@noix-dev/brix-core/appearance';
import { fallbackTheme, themes } from '../../../playground/src/themes';
import {
    type Accent,
    accents,
    applyAccent,
    asAccent,
    currentAccent,
    storageKeys,
    subscribeAccent,
} from '../lib/appearance';

/**
 * The appearance, as five switches: theme, colour mode, accent set, and the two density axes.
 * The Vue playground's header carries the package's `AppearancePicker` here; this package has
 * no components yet, so the shell draws the same choices from native selects, and every one
 * of them goes through `@noix-dev/brix-core/appearance` — which is what tells the contrast
 * instrument to re-measure — except the accent set, which the core package has no call for
 * (`lib/appearance.ts`).
 *
 * What a select shows is read back from the document and the keys rather than kept here, and
 * kept current by the same notifications, because the shell draws two strips (the header's,
 * and the one in the narrow-screen menu) and a change through either has to reach both.
 */
function subscribe(listener: () => void): () => void {
    const stopAppearance = subscribeAppearance(listener);
    const stopAccent = subscribeAccent(listener);

    return () => {
        stopAppearance();
        stopAccent();
    };
}

const root = () => document.documentElement.dataset;

/**
 * The stored PREFERENCE, not the resolved colour: `system` is a choice of its own, and the
 * `dark` class cannot say it was made. The mode key, read as the key — never as whatever the
 * function name suggests (CLAUDE.md, invariant 6).
 */
function storedMode(): ThemePreference {
    try {
        return asThemePreference(localStorage.getItem(storageKeys.mode));
    } catch {
        return asThemePreference(null);
    }
}

const readers = {
    theme: () => root().brixTheme ?? fallbackTheme,
    mode: storedMode,
    accent: currentAccent,
    // Absent is `normal` (invariant 5), and that is how `asTableDensity` reads `undefined`.
    tableDensity: () => asTableDensity(root().brixTableDensity),
    pageDensity: () => asPageDensity(root().brixPageDensity),
};

const selectClass =
    'bg-card text-foreground border-muted-foreground focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background h-[30px] rounded-[7px] border px-1.5 text-[12.5px] outline-none focus-visible:ring-2 focus-visible:ring-offset-2';

function Switch<T extends string>({
    label,
    value,
    options,
    onChoose,
}: {
    label: string;
    value: T;
    options: readonly T[];
    onChoose: (value: string) => void;
}) {
    return (
        <label className="text-muted-foreground flex items-center gap-1.5 text-[11.5px]">
            {label}
            <select
                value={value}
                onChange={(event) => onChoose(event.target.value)}
                className={selectClass}
            >
                {options.map((option) => (
                    <option key={option} value={option}>
                        {option}
                    </option>
                ))}
            </select>
        </label>
    );
}

const modes: readonly ThemePreference[] = ['light', 'dark', 'system'];
const densities: readonly TableDensity[] = ['normal', 'compact', 'dense'];

export function SwitchStrip({ className = '' }: { className?: string }) {
    const theme = useSyncExternalStore(subscribe, readers.theme);
    const mode = useSyncExternalStore(subscribe, readers.mode);
    const accent = useSyncExternalStore(subscribe, readers.accent);
    const tableDensity = useSyncExternalStore(subscribe, readers.tableDensity);
    const pageDensity = useSyncExternalStore(subscribe, readers.pageDensity);

    return (
        <div
            role="group"
            aria-label="Appearance"
            className={`flex flex-wrap items-center gap-x-3 gap-y-2 ${className}`}
        >
            <Switch
                label="Theme"
                value={theme}
                options={themes}
                onChoose={(name) => applyThemeName(name, storageKeys.theme)}
            />
            <Switch
                label="Mode"
                value={mode}
                options={modes}
                onChoose={(next) => applyTheme(asThemePreference(next), storageKeys.mode)}
            />
            <Switch<Accent>
                label="Accent"
                value={accent}
                options={accents}
                onChoose={(next) => applyAccent(asAccent(next))}
            />
            <Switch
                label="Table density"
                value={tableDensity}
                options={densities}
                onChoose={(next) =>
                    applyTableDensity(asTableDensity(next), storageKeys.tableDensity)
                }
            />
            <Switch<PageDensity>
                label="Page density"
                value={pageDensity}
                options={densities}
                onChoose={(next) => applyPageDensity(asPageDensity(next), storageKeys.pageDensity)}
            />
        </div>
    );
}
