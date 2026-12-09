import { createContext, useCallback, useMemo, useRef, useState } from 'react';
import { nextRegionId } from '../../lib/regionId';

/**
 * What a card hands the titles inside it, private to the family: a generated id and a claim.
 * The first `CardTitle` that mounts claims the card's name; a second claims nothing.
 */
export interface CardRegion {
    /** The id a claiming title renders when the consumer gave it none. */
    id: string;
    /** Whether the card is a region, so that a claiming title renders the generated id. */
    active: boolean;
    /** The token of the title that holds the claim, or `null`. */
    holder: object | null;
    /** Claims the name for `titleId` as `token`; the release, or `null` when another holds it. */
    claim(token: object, titleId: string): (() => void) | null;
}

export const CardRegionContext = createContext<CardRegion | null>(null);

/**
 * The region one card provides, and the id of the title that holds its claim. Every card makes
 * one, `region` or not, so the nearest card wins.
 */
export function useCardRegion(active: boolean): [CardRegion, string | null] {
    // The package's own counter, never `useId`, so a card leaves the ids React generates
    // elsewhere where they were (the id is rendered only after mount, never on a server).
    const [id] = useState(() => nextRegionId('card'));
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
