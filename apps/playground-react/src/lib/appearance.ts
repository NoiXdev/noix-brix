/**
 * What this application keeps about the appearance, beside what `@noix-dev/brix-core/appearance`
 * applies.
 *
 * **The keys.** `initAppearance` reads four keys under one prefix, and the `apply*` calls take
 * a full key each. The function names read backwards (CLAUDE.md, invariant 6: `applyTheme` is
 * the colour MODE, `applyThemeName` the theme), so the keys are spelled here once, by what they
 * hold, and nothing else in the application writes one by hand.
 *
 * **The accent set.** kingfisher binds three accent sets under `data-brix-accent`, and the core
 * package has no call for it: an application puts the attribute on the wrapper of a section.
 * The playground offers it as a page-wide switch so that every pairing under every set can be
 * walked, which puts it on the document root beside `data-brix-theme` — a position the themes
 * list on purpose. Under graphite and noix, which ship no sets, it changes nothing.
 *
 * It follows the density rule rather than inventing its own: `none` is the attribute's
 * **absence**, never a value (invariant 5's shape), and a stored value that is not a set
 * restores nothing. And it announces itself, because writing an attribute by hand notifies
 * nobody — the contrast instrument would go on showing the previous set's figures.
 */
export const STORAGE_PREFIX = 'brix';

export const storageKeys = {
    theme: `${STORAGE_PREFIX}.theme`,
    mode: `${STORAGE_PREFIX}.mode`,
    tableDensity: `${STORAGE_PREFIX}.tableDensity`,
    pageDensity: `${STORAGE_PREFIX}.pageDensity`,
    accent: `${STORAGE_PREFIX}.accent`,
} as const;

export const accents = ['none', 'teal', 'amber', 'indigo'] as const;
export type Accent = (typeof accents)[number];

export function asAccent(value: unknown): Accent {
    return typeof value === 'string' && (accents as readonly string[]).includes(value)
        ? (value as Accent)
        : 'none';
}

const listeners = new Set<() => void>();

/** Be told after every `applyAccent`. Returns the unsubscribe. */
export function subscribeAccent(listener: () => void): () => void {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}

function setAccent(accent: Accent): void {
    if (accent === 'none') {
        delete document.documentElement.dataset.brixAccent;
        return;
    }
    document.documentElement.dataset.brixAccent = accent;
}

/** The set on the document root now. */
export function currentAccent(): Accent {
    return asAccent(document.documentElement.dataset.brixAccent);
}

/** Put a set on the document root (or take it off, for `none`), remember it, and say so. */
export function applyAccent(accent: Accent): void {
    setAccent(accent);
    try {
        localStorage.setItem(storageKeys.accent, accent);
    } catch {
        // Storage refused: applied for this page load, just not remembered.
    }
    for (const listener of [...listeners]) listener();
}

/** Restore the remembered set, before the first paint. */
export function initAccent(): void {
    let stored: string | null = null;
    try {
        stored = localStorage.getItem(storageKeys.accent);
    } catch {
        // Unreadable storage means no set, like a missing key.
    }
    setAccent(asAccent(stored));
}
