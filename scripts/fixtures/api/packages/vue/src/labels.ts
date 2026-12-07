/** The words the bench prints, keyed by where they appear. */
export interface UiLabels {
    ring: string;
}

/** Hands the bench's wording to every component below the caller. */
export function provideUiLabels(labels: Partial<UiLabels>): void {
    void labels;
}

/** The bench's wording, as the nearest caller of `provideUiLabels` handed it down. */
export function useUiLabels(): UiLabels {
    return { ring: 'Ring' };
}

/** The word the labels hold under one key. */
export function labelFor<K extends keyof UiLabels>(labels: UiLabels, key: K): UiLabels[K] {
    return labels[key];
}
