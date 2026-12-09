import { ref, type InjectionKey, type Ref } from 'vue';

/**
 * What a section hands the titles inside it, private to the family: a generated id and a claim.
 * The first `SectionTitle` that mounts claims the section's name; a second claims nothing.
 */
export interface SectionRegion {
    /** The id a claiming title renders when the consumer gave it none. */
    id: string;
    /** The id of the title that holds the claim, or `null`. */
    claimed: Ref<string | null>;
    /** Whether the section is a region, so that a claiming title renders the generated id. */
    active: Ref<boolean>;
    /** Claims the name for `titleId`; the release, or `null` when another title holds it. */
    claim(titleId: string): (() => void) | null;
}

export const sectionRegionKey: InjectionKey<SectionRegion> = Symbol('brix.section-region');

/** A fresh region for one section: every section makes one, `region` or not, so the nearest wins. */
export function createSectionRegion(id: string, active: Ref<boolean>): SectionRegion {
    const claimed = ref<string | null>(null);
    let holder: object | null = null;
    return {
        id,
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
