import { ref, type InjectionKey, type Ref } from 'vue';
import { nextRegionId } from '../../lib/regionId';

/**
 * What a card hands the titles inside it, private to the family: a generated id and a claim.
 * The first `CardTitle` that mounts claims the card's name; a second claims nothing.
 */
export interface CardRegion {
    /** The id a claiming title renders when the consumer gave it none. */
    id: string;
    /** The id of the title that holds the claim, or `null`. */
    claimed: Ref<string | null>;
    /** Whether the card is a region, so that a claiming title renders the generated id. */
    active: Ref<boolean>;
    /** Claims the name for `titleId`; the release, or `null` when another title holds it. */
    claim(titleId: string): (() => void) | null;
}

export const cardRegionKey: InjectionKey<CardRegion> = Symbol('brix.card-region');

/**
 * A fresh region for one card: every card makes one, `region` or not, so the nearest wins.
 * Its id is taken from the package's own counter the first time a title asks for it, never from
 * `useId`, so a card leaves the ids generated elsewhere in the application where they were.
 */
export function createCardRegion(active: Ref<boolean>): CardRegion {
    const claimed = ref<string | null>(null);
    let holder: object | null = null;
    let id: string | undefined;
    return {
        get id() {
            id ??= nextRegionId('card');
            return id;
        },
        claimed,
        active,
        claim(titleId) {
            if (holder) return null;
            const token = {};
            holder = token;
            claimed.value = titleId;
            return () => {
                if (holder !== token) return;
                holder = null;
                claimed.value = null;
            };
        },
    };
}
