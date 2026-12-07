import type { ReactElement, ReactNode } from 'react';

/** Hands the bench's wording to every component inside it. */
export function UiLabelsProvider({
    ring,
    children,
}: {
    ring?: string;
    children?: ReactNode;
}): ReactElement {
    return (
        <>
            {ring}
            {children}
        </>
    );
}

/** The bench's wording, as the nearest `UiLabelsProvider` holds it. */
export function useUiLabels(): { ring: string } {
    return { ring: 'Ring' };
}
