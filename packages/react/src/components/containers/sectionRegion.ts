import { createContext, useCallback, useMemo, useRef, useState } from 'react';
import { nextRegionId } from '../../lib/regionId';

/**
 * What a section hands the titles inside it, private to the family: a generated id and a claim.
 * The first `SectionTitle` that mounts claims the section's name; a second claims nothing.
 */
export interface SectionRegion {
    /** The id a claiming title renders when the consumer gave it none. */
    id: string;
    /** Whether the section is a region, so that a claiming title renders the generated id. */
    active: boolean;
    /** The token of the title that holds the claim, or `null`. */
    holder: object | null;
    /** Claims the name for `titleId` as `token`; the release, or `null` when another holds it. */
    claim(token: object, titleId: string): (() => void) | null;
}

export const SectionRegionContext = createContext<SectionRegion | null>(null);

/**
 * The region one section provides, and the id of the title that holds its claim. Every section makes
 * one, `region` or not, so the nearest section wins.
 */
export function useSectionRegion(active: boolean): [SectionRegion, string | null] {
    // The package's own counter, never `useId`, so a section leaves the ids React generates
    // elsewhere where they were (the id is rendered only after mount, never on a server).
    const [id] = useState(() => nextRegionId('section'));
    const [claimed, setClaimed] = useState<{ token: object; id: string } | null>(null);
    const holder = useRef<object | null>(null);
    const claim = useCallback((token: object, titleId: string) => {
        if (holder.current && holder.current !== token) return null;
        holder.current = token;
        setClaimed({ token, id: titleId });
        return () => {
            if (holder.current !== token) return;
            holder.current = null;
            setClaimed(null);
        };
    }, []);
    const region = useMemo(
        () => ({ id, active, holder: claimed?.token ?? null, claim }),
        [id, active, claimed, claim],
    );
    return [region, claimed?.id ?? null];
}
